/**
 * 模板工作室 SPA：选模板、服务端 JSON 草稿（data/studio/template-drafts.json）、Monaco/文本框、预览 iframe。
 * 配套 HTML：/admin/studio.html；API：/api/templates/*
 *
 * 预览：POST /api/templates/preview；双缓冲 iframe 在背面写入 srcdoc，load 后再切换显示（减轻整文档替换的白屏闪；数据源页是改 #main 故更稳）。
 * 草稿：PUT /api/templates/:id/draft（防抖落盘）；加载时 GET /source 优先草稿，否则 views 已发布稿。
 */
import { getDefaultSource } from "./studio-defaults.js";

const $ = (sel) => document.querySelector(sel);

const DRAFT_SAVE_DEBOUNCE_MS = 500;

const setStatus = (msg, isErr = false) => {
  const el = $("#status_line");
  el.textContent = msg || "";
  el.classList.toggle("err", Boolean(isErr));
};

const toSrcDoc = (htmlFragment) => {
  const t = htmlFragment.trimStart();
  const origin = window.location.origin;

  if (t.startsWith("<!DOCTYPE") || t.startsWith("<html")) {
    return htmlFragment;
  }

  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${origin}/"><link rel="stylesheet" href="/css/main.css"></head><body class="site">${htmlFragment}</body></html>`;
};

let currentTemplateId = null;
let publishAllowed = false;
let previewTimer = null;
let draftSaveTimer = null;
/** 单调递增：丢弃过期的 fetch / load 回调，避免乱序切换画面 */
let previewEpoch = 0;
/** 当前可见的预览 iframe 下标 0 = a，1 = b */
let previewFrontIndex = 0;
let editorApi = null;
let templateRegistry = [];
let tplMenuEl = null;
let tplMenuOpen = false;
let monacoLoadCancelled = false;

const ensureTplMenuPortal = () => {
  if (!tplMenuEl) {
    tplMenuEl = document.createElement("ul");
    tplMenuEl.id = "tpl_menu_portal";
    tplMenuEl.className = "tpl_menu_portal";
    tplMenuEl.setAttribute("role", "listbox");
    tplMenuEl.hidden = true;
    document.body.appendChild(tplMenuEl);
  }

  return tplMenuEl;
};

const closeTplMenu = () => {
  if (!tplMenuEl) {
    return;
  }

  tplMenuEl.hidden = true;
  tplMenuOpen = false;
  const trigger = $("#tpl_trigger");

  if (trigger) {
    trigger.setAttribute("aria-expanded", "false");
  }
};

const positionTplMenu = () => {
  const trigger = $("#tpl_trigger");
  const menu = tplMenuEl;

  if (!trigger || !menu) {
    return;
  }

  const rect = trigger.getBoundingClientRect();
  const gap = 4;
  const maxH = Math.max(120, window.innerHeight - rect.bottom - gap - 8);
  menu.style.top = `${rect.bottom + gap}px`;
  menu.style.left = `${rect.left}px`;
  menu.style.minWidth = `${Math.max(rect.width, 220)}px`;
  menu.style.maxHeight = `${Math.min(maxH, Math.floor(window.innerHeight * 0.7))}px`;
};

const openTplMenu = () => {
  const trigger = $("#tpl_trigger");
  const menu = ensureTplMenuPortal();

  positionTplMenu();
  menu.hidden = false;
  tplMenuOpen = true;
  trigger.setAttribute("aria-expanded", "true");
  highlightCurrentMenuItem();
};

const highlightCurrentMenuItem = () => {
  if (!tplMenuEl) {
    return;
  }

  tplMenuEl.querySelectorAll(".tpl_menu_item").forEach((btn) => {
    btn.classList.toggle("is_current", btn.dataset.id === currentTemplateId);
  });
};

const setTriggerLabel = (id) => {
  const trigger = $("#tpl_trigger");
  const t = templateRegistry.find((x) => x.id === id);

  if (trigger) {
    trigger.textContent = t ? t.label : id || "选择模板";
  }
};

const bindTplMenuOutsideClose = () => {
  document.addEventListener("mousedown", (e) => {
    if (!tplMenuOpen) {
      return;
    }

    const trigger = $("#tpl_trigger");

    if (tplMenuEl?.contains(e.target) || trigger?.contains(e.target)) {
      return;
    }

    closeTplMenu();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeTplMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (tplMenuOpen) {
      positionTplMenu();
    }
  });
};

const schedulePreview = () => {
  if (previewTimer) {
    clearTimeout(previewTimer);
  }

  previewTimer = setTimeout(() => runPreview(), 450);
};

const flushDraftSaveTimer = () => {
  if (draftSaveTimer) {
    clearTimeout(draftSaveTimer);
    draftSaveTimer = null;
  }
};

const scheduleSaveDraft = () => {
  if (!currentTemplateId || !editorApi) {
    return;
  }

  flushDraftSaveTimer();
  draftSaveTimer = setTimeout(() => {
    draftSaveTimer = null;
    saveDraftToServer({ silent: true });
  }, DRAFT_SAVE_DEBOUNCE_MS);
};

const fetchPublishedSource = async (id) => {
  try {
    const res = await fetch(
      `/api/templates/${encodeURIComponent(id)}/source?published=1`,
    );

    if (!res.ok) {
      return "";
    }

    const data = await res.json();
    return typeof data.source === "string" ? data.source : "";
  } catch {
    return "";
  }
};

const fetchEffectiveSource = async (id) => {
  try {
    const res = await fetch(`/api/templates/${encodeURIComponent(id)}/source`);

    if (!res.ok) {
      return { source: "", fromDraft: false };
    }

    const data = await res.json();
    return {
      source: typeof data.source === "string" ? data.source : "",
      fromDraft: Boolean(data.fromDraft),
    };
  } catch {
    return { source: "", fromDraft: false };
  }
};

const resolveEditorSource = (id, diskText) => {
  const trimmed = (diskText || "").trim();
  const fallback = getDefaultSource(id);

  if (trimmed) {
    return { text: diskText, hint: "已从已发布 views 加载" };
  }

  if (fallback) {
    return {
      text: fallback,
      hint: "磁盘为空或接口不可用，已填入内置演示模板（可改、可预览；保存草稿会写入 data/studio/）",
    };
  }

  return { text: "", hint: "无可用内容（可粘贴模板）" };
};

const saveDraftToServer = async (options = {}) => {
  const { silent = false } = options;

  if (!currentTemplateId || !editorApi) {
    return;
  }

  const source = editorApi.getValue();

  try {
    const res = await fetch(
      `/api/templates/${encodeURIComponent(currentTemplateId)}/draft`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      },
    );
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setStatus(data.error || "草稿保存失败", true);
      return;
    }

    if (!silent) {
      setStatus(`草稿已写入 data/studio/template-drafts.json（${data.updatedAt || "ok"}）`);
    }
  } catch (err) {
    setStatus(`草稿保存失败：${String(err.message || err)}`, true);
  }
};

const deleteDraftOnServer = async (id) => {
  const res = await fetch(`/api/templates/${encodeURIComponent(id)}/draft`, {
    method: "DELETE",
  });

  return res.ok;
};

const getPreviewIframes = () => [$("#preview_iframe_a"), $("#preview_iframe_b")];

/**
 * 在「背面」iframe 设置 srcdoc，待 load 后再显示，避免直接改可见 iframe 时的白屏闪烁。
 */
const applyPreviewSrcdoc = (srcdoc, epoch) => {
  const iframes = getPreviewIframes();
  const backIdx = 1 - previewFrontIndex;
  const back = iframes[backIdx];

  if (!back) {
    return;
  }

  let done = false;

  const finish = () => {
    if (done || epoch !== previewEpoch) {
      return;
    }

    done = true;
    clearTimeout(fallbackTimer);
    back.onload = null;

    iframes.forEach((f, i) => {
      if (!f) {
        return;
      }

      const show = i === backIdx;
      f.classList.toggle("is_preview_hidden", !show);

      if (show) {
        f.removeAttribute("aria-hidden");
      } else {
        f.setAttribute("aria-hidden", "true");
      }
    });
    previewFrontIndex = backIdx;
  };

  const fallbackTimer = setTimeout(finish, 2000);
  back.onload = () => {
    finish();
  };
  back.srcdoc = srcdoc;
};

const runPreview = async () => {
  if (!currentTemplateId || !editorApi) {
    return;
  }

  const source = editorApi.getValue();
  const epoch = ++previewEpoch;

  try {
    const res = await fetch("/api/templates/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: currentTemplateId, source }),
    });
    const data = await res.json();

    if (epoch !== previewEpoch) {
      return;
    }

    if (!data.ok) {
      setStatus(`预览错误：${data.message || "unknown"}`, true);
      return;
    }

    setStatus("预览已更新");
    applyPreviewSrcdoc(toSrcDoc(data.html), epoch);
  } catch (err) {
    if (epoch !== previewEpoch) {
      return;
    }

    setStatus(`请求失败：${String(err.message || err)}`, true);
  }
};

const loadTemplate = async (id) => {
  previewEpoch += 1;
  currentTemplateId = id;
  setTriggerLabel(id);
  highlightCurrentMenuItem();

  const eff = await fetchEffectiveSource(id);

  if (eff.source.trim() !== "") {
    editorApi.setValue(eff.source);
    setStatus(
      eff.fromDraft
        ? "已从服务端草稿加载（data/studio/template-drafts.json）"
        : "已从已发布 views 加载",
    );
  } else {
    const diskText = await fetchPublishedSource(id);
    const { text, hint } = resolveEditorSource(id, diskText);
    editorApi.setValue(text);
    setStatus(hint, !text.trim());
  }

  await runPreview();
};

const populateTemplateMenu = (templates) => {
  templateRegistry = templates;
  const menu = ensureTplMenuPortal();
  menu.innerHTML = "";
  const byGroup = new Map();

  templates.forEach((t) => {
    if (!byGroup.has(t.group)) {
      byGroup.set(t.group, []);
    }

    byGroup.get(t.group).push(t);
  });

  const order = ["pages", "layouts", "partials"];

  order.forEach((g) => {
    const list = byGroup.get(g);

    if (!list) {
      return;
    }

    const gh = document.createElement("li");
    gh.className = "tpl_menu_group";
    gh.textContent = g;
    menu.appendChild(gh);

    list.forEach((t) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tpl_menu_item";
      btn.dataset.id = t.id;
      btn.setAttribute("role", "option");
      btn.textContent = t.label;
      btn.addEventListener("click", async () => {
        closeTplMenu();
        flushDraftSaveTimer();
        await saveDraftToServer({ silent: true });
        await loadTemplate(t.id);
      });
      li.appendChild(btn);
      menu.appendChild(li);
    });
  });
};

const mountTextareaEditor = (mount) => {
  mount.innerHTML = "";
  const ta = document.createElement("textarea");
  ta.setAttribute("aria-label", "模板源码");
  ta.style.boxSizing = "border-box";
  ta.style.width = "100%";
  ta.style.height = "100%";
  ta.style.minHeight = "420px";
  ta.style.background = "#0d1117";
  ta.style.color = "#e6edf3";
  ta.style.border = "none";
  ta.style.padding = "0.75rem";
  ta.style.fontFamily = "ui-monospace, monospace";
  ta.style.fontSize = "13px";
  ta.style.lineHeight = "1.45";
  mount.appendChild(ta);
  ta.addEventListener("input", () => {
    schedulePreview();
    scheduleSaveDraft();
  });
  editorApi = {
    getValue: () => ta.value,
    setValue: (v) => {
      ta.value = v;
    },
  };
};

const tryInitMonaco = async () => {
  const mount = $("#editor_mount");
  const loaderMod = await import("https://esm.sh/@monaco-editor/loader@1.4.0");

  if (monacoLoadCancelled) {
    return;
  }

  const loader = loaderMod.default;
  loader.config({
    paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs" },
  });
  const monaco = await loader.init();

  if (monacoLoadCancelled) {
    return;
  }

  const ed = monaco.editor.create(mount, {
    value: "",
    language: "html",
    theme: "vs-dark",
    automaticLayout: true,
    fixedOverflowWidgets: true,
    overflowWidgetsDomNode: document.body,
    minimap: { enabled: true },
    fontSize: 13,
    tabSize: 2,
  });
  ed.onDidChangeModelContent(() => {
    schedulePreview();
    scheduleSaveDraft();
  });
  editorApi = {
    getValue: () => ed.getValue(),
    setValue: (v) => ed.setValue(v),
  };
};

const MONACO_TIMEOUT_MS = 10000;

const initEditor = async () => {
  const mount = $("#editor_mount");
  monacoLoadCancelled = false;
  editorApi = null;
  mount.innerHTML = "";

  const monacoTask = tryInitMonaco().catch((err) => {
    console.warn("Monaco 加载失败", err);
  });

  const timeoutTask = new Promise((resolve) => {
    setTimeout(() => resolve("timeout"), MONACO_TIMEOUT_MS);
  });

  const outcome = await Promise.race([
    monacoTask.then(() => (editorApi ? "monaco" : "monaco_empty")),
    timeoutTask,
  ]);

  if (outcome === "timeout") {
    monacoLoadCancelled = true;
    setStatus("Monaco 加载超时，已改用文本框编辑（仍可预览）", false);
  }

  if (!editorApi) {
    mountTextareaEditor(mount);
  }
};

const main = async () => {
  const trigger = $("#tpl_trigger");

  if (trigger) {
    trigger.textContent = "连接服务…";
  }

  const regRes = await fetch("/api/templates/registry");

  if (!regRes.ok) {
    setStatus("无法加载模板清单（请确认已启动 Node 且非生产关闭工作室）", true);
    if (trigger) {
      trigger.textContent = "API 不可用";
    }
    return;
  }

  const reg = await regRes.json();
  publishAllowed = Boolean(reg.publishAllowed);
  $("#btn_publish").hidden = !publishAllowed;

  populateTemplateMenu(reg.templates);

  const preferId = "page-home";
  const hasPrefer = templateRegistry.some((t) => t.id === preferId);
  const startId = hasPrefer ? preferId : templateRegistry[0]?.id;

  if (startId) {
    setTriggerLabel(startId);
  }

  setStatus("正在加载编辑器…");
  await initEditor();
  bindTplMenuOutsideClose();

  $("#tpl_trigger").addEventListener("click", (e) => {
    e.stopPropagation();
    if (tplMenuOpen) {
      closeTplMenu();
    } else {
      openTplMenu();
    }
  });

  $("#btn_save_draft").addEventListener("click", async () => {
    flushDraftSaveTimer();
    await saveDraftToServer({ silent: false });
  });

  $("#btn_reload_disk").addEventListener("click", async () => {
    if (!currentTemplateId) {
      return;
    }

    flushDraftSaveTimer();
    await deleteDraftOnServer(currentTemplateId);
    const diskText = await fetchPublishedSource(currentTemplateId);
    const { text, hint } = resolveEditorSource(currentTemplateId, diskText);
    editorApi.setValue(text);
    setStatus(`已丢弃服务端草稿。${hint}`);
    await runPreview();
  });

  $("#btn_publish").addEventListener("click", async () => {
    if (!currentTemplateId || !publishAllowed) {
      return;
    }

    flushDraftSaveTimer();
    await saveDraftToServer({ silent: true });
    const source = editorApi.getValue();

    try {
      const res = await fetch(`/api/templates/${encodeURIComponent(currentTemplateId)}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus(data.error || "发布失败", true);
        return;
      }

      setStatus(`已写入 views：${data.relPath}（服务端草稿已清除）`);
    } catch (err) {
      setStatus(String(err.message || err), true);
    }
  });

  $("#btn_refresh_preview").addEventListener("click", () => runPreview());

  $("#btn_fullscreen_preview").addEventListener("click", () => {
    $("#preview_col").classList.toggle("is_fullscreen");
  });

  document.querySelectorAll("[data-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const z = Number(btn.getAttribute("data-zoom")) || 1;
      $("#preview_wrap").style.setProperty("--studio-zoom", String(z));
    });
  });

  if (startId) {
    await loadTemplate(startId);
  } else {
    setTriggerLabel("");
    setStatus("无可用模板项", true);
  }
};

main().catch((err) => {
  setStatus(String(err.message || err), true);
  console.error(err);
  const trigger = $("#tpl_trigger");
  if (trigger) {
    trigger.textContent = "启动失败";
  }
});

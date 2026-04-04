/**
 * 模板工作室 SPA 逻辑：选模板、IndexedDB 草稿、Monaco/文本框、预览 iframe。
 * 配套 HTML：/admin/studio.html；API：/api/templates/*
 *
 * 预览：每次 POST /api/templates/preview 得到 HTML 后整份写入 iframe.srcdoc（见 toSrcDoc）。
 * 与 React 局部更新不同；且各模板结构不统一，无法像数据源页那样稳定地只 patch #main。
 * 若要更轻：可让 API 只返回片段 + 固定外壳（仍是一次替换整份 srcdoc，但体积更小）。
 */
import { del, get, set } from "./idb-draft-store.js";

import { getDefaultSource } from "./studio-defaults.js";

const draftKey = (id) => `bff-ssr-template-draft:${id}`;

const $ = (sel) => document.querySelector(sel);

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

const fetchDiskSource = async (id) => {
  try {
    const res = await fetch(`/api/templates/${encodeURIComponent(id)}/source`);

    if (!res.ok) {
      return "";
    }

    const data = await res.json();
    return typeof data.source === "string" ? data.source : "";
  } catch {
    return "";
  }
};

const resolveEditorSource = (id, diskText) => {
  const trimmed = (diskText || "").trim();
  const fallback = getDefaultSource(id);

  if (trimmed) {
    return { text: diskText, hint: "已从磁盘加载" };
  }

  if (fallback) {
    return {
      text: fallback,
      hint: "磁盘为空或接口不可用，已填入内置演示模板（与 views 一致，可改、可预览）",
    };
  }

  return { text: "", hint: "无可用内容（可粘贴模板）" };
};

/**
 * 首次进入或某条草稿为空时：拉磁盘 + 内置默认，写入 IndexedDB，便于离线/慢网也能读。
 */
const seedIndexedDbDrafts = async (templates) => {
  await Promise.all(
    templates.map(async (t) => {
      const key = draftKey(t.id);
      const existing = await get(key);

      if (existing && typeof existing.source === "string" && existing.source.trim() !== "") {
        return;
      }

      const diskText = await fetchDiskSource(t.id);
      const { text } = resolveEditorSource(t.id, diskText);

      if (!text.trim()) {
        return;
      }

      await set(key, {
        source: text,
        updatedAt: Date.now(),
        seeded: true,
      });
    }),
  );
};

const runPreview = async () => {
  if (!currentTemplateId || !editorApi) {
    return;
  }

  const source = editorApi.getValue();

  try {
    const res = await fetch("/api/templates/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId: currentTemplateId, source }),
    });
    const data = await res.json();

    if (!data.ok) {
      setStatus(`预览错误：${data.message || "unknown"}`, true);
      return;
    }

    setStatus("预览已更新");
    const iframe = $("#preview_iframe");
    iframe.srcdoc = toSrcDoc(data.html);
  } catch (err) {
    setStatus(`请求失败：${String(err.message || err)}`, true);
  }
};

const loadTemplate = async (id) => {
  currentTemplateId = id;
  setTriggerLabel(id);
  highlightCurrentMenuItem();
  const draft = await get(draftKey(id));

  if (draft && typeof draft.source === "string" && draft.source.trim() !== "") {
    editorApi.setValue(draft.source);
    setStatus(
      draft.seeded
        ? "已从 IndexedDB 读取（含首次自动同步的模板）"
        : "已从 IndexedDB 读取草稿",
    );
  } else {
    const diskText = await fetchDiskSource(id);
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
  ta.addEventListener("input", () => schedulePreview());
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
  ed.onDidChangeModelContent(() => schedulePreview());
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

  setStatus("正在把模板同步到 IndexedDB（仅填空项）…");
  await seedIndexedDbDrafts(reg.templates);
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
    if (!currentTemplateId) {
      return;
    }

    await set(draftKey(currentTemplateId), {
      source: editorApi.getValue(),
      updatedAt: Date.now(),
      seeded: false,
    });
    setStatus("草稿已写入 IndexedDB");
  });

  $("#btn_reload_disk").addEventListener("click", async () => {
    if (!currentTemplateId) {
      return;
    }

    await del(draftKey(currentTemplateId));
    const diskText = await fetchDiskSource(currentTemplateId);
    const { text, hint } = resolveEditorSource(currentTemplateId, diskText);
    editorApi.setValue(text);
    setStatus(`已丢弃草稿。${hint}`);
    await runPreview();
  });

  $("#btn_publish").addEventListener("click", async () => {
    if (!currentTemplateId || !publishAllowed) {
      return;
    }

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

      await del(draftKey(currentTemplateId));
      setStatus(`已写入磁盘：${data.relPath}`);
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

/**
 * 数据源管理页：读写 /api/data/store/*，右侧 iframe 预览 SSR 页面。
 * 开启写权限时：编辑区停止输入后自动防抖保存并刷新预览；仍可手动点「保存」立即落盘。
 *
 * 预览更新：同源 iframe 内用 fetch 拉最新 HTML，只替换 #main 内部（见 refreshSinglePreview）。
 * 这样复用已加载的 CSS 与布局外脚本，避免整页导航反复执行 main.js。
 * 这与 React 的 Fiber 级细粒度补丁不同；若要「只改某一商品行」需预览端 itself 用组件化方案。
 */
const $ = (id) => document.getElementById(id);

/** 停手后自动保存防抖：常见编辑器 / 表单多在 300–600ms；500ms 在「少打接口」与「跟手」之间折中 */
const AUTO_SAVE_DEBOUNCE_MS = 500;

const setStatus = (msg, isErr = false) => {
  const el = $("ds_status");
  el.textContent = msg || "";
  el.classList.toggle("err", Boolean(isErr));
};

const bust = (url) => {
  const u = new URL(url, window.location.origin);
  u.searchParams.set("_", String(Date.now()));
  return u.pathname + u.search;
};

const debounce = (fn, ms) => {
  let t = null;

  const wrapped = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      t = null;
      fn();
    }, ms);
  };

  wrapped.cancel = () => {
    clearTimeout(t);
    t = null;
  };

  return wrapped;
};

const loadMeta = async () => {
  const res = await fetch("/api/data/store/meta");
  const data = await res.json();
  return Boolean(data.writeAllowed);
};

const loadAll = async () => {
  const [pr, br] = await Promise.all([
    fetch("/api/data/store/products"),
    fetch("/api/data/store/banners"),
  ]);

  if (!pr.ok || !br.ok) {
    throw new Error("读取数据源失败");
  }

  const products = await pr.json();
  const banners = await br.json();
  $("ta_products").value = JSON.stringify(products, null, 2);
  $("ta_banners").value = JSON.stringify(banners, null, 2);
};

const PREVIEW_PATHS = {
  if_products: "/products",
  if_home: "/",
};

/**
 * 在已加载的同源预览 iframe 中只更新主内容区（布局里 express-ejs-layouts 注入在 #main）。
 * 失败或 iframe 未就绪时回退为整页 src 导航（带 cache-bust）。
 */
const refreshSinglePreview = async (iframeId, path) => {
  const iframe = $(iframeId);

  try {
    const doc = iframe.contentDocument;

    if (!doc || doc.readyState !== "complete") {
      iframe.src = bust(path);
      return;
    }

    const curMain = doc.querySelector("#main");

    if (!curMain) {
      iframe.src = bust(path);
      return;
    }

    const res = await fetch(path, { credentials: "same-origin", cache: "no-store" });

    if (!res.ok) {
      iframe.src = bust(path);
      return;
    }

    const html = await res.text();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const newMain = parsed.querySelector("#main");

    if (!newMain) {
      iframe.src = bust(path);
      return;
    }

    curMain.innerHTML = newMain.innerHTML;
    const nt = parsed.querySelector("title");

    if (nt && nt.textContent) {
      doc.title = nt.textContent;
    }
  } catch {
    iframe.src = bust(path);
  }
};

const refreshPreviews = () => {
  Promise.all([
    refreshSinglePreview("if_products", PREVIEW_PATHS.if_products),
    refreshSinglePreview("if_home", PREVIEW_PATHS.if_home),
  ]).catch(() => {});
};

/**
 * 并发代次：仅最后一次发起的保存完成后更新状态，避免乱序覆盖提示。
 */
const createSaveCoordinator = () => {
  let gen = 0;
  return {
    next: () => {
      gen += 1;
      return gen;
    },
    isLatest: (id) => id === gen,
  };
};

const productsSave = createSaveCoordinator();
const bannersSave = createSaveCoordinator();

const putProducts = async (body, saveId) => {
  const res = await fetch("/api/data/store/products", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));

  if (!productsSave.isLatest(saveId)) {
    return { skipped: true };
  }

  if (!res.ok) {
    return { ok: false, message: data.message || data.error || "保存失败" };
  }

  return { ok: true };
};

const putBanners = async (body, saveId) => {
  const res = await fetch("/api/data/store/banners", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));

  if (!bannersSave.isLatest(saveId)) {
    return { skipped: true };
  }

  if (!res.ok) {
    return { ok: false, message: data.message || data.error || "保存失败" };
  }

  return { ok: true };
};

const saveProducts = async (options = {}) => {
  const { refresh = true, statusOk = "products.json 已写入服务端", statusAuto = false } = options;
  const saveId = productsSave.next();
  let parsed;

  try {
    parsed = JSON.parse($("ta_products").value);
  } catch (e) {
    if (productsSave.isLatest(saveId)) {
      setStatus(`products JSON 无法解析：${e.message}`, true);
    }

    return;
  }

  try {
    const result = await putProducts(parsed, saveId);

    if (result.skipped) {
      return;
    }

    if (!result.ok) {
      setStatus(result.message, true);
      return;
    }

    const msg = statusAuto ? "products.json 已自动保存" : statusOk;
    setStatus(msg);

    if (refresh) {
      refreshPreviews();
    }
  } catch (e) {
    if (productsSave.isLatest(saveId)) {
      setStatus(String(e.message || e), true);
    }
  }
};

const saveBanners = async (options = {}) => {
  const { refresh = true, statusOk = "banners.json 已写入服务端", statusAuto = false } = options;
  const saveId = bannersSave.next();
  let parsed;

  try {
    parsed = JSON.parse($("ta_banners").value);
  } catch (e) {
    if (bannersSave.isLatest(saveId)) {
      setStatus(`banners JSON 无法解析：${e.message}`, true);
    }

    return;
  }

  try {
    const result = await putBanners(parsed, saveId);

    if (result.skipped) {
      return;
    }

    if (!result.ok) {
      setStatus(result.message, true);
      return;
    }

    const msg = statusAuto ? "banners.json 已自动保存" : statusOk;
    setStatus(msg);

    if (refresh) {
      refreshPreviews();
    }
  } catch (e) {
    if (bannersSave.isLatest(saveId)) {
      setStatus(String(e.message || e), true);
    }
  }
};

const main = async () => {
  let canWrite = false;

  const debouncedAutoProducts = debounce(() => {
    saveProducts({ statusAuto: true }).catch((e) => setStatus(String(e.message || e), true));
  }, AUTO_SAVE_DEBOUNCE_MS);

  const debouncedAutoBanners = debounce(() => {
    saveBanners({ statusAuto: true }).catch((e) => setStatus(String(e.message || e), true));
  }, AUTO_SAVE_DEBOUNCE_MS);

  try {
    canWrite = await loadMeta();
    $("btn_save_products").disabled = !canWrite;
    $("btn_save_banners").disabled = !canWrite;

    if (!canWrite) {
      setStatus("当前环境禁止写回 JSON（生产需 ALLOW_DATA_STORE_WRITE=1）");
    }

    await loadAll();

    if (canWrite) {
      setStatus(
        `已从服务端加载 JSON；停止输入约 ${AUTO_SAVE_DEBOUNCE_MS / 1000} 秒后自动保存并刷新预览，也可手动保存`,
      );
    }
  } catch (err) {
    setStatus(String(err.message || err), true);
  }

  if (canWrite) {
    $("ta_products").addEventListener("input", () => {
      debouncedAutoProducts();
    });

    $("ta_banners").addEventListener("input", () => {
      debouncedAutoBanners();
    });
  }

  $("btn_reload").addEventListener("click", async () => {
    debouncedAutoProducts.cancel();
    debouncedAutoBanners.cancel();

    try {
      await loadAll();
      setStatus("已重新加载");
      refreshPreviews();
    } catch (err) {
      setStatus(String(err.message || err), true);
    }
  });

  $("btn_save_products").addEventListener("click", () => {
    debouncedAutoProducts.cancel();
    saveProducts().catch((e) => setStatus(String(e.message || e), true));
  });

  $("btn_save_banners").addEventListener("click", () => {
    debouncedAutoBanners.cancel();
    saveBanners().catch((e) => setStatus(String(e.message || e), true));
  });

  $("btn_refresh_preview").addEventListener("click", refreshPreviews);
};

main();

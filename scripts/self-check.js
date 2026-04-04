import assert from "assert/strict";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import ejs from "ejs";

import { currency, truncateWords } from "../src/ejs-helpers.js";
import { listProducts, getProductById } from "../src/services/catalog.js";
import { getActiveBanners } from "../src/services/promotions.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const viewsDir = path.join(rootDir, "views");

const renderPage = (relativePath, ctx) =>
  new Promise((resolve, reject) => {
    const filePath = path.join(viewsDir, relativePath);
    const data = { ...ctx, currency, truncateWords };

    ejs.renderFile(filePath, data, { root: viewsDir }, (err, str) => {
      if (err) {
        reject(err);
        return;
      }

      resolve(str);
    });
  });

const compileTemplates = async () => {
  const samples = [
    {
      name: "home",
      file: "pages/home.ejs",
      ctx: {
        title: "首页",
        activeNav: "home",
        banners: getActiveBanners(),
        featured: listProducts().slice(0, 2),
      },
      expect: "服务端渲染",
    },
    {
      name: "products",
      file: "pages/products.ejs",
      ctx: {
        title: "商品列表",
        activeNav: "products",
        banners: getActiveBanners(),
        items: listProducts(),
      },
      expect: "商品列表",
    },
    {
      name: "product-detail",
      file: "pages/product-detail.ejs",
      ctx: {
        title: "机械键盘",
        activeNav: "products",
        product: getProductById("sku-1001"),
        related: listProducts().filter((p) => p.id !== "sku-1001").slice(0, 2),
      },
      expect: "机械键盘",
    },
    {
      name: "form-demo",
      file: "pages/form-demo.ejs",
      ctx: {
        title: "表单",
        activeNav: "demo",
        queryEcho: "ok",
        posted: null,
      },
      expect: "q",
    },
  ];

  for (const s of samples) {
    const html = await renderPage(s.file, s.ctx);
    assert.ok(html.includes(s.expect), `模板 ${s.name} 渲染结果应包含: ${s.expect}`);
  }
};

const fetchText = (port, pathname, headers = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: "127.0.0.1", port, path: pathname, method: "GET", headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      },
    );

    req.on("error", reject);
    req.end();
  });

const fetchResponse = (port, pathname, headers = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: "127.0.0.1", port, path: pathname, method: "GET", headers },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );

    req.on("error", reject);
    req.end();
  });

const requestJsonBody = (port, pathname, method, bodyObj) =>
  new Promise((resolve, reject) => {
    const body = JSON.stringify(bodyObj);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: pathname,
        method,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            statusCode: res.statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );

    req.on("error", reject);
    req.write(body);
    req.end();
  });

const requestNoBodyMethod = (port, pathname, method) =>
  new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: "127.0.0.1", port, path: pathname, method },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            statusCode: res.statusCode,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );

    req.on("error", reject);
    req.end();
  });

const integrationCheck = async () => {
  const { createApp } = await import("../src/app.js");
  const app = createApp({ isDev: true, noCache: true });
  const server = http.createServer(app);

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : null;
  assert.ok(port, "应能获取临时端口");

  try {
    const guide = await fetchText(port, "/guide");
    assert.ok(guide.includes("入门引导"), "GET /guide 应返回引导页");
    assert.ok(guide.includes("README"), "GET /guide 应包含与 README 同步的说明");

    const home = await fetchText(port, "/");
    assert.ok(home.includes("服务端渲染"), "GET / 应返回 SSR HTML");

    const products = await fetchText(port, "/products");
    assert.ok(products.includes("机械键盘"), "GET /products 应包含商品名");

    const missing = await fetchText(port, "/products/not-exists");
    assert.ok(missing.includes("商品不存在") || missing.includes("404"), "缺失商品应 404 页");

    const bff = await fetchText(port, "/bff/products");
    assert.ok(bff.includes("sku-1001"), "BFF JSON 应包含商品 id");

    const storeProductsRaw = await fetchText(port, "/api/data/store/products");
    const storeProducts = JSON.parse(storeProductsRaw);
    assert.ok(Array.isArray(storeProducts), "GET /api/data/store/products 应为 JSON 数组");
    assert.ok(
      storeProducts.some((p) => p && p.id === "sku-1001"),
      "数据源应包含 sku-1001（与 data/content/products.json 一致）",
    );

    const storeMetaRaw = await fetchText(port, "/api/data/store/meta");
    const storeMeta = JSON.parse(storeMetaRaw);
    assert.ok(storeMeta.writeAllowed === true, "GET /api/data/store/meta 应允许写回");

    const draftTemplateId = "page-error";
    const putDraft = await requestJsonBody(
      port,
      `/api/templates/${encodeURIComponent(draftTemplateId)}/draft`,
      "PUT",
      { source: "<p>self-check-draft</p>" },
    );
    assert.ok(putDraft.statusCode === 200, "PUT /api/templates/:id/draft 应 200");
    const srcDrafted = JSON.parse(
      (await fetchResponse(port, `/api/templates/${encodeURIComponent(draftTemplateId)}/source`))
        .body,
    );
    assert.ok(srcDrafted.fromDraft, "存在草稿时 GET source 应 fromDraft: true");
    assert.ok(
      String(srcDrafted.source).includes("self-check-draft"),
      "GET source 应返回草稿内容",
    );
    const delDraft = await requestNoBodyMethod(
      port,
      `/api/templates/${encodeURIComponent(draftTemplateId)}/draft`,
      "DELETE",
    );
    assert.ok(delDraft.statusCode === 200, "DELETE /api/templates/:id/draft 应 200");
    const srcAfterDel = JSON.parse(
      (await fetchResponse(port, `/api/templates/${encodeURIComponent(draftTemplateId)}/source`))
        .body,
    );
    assert.ok(!srcAfterDel.fromDraft, "删草稿后 GET source 应来自 views");
    assert.ok(
      !String(srcAfterDel.source).includes("self-check-draft"),
      "删草稿后不应残留自测正文",
    );

    const prodApp = createApp({
      isDev: false,
      noCache: true,
    });
    const prodServer = http.createServer(prodApp);
    await new Promise((resolve) => {
      prodServer.listen(0, "127.0.0.1", resolve);
    });
    const prodAddress = prodServer.address();
    const prodPort =
      typeof prodAddress === "object" && prodAddress ? prodAddress.port : null;
    assert.ok(prodPort, "应能获取生产模拟端口");

    try {
      const admin404 = await fetchResponse(prodPort, "/admin/templates");
      assert.ok(
        admin404.statusCode === 404,
        "生产模拟且无 Cookie 时 GET /admin/templates 应 404",
      );

      const aboutOptIn = await fetchResponse(
        prodPort,
        "/about?template_studio=1",
      );
      assert.ok(aboutOptIn.statusCode === 200, "GET /about?template_studio=1 应 200");
      assert.ok(
        aboutOptIn.body.includes("模板工作室"),
        "关于页应展示管理端相关文案或导航",
      );
      const setCookie = aboutOptIn.headers["set-cookie"];
      const cookieHeader = Array.isArray(setCookie)
        ? setCookie.map((c) => c.split(";")[0]).join("; ")
        : setCookie
          ? setCookie.split(";")[0]
          : "";
      assert.ok(
        cookieHeader.includes("bff_template_studio="),
        "关于页带 template_studio=1 时应下发开启管理端 Cookie",
      );

      const admin200 = await fetchResponse(prodPort, "/admin/templates", {
        Cookie: cookieHeader,
      });
      assert.ok(
        admin200.statusCode === 200,
        "携带 opt-in Cookie 后 GET /admin/templates 应 200",
      );
      assert.ok(
        admin200.body.includes("studio") || admin200.body.includes("模板"),
        "管理端页应返回工作室 HTML",
      );
    } finally {
      await new Promise((resolve) => prodServer.close(resolve));
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

const main = async () => {
  await compileTemplates();
  assert.ok(getProductById("missing") === null);
  await integrationCheck();
  console.log("self-check: OK");
};

main().catch((err) => {
  console.error("self-check: FAILED", err);
  process.exitCode = 1;
});

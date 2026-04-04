# `src/routes` 约定

## 命名

| 类型 | 约定 | 示例 |
|------|------|------|
| 顶层 Router 工厂（单文件） | `createXxxRouter`，`*.router.js` | `bff.router.js` |
| 子域聚合 + 多文件 | 目录 `xxx/index.js` + `*.route.js` | `pages/`、`admin/` |
| 仅挂载在子路径的 API | 放在 `api/` 下 | `api/template-studio.router.js` |
| SSR / 管理页注册函数 | `registerXxxRoutes(router)` 或 `registerXxxRoute(router, options)` | `pages/home.route.js`、`admin/template.route.js` |

## 挂载前缀（在 `app.js` 的 `createApp` 内）

| 前缀 | 模块 |
|------|------|
| `/` | `createPageRouter()` → `pages/index.js` |
| `/bff` | `createBffRouter()` |
| `/admin` | `createAdminRouter()` → `admin/index.js`（工作室开启时；含模板与数据源页） |
| `/api/data/store` | `createDataStoreApiRouter()`（**始终挂载**：读 / 写 JSON） |
| `/api/templates` | `createTemplateStudioApiRouter()`（工作室开启时） |

## 新增 SSR 页面

1. 在 `views/pages/` 增加 `.ejs`。
2. 在 `pages/` 新增 `xxx.route.js`，实现 `registerXxxRoutes(router)`。
3. 在 `pages/index.js` 中 `import` 并在合适顺序调用（动态路由如 `:id` 勿抢静态路径）。

## 新增管理端页面（sendFile 等）

1. 在 `admin/` 下新增 `xxx.route.js`，实现 `registerXxxAdminRoute(router, options)`（`options` 常含 `publicDir`）。
2. 在 `admin/index.js` 中调用注册函数。

## 管理端静态资源

- 模板工作室：`public/admin/studio.html` + `public/admin/js/*`，由 **`admin/template.route.js`** → **`GET /admin/templates`**。
- 数据源：`public/admin/datasource.html`，由 **`admin/datasource.route.js`** → **`GET /admin/datasource`**；配套 REST **`api/data-store.router.js`**（前缀 `/api/data/store`），JSON 见 **`data/content/`**。
- 模板草稿：`data/studio/template-drafts.json`，经 **`api/template-studio.router.js`** 的 **`PUT/DELETE /api/templates/:id/draft`**。

`express.static` 仍会提供同目录下其它静态 URL（如 `/admin/js/...`）。

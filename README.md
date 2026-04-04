# bff-ssr-render

学习用示例：**BFF（Backend for Frontend）** + **SSR（服务端渲染）** + **EJS**。HTML 在 Node 端拼装；同源提供 **`/bff/*` JSON**，便于对比「页面聚合」与「接口聚合」。可选 **模板工作室**（`/admin/templates`）与 **数据源页**（`/admin/datasource`）在浏览器里改 `data/content/` 业务 JSON、`data/studio/` 模板草稿等，由服务端读盘渲染。

- **站内引导**（运行服务后访问）：**`/guide`**
- **本文档**与 **`/guide`** 在环境变量、路由、部署要点上保持一致；若长期只维护一处，以 **README** 为权威来源并回写 `views/pages/guide.ejs`。

## 环境要求

| 项 | 版本 |
|----|------|
| Node.js | ≥ 22.14（见 `package.json` 的 `engines`） |
| 包管理 | 推荐 **pnpm** ≥ 10.9；亦可用 `npm` / `yarn` |

## 本地命令

| 命令 | 作用 |
|------|------|
| `pnpm install` | 安装依赖 |
| `pnpm start` | 生产式启动（`node src/server.js`） |
| `pnpm run dev` | 开发：`node --watch src/server.js` |
| `pnpm run check` | 编译若干 EJS + 内存 HTTP 集成检查 |

默认监听 `http://127.0.0.1:3000`；端口由环境变量 **`PORT`** 覆盖（Railway / Docker 会注入）。

## 环境变量

| 变量 | 说明 | 默认 |
|------|------|------|
| `PORT` | HTTP 端口 | `3000` |
| `NODE_ENV` | `production` 时启用视图缓存，错误页不暴露详情 | 未设则按开发 |
| `TEMPLATE_STUDIO` | `1` 时在生产也挂载工作室与 `/api/templates/*`、`/admin/*`（含数据源页） | 开发模式默认开启 |

## 技术栈

| 部分 | 说明 |
|------|------|
| 运行时 | Node.js（ESM） |
| 框架 | Express |
| 模板 | EJS + express-ejs-layouts |
| 静态资源 | `public/`；管理端：`public/admin/`（`studio.html`、`datasource.html`、`js/`） |

## `app.js` 与 `server.js`

| 文件 | 职责 |
|------|------|
| **`src/app.js`** | **`createApp(options)`**：中间件、路由、错误处理；**不** `listen`。Cookie/查询等解析后写入 **`res.locals.templateStudioEnabled`**，供顶栏是否显示「模板工作室 / 数据源」链接。 |
| **`src/server.js`** | 进程入口：`createApp()` → `app.listen(PORT)`。`pnpm start` / Docker / Railway 只启动此文件。 |

## 路由速查

约定细节见 **`src/routes/README.md`**。

### SSR 页面

| 路径 | 说明 |
|------|------|
| `/guide` | 入门引导（与 README 同步主旨） |
| `/` | 首页 |
| `/products` | 商品列表 |
| `/products/:id` | 商品详情 |
| `/about` | 关于 |
| `/demo/form` | 表单 GET/POST 演示 |

### BFF（JSON）

| 路径 | 说明 |
|------|------|
| `GET /bff/home` | 首页用聚合数据 |
| `GET /bff/products` | 商品列表 + 活动条 |
| `GET /bff/products/:id` | 单商品 + 相关推荐 |

### 数据源（JSON 文件，始终挂载读 API）

商品与横幅数据来自 **`data/content/products.json`**、**`data/content/banners.json`**。SSR、`/bff/*`、模板预览 mock 均通过 `src/services/catalog.js`、`promotions.js` 读同一套文件。

| 路径 | 说明 |
|------|------|
| `GET /api/data/store/meta` | `{ writeAllowed: true }`（数据源页依赖此项） |
| `GET /api/data/store/products` | 原始商品数组（与磁盘一致） |
| `GET /api/data/store/banners` | 原始横幅数组 |
| `PUT /api/data/store/products` | 校验后写回 `data/content/products.json` |
| `PUT /api/data/store/banners` | 校验后写回 `data/content/banners.json` |

管理 UI：**`GET /admin/datasource`**（与工作室同属 `TEMPLATE_STUDIO` 或开发模式）编辑 JSON。**停手约 0.5s 自动防抖保存**（可调 `datasource-app.js` 中 `AUTO_SAVE_DEBOUNCE_MS`），亦可手动点保存。预览区在 iframe 已加载后通过 **fetch 最新 HTML 并只替换 `#main` 内部** 更新主内容（复用 CSS 与布局外脚本）；未就绪时回退为整页 `src` 刷新——与 React 逐节点更新不同，但比反复整页导航更轻。

### 管理端与工作室 API（`TEMPLATE_STUDIO` 开启或开发模式）

| 路径 | 说明 |
|------|------|
| `GET /admin/templates` | 模板工作室（`public/admin/studio.html`） |
| `GET /admin/datasource` | 数据源页（`public/admin/datasource.html`） |
| `GET /api/templates/registry` | 可编辑模板清单 |
| `GET /api/templates/:id/source` | 有效源码：有草稿则 `data/studio/template-drafts.json`，否则 `views/`；`?published=1` 强制已发布稿 |
| `PUT /api/templates/:id/draft` | 写草稿到 `data/studio/template-drafts.json` |
| `DELETE /api/templates/:id/draft` | 删除该模板草稿条目 |
| `POST /api/templates/preview` | 服务端渲染预览 |
| `POST /api/templates/:id/publish` | 写回 `views/` 并清除该模板草稿 |

工作室与数据源前端：**`public/admin/js/`**（`studio-app.js`、`datasource-app.js`、`studio-defaults.js` 等）。

## 站点导航（SSR 顶栏）

`views/partials/header.ejs` 在 **`templateStudioEnabled`**（来自 **`res.locals`**）为真时显示 **模板工作室**、**数据源** 链向 `/admin/templates`、`/admin/datasource`；与 `app.js` 是否挂载 `/admin` 一致，避免生产误链到 404。

## 模板工作室（安全与数据）

- 预览在**服务端**执行 EJS：**勿**对公网暴露未鉴权的工作室。
- 草稿：**`data/studio/template-drafts.json`**（`PUT/DELETE /api/templates/:id/draft`；工作室内约 0.5s 防抖自动保存）。
- 可编辑清单：`src/config/editable-templates.js`；预览 mock：`src/services/template-preview-mocks.js`。
- 预览结果写入 **`iframe.srcdoc`**（各模板结构不一，未采用数据源页那种固定 `#main` patch）；前端用 **双缓冲 iframe**，在背面加载完成后再切换显示，减轻整文档替换时的白屏闪动。

## 仓库结构（摘要）

```
bff-ssr-render/
├── data/
│   ├── content/               # 站点业务数据（SSR / BFF / 预览共用）
│   │   ├── products.json
│   │   └── banners.json
│   └── studio/                # 工作室元数据（与 views 发布稿分离）
│       └── template-drafts.json
├── Dockerfile
├── src/
│   ├── server.js              # listen
│   ├── app.js                 # createApp()
│   ├── paths.js               # 项目根、DATA_DIR、content/studio 路径
│   ├── ejs-helpers.js
│   ├── config/
│   │   └── editable-templates.js
│   ├── data-store/            # JSON 读写与校验（json-files.js、validate.js）
│   ├── routes/
│   │   ├── README.md
│   │   ├── admin/
│   │   │   ├── index.js
│   │   │   ├── datasource.route.js
│   │   │   └── template.route.js
│   │   ├── bff.router.js
│   │   ├── api/
│   │   │   ├── data-store.router.js
│   │   │   └── template-studio.router.js
│   │   └── pages/
│   │       ├── index.js
│   │       ├── guide.route.js
│   │       ├── home.route.js
│   │       ├── about.route.js
│   │       ├── form-demo.route.js
│   │       └── products.route.js
│   └── services/
├── views/
├── public/
│   ├── admin/
│   │   ├── studio.html
│   │   ├── datasource.html
│   │   └── js/
│   ├── css/
│   └── js/
│       └── main.js
└── scripts/
    └── self-check.js
```

## Railway / Docker

1. **`Dockerfile`**：Node 22 Alpine + pnpm，`CMD ["node","src/server.js"]`。构建阶段会 **`mkdir -p /app/data/content /app/data/studio`**，再 **`chown -R node:node /app`**，并对 **`/app/data`**、**`/app/views`** 执行 **`chmod -R u+rwX`**，使进程用户 **`node`**（uid 通常 **1000**）能写入：
   - `data/content/*.json`（数据源页）
   - `data/studio/template-drafts.json`（模板草稿）
   - `views/**/*.ejs`（模板发布）
2. **卷挂载**：若用空卷覆盖 **`/app/data`**（或子路径），镜像内的 `chown` **不会**改到卷内文件；须在平台上把数据卷属主设为 **uid 1000**（或配置 **fsGroup** / **securityContext**，依平台文档），否则管理端保存会报 `EACCES`。
3. Railway：连接仓库 → Dockerfile 构建；平台设置 **`PORT`**。
4. 生产默认 **`NODE_ENV=production`** 时不挂载工作室；需云端工作室时设 **`TEMPLATE_STUDIO=1`** 并自担风险。
5. 本地可执行：`pnpm run check`；有 Docker 时：`docker build -t bff-ssr-render .`。

## 生产检查清单

- 运行 `pnpm run check`。
- 手工打开 `/guide`、`/`、`/products`、新标签 `GET /bff/products`；若开启管理端，点顶栏「数据源」试自动保存与预览。
- 生产环境若开启管理端，管理页会直接写 `data/content/`、`data/studio/` 与 `views/`；请确保容器/卷对相应路径可写，并评估暴露风险。

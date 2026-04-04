# bff-ssr-render

学习用示例：**BFF（Backend for Frontend）** + **SSR（服务端渲染）** + **EJS**。HTML 在 Node 端拼装；同源提供 **`/bff/*` JSON**，便于对比「页面聚合」与「接口聚合」。可选 **模板工作室**（`/admin/templates`）在浏览器里改 EJS，由服务端执行预览。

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
| `ALLOW_TEMPLATE_PUBLISH` | `1` 时允许工作室把内容写回 `views/` | 关闭 |
| `ALLOW_DATA_STORE_WRITE` | `1` 时允许通过 API 写回 `data/*.json`（生产）；开发模式默认可写 | 关闭 |

## 技术栈

| 部分 | 说明 |
|------|------|
| 运行时 | Node.js（ESM） |
| 框架 | Express |
| 模板 | EJS + express-ejs-layouts |
| 静态资源 | `public/`；管理端 SPA：`public/admin/`（`studio.html` + `js/`） |

## `app.js` 与 `server.js`

| 文件 | 职责 |
|------|------|
| **`src/app.js`** | **`createApp(options)`**：中间件、路由、错误处理；**不** `listen`。供自检、测试挂载内存 HTTP Server。 |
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

商品与横幅数据来自仓库根目录 **`data/products.json`**、**`data/banners.json`**。SSR、`/bff/*`、模板预览 mock 均通过 `src/services/catalog.js`、`promotions.js` 读同一套文件。

| 路径 | 说明 |
|------|------|
| `GET /api/data/store/meta` | `{ writeAllowed }`：当前是否允许 PUT 写回 |
| `GET /api/data/store/products` | 原始商品数组（与磁盘一致） |
| `GET /api/data/store/banners` | 原始横幅数组 |
| `PUT /api/data/store/products` | 校验后写回 `data/products.json`（禁写时 403） |
| `PUT /api/data/store/banners` | 校验后写回 `data/banners.json` |

管理 UI：**`GET /admin/datasource`**（与工作室同属 `TEMPLATE_STUDIO` 或开发模式）编辑 JSON，保存后右侧 iframe 刷新即可看到 SSR 新数据，实现**模板与数据分离配置**。

### 管理端与工作室 API（`TEMPLATE_STUDIO` 开启或开发模式）

| 路径 | 说明 |
|------|------|
| `GET /admin/templates` | 模板工作室（`public/admin/studio.html`） |
| `GET /admin/datasource` | 数据源页（`public/admin/datasource.html`） |
| `GET /api/templates/registry` | 可编辑模板清单 |
| `GET /api/templates/:id/source` | 读磁盘模板 |
| `POST /api/templates/preview` | 服务端渲染预览 |
| `POST /api/templates/:id/publish` | 写回磁盘（需 `ALLOW_TEMPLATE_PUBLISH=1`） |

工作室与数据源前端：**`public/admin/js/`**（`studio-app.js`、`datasource-app.js`、`studio-defaults.js`、`idb-draft-store.js`）。

## 模板工作室（安全与数据）

- 预览在**服务端**执行 EJS：**勿**对公网暴露未鉴权的工作室。
- 草稿：**IndexedDB**（`public/admin/js/idb-draft-store.js`）。
- 可编辑清单：`src/config/editable-templates.js`；预览 mock：`src/services/template-preview-mocks.js`。

## 仓库结构（摘要）

```
bff-ssr-render/
├── data/
│   ├── products.json          # 商品数据源（API / 服务层读取）
│   └── banners.json           # 横幅数据源
├── Dockerfile
├── src/
│   ├── server.js              # listen
│   ├── app.js                 # createApp()
│   ├── ejs-helpers.js
│   ├── config/
│   │   └── editable-templates.js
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
│   ├── data-store/            # JSON 读写与校验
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

1. **`Dockerfile`**：Node 22 Alpine + pnpm，`CMD ["node","src/server.js"]`。
2. Railway：连接仓库 → Dockerfile 构建；平台设置 **`PORT`**。
3. 生产默认 **`NODE_ENV=production`** 时不挂载工作室；需云端工作室时设 **`TEMPLATE_STUDIO=1`** 并自担风险。
4. 本地可执行：`pnpm run check`；有 Docker 时：`docker build -t bff-ssr-render .`。

## 生产检查清单

- 运行 `pnpm run check`。
- 手工打开 `/guide`、`/`、`/products`、新标签 `GET /bff/products`。
- 勿在生产随意开启 `ALLOW_TEMPLATE_PUBLISH` 或 `ALLOW_DATA_STORE_WRITE`（除非容器/卷可写且你接受通过管理页改 JSON）。

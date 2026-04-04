<<<<<<< HEAD
# bff-ssr-render
=======
# bff-ssr-render

学习用示例：**BFF（Backend for Frontend）** + **SSR（服务端渲染）** + **Nunjucks** 模板。语法风格接近 Liquid / Jinja（标签、插值、布局继承、过滤器）。

## 环境要求

- Node.js **≥ 18**

## 安装与运行

```bash
npm install
npm start
```

默认监听 `http://127.0.0.1:3000`（可通过环境变量 `PORT` 修改）。

开发时监听进程重启：

```bash
npm run dev
```

自检（模板编译 + 内存集成请求）：

```bash
npm run check
```

## 技术栈

| 部分 | 说明 |
|------|------|
| 框架 | Express |
| 模板 | Nunjucks（`views/**/*.njk`） |
| 静态资源 | `public/`（CSS / JS） |

开发模式下 Nunjucks 会监视模板变更，依赖 **chokidar**。

## 目录结构

```
bff-ssr-render/
├── src/
│   ├── server.js          # 入口：启动监听
│   ├── server-app.js      # createApp()，便于测试/自检挂载
│   ├── nunjucks-filters.js
│   ├── routes/
│   │   ├── pages.js       # SSR 页面路由
│   │   └── bff.js         # BFF JSON 路由
│   └── services/          # 模拟下游数据
├── views/                 # Nunjucks 模板
├── public/                # 静态前端资源
└── scripts/
    └── self-check.js      # npm run check
```

## 路由说明

### 页面（SSR）

| 路径 | 说明 |
|------|------|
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

页面路由与 BFF 当前复用同一套 `services/` 数据；实际项目中可把 BFF 独立部署，由页面服务 HTTP 调用聚合接口后再 `render`。

## 生产环境提示

将 `NODE_ENV=production` 时，会关闭模板文件监视、启用模板缓存，并简化错误页信息。部署前请在目标环境执行 `npm run check` 与手工验收关键页面。
>>>>>>> master

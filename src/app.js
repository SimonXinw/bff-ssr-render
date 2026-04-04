/**
 * Express 应用工厂：导出 createApp(options)，不负责 listen。
 * - 进程入口监听：src/server.js
 * - 测试 / 自检：scripts/self-check.js 等 import createApp 后挂到内存 HTTP Server
 */
import cookieParser from "cookie-parser";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import expressLayouts from "express-ejs-layouts";

import { registerEjsLocals } from "./ejs-helpers.js";
import { createAdminRouter } from "./routes/admin/index.js";
import { createDataStoreApiRouter } from "./routes/api/data-store.router.js";
import { createTemplateStudioApiRouter } from "./routes/api/template-studio.router.js";
import { createBffRouter } from "./routes/bff.router.js";
import { createPageRouter } from "./routes/pages/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const viewsDir = path.join(rootDir, "views");
const publicDir = path.join(rootDir, "public");

const TEMPLATE_STUDIO_COOKIE = "bff_template_studio";
const TEMPLATE_STUDIO_QUERY = "template_studio";

export const createApp = (options = {}) => {
  const isDev = options.isDev ?? process.env.NODE_ENV !== "production";
  const noCache = options.noCache ?? isDev;
  const app = express();

  app.set("views", viewsDir);
  app.set("view engine", "ejs");
  app.use(expressLayouts);
  app.set("layout", "layouts/base");
  app.set("view cache", options.viewCache ?? !noCache);

  registerEjsLocals(app);

  app.use(cookieParser());
  app.use((req, res, next) => {
    const fromAboutOptIn =
      req.method === "GET" &&
      req.path === "/about" &&
      req.query[TEMPLATE_STUDIO_QUERY] === "1";

    if (fromAboutOptIn) {
      res.cookie(TEMPLATE_STUDIO_COOKIE, "1", {
        httpOnly: true,
        sameSite: "lax",
        secure: !isDev,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }

    const templateStudioEnabled =
      isDev ||
      process.env.TEMPLATE_STUDIO === "1" ||
      req.cookies?.[TEMPLATE_STUDIO_COOKIE] === "1" ||
      fromAboutOptIn;

    res.locals.templateStudioEnabled = templateStudioEnabled;
    next();
  });

  app.use(express.static(publicDir));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  const dataStoreWriteAllowed =
    isDev || process.env.ALLOW_DATA_STORE_WRITE === "1";

  app.use(
    "/api/data/store",
    createDataStoreApiRouter({ allowWrite: dataStoreWriteAllowed }),
  );

  const templateStudioApiRouter = createTemplateStudioApiRouter({ viewsDir });
  const adminRouter = createAdminRouter({ publicDir });

  const requireTemplateStudio = (notFound) => (req, res, next) => {
    if (res.locals.templateStudioEnabled) {
      next();
      return;
    }

    notFound(req, res);
  };

  app.use(
    "/api/templates",
    requireTemplateStudio((req, res) => {
      res.status(404).json({ error: "Not Found" });
    }),
    templateStudioApiRouter,
  );

  app.use(
    "/admin",
    requireTemplateStudio((req, res) => {
      res.status(404).render("pages/error", {
        title: "页面未找到",
        statusCode: 404,
        message: "请求的地址不存在。",
      });
    }),
    adminRouter,
  );

  app.use("/bff", createBffRouter());
  app.use("/", createPageRouter());

  app.use((req, res) => {
    res.status(404).render("pages/error", {
      title: "页面未找到",
      statusCode: 404,
      message: "请求的地址不存在。",
    });
  });

  app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;

    if (res.headersSent) {
      next(err);
      return;
    }

    res.status(statusCode).render("pages/error", {
      title: "出错了",
      statusCode,
      message: isDev ? String(err.message || err) : "服务器暂时无法处理请求。",
    });
  });

  return app;
};

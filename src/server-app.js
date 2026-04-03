import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import nunjucks from "nunjucks";

import { registerNunjucksFilters } from "./nunjucks-filters.js";
import { createBffRouter } from "./routes/bff.js";
import { createPageRouter } from "./routes/pages.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const viewsDir = path.join(rootDir, "views");
const publicDir = path.join(rootDir, "public");

export const createApp = (options = {}) => {
  const isDev = options.isDev ?? process.env.NODE_ENV !== "production";
  const watchTemplates = options.watch ?? isDev;
  const app = express();

  const njEnv = nunjucks.configure(viewsDir, {
    autoescape: true,
    express: app,
    watch: watchTemplates,
    noCache: options.noCache ?? isDev,
  });

  registerNunjucksFilters(njEnv);

  app.set("view engine", "njk");

  app.use(express.static(publicDir));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  app.use("/bff", createBffRouter());
  app.use("/", createPageRouter());

  app.use((req, res) => {
    res.status(404).render("pages/error.njk", {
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

    res.status(statusCode).render("pages/error.njk", {
      title: "出错了",
      statusCode,
      message: isDev ? String(err.message || err) : "服务器暂时无法处理请求。",
    });
  });

  return app;
};

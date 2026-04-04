import { Router } from "express";

import { registerDatasourceAdminRoute } from "./datasource.route.js";
import { registerTemplateStudioAdminRoute } from "./template.route.js";

/**
 * 管理端路由聚合（与 pages/index.js 类似：目录内按功能拆分 *.route.js）
 * 挂载前缀：/admin
 */
export const createAdminRouter = (options) => {
  const router = Router();

  registerTemplateStudioAdminRoute(router, options);
  registerDatasourceAdminRoute(router, options);

  return router;
};

import { Router } from "express";

import { registerAboutRoutes } from "./about.route.js";
import { registerFormDemoRoutes } from "./form-demo.route.js";
import { registerGuideRoutes } from "./guide.route.js";
import { registerHomeRoutes } from "./home.route.js";
import { registerProductRoutes } from "./products.route.js";

/**
 * SSR 页面路由聚合。
 * 注册顺序敏感：/guide、/ 等静态路径先于 /products/:id。
 */
export const createPageRouter = () => {
  const router = Router();

  registerGuideRoutes(router);
  registerHomeRoutes(router);
  registerAboutRoutes(router);
  registerFormDemoRoutes(router);
  registerProductRoutes(router);

  return router;
};

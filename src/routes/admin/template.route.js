import path from "path";

/**
 * 模板工作室入口（静态 SPA，非 EJS）
 * 挂载前缀由上层 /admin 决定 → 本文件注册路径 /templates → GET /admin/templates
 *
 * 静态文件：public/admin/studio.html
 */
export const registerTemplateStudioAdminRoute = (router, options) => {
  const { publicDir } = options;

  router.get("/templates", (req, res) => {
    res.sendFile(path.join(publicDir, "admin", "studio.html"));
  });
};

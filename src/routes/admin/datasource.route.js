import path from "path";

/**
 * 数据源配置页（编辑 data/content/*.json，SSR/BFF/模板预览共用）
 * GET /admin/datasource → public/admin/datasource.html
 */
export const registerDatasourceAdminRoute = (router, options) => {
  const { publicDir } = options;

  router.get("/datasource", (req, res) => {
    res.sendFile(path.join(publicDir, "admin", "datasource.html"));
  });
};

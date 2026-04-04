/**
 * 站点首页（SSR 示例：精选商品 + 横幅）
 * GET /
 */
import { listProducts } from "../../services/catalog.js";
import { getActiveBanners } from "../../services/promotions.js";

export const registerHomeRoutes = (router) => {
  router.get("/", (req, res, next) => {
    try {
      const banners = getActiveBanners();
      const products = listProducts();
      const featured = products.filter((p) =>
        ["sku-1001", "sku-1003"].includes(p.id),
      );

      res.render("pages/home", {
        title: "首页",
        activeNav: "home",
        banners,
        featured,
      });
    } catch (err) {
      next(err);
    }
  });
};

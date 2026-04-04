/**
 * 商品列表与详情（注意：必须先注册 /products 再注册 /products/:id）
 * GET /products
 * GET /products/:id
 */
import { listProducts, getProductById } from "../../services/catalog.js";
import { getActiveBanners } from "../../services/promotions.js";

export const registerProductRoutes = (router) => {
  router.get("/products", (req, res, next) => {
    try {
      const banners = getActiveBanners();
      const items = listProducts();

      res.render("pages/products", {
        title: "商品列表",
        activeNav: "products",
        banners,
        items,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/products/:id", (req, res, next) => {
    try {
      const product = getProductById(req.params.id);

      if (!product) {
        res.status(404).render("pages/error", {
          title: "商品不存在",
          statusCode: 404,
          message: "未找到对应商品。",
        });
        return;
      }

      const related = listProducts()
        .filter((p) => p.id !== product.id)
        .slice(0, 2);

      res.render("pages/product-detail", {
        title: product.name,
        activeNav: "products",
        product,
        related,
      });
    } catch (err) {
      next(err);
    }
  });
};

import { Router } from "express";

import { listProducts, getProductById } from "../services/catalog.js";
import { getActiveBanners } from "../services/promotions.js";

/**
 * SSR 页面：服务端拉取（或调用）BFF 同源数据后渲染 HTML
 */
export const createPageRouter = () => {
  const router = Router();

  router.get("/", (req, res, next) => {
    try {
      const banners = getActiveBanners();
      const products = listProducts();
      const featured = products.filter((p) =>
        ["sku-1001", "sku-1003"].includes(p.id),
      );

      res.render("pages/home.njk", {
        title: "首页",
        activeNav: "home",
        banners,
        featured,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/products", (req, res, next) => {
    try {
      const banners = getActiveBanners();
      const items = listProducts();

      res.render("pages/products.njk", {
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
        res.status(404).render("pages/error.njk", {
          title: "商品不存在",
          statusCode: 404,
          message: "未找到对应商品。",
        });
        return;
      }

      const related = listProducts()
        .filter((p) => p.id !== product.id)
        .slice(0, 2);

      res.render("pages/product-detail.njk", {
        title: product.name,
        activeNav: "products",
        product,
        related,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/about", (req, res) => {
    res.render("pages/about.njk", {
      title: "关于",
      activeNav: "about",
    });
  });

  router.get("/demo/form", (req, res) => {
    res.render("pages/form-demo.njk", {
      title: "表单与模板变量",
      activeNav: "demo",
      queryEcho: req.query.q || "",
      posted: null,
    });
  });

  router.post("/demo/form", (req, res) => {
    const name = String(req.body.name || "").trim();
    const message = String(req.body.message || "").trim();

    res.render("pages/form-demo.njk", {
      title: "表单与模板变量",
      activeNav: "demo",
      queryEcho: "",
      posted: { name, message },
    });
  });

  return router;
};

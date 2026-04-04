import { Router } from "express";

import { listProducts, getProductById } from "../services/catalog.js";
import { getActiveBanners } from "../services/promotions.js";

/**
 * BFF（Backend for Frontend）JSON 路由
 * 挂载前缀：/bff
 *
 * 与 SSR 页面共用 services/，演示「页面聚合」与「接口聚合」可复用同一套数据层。
 */
export const createBffRouter = () => {
  const router = Router();

  router.get("/home", (req, res) => {
    res.json({
      generatedAt: new Date().toISOString(),
      banners: getActiveBanners(),
      featuredProductIds: ["sku-1001", "sku-1003"],
    });
  });

  router.get("/products", (req, res) => {
    res.json({
      items: listProducts(),
      banners: getActiveBanners(),
    });
  });

  router.get("/products/:id", (req, res) => {
    const product = getProductById(req.params.id);

    if (!product) {
      res.status(404).json({ error: "not_found" });
      return;
    }

    res.json({
      product,
      related: listProducts().filter((p) => p.id !== product.id).slice(0, 2),
    });
  });

  return router;
};

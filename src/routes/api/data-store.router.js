import { Router } from "express";

import {
  readBannersRaw,
  readProductsRaw,
  writeBannersRaw,
  writeProductsRaw,
} from "../../data-store/json-files.js";
import {
  validateBannersPayload,
  validateProductsPayload,
} from "../../data-store/validate.js";

/**
 * JSON 文件数据源 HTTP API（与 admin/datasource 页配套）
 * 挂载前缀：/api/data/store
 *
 * GET：只读，供管理页加载与调试。
 * PUT：校验后写回 data/content/*.json。
 */
export const createDataStoreApiRouter = () => {
  const router = Router();

  router.get("/meta", (req, res) => {
    res.json({ writeAllowed: true });
  });

  router.get("/products", (req, res, next) => {
    try {
      res.json(readProductsRaw());
    } catch (err) {
      next(err);
    }
  });

  router.get("/banners", (req, res, next) => {
    try {
      res.json(readBannersRaw());
    } catch (err) {
      next(err);
    }
  });

  router.put("/products", (req, res) => {
    const msg = validateProductsPayload(req.body);

    if (msg) {
      res.status(400).json({ error: "validation", message: msg });
      return;
    }

    try {
      writeProductsRaw(req.body);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: "write_failed", message: String(err.message) });
    }
  });

  router.put("/banners", (req, res) => {
    const msg = validateBannersPayload(req.body);

    if (msg) {
      res.status(400).json({ error: "validation", message: msg });
      return;
    }

    try {
      writeBannersRaw(req.body);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: "write_failed", message: String(err.message) });
    }
  });

  return router;
};

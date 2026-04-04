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
 * PUT：写回 data/*.json；生产环境需 ALLOW_DATA_STORE_WRITE=1（开发模式在挂载本路由时默认可写）。
 */
export const createDataStoreApiRouter = (options) => {
  const { allowWrite } = options;
  const router = Router();

  router.get("/meta", (req, res) => {
    res.json({ writeAllowed: Boolean(allowWrite) });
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
    if (!allowWrite) {
      res.status(403).json({ error: "write_disabled" });
      return;
    }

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
    if (!allowWrite) {
      res.status(403).json({ error: "write_disabled" });
      return;
    }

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

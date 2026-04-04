import fs from "fs/promises";
import path from "path";
import { Router } from "express";
import ejs from "ejs";

import { EDITABLE_TEMPLATES, getEditableTemplateById } from "../../config/editable-templates.js";
import { currency, truncateWords } from "../../ejs-helpers.js";
import { getPreviewLocalsForTemplateId } from "../../services/template-preview-mocks.js";

/**
 * 模板工作室 JSON API
 * 挂载前缀：/api/templates
 *
 * 与 public/admin/js/studio-app.js 配套；预览在服务端执行 EJS，勿对公网开放未鉴权实例。
 */
const mergeTemplateLocals = (data) => ({
  ...data,
  currency,
  truncateWords,
});

export const createTemplateStudioApiRouter = (options) => {
  const { viewsDir } = options;
  const router = Router();

  router.get("/registry", (req, res) => {
    res.json({
      templates: EDITABLE_TEMPLATES.map(({ id, relPath, label, group }) => ({
        id,
        relPath,
        label,
        group,
      })),
      publishAllowed: process.env.ALLOW_TEMPLATE_PUBLISH === "1",
    });
  });

  router.post("/preview", (req, res) => {
    const { templateId, source } = req.body || {};
    const entry = getEditableTemplateById(templateId);

    if (!entry || typeof source !== "string") {
      res.status(400).json({ error: "bad_request" });
      return;
    }

    const abs = path.join(viewsDir, entry.relPath);
    const locals = mergeTemplateLocals(getPreviewLocalsForTemplateId(templateId));

    try {
      const html = ejs.render(source, locals, {
        filename: abs,
        root: viewsDir,
        views: [viewsDir],
      });
      res.json({ ok: true, html });
    } catch (err) {
      res.status(200).json({
        ok: false,
        message: String(err.message || err),
      });
    }
  });

  router.get("/:id/source", async (req, res, next) => {
    const entry = getEditableTemplateById(req.params.id);

    if (!entry) {
      res.status(404).json({ error: "unknown_template" });
      return;
    }

    const abs = path.join(viewsDir, entry.relPath);

    try {
      const source = await fs.readFile(abs, "utf8");
      res.json({ id: entry.id, relPath: entry.relPath, source });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/publish", async (req, res, next) => {
    if (process.env.ALLOW_TEMPLATE_PUBLISH !== "1") {
      res.status(403).json({ error: "publish_disabled" });
      return;
    }

    const entry = getEditableTemplateById(req.params.id);
    const source = req.body?.source;

    if (!entry || typeof source !== "string") {
      res.status(400).json({ error: "bad_request" });
      return;
    }

    const abs = path.join(viewsDir, entry.relPath);

    try {
      await fs.writeFile(abs, source, "utf8");
      res.json({ ok: true, relPath: entry.relPath });
    } catch (err) {
      next(err);
    }
  });

  return router;
};

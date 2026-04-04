import fs from "fs/promises";
import path from "path";
import { Router } from "express";
import ejs from "ejs";

import { EDITABLE_TEMPLATES, getEditableTemplateById } from "../../config/editable-templates.js";
import {
  getTemplateDraftSource,
  removeTemplateDraft,
  setTemplateDraft,
} from "../../data-store/template-drafts-store.js";
import { currency, truncateWords } from "../../ejs-helpers.js";
import { getPreviewLocalsForTemplateId } from "../../services/template-preview-mocks.js";

/**
 * 模板工作室 JSON API
 * 挂载前缀：/api/templates
 *
 * 草稿：data/studio/template-drafts.json；已发布：views/ 下 EJS。
 * 预览在服务端执行 EJS，勿对公网暴露未鉴权实例。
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
      publishAllowed: true,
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

  router.put("/:id/draft", (req, res) => {
    const entry = getEditableTemplateById(req.params.id);

    if (!entry) {
      res.status(404).json({ error: "unknown_template" });
      return;
    }

    const source = req.body?.source;

    if (typeof source !== "string") {
      res.status(400).json({ error: "bad_request" });
      return;
    }

    const { updatedAt } = setTemplateDraft(entry.id, source);
    res.json({ ok: true, id: entry.id, updatedAt });
  });

  router.delete("/:id/draft", (req, res) => {
    const entry = getEditableTemplateById(req.params.id);

    if (!entry) {
      res.status(404).json({ error: "unknown_template" });
      return;
    }

    removeTemplateDraft(entry.id);
    res.json({ ok: true, id: entry.id });
  });

  router.get("/:id/source", async (req, res, next) => {
    const entry = getEditableTemplateById(req.params.id);

    if (!entry) {
      res.status(404).json({ error: "unknown_template" });
      return;
    }

    const publishedOnly =
      req.query.published === "1" || req.query.published === "true";
    const abs = path.join(viewsDir, entry.relPath);

    try {
      let source;
      let fromDraft = false;

      if (!publishedOnly) {
        const draft = getTemplateDraftSource(entry.id);

        if (draft != null) {
          source = draft;
          fromDraft = true;
        }
      }

      if (source == null) {
        source = await fs.readFile(abs, "utf8");
        fromDraft = false;
      }

      res.json({ id: entry.id, relPath: entry.relPath, source, fromDraft });
    } catch (err) {
      next(err);
    }
  });

  router.post("/:id/publish", async (req, res, next) => {
    const entry = getEditableTemplateById(req.params.id);
    const source = req.body?.source;

    if (!entry || typeof source !== "string") {
      res.status(400).json({ error: "bad_request" });
      return;
    }

    const abs = path.join(viewsDir, entry.relPath);

    try {
      await fs.writeFile(abs, source, "utf8");
      removeTemplateDraft(entry.id);
      res.json({ ok: true, relPath: entry.relPath });
    } catch (err) {
      next(err);
    }
  });

  return router;
};

import fs from "fs";

import { DATA_STUDIO_DIR, TEMPLATE_DRAFTS_FILE } from "../paths.js";

const defaultStore = () => ({ schemaVersion: 1, drafts: {} });

const ensureStudioDir = () => {
  fs.mkdirSync(DATA_STUDIO_DIR, { recursive: true });
};

/**
 * 读取整份模板草稿文件（同步）
 */
export const readTemplateDraftsStore = () => {
  if (!fs.existsSync(TEMPLATE_DRAFTS_FILE)) {
    return defaultStore();
  }

  try {
    const raw = JSON.parse(fs.readFileSync(TEMPLATE_DRAFTS_FILE, "utf8"));

    if (!raw || typeof raw !== "object" || raw.drafts == null || typeof raw.drafts !== "object") {
      return defaultStore();
    }

    return {
      schemaVersion: raw.schemaVersion ?? 1,
      drafts: { ...raw.drafts },
    };
  } catch {
    return defaultStore();
  }
};

export const writeTemplateDraftsStore = (store) => {
  ensureStudioDir();
  const payload = {
    schemaVersion: 1,
    description:
      "模板工作室草稿（未发布到 views/）。drafts 的键为模板 id，与 src/config/editable-templates.js 一致。",
    drafts: store.drafts,
  };

  fs.writeFileSync(
    TEMPLATE_DRAFTS_FILE,
    `${JSON.stringify(payload, null, 2)}\n`,
    "utf8",
  );
};

/**
 * @returns {string | null} 有非空草稿则返回 source，否则 null
 */
export const getTemplateDraftSource = (templateId) => {
  const store = readTemplateDraftsStore();
  const d = store.drafts[templateId];

  if (d && typeof d.source === "string" && d.source.trim() !== "") {
    return d.source;
  }

  return null;
};

/**
 * @returns {{ updatedAt: string }}
 */
export const setTemplateDraft = (templateId, source) => {
  const store = readTemplateDraftsStore();
  const updatedAt = new Date().toISOString();

  store.drafts[templateId] = {
    source,
    updatedAt,
  };
  writeTemplateDraftsStore(store);

  return { updatedAt };
};

export const removeTemplateDraft = (templateId) => {
  const store = readTemplateDraftsStore();

  if (!Object.prototype.hasOwnProperty.call(store.drafts, templateId)) {
    return false;
  }

  delete store.drafts[templateId];
  writeTemplateDraftsStore(store);

  return true;
};

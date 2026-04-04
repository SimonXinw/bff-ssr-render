import path from "path";
import { fileURLToPath } from "url";

/**
 * 仓库根路径与数据目录（JSON）
 * - data/content/：站点业务数据（商品、横幅等）
 * - data/studio/：工作室元数据（模板草稿等，与 views 发布稿分离）
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.join(__dirname, "..");
export const DATA_DIR = path.join(ROOT_DIR, "data");
export const DATA_CONTENT_DIR = path.join(DATA_DIR, "content");
export const DATA_STUDIO_DIR = path.join(DATA_DIR, "studio");
export const TEMPLATE_DRAFTS_FILE = path.join(DATA_STUDIO_DIR, "template-drafts.json");

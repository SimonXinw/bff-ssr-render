import path from "path";
import { fileURLToPath } from "url";

/**
 * 仓库根路径与数据目录（JSON 数据源）
 * 供 services、data-store API 共用，避免各处重复 path 拼接。
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT_DIR = path.join(__dirname, "..");
export const DATA_DIR = path.join(ROOT_DIR, "data");

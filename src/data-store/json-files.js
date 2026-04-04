import fs from "fs";
import path from "path";

import { DATA_CONTENT_DIR } from "../paths.js";

export const PRODUCTS_FILE = path.join(DATA_CONTENT_DIR, "products.json");
export const BANNERS_FILE = path.join(DATA_CONTENT_DIR, "banners.json");

const ensureContentDir = () => {
  fs.mkdirSync(DATA_CONTENT_DIR, { recursive: true });
};

/**
 * 从磁盘读取并解析 JSON（同步，便于与现有同步式路由一致）
 */
export const readProductsRaw = () =>
  JSON.parse(fs.readFileSync(PRODUCTS_FILE, "utf8"));

export const readBannersRaw = () =>
  JSON.parse(fs.readFileSync(BANNERS_FILE, "utf8"));

/**
 * 写入前会 format，便于 diff / 人工编辑
 */
export const writeProductsRaw = (data) => {
  ensureContentDir();
  fs.writeFileSync(
    PRODUCTS_FILE,
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8",
  );
};

export const writeBannersRaw = (data) => {
  ensureContentDir();
  fs.writeFileSync(
    BANNERS_FILE,
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8",
  );
};

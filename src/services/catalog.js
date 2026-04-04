/**
 * 商品目录：数据来自 data/content/products.json（与模板预览、管理端数据源编辑共用）
 */
import { readProductsRaw } from "../data-store/json-files.js";

export const listProducts = () => readProductsRaw();

export const getProductById = (id) =>
  listProducts().find((p) => p.id === id) || null;

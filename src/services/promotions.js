/**
 * 活动横幅：数据来自 data/banners.json
 */
import { readBannersRaw } from "../data-store/json-files.js";

export const getActiveBanners = () => readBannersRaw();

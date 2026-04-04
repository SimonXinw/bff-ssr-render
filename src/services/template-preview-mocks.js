import { listProducts, getProductById } from "./catalog.js";
import { getActiveBanners } from "./promotions.js";

/**
 * 为各可编辑模板提供预览用 locals（与真实路由尽量一致）
 */
export const getPreviewLocalsForTemplateId = (templateId) => {
  const products = listProducts();
  const banners = getActiveBanners();
  const product = getProductById("sku-1001");

  const base = {
    title: "预览标题",
    activeNav: "home",
    body: "<p class=\"muted\">（布局预览：正文槽位）</p>",
  };

  switch (templateId) {
    case "layout-base":
      return { ...base };

    case "partial-header":
      return { activeNav: "products" };

    case "partial-footer":
      return {};

    case "partial-banners":
      return { banners };

    case "page-home":
      return {
        title: "首页",
        activeNav: "home",
        banners,
        featured: products.filter((p) => ["sku-1001", "sku-1003"].includes(p.id)),
      };

    case "page-products":
      return {
        title: "商品列表",
        activeNav: "products",
        banners,
        items: products,
      };

    case "page-product-detail":
      return {
        title: product?.name || "商品",
        activeNav: "products",
        product: product || products[0],
        related: products.filter((p) => p.id !== "sku-1001").slice(0, 2),
      };

    case "page-about":
      return {
        title: "关于",
        activeNav: "about",
      };

    case "page-form-demo":
      return {
        title: "表单与模板变量",
        activeNav: "demo",
        queryEcho: "preview-query",
        posted: null,
      };

    case "page-error":
      return {
        title: "预览错误页",
        statusCode: 404,
        message: "这是一条预览用的错误说明。",
      };

    default:
      return {};
  }
};

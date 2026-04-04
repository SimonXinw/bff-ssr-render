/**
 * 模板工作室可编辑清单：id 稳定，与 data/studio/template-drafts.json 的 drafts 键、预览 mock 一致
 */
export const EDITABLE_TEMPLATES = [
  {
    id: "layout-base",
    relPath: "layouts/base.ejs",
    label: "布局 · base",
    group: "layouts",
  },
  {
    id: "partial-header",
    relPath: "partials/header.ejs",
    label: "片段 · header",
    group: "partials",
  },
  {
    id: "partial-footer",
    relPath: "partials/footer.ejs",
    label: "片段 · footer",
    group: "partials",
  },
  {
    id: "partial-banners",
    relPath: "partials/banners.ejs",
    label: "片段 · banners",
    group: "partials",
  },
  {
    id: "page-home",
    relPath: "pages/home.ejs",
    label: "页面 · 首页",
    group: "pages",
  },
  {
    id: "page-products",
    relPath: "pages/products.ejs",
    label: "页面 · 商品列表",
    group: "pages",
  },
  {
    id: "page-product-detail",
    relPath: "pages/product-detail.ejs",
    label: "页面 · 商品详情",
    group: "pages",
  },
  {
    id: "page-about",
    relPath: "pages/about.ejs",
    label: "页面 · 关于",
    group: "pages",
  },
  {
    id: "page-form-demo",
    relPath: "pages/form-demo.ejs",
    label: "页面 · 表单演示",
    group: "pages",
  },
  {
    id: "page-error",
    relPath: "pages/error.ejs",
    label: "页面 · 错误",
    group: "pages",
  },
];

export const getEditableTemplateById = (id) =>
  EDITABLE_TEMPLATES.find((t) => t.id === id) || null;

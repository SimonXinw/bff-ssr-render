/**
 * 模拟商品目录服务（可想象成下游微服务）
 */
const products = [
  {
    id: "sku-1001",
    name: "机械键盘",
    price: 499,
    tags: ["外设", "办公"],
    summary: "段落式手感与可编程按键，适合长时间写作与开发。",
  },
  {
    id: "sku-1002",
    name: "人体工学椅",
    price: 1899,
    tags: ["家具", "健康"],
    summary: "多向调节腰托与透气网布，久坐更舒适。",
  },
  {
    id: "sku-1003",
    name: "27 寸显示器",
    price: 2199,
    tags: ["显示", "设计"],
    summary: "高色域覆盖与硬件低蓝光，适合设计与影像工作。",
  },
];

export const listProducts = () => products;

export const getProductById = (id) => products.find((p) => p.id === id) || null;

/**
 * 校验 data/content/*.json 写入前的结构（演示级，非完整 JSON Schema）
 */
export const validateProductsPayload = (body) => {
  if (!Array.isArray(body)) {
    return "body 须为数组";
  }

  for (let i = 0; i < body.length; i += 1) {
    const p = body[i];

    if (!p || typeof p !== "object") {
      return `下标 ${i} 须为对象`;
    }

    if (typeof p.id !== "string" || !p.id.trim()) {
      return `下标 ${i} 缺少字符串 id`;
    }

    if (typeof p.name !== "string") {
      return `下标 ${i} 缺少 name`;
    }

    if (typeof p.price !== "number" || Number.isNaN(p.price)) {
      return `下标 ${i} 缺少数字 price`;
    }

    if (!Array.isArray(p.tags)) {
      return `下标 ${i} 缺少数组 tags`;
    }

    if (typeof p.summary !== "string") {
      return `下标 ${i} 缺少 summary`;
    }
  }

  return null;
};

export const validateBannersPayload = (body) => {
  if (!Array.isArray(body)) {
    return "body 须为数组";
  }

  for (let i = 0; i < body.length; i += 1) {
    const b = body[i];

    if (!b || typeof b !== "object") {
      return `下标 ${i} 须为对象`;
    }

    if (typeof b.id !== "string" || !b.id.trim()) {
      return `下标 ${i} 缺少字符串 id`;
    }

    if (typeof b.text !== "string") {
      return `下标 ${i} 缺少 text`;
    }

    if (typeof b.href !== "string") {
      return `下标 ${i} 缺少 href`;
    }
  }

  return null;
};

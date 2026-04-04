/**
 * EJS 中通过 app.locals 暴露的辅助函数（类比模板过滤器）
 */
export const currency = (value, symbol = "¥") => {
  const n = Number(value);

  if (Number.isNaN(n)) {
    return `${symbol}0.00`;
  }

  return `${symbol}${n.toFixed(2)}`;
};

export const truncateWords = (str, count = 10) => {
  if (typeof str !== "string") {
    return "";
  }

  const words = str.trim().split(/\s+/);

  if (words.length <= count) {
    return str;
  }

  return `${words.slice(0, count).join(" ")}…`;
};

export const registerEjsLocals = (app) => {
  app.locals.currency = currency;
  app.locals.truncateWords = truncateWords;
};

/**
 * Nunjucks 自定义过滤器（类比 Liquid 的 filter）
 */
export const registerNunjucksFilters = (env) => {
  env.addFilter("currency", (value, symbol = "¥") => {
    const n = Number(value);
    if (Number.isNaN(n)) {
      return `${symbol}0.00`;
    }

    return `${symbol}${n.toFixed(2)}`;
  });

  env.addFilter("truncateWords", (str, count = 10) => {
    if (typeof str !== "string") {
      return "";
    }

    const words = str.trim().split(/\s+/);

    if (words.length <= count) {
      return str;
    }

    return `${words.slice(0, count).join(" ")}…`;
  });
};

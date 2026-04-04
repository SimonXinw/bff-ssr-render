/**
 * 关于 / 元信息（详细功能说明见 /guide）
 * GET /about
 */
export const registerAboutRoutes = (router) => {
  router.get("/about", (req, res) => {
    res.render("pages/about", {
      title: "关于",
      activeNav: "about",
    });
  });
};

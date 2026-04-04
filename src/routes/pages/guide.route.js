/**
 * 入门引导页（建议新同学先看）
 * GET /guide
 */
export const registerGuideRoutes = (router) => {
  router.get("/guide", (req, res) => {
    res.render("pages/guide", {
      title: "入门引导",
      activeNav: "guide",
    });
  });
};

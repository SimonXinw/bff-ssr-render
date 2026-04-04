/**
 * 表单 GET/POST + 模板变量回显
 * GET|POST /demo/form
 */
export const registerFormDemoRoutes = (router) => {
  router.get("/demo/form", (req, res) => {
    res.render("pages/form-demo", {
      title: "表单与模板变量",
      activeNav: "demo",
      queryEcho: req.query.q || "",
      posted: null,
    });
  });

  router.post("/demo/form", (req, res) => {
    const name = String(req.body.name || "").trim();
    const message = String(req.body.message || "").trim();

    res.render("pages/form-demo", {
      title: "表单与模板变量",
      activeNav: "demo",
      queryEcho: "",
      posted: { name, message },
    });
  });
};

/**
 * 模板工作室：内置演示片段（与 views 下部分页面一致），API 不可用时回填编辑器。
 */
export const DEFAULT_SOURCES = {
  "page-home": `<%- include("../partials/banners") %>

<section class="hero">
  <div class="container">
    <h1 class="hero_title">服务端渲染 + 模板引擎</h1>
    <p class="hero_lead">
      使用 <strong>EJS</strong>：通过布局（express-ejs-layouts）、<code>include</code>、条件与循环、以及服务端注册的辅助函数拼装 HTML。
    </p>
    <div class="hero_actions">
      <a class="button" href="/products">浏览商品</a>
      <a class="button button_ghost" href="/bff/products" target="_blank" rel="noopener">查看 BFF JSON</a>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <h2 class="section_title">精选商品</h2>
    <p class="muted">数据由服务端聚合后传入模板（模拟 BFF 为页面组装视图模型）。</p>
    <div class="card_grid">
      <% if (featured && featured.length) { %>
      <% featured.forEach((p) => { %>
      <article class="card">
        <h3 class="card_title"><a href="/products/<%= p.id %>"><%= p.name %></a></h3>
        <p class="card_price"><%= currency(p.price) %></p>
        <p class="muted small"><%= truncateWords(p.summary, 12) %></p>
        <p class="tag_row">
          <% (p.tags || []).forEach((t) => { %>
          <span class="tag"><%= t %></span>
          <% }); %>
        </p>
      </article>
      <% }); %>
      <% } else { %>
      <p>暂无精选商品。</p>
      <% } %>
    </div>
  </div>
</section>
`,

  "page-products": `<%- include("../partials/banners") %>

<section class="section section_tight">
  <div class="container">
    <h1 class="page_title">商品列表</h1>
    <p class="muted"><% if (items.length) { %>共 <%= items.length %> 件商品<% } else { %>暂无商品<% } %></p>

    <ul class="product_list">
      <% items.forEach((p) => { %>
      <li class="product_row">
        <div>
          <a class="product_name" href="/products/<%= p.id %>"><%= p.name %></a>
          <p class="muted small"><%= p.summary %></p>
          <p class="tag_row">
            <% (p.tags || []).forEach((t) => { %>
            <span class="tag"><%= t %></span>
            <% }); %>
          </p>
        </div>
        <div class="product_meta">
          <span class="product_price"><%= currency(p.price) %></span>
        </div>
      </li>
      <% }); %>
    </ul>
  </div>
</section>
`,

  "page-form-demo": `<section class="section">
  <div class="container">
    <h1 class="page_title">表单演示</h1>
    <p class="muted">演示 POST 后再次 SSR 渲染：模板里使用条件分支展示提交结果。</p>

    <% if (posted) { %>
    <div class="notice notice_ok" role="status">
      <p>已收到留言（服务端渲染回显，非 SPA）：</p>
      <ul>
        <li><strong>姓名</strong>：<%= posted.name != null && String(posted.name).trim() !== "" ? posted.name : "(空)" %></li>
        <li><strong>内容</strong>：<%= posted.message != null && String(posted.message).trim() !== "" ? posted.message : "(空)" %></li>
      </ul>
      <p><a href="/demo/form">再填一次</a></p>
    </div>
    <% } %>

    <form class="form" method="post" action="/demo/form">
      <label class="field">
        <span class="field_label">姓名</span>
        <input class="input" type="text" name="name" autocomplete="name" placeholder="例如：张三">
      </label>
      <label class="field">
        <span class="field_label">留言</span>
        <textarea class="input textarea" name="message" rows="4" placeholder="写点什么…"></textarea>
      </label>
      <button class="button" type="submit">提交</button>
    </form>

    <hr class="divider">

    <h2 class="section_title">GET 查询参数</h2>
    <p class="muted">访问 <a href="/demo/form?q=hello">/demo/form?q=hello</a> 可在服务端读取 <code>req.query</code> 并注入模板。</p>
    <% if (queryEcho) { %>
    <p class="notice">当前 <code>q</code> = <strong><%= queryEcho %></strong></p>
    <% } %>
  </div>
</section>
`,
};

export const getDefaultSource = (id) => DEFAULT_SOURCES[id] || "";

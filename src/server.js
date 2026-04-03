import { createApp } from "./server-app.js";

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

app.listen(PORT, () => {
  console.log(`SSR 服务已启动: http://127.0.0.1:${PORT}`);
});

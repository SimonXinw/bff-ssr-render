/**
 * 进程入口：读取 PORT（Railway / Docker 注入），createApp() 后 listen。
 * 应用配置见 app.js（可单独被测试/自检 import，无需起真实端口）。
 */
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 3000;
const app = createApp();

app.listen(PORT, () => {
  console.log(`SSR 服务已启动: http://127.0.0.1:${PORT}`);
});

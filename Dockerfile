# Node 22 + pnpm，用于 Railway 等容器部署
FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# 进程以非 root 用户 node 运行（node 官方镜像内置，uid / gid 通常为 1000）。
# 管理端开启时会写磁盘：
#   - data/content/*.json（数据源页）
#   - data/studio/template-drafts.json（模板草稿）
#   - views/**/*.ejs（模板发布）
# COPY 默认属主 root；须把整个工作区交给 node，并对上述目录显式 u+rwX，避免 umask/层叠权限导致线上写入失败。
# 若云平台用「空卷」挂载覆盖 /app/data（或子路径），镜像里的 chown 作用不到卷内文件，须在平台上将卷属主设为 uid 1000，
# 或使用 fsGroup / securityContext（K8s）等，使容器内 node 可写。
RUN mkdir -p /app/data/content /app/data/studio && \
    chown -R node:node /app && \
    chmod -R u+rwX /app/data /app/views

USER node

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "src/server.js"]

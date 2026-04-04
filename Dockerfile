# Node 22 + pnpm，用于 Railway 等容器部署
FROM node:22-alpine

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# 进程以非 root 用户 node 运行（node 官方镜像内置，uid 通常为 1000）。
# COPY 进来的文件默认属主为 root，若不 chown，node 可能无法读全量文件或写 data/。
# mkdir -p：保证 data 目录存在（仓库若未提交空目录时仍有挂载点）。
# 若编排里用空卷覆盖 /app/data，需在卷或 securityContext/fsGroup 上让 uid 1000 可写，仅靠本镜像无法覆盖卷属主。
RUN mkdir -p /app/data && chown -R node:node /app

USER node

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "src/server.js"]

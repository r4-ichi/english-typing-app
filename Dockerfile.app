# ==============================================================================
# アプリ実行・開発用マルチステージ Dockerfile (CI 用 Dockerfile とは分離)
#   - target: dev  -> ホットリロード対応の Vite 開発サーバー
#   - target: prod -> ビルド済み静的ファイルを配信する軽量 Nginx イメージ
# ==============================================================================

FROM node:22-slim AS deps

WORKDIR /app
RUN npm install -g pnpm@12.14.0

COPY toeic-typing-app/package.json toeic-typing-app/pnpm-lock.yaml ./toeic-typing-app/

WORKDIR /app/toeic-typing-app
RUN pnpm install --frozen-lockfile

# ------------------------------------------------------------------------------
# 開発ステージ (Vite HMR)
# ------------------------------------------------------------------------------
FROM deps AS dev

WORKDIR /app
COPY config ./config
COPY toeic-typing-app ./toeic-typing-app

WORKDIR /app/toeic-typing-app
ENV DOCKER_CONTAINER=true

EXPOSE 1420
CMD ["pnpm", "dev"]

# ------------------------------------------------------------------------------
# 本番ビルドステージ
# ------------------------------------------------------------------------------
FROM dev AS builder

RUN pnpm build

# ------------------------------------------------------------------------------
# 本番配信ステージ (軽量 Nginx)
# ------------------------------------------------------------------------------
FROM nginx:1.27-alpine AS prod

COPY --from=builder /app/toeic-typing-app/dist /usr/share/nginx/html

# SPA ルーティング向け設定
RUN printf 'server {\n\
    listen 80;\n\
    server_name localhost;\n\
    root /usr/share/nginx/html;\n\
    index index.html;\n\
    location / {\n\
        try_files $uri $uri/ /index.html;\n\
    }\n\
}\n' > /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

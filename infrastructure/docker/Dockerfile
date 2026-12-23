# syntax=docker/dockerfile:1
# Duas imagens a partir da mesma compilação. Contexto: a raiz do repositório.
#   docker build -f infrastructure/docker/Dockerfile --target server -t veil-server .
#   docker build -f infrastructure/docker/Dockerfile --target web    -t veil-web .

FROM node:24-bookworm-slim AS build
# O Prisma procura o OpenSSL para escolher o motor de migrations certo.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo
# Só o lockfile primeiro: mudar código não baixa as dependências de novo.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack install && pnpm fetch
COPY . .
RUN pnpm install --frozen-lockfile --offline
RUN pnpm turbo run build --filter=@veil/server --filter=@veil/web
RUN pnpm --filter @veil/server deploy --prod --legacy /out/server
# O Nginx entrega o .gz pronto, sem gastar CPU a cada pedido.
RUN find apps/web/dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.tmj' -o -name '*.json' -o -name '*.wav' \) -size +1k -exec gzip -9 -k {} +

FROM node:24-bookworm-slim AS server
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production ASSETS_DIR=/app/assets
WORKDIR /app
COPY --from=build /out/server ./
COPY --from=build /repo/assets/maps ./assets/maps
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:3001/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]

FROM nginx:1.29-alpine AS web
RUN apk add --no-cache openssl
COPY infrastructure/docker/nginx/site.conf.template /etc/nginx/templates/default.conf.template
COPY infrastructure/docker/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY --chmod=755 infrastructure/docker/nginx/30-tls.sh /docker-entrypoint.d/30-tls.sh
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 CMD ["wget", "-q", "--spider", "http://127.0.0.1/nginx-health"]

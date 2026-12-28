# ==========================================
# Stage 1: Build (compila TypeScript -> dist/)
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY knexfile.* ./
COPY src ./src
COPY database ./database

RUN npm run build

# ⬇️ PASSO 2 (PARTE A): Compila knexfile.ts e as migrations para JS dentro de dist/
RUN npx tsc knexfile.ts database/migrations/*.ts --outDir dist --module CommonJS --moduleResolution node --target ES2022 --esModuleInterop --skipLibCheck

RUN npm prune --omit=dev

# ==========================================
# Stage 2: Runner (imagem final de produção)
# ==========================================
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

RUN mkdir -p /app/uploads && chown -R node:node /app

COPY --from=builder --chown=node:node /app/package*.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/database ./database

# ⬇️ PASSO 2 (PARTE B): A linha abaixo foi REMOVIDA de propósito
# (NÃO copie o knexfile.ts para a imagem final, pois ele já está compilado em dist/knexfile.js)
# COPY --from=builder --chown=node:node /app/knexfile.* ./

COPY --chown=node:node docker-entrypoint.sh ./
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh

USER node

EXPOSE 3333

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:3333/api/health || exit 1

ENTRYPOINT ["/app/docker-entrypoint.sh"]
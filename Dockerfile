# ==========================================
# Stage 1: Build (compila TypeScript -> dist/)
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

# Copia apenas manifests primeiro para aproveitar cache de camadas
COPY package*.json ./
RUN npm ci

# Copia código-fonte e configurações de build
COPY tsconfig.json ./
COPY src ./src
COPY database ./database

# Compila TS -> dist/
RUN npm run build

# Remove dependências de desenvolvimento (jest, ts-node, @types, etc.)
RUN npm prune --omit=dev

# ==========================================
# Stage 2: Runner (imagem final de produção)
# ==========================================
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

# Cria pasta de uploads e garante permissão ao usuário não-root
RUN mkdir -p /app/uploads && chown -R node:node /app

COPY --from=builder --chown=node:node /app/package*.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/database ./database

USER node

EXPOSE 3333

# Healthcheck da própria API usando a rota /api/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3333/api/health || exit 1

CMD ["node", "dist/server.js"]
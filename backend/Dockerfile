# ── Stage 1: Build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy manifests first for layer caching
COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci --legacy-peer-deps

# Generate Prisma client
RUN npx prisma generate

# Copy source and compile TypeScript
COPY tsconfig.json ./
COPY src ./src/

RUN npm run build

# ── Stage 2: Production image ──────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Only install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps && npm cache clean --force

# Copy Prisma schema + generated client from builder
COPY --from=builder /app/prisma ./prisma/
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma/
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma/

# Copy compiled JS
COPY --from=builder /app/dist ./dist/

# Copy seed for first-run seeding
COPY --from=builder /app/node_modules/ts-node ./node_modules/ts-node/
COPY --from=builder /app/node_modules/typescript ./node_modules/typescript/

# Startup script
COPY start.sh ./start.sh
RUN chmod +x ./start.sh

# Render assigns PORT dynamically
EXPOSE 3000

CMD ["./start.sh"]

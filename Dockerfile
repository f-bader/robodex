# Stage 1: Build shared types
FROM node:22-slim AS build-shared
WORKDIR /app/shared
COPY shared/package.json shared/package-lock.json ./
RUN npm ci
COPY shared/ ./
RUN npm run build

# Stage 2: Build backend
FROM node:22-slim AS build-backend
WORKDIR /app
COPY --from=build-shared /app/shared ./shared
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# Stage 3: Build frontend
FROM node:22-slim AS build-frontend
WORKDIR /app
COPY --from=build-shared /app/shared ./shared
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 4: Production image
FROM node:22-slim AS production

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install shared
COPY --from=build-shared /app/shared ./shared

# Install backend production dependencies and copy compiled output
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build-backend /app/backend/dist ./dist

# Copy frontend build into backend/public for static serving
COPY --from=build-frontend /app/frontend/dist ./public

# Clean up build tools
RUN apt-get purge -y python3 make g++ && apt-get autoremove -y

# Create directories for persistent data
RUN mkdir -p /app/data /app/uploads /app/backups && \
    groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid nodejs --home-dir /app --shell /usr/sbin/nologin appuser && \
    chown -R appuser:nodejs /app

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

USER appuser

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://localhost:3000/health').then(r => { if (!r.ok) process.exit(1) })"

CMD ["node", "dist/index.js"]

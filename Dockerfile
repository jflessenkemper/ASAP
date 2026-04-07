# ── Stage 1: Build Expo web frontend ──
FROM node:22-slim AS frontend
WORKDIR /app

# Client-side env vars baked into JS bundle at build time
ARG EXPO_PUBLIC_GOOGLE_MAPS_KEY
ARG EXPO_PUBLIC_GOOGLE_MAPS_ID
ENV EXPO_PUBLIC_GOOGLE_MAPS_KEY=$EXPO_PUBLIC_GOOGLE_MAPS_KEY
ENV EXPO_PUBLIC_GOOGLE_MAPS_ID=$EXPO_PUBLIC_GOOGLE_MAPS_ID

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx expo export --platform web

# ── Stage 2: Build Express server ──
FROM node:22-slim AS server
WORKDIR /app/server

# @discordjs/opus needs python3 + build tools for native compilation
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/package-lock.json ./
RUN npm ci

COPY server/ .
RUN npm run build

# ── Stage 3: Production image ──
FROM node:22-slim AS production
ARG DISTRO_ARCH
WORKDIR /app

# Install system dependencies for discord.js voice (opus, sodium) and Puppeteer (chromium)
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    make \
    g++ \
    ripgrep \
    chromium \
    fonts-liberation \
    libappindicator3-1 \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*
RUN which chromium

# Tell Puppeteer to use system Chromium instead of downloading its own
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Install production server deps 
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

# Copy built server to production image
COPY --from=server /app/server/dist ./server/dist

# Copy migration SQL files (needed at runtime)
COPY server/src/db/migrations ./server/src/db/migrations

# Copy agent system prompt files (needed by Discord bot)
COPY .github/agents/*.agent.md ./.github/agents/
COPY .github/PROJECT_CONTEXT.md ./.github/PROJECT_CONTEXT.md

# Copy Expo web build
COPY --from=frontend /app/dist ./dist

WORKDIR /app/server
ENV NODE_ENV=production
EXPOSE 8080

# Cloud Run uses PORT=8080 by default
CMD ["npm", "run", "start:prod"]

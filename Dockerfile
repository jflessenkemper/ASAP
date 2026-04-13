# ── Stage 1: Build Expo web frontend ──
FROM node:22-slim AS frontend
WORKDIR /app

# Client-side env vars baked into JS bundle at build time
ARG EXPO_PUBLIC_GOOGLE_MAPS_KEY
ARG EXPO_PUBLIC_GOOGLE_MAPS_ID
ENV EXPO_PUBLIC_GOOGLE_MAPS_KEY=$EXPO_PUBLIC_GOOGLE_MAPS_KEY
ENV EXPO_PUBLIC_GOOGLE_MAPS_ID=$EXPO_PUBLIC_GOOGLE_MAPS_ID

COPY package.json package-lock.json ./
RUN npm install --no-scripts

COPY . .
RUN npx expo export --platform web

# ── Stage 2: Build Express server ──
FROM node:22-slim AS server
WORKDIR /app/server

# Set dummy DB_HOST and DB_PORT to prevent build-time DB connection issues
ENV DB_HOST=_
ENV DB_PORT=0

# @discordjs/opus needs python3 + build tools for native compilation
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/package-lock.json ./
RUN npm cache clean --force && npm install --no-scripts

COPY server/ .
RUN npm run build

# ── Stage 3: Production image ──
FROM node:22-slim AS production
ARG DISTRO_ARCH=amd64
WORKDIR /app

# Install system dependencies for discord.js voice (opus, sodium) and Puppeteer (chromium)
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends debian-archive-keyring
RUN echo "deb http://deb.debian.org/debian unstable main" > /etc/apt/sources.list.d/unstable.list
RUN echo 'APT::Default-Release "bookworm";' > /etc/apt/apt.conf.d/10defaultrelease
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    make \
    g++ \
    ripgrep \
    chromium \
    fonts-noto-color-emoji \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

# Set architecture for specific native modules, if needed
RUN case "${DISTRO_ARCH}" in \
        arm64) export PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true; \
               npm install --omit=dev --arch=arm64 --platform=linux --libc=glibc || true ;; \
        amd64) export PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true; \
               npm install --omit=dev --arch=x64 --platform=linux --libc=glibc || true ;; \
        *) echo "Unknown architecture: ${DISTRO_ARCH}"; exit 1 ;; \
    esac

# Force-install better Discord.js audio dependencies for the bot
RUN npm install @discordjs/opus@latest libsodium-wrappers@latest

# Copy production dependencies (from Stage 2)
COPY --from=server /app/server/node_modules ./server/node_modules

# Copy built server (from Stage 2)
COPY --from=server /app/server/dist ./server/dist

# Copy package files
COPY package.json package-lock.json ./
COPY server/package.json server/package-lock.json ./server/

# Copy static assets (e.g., email templates, images)
COPY public ./public

# Copy database migration SQL files (needed at runtime)
COPY server/src/db/migrations ./server/dist/db/migrations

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

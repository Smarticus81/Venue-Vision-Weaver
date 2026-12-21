FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.26.1 --activate
COPY isolated ./isolated
RUN npm ci --prefix /app/isolated --ignore-scripts --no-audit --no-fund
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig*.json .npmrc ./
COPY artifacts ./artifacts
COPY lib ./lib
COPY scripts ./scripts
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN pnpm install --frozen-lockfile
ENV LOG_LEVEL=silent NODE_ENV=production GALLERY_VIDEO_MODE=gemini-omni-1.2-flash
USER node
CMD ["node","scripts/node_modules/tsx/dist/cli.mjs","artifacts/api-server/src/tools/venuePreview.mts"]

# Debian 13 (trixie): the sqlite3 driver's prebuilt binary needs glibc 2.38+, which bookworm (2.36) lacks.
FROM node:22-trixie-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY config ./config
# Only the seed files; the old scraped sqlite database is excluded by .dockerignore.
COPY data ./data
COPY tools ./tools
COPY public ./public

RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV DATABASE_PATH=/data/couponify.sqlite

RUN mkdir -p /data && chown -R node:node /app /data
USER node

EXPOSE 4000

CMD ["node", "dist/index.js"]

# Build-Kontext ist das Repo-Root (siehe docker-compose.yml)
FROM node:26-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci -w backend --omit=dev

COPY shared shared
COPY backend/src backend/src
COPY database/migrations database/migrations
COPY database/seeds database/seeds

# Verzeichnis für die SQLite-Datei; das Volume übernimmt beim ersten Mount den Owner
RUN mkdir /data && chown node:node /data

ENV NODE_ENV=production
EXPOSE 3000

WORKDIR /app/backend
USER node
CMD ["node", "src/index.ts"]

# The static frontend is platform-independent, so build it natively.
FROM --platform=$BUILDPLATFORM node:24-alpine AS frontend

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY astro.config.mjs ./
COPY src ./src
RUN npm run build

FROM node:24-alpine

RUN apk add --no-cache ffmpeg

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY --from=frontend /app/dist ./dist

ENV CONFIG_DIR=/config
ENV RECORDINGS_DIR=/recordings
ENV PORT=3000
ENV BIND_HOST=0.0.0.0

VOLUME ["/config", "/recordings"]
EXPOSE 3000

CMD ["node", "server.js"]

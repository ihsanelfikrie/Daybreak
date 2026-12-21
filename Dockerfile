FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

COPY tsconfig.json ./
COPY scripts ./scripts
COPY src ./src
RUN npm install --no-save typescript @types/node @types/qrcode && npm run build && npm prune --omit=dev

ENV DAYBREAK_HOME=/data
ENV DAYBREAK_HOST=0.0.0.0
ENV DAYBREAK_PORT=3456

VOLUME ["/data"]
EXPOSE 3456

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3456/api/health || exit 1

CMD ["node", "dist/index.js", "--daemon"]

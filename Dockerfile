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

CMD ["node", "dist/index.js", "--daemon"]

FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4173

# three 與 @mediapipe/tasks-vision 是執行期資產（/vendor、/mediapipe 由 server.js 直接讀
# node_modules），因此必須留在 image 內，不能當成 build-only 依賴。
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY public ./public
COPY server.js ./

USER node
EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O - http://127.0.0.1:4173/api/status > /dev/null || exit 1

CMD ["node", "server.js"]

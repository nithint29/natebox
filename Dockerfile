FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
FROM node:24-alpine
WORKDIR /app
COPY --from=deps /app ./
COPY server.js ./
COPY --chown=node:node public ./public
COPY natebox/poker/index.js ./natebox/poker/
COPY natebox/arcade/index.js ./natebox/arcade/
COPY natebox/meld/index.js ./natebox/meld/
USER node
CMD ["node","server.js"]


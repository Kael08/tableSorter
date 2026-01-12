FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/

RUN npm install && \
    cd server && npm install && cd .. && \
    cd client && npm install && cd ..

COPY . .

RUN cd client && npm run build

FROM node:18-alpine

WORKDIR /app

COPY server/package*.json ./server/

RUN cd server && npm install --production --no-audit --no-fund

COPY --from=builder /app/client/build ./client/build
COPY server/ ./server/

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

WORKDIR /app/server

CMD ["node", "index.js"]

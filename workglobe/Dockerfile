
FROM node:22-alpine

WORKDIR /app

COPY package.json ./

RUN npm install

COPY . .

ENV NODE_ENV=production

RUN npm run build

EXPOSE 10000

CMD ["npx", "tsx", "server.ts"]

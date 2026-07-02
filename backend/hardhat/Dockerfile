FROM node:20-alpine

WORKDIR /app

# nc for healthcheck
RUN apk add --no-cache netcat-openbsd

COPY package.json ./
RUN npm install

COPY hardhat.config.js ./
COPY contracts ./contracts/
COPY scripts ./scripts/
COPY start.sh ./start.sh
RUN chmod +x ./start.sh

EXPOSE 8545

CMD ["/app/start.sh"]

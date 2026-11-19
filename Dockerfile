FROM node:22-bookworm-slim

# Chromium for puppeteer
RUN apt-get update \
	&& apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_SKIP_DOWNLOAD=true \
	PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
	NODE_ENV=production \
	PORT=4312

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

EXPOSE 4312
CMD ["node", "index.js"]

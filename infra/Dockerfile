FROM node:22-bookworm-slim

WORKDIR /app

# The repository currently has no npm lockfile. Keep dependency installation
# explicit here and add package-lock.json before relying on reproducible builds.
COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV ZY_CRAK_DATA_DIR=/data

RUN mkdir -p /data && chown -R node:node /app /data
USER node

EXPOSE 3000

CMD ["npm", "run", "start"]

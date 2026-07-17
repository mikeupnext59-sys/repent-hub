FROM node:20

WORKDIR /app

COPY . .

RUN npm install -g pnpm --force && pnpm install --no-frozen-lockfile

CMD ["pnpm", "--filter", "@workspace/discord-bot", "run", "dev"]

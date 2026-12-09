FROM node:22-alpine
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps ./apps
COPY packages ./packages
COPY scripts ./scripts
COPY brand ./brand
RUN pnpm install --frozen-lockfile
RUN pnpm db:generate
RUN pnpm --filter @postnewsroom/web build
ENV NODE_ENV=production
EXPOSE 3000 4000
CMD ["pnpm", "--filter", "@postnewsroom/api", "start"]

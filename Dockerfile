FROM node:22-alpine AS base
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

WORKDIR /app

FROM base AS dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM dependencies AS build
COPY . .
RUN pnpm run build

FROM base AS runner
ENV NODE_ENV=production
# PORT is intentionally NOT set here. Render injects PORT at runtime
# (default 10000) and expects the app to bind to whatever value it is given.
# Hardcoding 3000 would make the container listen on a port Render is not
# proxying to, and the deploy would fail with "No open ports detected".
# Locally, `pnpm start` falls back to 3000 via react-router-serve.

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile

COPY --from=build /app/build ./build
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/package.json ./package.json

# Generate Prisma Client for production runtime
RUN pnpm exec prisma generate

EXPOSE 3000

CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm run start"]

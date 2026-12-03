# SIRESA — imagen de producción (Next.js standalone + Prisma)
FROM node:24-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

FROM base AS runner
ENV NODE_ENV=production TZ=America/Lima PORT=3000 HOSTNAME=0.0.0.0
# Aplicación standalone
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Prisma (migraciones y seed) + tsx para el seeder
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src/lib ./src/lib
COPY --from=build /app/tsconfig.json ./tsconfig.json
COPY --from=deps /app/node_modules ./node_modules
RUN mkdir -p /app/storage && chown -R node:node /app
USER node
EXPOSE 3000
# Aplica migraciones pendientes y arranca. Seed inicial: docker compose exec app npx tsx prisma/seed.ts
CMD ["sh", "-c", "npx prisma migrate deploy && node server.js"]

# syntax=docker/dockerfile:1
# Build context is the repository root:
#   docker build -f apps/api/Dockerfile -t endurance-api .

# ---- build: install the workspace, bundle the API, assemble a production-only package ----
FROM node:22-slim AS build
RUN npm install -g pnpm@12.30.1
WORKDIR /repo

# Manifests first, so the dependency layer is cached until a dependency changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/
# The root postinstall generates the Prisma client, which needs the schema.
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
RUN pnpm install --frozen-lockfile --filter @endurance/api...

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @endurance/api build
# /out = package.json + dist + prisma + production node_modules, nothing else.
RUN pnpm --filter @endurance/api deploy --prod /out

# ---- runtime ----
FROM node:22-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
# Never run as root.
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# Migrations are a separate, explicit step (never run implicitly at startup):
#   docker run --rm --env DATABASE_URL=... endurance-api npx prisma migrate deploy
CMD ["node", "dist/server.js"]

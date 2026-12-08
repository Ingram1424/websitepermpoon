FROM mirror.gcr.io/library/node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM mirror.gcr.io/library/node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./
# Prisma CLI + schema/migrations + config for `migrate deploy` at start; seed/ is the preview-mode content
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./
COPY --from=build /app/seed ./seed
COPY --from=build /app/scripts/docker-start.mjs ./scripts/docker-start.mjs
RUN mkdir -p /app/.uploads && chown -R node:node /app/.uploads
USER node
EXPOSE 3001
CMD ["node", "scripts/docker-start.mjs"]

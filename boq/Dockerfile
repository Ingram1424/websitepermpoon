# BOQ — ระบบภายใน (แยก container จากเว็บสาธารณะ frontend/ และ backend/)
FROM mirror.gcr.io/library/node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
RUN NODE_ENV=development npm ci
COPY . .
# prisma generate รันใน npm run build; DATABASE_URL ตอน build เป็นค่าหลอก (ไม่ต่อ DB)
RUN NEXT_STANDALONE=1 DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=boq" npm run build

FROM mirror.gcr.io/library/node:24-alpine
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/prisma ./node_modules/prisma
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=build /app/node_modules/bcryptjs ./node_modules/bcryptjs
COPY --from=build /app/scripts/docker-start.mjs ./scripts/docker-start.mjs
COPY --from=build /app/scripts/seed.mjs ./scripts/seed.mjs
RUN mkdir -p public/uploads && chown -R node:node public/uploads
USER node
EXPOSE 3000
CMD ["node", "scripts/docker-start.mjs"]

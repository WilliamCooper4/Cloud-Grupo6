FROM node:24-slim AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY middlewares/auth.middlewares.js ./middlewares/
COPY shared/config.js shared/logging.js ./shared/
USER node

FROM base AS service
ARG DOMAIN
ENV DOMAIN=${DOMAIN}
COPY shared/ ./shared/
COPY ${DOMAIN}/ ./${DOMAIN}/
EXPOSE 4000
CMD ["node","shared/entry.js"]

FROM base AS gateway
COPY init.js ./
COPY docs/*.js ./docs/
COPY utilizadores-auth/routes/ ./utilizadores-auth/routes/
COPY locais-equipamentos/routes/ ./locais-equipamentos/routes/
COPY notificacoes-ocorrencias/routes/ ./notificacoes-ocorrencias/routes/
COPY leituras-consumo/routes/ ./leituras-consumo/routes/
EXPOSE 3000
CMD ["node","init.js"]

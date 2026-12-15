# Backend Container - Express 5 & SQLite (100% Free Tier Optimized)
FROM node:24-alpine

WORKDIR /app

# Abilita pnpm
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate

# Copia file package e installa solo dipendenze di produzione
COPY --chown=node:node package.json pnpm-lock.yaml* ./
RUN if [ -f pnpm-lock.yaml ]; then pnpm install --prod --frozen-lockfile; else pnpm install --prod; fi

# Copia il codice del server
COPY --chown=node:node . .

ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0

# WORKDIR /app is created root-owned: give the non-root user a writable
# directory for the downloaded SQLite snapshot (see DATA_DIR in server.js)
RUN mkdir -p /app/data && chown -R node:node /app/data
ENV DATA_DIR=/app/data

USER node
EXPOSE 3001

CMD ["node", "server.js"]

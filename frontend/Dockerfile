FROM node:24-bookworm-slim
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 npm ci --ignore-scripts --no-audit --no-fund
COPY --chown=node:node next.config.ts tsconfig.json ./
COPY --chown=node:node src src
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

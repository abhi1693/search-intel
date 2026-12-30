FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY next.config.ts tsconfig.json ./
COPY src src
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

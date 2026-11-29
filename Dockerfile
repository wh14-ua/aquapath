# AquaPathFinal: servidor compartido con el estado en un volumen (DF-43). Sin probar: no había Docker al prepararlo.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY servidor ./servidor
COPY pruebas ./pruebas
RUN npm test && npm run build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
# tsx está entre las dependencias de producción: ejecuta el servidor TypeScript.
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY tsconfig.json ./
COPY src/dominio ./src/dominio
COPY src/nucleo ./src/nucleo
COPY servidor ./servidor
RUN mkdir -p /data && chown node:node /data
USER node
ENV AQUAPATH_ESTADO=/data/estado.json PORT=3000
EXPOSE 3000
CMD ["node", "--import", "tsx", "servidor/main.ts"]

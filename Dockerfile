# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine3.25 AS build-tools
WORKDIR /build
COPY package.json ./
RUN --mount=type=cache,id=rems-smart-night-npm,target=/root/.npm,sharing=locked \
    npm --prefer-offline run patch:container-npm

FROM build-tools AS frontend
COPY package-lock.json ./
RUN --mount=type=cache,id=rems-smart-night-npm,target=/root/.npm,sharing=locked \
    npm ci --prefer-offline --no-audit --no-fund
COPY .env index.html tsconfig.json tsconfig.node.json vite.config.ts vite.production.config.mts ./
COPY public ./public
COPY src ./src
COPY server/settings.mjs server/write-defaults.mjs ./server/
RUN npm run build -- --config vite.production.config.mts \
    && node server/write-defaults.mjs

FROM build-tools AS server-dependencies
COPY server/package.json server/package-lock.json ./
RUN --mount=type=cache,id=rems-smart-night-npm,target=/root/.npm,sharing=locked \
    npm ci --omit=dev --omit=optional --prefer-offline --no-audit --no-fund \
    && mkdir -m 0700 /runtime-tmp

FROM node:24.24.0-alpine3.25 AS runtime-base
# Keep account data for the node user after removing the shell-dependent layout.
RUN apk add --no-network alpine-baselayout-data \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
              /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* \
    && apk del --no-network alpine-baselayout busybox busybox-binsh ssl_client

FROM scratch
COPY --from=runtime-base / /
COPY --from=server-dependencies --chown=node:node /runtime-tmp /tmp
WORKDIR /home/node/app/rems-smart-on-fhir
COPY --from=server-dependencies --chown=node:node /build/node_modules ./node_modules
COPY --from=frontend --chown=node:node /build/dist ./dist
COPY --from=frontend --chown=node:node /build/public-defaults.json ./
COPY --chown=node:node server/server.mjs server/settings.mjs server/healthcheck.mjs ./
ENV NODE_ENV=production
USER node
EXPOSE 4040
HEALTHCHECK --interval=30s --start-period=15s --timeout=10m --retries=10 CMD ["/usr/local/bin/node", "healthcheck.mjs"]
CMD ["/usr/local/bin/node", "server.mjs"]

# syntax=docker/dockerfile:1
FROM node:24.24.0-alpine3.25 AS node-base

FROM node-base AS frontend-build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY .env index.html tsconfig.json tsconfig.node.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY docker/production/vite.config.ts docker/production/public-defaults.cjs ./docker/production/
RUN test -f src/cds-hooks/resources/HookTypes.ts || \
    (echo 'Initialize the CDS Hooks submodule with git submodule update --init.' && exit 1)
RUN npm run build -- --config docker/production/vite.config.ts
RUN node docker/production/public-defaults.cjs

FROM node-base AS server-dependencies
WORKDIR /build
COPY docker/production/package.json docker/production/package-lock.json ./
RUN npm ci --omit=dev --omit=optional --no-audit --no-fund \
    && mkdir -m 0700 /runtime-tmp

FROM node:24.24.0-alpine3.24 AS node-runtime
RUN --mount=type=secret,id=apk-ca,target=/etc/ssl/certs/ca-certificates.crt,mode=0444 \
    apk add --no-cache --upgrade 'zlib>=1.4-r0' 'libcrypto3>=3.5.10-r0' 'libssl3>=3.5.10-r0'
# Retain the account files when removing Alpine's shell-dependent layout.
RUN apk add --no-network alpine-baselayout-data
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* \
    && rm -f /usr/bin/wget \
    && apk del --no-network alpine-baselayout busybox busybox-binsh ssl_client

FROM scratch
COPY --from=node-runtime / /
COPY --chown=node:node --from=server-dependencies --chmod=0700 /runtime-tmp /tmp
WORKDIR /opt/rems-smart-on-fhir
COPY --chown=node:node --from=server-dependencies /build/node_modules ./node_modules
COPY --chown=node:node --from=frontend-build /build/dist ./dist
COPY --chown=node:node --from=frontend-build /build/public-defaults.json ./
COPY --chown=node:node docker/production/server.cjs docker/production/healthcheck.cjs ./
ENV NODE_ENV=production
USER node
EXPOSE 4040
HEALTHCHECK --interval=30s --start-period=15s --timeout=5s --retries=3 \
    CMD ["/usr/local/bin/node", "healthcheck.cjs"]
CMD ["/usr/local/bin/node", "server.cjs"]

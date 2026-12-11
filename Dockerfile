FROM caddy:2.11.9-alpine AS caddy

FROM node:24-alpine
WORKDIR /home/node/app/rems-smart-on-fhir

COPY --chown=node:node . .
RUN apk upgrade --no-cache zlib \
    && npm install --global npm@11.21.2 \
    && npm install
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
EXPOSE 4040

HEALTHCHECK --interval=30s --start-period=15s --timeout=10m --retries=10 CMD wget --no-verbose --tries=1 --spider http://localhost:4040 || exit 1
CMD ["sh", "-c", \
    "npm run build && exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]

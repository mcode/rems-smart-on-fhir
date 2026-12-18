FROM golang:1.27.5-alpine AS caddy
ARG CADDY_VERSION=2.11.9
ENV GOTOOLCHAIN=local CGO_ENABLED=0
WORKDIR /build

RUN go mod init caddy
RUN go get "github.com/caddyserver/caddy/v2/cmd/caddy@v${CADDY_VERSION}" \
    github.com/go-chi/chi/v5@v5.5.0 \
    github.com/klauspost/compress@v1.20.2 \
    github.com/smallstep/certificates@v0.31.0 \
    golang.org/x/net@v0.65.0 \
    go.opentelemetry.io/otel/sdk/log@v1.47.0
RUN go build -trimpath -tags=nobadger,nomysql,nopgx -ldflags="-s -w" -o /usr/bin/caddy \
    "$(go list -f '{{.Dir}}/main.go' github.com/caddyserver/caddy/v2/cmd/caddy)"

FROM node:24.24.0-alpine3.25 AS dependencies
RUN npm install --global npm@11.21.2

WORKDIR /home/node/app/rems-smart-on-fhir
COPY package*.json ./
RUN npm run patch:container-npm

# The startup build still needs TypeScript and Vite. Omit only unused lint and test tools.
RUN npm pkg delete \
        devDependencies.eslint \
        devDependencies.@typescript-eslint/eslint-plugin \
        devDependencies.@typescript-eslint/parser \
        devDependencies.eslint-plugin-react-hooks \
        devDependencies.eslint-plugin-react-refresh \
        devDependencies.jsdom \
    && npm install

FROM alpine:3.25
RUN --mount=type=secret,id=build_ca,target=/etc/ssl/certs/ca-certificates.crt \
    apk add --no-cache libstdc++ libatomic \
    && apk upgrade --no-cache busybox busybox-binsh ssl_client
COPY --from=dependencies /usr/local/bin/node /usr/local/bin/
COPY --from=caddy /usr/bin/caddy /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile

WORKDIR /home/node/app/rems-smart-on-fhir
COPY --from=dependencies /home/node/app/rems-smart-on-fhir/package.json ./
# UCUM declares a CSV exporter that SMART does not use.
COPY --from=dependencies --exclude=csv-stringify --exclude=lodash.get \
    /home/node/app/rems-smart-on-fhir/node_modules/ ./node_modules/
COPY .env index.html tsconfig*.json vite.config.ts ./
COPY public ./public
COPY src ./src
EXPOSE 4040

HEALTHCHECK --interval=30s --start-period=15s --timeout=10m --retries=10 CMD wget --no-verbose --tries=1 --spider http://localhost:4040 || exit 1
CMD ["sh", "-c", \
    "node --run build && exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]

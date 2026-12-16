FROM node:24-bookworm-slim AS web
WORKDIR /src
COPY package*.json ./
RUN npm ci
COPY docs/package*.json docs/
COPY docs/vendor/ docs/vendor/
RUN npm ci --prefix docs
COPY . .
ARG DOCS_SITE
ARG BASE_PATH
RUN npm run check && npm --prefix docs run build

FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ cmd/
COPY --from=web /src/docs/dist/ cmd/site/webdist/
ARG BASE_PATH
RUN CGO_ENABLED=0 go build -tags embedded -trimpath -ldflags="-s -w -X main.basePath=${BASE_PATH}" -o /out/tint-site ./cmd/site

FROM alpine:3.24
RUN apk add --no-cache curl
WORKDIR /app
COPY --from=build /out/tint-site ./tint-site
USER 10001:10001
EXPOSE 3000
ENTRYPOINT ["./tint-site"]
CMD ["-addr", ":3000"]

FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ cmd/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/tint-site ./cmd/site

FROM alpine:3.24
RUN apk add --no-cache curl
WORKDIR /app
COPY --from=build /out/tint-site ./tint-site
COPY site/ ./site/
COPY src/vendor/markdown-actions/LICENSE ./src/vendor/markdown-actions/LICENSE
COPY index.html tint-editor.js tint-editor.iife.js ./
USER 10001:10001
EXPOSE 3000
ENTRYPOINT ["./tint-site"]
CMD ["-addr", ":3000"]

SHELL := /bin/bash
PORT ?= 4341
API_PORT ?= 4342
PREVIEW_PORT ?= 4343
export BASE_PATH

.PHONY: docs docs-build docs-preview
docs:
	go build -ldflags "-X main.basePath=$(BASE_PATH)" -o .bin/api ./cmd/site
	@set -e; \
	.bin/api -addr :$(API_PORT) & api=$$!; \
	trap 'kill $$api 2>/dev/null || true' EXIT; \
	API_PORT=$(API_PORT) npm --prefix docs run dev -- --ignore-lock --port $(PORT)

docs-build:
	npm run build
	npm --prefix docs run build
	rm -rf cmd/site/webdist
	cp -R docs/dist cmd/site/webdist
	CGO_ENABLED=0 go build -tags embedded -trimpath -ldflags "-X main.basePath=$(BASE_PATH)" -o .bin/tint-site ./cmd/site

docs-preview: docs-build
	.bin/tint-site -addr :$(PREVIEW_PORT)

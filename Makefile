.DEFAULT_GOAL := help
.PHONY: help deps init dev dev-lan build preview typecheck test test-unit test-simulation test-e2e smoke asset-check

help:
	@echo make deploy          - build and upload to the isolated Hetzner portfolio frontend
	@echo make deploy-smoke    - verify public HTTPS HTML, health and entry assets
	@echo make prod            - build and serve portable production on loopback port 8086
	@echo make test-deploy     - offline deploy contract tests
	@echo make dev             - ensure dependencies, build and start at http://127.0.0.1:5173
	@echo make dev-lan         - same development server, accessible on a trusted local network
	@echo make test            - ensure dependencies, run unit, simulation, build and browser tests
	@echo make init            - prepare dependencies and Chromium explicitly
	@echo make build           - ensure dependencies, typecheck and build production assets
	@echo make preview         - serve existing dist at http://127.0.0.1:4173
	@echo make typecheck       - run TypeScript checks
	@echo make test-unit       - run Vitest unit tests
	@echo make test-simulation - run headless Rapier physics tests
	@echo make test-e2e        - build and run Playwright, install Chromium if needed
	@echo make smoke           - run the production browser smoke test
	@echo make asset-check     - check the asset catalog, geometry, mounts and TypeScript

deps:
	npm run setup:deps

init: deps
	npm run setup:browser

dev: deps
	npm run build
	npm run dev

dev-lan: deps
	npm run build
	npm run dev -- --host 0.0.0.0

build: deps
	npm run build

preview: deps
	npm run preview

typecheck: deps
	npm run typecheck

test: deps
	npm test

test-unit: deps
	npm run test:unit

test-simulation: deps
	npm run test:simulation

test-e2e: deps
	npm run test:e2e

smoke: deps
	npm run smoke

asset-check: deps
	node .agents/skills/game-asset-creator/scripts/validate-asset.mjs

# Independent client production; optional portfolio uses Hedge's edge network.
PYTHON ?= python
DOPPLER ?= doppler
DOPPLER_PROJECT ?= scipio
DOPPLER_CONFIG ?= prd
STEMGAME_REMOTE_DIR ?= /srv/fl-126256stemgame1
STEMGAME_SSH_TARGET ?=
STEMGAME_PUBLIC_ORIGIN ?= https://stemgame.vladjurcutiu.com
STEMGAME_HTTP_PORT ?= 8086
export STEMGAME_HTTP_PORT
PROD_COMPOSE := docker compose -p stemgame-local -f compose.prod.yaml

.PHONY: prod-check prod prod-status prod-logs test-deploy deploy deploy-smoke

prod-check:
	$(PROD_COMPOSE) config --quiet

prod: build prod-check
	$(PYTHON) scripts/deploy.py --check-dist
	$(PROD_COMPOSE) up -d --build --wait --wait-timeout 90

prod-status:
	$(PROD_COMPOSE) ps

prod-logs:
	$(PROD_COMPOSE) logs --tail 120 -f frontend

test-deploy:
	$(PYTHON) -m unittest discover -s scripts/tests -p "test_*.py" -v

# Build locally before injecting Doppler SSH credentials. No server clone,
# npm installation on the VPS or application secrets in the upload.
deploy: build
ifeq ($(strip $(STEMGAME_SSH_TARGET)),)
	$(DOPPLER) run -p $(DOPPLER_PROJECT) -c $(DOPPLER_CONFIG) -- $(PYTHON) scripts/deploy.py --remote-dir "$(STEMGAME_REMOTE_DIR)"
else
	$(PYTHON) scripts/deploy.py --remote-dir "$(STEMGAME_REMOTE_DIR)" --ssh-target "$(STEMGAME_SSH_TARGET)"
endif

deploy-smoke:
	$(PYTHON) scripts/deploy.py --smoke "$(STEMGAME_PUBLIC_ORIGIN)"

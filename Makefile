.DEFAULT_GOAL := help
.PHONY: help deps init dev dev-lan build preview typecheck test test-unit test-simulation test-e2e smoke asset-check

help:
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

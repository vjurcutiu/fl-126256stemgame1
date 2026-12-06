.DEFAULT_GOAL := help
.PHONY: help init dev build preview typecheck test test-unit test-simulation test-e2e smoke

help:
	@echo make init       - install dependencies and Chromium
	@echo make dev        - run Vite at http://127.0.0.1:5173
	@echo make build      - typecheck and build production assets
	@echo make preview    - serve dist at http://127.0.0.1:4173
	@echo make typecheck  - run TypeScript checks
	@echo make test       - run unit, simulation and production browser tests
	@echo make test-unit  - run Vitest unit tests
	@echo make test-simulation - run headless Rapier physics tests
	@echo make test-e2e   - build and run Playwright
	@echo make smoke      - run the production browser smoke test

init:
	npm run setup:deps
	npm exec -- playwright install chromium

dev:
	npm run dev

build:
	npm run build

preview:
	npm run preview

typecheck:
	npm run typecheck

test:
	npm run test

test-unit:
	npm run test:unit

test-simulation:
	npm run test:simulation

test-e2e:
	npm run test:e2e

smoke:
	npm run smoke

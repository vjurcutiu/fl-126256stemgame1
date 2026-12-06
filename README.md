# STEM Warehouse — forklift demo

A desktop-browser technical demonstration for a prospective educational mini-game project. See [REQUIREMENTS.md](REQUIREMENTS.md) for the agreed scope and nine implementation batches.

## Current state

D01–D02 add the React/Vite/TypeScript foundation, static warehouse blockout, orthographic camera and smooth four-angle rotation. Driving, rigid-body physics, lifting and stacking are deliberately deferred to D03–D06. This is not yet a playable forklift game.

## Controls

| Key | Action |
| --- | --- |
| Q | Rotate one quarter-turn toward the previous angle |
| E | Rotate one quarter-turn toward the next angle |

Each physical press requests one 90° turn; holding a key does not repeat it. Rapid presses accumulate, and opposite presses cancel outstanding rotation. The camera automatically frames the warehouse at desktop window sizes.

## Local development

Prerequisites: Node.js 22 LTS (or newer compatible Node), npm, GNU Make, and a desktop Chromium browser with WebGL 2 support. Commands work from PowerShell with Make on PATH.

```powershell
make init
make dev
```

Open http://127.0.0.1:5173. There is no backend, database, API key or environment file to configure.

Without Make: run `npm run setup:deps`, `npm exec -- playwright install chromium`, then `npm run dev`.

The initial dependency installation generates `package-lock.json`. Direct dependencies are pinned; commit the generated lockfile after successful installation to freeze transitive versions. Subsequent setup runs automatically use `npm ci`. On Linux CI, install Chromium and its system libraries using `npm exec -- playwright install --with-deps chromium`.

## Commands

| Command | Purpose |
| --- | --- |
| `make init` | Install dependencies and the Playwright Chromium browser |
| `make dev` | Development server |
| `make typecheck` | Strict TypeScript checks |
| `make build` | Typecheck and production bundle into dist/ |
| `make preview` | Serve the built production bundle on port 4173 |
| `make test-unit` | Vitest unit tests |
| `make test-e2e` | Build and run Playwright against the production preview |
| `make smoke` | Build and run the tagged browser smoke test |
| `make test` | Run unit and browser test suites |

Stop any local preview server before browser tests; Playwright starts its own production preview on port 4173. Tests return nonzero exit codes on failures. The Chromium test project uses software WebGL to permit CI on machines without a dedicated GPU. Interactive desktop GPU performance must still be measured separately in later batches.

## Layout

- `src/App.tsx`: canvas host and renderer failure handling.
- `src/scene/`: warehouse blockout, camera configuration, rotation math and camera controller.
- `tests/unit/`: deterministic tests.
- `tests/e2e/`: production-browser smoke tests and screenshots.
- `docs/D01-status.md`, `docs/D02-status.md`: implementation and validation records.

## Production

Run `make build` and serve `dist/` from any static web server. The Vite preview command is for local verification, not production hosting. Production containerization, portfolio overlay and deployment verification are deferred to D09.

The formal fl-validator acceptance run is deferred until the end of development, per fl-prod. Run high-risk physics and movement checks incrementally during D03–D06.

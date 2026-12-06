# Production and portfolio deployment (D09)

The entire game is a browser application. No backend, database, API keys, runtime environment file, Node service or Blender installation is required on the VPS. Workshop and play use hash routes, so ordinary static HTTP serving is sufficient.

## First portfolio deployment (Windows PowerShell)

Prerequisites: the existing local Node/npm/Make setup, Python 3.10+, SSH, Doppler CLI authenticated to the existing `scipio/prd` configuration, and Docker Compose v2.24.4+ on the VPS (the optional overlay uses `!reset`). Existing Hedge ingress must be available. No local Docker is required for `make deploy`.

```powershell
cd C:\code2\fl-126256stemgame1
git pull
make test-deploy
make deploy
```

This builds and typechecks the current local game, validates the compiled HTML's module and stylesheet entry assets, and uploads only the generated dist/ and explicit static hosting files over authenticated SSH. It builds the Caddy static image on Hetzner, starts the dedicated Compose project `fl-stemgame-portfolio`, and waits for container health. It uses `/srv/fl-126256stemgame1` by default, with separate immutable image tags and release directories. The build runs before Doppler credentials are injected. No GitHub Actions, Git clone on the VPS, app secrets or source upload are needed.

In Cloudflare DNS for `vladjurcutiu.com`, create an A record named `stemgame` pointing at the same Hetzner IPv4 as the existing portfolio (or verify the existing wildcard already resolves there). Add AAAA only if that VPS serves IPv6. Use DNS-only for initial TLS issuance.

```powershell
cd C:\code2\hedge
git pull
make deploy
cd C:\code2\fl-126256stemgame1
make deploy-smoke
```

Hedge's new `sites/stemgame.caddy` route forwards `stemgame.vladjurcutiu.com` to `stemgame-frontend:80` on external network `hetzner_edge`. The app publishes no host ports in portfolio mode. Hedge owns TLS and public ports. The existing Hedge deploy mirrors all routes and recreates its proxy container; pull the latest Hedge checkout and preserve any other active local route changes first. No change or redeploy of the personal portfolio homepage is required.

Open https://stemgame.vladjurcutiu.com/ for the workshop and https://stemgame.vladjurcutiu.com/#/play for direct gameplay. `make deploy-smoke` checks the real origin's health marker, game HTML and each linked JS/CSS entry asset, rejecting HTML fallback in place of assets. This is HTTP smoke, not a browser or gameplay pass. DNS/TLS and browser acceptance remain separate. If using the Cloudflare proxy after initial certificate issuance, use Full (strict).

## Subsequent game updates

```powershell
make deploy
make deploy-smoke
```

No Hedge redeploy is needed unless routing changes. Deployment uploads the current compiled local working tree, not necessarily a Git commit. Record the source revision and whether the working tree is dirty for release evidence. No secrets from the workstation are packaged. Do not place private files in public/ or dist/. The static build is public.

Override `STEMGAME_SSH_TARGET=my-vps` to bypass Doppler and use an existing SSH alias, or `STEMGAME_REMOTE_DIR` to use a dedicated alternative absolute server path. Default credentials are `HETZNER_HOST`, `HETZNER_SSH_USER` (default scipio), optional `HETZNER_SSH_KEY`, loaded from `scipio/prd`. Override Doppler project/config with `DOPPLER_PROJECT` and `DOPPLER_CONFIG`. First-run directory setup tries the deployment user, passwordless sudo and (if necessary) existing root SSH access; if these are unavailable run the printed ownership command on the VPS. No host-key checking bypass is used.

Each release is built before replacing the running container. On startup-health failure the script attempts to restore the previous healthy release and returns nonzero. The current pointer changes only on success. A first-start failure stops the failed frontend. Release artifacts and images are retained for diagnosis/rollback; review disk usage and prune obsolete releases/images only after confirming the current and previous deployments. Do not remove shared edge or TLS resources.

## Independent client production

No Hedge, Doppler, Cloudflare or portfolio hostname is needed. With local Docker Compose, run:

```powershell
make prod
```

The portable base serves HTTP at http://127.0.0.1:8086/ (override `STEMGAME_HTTP_PORT`); configure the customer's own HTTPS proxy to forward to it. Alternatively serve a successful `make build` output directly with any static HTTPS web server. The base container uses only the production dist files and has no SPA path fallback. The optional portfolio overlay is not used by `make prod`.

`make prod-check` checks the portable Compose configuration. `make prod-status` and `make prod-logs` inspect the local stack. `make deploy-smoke STEMGAME_PUBLIC_ORIGIN=http://127.0.0.1:8086` checks the local production server.

## Acceptance and evidence

- D09-T01: offline packaging, entry validation, credential/SSH contract, isolated topology and mock rollback tests via `make test-deploy`; actual portable Compose build/start and HTTP smoke still required.
- D09-T02: actual public HTTPS HTTP smoke, followed by browser workshop and direct gameplay, all three camera modes, keyboard/touch controls and reset.
- D09-T03–05: execute full functional, simulation, visual/device and exploratory acceptance with fl-validator. Record exact deployment and source revision; do not claim client acceptance from deployment health alone.

This deployment implementation does not execute the deployment itself or declare the public demo live. G08, C06 and M04 validation remain outstanding until actual evidence is recorded.

Implementation evidence: all seven offline deployment contract tests passed with Python 3.13 and Bash on Linux, using the exact staged deployment source/configuration blobs and fake SSH/Docker (including build failure and health-check rollback). `bash -n`, Python compilation and both default/SSH-alias Make dry runs also passed. Actual Docker Compose validation/build, Caddy syntax/serving, public DNS/TLS and browser acceptance were not run in this environment. No live server change or GitHub Actions dispatch.

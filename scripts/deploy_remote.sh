#!/usr/bin/env bash
# Deploy only this isolated portfolio service, retaining the previous release.
set -euo pipefail
STAGE="$1"
DEPLOY_DIR="$2"
RELEASE_ID="$3"
PROJECT="fl-stemgame-portfolio"

if [[ ! "$RELEASE_ID" =~ ^[0-9a-f]{32}$ || "$DEPLOY_DIR" == / || -L "$DEPLOY_DIR" ]]; then
  echo "[stemgame] Invalid deployment path or release ID" >&2
  exit 1
fi
if [[ ! -s "$STAGE/dist/index.html" || ! -d "$STAGE/dist/assets" ]]; then
  echo "[stemgame] Missing production build" >&2
  exit 1
fi
if [[ ! -d "$DEPLOY_DIR" || ! -w "$DEPLOY_DIR" ]]; then
  mkdir -p "$DEPLOY_DIR" 2>/dev/null || true
  if [[ ! -w "$DEPLOY_DIR" ]] && command -v sudo >/dev/null 2>&1; then
    sudo -n install -d -m 750 -o "$(id -un)" -g "$(id -gn)" "$DEPLOY_DIR" 2>/dev/null || true
  fi
fi
if [[ ! -d "$DEPLOY_DIR" || ! -w "$DEPLOY_DIR" ]]; then
  echo "[stemgame] One-time VPS setup: sudo install -d -m 750 -o $(id -un) -g $(id -gn) $DEPLOY_DIR" >&2
  exit 68
fi
umask 077
for name in .deploy.lock releases current; do
  if [[ -L "$DEPLOY_DIR/$name" ]]; then
    echo "[stemgame] Refusing symlinked deployment path: $name" >&2
    exit 1
  fi
done
LOCK="$DEPLOY_DIR/.deploy.lock"
if ! mkdir "$LOCK"; then
  echo "[stemgame] Another deployment may be running: $LOCK" >&2
  exit 1
fi
NEXT=""
cleanup() {
  if [[ -n "$NEXT" && -d "$NEXT" ]]; then rm -rf -- "$NEXT"; fi
  rmdir "$LOCK"
}
trap cleanup EXIT
mkdir -p "$DEPLOY_DIR/releases"
RELEASE="$DEPLOY_DIR/releases/$RELEASE_ID"
if [[ -e "$RELEASE" || -L "$RELEASE" ]]; then
  echo "[stemgame] Release already exists: $RELEASE" >&2
  exit 1
fi
PREVIOUS=""
if [[ -f "$DEPLOY_DIR/current" ]]; then
  PREVIOUS="$(cat "$DEPLOY_DIR/current")"
  if [[ ! "$PREVIOUS" =~ ^[0-9a-f]{32}$ || ! -d "$DEPLOY_DIR/releases/$PREVIOUS" || -L "$DEPLOY_DIR/releases/$PREVIOUS" ]]; then
    echo "[stemgame] Invalid existing release pointer; inspect before deploying" >&2
    exit 1
  fi
fi
unset COMPOSE_FILE COMPOSE_PROJECT_NAME STEMGAME_HTTP_PORT
if ! docker network inspect hetzner_edge >/dev/null 2>&1; then
  docker network create hetzner_edge >/dev/null
fi
NEXT="$(mktemp -d "$DEPLOY_DIR/releases/.stage-XXXXXX")"
cp "$STAGE/Dockerfile" "$STAGE/.dockerignore" "$STAGE/Caddyfile" \
  "$STAGE/compose.prod.yaml" "$STAGE/compose.portfolio.yaml" "$NEXT/"
cp -R "$STAGE/dist" "$NEXT/dist"
chmod -R a+rX "$NEXT/dist"
compose() {
  local dir="$1" release="$2"
  shift 2
  STEMGAME_IMAGE="stemgame-portfolio:$release" docker compose --env-file /dev/null \
    -p "$PROJECT" --project-directory "$dir" \
    -f "$dir/compose.prod.yaml" -f "$dir/compose.portfolio.yaml" "$@"
}
# The old running image is untouched if validation or build fails.
compose "$NEXT" "$RELEASE_ID" config --quiet
compose "$NEXT" "$RELEASE_ID" build frontend
mv "$NEXT" "$RELEASE"
NEXT=""
if ! compose "$RELEASE" "$RELEASE_ID" up -d --no-build --wait --wait-timeout 90 frontend; then
  echo "[stemgame] New release failed its startup health check" >&2
  compose "$RELEASE" "$RELEASE_ID" logs --tail 80 frontend || true
  if [[ -n "$PREVIOUS" ]]; then
    echo "[stemgame] Attempting rollback to $PREVIOUS" >&2
    compose "$DEPLOY_DIR/releases/$PREVIOUS" "$PREVIOUS" up -d --no-build --wait --wait-timeout 90 frontend || \
      echo "[stemgame] Rollback failed; inspect the frontend manually" >&2
  else
    compose "$RELEASE" "$RELEASE_ID" stop frontend || true
  fi
  exit 1
fi
printf '%s\n' "$RELEASE_ID" > "$LOCK/current"
mv -f "$LOCK/current" "$DEPLOY_DIR/current"
compose "$RELEASE" "$RELEASE_ID" ps
echo "[stemgame] Healthy release $RELEASE_ID on stemgame-frontend:80."

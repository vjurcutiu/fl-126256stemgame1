#!/usr/bin/env python3
"""Build-artifact deployment via the existing Hetzner SSH settings."""
from __future__ import annotations

import argparse
from html.parser import HTMLParser
import io
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tarfile
from urllib.parse import urlsplit
from urllib.request import urlopen
import uuid

ROOT = Path(__file__).resolve().parent.parent
REMOTE_SCRIPT = ROOT / "scripts/deploy_remote.sh"
CONFIG_FILES = ("Dockerfile", ".dockerignore", "Caddyfile",
                "compose.prod.yaml", "compose.portfolio.yaml", "scripts/deploy_remote.sh")
DEFAULT_REMOTE = "/srv/fl-126256stemgame1"
DEFAULT_ORIGIN = "https://stemgame.vladjurcutiu.com"


class EntryParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.assets: dict[str, str] = {}
        self.entry = False

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "script" and values.get("src"):
            self.assets[values["src"]] = "js"
            if values.get("type") == "module":
                self.entry = True
        elif tag == "link" and values.get("href"):
            rel = (values.get("rel") or "").split()
            if "stylesheet" in rel:
                self.assets[values["href"]] = "css"
            elif "modulepreload" in rel:
                self.assets[values["href"]] = "js"


def entry_assets(html: str) -> dict[str, str]:
    parser = EntryParser()
    parser.feed(html)
    if not parser.entry or "css" not in parser.assets.values():
        raise ValueError("Missing compiled module entry or stylesheet in index.html")
    for path in parser.assets:
        if not re.fullmatch(r"/assets/[A-Za-z0-9_./-]+\.(?:js|css)", path):
            raise ValueError(f"Unexpected production entry asset: {path}")
        if any(part in {"", ".", ".."} for part in path[1:].split("/")):
            raise ValueError(f"Unsafe production entry asset: {path}")
        if not path.endswith("." + parser.assets[path]):
            raise ValueError(f"Unexpected asset type: {path}")
    return parser.assets


def safe_file(path: Path, root: Path) -> None:
    relative = path.relative_to(root)
    if any((root.joinpath(*relative.parts[:i])).is_symlink()
           for i in range(1, len(relative.parts) + 1)):
        raise ValueError(f"Symlinked deploy path: {relative}")
    if not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
        raise ValueError(f"Missing or unsafe deploy file: {relative}")


def validate_dist(root: Path = ROOT) -> dict[str, str]:
    dist = root / "dist"
    index = dist / "index.html"
    safe_file(index, root)
    html = index.read_text(encoding="utf-8")
    if "STEM Warehouse" not in html:
        raise ValueError("dist/index.html is not the STEM Warehouse build")
    assets = entry_assets(html)
    for path in assets:
        file = dist / path.lstrip("/")
        safe_file(file, root)
        if file.stat().st_size == 0:
            raise ValueError(f"Empty production asset: {path}")
    return assets


def deployment_files(root: Path = ROOT) -> list[Path]:
    validate_dist(root)
    files = [root / name for name in CONFIG_FILES]
    dist = root / "dist"
    # Never upload source, local .env, Git, node_modules or test output.
    for path in sorted(dist.rglob("*")):
        relative = path.relative_to(dist)
        if path.is_symlink() or any(part.startswith(".") for part in relative.parts):
            raise ValueError(f"Unexpected hidden or symlinked build output: {relative}")
        if path.is_dir():
            continue
        if path.suffix.lower() in {".pem", ".key", ".pfx", ".p12", ".map"}:
            raise ValueError(f"Unexpected private or debug build output: {relative}")
        files.append(path)
    for path in files:
        safe_file(path, root)
    return files


def archive(files: list[Path], root: Path = ROOT) -> bytes:
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode="w:gz") as tar:
        for path in files:
            safe_file(path, root)
            name = path.relative_to(root).as_posix()
            data = path.read_bytes()
            if name == "scripts/deploy_remote.sh":
                data = data.replace(b"\r\n", b"\n")
            info = tarfile.TarInfo(name)
            info.size = len(data)
            info.mode = 0o644
            info.mtime = 0
            tar.addfile(info, io.BytesIO(data))
    return output.getvalue()


def smoke(origin: str) -> None:
    origin = origin.rstrip("/")
    parts = urlsplit(origin)
    if (parts.scheme not in {"http", "https"} or not parts.hostname
            or parts.username or parts.password or parts.path or parts.query or parts.fragment):
        raise ValueError("Smoke URL must be an HTTP(S) origin with no path or credentials")

    def get(path: str) -> tuple[bytes, str]:
        with urlopen(origin + path, timeout=30) as response:
            if response.status != 200 or urlsplit(response.geturl())[:2] != parts[:2]:
                raise ValueError(f"Unexpected HTTP response for {path}")
            return response.read(), response.headers.get_content_type()

    health, _ = get("/healthz")
    if health.strip() != b"stemgame-ready":
        raise ValueError("Unexpected health response; check Hedge upstream")
    html, content_type = get("/")
    if content_type != "text/html" or b"STEM Warehouse" not in html:
        raise ValueError("Origin does not serve the STEM Warehouse HTML")
    assets = entry_assets(html.decode("utf-8"))
    for path, kind in assets.items():
        data, mime = get(path)
        allowed = {"text/css"} if kind == "css" else {"text/javascript", "application/javascript"}
        if not data or mime not in allowed or data.lstrip().startswith(b"<!doctype html"):
            raise ValueError(f"Invalid asset response: {path} ({mime})")
        print(f"[stemgame] HTTP 200 {path} ({len(data)} bytes, {mime})")
    print(f"[stemgame] HTTP deployment smoke passed: {origin}/ (browser acceptance separate)")


def fail(message: str, code: int = 1) -> int:
    print(f"[stemgame] {message}", file=sys.stderr)
    return code


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--remote-dir", default=DEFAULT_REMOTE)
    parser.add_argument("--ssh-target", default="")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check-dist", action="store_true")
    mode.add_argument("--smoke", metavar="ORIGIN")
    args = parser.parse_args(argv)
    try:
        if args.check_dist:
            assets = validate_dist()
            print(f"[stemgame] Verified {len(assets)} compiled entry assets")
            return 0
        if args.smoke:
            smoke(args.smoke)
            return 0
    except (OSError, ValueError) as error:
        return fail(str(error))

    if (not re.fullmatch(r"/[A-Za-z0-9_./-]+", args.remote_dir)
            or any(part in {"", ".", ".."} for part in args.remote_dir[1:].split("/"))):
        return fail("STEMGAME_REMOTE_DIR must be a non-root absolute path without dot segments", 2)
    target = args.ssh_target
    host = os.getenv("HETZNER_HOST", "").strip()
    user = os.getenv("HETZNER_SSH_USER", "scipio").strip()
    if not target:
        if not host:
            return fail("Missing HETZNER_HOST from Doppler scipio/prd", 2)
        if not re.fullmatch(r"[A-Za-z0-9.:-]+", host) or host.startswith("-"):
            return fail("Invalid HETZNER_HOST", 2)
        if not re.fullmatch(r"[a-z_][a-z0-9_-]*", user):
            return fail("Invalid HETZNER_SSH_USER", 2)
        target = f"{user}@{host}"
    elif not re.fullmatch(r"[A-Za-z0-9_.:@-]+", target) or target.startswith("-"):
        return fail("Invalid STEMGAME_SSH_TARGET", 2)

    try:
        files = deployment_files()
        payload = archive(files)
    except (OSError, ValueError) as error:
        return fail(f"Cannot package production build: {error}")

    release = uuid.uuid4().hex
    script = (
        'set -euo pipefail; stage="$(mktemp -d)"; '
        "trap 'rm -rf -- \"$stage\"' EXIT; "
        'tar -xzf - -C "$stage"; '
        'bash "$stage/scripts/deploy_remote.sh" "$stage" '
        + shlex.quote(args.remote_dir) + " " + shlex.quote(release)
    )
    command = ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=12"]
    key = os.getenv("HETZNER_SSH_KEY", "").strip()
    if key:
        command.extend(["-i", str(Path(key).expanduser())])
    upload = command + [target, "bash -c " + shlex.quote(script)]
    print(f"[stemgame] Uploading {len(files)} production files ({len(payload)} bytes) "
          f"to {target}:{args.remote_dir}; release {release}", flush=True)
    try:
        result = subprocess.run(upload, input=payload, cwd=ROOT, check=False)
        if result.returncode == 68 and not args.ssh_target:
            # Match the existing Hedge first-run ownership bootstrap.
            bootstrap = command + [f"root@{host}", "install -d -m 750 -o "
                                   + shlex.quote(user) + " " + shlex.quote(args.remote_dir)]
            print("[stemgame] Trying existing root SSH access for directory setup", flush=True)
            if subprocess.run(bootstrap, check=False).returncode:
                return fail("Directory setup failed; see the VPS ownership command above")
            result = subprocess.run(upload, input=payload, cwd=ROOT, check=False)
        if result.returncode == 0:
            print(f"[stemgame] Frontend healthy. Verify Hedge/DNS and run make deploy-smoke ({DEFAULT_ORIGIN})")
        return result.returncode
    except OSError as error:
        return fail(f"SSH deployment failed: {error}")


if __name__ == "__main__":
    sys.exit(main())

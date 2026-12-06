"""Offline production deployment contracts; no real Docker or SSH required."""
import io
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import deploy

HTML = '<title>STEM Warehouse</title><script type="module" src="/assets/app-abc.js"></script><link rel="stylesheet" href="/assets/app-abc.css">'


def fixture(root):
    for name in deploy.CONFIG_FILES:
        dest = root / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, dest)
    assets = root / "dist/assets"
    assets.mkdir(parents=True)
    (root / "dist/index.html").write_text(HTML, encoding="utf-8")
    (assets / "app-abc.js").write_text("console.log('demo');")
    (assets / "app-abc.css").write_text("body {}")


class DeploymentContracts(unittest.TestCase):
    def test_portable_and_portfolio_topologies(self):
        base = (ROOT / "compose.prod.yaml").read_text()
        overlay = (ROOT / "compose.portfolio.yaml").read_text()
        self.assertIn("127.0.0.1:", base)
        self.assertNotIn("hetzner_edge", base)
        self.assertNotIn("vladjurcutiu.com", base)
        self.assertIn("ports: !reset []", overlay)
        self.assertIn("stemgame-frontend", overlay)
        self.assertIn("name: hetzner_edge", overlay)
        self.assertIn("external: true", overlay)
        self.assertIn("/healthz", base)
        caddy = (ROOT / "Caddyfile").read_text()
        self.assertIn("auto_https off", caddy)
        self.assertIn("file_server", caddy)
        self.assertNotIn("try_files", caddy)
        make = (ROOT / "Makefile").read_text()
        self.assertIn("deploy: build", make)
        self.assertIn("prod: build prod-check", make)
        self.assertIn("scripts/deploy.py --smoke", make)

    def test_archive_only_production_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            (root / ".env").write_text("PRIVATE=never-upload")
            (root / "src").mkdir()
            (root / "src/private.ts").write_text("private")
            (root / "scripts/deploy_remote.sh").write_bytes(b"#!/bin/bash\r\necho ok\r\n")
            files = deploy.deployment_files(root)
            with tarfile.open(fileobj=io.BytesIO(deploy.archive(files, root)), mode="r:gz") as tar:
                self.assertEqual(set(tar.getnames()), set(deploy.CONFIG_FILES) | {
                    "dist/index.html", "dist/assets/app-abc.js", "dist/assets/app-abc.css",
                })
                self.assertEqual(tar.extractfile("scripts/deploy_remote.sh").read(), b"#!/bin/bash\necho ok\n")
                for member in tar.getmembers():
                    self.assertTrue(member.isfile())
                    self.assertEqual(member.mode, 0o644)

    def test_missing_empty_and_unsafe_assets_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            fixture(root)
            self.assertEqual(len(deploy.validate_dist(root)), 2)
            asset = root / "dist/assets/app-abc.js"
            asset.unlink()
            with self.assertRaises(ValueError):
                deploy.validate_dist(root)
            asset.touch()
            with self.assertRaisesRegex(ValueError, "Empty"):
                deploy.validate_dist(root)
            asset.write_text("demo")
            (root / "dist/.env").write_text("private")
            with self.assertRaisesRegex(ValueError, "hidden"):
                deploy.deployment_files(root)
        for path in ("/assets/../bad.js", "/src/main.tsx", "https://example.com/app.js", "/assets/app.js?x=1"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                deploy.entry_assets(HTML.replace("/assets/app-abc.js", path))

    def test_missing_host_and_bad_paths_do_not_run_ssh(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(deploy.subprocess, "run") as run:
            self.assertEqual(deploy.main([]), 2)
            self.assertEqual(deploy.main(["--remote-dir", "/srv/../bad"]), 2)
            self.assertEqual(deploy.main(["--ssh-target=-oProxyCommand=bad"]), 2)
            run.assert_not_called()

    def test_ssh_uses_existing_credentials_and_preserves_binary_upload(self):
        with patch.dict(os.environ, {"HETZNER_HOST": "192.0.2.42", "HETZNER_SSH_USER": "scipio",
                                      "HETZNER_SSH_KEY": "/tmp/key with spaces"}, clear=True):
            with patch.object(deploy, "deployment_files", return_value=[]), \
                 patch.object(deploy, "archive", return_value=b"archive"), \
                 patch.object(deploy.subprocess, "run", return_value=subprocess.CompletedProcess([], 0)) as run:
                self.assertEqual(deploy.main([]), 0)
                args, kwargs = run.call_args
                self.assertIn("scipio@192.0.2.42", args[0])
                self.assertIn("/tmp/key with spaces", args[0])
                self.assertIn("/srv/fl-126256stemgame1", args[0][-1])
                self.assertEqual(kwargs["input"], b"archive")

    def test_first_run_permission_retry_uses_root_then_original_target(self):
        results = [subprocess.CompletedProcess([], status) for status in (68, 0, 0)]
        with patch.dict(os.environ, {"HETZNER_HOST": "192.0.2.42"}, clear=True), \
             patch.object(deploy, "deployment_files", return_value=[]), \
             patch.object(deploy, "archive", return_value=b"archive"), \
             patch.object(deploy.subprocess, "run", side_effect=results) as run:
            self.assertEqual(deploy.main([]), 0)
            self.assertEqual(run.call_count, 3)
            self.assertIn("root@192.0.2.42", run.call_args_list[1].args[0])
            self.assertEqual(run.call_args_list[0].args, run.call_args_list[2].args)


@unittest.skipUnless(os.name == "posix" and shutil.which("bash"), "requires Bash")
class RemoteReleaseTests(unittest.TestCase):
    def test_build_failure_and_health_rollback_preserve_previous_release(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            stage, server = root / "stage", root / "server"
            fixture(stage)
            binary = root / "bin"
            binary.mkdir()
            log = root / "docker.log"
            fake = binary / "docker"
            fake.write_text('''#!/bin/bash
printf '%s %s\\n' "$STEMGAME_IMAGE" "$*" >> "$TEST_LOG"
if [[ "$*" == *" build frontend" && "$STEMGAME_IMAGE" == "$FAIL_BUILD" ]]; then exit 10; fi
if [[ "$*" == *" up -d "* && "$STEMGAME_IMAGE" == "$FAIL_UP" ]]; then exit 11; fi
exit 0
''')
            fake.chmod(0o755)
            env = {**os.environ, "PATH": str(binary) + os.pathsep + os.environ["PATH"],
                   "TEST_LOG": str(log), "FAIL_BUILD": "", "FAIL_UP": ""}
            def run(release, **extra):
                return subprocess.run(["bash", str(stage / "scripts/deploy_remote.sh"), str(stage),
                                       str(server), release], env={**env, **extra},
                                      capture_output=True, text=True)
            a, b, c = "a" * 32, "b" * 32, "c" * 32
            first = run(a)
            self.assertEqual(first.returncode, 0, first.stdout + first.stderr)
            self.assertEqual((server / "current").read_text().strip(), a)
            self.assertTrue((server / "releases" / a / "dist/assets/app-abc.js").is_file())
            build_fail = run(b, FAIL_BUILD="stemgame-portfolio:" + b)
            self.assertNotEqual(build_fail.returncode, 0)
            self.assertEqual((server / "current").read_text().strip(), a)
            self.assertFalse((server / "releases" / b).exists())
            health_fail = run(c, FAIL_UP="stemgame-portfolio:" + c)
            self.assertNotEqual(health_fail.returncode, 0)
            self.assertEqual((server / "current").read_text().strip(), a)
            self.assertIn("Attempting rollback", health_fail.stderr)
            self.assertTrue(any("stemgame-portfolio:" + a in line and "up -d --no-build --wait" in line
                                for line in log.read_text().splitlines()[-4:]))
            self.assertFalse((server / ".deploy.lock").exists())
            self.assertNotIn("down -v", log.read_text())


if __name__ == "__main__":
    unittest.main()

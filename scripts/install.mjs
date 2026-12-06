import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifestPath = join(root, 'package.json');
const lockPath = join(root, 'package-lock.json');
const modulesPath = join(root, 'node_modules');
const stampPath = join(modulesPath, '.stemgame-deps-stamp');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const force = process.argv.includes('--force');

if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Node.js 22 or newer is required.');
  process.exit(1);
}

function fingerprint() {
  if (!existsSync(lockPath)) return null;
  return createHash('sha256')
    .update(readFileSync(manifestPath))
    .update(readFileSync(lockPath))
    .update(process.version + ':' + process.platform + ':' + process.arch)
    .digest('hex');
}

function sortedEntries(dependencies) {
  return JSON.stringify(Object.entries(dependencies ?? {}).sort(([a], [b]) => a.localeCompare(b)));
}

function lockMatchesManifest() {
  if (!existsSync(lockPath)) return false;
  try {
    const locked = JSON.parse(readFileSync(lockPath, 'utf8')).packages?.[''];
    return Boolean(locked) && ['dependencies', 'devDependencies', 'optionalDependencies'].every(
      (key) => sortedEntries(locked[key]) === sortedEntries(manifest[key]),
    );
  } catch {
    return false;
  }
}

function installed() {
  const direct = { ...manifest.dependencies, ...manifest.devDependencies };
  const suffix = process.platform === 'win32' ? '.cmd' : '';
  return Object.keys(direct).every((name) =>
    existsSync(join(modulesPath, name, 'package.json')),
  ) && ['vite', 'tsc', 'vitest', 'playwright'].every((name) =>
    existsSync(join(modulesPath, '.bin', name + suffix)),
  );
}

const before = fingerprint();
if (!force && before && existsSync(stampPath) &&
    readFileSync(stampPath, 'utf8').trim() === before && installed()) {
  console.log('Dependencies already prepared.');
  process.exit(0);
}

// A changed manifest with an old lockfile needs npm install, not npm ci.
// A compatible lockfile is installed reproducibly using npm ci.
const mode = lockMatchesManifest() ? 'ci' : 'install';
const result = spawnSync('npm', [mode, '--include=dev', '--package-lock'], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (result.error) console.error(result.error.message);
if (result.status !== 0) process.exit(result.status ?? 1);

const after = fingerprint();
if (!after || !installed()) {
  console.error('Dependency preparation did not produce the expected lockfile and packages.');
  process.exit(1);
}
writeFileSync(stampPath, after + '\n');
console.log('Dependencies prepared.');

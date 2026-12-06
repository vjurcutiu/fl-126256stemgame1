import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const hasLock = existsSync(new URL('../package-lock.json', import.meta.url));
const args = [hasLock ? 'ci' : 'install'];
const result = spawnSync('npm', args, {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (result.error) {
  console.error(result.error.message);
}
process.exit(result.status ?? 1);

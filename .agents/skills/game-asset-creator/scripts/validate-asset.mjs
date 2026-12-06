import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const tools = [
  ['TypeScript', 'typescript/bin/tsc', '--noEmit'],
  ['Asset contract', 'vitest/vitest.mjs', 'run',
    'tests/unit/asset-catalog.test.ts', 'tests/unit/asset-geometry.test.ts',
    'tests/unit/asset-skill-contract.test.ts', 'tests/unit/build-storage.test.ts',
    'tests/unit/workshop-preview.test.ts', 'tests/unit/workshop.test.ts'],
];
for (const [label, module, ...args] of tools) {
  const script = join(root, 'node_modules', module);
  if (!existsSync(script)) {
    console.error('Missing prepared dependency: ' + module + '. Run make deps or make asset-check.');
    process.exit(1);
  }
  console.log('\n=== ' + label + ' ===');
  const result = spawnSync(process.execPath, [script, ...args], { cwd: root, stdio: 'inherit' });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('\nAsset checks passed. Visual, simulation and browser acceptance are separate.');

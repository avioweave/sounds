// Vendors a plain-JS copy of src/*.js into docs/vendor/sounds-lib/ so the
// GitHub Pages demo (served from /docs) can import the exact same
// synthesis code the Node test suite exercises, with no bundler and no
// path that reaches outside the Pages root. Re-run this after any change
// to src/ and commit the result -- there is no CI build step.
import { mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, '..');
const srcDir = join(repoRoot, 'src');
const outDir = join(repoRoot, 'docs', 'vendor', 'sounds-lib');

mkdirSync(outDir, { recursive: true });

for (const file of readdirSync(srcDir)) {
  if (!file.endsWith('.js')) continue;
  copyFileSync(join(srcDir, file), join(outDir, file));
  console.log(`vendored docs/vendor/sounds-lib/${file}`);
}

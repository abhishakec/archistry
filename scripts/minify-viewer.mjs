#!/usr/bin/env node
// Builds the compressed copies of the editor scripts that every HTML diagram embeds
// (assets/viewer/min/*.min.js). Run after changing assets/viewer/viewer.js or scripts/lib/mx.mjs:
//   npm run minify
// Each file's first line holds the hash of the source it came from; the HTML build uses a copy only when
// that hash matches the current source, so a forgotten run ships the readable source, never stale code.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'terser';
import { viewerSources, srcHash } from './lib/html.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'viewer', 'min');
fs.mkdirSync(OUT, { recursive: true });
const v = viewerSources();
for (const [name, src] of [['core', v.core], ['viewer', v.js]]) {
  const r = await minify(src, { ecma: 2017, compress: { passes: 2 }, mangle: true, format: { comments: false, ascii_only: true } });
  if (/<\/script/i.test(r.code)) throw new Error(name + ': output contains </script');
  fs.writeFileSync(path.join(OUT, name + '.min.js'), '/*src:' + srcHash(src) + '*/\n' + r.code);
  console.log(`${name}: ${src.length} -> ${r.code.length} bytes`);
}

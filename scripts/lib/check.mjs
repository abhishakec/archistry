// check.mjs: "archistry check". Rebuilds every example and compares it with the committed file, then runs the golden layout.
// Run it after any change to the engine: a difference means a signed-off diagram changed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SKILL_ROOT } from './dsl.mjs';
import { readText, parseJson } from './read-text.mjs';
import { TYPES, ASKS } from './types.mjs';
import { validateFile } from './validate.mjs';

// a checkout may turn LF into CRLF; that is not a difference
const same = (s) => s.replace(/\r\n/g, '\n');
function firstDiff(a, b) {
  const x = a.split('\n'), y = b.split('\n');
  const i = x.findIndex((l, k) => l !== y[k]);
  return i < 0 ? x.length + 1 : i + 1;
}
/** build: (spec, opts) => { xml, html, model }. Returns { ok, checked, problems: [{ type, what }], out, golden } */
export function checkExamples(build, { only = [], root = SKILL_ROOT } = {}) {
  const dir = path.join(root, 'examples'), problems = [];
  let out = null, checked = 0;
  const keep = (name, text) => { out = out || fs.mkdtempSync(path.join(os.tmpdir(), 'archistry-check-')); fs.writeFileSync(path.join(out, name), text); };
  for (const t of TYPES) {
    if (only.length && !only.includes(t.name)) continue;
    const add = (what) => problems.push({ type: t.name, what });
    if (!ASKS[t.name]) add('has no request text (ASKS in scripts/lib/types.mjs)');
    const specFile = path.join(dir, t.name + '.json');
    if (!fs.existsSync(specFile)) { add(`examples/${t.name}.json is missing`); continue; }
    checked++;
    let made;
    try { made = build(parseJson(readText(specFile)), { cwd: dir }); } catch (e) { add(`does not build: ${e.message}`); continue; }
    const v = validateFile(made.model);
    for (const f of v.findings) add(`${f.level} ${f.code}: ${f.message}`);
    for (const [ext, text] of [['drawio', made.xml], ['html', made.html]]) {
      const name = `${t.name}.${ext}`, file = path.join(dir, name);
      if (!fs.existsSync(file)) { add(`examples/${name} is missing`); keep(name, text); continue; }
      const old = same(fs.readFileSync(file, 'utf8')), now = same(text);
      if (old !== now) { add(`${name} differs from the committed file (first at line ${firstDiff(old, now)})`); keep(name, text); }
    }
  }
  let golden = null;
  const g = path.join(root, 'evals', 'golden-check.mjs');
  if (!only.length) {
    if (fs.existsSync(g)) {
      const r = spawnSync(process.execPath, [g], { encoding: 'utf8' });
      golden = ((r.stdout || '') + (r.stderr || '')).trim();
      if (r.status !== 0) problems.push({ type: 'golden layout', what: golden.split('\n').pop() || 'failed' });
    } else problems.push({ type: 'golden layout', what: 'evals/golden-check.mjs is missing: this copy of the skill is not a full clone' });
  }
  return { ok: !problems.length, checked, problems, out, golden };
}

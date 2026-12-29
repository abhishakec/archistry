// Stress test: every diagram type must cope with sensible content other than its example. Takes the starter of each type
// (what `archistry init` prints), changes it in about 30 ways and builds each one. A variant must either build with
// nothing broken in the picture, or stop with a message that says what to correct.
// usage: node evals/stress.mjs [type ...] [--only variant,variant] [--workers 3] [--verbose] [--save <dir>] [--json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const LIMIT_MS = 15000; // one build

/* ---------------------------------------------------------------- variants */
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const NAMES = new Set(['label', 'title', 'name']); // what a reader sees as the name of a box, a lane, a step
const walk = (v, fn, key = null, parent = null, at = []) => {
  if (Array.isArray(v)) v.forEach((x, i) => walk(x, fn, i, v, [...at, i]));
  else if (isObj(v)) for (const k of Object.keys(v)) { fn(v, k, at); if (v[k] !== undefined) walk(v[k], fn, k, v, [...at, k]); }
};
const each = (spec, fn) => { const s = structuredClone(spec); walk(s, (o, k, at) => { const r = fn(o, k, at, s); if (r !== undefined) o[k] = r; }); return s; };
const rename = (spec, fn) => each(spec, (o, k, at) => (at.length && (NAMES.has(k) || (k === 'on' && 'from' in o)) && typeof o[k] === 'string' && !(k === 'label' && 'from' in o) ? fn(o[k]) : undefined));
const text = (spec, fn) => each(spec, (o, k) => { if (['on', 'label', 'title', 'name', 'sub', 'subtitle', 'note', 'text'].includes(k) && typeof o[k] === 'string') return fn(o[k]); if (k === 'lines' && Array.isArray(o[k])) return o[k].map(fn); return undefined; });
const LISTS = ['cards', 'nodes', 'children', 'entities', 'classes', 'participants', 'messages', 'steps', 'lanes', 'bars', 'rows', 'items', 'topics', 'actions', 'phases', 'layers', 'roots', 'screens', 'data', 'fields', 'records', 'tables'];
const drop = (list, n) => list.slice(0, n);

// half the items; what pointed at a dropped one stays, as when an agent forgets to clean up
const fewer = (spec) => {
  const s = structuredClone(spec);
  const go = (o) => { for (const k of LISTS) if (Array.isArray(o[k]) && o[k].length > 2 && isObj(o[k][0])) o[k] = drop(o[k], Math.max(2, Math.ceil(o[k].length / 2))); };
  go(s); if (s.root) go(s.root);
  return s;
};
// the same, with the links cleaned up
const ids = (s) => { const out = new Set(); walk(s, (o, k) => { if (k === 'id') out.add(o[k]); }); return out; };
const tidy = (spec) => {
  const s = structuredClone(spec), have = ids(s);
  for (const k of ['links', 'edges', 'relationships', 'dependencies', 'maps', 'flows']) if (Array.isArray(s[k])) s[k] = s[k].filter((l) => [l.from, l.to].every((e) => have.has(String(e).split('.')[0]) || have.has(e)));
  if (Array.isArray(s.criticalPath)) s.criticalPath = s.criticalPath.filter((e) => have.has(e));
  return s;
};
const single = (spec) => {
  const s = structuredClone(spec);
  const go = (o) => { for (const k of LISTS) if (Array.isArray(o[k]) && o[k].length > 1 && isObj(o[k][0])) o[k] = drop(o[k], k === 'participants' || k === 'stages' ? 2 : 1); };
  go(s); if (s.root) go(s.root);
  return tidy(s);
};
// every item twice: the copies get ids, links and grid places of their own
const double = (spec) => {
  const s = structuredClone(spec);
  const inner = (v, map) => { // new ids inside a copy
    const c = structuredClone(v);
    const re = (o) => { if (Array.isArray(o)) o.forEach(re); else if (isObj(o)) { if (typeof o.id === 'string') { map.set(o.id, o.id + '_2'); o.id += '_2'; } Object.values(o).forEach(re); } };
    re(c);
    return c;
  };
  const map = new Map();
  const maxRow = Math.max(-1, ...(s.cards || s.entities || s.classes || []).map((c) => (c.row ?? 0) + (c.rows ?? 1) - 1));
  for (const k of ['cards', 'nodes', 'entities', 'classes', 'steps', 'lanes', 'items', 'topics', 'phases', 'layers', 'roots', 'screens']) {
    if (!Array.isArray(s[k]) || !s[k].length) continue;
    if (k === 'lanes' && s.nodes) continue; // the lanes of a flow stay, they hold twice the steps
    if (k === 'phases' && s.start) continue; // phases with dates
    if (k === 'phases') { // a journey: twice the columns
      s.phases = s.phases.concat(s.phases); for (const r of s.rows || []) if (Array.isArray(r.cells)) r.cells = r.cells.concat(structuredClone(r.cells)); if (Array.isArray(s.emotion)) s.emotion = s.emotion.concat(structuredClone(s.emotion)); continue;
    }
    const copies = s[k].map((v) => inner(v, map));
    if (['cards', 'entities', 'classes'].includes(k)) for (const c of copies) if (c.row !== undefined) c.row += maxRow + 1;
    s[k] = s[k].concat(copies);
  }
  for (const c of s.cards || []) if (c.zone && map.has(c.zone)) c.zone = map.get(c.zone);
  for (const k of ['links', 'edges', 'relationships', 'dependencies', 'flows']) if (Array.isArray(s[k])) s[k] = s[k].concat(s[k].filter((l) => map.has(l.from) || map.has(l.to)).map((l) => Object.assign({}, l, { from: map.get(l.from) || l.from, to: map.get(l.to) || l.to })));
  if (Array.isArray(s.children)) s.children = s.children.concat(s.children.map((v) => inner(v, map)));
  if (s.root && s.root.children) s.root.children = s.root.children.concat(s.root.children.map((v) => inner(v, map)));
  if (Array.isArray(s.messages)) s.messages = s.messages.concat(structuredClone(s.messages));
  if (Array.isArray(s.rows) && !s.phases) s.rows = s.rows.concat(structuredClone(s.rows));
  if (Array.isArray(s.stages)) for (const st of s.stages) for (const t of st.tables || []) if (Array.isArray(t.fields)) t.fields = t.fields.concat(t.fields.map((f) => (typeof f === 'string' ? f + '_2' : Object.assign({}, f, f.name ? { name: f.name + '_2' } : {}, f.id ? { id: f.id + '_2' } : {}, f.label ? { label: f.label + ' 2' } : {}))));
  return s;
};
const OPTIONAL = new Set(['sub', 'lines', 'icon', 'kind', 'note', 'badge', 'badgeKind', 'color', 'tooltip', 'link', 'owner', 'description', 'about', 'status', 'who', 'object', 'progress', 'subtitle', 'legendLabels', 'lineLabels', 'columnGaps', 'legend', 'nodeWidth', 'columnWidth', 'maxColWidth', 'width', 'axisGroups', 'sprints', 'today', 'criticalPath', 'dependencies', 'valueKinds', 'valueLabels', 'rowHeader', 'persona', 'emotion', 'guardrails', 'escalation', 'trustLayer', 'utility', 'notifications', 'agentforce', 'layout', 'direction', 'gap', 'systems', 'side', 'models', 'improve', 'reaction', 'api', 'classification', 'scope', 'meaning', 'quadrants']);
const minimal = (spec) => { const s = structuredClone(spec); walk(s, (o, k, at) => { if (OPTIONAL.has(k) && !(k === 'status' && !at.length) && !(k === 'kind' && (o.from || s.nodes || s.topics))) delete o[k]; }); return s; };
const LINKS = ['links', 'edges', 'relationships', 'dependencies', 'maps', 'flows', 'messages'];

const VARIANTS = {
  starter: (s) => s,
  'fewer-items': (s) => tidy(fewer(s)),
  'fewer-items-links-left': fewer,
  'one-item': single,
  'double-items': double,
  'long-labels': (s) => rename(s, (t) => `${t} ${t} ${t}`),
  'long-word': (s) => { let n = 0; return rename(s, (t) => (n++ % 4 === 1 ? 'Kundenauftragsbearbeitungsworkflowautomatisierung' : t)); },
  'long-subtitle': (s) => Object.assign({}, s, { subtitle: 'This subtitle goes on for much longer than anybody would want to read in a header card. '.repeat(6).trim() }),
  'long-title': (s) => Object.assign({}, s, { title: 'Northwind Traders service transformation programme for Europe, the Middle East and Africa, second release, contact centre and field service' }),
  'long-link-labels': (s) => each(s, (o, k) => (k === 'label' && 'from' in o ? 'REST request with the customer number, the order and the price list ' + o[k] : undefined)),
  'long-details': (s) => each(s, (o, k, at) => (at.length && k === 'sub' && typeof o[k] === 'string' ? `${o[k]} ${o[k]} ${o[k]}` : k === 'lines' && Array.isArray(o[k]) ? [...o[k], ...o[k]] : undefined)),
  'no-icons': (s) => each(s, (o, k) => { if (k === 'icon') delete o[k]; }),
  'unknown-icon': (s) => { let n = 0; return each(s, (o, k) => (k === 'icon' && typeof o[k] === 'string' && n++ % 2 === 0 ? 'product/does_not_exist' : undefined)); },
  'unknown-kind': (s) => each(s, (o, k) => (k === 'kind' && typeof o[k] === 'string' ? 'sparkly' : undefined)),
  minimal,
  'no-subtitle': (s) => Object.assign({}, s, { subtitle: undefined }),
  'no-title': (s) => Object.assign({}, s, { title: undefined }),
  'non-ascii': (s) => text(s, (t) => t.split(' ').map((w, i) => (i % 2 ? 'Überprüfung' : i % 3 ? '東京支店' : 'Żółć')).join(' ') + ' é 🙂'),
  'special-characters': (s) => text(s, (t) => `${t} <b>&"'</b> 5 < 6 & 7 > 3 \\ %3D ; </script> &amp;`),
  'line-breaks': (s) => rename(s, (t) => t.replace(' ', '\n')),
  'unknown-link-id': (s) => { const c = structuredClone(s), k = LINKS.find((x) => Array.isArray(c[x]) && c[x].some((l) => l.from)); if (!k) return Object.assign(c, { links: [{ from: 'nowhere', to: 'nobody', label: 'lost' }] }); const l = c[k].find((x) => x.from); c[k].push(Object.assign({}, l, { to: 'does-not-exist' })); return c; },
  'number-values': (s) => { let n = 0; return rename(s, (t) => (n++ % 3 === 0 ? 2027 : t)); }, // {"label": 2027}
  'null-values': (s) => each(s, (o, k, at) => (at.length && OPTIONAL.has(k) ? null : undefined)),
  'empty-values': (s) => each(s, (o, k, at) => (at.length && (OPTIONAL.has(k) || NAMES.has(k)) && typeof o[k] === 'string' ? '' : undefined)),
  'empty-lists': (s) => { const c = structuredClone(s); for (const k of Object.keys(c)) if (Array.isArray(c[k])) c[k] = []; if (c.root) c.root = { label: c.root.label, children: [] }; return c; },
  'only-type': (s) => ({ type: s.type, title: s.title, illustrative: true }),
  'object-for-list': (s) => { const c = structuredClone(s); for (const k of LISTS) if (Array.isArray(c[k])) { c[k] = { first: c[k][0] }; break; } return c; },
  'text-for-item': (s) => { const c = structuredClone(s); for (const k of LISTS) if (Array.isArray(c[k]) && isObj(c[k][0])) { c[k][0] = 'just words'; break; } return c; },
  'null-item': (s) => { const c = structuredClone(s); for (const k of LISTS) if (Array.isArray(c[k])) { c[k].push(null); break; } return c; },
  'same-id-twice': (s) => { const c = structuredClone(s); for (const k of LISTS) if (Array.isArray(c[k]) && c[k].length > 1 && c[k][0].id && c[k][1].id) { c[k][1].id = c[k][0].id; break; } return c; },
  'illustrative-false': (s) => Object.assign({}, s, { illustrative: false }),
  'header-band': (s) => Object.assign({}, s, { header: 'band' }),
  'header-plain': (s) => Object.assign({}, s, { header: 'plain' }),
  'header-none': (s) => Object.assign({}, s, { header: false }),
};
/* ------------------------------------------------------------------ checks */
// a message an agent can act on: no engine internals
const RAW = /Cannot (read|set|destructure)|is not (a function|iterable|defined)|undefined|NaN|\[object |Invalid (array|string|time)|Maximum call stack|out of (range|memory)|at \S+ \(|structuredClone|Unexpected token|Cannot create/;

async function engine() {
  const u = (p) => pathToFileURL(path.join(ROOT, 'scripts', p)).href;
  const [a, v, m, t, r, x] = await Promise.all(['archistry.mjs', 'lib/validate.mjs', 'lib/mx.mjs', 'lib/types.mjs', 'lib/read-text.mjs', 'lib/html.mjs'].map((f) => import(u(f))));
  return Object.assign({}, a, v, m, t, r, x);
}
// Text that runs out of its shape, for every cell with words (the validator looks at plain boxes only, so the tables,
// journeys and matrices are checked here). Returns [{ id, over }], over in px.
function spills(E, page) {
  const idx = E.indexPage(page), bounds = E.absBounds(page, idx), out = [];
  const solid = (c) => c.vertex && ((c.style.fillColor && c.style.fillColor !== 'none') || (c.style.strokeColor && c.style.strokeColor !== 'none')) && c.style.shape !== 'image' && c.style.text === undefined;
  for (const c of page.cells) {
    if (!c.vertex || !c.value || !c.geo || c.style.noLabel === '1' || c.style.shape === 'image' || c.style.labelPosition || c.style.verticalLabelPosition || c.hidden) continue;
    const b = bounds.get(c.id);
    if (!b) continue;
    const n = (k, d = 0) => { const x = parseFloat(c.style[k]); return Number.isFinite(x) ? x : d; }, sp = n('spacing', 2);
    const l = sp + n('spacingLeft'), r = sp + n('spacingRight'), t = sp + n('spacingTop'), bt = sp + n('spacingBottom');
    if (c.style.horizontal === '0' || c.style.swimlane !== undefined || c.style.rotation) continue;
    const m = E.measureLabel(c.value, c.style, c.style.whiteSpace === 'wrap' ? Math.max(8, b.w - l - r) : 0);
    const va = c.style.verticalAlign || 'middle', al = c.style.align || 'center';
    const y = va === 'top' ? b.y + t : va === 'bottom' ? b.y + b.h - bt - m.h : b.y + t + (b.h - t - bt - m.h) / 2;
    const x = al === 'left' ? b.x + l : al === 'right' ? b.x + b.w - r - m.w : b.x + l + (b.w - l - r - m.w) / 2;
    let s = c; // the shape that should hold the words: the cell itself, or for bare text what it stands on
    while (s && !solid(s)) s = idx.byId.get(s.parent);
    const own = s && s.vertex && s !== c ? bounds.get(s.id) : null;
    if (own && (b.x + b.w <= own.x + 1 || b.y + b.h <= own.y + 1 || b.x >= own.x + own.w - 1 || b.y >= own.y + own.h - 1)) s = c; // a caption beside its shape has only its own box
    const box = s && s.vertex ? bounds.get(s.id) : { x: 0, y: 0, w: +page.attrs.pageWidth, h: +page.attrs.pageHeight };
    if (!box) continue;
    const over = Math.max(box.y - y, y + m.h - box.y - box.h, box.x - x, x + m.w - box.x - box.w);
    if (over > 12) out.push({ id: c.id, over: Math.round(over) });
  }
  return out;
}
function judge(E, built) {
  const bad = [], soft = [];
  const junk = built.xml.match(/NaN|undefined|Infinity|\[object Object\]|(?:value|label)="null"/);
  if (junk) bad.push(`"${junk[0]}" in the XML: ...${built.xml.slice(Math.max(0, junk.index - 70), junk.index + 30).replace(/\s+/g, ' ')}`);
  for (const w of built.warnings) if (RAW.test(w)) bad.push('note with engine internals: ' + w);
  const v = E.validateFile(built.model);
  for (const f of v.findings) (f.level === 'ERROR' ? bad : soft).push(`${f.level} ${f.code}: ${f.message}`);
  for (const page of built.model.pages) {
    for (const c of page.cells) if (c.vertex && c.geo && [c.geo.x, c.geo.y, c.geo.w, c.geo.h].some((n) => n !== undefined && !Number.isFinite(+n))) { bad.push(`"${c.id}" has a size or place that is not a number`); break; }
    for (const c of page.cells) if (c.vertex && c.geo && (c.geo.w < 0 || c.geo.h < 0)) { bad.push(`"${c.id}" has a negative size`); break; }
    const s = spills(E, page).sort((p, q) => q.over - p.over);
    if (s.length) bad.push(`text ${s[0].over}px outside its shape in "${s[0].id}"${s.length > 1 ? ` and ${s.length - 1} more` : ''}`);
    const r = E.renderSvg(page, { padding: 24 });
    if (!/^<svg/.test(r.svg.trim()) || /NaN|undefined/.test(r.svg.replace(/>[^<]*</g, '><'))) bad.push('the picture (SVG) has a broken value');
  }
  return { bad, soft };
}

/* ------------------------------------------------------------------ worker */
function starter(E, type) { // what `archistry init` prints, with "illustrative" answered
  const s = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples', type + '.json'), 'utf8'));
  delete s.header; s.illustrative = true;
  return s;
}
const attempt = (fn) => { try { return { built: fn() }; } catch (e) { return { error: e.message, raw: !(e instanceof Error) || (e.name !== 'Error') || RAW.test(e.message) }; } };
async function work() {
  const E = await engine(), dir = path.join(ROOT, 'evals'); // no brand.json here
  const run = (type, name) => {
    const base = starter(E, type), out = { type, name, bad: [], soft: [], message: null };
    if (name === 'saved-utf8-bom' || name === 'saved-utf16le' || name === 'saved-utf16be') { // as PowerShell saves a file
      const t = JSON.stringify(base), le = Buffer.from('\ufeff' + t, 'utf16le');
      const buf = name === 'saved-utf8-bom' ? Buffer.from('\ufeff' + t, 'utf8') : name === 'saved-utf16le' ? le : Buffer.from(le).swap16();
      if (JSON.stringify(E.parseJson(E.decodeText(buf))) !== t) out.bad.push('read back differently');
      return out;
    }
    if (name === 'every-alias') { // another name for the type draws the same diagram
      const want = E.buildSpec(base, { cwd: dir }).xml;
      for (const a of E.resolveType(type).aliases) if (E.buildSpec(Object.assign({}, base, { type: a.replace(/-/g, ' ') }), { cwd: dir }).xml !== want) out.bad.push(`"${a}" draws another diagram than "${type}"`);
      return out;
    }
    if (name === 'header-styles') { // what the HTML editor switches between
      const o = E.buildOutputs(base, { cwd: dir });
      if (!/id="sfd-headers"/.test(o.html)) out.bad.push('the HTML has no header styles');
      if (E.extractModel(o.html).trim() !== o.xml.trim()) out.bad.push('the model in the HTML is not the draw.io model');
      return out;
    }
    const spec = VARIANTS[name](base), before = JSON.stringify(spec);
    const r = attempt(() => E.buildSpec(spec, { cwd: dir }));
    if (JSON.stringify(spec) !== before) out.bad.push('the build changed the spec it was given');
    if (r.error) { out.message = r.error; if (r.raw) out.bad.push('unclear message: ' + r.error); return out; }
    Object.assign(out, judge(E, r.built));
    out.notes = r.built.warnings;
    if (workerData.save && out.bad.length + (workerData.all ? 1 : 0)) { fs.writeFileSync(path.join(workerData.save, `${type}.${name}.json`), JSON.stringify(spec, null, 2)); r.built.model.pages.forEach((p, i) => fs.writeFileSync(path.join(workerData.save, `${type}.${name}${i ? '-' + (i + 1) : ''}.svg`), E.renderSvg(p, { padding: 24 }).svg)); }
    return out;
  };
  parentPort.on('message', ([type, name]) => { const t = Date.now(); const a = (() => { try { return run(type, name); } catch (e) { return { type, name, bad: ['crash: ' + (e.stack || e).toString().split('\n').slice(0, 2).join(' ')], soft: [] }; } })(); parentPort.postMessage(Object.assign(a, { ms: Date.now() - t })); });
  parentPort.postMessage('ready');
}

/* -------------------------------------------------------------------- main */
async function main() {
  const argv = process.argv.slice(2), val = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : argv.splice(i, 2)[1]; }, has = (n) => { const i = argv.indexOf(n); return i >= 0 && !!argv.splice(i, 1); };
  const only = val('--only', null), workers = Math.max(1, +val('--workers', 3) || 3), save = val('--save', null), verbose = has('--verbose'), json = has('--json'), all = has('--all');
  if (save) fs.mkdirSync(save, { recursive: true });
  const E = await engine();
  const types = E.TYPES.map((t) => t.name).filter((t) => !argv.length || argv.includes(t));
  const names = [...Object.keys(VARIANTS), 'saved-utf8-bom', 'saved-utf16le', 'saved-utf16be', 'every-alias', 'header-styles'].filter((n) => !only || only.split(',').includes(n));
  // specs written for version 1 (types renamed or drawn by another engine since) still build
  const old = path.join(HERE, 'fixtures', 'v1-specs.json'), results = [], t0 = Date.now();
  if (!argv.length && !only && fs.existsSync(old)) for (const s of JSON.parse(fs.readFileSync(old, 'utf8'))) {
    const out = { type: s.type, name: 'version-1-spec', bad: [], soft: [] }, r = attempt(() => E.buildSpec(s, { cwd: HERE }));
    if (E.retiredType(s.type)) { if (!/removed in 2\.0/.test(r.error || '')) out.bad.push('a removed type must say so'); out.message = r.error; } else if (r.error) out.bad.push(r.error); else Object.assign(out, judge(E, r.built));
    results.push(out);
  }
  const queue = types.flatMap((t) => names.map((n) => [t, n]));
  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, () => new Promise((done) => {
    let w, job, timer;
    const start = () => {
      w = new Worker(fileURLToPath(import.meta.url), { workerData: { save, all } });
      w.on('message', (m) => { clearTimeout(timer); if (m !== 'ready') results.push(m); next(); });
      w.on('error', (e) => { clearTimeout(timer); if (job) results.push({ type: job[0], name: job[1], bad: ['the worker stopped: ' + e.message], soft: [] }); start(); });
    };
    const next = () => {
      job = queue.shift();
      if (!job) { w.terminate(); done(); return; }
      timer = setTimeout(() => { results.push({ type: job[0], name: job[1], bad: [`not ready after ${LIMIT_MS / 1000} s`], soft: [] }); w.removeAllListeners(); w.terminate(); start(); }, LIMIT_MS);
      w.postMessage(job);
    };
    start();
  })));
  const bad = results.filter((r) => r.bad.length), stopped = results.filter((r) => r.message && !r.bad.length);
  if (json) console.log(JSON.stringify(results, null, 1));
  else {
    for (const r of bad.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name) || a.type.localeCompare(b.type, 'en'))) console.log(`FAIL  ${r.name.padEnd(24)} ${r.type.padEnd(26)} ${r.bad.slice(0, verbose ? 9 : 2).join(' | ').slice(0, verbose ? 2000 : 260)}`);
    if (verbose) for (const r of results) { if (r.message) console.log(`stop  ${r.name.padEnd(24)} ${r.type.padEnd(26)} ${r.message}`); for (const n of [...(r.notes || []), ...r.soft]) console.log(`note  ${r.name.padEnd(24)} ${r.type.padEnd(26)} ${n}`); }
    const slow = results.filter((r) => r.ms).sort((a, b) => b.ms - a.ms)[0];
    console.log(`${bad.length ? 'FAILED' : 'OK'}  ${results.length} builds of ${types.length} types: ${results.length - bad.length - stopped.length} drawn, ${stopped.length} stopped with a clear message, ${bad.length} failed  (${Math.round((Date.now() - t0) / 1000)} s${slow ? `, slowest ${slow.type} ${slow.name} ${slow.ms} ms` : ''})`);
  }
  process.exitCode = bad.length ? 1 : 0;
}
if (isMainThread) await main(); else await work();

#!/usr/bin/env node
// archistry — Salesforce diagrams from a JSON spec: draw.io + interactive HTML + PNG/JPG/SVG. Zero npm dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { isConnector, treeDir, parseMxfile, serializeMxfile, renderSvg, parseStyle } from './lib/mx.mjs';
import { makePalette, loadBrand, iconCatalog, resolveIcon, styleImage, SKILL_ROOT } from './lib/dsl.mjs';
import { TYPES, STAGES, resolveType, suggestTypes, retiredType, referenceOf } from './lib/types.mjs';
import { build as zoneTree } from './lib/builders/blocks.mjs';
import { validateFile } from './lib/validate.mjs';
import { unknownFieldNotes, checkShape } from './lib/spec-fields.mjs';
import { buildHtml, extractModel } from './lib/html.mjs';
import { rasterize, findBrowser, findDrawioCli } from './lib/raster.mjs';
import { erdFromSfdx, mappingFromCsv, flowFromMetadata } from './lib/generators.mjs';
import { readText, parseJson } from './lib/read-text.mjs';
import { addLesson, removeLesson, readLessons, lessonsFor } from './lib/lessons.mjs';
import { reportText } from './lib/report.mjs';
import { checkExamples } from './lib/check.mjs';
import { HARNESSES, detectHarnesses, isSetUp, setupProject } from './lib/setup.mjs';
import './lib/fonts.mjs'; // registers the golden look's embedded fonts with the renderer

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VERSION = JSON.parse(fs.readFileSync(path.join(SKILL_ROOT, 'package.json'), 'utf8')).version;
const inflate = (b64) => decodeURIComponent(zlib.inflateRawSync(Buffer.from(b64, 'base64')).toString('utf8'));
const SUPPORTED_SHAPES = new Set(['image', 'ellipse', 'doubleEllipse', 'rhombus', 'triangle', 'hexagon', 'parallelogram', 'step', 'cylinder', 'cylinder3', 'datastore', 'document', 'note', 'process', 'line', 'umlActor', 'umlLifeline', 'partialRectangle', 'swimlane', 'text', 'group', 'rectangle', 'label', 'table', 'tableRow', 'mxgraph.bootstrap.rrect']);

// options without a value; every other option takes the next word
const SWITCHES = ['json', 'strict', 'allFields', 'transparent', 'stdout', 'quiet', 'noValidate', 'force', 'highlight', 'animate', 'allTypes', 'includeSpec', 'dryRun', 'help'];
const OPTIONS = [...SWITCHES, 'out', 'format', 'theme', 'scale', 'stage', 'page', 'engine', 'title', 'objects', 'includeFields', 'harness', 'remove', 'type', 'issue', 'by'];
function parseArgs(argv, cmd) {
  const pos = [], opt = {};
  const alone = new Set(cmd === 'lessons' ? SWITCHES : [...SWITCHES, 'remove']); // "setup --remove" is a switch, "lessons --remove <id>" is not
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o' || a === '--out') { opt.out = argv[++i]; if (opt.out === undefined) fail(a + ' needs a file name after it'); }
    else if (a === '-h') opt.help = true;
    else if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = (eq > 0 ? a.slice(2, eq) : a.slice(2)).replace(/-([a-z])/g, (m, c) => c.toUpperCase());
      if (eq > 0) opt[k] = a.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('-') && !alone.has(k)) opt[k] = argv[++i];
      else opt[k] = true;
      if (!OPTIONS.includes(k)) console.error(`note: unknown option ${a.split('=')[0]} was ignored. Run "archistry help" for the options.`);
    } else pos.push(a);
  }
  return { pos, opt };
}
let asJson = false; // --json: a failure is written as JSON on stdout too
const fail = (msg, code = 1) => { console.error('error: ' + msg); if (asJson) console.log(JSON.stringify({ ok: false, error: msg }, null, 2)); process.exit(code); };
/** The spec in a file ("-" reads stdin), whatever encoding it was saved in. */
function readSpec(file) {
  let text;
  try { text = readText(file); } catch (e) { fail(`could not read spec ${file}: ${e.code === 'ENOENT' ? 'no such file (looked in ' + process.cwd() + ')' : e.code === 'EISDIR' ? 'it is a folder, not a file' : e.message}`); }
  try { return parseJson(text); } catch (e) { fail(`could not read spec ${file === '-' ? 'from stdin' : file}: ${e.message}`); }
}
const specDir = (file) => (file === '-' ? process.cwd() : path.dirname(path.resolve(file)));
/** A type by any of its names, or a message that says what to use. */
function needType(name, cmd) {
  const t = resolveType(name);
  if (t) return t;
  const gone = retiredType(name), s = suggestTypes(name);
  fail(gone || `${name ? `unknown type "${name}"` : 'a diagram type is missing: ' + cmd}.${s.length ? ' Did you mean: ' + s.join(', ') + '?' : ''} Run "archistry types" for the full list.`);
}
// notes on wording and completeness; every other note (a skipped link, a missing icon, a line without room) is a flaw to fix
const ADVICE = /^(say whether the content|the title repeats|no title, so|header card has no description|this process moves a record|this spec has the version 1 form|leave the icons off|the console shows)|has no icon, so a stand-in|has no icon: give it|steps is a lot for an overview|steps: a value stream map reads best|screens on one page: keep|notes: keep the ones|only groups the boxes inside/;
const flawed = (notes) => notes.some((n) => !ADVICE.test(n));
const NEXT = (type) => `NEXT  fix the spec and rebuild; when it is solved run: archistry learn "<what to do next time>" --type ${type}`;
const showLessons = (type, print) => { const l = lessonsFor(type); for (const x of l.lessons.slice(0, 5)) print('LESSON  ' + x.text); if (l.problem) console.error('note: ' + l.problem); return l.lessons.slice(0, 5); };
const rel = (p) => { const r = path.relative(process.cwd(), p); return r && !r.startsWith('..') ? r : p; };

function readModel(file) {
  const raw = readText(file);
  const xml = /\.html?$/i.test(file) || /^\s*<!doctype html/i.test(raw) ? extractModel(raw) : raw;
  return parseMxfile(xml, { inflate });
}
function unsupportedShapes(model) {
  const seen = new Set();
  for (const p of model.pages) for (const c of p.cells) { const s = c.style && c.style.shape; if (s && !SUPPORTED_SHAPES.has(s) && !/^mxgraph\.bootstrap\.rrect/.test(s)) seen.add(s); }
  return [...seen];
}

/** Viewer defaults: CLI flags win over the spec's "viewer" field. Both default to off. */
const flag = (v) => v === true || (typeof v === 'string' && !/^(false|off|no|0)$/i.test(v));
export function viewerOptions(spec, opt = {}) {
  const v = (spec && typeof spec.viewer === 'object' && spec.viewer) || {};
  return { highlight: opt.highlight !== undefined ? flag(opt.highlight) : flag(v.highlight), animate: opt.animate !== undefined ? flag(opt.animate) : flag(v.animate) };
}
/** Adds draw.io flow animation to every connector (only used when animate is on). */
function addFlowAnimation(pages) {
  for (const p of pages) for (const c of p.cells) if (isConnector(c)) c.style = typeof c.style === 'string' ? c.style.replace(/;?$/, ';') + 'flowAnimation=1;' : Object.assign({}, c.style, { flowAnimation: '1' });
}

const isV1Zones = (t, spec) => ['canvas', 'layers'].includes(t.engine) && Array.isArray(spec.children) && !spec.cards && !spec.nodes && !spec.layers;

/** spec object -> { model, pages, type, warnings, brand } */
export function buildSpec(spec, { cwd = process.cwd(), animate } = {}) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new Error('spec must be a JSON object');
  const t = resolveType(spec.type);
  if (!t) { if (retiredType(spec.type)) throw new Error(retiredType(spec.type)); if (!spec.type) throw new Error('the spec has no "type": add one, for example "type": "data-model". Run "archistry types" for the full list.'); const s = suggestTypes(spec.type); throw new Error(`unknown diagram type "${spec.type}".${s.length ? ' Did you mean: ' + s.join(', ') + '?' : ''} Run "archistry types" for the full list.`); }
  spec = structuredClone(spec); // builders fill in fields on the cards; the caller's spec (built once per header style) stays as written
  checkShape(spec, { screens: t.engine === 'wireframe' || t.engine === 'mockup' });
  const merged = Object.assign({}, t.defaults, spec, { type: t.name, typeName: t.name }); // an alias draws exactly like the type it stands for
  if (t.defaults.mode && !spec.mode) merged.mode = t.defaults.mode;
  const brand = loadBrand(spec, cwd);
  const palette = makePalette(brand);
  // version 1 specs drew these types from a tree of zones ("children"); that form still builds, with the zone engine
  const v1 = isV1Zones(t, spec);
  const pages = (v1 ? zoneTree : t.fn)(merged, { palette });
  if (animate === undefined) animate = viewerOptions(spec).animate;
  if (animate) addFlowAnimation(pages);
  const warnings = [];
  for (const p of pages) for (const w of p.warnings || []) if (!warnings.includes(w)) warnings.push(w);
  for (const w of pages.warnings || []) if (!warnings.includes(w)) warnings.push(w);
  if (v1) warnings.push(`this spec has the version 1 form ("children"), which still builds in a plainer look; for the current look of ${t.name} write it like "archistry init ${t.name}" (${referenceOf(t)})`);
  if (![undefined, null, true, false, 'card', 'band', 'plain'].includes(spec.header)) warnings.push(`unknown header ${JSON.stringify(spec.header)}, drawn as "card": use card, band, plain or false`);
  // typo hints only: appended after the pages are built, so they cannot change the generated diagram
  for (const w of unknownFieldNotes(spec)) warnings.push(w);
  const xml = serializeMxfile({ pages });
  return { xml, model: parseMxfile(xml), type: t, warnings, brand: palette.name, title: spec.title || t.name };
}

/** Header styles the HTML editor can switch between: for each page and style, the header cells, where the diagram
 * body starts and how far below it the key sits. The body itself is never replaced, so edits survive a switch. */
export function headerVariants(spec, opts = {}) {
  if (!spec || spec.header === false || !spec.title) return null;
  const MODES = ['card', 'band', 'plain'];
  const hdrIds = (page) => { const ids = new Set(page.cells.filter((c) => c.style && c.style.sfdHeader).map((c) => c.id)); let grew = true; while (grew) { grew = false; for (const c of page.cells) if (!ids.has(c.id) && ids.has(c.parent)) { ids.add(c.id); grew = true; } } return ids; };
  const out = { modes: MODES, pages: [] };
  for (const mode of MODES) {
    let built;
    try { built = buildSpec(Object.assign({}, spec, { header: mode }), opts); } catch { return null; }
    built.model.pages.forEach((page, i) => {
      const ids = hdrIds(page);
      if (!ids.size) return;
      let t = Infinity, b = -Infinity;
      for (const c of page.cells) {
        if (c.parent !== '1' || ids.has(c.id) || !c.geo) continue;
        if (c.vertex) { t = Math.min(t, c.geo.y || 0); b = Math.max(b, (c.geo.y || 0) + (c.geo.h || 0)); }
        if (c.edge) for (const p of [...(c.geo.points || []), c.geo.sourcePoint, c.geo.targetPoint]) if (p) { t = Math.min(t, p.y); b = Math.max(b, p.y); }
      }
      const cells = page.cells.filter((c) => ids.has(c.id));
      const key = cells.find((c) => c.style.sfdHeader === 'key');
      const xml = serializeMxfile({ pages: [{ id: 'h', name: mode, attrs: {}, cells }] });
      (out.pages[i] = out.pages[i] || {})[mode] = { xml, bodyTop: t, keyGap: key ? key.geo.y - b : null, pageW: page.attrs && page.attrs.pageWidth };
    });
  }
  if (!out.pages.length) return null;
  // a tree that can be flipped has another width the other way round, so it carries the headers for both
  const first = opts.flipped ? null : treeDir(buildSpec(spec, opts).model.pages[0].cells);
  if (first) { const other = first === 'TB' ? 'LR' : 'TB', v = headerVariants(Object.assign({}, spec, { direction: other }), Object.assign({}, opts, { flipped: true })); out.dir = first; if (v) out.other = v.pages; }
  return out;
}

/** The files of a build: draw.io XML and, unless html is false, the HTML page with its header styles. The one path for
 * `build`, `check` and build-examples.mjs, so an example is byte for byte what a user gets. */
export function buildOutputs(spec, { cwd, theme, highlight, animate, html = true } = {}) {
  const vo = viewerOptions(spec, { highlight, animate });
  const built = buildSpec(spec, { cwd, animate: vo.animate });
  const page = () => buildHtml(built.xml, { title: built.title, theme, description: spec.subtitle, highlight: vo.highlight, animate: vo.animate, headers: headerVariants(spec, { cwd, animate: vo.animate }) });
  return Object.assign(built, { html: html ? page() : null });
}

function renderPages(model, { theme, scale, transparent, pages }) {
  const list = pages === 'all' || pages === undefined ? model.pages.map((_, i) => i) : [].concat(pages);
  return list.map((i) => { const r = renderSvg(model.pages[i], { theme, background: transparent ? 'transparent' : undefined, padding: 24 }); return { index: i, svg: r.svg, width: r.width, height: r.height, scale: scale || 2 }; });
}
function writeImages(model, base, formats, o) {
  const out = [];
  const rendered = renderPages(model, o);
  const multi = rendered.length > 1;
  const name = (r, ext) => `${base}${multi ? '-' + (r.index + 1) : ''}.${ext}`;
  if (formats.includes('svg')) for (const r of rendered) { fs.writeFileSync(name(r, 'svg'), r.svg); out.push(name(r, 'svg')); }
  const ras = formats.filter((f) => f === 'png' || f === 'jpg' || f === 'jpeg');
  if (ras.length) {
    const jobs = [];
    for (const f of ras) for (const r of rendered) jobs.push({ svg: r.svg, width: r.width, height: r.height, scale: r.scale, format: f, background: o.theme === 'dark' ? '#0b1526' : '#ffffff', _name: name(r, f === 'jpeg' ? 'jpg' : f) });
    const bufs = rasterize(jobs);
    bufs.forEach((b, i) => { fs.writeFileSync(jobs[i]._name, b); out.push(jobs[i]._name); });
  }
  return out;
}
function printFindings(res, { json, quiet } = {}) {
  if (json) return;
  for (const f of res.findings) if (!(quiet && f.level !== 'ERROR')) console.log(`  ${f.level.padEnd(7)} ${f.code.padEnd(18)} ${f.page ? '[' + f.page + '] ' : ''}${f.message}`);
}

/* ---------------------------------------------------------------- commands */
const commands = {
  build(pos, opt) {
    const specPath = pos[0];
    if (!specPath) fail('usage: archistry build <spec.json> [-o <output base>] [--format html,drawio,png,jpg,svg] [--theme light|dark] [--scale 2] [--highlight] [--animate]');
    // HTML only unless asked: the page exports draw.io, PNG, JPG and SVG itself, and convert / export make them later
    const formats = String(opt.format || 'html').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean).flatMap((f) => (f === 'all' ? ['drawio', 'html', 'png', 'svg'] : f === 'both' ? ['drawio', 'html'] : [f]));
    const odd = formats.find((f) => !['drawio', 'html', 'png', 'jpg', 'jpeg', 'svg'].includes(f));
    if (odd || !formats.length) fail(`unknown format "${odd || opt.format}": use html, drawio, png, jpg or svg (comma between them)`);
    const spec = readSpec(specPath);
    let built;
    try { built = buildOutputs(spec, { cwd: specDir(specPath), theme: opt.theme, highlight: opt.highlight, animate: opt.animate, html: formats.includes('html') }); } catch (e) { const t = resolveType(spec && spec.type); if (t) { showLessons(t.name, console.error); console.error(`HINT  a working spec: archistry init ${t.name}  ·  every field: ${referenceOf(t)}`); console.error(NEXT(t.name)); } fail(e.message, 2); }
    // A process on a record with statuses is two diagrams: remind when the lifecycle spec is missing.
    if (built.type.name === 'business-process-detail' && specPath !== '-' && /\b(lead|case|opportunit(y|ies)|order|quote|work ?order|status(es)?)\b/i.test(JSON.stringify(spec))) {
      const dir = path.dirname(path.resolve(specPath));
      const hasLifecycle = fs.readdirSync(dir).some((f) => /\.json$/i.test(f) && /"type"\s*:\s*"(state-lifecycle|lifecycle|state)"/.test((() => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } })()));
      if (!hasLifecycle) built.warnings.push('this process moves a record through statuses: also write a state-lifecycle spec beside it (statuses and what moves the record between them)');
    }
    // An overview is read in one look: detail belongs in a linked business-process-detail.
    if (built.type.name === 'business-process-overview' && (spec.nodes || []).length > 12) built.warnings.push(`${spec.nodes.length} steps is a lot for an overview: keep 8 to 10 and move detail into a business-process-detail`);
    let base = opt.out ? opt.out.replace(/\.(drawio|html|png|jpe?g|svg|json)$/i, '') : (specPath === '-' ? 'diagram' : specPath.replace(/\.json$/i, '').replace(/\.spec$/i, ''));
    if (opt.out && fs.existsSync(opt.out) && fs.statSync(opt.out).isDirectory()) base = path.join(opt.out, path.basename(specPath === '-' ? 'diagram' : specPath).replace(/\.json$/i, ''));
    fs.mkdirSync(path.dirname(path.resolve(base)), { recursive: true });
    const res = validateFile(built.model);
    const files = [];
    if (formats.includes('drawio')) { fs.writeFileSync(base + '.drawio', built.xml); files.push(base + '.drawio'); }
    if (formats.includes('html')) { fs.writeFileSync(base + '.html', built.html); files.push(base + '.html'); }
    const imgs = formats.filter((f) => ['png', 'jpg', 'jpeg', 'svg'].includes(f));
    let imgError = null;
    if (imgs.length) { try { files.push(...writeImages(built.model, base, imgs, { theme: opt.theme, scale: +opt.scale || 2, transparent: !!opt.transparent, pages: 'all' })); } catch (e) { imgError = e.message; } }
    const summary = { ok: res.ok && !imgError, type: built.type.name, engine: built.type.engine, pages: built.model.pages.length, files: files.map((f) => path.resolve(f)), stats: res.stats, errors: res.errors, warnings: res.warnings, findings: res.findings, notes: built.warnings, brand: built.brand || null, imageError: imgError };
    const next = res.errors || res.warnings || flawed(built.warnings) ? NEXT(built.type.name) : null;
    // files of an earlier build that this one did not write now show an older diagram
    const older = ['drawio', 'png', 'jpg', 'svg'].map((x) => base + '.' + x).filter((f) => !files.includes(f) && fs.existsSync(f));
    if (older.length) summary.older = older.map((f) => path.resolve(f));
    if (opt.json) { const l = lessonsFor(built.type.name); if (l.problem) console.error('note: ' + l.problem); if (l.lessons.length) summary.lessons = l.lessons.slice(0, 5).map((x) => x.text); if (next) summary.next = next.slice(6); console.log(JSON.stringify(summary, null, 2)); }
    else {
      console.log(`${res.ok ? 'OK' : 'FAILED'}  ${built.type.name}  ·  ${built.model.pages.length} page${built.model.pages.length > 1 ? 's' : ''}  ·  ${res.stats.map((s) => `${s.nodes} boxes, ${s.edges} connectors, ${s.crossings} crossings`).join(' | ')}${built.brand ? '  ·  brand: ' + built.brand : ''}`);
      showLessons(built.type.name, console.log);
      for (const f of files) console.log('  wrote ' + rel(f));
      if (older.length) console.log(`  older ${older.map(rel).join(', ')}: not written by this build. Still needed? Add --format`);
      for (const w of built.warnings) console.log('  NOTE    ' + w);
      printFindings(res, opt);
      if (imgError) console.log('  ERROR   image export: ' + imgError);
      if (res.errors) console.log(`\n${res.errors} error(s): fix the spec and rebuild; do not hand this diagram over.`);
      else if (res.warnings) console.log(`\n${res.warnings} warning(s): review them; most are fixed by shorter labels, fewer links per box, or splitting the diagram.`);
      if (next) console.log(next);
    }
    process.exitCode = res.ok && !imgError ? (opt.strict && res.warnings ? 3 : 0) : 2; // no exit(): a long --json must reach its reader
  },

  validate(pos, opt) {
    if (!pos[0]) fail('usage: archistry validate <file.drawio|file.html|spec.json> [--json] [--strict]');
    let model, specNotes = []; // specNotes: unknown-field hints, only for spec.json input
    try {
      if (pos[0] === '-' || /\.json$/i.test(pos[0])) { const b = buildSpec(parseJson(readText(pos[0])), { cwd: specDir(pos[0]) }); model = b.model; specNotes = b.warnings.filter((w) => /^unknown field/.test(w)); }
      else model = readModel(pos[0]);
    } catch (e) { if (opt.json) { console.log(JSON.stringify({ ok: false, errors: 1, warnings: 0, findings: [{ level: 'ERROR', code: 'xml-parse', message: e.message }] }, null, 2)); process.exitCode = 2; return; } fail(e.message, 2); }
    const res = validateFile(model);
    const odd = unsupportedShapes(model);
    if (opt.json) console.log(JSON.stringify(Object.assign({}, res, { approximatedShapes: odd }), null, 2));
    else {
      console.log(`${res.ok ? (res.warnings ? 'OK with warnings' : 'OK') : 'FAILED'}  ${rel(pos[0])}  ·  ${res.errors} error(s), ${res.warnings} warning(s)  ·  ${res.stats.map((s) => `${s.page}: ${s.nodes} boxes, ${s.edges} connectors, ${s.crossings} crossings`).join(' | ')}`);
      printFindings(res, opt);
      for (const w of specNotes) console.log('  NOTE    ' + w);
      if (odd.length) console.log(`  NOTE    draw.io stencils the HTML/image renderer approximates as rectangles: ${odd.join(', ')}`);
    }
    process.exitCode = !res.ok ? 2 : opt.strict && res.warnings ? 3 : 0;
  },

  convert(pos, opt) {
    const inp = pos[0], out = opt.out || pos[1];
    if (!inp || !out) fail('usage: archistry convert <in.drawio|in.html> -o <out.html|out.drawio> [--highlight] [--animate]');
    let model;
    try { model = readModel(inp); } catch (e) { fail(e.message, 2); }
    const vo = viewerOptions(null, opt);
    if (vo.animate) addFlowAnimation(model.pages);
    const xml = serializeMxfile(model);
    if (/\.html?$/i.test(out)) { const title = opt.title || path.basename(inp).replace(/\.(drawio|html?|xml)$/i, '').replace(/[-_]+/g, ' '); fs.writeFileSync(out, buildHtml(xml, { title, theme: opt.theme, highlight: vo.highlight, animate: vo.animate })); }
    else fs.writeFileSync(out, xml);
    const odd = unsupportedShapes(model);
    console.log(`wrote ${rel(out)}  ·  ${model.pages.length} page(s)`);
    if (odd.length && /\.html?$/i.test(out)) console.log(`NOTE: ${odd.length} draw.io stencil type(s) are drawn as plain rectangles in HTML: ${odd.join(', ')}. The .drawio file itself is unchanged.`);
  },

  export(pos, opt) {
    const inp = pos[0];
    if (!inp) fail('usage: archistry export <in.drawio|in.html|spec.json> [-o out.png] [--format png,jpg,svg] [--scale 2] [--theme dark] [--page 1|all] [--transparent] [--engine auto|builtin|drawio]');
    let model;
    try { model = inp === '-' || /\.json$/i.test(inp) ? buildSpec(parseJson(readText(inp)), { cwd: specDir(inp) }).model : readModel(inp); } catch (e) { fail(e.message, 2); }
    let formats = opt.format ? String(opt.format).toLowerCase().split(',') : null;
    let base = inp === '-' ? 'diagram' : inp.replace(/\.(drawio|html?|json|xml)$/i, '');
    if (opt.out) { const m = opt.out.match(/\.(png|jpe?g|svg)$/i); if (m) { base = opt.out.slice(0, -m[0].length); if (!formats) formats = [m[1].toLowerCase()]; } else base = opt.out; }
    if (!formats) formats = ['png'];
    const bad = formats.find((f) => !['png', 'jpg', 'jpeg', 'svg'].includes(f));
    if (bad !== undefined) fail(`unknown format "${bad}": use png, jpg or svg`);
    const pages = opt.page === undefined || opt.page === 'all' ? 'all' : [Math.max(0, Math.min(model.pages.length - 1, (+opt.page || 1) - 1))];
    const odd = unsupportedShapes(model);
    const cli = findDrawioCli();
    const engine = opt.engine || 'auto';
    if ((engine === 'drawio' || (engine === 'auto' && odd.length && cli)) && /\.drawio$/i.test(inp)) {
      if (!cli) fail('draw.io desktop was not found. Install it or use --engine builtin.');
      const made = [];
      for (const f of formats) { const outFile = `${base}.${f}`; execFileSync(cli, ['-x', '-f', f === 'jpeg' ? 'jpg' : f, '-s', String(+opt.scale || 2), ...(pages === 'all' ? [] : ['-p', String(pages[0])]), ...(opt.transparent ? ['-t'] : []), '-o', outFile, inp], { stdio: 'ignore' }); made.push(outFile); }
      console.log(made.map((f) => 'wrote ' + rel(f)).join('\n') + '\n(engine: draw.io desktop)');
      return;
    }
    let files;
    try { files = writeImages(model, base, formats, { theme: opt.theme, scale: +opt.scale || 2, transparent: !!opt.transparent, pages }); } catch (e) { fail(e.message, 2); }
    for (const f of files) console.log('wrote ' + rel(f));
    if (odd.length) console.log(`NOTE: ${odd.length} draw.io stencil type(s) were approximated as rectangles (${odd.join(', ')}). For pixel-exact output of hand-edited files install draw.io desktop (used automatically) or run "Draw.io: Convert To…" in VS Code.`);
  },

  types(pos, opt) {
    if (opt.json) { console.log(JSON.stringify(TYPES.map((t) => ({ type: t.name, stage: t.stage, engine: t.engine, answers: t.answers, aliases: t.aliases, reference: referenceOf(t), example: `examples/${t.name}.json` })), null, 2)); return; }
    const stage = opt.stage ? String(opt.stage).toLowerCase() : null;
    for (const s of STAGES) {
      if (stage && s.toLowerCase() !== stage) continue;
      console.log(`\n${s.toUpperCase()}`);
      for (const t of TYPES.filter((x) => x.stage === s)) console.log(`  ${t.name.padEnd(28)} ${t.answers}`);
    }
    console.log(`\n${TYPES.length} diagram types. Starter spec: archistry init <type>   ·   fields of a type: the reference that "archistry init <type> -o spec.json" names`);
  },

  init(pos, opt) {
    const t = needType(pos.join(' '), 'archistry init <type> [-o spec.json]');
    const ex = path.join(SKILL_ROOT, 'examples', t.name + '.json');
    if (!fs.existsSync(ex)) fail(`no starter spec for ${t.name}`);
    let text = fs.readFileSync(ex, 'utf8');
    // Starters always use the default Salesforce header card, whatever header the example shows.
    // and leave "illustrative" for the author to decide (the build asks for it).
    try { const s = JSON.parse(text); if ((s.header !== undefined && s.header !== 'card') || s.illustrative !== undefined) { delete s.header; delete s.illustrative; text = JSON.stringify(s, null, 2) + '\n'; } } catch { /* leave as is */ }
    if (opt.out) { if (fs.existsSync(opt.out) && !opt.force) fail(`${opt.out} already exists (use --force to overwrite)`); fs.writeFileSync(opt.out, text); console.log(`wrote ${rel(opt.out)}  ·  engine: ${t.engine}  ·  reference: ${referenceOf(t)}`); }
    else process.stdout.write(text);
    showLessons(t.name, console.error); // stderr: stdout is the spec
  },

  icons(pos, opt) {
    const cat = iconCatalog();
    const sub = pos[0] || 'list';
    if (sub === 'search') {
      const q = String(pos[1] || '').toLowerCase();
      const hits = Object.keys(cat).filter((k) => k.toLowerCase().includes(q) || String(cat[k].label).toLowerCase().includes(q));
      if (!hits.length) console.log(`no icon matches "${q}" - use a plain card rather than a wrong icon`);
      for (const k of hits) console.log(`${k.padEnd(42)} ${cat[k].label}`);
    } else if (sub === 'show' || sub === 'style') {
      const r = resolveIcon(pos[1]);
      if (!r) fail(`icon not found: ${pos[1]}`);
      console.log(`shape=image;html=1;aspect=fixed;imageAspect=1;image=${styleImage(r.entry.uri)};`);
    } else {
      const want = sub === 'list' ? pos[1] : sub;
      const groups = {};
      for (const k of Object.keys(cat)) { const [c, n] = k.split('/'); (groups[c] = groups[c] || []).push(n); }
      if (opt.json) { console.log(JSON.stringify(groups, null, 2)); return; }
      for (const c of Object.keys(groups)) { if (want && c !== want) continue; console.log(`\n${c}/  (${groups[c].length})\n  ${groups[c].join('  ')}`); }
      console.log(`\n${Object.keys(cat).length} icons. Use "<category>/<name>" as the icon value in a spec.`);
    }
  },

  'erd-from-sfdx'(pos, opt) {
    if (!pos[0]) fail('usage: archistry erd-from-sfdx <sfdx-project-dir> -o spec.json [--objects A,B__c] [--include-fields 8] [--all-fields]');
    let spec;
    try { spec = erdFromSfdx(pos[0], { objects: opt.objects ? String(opt.objects).split(',').map((s) => s.trim()) : null, includeFields: +opt.includeFields || 8, allFields: !!opt.allFields, title: opt.title }); } catch (e) { fail(e.message, 2); }
    emitSpec(spec, opt);
  },
  'mapping-from-csv'(pos, opt) {
    if (!pos[0]) fail('usage: archistry mapping-from-csv <mappings.csv> -o spec.json [--title "..."]');
    let spec;
    try { spec = mappingFromCsv(readText(pos[0]), { title: opt.title }); } catch (e) { fail(e.message, 2); }
    emitSpec(spec, opt);
  },
  'flow-from-metadata'(pos, opt) {
    if (!pos[0]) fail('usage: archistry flow-from-metadata <My_Flow.flow-meta.xml> -o spec.json [--title "..."]');
    let spec;
    try { spec = flowFromMetadata(readText(pos[0]), { title: opt.title, note: (m) => console.error('  NOTE  ' + m) }); } catch (e) { fail(e.message, 2); }
    emitSpec(spec, opt);
  },

  learn(pos, opt) {
    const text = pos.join(' ');
    if (!text) fail('usage: archistry learn "<what to do next time>" [--type <type> | --all-types] [--issue "<what was wrong>"] [--by user|agent|tool]');
    if (opt.type === true) fail('--type needs a diagram type after it');
    if (opt.type && opt.allTypes) fail('use --type or --all-types, not both');
    const type = opt.type ? needType(opt.type, 'archistry learn "..." --type <type>').name : null;
    let r;
    try { r = addLesson({ text, type, issue: opt.issue === true ? '' : opt.issue, by: opt.by === undefined ? 'agent' : String(opt.by).toLowerCase() }); } catch (e) { fail(e.message, 2); }
    if (opt.json) { console.log(JSON.stringify({ ok: true, added: r.added, file: r.file, lesson: r.lesson }, null, 2)); return; }
    console.log(r.added ? `LEARNED  ${r.lesson.id}  for ${type || 'all types'}: ${r.lesson.text}` : `KNOWN  ${r.lesson.id}  for ${type || 'all types'}, now seen ${r.lesson.count} times: ${r.lesson.text}`);
    console.log(`  in ${rel(r.file)}; the next init or build of ${type ? 'this type' : 'any type'} shows it${type || opt.allTypes ? '' : ' (add --type <type> when it is about one type)'}`);
    if (!isSetUp(path.dirname(path.dirname(r.file)))) console.log('  TIP  no agent file in this project points to Archistry, so a short request may be answered without the lessons: offer the user "archistry setup"');
  },

  lessons(pos, opt) {
    if (opt.remove !== undefined) {
      if (opt.remove === true) fail('usage: archistry lessons --remove <id>');
      let r;
      try { r = removeLesson(opt.remove); } catch (e) { fail(e.message, 2); }
      if (opt.json) console.log(JSON.stringify({ ok: true, removed: r.lesson, file: r.file }, null, 2)); else console.log(`REMOVED  ${r.lesson.id}: ${r.lesson.text}`);
      return;
    }
    const type = opt.type ? needType(opt.type === true ? '' : opt.type, 'archistry lessons --type <type>').name : null;
    const all = readLessons();
    if (all.problem) fail(all.problem, 2);
    const list = type ? lessonsFor(type).lessons : all.lessons;
    if (opt.json) { console.log(JSON.stringify(list, null, 2)); return; }
    for (const l of list) console.log(`${l.id.padEnd(5)} ${(l.type || 'all types').padEnd(28)} ${l.text}${l.count > 1 ? `  (seen ${l.count} times)` : ''}${l.issue ? `\n      issue: ${l.issue}` : ''}`);
    console.log(list.length ? `\n${list.length} lesson${list.length > 1 ? 's' : ''} in ${rel(all.file)}. Take one out: archistry lessons --remove <id>` : `no lessons${type ? ' for ' + type : ''} yet${all.file ? '' : ' (this is the skill folder: run it from your project folder)'}. Add one: archistry learn "<what to do next time>" --type <type>`);
  },

  report(pos, opt) {
    if (!pos[0]) fail('usage: archistry report <spec.json> [--issue "<what is wrong>"] [-o report.md] [--include-spec]');
    let text, spec, error = null, built = null, res = null;
    try { text = readText(pos[0]); } catch (e) { fail(`could not read ${pos[0]}: ${e.message}`); }
    try { spec = parseJson(text); } catch (e) { error = e.message; }
    if (spec !== undefined) { try { built = buildSpec(spec, { cwd: specDir(pos[0]) }); res = validateFile(built.model); } catch (e) { error = e.message; } }
    const t = resolveType(spec && spec.type);
    const words = [...TYPES.map((x) => x.name), 'title', 'subtitle', 'col', 'row', 'cards', 'zones', 'children', 'illustrative', 'direction', 'boxes', 'icon', 'at', 'true', 'false', 'LR', 'TB', 'ERROR', 'WARNING', 'NOTE'];
    const out = reportText({ version: VERSION, type: t && t.name, asked: spec && spec.type, issue: opt.issue === true ? '' : opt.issue, spec, includeSpec: !!opt.includeSpec, stats: res && res.stats, findings: res ? res.findings : [], notes: built ? built.warnings : [], error, keep: words });
    const file = opt.out || 'archistry-report.md';
    if (!opt.out && fs.existsSync(file) && !/^# Archistry bug report/.test(readText(file))) fail(`${file} exists and is not a report: name another file with -o`);
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    fs.writeFileSync(file, out);
    if (opt.json) { console.log(JSON.stringify({ ok: true, file: path.resolve(file), includesSpec: !!opt.includeSpec }, null, 2)); return; }
    console.log(`wrote ${rel(file)}  (${opt.includeSpec ? 'with the spec in it' : 'without the spec'})\nNothing was sent. Read it first; to share it, open an issue at https://github.com/abhishakec/archistry/issues`);
  },

  check(pos, opt) {
    const only = pos.map((p) => needType(p, 'archistry check [type ...]').name);
    const r = checkExamples(buildOutputs, { only });
    process.exitCode = r.ok ? 0 : 1;
    if (opt.json) { console.log(JSON.stringify(r, null, 2)); return; }
    for (const p of r.problems) console.log(`  ${p.type.padEnd(28)} ${p.what}`);
    if (r.golden && r.ok) console.log('  ' + r.golden);
    console.log(r.ok ? `OK  ${r.checked} examples rebuild to the committed files` : `FAILED  ${new Set(r.problems.map((p) => p.type)).size} of ${r.checked} examples changed or failed${r.out ? '; new files are in ' + r.out : ''}. Undo the engine change, or rebuild the examples if the user signed off the new look.`);
  },

  doctor() {
    const major = +process.versions.node.split('.')[0];
    const b = findBrowser(), dcli = findDrawioCli();
    console.log(`archistry ${VERSION}`);
    console.log(`  node            ${process.versions.node}  ${major >= 18 ? 'ok' : 'TOO OLD: Node 18+ required'}`);
    console.log(`  icon catalog    ${Object.keys(iconCatalog()).length} icons`);
    console.log(`  diagram types   ${TYPES.length}`);
    console.log(`  browser (PNG/JPG export)   ${b || 'not found: install Chrome/Edge/Chromium or set ARCHISTRY_BROWSER; draw.io, HTML and SVG output still work'}`);
    console.log(`  draw.io desktop (optional) ${dcli || 'not found: only needed for pixel-exact export of hand-edited files with exotic stencils'}`);
    let okAll = major >= 18;
    try { const r = buildSpec({ type: 'solution-architecture', title: 'Self-test', illustrative: true, layout: 'canvas', zones: [{ id: 'A', label: 'A', kind: 'salesforce' }, { id: 'B', label: 'B', kind: 'external' }], cards: [{ id: 'a', zone: 'A', col: 0, row: 0, label: 'One' }, { id: 'b', zone: 'B', col: 1, row: 0, label: 'Two', role: 'external' }], links: [{ from: 'a', to: 'b', label: 'API' }] }); const v = validateFile(r.model); console.log(`  self-test       ${v.ok ? 'ok' : 'FAILED'} (${v.stats[0].nodes} boxes, ${v.stats[0].edges} connector)`); okAll = okAll && v.ok; } catch (e) { console.log('  self-test       FAILED: ' + e.message); okAll = false; }
    process.exit(okAll ? 0 : 1);
  },

  setup(pos, opt) {
    const project = path.resolve(pos[0] || '.');
    if (!fs.existsSync(project) || !fs.statSync(project).isDirectory()) fail(`project folder not found: ${project}`);
    // the skill as the user reached it (keeps a junction/symlink path inside the project), else its real folder
    const invoked = process.argv[1] && /archistry\.mjs$/.test(process.argv[1]) ? path.resolve(path.dirname(process.argv[1]), '..') : SKILL_ROOT;
    const all = Object.keys(HARNESSES);
    let list;
    if (!opt.harness || opt.harness === 'auto') {
      list = detectHarnesses(project);
      if (!list.length) list = ['agents'];
    } else list = opt.harness === 'all' ? all : String(opt.harness).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    let res;
    try { res = setupProject(project, invoked, { harnesses: list, remove: !!opt.remove, dryRun: !!opt.dryRun }); } catch (e) { fail(e.message); }
    if (opt.json) { console.log(JSON.stringify(res, null, 2)); return; }
    for (const r of res) console.log(`${opt.dryRun ? 'would be ' : ''}${r.action.padEnd(18)} ${HARNESSES[r.harness].label.padEnd(48)} ${rel(r.file)}`);
    if (!opt.remove && !res.portable) console.log(`\nNOTE  the skill is outside this project and your home folder, so the block points at ${res.skill}: that path only works on this machine. Install the skill inside the project (or under your home folder) before committing these files.`);
    if (!opt.dryRun && !opt.remove) console.log(`\nDiagram requests in this project now go to Archistry. Re-run to refresh, --remove to undo. Harnesses: ${all.join(', ')} (--harness a,b | all | auto).`);
  },

  help() {
    console.log(`archistry ${VERSION} - Salesforce diagrams as draw.io + interactive HTML + images

  archistry types [--stage discover|architect|design|agentforce|build|test|release] [--json]
  archistry init <type> [-o spec.json]                 starter spec for a diagram type
  archistry build <spec.json> [-o base] [--format html,drawio,png,jpg,svg] [--theme dark] [--scale 2] [--highlight] [--animate] [--json] [--strict]
                                           writes the HTML page only, unless --format asks for more
  archistry validate <file.drawio|file.html|spec.json> [--json] [--strict]
  archistry convert <in.drawio|in.html> -o <out.html|out.drawio> [--highlight] [--animate]
  archistry export <in.drawio|in.html|spec.json> -o out.png|out.jpg|out.svg [--scale 2] [--theme dark] [--page N] [--transparent]
  archistry icons search <text> | list [category] | show <key>
  archistry erd-from-sfdx <project-dir> -o spec.json [--objects A,B__c] [--include-fields 8]
  archistry mapping-from-csv <mappings.csv> -o spec.json
  archistry flow-from-metadata <X.flow-meta.xml> -o spec.json
  archistry doctor
  archistry learn "<what to do next time>" [--type <type> | --all-types] [--issue "<what was wrong>"] [--by user|agent|tool]
                                                       record a lesson after a problem is fixed (.archistry/lessons.json in your project)
  archistry lessons [--type <type>] [--json] | --remove <id>
                                                       list or take out lessons; init and build show the ones that match
  archistry report <spec.json> [--issue "<what is wrong>"] [-o report.md] [--include-spec]
                                                       write a local bug report (nothing is sent)
  archistry check [type ...] [--json]                  after an engine change: every example must rebuild to the same bytes
  archistry setup [project-dir] [--harness auto|all|claude,copilot,agents,gemini,cursor,windsurf] [--dry-run] [--remove]
                                                       add an "always use Archistry for diagrams" block to the project's agent instructions

A spec of "-" is read from stdin. --json gives machine-readable output.
Exit codes: 0 ok · 1 wrong command or file · 2 failed (invalid spec or validation errors) · 3 warnings with --strict`);
  },
};
function emitSpec(spec, opt) {
  const text = JSON.stringify(spec, null, 2) + '\n';
  if (opt.out) { fs.writeFileSync(opt.out, text); console.log(`wrote ${rel(opt.out)}  ·  next: node ${rel(path.join(HERE, 'archistry.mjs'))} build ${rel(opt.out)}`); }
  else process.stdout.write(text);
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); // realpath: skill may be installed as a symlink/junction
if (isMain) {
  const [cmd, ...rest] = process.argv.slice(2);
  asJson = rest.includes('--json');
  const { pos, opt } = parseArgs(rest, cmd);
  if (!cmd || cmd === '-h' || cmd === '--help' || opt.help) commands.help();
  else if (cmd === '-v' || cmd === '--version') console.log(VERSION);
  else if (Object.hasOwn(commands, cmd)) {
    try { commands[cmd](pos, opt); } catch (e) { // a file that cannot be written, and the like
      if (process.env.ARCHISTRY_DEBUG) throw e;
      fail(`${cmd}: ${e.message}`, 2);
    }
  } else if (cmd === 'automation-from-sfdx') fail('"automation-from-sfdx" was removed in 2.0 together with the automation map. For one Flow run: archistry flow-from-metadata <X.flow-meta.xml> -o spec.json');
  else fail(`unknown command "${cmd}". Commands: ${Object.keys(commands).join(', ')}.`);
}
void parseStyle;

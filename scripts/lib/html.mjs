// html.mjs — package a draw.io model as one standalone, offline HTML file (viewer + editor + exports).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

// a Windows checkout may hold CRLF: the page and the source hash are always made from LF
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8').replace(/\r\n/g, '\n');
let CACHE = null;
/** The editor sources as written: the renderer (mx.mjs wrapped as window.SFDMX), the viewer script and its styles. */
export function viewerSources() {
  const src = read(HERE, 'mx.mjs');
  const names = [];
  const body = src.replace(/^export\s+(function|const|let|class)\s+([A-Za-z0-9_$]+)/gm, (m, kw, name) => { names.push(name); return `${kw} ${name}`; });
  const core = `window.SFDMX = (function () {\n${body}\nreturn { ${names.join(', ')} };\n})();`;
  const dir = path.join(ROOT, 'assets', 'viewer');
  return { core, css: read(dir, 'viewer.css'), js: read(dir, 'viewer.js') };
}
export const srcHash = (s) => crypto.createHash('sha1').update(s).digest('hex');
// Each script ships compressed when assets/viewer/min/<name>.min.js was built from exactly this source
// (npm run minify; its first line names the source hash). Otherwise the readable source ships: never a stale build.
function packed(name, s) {
  try {
    const m = read(ROOT, 'assets', 'viewer', 'min', name + '.min.js');
    const nl = m.indexOf('\n');
    if (m.slice(0, nl) === '/*src:' + srcHash(s) + '*/') return m.slice(nl + 1);
  } catch { /* no compressed copy */ }
  return s;
}
const packCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};])\s*/g, '$1').trim();
function assets() {
  if (CACHE) return CACHE;
  const v = viewerSources();
  CACHE = { core: packed('core', v.core), js: packed('viewer', v.js), css: packCss(v.css) };
  return CACHE;
}
import { goldenFontCss, usesGoldenFonts } from './fonts.mjs';
import { avatarSvgs } from './dsl.mjs';
const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const noScriptEnd = (s) => s.replace(/<\/(script)/gi, '<\\/$1');

// A picture that stands in the model more than once (a logo on many cards) is stored once, in sfd-images, and the model
// holds @img<n>@ in its place. The viewer and extractModel put the pictures back.
const PICTURE = /data:image\/[a-z+.-]+(?:;base64)?,[A-Za-z0-9+/=]{200,}/g;
function sharePictures(...texts) {
  const n = new Map();
  for (const t of texts) for (const m of t.match(PICTURE) || []) n.set(m, (n.get(m) || 0) + 1);
  const list = [...n].filter(([, c]) => c > 1).map(([u]) => u), at = new Map(list.map((u, i) => [u, `@img${i}@`]));
  return { list, texts: texts.map((t) => t.replace(PICTURE, (m) => at.get(m) || m)) };
}

/** xml: uncompressed mxfile string. Returns the complete HTML document. */
export function buildHtml(xml, { title = 'Diagram', theme = 'light', description = '', highlight = false, animate = false, headers = null } = {}) {
  const a = assets();
  if (/<\/script/i.test(xml)) throw new Error('diagram XML contains a literal </script> sequence and cannot be embedded safely');
  const pics = sharePictures(xml.trim(), headers ? JSON.stringify(headers).replace(/</g, '\\u003c') : '');
  return `<!doctype html>
<html lang="en" data-theme="${theme === 'dark' ? 'dark' : 'light'}"${highlight ? ' data-highlight="on"' : ''}${animate ? ' data-animate="on"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="archistry">
${description ? `<meta name="description" content="${escHtml(description)}">\n` : ''}<title>${escHtml(title)}</title>
<style>
${a.css}
</style>
${usesGoldenFonts(xml) ? `<style>${goldenFontCss(xml)}</style>\n` : ''}
</head>
<body>
<div id="app"></div>
<noscript>This diagram needs JavaScript to render. The draw.io source is embedded in this file and can be extracted with: node scripts/archistry.mjs convert this-file.html -o diagram.drawio</noscript>
<script type="application/xml" id="sfd-model">
${pics.texts[0]}
</script>
${/sfdAva=1/.test(xml) ? `<script type="application/json" id="sfd-avatars">${JSON.stringify(avatarSvgs()).replace(/<\//g, '<\\/')}</script>\n` : ''}${headers ? `<script type="application/json" id="sfd-headers">${pics.texts[1]}</script>\n` : ''}${pics.list.length ? `<script type="application/json" id="sfd-images">${JSON.stringify(pics.list)}</script>\n` : ''}<script>
${noScriptEnd(a.core)}
</script>
<script>
${noScriptEnd(a.js)}
</script>
</body>
</html>
`;
}

/** Pull the embedded draw.io XML back out of an HTML file produced by buildHtml (or saved from the browser). */
export function extractModel(html) {
  const m = html.match(/<script[^>]*id=["']sfd-model["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) throw new Error('no embedded diagram found: this HTML file was not produced by archistry');
  const p = html.match(/<script[^>]*id=["']sfd-images["'][^>]*>([\s\S]*?)<\/script>/i), list = p ? JSON.parse(p[1]) : [];
  return m[1].trim().replace(/@img(\d+)@/g, (t, i) => list[+i] || t) + '\n';
}

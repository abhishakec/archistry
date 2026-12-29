// dsl.mjs — diagram construction helpers shared by every builder:
// Salesforce palette + brand override, text sizing, cards, icons, edges, header/legend, page finishing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isConnector, measureLabel, textWidth } from './mx.mjs';
import { route } from './router.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SKILL_ROOT = path.resolve(HERE, '..', '..');

/* -------------------------------------------------------------- palette -- */

export const INK = { text: '#032d60', sub: '#5c5c5c', line: '#514f4d', border: '#969492', canvas: '#ffffff', muted: '#f3f3f3' };
// Colour is classification, never decoration. Every kind is a light tint + a solid stroke of the same hue.
export const KINDS = {
  salesforce: { fill: '#eaf5fe', stroke: '#0176d3', label: 'Salesforce core' },
  data: { fill: '#f6f2fb', stroke: '#5a1ba9', label: 'Data Cloud / Data 360' },
  ai: { fill: '#eef1ff', stroke: '#3a49da', label: 'AI / Agentforce' },
  integration: { fill: '#def9f3', stroke: '#0b827c', label: 'Integration / MuleSoft' },
  engagement: { fill: '#ffece3', stroke: '#dd5a1b', label: 'Marketing / engagement' },
  service: { fill: '#fef0f6', stroke: '#e3066a', label: 'Service' },
  success: { fill: '#ebf7e6', stroke: '#2e844a', label: 'Live / done' },
  warning: { fill: '#fbf3e0', stroke: '#ca8501', label: 'At risk / attention' },
  danger: { fill: '#fef1ee', stroke: '#ba0517', label: 'Blocked / gap' },
  external: { fill: '#f3f3f3', stroke: '#747474', label: 'External system' },
  neutral: { fill: '#ffffff', stroke: '#969492', label: 'Neutral' },
  user: { fill: '#ffffff', stroke: '#032d60', label: 'People / channels' },
  purple: { fill: '#f6f2fb', stroke: '#9050e9', label: 'Emphasis' },
  security: { fill: '#fdf0f7', stroke: '#b60554', label: 'Security / identity' },
  analytics: { fill: '#e7f8fb', stroke: '#0b6d8a', label: 'Analytics' },
  muted: { fill: '#fafaf9', stroke: '#c9c7c5', label: 'Out of scope / future' },
};
const KIND_ALIASES = {
  sf: 'salesforce', core: 'salesforce', crm: 'salesforce', primary: 'salesforce', standard: 'salesforce',
  datacloud: 'data', data360: 'data', 'data-cloud': 'data',
  agentforce: 'ai', einstein: 'ai', agent: 'ai',
  mulesoft: 'integration', middleware: 'integration', api: 'integration',
  marketing: 'engagement', commerce: 'engagement',
  done: 'success', live: 'success', green: 'success', fit: 'success',
  risk: 'warning', amber: 'warning', partial: 'warning', planned: 'warning',
  error: 'danger', red: 'danger', gap: 'danger', blocked: 'danger',
  ext: 'external', thirdparty: 'external', 'third-party': 'external', legacy: 'external', gray: 'external', grey: 'external',
  actor: 'user', person: 'user', people: 'user', channel: 'user',
  identity: 'security', future: 'muted', 'out-of-scope': 'muted',
  custom: 'purple',
};
const ACCENT_ORDER = ['salesforce', 'data', 'integration', 'engagement', 'success', 'warning'];

// The golden look (the only built-in look): Salesforce navy and blue on white, kind colours as a thin accent and a soft wash,
// one terracotta accent for the main journey, hairline strokes, Inter for names and JetBrains Mono for detail.
export const GOLDEN = {
  name: 'golden', sans: 'Inter', mono: 'JetBrains Mono',
  paper: '#ffffff', ink2: '#032d60', muted: '#5c5c5c', soft: '#706e6b', accent: '#c2410c', link: '#0176d3',
  ink: { text: '#032d60', sub: '#5c5c5c', line: '#5c5c5c', border: '#c9c7c5', canvas: '#ffffff', muted: '#f3f3f3' },
};
export const mixHex = (hex, t) => { // t of the colour over white
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex)); if (!m) return hex;
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(255 - (255 - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
};
function goldenPalette() {
  const kinds = JSON.parse(JSON.stringify(KINDS));
  const ink = Object.assign({}, INK, GOLDEN.ink);
  // a kind keeps its hue as the strong line colour; the fill is a soft wash and the stroke a light version of it
  for (const key of Object.keys(kinds)) { const strong = kinds[key].stroke; kinds[key] = Object.assign({}, kinds[key], { strong, fill: mixHex(strong, 0.045), stroke: mixHex(strong, 0.3) }); }
  return { kinds, ink, font: GOLDEN.sans, name: null, skin: GOLDEN };
}
// Custom brand (brand.json): the one way to leave the golden look. Colours and fonts replace the golden ones.
function applyBrand(p, brand) {
  if (!brand) return p;
  const c = brand.colors || {};
  p.name = brand.name || 'custom brand';
  const recolour = (key, fill, stroke) => { const strong = stroke; Object.assign(p.kinds[key], { strong, fill: fill || mixHex(strong, 0.045), stroke: mixHex(strong, 0.3) }); };
  (c.accents || []).forEach((a, i) => { if (ACCENT_ORDER[i] && a && a.fill && a.stroke) recolour(ACCENT_ORDER[i], a.fill, a.stroke); });
  if (c.neutral && c.neutral.fill) recolour('external', c.neutral.fill, c.neutral.stroke || p.kinds.external.strong);
  if (c.kinds) for (const k of Object.keys(c.kinds)) { const v = c.kinds[k]; p.kinds[k] = Object.assign({}, p.kinds[k] || { label: k }, v.stroke ? { strong: v.stroke, fill: v.fill || mixHex(v.stroke, 0.045), stroke: mixHex(v.stroke, 0.3) } : {}, v.label ? { label: v.label } : {}); }
  if (c.text) p.ink.text = c.text;
  if (c.secondaryText) p.ink.sub = c.secondaryText;
  if (c.background) p.ink.canvas = c.background;
  if (brand.fonts && brand.fonts.family) p.font = brand.fonts.family;
  return p;
}
export function makePalette(brand) {
  const p = applyBrand(goldenPalette(), brand);
  const { kinds, ink } = p;
  const resolve = (k) => {
    if (k && typeof k === 'object') return Object.assign({ fill: '#ffffff', stroke: ink.border }, k);
    const key = String(k || 'neutral').toLowerCase();
    return kinds[key] || kinds[KIND_ALIASES[key]] || kinds.neutral;
  };
  const kindKey = (k) => { if (k && typeof k === 'object') return null; const key = String(k || 'neutral').toLowerCase(); return kinds[key] ? key : (KIND_ALIASES[key] || 'neutral'); };
  return { kinds, ink, font: p.font, name: p.name, resolve, kindKey, skin: p.skin };
}
export function loadBrand(spec, cwd) {
  let b = spec.brand;
  const tryFile = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
  if (typeof b === 'string') { const r = tryFile(path.resolve(cwd || '.', b)); if (!r) throw new Error(`brand file not found or invalid JSON: ${b}`); return r; }
  if (b && typeof b === 'object') return b;
  if (b === false) return null;
  for (const p of ['brand.json', 'brand/brand.json']) { const r = tryFile(path.resolve(cwd || '.', p)); if (r) return r; }
  return null;
}

/* ---------------------------------------------------------------- icons -- */

let CATALOG = null;
export function iconCatalog() {
  if (!CATALOG) {
    CATALOG = JSON.parse(fs.readFileSync(path.join(SKILL_ROOT, 'assets', 'icons', 'catalog.json'), 'utf8'));
    for (const [n, svg] of Object.entries(avatarSvgs())) CATALOG['avatar/' + n] = { label: n.replace(/_/g, ' ') + ' (person)', category: 'avatar', uri: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') };
  }
  return CATALOG;
}
// The people for personas: one SVG file each in assets/icons/avatars (own artwork, MIT); a file added there is found by its name.
let AVATARS = null;
export function avatarSvgs() {
  if (!AVATARS) {
    const dir = path.join(SKILL_ROOT, 'assets', 'icons', 'avatars');
    AVATARS = fs.existsSync(dir) ? Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).sort().map((f) => [f.slice(0, -4), fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, '').trim()])) : {};
  }
  return AVATARS;
}
// A persona without an icon still gets a face: by its job where the job shows (headset, hard hat), else a stand-in, never the same one twice.
export function avatarFor(d, name, role = '', used = []) {
  const all = Object.keys(avatarSvgs()).map((n) => 'avatar/' + n), free = all.filter((k) => !used.includes(k)), t = `${name} ${role}`;
  const job = [[/technician|installer|field (engineer|worker|service)|mechanic/i, 'avatar/technician_cap'], [/\bagent\b|contact cent|call cent|support rep|service rep/i, 'avatar/agent_headset']].find(([re, k]) => re.test(t) && free.includes(k));
  if (job) return job[1];
  const pool = (free.length ? free : all).filter((k) => !/_cap$|_headset$/.test(k));
  if (!pool.length) return 'tile/user:navy';
  d.warnings.push(`"${name}" has no icon, so a stand-in face was drawn: set "icon" to the avatar that suits the person (archistry icons list avatar)`);
  return pool[[...String(name)].reduce((a, ch) => (a * 31 + ch.codePointAt(0)) >>> 0, 7) % pool.length];
}
const ICON_ALIASES = {
  salesforce: 'product/platform', sales: 'product/sales_cloud', 'sales-cloud': 'product/sales_cloud', service: 'product/service_cloud', 'service-cloud': 'product/service_cloud',
  marketing: 'product/marketing_cloud', commerce: 'product/commerce_cloud', experience: 'product/experience_cloud', 'experience-cloud': 'product/experience_cloud',
  mulesoft: 'product/mulesoft', tableau: 'product/tableau', einstein: 'product/einstein_ai', industries: 'product/industries', platform: 'product/platform',
  'data-cloud': 'product/data_360', datacloud: 'product/data_360', 'data-360': 'product/data_360', data360: 'product/data_360', agentforce: 'product/agentforce', agent: 'standard/agent_astro', flow: 'standard/flow', apex: 'standard/apex',
  slack: 'product/slack', 'it-hr-service': 'product/it_hr_service', ccaas: 'product/ccaas', 'contact-center': 'product/ccaas', 'supply-chain': 'product/supply_chain', 'revenue-management': 'product/revenue_mgmt', 'revenue-cloud': 'product/revenue_mgmt', heroku: 'product/heroku', 'field-service': 'product/field_service', 'customer-360': 'product/customer_360', 'net-zero': 'product/net_zero', 'net-zero-cloud': 'product/net_zero', 'small-business': 'product/small_business', trailhead: 'product/trailhead',
  teams: 'brand/microsoft_teams', 'microsoft-teams': 'brand/microsoft_teams', workday: 'brand/workday', dynamics: 'brand/dynamics', microsoft: 'brand/microsoft', google: 'brand/google', aws: 'brand/aws', gemini: 'brand/gemini', llama: 'brand/llama', mistral: 'brand/mistral', claude: 'brand/claude', heroku: 'cloud/heroku', 'field-service': 'cloud/field_service', loyalty: 'cloud/loyalty', analytics: 'cloud/analytics',
  user: 'utility/user', users: 'utility/groups', database: 'utility/database', api: 'utility/integration', integration: 'utility/integration', mobile: 'utility/phone_portrait', web: 'utility/world', desktop: 'utility/desktop',
  email: 'utility/email', chat: 'utility/chat', lock: 'utility/lock', key: 'utility/key', settings: 'utility/settings', event: 'utility/event', bot: 'standard/bot', prompt: 'standard/prompt_builder',
  account: 'standard/account', contact: 'standard/contact', lead: 'standard/lead', opportunity: 'standard/opportunity', case: 'standard/case', knowledge: 'standard/knowledge',
};
// "tile/<name>" or "tile/<name>:<colour>": a generic line icon in white on a coloured tile, the look of the Salesforce
// object icons, for steps no object icon fits (deliver, invoice, collect).
export const TILE_COLORS = { blue: '#0176d3', teal: '#06a59a', green: '#3ba755', orange: '#dd7a01', red: '#ea001e', pink: '#e3066a', purple: '#9050e9', indigo: '#5867e8', navy: '#032d60', slate: '#5a7299' };
const TILES = new Map();
function tileIcon(key) {
  const m = /^tile\/([a-z0-9_]+)(?::([a-z]+))?$/.exec(String(key));
  if (!m) return null;
  if (TILES.has(m[0])) return TILES.get(m[0]);
  const e = iconCatalog()['generic/' + m[1]], fill = TILE_COLORS[m[2] || 'blue'];
  if (!e || !fill) return null;
  const svg = Buffer.from(e.uri.split(',')[1], 'base64').toString('utf8');
  const body = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '');
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="15" fill="${fill}"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  const r = { key: m[0], entry: { label: e.label, category: 'tile', uri: 'data:image/svg+xml;base64,' + Buffer.from(out).toString('base64') } };
  TILES.set(m[0], r);
  return r;
}
export function resolveIcon(key) {
  if (!key) return null;
  const cat = iconCatalog();
  if (/^tile\//.test(key)) return tileIcon(key);
  if (cat[key]) return { key, entry: cat[key] };
  const k = String(key).toLowerCase().replace(/\s+/g, '-');
  if (ICON_ALIASES[k] && cat[ICON_ALIASES[k]]) return { key: ICON_ALIASES[k], entry: cat[ICON_ALIASES[k]] };
  const u = k.replace(/-/g, '_');
  for (const c of ['standard', 'product', 'cloud', 'utility', 'platform', 'industry', 'doctype', 'brand', 'generic', 'avatar']) if (cat[c + '/' + u]) return { key: c + '/' + u, entry: cat[c + '/' + u] };
  return null;
}
// draw.io keeps data URIs in styles without ";base64" because ';' separates style entries.
// Start and end pills only: a tile's rounded square becomes a circle, to follow the pill's round ends.
// Icons without a tile behind them (logos, line icons) stay as they are.
const roundTile = (uri) => {
  const m = /^data:image\/svg\+xml;base64,(.*)$/.exec(uri);
  if (!m) return uri;
  const svg = Buffer.from(m[1], 'base64').toString('utf8'), out = svg.replace('<rect width="100" height="100" rx="15"', '<rect width="100" height="100" rx="50"');
  return out === svg ? uri : 'data:image/svg+xml;base64,' + Buffer.from(out).toString('base64');
};
// The icon in a start or end pill: 24px, 8px from the left end, and the same 10px + text inset to the text as on a card.
export const PILL = { icon: 24, x: 8, text: 42, right: 14 };
export const styleImage = (uri) => uri.replace(/^(data:image\/[a-z+.-]+);base64,/, '$1,');

/* ----------------------------------------------------------------- text -- */

// house rule: an em dash never appears in diagram text; a plain hyphen instead
export const h = (s) => String(s === undefined || s === null ? '' : s).replace(/[ \t]*—[ \t]*/g, ' - ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const snap10 = (v) => Math.round(v / 10) * 10;
export const up10 = (v) => Math.ceil(v / 10 - 1e-9) * 10;
export const up20 = (v) => Math.ceil(v / 20 - 1e-9) * 20;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function small(text, color, size = 11) { return `<font style="font-size:${size}px" color="${color}">${text}</font>`; }
// Wrap a plain-text edge label onto several lines so long conditions do not force huge gaps.
export function wrapPlain(text, maxW = 150, size = 11) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (cur && textWidth(t, size) > maxW) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}
export function measure(value, style, wrapW) { return measureLabel(value, Object.assign({ html: '1' }, style), wrapW); }
export { textWidth };

/* -------------------------------------------------------------- diagram -- */

export class Diagram {
  constructor(spec = {}, opts = {}) {
    this.spec = spec;
    this.palette = opts.palette || makePalette(null);
    this.skin = this.palette.skin;
    this.cells = [];
    this.ids = new Set(['0', '1']);
    this.usedKinds = new Map(); // kindKey -> label
    this.usedLines = new Map(); // lineKey -> {label, style}
    this.legendExtra = [];
    this.soft = [];
    this.warnings = [];
    this.name = opts.name || String(spec.title || 'Page-1').replace(/[ \t]*[–—][ \t]*/g, ' - ');
  }
  get ink() { return this.palette.ink; }
  font() { return this.palette.font && this.palette.font !== 'Helvetica' ? { fontFamily: this.palette.font } : {}; }
  uid(base) {
    let s = String(base || 'c').replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'c';
    if (/^[0-9]/.test(s)) s = 'n_' + s;
    let id = s, i = 2;
    while (this.ids.has(id)) id = s + '_' + i++;
    this.ids.add(id);
    return id;
  }
  kind(k, track = true) {
    const r = this.palette.resolve(k);
    if (track) { const key = this.palette.kindKey(k); if (key && key !== 'neutral') this.usedKinds.set(key, this.palette.kinds[key].label); }
    return r;
  }
  node({ id, x = 0, y = 0, w = 120, h: hh = 60, value = '', style = {}, parent = '1', link, tooltip, connectable, hidden }) {
    const c = { id: id || this.uid('n'), value, style: Object.assign({ html: '1', whiteSpace: 'wrap' }, this.font(), style), vertex: true, parent, geo: { x, y, w, h: hh } };
    if (id) this.ids.add(id);
    if (link) c.link = link;
    if (hidden) c.hidden = true; // shown by a click on a custom link
    if (tooltip) c.tooltip = tooltip;
    if (connectable !== undefined) c.connectable = connectable;
    this.cells.push(c);
    return c;
  }
  text(x, y, w, hh, value, style = {}, parent = '1') {
    return this.node({ id: this.uid('t'), x, y, w, h: hh, value, parent, style: Object.assign({ text: '', strokeColor: 'none', fillColor: 'none', align: 'left', verticalAlign: 'top', fontColor: this.ink.text, fontSize: 12 }, style) });
  }
  icon(key, x, y, size, parent = '1', id, round) {
    const r = resolveIcon(key);
    if (!r) { this.warnings.push(`icon not found: ${key}`); return null; }
    return this.node({ id: id || this.uid('ico'), x, y, w: size, h: size, value: '', parent, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: styleImage(round ? roundTile(r.entry.uri) : r.entry.uri), part: '1', pointerEvents: '0', sfdAva: r.entry.category === 'avatar' ? '1' : undefined } });
  }
  // meaning: what a connector's look stands for ("Failure path"); the key shows one line per look that has a meaning
  edge({ id, source, target, value = '', style = {}, points, exit, entry, sourcePoint, targetPoint, labelT, labelOffset, parent = '1', tooltip, meaning }) {
    const base = { html: '1', rounded: '1', strokeColor: this.ink.line, strokeWidth: 1.2, fontSize: 9, fontColor: this.ink.sub, endArrow: 'block', endFill: '1', endSize: 5, jumpStyle: ['arc', 'gap', 'sharp', 'none'].includes(this.spec && this.spec.crossings) ? this.spec.crossings : 'arc', jumpSize: 8 }; // house rule: a connector hops over another where they cross, so the crossing reads clearly
    const st = Object.assign(base, { fontFamily: this.skin.sans }, style);
    if (exit) { st.exitX = round4(exit.fx); st.exitY = round4(exit.fy); st.exitDx = exit.dx || 0; st.exitDy = exit.dy || 0; }
    if (entry) { st.entryX = round4(entry.fx); st.entryY = round4(entry.fy); st.entryDx = entry.dx || 0; st.entryDy = entry.dy || 0; }
    const geo = { x: 0, y: 0, w: 0, h: 0, relative: true };
    if (labelT !== undefined && labelT !== null) geo.x = Math.round((labelT * 2 - 1) * 1000) / 1000;
    if (points && points.length) geo.points = points.map((p) => ({ x: p.x, y: p.y }));
    if (labelOffset) geo.offset = { x: labelOffset.x || 0, y: labelOffset.y || 0 };
    if (sourcePoint) geo.sourcePoint = sourcePoint;
    if (targetPoint) geo.targetPoint = targetPoint;
    const c = { id: id || this.uid('e'), value, style: st, edge: true, parent, source: source || null, target: target || null, geo };
    if (meaning) c.meaning = meaning;
    if (id) this.ids.add(id);
    if (tooltip) c.tooltip = tooltip;
    this.cells.push(c);
    return c;
  }
  // Absolute bounds of a vertex created through this diagram (walks parents).
  abs(cell) {
    let x = cell.geo.x, y = cell.geo.y, p = cell.parent;
    let guard = 0;
    while (p && p !== '1' && guard++ < 30) { const pc = this.cells.find((c) => c.id === p); if (!pc || !pc.vertex) break; x += pc.geo.x; y += pc.geo.y; p = pc.parent; }
    return { id: cell.id, x, y, w: cell.geo.w, h: cell.geo.h };
  }
  // Route a batch of links with the orthogonal router and add them as edges.
  // links: [{from,to,label,style,fromSides,toSides,id,tooltip}]  obstacles: cells (absolute bounds are derived)
  routeEdges(links, obstacles, opts = {}) {
    const nodes = obstacles.map((c) => this.abs(c));
    const ids = new Set(nodes.map((n) => n.id));
    const req = [];
    for (const l of links) {
      if (!ids.has(l.from) || !ids.has(l.to)) { this.warnings.push(`link skipped - unknown endpoint: ${l.from} -> ${l.to}`); continue; }
      l._id = l.id || this.uid(`e_${l.from}_${l.to}`);
      const fs = (l.style && l.style.fontSize) || 11;
      const m = l.label ? measure(l.label, { fontSize: fs }, 0) : null;
      l._lm = m;
      req.push({ id: l._id, from: l.from, to: l.to, fromSides: l.fromSides, toSides: l.toSides, labelW: m ? m.w + 8 : 0, labelH: m ? m.h + 4 : 0 });
    }
    const res = route({ nodes, edges: req, soft: (opts.soft || []).concat(this.soft), bendCost: opts.bendCost, bounds: opts.bounds, align: true, exact: !!opts.exact, slide: opts.slide });
    const made = [];
    // beside the line, never on it: above a horizontal segment, to the right of a vertical one
    const lift = (r, l) => {
      if (!r.label || !l.label || !l._lm || !r.path) return undefined;
      for (let i = 1; i < r.path.length; i++) {
        const a = r.path[i - 1], b = r.path[i];
        const onSeg = a.y === b.y ? Math.abs(r.label.y - a.y) < 1 && r.label.x >= Math.min(a.x, b.x) - 1 && r.label.x <= Math.max(a.x, b.x) + 1 : Math.abs(r.label.x - a.x) < 1 && r.label.y >= Math.min(a.y, b.y) - 1 && r.label.y <= Math.max(a.y, b.y) + 1;
        if (onSeg) return a.y === b.y ? { x: 0, y: -Math.round(l._lm.h / 2 + 6) } : { x: Math.round(l._lm.w / 2 + 8), y: 0 };
      }
      return undefined;
    };
    for (const l of links) {
      if (!l._id) continue;
      const r = res.get(l._id);
      if (!r) {
        this.warnings.push(`no clean route for ${l.from} -> ${l.to}; drawn with draw.io auto-routing`);
        made.push(this.edge({ id: l._id, source: l.from, target: l.to, value: l.label || '', style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle' }, l.style), tooltip: l.tooltip, meaning: l.meaning }));
        continue;
      }
      made.push(this.edge({ id: l._id, source: l.from, target: l.to, value: l.label || '', style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle' }, l.style), points: r.points, exit: r.exit, entry: r.entry, labelT: r.label ? r.label.t : undefined, labelOffset: lift(r, l), tooltip: l.tooltip, meaning: l.meaning }));
    }
    return made;
  }
}
const round4 = (v) => Math.round(v * 10000) / 10000;

/* ---------------------------------------------------------------- cards -- */

// Card spec: { id, label, sub | lines[], items[], icon, kind, role, focal, badge, status, link, tooltip }
// The golden card: white, a hairline in the kind colour, the icon beside the title, details below, all centred.
const up4 = (v) => Math.ceil(v / 4 - 1e-9) * 4;
export const cardLines = (c) => [].concat(Array.isArray(c.lines) ? c.lines : c.sub ? String(c.sub).split('\n') : [], (c.items || []).map((it) => '· ' + it));
const CARD_ROLE_KIND = { card: 'salesforce', focal: 'salesforce', store: 'data', external: 'external', channel: 'user' };
/** colours and weight of a card: the role sets the weight (white, hub, store, outside system, channel), the kind sets the colour */
export function cardStyle(d, c, o = {}) {
  const role = c.focal ? 'focal' : String(c.role || o.role || 'card').toLowerCase();
  const kind = c.kind || o.kind || (role !== 'card' ? CARD_ROLE_KIND[role] : null) || 'neutral';
  const k = d.kind(kind);
  const strong = k.strong || k.stroke;
  // house look: a card is tinted by its kind with the strong colour as its border; an outside system is white with
  // a grey border (or the border of the kind it names); a channel is white with its kind's border (so the key still reads); the focal card stands out
  if (kind === 'neutral') return { fill: '#ffffff', stroke: LOOK.greyline, w: LOOK.stroke };
  if (role === 'focal') return { fill: mixHex(strong, 0.08), stroke: strong, w: 2 };
  if (role === 'external') return { fill: '#ffffff', stroke: c.kind && c.kind !== 'external' ? strong : LOOK.greyline, w: LOOK.stroke };
  if (role === 'channel') return { fill: '#ffffff', stroke: strong, w: LOOK.stroke };
  return { fill: k.fill || mixHex(strong, 0.06), stroke: strong, w: LOOK.stroke };
}
const CARD_GEO = { icon: 22, gap: 8, sub: 14, titleH: 16, pad: 14 };
export function cardLabel(d, c) { // plain HTML of the card text (used for tooltips and measuring)
  const mono = (t) => `<font style="font-family:${d.skin.mono};font-size:9px" color="${d.ink.sub}">${t}</font>`;
  const lines = cardLines(c).map((l) => mono(h(l)));
  return `<b>${h(c.label || c.id || '')}</b>` + (lines.length ? '<br>' + bodyGap(lines.join('<br>')) : '');
}
// Clear space between a title and the text under it (user, 2026-12-02): the body is a block with a top margin,
// which the renderer, draw.io and the editor's text model all keep.
export const BODY_GAP = 6;
export const bodyGap = (html) => `<div style="margin-top:${BODY_GAP}px">${html}</div>`;
// The title row: icon beside the title, always. A title too wide for the card wraps into lines beside the icon,
// and the icon sits level with the middle of those lines (user, 2026-12-02: no icon parked in the corner).
const TITLE_LH = 15;
function titleRow(d, title, hasIcon, w) {
  const G = CARD_GEO, iw = hasIcon ? G.icon + G.gap : 0, room = w - 8 - iw;
  const tw0 = (t) => textWidth(t, 12, true, d.skin.sans);
  let rows = [title];
  if (tw0(title) + 2 > room) {
    rows = []; let cur = '';
    for (const word of title.split(/\s+/)) { const t = cur ? cur + ' ' + word : word; if (cur && tw0(t) + 2 > room) { rows.push(cur); cur = word; } else cur = t; }
    if (cur) rows.push(cur);
  }
  const tw = Math.min(room, Math.ceil(Math.max(...rows.map(tw0)) * 1.04) + 2);
  const rowH = Math.max(hasIcon ? G.icon : G.titleH, rows.length > 1 ? rows.length * TITLE_LH : 0);
  return { rows, tw, iw, rowW: iw + tw, rowH };
}
// A card's own text: bold title, then the detail lines in grey sans under a clear gap.
export function cardValue(d, c) {
  const lines = cardLines(c);
  return `<b>${h(c.label || c.id || '')}</b>` + (lines.length ? '<br>' + bodyGap(`<font style="font-size:${LOOK.detail}px" color="${LOOK.sub}">${lines.map(h).join('<br>')}</font>`) : '');
}
const cardBadgeW = (d, c) => (c.badge ? up4(textWidth(String(c.badge).toUpperCase(), 9, true, d.skin.sans) + 14) : 0);
const cardPads = (d, c, icon) => ({ l: icon ? 52 : 14, r: c.badge ? cardBadgeW(d, c) + 12 : 8 });
export function measureCard(d, c, o = {}) {
  const icon = !!(c.icon && resolveIcon(c.icon));
  const lines = cardLines(c), P = cardPads(d, c, icon);
  const titleW = textWidth(String(c.label || c.id || ''), LOOK.title, true, d.skin.sans);
  const lineW = Math.max(0, ...lines.map((l) => textWidth(l, LOOK.detail, false, d.skin.sans)));
  const minW = o.minW || 160, maxW = o.maxW || 260;
  const w = clamp(up4(Math.max(titleW, lineW) + P.l + P.r + 8), minW, maxW);
  const m = measure(cardValue(d, c), { fontFamily: d.skin.sans, fontSize: LOOK.title, align: 'left', whiteSpace: 'wrap' }, w - P.l - P.r - 4);
  return { w, h: Math.max(o.minH || 48, 56, up4(m.h + 20)) };
}
/* ------------------------------------------------------- the house look -- */
// User, 2026-12-02/03 (from the archistry.dev Agent Interaction Map): every box carries its own left-set sans
// text; cards are tiles with a 32px icon on the left (centred on the card height), a bold title and a grey detail
// line, tinted fills and rounder corners; zones and lanes carry a bold sentence-case label at the top left.
export const LOOK = { sub: '#5c5c5c', greyline: '#969492', title: 13, detail: 11, icon: 32, cardArc: 16, zoneArc: 20, stroke: 1.5 };
const lookLbl = (t) => h(String(t));
/** The border of a container: 1px and lighter than the boxes inside, so those come first. */
export const zoneLine = (hex) => mixHex(hex, 0.5);
export function zoneBox(d, id, x, y, w, hh, label, fill, stroke, o = {}) {
  return d.node({ id: d.uid(id), x, y, w, h: hh, value: label ? `<b>${lookLbl(label)}</b>` : '', connectable: '0', style: Object.assign({ rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: fill, strokeColor: stroke, strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: LOOK.title, align: 'left', verticalAlign: 'top', spacingLeft: 14, spacingTop: 9, container: '1', collapsible: '0', recursiveResize: '0' }, o) });
}
// Swimlanes sit back to back and only the outer corners of the stack are round (the editor's relane() does the same).
// draw.io has one radius per box, so the file keeps square corners there and sfdRadii for the HTML and images.
export function stackLanes(cells, across) {
  cells.forEach((c, i) => {
    const first = i === 0, last = i === cells.length - 1;
    // a lane is background: a faint tint and a light 1px border of its colour, so the shapes on it stand out
    const hue = c.style.strokeColor;
    Object.assign(c.style, { rounded: '0', sfdLane: '1', strokeWidth: 1, strokeColor: mixHex(hue, 0.3), fillColor: hue === LOOK.greyline ? '#fcfcfc' : mixHex(hue, 0.025) });
    delete c.style.arcSize; delete c.style.absoluteArcSize;
    if (first || last) c.style.sfdRadii = (across ? [first, last, last, first] : [first, first, last, last]).map((on) => (on ? 10 : 0)).join(',');
  });
}
export const tileValue = (c) => `<b>${lookLbl(c.label)}</b>` + (c.sub ? '<br>' + bodyGap(`<font style="font-size:${LOOK.detail}px" color="${LOOK.sub}">${lookLbl(c.sub)}</font>`) : '');
// height of a tile: its text as the renderer wraps it, 10px above and below, at least 60
export function tileH(d, c, w) {
  const m = measure(tileValue(c), { fontFamily: d.skin.sans, fontSize: LOOK.title, align: 'left', whiteSpace: 'wrap' }, w - (c.icon ? 52 : 14) - 8 - 4);
  return Math.max(60, Math.ceil((m.h + 20) / 2) * 2);
}
export function tile(d, c, box, parent, fill, stroke) {
  const cell = d.node({ id: c.id ? d.uid(c.id) : d.uid('card'), x: box.x, y: box.y, w: box.w, h: box.h, value: tileValue(c), parent, link: c.link, tooltip: c.tooltip, style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: fill, strokeColor: stroke, strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: LOOK.title, align: 'left', verticalAlign: 'middle', spacingLeft: c.icon ? 52 : 14, spacingRight: 8, container: '1', collapsible: '0', recursiveResize: '0' } });
  if (c.icon) d.icon(c.icon, 10, Math.round((box.h - LOOK.icon) / 2), LOOK.icon, cell.id);
  return cell;
}
export const tint = (d, kind) => { const k = d.kind(kind, false); return [k.fill, k.strong || k.stroke]; };

// ---- systems: the products and systems that deliver a card, as a row of icons under a divider; the key names them
const SYSTEM_COLORS = {
  'sales cloud': '#0176d3', 'service cloud': '#e3066a', 'marketing cloud': '#dd7a01', 'revenue cloud': '#032d60', 'experience cloud': '#9050e9', 'field service': '#06a59a',
  'commerce cloud': '#3ba755', 'data 360': '#00b3e6', 'data cloud': '#00b3e6', agentforce: '#5867e8', mulesoft: '#0b827c', tableau: '#8a033e', slack: '#4a154b',
  sap: '#706e6b', 'sap s/4hana': '#706e6b', 'billing system': '#ea001e', 'other system': '#b0adab', 'other systems': '#b0adab',
};
export const productColor = (label) => SYSTEM_COLORS[String(label || '').trim().toLowerCase()];
const SYSTEM_SPARE = ['purple', 'orange', 'teal', 'navy', 'pink', 'green', 'indigo', 'blue']; // a tile colour of its own for every system that has no logo
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
// Every system has an icon: its own logo, else a generic one that says what the system does, else a tile in its colour.
const SYSTEM_ICONS = {
  'sales cloud': 'product/sales_cloud', 'service cloud': 'product/service_cloud', 'marketing cloud': 'product/marketing_cloud', 'revenue cloud': 'product/revenue_mgmt', 'experience cloud': 'product/experience_cloud',
  'field service': 'product/field_service', 'commerce cloud': 'product/commerce_cloud', 'data 360': 'product/data_360', 'data cloud': 'product/data_360', agentforce: 'product/agentforce', mulesoft: 'product/mulesoft', tableau: 'product/tableau', slack: 'product/slack',
  'salesforce platform': 'product/platform', platform: 'product/platform', heroku: 'product/heroku', 'net zero cloud': 'product/net_zero', 'customer 360': 'product/customer_360', trailhead: 'product/trailhead', workday: 'brand/workday', 'microsoft teams': 'brand/microsoft_teams', 'microsoft dynamics': 'brand/dynamics',
};
/** The icon of a container that is a product or system ("Slack", "Data 360"), else undefined: never a guess. `loose` also takes
 *  a name that starts with the product ("Data 360 home org"), for containers that always stand for a product. */
export function productIcon(label, loose) {
  const n = String(label || '').trim().toLowerCase();
  const key = SYSTEM_ICONS[n] || (loose && (Object.entries(SYSTEM_ICONS).find(([k]) => k !== 'platform' && n.startsWith(k + ' ')) || [])[1]);
  return key && resolveIcon(key) ? key : undefined;
}
/** The user's rule (2026-12-28): a container that is a product, module or org shows its icon; one that only groups things has none. */
export function groupIconNote(d, label, icon) {
  const r = icon && resolveIcon(icon);
  if (r && !/^(product|cloud|brand)\//.test(r.key)) d.warnings.push(`"${label}" only groups the boxes inside it, so leave its icon out: a container has an icon when it is a product or system`);
}
const SYSTEM_WORDS = [[/^sap\b/, 'brand/sap_logo'], [/bill|invoic/, 'receipt'], [/pay|card|bank|treasur/, 'credit_card'], [/tax|pric|account|ledger|financ/, 'calculator'], [/telephon|contact cent|call/, 'headset'], [/warehouse|logistic|ship|inventor/, 'truck'], [/data|lake|\bdb\b/, 'database'], [/mail/, 'mail'], [/document|contract|sign/, 'file_text'], [/identit|sso|security/, 'shield_check'], [/web|site|portal/, 'globe']];
/** The tile colour closest to a colour; a grey one gives slate (never for the icon of a system: plain). */
export function nearTile(color, plain) {
  if (!plain && isGrey(color)) return 'slate';
  if (!plain && lum(color) > 0.04) return Object.entries(TILE_COLORS).filter(([k]) => k !== 'slate' && k !== 'navy').map(([k, v]) => { const x = Math.abs(hueOf(v) - hueOf(color)); return [k, Math.min(x, 360 - x)]; }).sort((a, b) => a[1] - b[1])[0][0];
  const c = rgb(color);
  return Object.entries(TILE_COLORS).filter(([k]) => k !== 'slate').map(([k, v]) => [k, rgb(v).reduce((s, x, i) => s + (x - c[i]) ** 2, 0)]).sort((a, b) => a[1] - b[1])[0][0];
}
function systemIcon(label, color) {
  const n = String(label).trim().toLowerCase();
  if (SYSTEM_ICONS[n]) return SYSTEM_ICONS[n];
  const near = nearTile(color, true);
  for (const [re, ic] of SYSTEM_WORDS) if (re.test(n)) { const key = ic.includes('/') ? ic : `tile/${ic}:${near}`; if (resolveIcon(key)) return key; }
  return `tile/server:${near}`;
}
// width to height of an icon's own picture
function iconRatio(uri) {
  const b = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
  if (/^data:image\/png/.test(uri)) return b.readUInt32BE(16) / b.readUInt32BE(20);
  const m = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(b.toString('utf8')); return m ? m[1] / m[2] : 1;
}
// The band under a card's text: a divider, then the icons from the left, level with the card's own icon.
export const SYS = { band: 38, size: 20, gap: 10, inset: 12, key: 22, row: 22 };
const sysStyle = (s) => ({ shape: 'image', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: styleImage(resolveIcon(s.icon).entry.uri), sfdDot: s.id, part: '1' });
/** The systems of a spec: `systems` is { "SAP": "#706e6b" } or [{ id, label, color }]; names used only on cards are added. */
export function systemList(d, spec, cards) {
  const raw = spec.systems || [], out = new Map();
  const add = (id, label, color, icon) => {
    const key = slug(id), known = SYSTEM_COLORS[String(label).toLowerCase()];
    if (!out.has(key)) out.set(key, { id: key, label: String(label), color: String(color || known || TILE_COLORS[SYSTEM_SPARE[[...out.values()].filter((s) => s.spare).length % SYSTEM_SPARE.length]]).toLowerCase(), spare: !color && !known });
    const s = out.get(key);
    if (s.icon) return;
    if (icon && !resolveIcon(icon)) d.warnings.push(`icon not found: ${icon}`);
    s.icon = icon && resolveIcon(icon) ? icon : systemIcon(label, s.color);
    s.w = Math.round(SYS.size * clamp(iconRatio(resolveIcon(s.icon).entry.uri), 1, 1.6));
  };
  if (Array.isArray(raw)) for (const s of raw) typeof s === 'string' ? add(s, s) : add(s.id || s.label, s.label || s.id, s.color, s.icon);
  else for (const [k, v] of Object.entries(raw)) typeof v === 'string' || !v ? add(k, k, v) : add(k, v.label || k, v.color, v.icon);
  const given = out.size > 0, used = new Set();
  const of = (c) => [].concat(c.systems || c.system || []).map((s) => {
    let hit = out.get(slug(s)) || [...out.values()].find((o) => slug(o.label) === slug(s));
    if (!hit) { if (given) d.warnings.push(`"${s}" is not in "systems": add it there so its name and icon are the ones you want`); add(s, s); hit = out.get(slug(s)); }
    used.add(hit.id); return hit;
  }).filter((s, i, a) => a.indexOf(s) === i);
  const byCard = new Map(cards.map((c) => [c, of(c)]));
  return { all: [...out.values()].filter((s) => used.has(s.id)), of: (c) => byCard.get(c) || [] };
}
export function drawSystems(d, cell, box, list, all) {
  const row = all.filter((s) => list.includes(s)); if (!row.length) return;
  const top = box.h - SYS.band;
  const full = cell.style.sfdTbl === 'cap', side = full ? 1 : SYS.inset; // from edge to edge, like the line under the head
  d.node({ id: d.uid(cell.id + '_rule'), x: side, y: top, w: box.w - 2 * side, h: 1, value: '', parent: cell.id, connectable: '0', style: { shape: 'line', strokeColor: mixHex(isHex(cell.style.strokeColor) ? cell.style.strokeColor : LOOK.greyline, 0.4), strokeWidth: 1, whiteSpace: undefined, sfdSysRule: '1', part: '1' } });
  const icons = row.map((s) => d.node({ id: d.uid(cell.id + '_sys'), x: 0, y: top + Math.round((SYS.band - SYS.size) / 2), w: s.w, h: SYS.size, value: '', parent: cell.id, connectable: '0', tooltip: s.label, style: sysStyle(s) }));
  spaceIcons(icons, box.w);
}
// from the left with an even gap; many icons move closer together, so they stay on the card
function spaceIcons(icons, w) {
  const gap = Math.min(SYS.gap, (w - 2 * SYS.inset - icons.reduce((a, c) => a + c.geo.w, 0)) / Math.max(1, icons.length - 1)); let x = SYS.inset;
  for (const c of icons) { c.geo.x = +x.toFixed(2); x += c.geo.w + gap; }
}
function cardBadge(d, c, cell, box) {
  if (!c.badge) return;
  const bk = d.kind(c.badgeKind || (c.kind ? c.kind : 'salesforce'), false), col = bk.strong || bk.stroke, bw = cardBadgeW(d, c);
  // a small white chip in the kind colour, inside the card's top-right corner
  d.node({ id: d.uid(cell.id + '_badge'), x: box.w - bw - 6, y: 6, w: bw, h: 16, value: `<b>${h(String(c.badge).toUpperCase())}</b>`, parent: cell.id, connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: col, strokeWidth: 1.2, fontFamily: d.skin.sans, fontSize: 9, fontColor: col, whiteSpace: undefined, part: '1' } });
}
// A capability card, drawn like a box of a class diagram: a tinted head with icon, title and subtitle, then a white body
// with one bullet for each capability. The HTML editor lays it out with the same numbers (tblPlace in viewer.js).
export const CAP = { head: 56, row: 18, wrap: 14, gap: 6, mark: 10, text: 26 };
export const capRows = (c) => [].concat(c.capabilities || (Array.isArray(c.lines) ? c.lines : []), c.items || []).map((t) => String(t && t.label !== undefined ? t.label : t));
export function measureCap(d, c, o = {}) {
  const W = (t, size, bold) => textWidth(String(t || ''), size, bold, d.skin.sans), l = c.icon && resolveIcon(c.icon) ? 52 : 14;
  const titleW = W(c.label || c.id, LOOK.title, true) * 1.04 + l + 12 + (c.badge ? cardBadgeW(d, c) + 6 : 0), full = Math.max(titleW, W(c.sub, LOOK.detail) + l + 14, ...capRows(c).map((t) => W(t, LOOK.detail) + CAP.text + 14));
  return up10(clamp(full, o.minW || 160, Math.max(o.maxW || 320, titleW, W(c.sub, LOOK.detail) + l + 14))); // title and subtitle stay on one line each; a long capability wraps
}
export function capWrap(d, text, room) {
  const wide = (t) => textWidth(t, LOOK.detail, false, d.skin.sans) > room, out = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if (cur && wide(cur + ' ' + w)) { out.push(cur + ' '); cur = ''; } // the space stays: the editor reads the lines as one text
    cur += (cur ? ' ' : '') + w;
    while (cur.length > 1 && wide(cur)) { let n = cur.length - 1; while (n > 1 && wide(cur.slice(0, n))) n--; out.push(cur.slice(0, n)); cur = cur.slice(n); }
  }
  return [...out, cur];
}
export function capBody(d, c, w) {
  const hh = CAP.head, rows = capRows(c).map((t) => { const lines = capWrap(d, t, w - CAP.text - 10); return { lines, h: CAP.row + CAP.wrap * (lines.length - 1) }; });
  return { hh, rows, h: hh + (rows.length ? rows.reduce((a, r) => a + r.h, 0) + 2 * CAP.gap : 0) };
}
export function drawCap(d, c, box, parent = '1', o = {}) {
  const st = cardStyle(d, c, o), iconR = c.icon ? resolveIcon(c.icon) : null, m = capBody(d, c, box.w), strong = isHex(st.stroke) ? st.stroke : LOOK.greyline;
  if (c.icon && !iconR && !d.warnings.includes(`icon not found: ${c.icon}`)) d.warnings.push(`icon not found: ${c.icon}`);
  const cell = d.node({ id: c.id ? d.uid(c.id) : d.uid('card'), x: box.x, y: box.y, w: box.w, h: box.h, value: '', parent, link: c.link, tooltip: c.tooltip || c.note, style: Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: strong, strokeWidth: st.w, container: '1', collapsible: '0', recursiveResize: '0', sfdTbl: 'cap' }, c.dashed ? { dashed: '1' } : {}, o.style || {}, c.style || {}) });
  const put = (id, x, y, w, hh, value, style) => d.node({ id: d.uid(cell.id + id), x, y, w, h: hh, value, parent: cell.id, connectable: '0', style: Object.assign({ fillColor: 'none', strokeColor: 'none', part: '1', whiteSpace: undefined, spacingLeft: 0, spacingRight: 0 }, style) });
  const words = { fontFamily: d.skin.sans, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle' }, half = Math.round(m.hh / 2), tx = iconR ? 52 : 14;
  put('_head', 1, 1, box.w - 2, m.hh - 1, '', { rounded: '1', arcSize: LOOK.cardArc - 1, absoluteArcSize: '1', fillColor: wash(strong), sfdTint: '1', sfdTp: 'head' });
  put('_head_sq', 1, half, box.w - 2, m.hh - half, '', { fillColor: wash(strong), sfdTint: '1', sfdTp: 'square' });
  put('_rule', 1, m.hh, box.w - 2, 1, '', { fillColor: mixHex(strong, 0.4), sfdTp: 'rule' });
  if (iconR) d.icon(iconR.key, 10, Math.round((m.hh - LOOK.icon) / 2), LOOK.icon, cell.id);
  put('_title', tx, 0, box.w - tx - 8, m.hh, tileValue({ label: c.label || c.id || '', sub: c.sub || '' }), Object.assign({}, words, { fontSize: LOOK.title, sfdTp: 'title' }));
  let y = m.hh + CAP.gap;
  m.rows.forEach((r, i) => {
    const own = (fld) => ({ sfdRow: 'f' + (i + 1), sfdFld: fld, fontSize: LOOK.detail });
    put('_mk', CAP.mark, y, 11, CAP.row, '•', Object.assign({}, words, own('mark'), { align: 'center', fontColor: LOOK.sub }));
    put('_f', CAP.text, y, box.w - CAP.text - 10, r.h, r.lines.map((t) => h(t)).join('<br>'), Object.assign({}, words, own('name')));
    y += r.h;
  });
  cardBadge(d, c, cell, box);
  return cell;
}
export function drawCard(d, c, box, parent = '1', o = {}) {
  const st = cardStyle(d, c, o);
  const iconR = c.icon ? resolveIcon(c.icon) : null;
  if (c.icon && !iconR && d.warnings && !d.warnings.includes(`icon not found: ${c.icon}`)) d.warnings.push(`icon not found: ${c.icon}`);
  const P = cardPads(d, c, !!iconR);
  const style = Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: st.fill, strokeColor: st.stroke, strokeWidth: st.w, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: LOOK.title, align: 'left', verticalAlign: 'middle', spacingLeft: P.l, spacingRight: P.r, container: '1', collapsible: '0', recursiveResize: '0' }, c.dashed ? { dashed: '1' } : {}, o.style || {}, c.style || {});
  const cell = d.node({ id: c.id ? d.uid(c.id) : d.uid('card'), x: box.x, y: box.y, w: box.w, h: box.h, value: cardValue(d, c), parent, style, link: c.link, tooltip: c.tooltip || c.note });
  if (iconR && o.pill) d.icon(iconR.key, PILL.x, Math.round((box.h - PILL.icon) / 2), PILL.icon, cell.id, undefined, true);
  else if (iconR) { const S = iconR.entry.category === 'avatar' ? 38 : LOOK.icon; d.icon(iconR.key, S === 38 ? 7 : 10, Math.round((box.h - S) / 2), S, cell.id); }
  cardBadge(d, c, cell, box);
  return cell;
}

/* -------------------------------------------------------- line semantics -- */

export const LINE_STYLES = {
  sync: { label: 'Real-time / API call', style: {} },
  async: { label: 'Async / event', style: { dashed: '1', dashPattern: '1 3' } },
  event: { label: 'Async / event', style: { dashed: '1', dashPattern: '1 3' } },
  batch: { label: 'Batch / scheduled', style: { dashed: '1', dashPattern: '6 4' } },
  bidirectional: { label: 'Bi-directional sync', style: { startArrow: 'block', startFill: '1', startSize: 6 } },
  reference: { label: 'Reference / dependency', style: { endArrow: 'open', dashed: '1', dashPattern: '4 4' } },
  plain: { label: 'Association', style: { endArrow: 'none' } },
  manual: { label: 'Manual / file', style: { dashed: '1', dashPattern: '8 3 2 3' } },
};
export function lineStyle(d, kind) {
  const key = LINE_STYLES[kind] ? kind : 'sync';
  d.usedLines.set(key === 'event' ? 'async' : key, LINE_STYLES[key]);
  return Object.assign({}, LINE_STYLES[key].style);
}

/* ------------------------------------------------------ finishing touches -- */

function contentBBox(d) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of d.cells) {
    if (c.vertex && c.parent === '1') { x0 = Math.min(x0, c.geo.x); y0 = Math.min(y0, c.geo.y); x1 = Math.max(x1, c.geo.x + c.geo.w); y1 = Math.max(y1, c.geo.y + c.geo.h); }
    if (c.style.sfdCap) y0 = Math.min(y0, d.abs(c).y); // the name of a screen stands above its frame and moves with it
    if (c.style.sfdLife) y1 = Math.max(y1, d.abs(c).y + c.geo.h); // a lifeline hangs below its card
    if (c.edge) for (const p of [...(c.geo.points || []), c.geo.sourcePoint, c.geo.targetPoint]) if (p) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  }
  if (!Number.isFinite(x0)) return { x0: 0, y0: 0, x1: 400, y1: 200 };
  return { x0, y0, x1, y1 };
}
function shiftAll(d, dx, dy) {
  for (const c of d.cells) {
    if (c.vertex && c.parent === '1') { c.geo.x += dx; c.geo.y += dy; }
    if (c.edge) for (const p of [...(c.geo.points || []), c.geo.sourcePoint, c.geo.targetPoint]) if (p) { p.x += dx; p.y += dy; }
  }
}
// A connector's look as a short key: colour, dash, start and end marks, weight. '' is the plain dark arrow,
// which every reader already understands, so it never gets a key line (user rule, 2026-12-02).
const DARK = new Set(['#5c5c5c', '#514f4d', '#032d60', '#000000', '#444444', '#3e3e3c']);
export function lineLook(st) {
  const p = [];
  const col = String(st.strokeColor || '').toLowerCase();
  if (col && col !== 'none' && !DARK.has(col)) p.push('colour ' + col);
  if (st.dashed === '1' || st.dashed === 1) p.push('dash ' + (st.dashPattern || '3 3'));
  if (st.startArrow && st.startArrow !== 'none' && st.startArrow !== 'oval') p.push('start ' + st.startArrow + (String(st.startFill) === '0' ? ' hollow' : ''));
  const ea = st.endArrow || 'block';
  if (ea === 'none') p.push('no arrow');
  else if (!['block', 'classic', 'oval'].includes(ea) || String(st.endFill) === '0') p.push('end ' + ea + (String(st.endFill) === '0' ? ' hollow' : ''));
  if (+st.strokeWidth >= 2) p.push('width ' + st.strokeWidth);
  return p.join(', ');
}
const keyLineStyle = (it) => Object.assign({ endArrow: 'block', endFill: '1', endSize: 5 }, LINE_STYLES[it.line] ? LINE_STYLES[it.line].style : (it.style || {}));
const LOOK_KEYS = ['strokeColor', 'strokeWidth', 'dashed', 'dashPattern', 'startArrow', 'startFill', 'startSize', 'endArrow', 'endFill', 'endSize'];
// Key entries for the diagram: custom list, or the colour kinds / line styles / extras the builder used, plus one line
// for every connector look that carries a meaning. Returns [] when the key would not carry meaning.
function legendItems(d) {
  const spec = d.spec;
  if (spec.legend === false) return [];
  let items = [];
  const custom = Array.isArray(spec.legend) ? spec.legend : null;
  if (custom) { for (const it of custom) items.push({ kind: it.kind, label: it.label, line: it.line }); return items.filter((i) => i.label); }
  for (const [k, label] of d.usedKinds) if (!spec.legendLabels || spec.legendLabels[k] !== false) items.push({ kind: k, label: (spec.legendLabels && spec.legendLabels[k]) || label });
  const own = (k, label) => { const l = (spec.legendLabels || {})[k]; return l === false ? false : l || label; }; // false drops the entry
  for (const [k, v] of d.usedLines) items.push({ line: k, label: own(k, v.label) });
  for (const it of d.legendExtra) items.push(it);
  items = items.filter((i) => !i.line || lineLook(keyLineStyle(i)));
  const have = new Set(items.filter((i) => i.line).map((i) => lineLook(keyLineStyle(i))));
  for (const c of d.cells) {
    if (!c.edge || !c.meaning) continue;
    const look = lineLook(c.style);
    if (!look || have.has(look)) continue;
    have.add(look);
    const style = {}; for (const k of LOOK_KEYS) if (c.style[k] !== undefined) style[k] = c.style[k];
    items.push({ line: 'x', style, label: c.meaning });
  }
  const dropped = items.filter((i) => i.line && i.label === false).map((i) => lineLook(keyLineStyle(i)));
  items = items.filter((i) => i.label !== false);
  items.dropped = dropped;
  const colourItems = items.filter((i) => i.kind || i.swatch).length, lineItems = items.filter((i) => i.line).length;
  if (colourItems < 2 && !lineItems && !d.legendExtra.some((i) => i.label !== false) && spec.legend !== true) return Object.assign([], { dropped });
  return items;
}
// Connectors (edges between two shapes) whose look is not plain and is not explained by a key line.
function unkeyedLooks(d) {
  const spec = d.spec;
  if (spec.legend === false || Array.isArray(spec.legend)) return [];
  const items = legendItems(d);
  const have = new Set(items.filter((i) => i.line).map((i) => lineLook(keyLineStyle(i))).concat(items.dropped || []));
  const out = new Map();
  for (const c of d.cells) {
    if (!c.edge || !c.source || !c.target) continue;
    const look = lineLook(c.style);
    // a bare line without an arrow (tree branches) is a plain connector too
    if (!look || look === 'no arrow' || have.has(look)) continue;
    if (!out.has(look)) out.set(look, c.id);
  }
  return [...out].map(([look, id]) => `connector look "${look}" (for example ${id}) is not in the key: give it a meaning so the key explains it`);
}
let KS = { row: 18, sw: 11, line: 26, fs: 9 };
const setKeyScale = () => { KS = { row: 18, sw: 11, line: 26, fs: 9 }; };
const keyMark = (it, wide) => (it.line ? KS.line : it.dot || wide ? SYS.key : KS.sw);
const keyWide = (items) => items.some((i) => i.dot || (i.swatch && i.swatch.w)); // chips with words in them are as wide as a system // with systems in the key, all its labels start at one place
const keyItemW = (it, wide) => keyMark(it, wide) + 6 + up10(textWidth(it.label, KS.fs) + 12);
// Even-row grid (Salesforce kit of parts: "the key should be grouped into even rows when possible").
// Each column is as wide as its widest item; the most columns that fit in maxW win.
// Place of each key item in a grid of c columns: the systems start on a row of their own, after the swatches.
function keySlots(items, c) {
  const n0 = items.filter((i) => !i.dot).length, from = Math.ceil(n0 / c) * c;
  let a = 0, b = 0;
  return items.map((i) => (i.dot ? from + b++ : a++));
}
const keyRow = (items) => (items.some((i) => i.dot) ? SYS.row : KS.row); // rows with system icons are taller
function keyGrid(items, maxW) {
  if (!items.length) return { cols: 0, rows: 0, colWs: [], colW: 0, w: 0, h: 0 };
  const wide = keyWide(items), widths = items.map((i) => keyItemW(i, wide));
  if (items.some((i) => i.dot) && items.some((i) => !i.dot)) {
    for (let c = Math.min(items.length, 6); c >= 1; c--) {
      const at = keySlots(items, c), rows = Math.floor(Math.max(...at) / c) + 1;
      const colWs = Array.from({ length: c }, (_, ci) => Math.max(0, ...widths.filter((_w, i) => at[i] % c === ci)) + 18).filter((w) => w > 18);
      const w = colWs.reduce((a, b) => a + b, 0) - 18;
      if (w <= maxW || c === 1) return { cols: c, rows, colWs, colW: Math.max(...colWs), w, h: rows * keyRow(items) };
    }
  }
  for (let cols = Math.min(items.length, 6); cols >= 1; cols--) {
    const rows = Math.ceil(items.length / cols);
    const c = Math.ceil(items.length / rows); // balance: same number of items per row
    const colWs = Array.from({ length: c }, (_, ci) => Math.max(...widths.filter((_, i) => i % c === ci)) + 18);
    const w = colWs.reduce((a, b) => a + b, 0) - 18;
    if (w <= maxW || cols === 1) return { cols: c, rows, colWs, colW: Math.max(...colWs), w, h: rows * keyRow(items) };
  }
}
// Every mark (swatch, line, icon) and its label stand on the middle of their row (user, 2026-12-28); relayoutKey in viewer.js does the same.
// Draws key items in a grid. Coordinates are relative to `parent` (or absolute when parent is '1').
function drawKeyItems(d, items, grid, x, y, parent = '1') {
  const colX = grid.colWs.map((_, i) => grid.colWs.slice(0, i).reduce((a, b) => a + b, 0));
  const at = keySlots(items, grid.cols || 1), wide = keyWide(items), rh = keyRow(items);
  items.forEach((it, n) => {
    const i = at[n];
    const ci = i % grid.cols;
    const cx = x + colX[ci], cy = y + Math.floor(i / grid.cols) * rh;
    const iw = keyMark(it, wide), ko = (rh - KS.sw) / 2, sx = cx + Math.round((iw - KS.sw) / 2);
    const tw = Math.max(40, grid.colWs[ci] - 18 - iw - 6);
    if (it.dot) {
      d.node({ id: d.uid('key_sw'), x: cx, y: cy + 3, w: SYS.key, h: SYS.row - 6, value: '', parent, connectable: '0', tooltip: it.label, style: sysStyle(it.dot) });
    } else if (it.line) {
      const st = Object.assign({ endArrow: 'block', endFill: '1', endSize: 5 }, LINE_STYLES[it.line] ? LINE_STYLES[it.line].style : (it.style || {}));
      d.edge({ id: d.uid('key_line'), style: st, sourcePoint: { x: cx, y: cy + rh / 2 }, targetPoint: { x: cx + iw, y: cy + rh / 2 }, parent });
    } else if (it.swatch) {
      const sw = it.swatch.w || KS.sw, sh = it.swatch.h || KS.sw;
      d.node({ id: d.uid('key_sw'), x: cx + Math.round((iw - sw) / 2), y: cy + (rh - sh) / 2, w: sw, h: sh, value: it.swatch.text || '', parent, connectable: '0', style: Object.assign({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fontSize: 9, fontStyle: 1, whiteSpace: undefined }, it.swatch.style) });
    } else {
      const k = d.kind(it.kind, false);
      d.node({ id: d.uid('key_sw'), x: sx, y: cy + ko, w: KS.sw, h: KS.sw, value: '', parent, connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.strong || k.stroke, strokeWidth: d.skin ? 1.2 : 1.5 } });
    }
    const sw = d.cells[d.cells.length - 1], tone = d.tinted && sw.vertex && !it.dot && isHex(sw.style.fillColor) && lum(sw.style.fillColor) > 0.6 && d.tinted.get(sw.style.strokeColor); // the swatch wears the fill its boxes wear
    if (tone) Object.assign(sw.style, { fillColor: tone }, tone === '#ffffff' ? {} : { sfdTint: '1' });
    d.text(cx + iw + 6, cy + Math.round((rh - 18) / 2), tw, 18, h(it.label), { fontSize: KS.fs, fontColor: d.ink.sub, whiteSpace: undefined, verticalAlign: 'middle' }, parent);
  });
}
// Classic key under the diagram (used by the "title" and "banner" headers).
function legendCells(d, x, y, maxW) {
  setKeyScale(d);
  const items = legendItems(d);
  if (!items.length) return 0;
  d.text(x, y + (keyRow(items) - 18) / 2, 44, 18, '<b>Key</b>', { fontSize: 11, fontColor: d.ink.sub, verticalAlign: 'middle', spacingLeft: -2 });
  const grid = keyGrid(items, maxW - 46);
  drawKeyItems(d, items, grid, x + 46, y);
  return grid.h;
}

/* ------------------------------------------------- Salesforce header card -- */
// Salesforce Architects kit of parts: every diagram has a Header with a Title and a Description
// (purpose, scope, message), at least 10% of the diagram height and 100% of its width, description
// font at least half the title size, and a Key on the right for anything not labelled on the diagram.
// Drawn as: grey band (frame) > white title panel with a curved right edge > white rounded key panel.
const CARD = { title: 30, desc: 15, meta: 12, minW: 760, minH: 170, pad: 36 };
/** Width of the header card over a diagram this wide: never narrower than its title on one line plus the key. */
function headerWidth(d, width, metaLine) {
  setKeyScale(d);
  const spec = d.spec, items = legendItems(d), logo = spec.meta && spec.meta.logo ? resolveIcon(spec.meta.logo) : null;
  const bulge = 36, MIN_KEY = 380, noKey = !items.length && !metaLine.length;
  const titleNeed = Math.ceil(textWidth(String(spec.title || ''), CARD.title, false, d.skin.sans) * 1.06) + CARD.pad + (logo ? 56 : 0) + 64;
  let W = Math.max(width, CARD.minW, titleNeed + (noKey ? 60 : MIN_KEY + bulge + 44));
  const leftFor = (w) => clamp(Math.max(Math.round(w * 0.5), Math.min(titleNeed, w - MIN_KEY - bulge - 44)), 560, 2400);
  while (items.length && keyGrid(items, W - (leftFor(W) + bulge + 24) - 52).rows > 6 && W < 1800) W += 40;
  const keyX = leftFor(W) + bulge + 24, grid = keyGrid(items, W - keyX - 52);
  return items.length && grid.w > W - keyX - 52 ? keyX + grid.w + 52 : W;
}

// Widens a drawing sideways to `s` times its width: boxes and routes scale, text and small fixed shapes keep their size.
function stretchX(d, x0, s) {
  const byId = new Map(d.cells.map((c) => [c.id, c])), old = new Map(d.cells.filter((c) => c.geo).map((c) => [c.id, c.geo.w]));
  const fixed = (c) => c.style.aspect === 'fixed' || c.style.shape === 'image' || c.style.rhombus !== undefined || c.style.ellipse !== undefined || /rhombus|ellipse/.test(c.style.shape || '') || (c.geo.w <= 48 && c.geo.h <= 48 && !/^(name|type|more)$/.test(c.style.sfdFld || '')); // a short field name keeps in line with the long ones
  const at = (x, top) => +(top ? x0 + (x - x0) * s : x * s).toFixed(2); // no whole-pixel rounding: centres must stay in line
  for (const c of d.cells) {
    if (!c.geo) continue;
    const p = byId.get(c.parent), top = !p, g = c.geo;
    if (c.edge) { for (const pt of [...(g.points || []), g.sourcePoint, g.targetPoint]) if (pt) pt.x = at(pt.x, top); continue; }
    if (g.relative) continue;
    if ((c.style.sfdDot || c.style.sfdSysRule) && p && !/^key_/.test(c.id)) continue; // laid out again below, in the new width
    if (+c.style.spacingRight > g.w / 2) c.style.spacingRight = Math.round(c.style.spacingRight * s); // a lane's title column grows with the lane
    if (!fixed(c)) { const l = at(g.x, top); g.w = at(g.x + g.w, top) - l; g.x = l; }
    else if (top) g.x = Math.round(x0 + (g.x + g.w / 2 - x0) * s - g.w / 2);
    else { const pw = old.get(p.id), mid = g.x + g.w / 2; if (mid > pw * 0.6) g.x += p.geo.w - pw; else if (mid >= pw * 0.4) g.x += Math.round((p.geo.w - pw) / 2); } // icons stay by their edge
  }
  for (const r of d.cells) if (r.style.sfdSysRule) { const w = byId.get(r.parent).geo.w; r.geo.w = w - 2 * r.geo.x; spaceIcons(d.cells.filter((c) => c.parent === r.parent && c.style.sfdDot), w); }
}

// The description in a header takes at most this many lines, so it always stays inside the card.
const DESC_LINES = 2;
function fitDesc(d, desc, wrapW) {
  const st = { fontSize: CARD.desc, fontFamily: d.skin.sans, whiteSpace: 'wrap', align: 'left' };
  const m = /^([\s\S]*?)(\s*\(illustrative\))?\s*$/i.exec(desc), tail = m[2] ? ' ' + m[2].trim() : '';
  const wide = (w) => textWidth(w, CARD.desc, false, d.skin.sans) > wrapW * 0.96;
  let cut = false;
  const words = m[1].trim().split(/\s+/).map((w) => { if (!wide(w)) return w; cut = true; while (w.length > 1 && wide(w + '...')) w = w.slice(0, -1); return w + '...'; });
  const lines = (t) => measure(h(t), st, wrapW).lines;
  const text = (ws, end) => ws.join(' ') + end + tail;
  if (lines(text(words, '')) > DESC_LINES) {
    cut = true;
    // best is to stop where a sentence or clause ends; else after the last word that fits
    const ends = words.map((w, i) => (/[.;:!?]$/.test(w) ? i + 1 : 0)).filter((n) => n && words.slice(0, n).join(' ').length >= 50 && lines(words.slice(0, n).join(' ') + tail) <= DESC_LINES);
    if (ends.length) { words.length = ends[ends.length - 1]; words.push(words.pop().replace(/[.;:]+$/, '')); }
    else {
    while (words.length > 1 && lines(text(words, '...')) > DESC_LINES) words.pop();
    words.push(words.pop().replace(/[.,;:]+$/, '') + '...');
    }
  }
  const note = `the description is longer than the header holds (${DESC_LINES} lines), so it was cut: shorten "subtitle" to one sentence of about 110 characters`;
  if (cut && !d.warnings.includes(note)) d.warnings.push(note);
  return cut ? text(words, '') : desc;
}
function headerCard(d, M, width, contentH, metaLine, opts = {}) {
  setKeyScale(d);
  const spec = d.spec;
  let desc = spec.subtitle || spec.description || '';
  const items = opts.noKey ? [] : legendItems(d);
  if (opts.noKey) metaLine = [];
  const metaText = opts.meta || [];
  const logo = spec.meta && spec.meta.logo ? resolveIcon(spec.meta.logo) : null;
  let W = Math.max(width, CARD.minW);
  // A big key on a narrow diagram: widen the header (and page) rather than stacking the key tall.
  const bulgeGuess = 36;
  // The title always comes first: the title panel grows until the title fits on one line, and the key panel gives way.
  const titleNeed = Math.ceil(textWidth(String(spec.title || ''), CARD.title, false, d.skin.sans) * 1.06) + CARD.pad + (logo ? 56 : 0) + 64;
  const MIN_KEY = 380;
  const noKey = !items.length && !metaLine.length; // nothing to show on the right: the title panel takes the whole band
  W = Math.max(W, titleNeed + (noKey ? 60 : MIN_KEY + bulgeGuess + 44)); // a long title widens the whole header rather than wrapping
  const leftFor = (w) => clamp(Math.max(Math.round(w * 0.5), Math.min(titleNeed, w - MIN_KEY - bulgeGuess - 44)), 560, 2400);
  const lw0 = leftFor;
  const keyFit = (w) => keyGrid(items, w - (lw0(w) + bulgeGuess + 24) - 52);
  while (items.length && keyFit(W).rows > 6 && W < 1800) W += 40;
  const leftW = noKey ? W - 4 : leftFor(W);
  const textPadL = CARD.pad + (logo ? 56 : 0);
  if (desc) desc = fitDesc(d, desc, leftW - textPadL - 30);
  let v = '';
  {
    const eyebrow = String(spec.eyebrow || String(spec.type || '').replace(/[-_]+/g, ' ').replace(/^data cloud /, 'data 360 ')).trim();
    if (eyebrow) v += `<font style="font-family:${d.skin.mono};font-size:11px" color="${d.ink.sub}">${h(eyebrow.toUpperCase())}</font><br><font style="font-size:12px"> </font><br>`;
  }
  v += `<font style="font-size:${CARD.title}px">${h(spec.title)}</font>`;
  if (desc) v += `<br><font style="font-size:4px"> </font><br>${small(h(desc), d.ink.text, CARD.desc)}`;
  if (metaLine.length && items.length) v += `<br>${small(metaLine.map((t) => h(t)).join(' · '), d.ink.sub, CARD.meta)}`;
  if (metaText.length) v += `<br>${small(metaText.map((t) => h(t)).join(' · '), d.ink.sub, CARD.meta)}`;
  const tm = measure(v, { fontSize: CARD.desc }, leftW - textPadL - 30); // on one line each: the usual height
  const full = measure(v, { fontSize: CARD.desc, fontFamily: d.skin.sans, whiteSpace: 'wrap', align: 'left' }, leftW - textPadL - 30); // with the text wrapped
  // right panel: the key, else meta (status, version, date, author), else nothing
  const keyLines = !items.length && metaLine.length ? metaLine : null;
  const keyX = leftW + bulgeGuess + 24;
  let keyInnerW = W - keyX - 20 - 32;
  let grid = keyGrid(items, keyInnerW);
  if (items.length && grid.w > keyInnerW) { W = keyX + grid.w + 52; keyInnerW = grid.w; }
  const keyH = items.length ? grid.h + 44 : keyLines ? keyLines.length * 18 + 40 : 0;
  const H = up10(Math.max(CARD.minH, tm.h + 80, full.h + 48, keyH + 40, contentH / 9));
  const bulge = Math.round(clamp(H * 0.2, 24, 60));
  const frame = d.node({ id: d.uid('hdr'), x: M, y: M, w: W, h: H, value: '', connectable: '0', style: Object.assign({ fillColor: '#f2f4f8', strokeColor: '#dce1ea', strokeWidth: 1, container: '1', collapsible: '0', recursiveResize: '0', sfdHeader: 'top', sfdMode: opts.mode || 'card' }, { rounded: '1', arcSize: 18, absoluteArcSize: '1' }) });
  const panel = { fillColor: d.ink.canvas, strokeColor: 'none', connectable: '0' };
  if (!noKey) d.node({ id: d.uid('hdr_curve'), x: leftW - bulge, y: 2, w: bulge * 2, h: H - 4, value: '', parent: frame.id, connectable: '0', style: { ellipse: '', fillColor: panel.fillColor, strokeColor: 'none', part: '1' } });
  if (!noKey) d.node({ id: d.uid('hdr_title_sq'), x: Math.round(leftW / 2), y: 2, w: leftW - Math.round(leftW / 2), h: H - 4, value: '', parent: frame.id, connectable: '0', style: { fillColor: panel.fillColor, strokeColor: 'none', part: '1' } });
  d.node({ id: d.uid('hdr_title'), x: 2, y: 2, w: leftW - 2, h: H - 4, value: v, parent: frame.id, connectable: '0', style: Object.assign({ fillColor: panel.fillColor, strokeColor: 'none', fontColor: d.ink.text, fontSize: CARD.desc, align: 'left', verticalAlign: 'middle', spacingLeft: textPadL, spacingRight: 20, part: '1' }, { rounded: '1', arcSize: 16, absoluteArcSize: '1' }) });
  if (logo) d.icon(logo.key, CARD.pad, Math.round((H - 40) / 2), 40, frame.id);
  if (keyH) {
    const kw = Math.min(W - (leftW + bulge + 24) - 20, items.length ? grid.w + 64 : W), kx = W - 20 - kw;
    const py = 20, ph = H - 2 * py; // always the full height of the header, however few entries
    const kp = d.node({ id: d.uid('hdr_key'), x: kx, y: py, w: kw, h: ph, value: '', parent: frame.id, connectable: '0', style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: panel.fillColor, strokeColor: 'none', container: '1', collapsible: '0', recursiveResize: '0' } });
    const top = 16; // the title and the first row stand at the same height in every diagram
    d.text(16, top, 60, 18, '<b>Key</b>', { fontSize: 9, fontColor: d.ink.sub, spacingLeft: -2 }, kp.id);
    if (items.length) drawKeyItems(d, items, grid, 16, top + 22, kp.id);
    else d.text(16, top + 22, kw - 32, keyLines.length * 18, keyLines.map((t) => h(t)).join('<br>'), { fontSize: CARD.meta, fontColor: d.ink.sub }, kp.id);
  }
  // keep the header first so it paints underneath everything
  const at = d.cells.indexOf(frame);
  d.cells.unshift(...d.cells.splice(at));
  return { id: frame.id, W, H };
}

// "plain" header: eyebrow, title and description as text on the page, no panel behind them.
function plainHeader(d, M, width, metaText) {
  const spec = d.spec;
  let desc = spec.subtitle || spec.description || '';
  const titleNeed = Math.ceil(textWidth(String(spec.title || ''), CARD.title, false, d.skin.sans) * 1.06) + 8;
  const W = Math.max(width, titleNeed, 480);
  const TW = Math.max(titleNeed, Math.min(W, 1100));
  if (desc) desc = fitDesc(d, desc, TW - 8);
  let v = '';
  const eyebrow = String(spec.eyebrow || String(spec.type || '').replace(/[-_]+/g, ' ').replace(/^data cloud /, 'data 360 ')).trim();
  if (eyebrow) v += `<font style="font-family:${d.skin.mono};font-size:11px" color="${d.ink.sub}">${h(eyebrow.toUpperCase())}</font><br><font style="font-size:12px"> </font><br>`;
  v += `<font style="font-size:${CARD.title}px">${h(spec.title)}</font>`;
  if (desc) v += `<br><font style="font-size:4px"> </font><br>${small(h(desc), d.ink.text, CARD.desc)}`;
  if (metaText.length) v += `<br>${small(metaText.map((t) => h(t)).join(' · '), d.ink.sub, CARD.meta)}`;
  const tm = measure(v, { fontSize: CARD.desc, fontFamily: d.skin.sans, whiteSpace: 'wrap', align: 'left' }, TW - 8);
  const H = up10(tm.h + 12);
  const box = d.node({ id: d.uid('hdr'), x: M, y: M, w: W, h: H, value: '', connectable: '0', style: { fillColor: 'none', strokeColor: 'none', container: '1', collapsible: '0', recursiveResize: '0', sfdHeader: 'top', sfdMode: 'plain' } });
  d.node({ id: d.uid('hdr_title'), x: 0, y: 0, w: TW, h: H, value: v, parent: box.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontColor: d.ink.text, fontSize: CARD.desc, align: 'left', verticalAlign: 'top', spacingLeft: 0, spacingTop: 0, spacingRight: 0, part: '1' } });
  const at = d.cells.indexOf(box);
  d.cells.unshift(...d.cells.splice(at));
  return { id: box.id, W, H };
}
// Key under the diagram with a hairline divider above it (used by the "plain" and "band" headers).
function bottomKey(d, M, y, width) {
  setKeyScale(d);
  const items = legendItems(d);
  if (!items.length) return 0;
  const grid = keyGrid(items, width - 46);
  const H = 16 + grid.h + 4;
  const box = d.node({ id: d.uid('hdrkey'), x: M, y, w: width, h: H, value: '', connectable: '0', style: { fillColor: 'none', strokeColor: 'none', container: '1', collapsible: '0', recursiveResize: '0', sfdHeader: 'key' } });
  d.node({ id: d.uid('hdrkey_rule'), x: 0, y: 0, w: width, h: 1, value: '', parent: box.id, connectable: '0', style: { fillColor: '#dce1ea', strokeColor: 'none', part: '1' } });
  d.text(0, 16 + (keyRow(items) - 18) / 2, 44, 18, '<b>Key</b>', { fontSize: 9, fontColor: d.ink.sub, verticalAlign: 'middle', spacingLeft: -2 }, box.id);
  drawKeyItems(d, items, grid, 46, 16, box.id);
  return H;
}
// House rule: the eyebrow already names the diagram type, so the title does not repeat it
// ("Order Status - Agent Instruction Diagram" -> "Order Status").
export function titleWithoutType(title, eyebrow) {
  const norm = (t) => String(t || '').toLowerCase().replace(/[-_:/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const e = norm(eyebrow);
  if (!e || !title) return title;
  const m = String(title).match(/^(.*?)(?:\s[-–—]\s|:\s)(.*)$/);
  if (!m) return title;
  const head = m[1].trim(), tail = m[2].trim();
  // a part that names the type (plus at most one qualifying word) goes; a bracketed qualifier such as "(As-Is)" stays
  // (or a part where at least half of the words are words of the type: "Site Map" for EXPERIENCE SITE MAP)
  const E = new Set(e.split(' '));
  const typePart = (p) => {
    const n = norm(p.replace(/\([^)]*\)/g, ''));
    const ws = n.split(' ').filter(Boolean);
    const named = n.includes(e) && n.replace(e, '').trim().split(' ').filter(Boolean).length <= 1;
    const mostly = ws.length > 0 && ws.filter((w) => E.has(w)).length / ws.length >= 0.5;
    return named || mostly ? (p.match(/\([^)]*\)/g) || []).join(' ') : null;
  };
  const tq = typePart(tail);
  if (tq !== null && head) return (head + (tq ? ' ' + tq : '')).trim();
  const hq = typePart(head);
  if (hq !== null && tail) return (tail + (hq ? ' ' + hq : '')).trim();
  return title;
}

// House rule (user, 2026-12-23): a box inside a container never blends into it, its text is easy to read, and the page
// looks clean, modern and impactful. Two looks, one per page:
//   white  - swimlanes, agent maps, and boxes that keep their container's colour family: white boxes with a crisp coloured border on a softly tinted container
//   tinted - box colour carries meaning of its own (status, product): very light boxes with a crisp border on neutral, almost white containers
const BOX_LUM = 0.82, BAND_LUM = 0.885, READ = 7, DETAIL = '#36425c';
const lum = (hex) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const p = lum(a), q = lum(b); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
const isHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v || ''));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const isGrey = (hex) => { const v = rgb(hex); return Math.max(...v) - Math.min(...v) < 20; };
const SLATE = '#5a7299'; // stands in for a grey border: a cool, clean tint instead of a dull grey
const NAVY = '#3a56b4'; // stands in for the near-black navy (people), whose own wash reads as grey
const washBase = (hex) => { if (isGrey(hex)) return SLATE; const [r, , bl] = rgb(hex); return lum(hex) < 0.04 && r < 30 && bl < 120 && bl > r * 2 ? NAVY : hex; };
const toLum = (hex, target) => { const c = washBase(hex); let t = 0.02; while (t < 1 && lum(mixHex(c, t)) > target) t += 0.01; return mixHex(c, t); };
const hueOf = (hex) => { const [r, g, b] = rgb(washBase(hex)), mx = Math.max(r, g, b), dl = mx - Math.min(r, g, b) || 1; return (60 * (mx === r ? (g - b) / dl : mx === g ? 2 + (b - r) / dl : 4 + (r - g) / dl) + 360) % 360; };
const sameHue = (a, b) => { if (isGrey(a) || isGrey(b)) return isGrey(a) && isGrey(b); const x = Math.abs(hueOf(a) - hueOf(b)); return Math.min(x, 360 - x) < 16; };
/** A fill that carries the colour without a crisp border: a heat cell, a table cell. */
export const heatTint = (hex) => toLum(hex, BOX_LUM);
// Tinted boxes (user's own colours, 2026-12-23): fresh, very light fills in the hue of the crisp border
const FRESH = { '#2e844a': '#f5fff8', '#0176d3': '#f0f8ff', '#ca8501': '#fff8eb', '#ba0517': '#fff5f5', '#e3066a': '#fff5fa' };
/** The fill of a tinted box with this border colour. */
export const wash = (hex) => FRESH[hex.toLowerCase()] || (isGrey(hex) ? '#f7f9fc' : hslHex(hueOf(hex), 1, 0.975));
const hslHex = (h, s, l) => '#' + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
/** The fill of a container that holds white boxes. */
export const band = (hex) => toLum(hex, BAND_LUM);
/** A badge fill that carries white text. */
export const solid = (hex, min = 5) => { let c = hex; for (let i = 0; i < 40 && 1.05 / (lum(c) + 0.05) < min; i++) c = '#' + [1, 3, 5].map((k) => Math.round(parseInt(c.slice(k, k + 2), 16) * 0.96).toString(16).padStart(2, '0')).join(''); return c; };
const readable = (hex) => { let c = hex; for (let i = 0; i < 30 && (BAND_LUM + 0.05) / (lum(c) + 0.05) < 4.55; i++) c = '#' + rgb(c).map((v) => Math.round(v * 0.96).toString(16).padStart(2, '0')).join(''); return c; };
const MIN_LIFT = 1.12;
// Looks the user set by hand in the editor (2026-12-23), per type.
const TEAM_LANES = ['#faeff0', '#e9f3fb', '#fff5fa', '#ebf3ee', '#f5effd', '#fbf3e3']; // one colour per team on a process overview; the first four are the user's
function typeLook(d, type, ons, painted) {
  if (type === 'current-future-state') {
    for (const c of ons) { // hairline containers; the Salesforce one is pale blue
      const blue = sameHue(c.style.strokeColor, '#0176d3');
      Object.assign(c.style, { strokeWidth: 0.5, fillColor: blue ? '#f5faff' : isGrey(c.style.strokeColor) ? '#fafafa' : '#fcfcfd' }, blue ? { sfdTint: '2' } : {});
    }
    for (const c of painted) if (c.style.strokeColor.toLowerCase() === '#0176d3') { // what is new: white with a blue border, detail text as dark as on the tinted boxes
      c.style.fillColor = '#ffffff';
      delete c.style.sfdTint;
      c.value = String(c.value || '').replace(/color="#5c5c5c"/gi, `color="${DETAIL}"`);
    }
    for (const c of d.cells) if (/_badge$/.test(c.id) && c.style.fillColor === solid('#0176d3')) c.style.fillColor = '#0176d3'; // the full brand blue still carries white text (4.5:1)
  }
  if (/^business-process/.test(type)) { // lanes without a colour of their own
    const quiet = d.cells.filter((c) => c.style.sfdLane === '1' && isHex(c.style.fillColor) && Math.max(...rgb(c.style.fillColor)) - Math.min(...rgb(c.style.fillColor)) < 10);
    quiet.forEach((c, i) => { c.style.fillColor = /overview$/.test(type) ? TEAM_LANES[i % TEAM_LANES.length] : '#fafafa'; });
  }
}
// Gives every innermost box a clear step from what lies behind it, in the look that suits the page.
function liftBoxes(d) {
  const type = String(d.spec.type || '');
  if (d.ownLook) return; // a builder that sets its own look
  const isPlan = /roadmap|plan$/.test(type), isAgent = /^agent-/.test(type);
  const minW = isPlan ? 14 : 50; // a one-day bar is narrow
  const at = new Map(d.cells.filter((c) => c.vertex).map((c) => [c.id, c]));
  const abs = (c) => { let x = c.geo.x, y = c.geo.y, p = at.get(c.parent), n = 0; while (p && n++ < 30) { x += p.geo.x; y += p.geo.y; p = at.get(p.parent); } return { c, x, y, w: c.geo.w, h: c.geo.h }; };
  const all = [...at.values()].filter((c) => c.style.part !== '1' && !/^frag/.test(c.id) && c.style.shape !== 'umlLifeline' && c.geo.w >= minW && c.geo.h >= 24 && isHex(c.style.fillColor)).map(abs);
  const inside = (a, b) => a !== b && a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1 && a.w * a.h < b.w * b.h * 0.95;
  const boxes = all.filter((b) => isHex(b.c.style.strokeColor));
  const look = (c) => c.style.fillColor + c.style.strokeColor;
  const held = [];
  let blends = false;
  for (const b of boxes) {
    const behind = all.filter((o) => inside(b, o)).sort((p, q) => p.w * p.h - q.w * q.h)[0]
      // a bar that runs over several calendar columns lies on the column under its middle
      || all.find((o) => o !== b && o.h > b.h * 1.2 && b.x + b.w / 2 >= o.x && b.x + b.w / 2 <= o.x + o.w && b.y >= o.y - 1 && b.y + b.h <= o.y + o.h + 1);
    if (!behind) { b.alone = true; continue; }
    if (boxes.some((o) => inside(o, b)) || lum(b.c.style.fillColor) < 0.6) continue;
    b.on = behind.c;
    held.push(b);
    if (ratio(b.c.style.fillColor, behind.c.style.fillColor) < MIN_LIFT) blends = true;
  }
  const zones = held.filter((b) => isHex(b.on.style.strokeColor) && b.on.style.sfdTint !== '1');
  const own = zones.filter((b) => sameHue(b.c.style.strokeColor, b.on.style.strokeColor)).length;
  const white = !isPlan && !d.gridLook && !held.some((b) => b.c.style.sfdTint === '1') && zones.length > 0 && (isAgent || zones.some((b) => b.on.style.sfdLane === '1') || own >= zones.length * 0.8);
  const painted = []; // boxes, whose fill the key repeats
  const paint = (c, tinted) => { if (tinted || c.style.sfdTbl === 'cap') Object.assign(c.style, { fillColor: wash(c.style.strokeColor), sfdTint: '1' }); else { c.style.fillColor = '#ffffff'; delete c.style.sfdTint; } painted.push(c); };
  const ons = new Set(zones.map((b) => b.on)), looks = new Set([...ons].map(look));
  // empty containers of the same look change with the ones that hold boxes
  for (const b of boxes) if (!held.includes(b) && looks.has(look(b.c)) && b.c.style.sfdTint !== '1') ons.add(b.c);
  if (blends) for (const b of held) {
    const onColour = b.on.style.sfdTint === '1'; // a heat cell: the container carries the colour, so the box is white
    if ((white || onColour) && b.c.style.swimlane === undefined) paint(b.c, false); else if (b.c.style.sfdTint !== '1') paint(b.c, true); else painted.push(b.c);
    for (const k of d.cells) if (k.parent === b.c.id && /_badge\d*$|_badge_\d+$/.test(k.id) && isHex(k.style.strokeColor)) Object.assign(k.style, { fillColor: solid(k.style.strokeColor), fontColor: '#ffffff', strokeColor: 'none' });
  }
  if (blends) for (const c of ons) {
    const st = c.style, l = lum(st.fillColor);
    if (white) Object.assign(st, { fillColor: band(st.strokeColor), sfdTint: '2' });
    else if (st.sfdLane !== '1' && l > 0.85 && st.fillColor.toLowerCase() !== '#ffffff') st.fillColor = '#fcfcfd'; // the container steps back to a neutral near-white, so a box of its own colour still shows
  }
  typeLook(d, type, ons, painted);
  // boxes on the open page: a coloured one gets the soft tint, a neutral one stays white
  if (!isAgent) for (const b of boxes) if (b.alone && b.c.value && !b.c.leaf && !ons.has(b.c) && !isGrey(b.c.style.strokeColor) && b.c.style.sfdTint !== '1' && lum(b.c.style.fillColor) > 0.6 && !boxes.some((o) => inside(o, b))) paint(b.c, true);
  for (const c of d.cells) if (c.vertex && c.style.sfdTint && isHex(c.style.fillColor)) {
    const dark = (hex) => (isHex(hex) && ratio(hex, c.style.fillColor) < READ ? DETAIL : hex);
    for (const t of [c, ...d.cells.filter((k) => k.parent === c.id && k.style.fillColor === 'none')]) {
      if (t.style.fontColor) t.style.fontColor = dark(t.style.fontColor);
      if (t.value) t.value = String(t.value).replace(/color="(#[0-9a-f]{6})"/gi, (m, hex) => `color="${dark(hex)}"`);
    }
  }
  const tone = new Map(painted.filter((c) => isHex(c.style.strokeColor)).map((c) => [c.style.strokeColor.toLowerCase(), c.style.fillColor]));
  for (const c of painted) if (c.style.sfdTbl === 'cap') { c.style.fillColor = '#ffffff'; delete c.style.sfdTint; } // its head carries the tint (and so the key does); the body is white
  const grey = [...tone.keys()].find(isGrey);
  d.tinted = { get: (hex) => (isHex(hex) ? tone.get(hex.toLowerCase()) || (isGrey(hex) && grey ? tone.get(grey) : undefined) : undefined) }; // two greys mean the same: an outside or neutral box
}

/** Adds header + legend, normalises coordinates, returns an mx page object. */
// One corner for every connector that bends, in every type (user, 2026-12-28). draw.io halves arcSize, so this is a radius of 8px.
// Lines that share a trunk all bend with the same corner, so they stay on top of each other. viewer.js draws new ones the same way.
export const CORNER = 16;
function roundConnectors(d) {
  for (const c of d.cells) {
    if (!isConnector(c) || c.style.curved === '1') continue;
    if (/orthogonal|elbow|segment/.test(c.style.edgeStyle || '') || String(c.style.rounded) === '1') Object.assign(c.style, { rounded: '1', arcSize: CORNER });
  }
}
export function finishPage(d, opts = {}) {
  liftBoxes(d);
  roundConnectors(d);
  // a coloured label reads on a tinted container too: at least 4.5:1, the line keeps its own colour
  for (const c of d.cells) if ((c.edge || c.style.fillColor === 'none') && isHex(c.style.fontColor) && lum(c.style.fontColor) < 0.4) c.style.fontColor = readable(c.style.fontColor);
  // house rule: no em or en dashes in the header text; a plain hyphen instead
  for (const k of ['title', 'subtitle', 'description', 'eyebrow']) if (typeof d.spec[k] === 'string' && /[–—]/.test(d.spec[k])) d.spec = Object.assign({}, d.spec, { [k]: d.spec[k].replace(/[ \t]*[–—][ \t]*/g, ' - ') });
  // Only the business process types say "(illustrative)" in the header; every other type leaves it out (user rule).
  const isProcess = /^business-process/.test(d.spec.typeName || d.spec.type || '');
  if (!isProcess) for (const k of ['subtitle', 'description']) if (/\(illustrative\b/i.test(d.spec[k] || '')) d.spec = Object.assign({}, d.spec, { [k]: d.spec[k].replace(/\s*\(illustrative\b[^)]*\)/gi, '') });
  // "illustrative": true flags placeholder content; undefined asks the author to decide.
  // (one word is enough: readers check the org anyway, so an older "confirm with the org" goes)
  for (const k of ['subtitle', 'description']) if (/confirm with the org/i.test(d.spec[k] || '')) d.spec = Object.assign({}, d.spec, { [k]: d.spec[k].replace(/[,;:]?\s*(?:please\s+)?confirm with the org\b/gi, '') });
  if (d.spec.illustrative === true && isProcess) {
    const base = d.spec.subtitle || d.spec.description || '';
    if (!/illustrative/i.test(base)) d.spec = Object.assign({}, d.spec, { subtitle: (base ? base.replace(/[.\s]*$/, '') + ' ' : '') + '(illustrative)' });
  } else if (d.spec.illustrative === undefined && d.spec.title && !/illustrative/i.test(d.spec.subtitle || '')) {
    d.warnings.push('say whether the content is illustrative: set "illustrative": true when any name, owner, number, field or step is a placeholder you filled in, or false when every fact came from the user or the org');
  }
  {
    const eyebrow = String(d.spec.eyebrow || String(d.spec.type || '').replace(/[-_]+/g, ' ').replace(/^data cloud /, 'data 360 ')).trim();
    const t2 = titleWithoutType(d.spec.title, eyebrow);
    if (t2 !== d.spec.title) d.spec = Object.assign({}, d.spec, { title: t2 });
    const nrm = (t) => String(t || '').toLowerCase().replace(/[-_:/]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (eyebrow && d.spec.title && nrm(d.spec.title).includes(nrm(eyebrow))) d.warnings.push('the title repeats the diagram type, which the eyebrow already shows: name the subject instead (for example "Order Status", not "Order Status Agent Instruction Diagram")');
  }
  for (const w of unkeyedLooks(d)) d.warnings.push(w);
  const spec = d.spec;
  const M = 40;
  const bb = contentBBox(d);
  // Default is the Salesforce Architects header card (title + description + key). "band": the same card without the
  // key panel, key under the diagram; "plain": title text with no panel, key under the diagram. A divider sits above the key.
  const HMODES = ['card', 'band', 'plain'];
  let header = spec.header === false ? false : HMODES.includes(spec.header) ? spec.header : 'card';
  if (!spec.title) {
    if (header) d.warnings.push('no title, so no header was drawn: Salesforce diagrams need a header with a title and a description (set "title" and "subtitle")');
    header = false;
  } else if (header && !(spec.subtitle || spec.description)) {
    d.warnings.push('header card has no description: add "subtitle" with one short sentence (about 110 characters) on the purpose, scope and message of the diagram');
  }
  const metaLine = spec.meta ? [spec.meta.status, spec.meta.version && 'v' + String(spec.meta.version).replace(/^v/i, ''), spec.meta.date, spec.meta.author, spec.meta.client].filter(Boolean) : [];
  let headH = 0;
  let cw = Math.max(bb.x1 - bb.x0, opts.minWidth || 480);
  // the diagram and its header share both edges: a narrow drawing is widened to the header (any header style,
  // so switching styles in the editor keeps them aligned)
  if (header && !opts.minWidth) {
    const need = headerWidth(d, cw, metaLine), w = bb.x1 - bb.x0;
    if (need - w > 2 && w > 0) { stretchX(d, bb.x0, need / w); bb.x1 = bb.x0 + need; cw = need; }
  }
  let titleW = cw;
  if (header) {
    shiftAll(d, M - bb.x0, 0); // x first; y once the card height is known
    const card = header === 'card' ? headerCard(d, M, cw, bb.y1 - bb.y0, metaLine) : header === 'band' ? headerCard(d, M, cw, 0, metaLine, { noKey: true, meta: metaLine, mode: 'band' }) : plainHeader(d, M, cw, metaLine);
    headH = card.H + (header === 'plain' ? 36 : 30);
    for (const c of d.cells) {
      if (c.vertex && c.parent === '1' && c.id !== card.id) c.geo.y += M + headH - bb.y0;
      if (c.edge && c.parent === '1') for (const p of [...(c.geo.points || []), c.geo.sourcePoint, c.geo.targetPoint]) if (p) p.y += M + headH - bb.y0;
    }
    const width = Math.max(cw, card.W);
    const bodyBottom = M + headH + (bb.y1 - bb.y0);
    const keyH = header === 'card' ? 0 : bottomKey(d, M, bodyBottom + 40, width);
    const pageW = up10(M * 2 + width), pageH = up10(bodyBottom + (keyH ? 40 + keyH : 0) + M);
    const attrs = { pageWidth: String(pageW), pageHeight: String(pageH), dx: String(pageW), dy: String(pageH) };
    if (d.ink.canvas && d.ink.canvas !== '#ffffff') attrs.background = d.ink.canvas;
    return { id: opts.id || d.uid('page'), name: opts.name || d.name, attrs, cells: [{ id: '0' }, { id: '1', parent: '0' }, ...d.cells], warnings: d.warnings.slice(), brand: d.palette.name };
  }
  shiftAll(d, M - bb.x0, M + headH - bb.y0);
  const width = Math.max(cw, titleW);
  const bottom = M + headH + (bb.y1 - bb.y0);
  const legH = legendCells(d, M, bottom + 24, width);
  const pageW = up10(M * 2 + width), pageH = up10(bottom + (legH ? 24 + legH : 0) + M);
  const attrs = { pageWidth: String(pageW), pageHeight: String(pageH), dx: String(pageW), dy: String(pageH) };
  if (d.ink.canvas && d.ink.canvas !== '#ffffff') attrs.background = d.ink.canvas;
  return { id: opts.id || d.uid('page'), name: opts.name || d.name, attrs, cells: [{ id: '0' }, { id: '1', parent: '0' }, ...d.cells], warnings: d.warnings.slice(), brand: d.palette.name };
}

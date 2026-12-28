// wireframe.mjs - salesforce-wireframe: low-fidelity Salesforce screens, the step before a mockup. One screen with its
// notes beside it, or two to four screens joined by click paths with the notes below. The spec speaks the language of
// mockup.mjs (rows, columns, components), so the same file with "type": "lightning-page-mockup" becomes the mockup.
// Greys only on the screens: real labels, bars for values. Blue belongs to the notes and the click paths.
import { Diagram, finishPage, measure, h, up10, textWidth, resolveIcon, styleImage, solid } from '../dsl.mjs';
import { secStack } from '../mx.mjs';
import { glyph, GLYPH, ell as cut, pickScreen, regions } from './mockup.mjs';

// the neutral greys of SLDS 2, and the one blue
const C = { page: '#f3f3f3', card: '#ffffff', edge: '#757575', line: '#c9c9c9', soft: '#e5e5e5', bar: '#d8d8d8', mid: '#aeaeae', ink: '#2e2e2e', deep: '#4d4d4d', glyph: '#747474', sub: '#5c5c5c', accent: '#0176d3', hot: '#e5f2fe' };
const MADE = { standard: ['Standard', '#2e844a'], config: ['Configured', '#5867e8'], custom: ['Custom', '#c2410c'] };
const NAMES = { highlights: 'Highlights Panel', path: 'Path', tabs: 'Tabs', 'record-detail': 'Record Detail', fields: 'Details', form: 'Form', 'related-list': 'Related List', 'related-lists': 'Related Lists', list: 'List View', feed: 'Chatter Feed', activity: 'Activity', knowledge: 'Knowledge', milestones: 'Milestones', kpi: 'Key Figures', chart: 'Report Chart', flow: 'Screen Flow', agent: 'Agentforce', lwc: 'Lightning Web Component', custom: 'Custom Component', image: 'Image', map: 'Map', search: 'Search', text: 'Rich Text', buttons: 'Actions', hero: 'Banner', tiles: 'Tiles' };
const MARK = { highlights: 'case', kpi: 'bars', chart: 'bars', knowledge: 'help', milestones: 'clock', flow: 'bolt', agent: 'sparkle', feed: 'note', activity: 'clock', lwc: 'gear', custom: 'gear' };
const lab = (v) => String((v && typeof v === 'object' ? v.label : v) || '');
const list = (v) => (Array.isArray(v) ? v : []);
// a console spec keeps its pages in "records": the wireframe draws the first one
const firstRecord = (s) => { const r = list(s.records)[0]; return r && !s.rows ? Object.assign({}, s, { rows: r.rows, label: s.label || r.page || `${String(s.object || 'Record').replace(/^Cases$/, 'Case')} ${r.label || ''}`.trim() }) : s; };
const VARY = [0.78, 0.55, 0.68, 0.46, 0.86, 0.6];

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  d.ownLook = true;
  const SANS = d.skin.sans, say = (t) => { if (!d.warnings.includes(t)) d.warnings.push(t); };
  const many = list(spec.screens).length > 0;
  const screens = (many ? spec.screens : [Object.assign({ id: 'screen' }, spec, { label: spec.page })]).map((s, i) => Object.assign({ app: spec.app, tabs: spec.tabs, activeTab: spec.activeTab, object: spec.object, utility: spec.utility }, many ? s : firstRecord(pickScreen(s)), { id: String(s.id || 'screen' + (i + 1)), spots: new Map() }));
  const links = list(spec.links).filter((l) => {
    const ok = screens.some((s) => s.id === String(l.from)) && screens.some((s) => s.id === String(l.to));
    if (!ok) d.warnings.push(`link skipped - unknown screen: ${l.from} -> ${l.to}`);
    return ok;
  });
  for (const s of screens) if (list(s.records).length > 1) say(`the wireframe draws the first of ${s.records.length} records: give each page you need its own entry in "screens"`);
  const hot = new Set(links.map((l) => `${l.from}/${lab(l.on).toLowerCase()}`));
  if (screens.length > 4) d.warnings.push(`${screens.length} screens on one page: keep to the key path (two to four screens) and split the rest`);
  const notes = [];
  let scr = null;

  /* ---- pencils ---- */
  const round = (r) => ({ rounded: '1', arcSize: r * 2, absoluteArcSize: '1' });
  const box = (p, x, y, w, hh, value = '', style = {}, id = 'w') => d.node({ id: d.uid(id), x: Math.round(x), y: Math.round(y), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(hh)), value, parent: p.id || p, connectable: '0', style: Object.assign({ fillColor: C.card, strokeColor: 'none' }, value ? { fontFamily: SANS, fontSize: 11, fontColor: C.ink, align: 'left', verticalAlign: 'middle', spacing: 0 } : {}, style) });
  const text = (p, x, y, w, hh, value, size = 11, color = C.ink, style = {}) => box(p, x, y, w, hh, value, Object.assign({ fillColor: 'none', fontSize: size, fontColor: color, whiteSpace: undefined }, style), 't');
  const bar = (p, x, y, w, hh = 7, color = C.bar) => box(p, x, y, Math.max(12, w), hh, '', Object.assign(round(hh / 2), { fillColor: color }), 'bar');
  const pic = (p, name, x, y, s, color = C.glyph, sw = 2) => box(p, x, y, s, s, '', { shape: 'image', whiteSpace: undefined, html: undefined, fillColor: undefined, strokeColor: undefined, imageAspect: '1', aspect: 'fixed', image: glyph(name, color, sw) }, 'ico');
  const fit = (t, w, size = 11, bold = false) => cut(t, w, size, bold);
  const wide = (t, size = 11, bold = true) => Math.ceil(textWidth(String(t), size, bold, SANS));
  const spot = (name, cell) => { // a control that a click path starts from is outlined in blue
    const k = String(name).toLowerCase();
    if (!scr.spots.has(k)) scr.spots.set(k, cell);
    if (hot.has(`${scr.id}/${k}`)) Object.assign(cell.style, { strokeColor: C.accent, strokeWidth: 1.5 }, cell.style.fillColor === C.deep ? {} : { fillColor: C.hot });
    return cell;
  };
  const btnW = (t) => up10(wide(t) + 22);
  const button = (p, x, y, t, main, w = btnW(t)) => spot(t, box(p, x, y, w, 24, `<b>${h(t)}</b>`, Object.assign(round(5), { fillColor: main ? C.deep : C.card, strokeColor: main ? C.deep : C.mid, fontColor: main ? '#ffffff' : C.ink, align: 'center' }), 'btn'));
  function marker(c, x, y, p) {
    const n = c && c.note; if (!n) return;
    const o = typeof n === 'string' ? { text: n } : n, name = c.label || NAMES[c.type] || 'Note';
    notes.push(Object.assign({ title: name, screen: scr }, o));
    box(p, x, y, 20, 20, `<b>${notes.length}</b>`, { ellipse: '', fillColor: C.accent, strokeColor: '#ffffff', strokeWidth: 1.5, fontColor: '#ffffff', fontSize: 10, align: 'center', whiteSpace: undefined }, 'mark');
  }

  /* ---- components: each draws at (x, y) and returns its height ---- */
  const P = 14;
  function fieldGrid(p, x, y, w, fields, cols, form) {
    const g = 16, cw = (w - (cols - 1) * g) / cols, rh = form ? 46 : 32;
    let cx = 0, cy = y;
    fields.forEach((f, i) => {
      const long = f && f.long, ww = long ? w : cw;
      if (long && cx) { cx = 0; cy += rh; }
      const fx = x + cx * (cw + g);
      text(p, fx, cy, ww, 14, h(fit(lab(f) || 'Field', ww - 2, 10)), 10, C.sub);
      if (form) { const b = spot(lab(f), box(p, fx, cy + 15, ww, 22, '', Object.assign(round(4), { strokeColor: C.line }), 'input')); bar(b, 9, 8, ww * 0.42, 6, C.soft); if (f && (f.options || f.select)) pic(b, 'down', ww - 20, 5, 12); }
      else bar(p, fx, cy + 17, ww * (long ? 0.9 : VARY[i % 6]));
      cx++;
      if (long || cx === cols) { cx = 0; cy += rh; }
    });
    return cy + (cx ? rh : 0) - y;
  }
  const rowsOf = (c, dflt) => (Array.isArray(c.rows) ? c.rows : Array.from({ length: typeof c.rows === 'number' ? c.rows : dflt }, () => []));

  const BODY = {
    fields: (p, x, y, w, c) => fieldGrid(p, x, y, w, list(c.fields).length ? c.fields : ['Field', 'Field', 'Field', 'Field'], c.columns || (w > 330 ? 2 : 1)),
    form: (p, x, y, w, c) => { let hh = fieldGrid(p, x, y, w, list(c.fields).length ? c.fields : ['Field', 'Field'], c.columns || (w > 330 ? 2 : 1), true); if (list(c.actions).length) hh += BODY.buttons(p, x, y + hh + 4, w, c) + 4; return hh; },
    'related-list': (p, x, y, w, c) => {
      const cols = list(c.columns), rows = rowsOf(c, 3).slice(0, 10);
      if (rowsOf(c, 3).length > 10) say(`"${lab(c) || 'List'}" shows 10 of its rows`);
      if (w < 300 || !cols.length) { rows.forEach((r, i) => { if (i) box(p, x, y + i * 34 - 6, w, 1, '', { fillColor: C.soft }, 'rule'); const b = bar(p, x, y + i * 34 + 2, w * VARY[i % 6], 7, C.mid); if (r[0]) spot(r[0], b); bar(p, x, y + i * 34 + 14, w * VARY[(i + 3) % 6] * 0.8, 6, C.soft); }); return rows.length * 34 - 6; }
      const cw = w / cols.length;
      box(p, x, y - 2, w, 22, '', Object.assign(round(4), { fillColor: C.page }), 'head');
      cols.forEach((t, i) => text(p, x + i * cw + 8, y - 2, cw - 12, 22, `<b>${h(fit(lab(t), cw - 14, 10, true))}</b>`, 10, C.sub));
      rows.forEach((r, k) => {
        const ry = y + 24 + k * 26;
        if (k) box(p, x, ry - 1, w, 1, '', { fillColor: C.soft }, 'rule');
        if (r[0]) spot(r[0], box(p, x, ry, w, 25, '', round(4), 'row')); // a click path starts from the whole row
        cols.forEach((t, i) => { bar(p, x + i * cw + 8, ry + 9, (cw - 24) * VARY[(k * 2 + i) % 6], 7, i ? C.bar : C.mid); });
      });
      return 24 + rows.length * 26;
    },
    'related-lists': (p, x, y, w, c) => { const L = list(c.lists).length ? c.lists : ['Contacts', 'Cases']; L.forEach((t, i) => { const b = box(p, x, y + i * 30, w, 24, h(fit(lab(t), w - 40)), Object.assign(round(4), { fillColor: C.page, spacingLeft: 10 }), 'row'); pic(b, 'down', w - 20, 6, 12); }); return L.length * 30 - 6; },
    feed: (p, x, y, w, c) => {
      const acts = list(c.publisher).length ? c.publisher : c.type === 'feed' ? ['Post', 'Log a Call', 'Email'] : [];
      let hh = 0;
      if (acts.length) {
        const b = box(p, x, y, w, 60, '', Object.assign(round(6), { strokeColor: C.line }), 'publisher');
        let tx = 10; acts.forEach((a, i) => { const t = lab(a), tw = wide(t, 10) + 6; if (tx + tw > w) return; text(b, tx, 2, tw, 20, i ? h(t) : `<b>${h(t)}</b>`, 10, i ? C.sub : C.ink); if (!i) box(b, tx, 21, tw - 4, 2, '', { fillColor: C.deep }, 'on'); tx += tw + 12; });
        box(b, 10, 30, w - 86, 20, '', Object.assign(round(4), { fillColor: C.page }), 'input'); box(b, w - 68, 30, 58, 20, '', Object.assign(round(4), { fillColor: C.mid }), 'btn');
        hh = 72;
      }
      const n = Array.isArray(c.items) ? Math.min(3, c.items.length) : typeof c.rows === 'number' ? c.rows : 3;
      for (let i = 0; i < n; i++) { const iy = y + hh + i * 44; box(p, x, iy, 24, 24, '', { ellipse: '', fillColor: C.bar }, 'who'); bar(p, x + 34, iy + 2, (w - 34) * 0.36, 7, C.mid); bar(p, x + 34, iy + 15, (w - 40) * VARY[(i * 2) % 6], 6); bar(p, x + 34, iy + 26, (w - 40) * VARY[(i * 2 + 1) % 6], 6); }
      return hh + n * 44 - 8;
    },
    knowledge: (p, x, y, w, c) => {
      BODY.search(p, x, y, w, { label: 'Search Knowledge' });
      const arts = list(c.articles), n = arts.length || (typeof c.rows === 'number' ? c.rows : 3);
      for (let i = 0; i < n; i++) { const iy = y + 38 + i * 44, t = arts[i] && arts[i].title; if (i) box(p, x, iy - 8, w, 1, '', { fillColor: C.soft }, 'rule'); if (t) spot(t, text(p, x, iy - 3, w, 16, `<b>${h(fit(t, w - 4, 11, true))}</b>`)); else bar(p, x, iy, w * VARY[i % 6], 7, C.mid); bar(p, x, iy + 17, w * 0.92, 6, C.soft); }
      return 38 + n * 44 - 14;
    },
    search: (p, x, y, w, c) => { const b = spot(c.label || 'Search', box(p, x, y, w, 24, h(fit((c.label || 'Search').replace(/\.*$/, '') + '...', w - 40)), Object.assign(round(12), { strokeColor: C.line, fontColor: C.sub, spacingLeft: 28 }), 'search')); pic(b, 'search', 9, 6, 12); return 24; },
    milestones: (p, x, y, w, c) => { const L = list(c.items).length ? c.items : ['First Response', 'Resolution']; L.forEach((m, i) => { text(p, x, y + i * 32, w, 14, h(fit(lab(m), w - 4, 10)), 10, C.sub); bar(p, x, y + i * 32 + 17, w, 7, C.soft); bar(p, x, y + i * 32 + 17, w * ((m && m.percent !== undefined ? m.percent : 60) / 100), 7, C.edge); }); return L.length * 32 - 6; },
    kpi: (p, x, y, w, c) => { const L = list(c.items).length ? c.items : ['Metric', 'Metric', 'Metric'], cw = w / L.length; L.forEach((k, i) => { if (i) box(p, x + i * cw - 1, y, 1, 40, '', { fillColor: C.soft }, 'rule'); const ix = x + i * cw + (i ? 14 : 0); text(p, ix, y, cw - 18, 14, h(fit(lab(k), cw - 20, 10)), 10, C.sub); bar(p, ix, y + 20, Math.min(64, cw * 0.5), 16, C.mid); }); return 42; },
    chart: (p, x, y, w, c) => { const H = 96, vals = list(c.items).map((i) => +String(i.value).replace(/[^\d.]/g, '') || 1), v = vals.length ? vals : [5, 8, 6, 9, 4, 7], top = Math.max(...v), cw = w / v.length; for (let i = 0; i < 3; i++) box(p, x, y + i * 32, w, 1, '', { fillColor: C.soft }, 'rule'); v.forEach((k, i) => box(p, x + i * cw + cw * 0.22, y + H - (H - 8) * (k / top), cw * 0.56, (H - 8) * (k / top), '', Object.assign(round(3), { fillColor: i % 2 ? C.bar : C.mid }), 'col')); box(p, x, y + H, w, 1, '', { fillColor: C.mid }, 'rule'); return H + 4; },
    flow: (p, x, y, w, c) => {
      const s = list(c.screens)[0] || c, opts = list(s.options), q = s.text || s.description, hh0 = q ? 22 : 0;
      if (q) text(p, x, y, w, 16, h(fit(q, w - 2)));
      opts.forEach((o, i) => { box(p, x, y + hh0 + i * 22 + 1, 13, 13, '', { ellipse: '', strokeColor: C.edge }, 'radio'); text(p, x + 20, y + hh0 + i * 22, w - 20, 15, h(fit(lab(o), w - 24))); });
      const t = lab(s.button) || 'Next', by = y + hh0 + (opts.length ? opts.length * 22 + 4 : 4);
      if (list(c.screens).length > 1) text(p, x, by, 90, 24, `Step 1 of ${c.screens.length}`, 10, C.sub);
      button(p, x + w - btnW(t), by, t, true);
      return by + 24 - y;
    },
    text: (p, x, y, w, c) => { const t = c.text || list(c.lines).join(' '); if (!t) { for (let i = 0; i < 3; i++) bar(p, x, y + i * 14, w * VARY[i + 1], 6); return 36; } const hh = Math.ceil(measure(h(t), { fontFamily: SANS, fontSize: 11, whiteSpace: 'wrap', align: 'left' }, w - 4).h) + 4; text(p, x, y, w, hh, h(t), 11, C.sub, { whiteSpace: 'wrap', verticalAlign: 'top' }); return hh; },
    buttons: (p, x, y, w, c) => { const L = list(c.actions).length ? c.actions : [c.label || 'Action']; let bx = x, by = y; L.forEach((a, i) => { const bw = btnW(lab(a)); if (bx > x && bx + bw > x + w) { bx = x; by += 30; } button(p, bx, by, lab(a), a.primary !== undefined ? a.primary : i === 0); bx += bw + 8; }); return by + 24 - y; },
    image: (p, x, y, w, c) => cross(p, x, y, w, c.height || Math.min(150, Math.round(w * 0.5)), c.caption || 'Image'),
    map: (p, x, y, w, c) => cross(p, x, y, w, c.height || Math.min(150, Math.round(w * 0.5)), 'Map'),
    tiles: (p, x, y, w, c) => { const L = list(c.items).length ? c.items : ['Tile', 'Tile', 'Tile'], n = c.columns || Math.min(L.length, w > 420 ? 3 : w > 240 ? 2 : 1), g = 12, tw = (w - (n - 1) * g) / n, th = 76; L.forEach((t, i) => { const b = spot(lab(t), box(p, x + (i % n) * (tw + g), y + Math.floor(i / n) * (th + g), tw, th, '', Object.assign(round(6), { strokeColor: C.line }), 'tile')); box(b, 12, 12, 22, 22, '', Object.assign(round(5), { fillColor: C.bar }), 'ico'); text(b, 12, 38, tw - 20, 16, `<b>${h(fit(lab(t), tw - 22, 11, true))}</b>`); bar(b, 12, 58, (tw - 24) * 0.8, 6, C.soft); }); return Math.ceil(L.length / n) * (th + g) - g; },
    agent: (p, x, y, w, c) => { let hh = 0; if (c.description) hh = BODY.text(p, x, y, w, { text: c.description }) + 6; box(p, x, y + hh, w * 0.74, 26, '', Object.assign(round(10), { fillColor: C.page }), 'say'); bar(p, x + 12, y + hh + 10, w * 0.5, 6); box(p, x + w * 0.36, y + hh + 34, w * 0.64, 26, '', Object.assign(round(10), { fillColor: C.bar }), 'say'); bar(p, x + w * 0.36 + 12, y + hh + 44, w * 0.4, 6, C.mid); const b = box(p, x, y + hh + 70, w, 24, 'Ask Agentforce...', Object.assign(round(12), { strokeColor: C.line, fontColor: C.sub, spacingLeft: 12 }), 'input'); pic(b, 'sparkle', w - 22, 6, 12); return hh + 94; },
    custom: (p, x, y, w, c) => { let hh = 0; if (c.description) hh = BODY.text(p, x, y, w, { text: c.description }) + 8; if (list(c.fields).length) hh += BODY.fields(p, x, y + hh, w, c); if (list(c.actions).length) hh += BODY.buttons(p, x, y + hh + (hh ? 4 : 0), w, c) + 4; return hh || cross(p, x, y, w, 70, ''); },
  };
  Object.assign(BODY, { 'record-detail': BODY.fields, list: BODY['related-list'], activity: BODY.feed, lwc: BODY.custom });
  // a picture still to come: the box with a cross is one shape
  function cross(p, x, y, w, hh, cap) {
    const b = box(p, x, y, w, hh, '', { shape: 'image', imageAspect: '0', whiteSpace: undefined, html: undefined, fillColor: undefined, strokeColor: undefined, image: 'data:image/svg+xml,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(hh)}" viewBox="0 0 ${Math.round(w)} ${Math.round(hh)}"><rect x=".5" y=".5" width="${Math.round(w) - 1}" height="${Math.round(hh) - 1}" rx="6" fill="${C.soft}" stroke="${C.mid}"/><path d="M4 4L${Math.round(w) - 4} ${Math.round(hh) - 4}M${Math.round(w) - 4} 4L4 ${Math.round(hh) - 4}" stroke="${C.mid}"/></svg>`).toString('base64') }, 'image');
    if (cap) { const cw = wide(cap, 10) + 18; box(p, x + (w - cw) / 2, y + hh / 2 - 10, cw, 20, h(cap), Object.assign(round(4), { fontSize: 10, fontColor: C.sub, align: 'center', whiteSpace: undefined }), 'cap'); }
    return hh;
  }

  function draw(c, p, x, y, w, flat) {
    const t = BODY[c.type] || /^(highlights|path|tabs|hero)$/.test(c.type) ? c.type : 'custom', title = c.label || NAMES[t];
    let hh;
    if (t === 'highlights') {
      const g = box(p, x, y, w, 80, '', Object.assign(round(8), { strokeColor: C.line }), 'highlights');
      const ic = box(g, P, 12, 30, 30, '', Object.assign(round(7), { fillColor: C.bar }), 'obj'); pic(ic, GLYPH[c.glyph] ? c.glyph : 'case', 7, 7, 16);
      const acts = list(c.actions); let bx = w - P;
      acts.map((a, i) => [a, i]).reverse().forEach(([a, i]) => { const bw = btnW(lab(a)); bx -= bw; if (bx > w * 0.36) { button(g, bx, 14, lab(a), a.primary !== undefined ? a.primary : i === 0, bw); bx -= 6; } else { bx += bw; say(`no room for the button "${lab(a)}" in "${title}"`); } });
      const room = Math.max(120, bx - P - 44);
      text(g, P + 40, 9, room, 14, h(c.object || scr.object_label || String(scr.object || 'Record').replace(/^Cases$/, 'Case')), 10, C.sub);
      text(g, P + 40, 22, room, 22, `<b>${h(fit(c.label || 'Record name', room, 15, true))}</b>`, 15);
      const F = list(c.fields).slice(0, Math.max(2, Math.floor((w - P * 2) / 100))), cw = (w - P * 2) / Math.max(F.length, 1);
      if (F.length < list(c.fields).length) say(`"${title}" shows ${F.length} of its ${c.fields.length} fields: keep the first ones that matter`);
      F.forEach((f, i) => { text(g, P + i * cw, 54, cw - 8, 14, h(fit(lab(f), cw - 10, 10)), 10, C.sub); bar(g, P + i * cw, 72, (cw - 16) * VARY[i % 6]); });
      hh = F.length ? 92 : 54;
      g.geo.h = hh;
    } else if (t === 'path') {
      const S = list(c.steps).length ? c.steps : ['New', 'Working', 'Closed'], cur = c.current === undefined ? 1 : c.current, mark = w > 520 ? `Mark ${/opportunit/i.test(scr.object || '') ? 'Stage' : 'Status'} as Complete` : '', mw = mark ? btnW(mark) : 0, pw = w - (mark ? mw + 10 : 0), sw = (pw - 8) / S.length;
      for (let i = S.length - 1; i >= 0; i--) box(p, x + i * sw, y, sw + 8, 24, `<b>${h(fit(lab(S[i]), sw - 20, 10, true))}</b>`, { shape: 'step', size: 8, fixedSize: '1', fillColor: i === cur ? C.deep : i < cur ? C.mid : C.bar, strokeColor: C.page, strokeWidth: 1.5, fontColor: i === cur ? '#ffffff' : C.ink, fontSize: 10, align: 'center' }, 'step');
      if (mark) button(p, x + w - mw, y, mark, false, mw);
      hh = 24;
    } else if (t === 'hero') {
      const g = box(p, x, y, w, 110, '', Object.assign(round(8), { fillColor: C.bar }), 'hero');
      text(g, 20, 18, w - 40, 24, `<b>${h(fit(title, w - 40, 17, true))}</b>`, 17);
      if (c.text) text(g, 20, 42, w - 40, 18, h(fit(c.text, w - 40)), 11, C.sub);
      if (list(c.actions).length) BODY.buttons(g, 20, 70, w - 40, c); else BODY.search(g, 20, 70, Math.min(320, w - 40), { label: c.search || 'Search' });
      hh = 110;
    } else if (t === 'buttons') hh = BODY.buttons(p, x, y, w, c);
    else {
      const custom = /^(lwc|custom)$/.test(t), g = flat ? p : box(p, x, y, w, 60, '', Object.assign(round(8), { strokeColor: custom ? C.edge : C.line }, custom ? { dashed: '1', dashPattern: '5 4' } : {}), t), ox = flat ? x : P, iw = flat ? w : w - P * 2;
      let cy = flat ? y : 0;
      if (t === 'tabs') {
        const T = (list(c.tabs).length ? c.tabs : ['Details', 'Related']).map((v) => (typeof v === 'string' ? { label: v } : v)), on = Math.min(c.activeTab || 0, T.length - 1);
        let tx = ox;
        T.forEach((v, i) => { const tw = wide(v.label) + 8; if (tx + tw > ox + iw + 6) { say(`no room for the tab "${v.label}": shorten the labels or widen the column`); return; } const b = spot(v.label, text(g, tx, cy + 6, tw, 24, i === on ? `<b>${h(v.label)}</b>` : h(v.label), 11, i === on ? C.ink : C.sub, { align: 'center' })); if (i === on) box(g, tx, cy + 30, tw, 3, '', { fillColor: C.deep }, 'on'); void b; tx += tw + 14; });
        box(g, flat ? x : 0, cy + 33, flat ? w : w, 1, '', { fillColor: C.line }, 'rule');
        cy += 46;
        const kids = list(T[on].components).length ? T[on].components : [{ type: 'fields' }];
        kids.forEach((k, i) => { cy += draw(k, g, ox, cy, iw, true) + (i < kids.length - 1 ? 16 : 0); });
      } else {
        const bare = flat && /^(fields|form|record-detail|feed|activity|knowledge|tiles|text|search|image)$/.test(t) && !c.label;
        if (!bare && title && !(/^(text|search|image|tiles|form)$/.test(t) && !c.label)) {
          if (flat) { text(g, ox, cy, iw, 16, `<b>${h(fit(title, iw - 4, 11, true))}</b>`); cy += 24; } else {
            const n = c.count !== undefined ? ` (${c.count})` : '', ic = box(g, P, 11, 20, 20, '', Object.assign(round(5), { fillColor: C.soft }), 'obj');
            pic(ic, MARK[t] || 'list', 4, 4, 12, C.glyph, 2.5);
            text(g, P + 28, 11, w - P * 2 - 30, 20, `<b>${h(fit(title + n, w - P * 2 - 32, 12, true))}</b>`, 12);
            cy = 42;
          }
        } else if (!flat) cy = P;
        cy += BODY[t](g, ox, cy, iw, c);
      }
      hh = flat ? cy - y : cy + P;
      if (!flat) { g.geo.h = Math.round(hh); g._card = true; }
      c._cell = flat ? null : g;
    }
    marker(c, flat ? x + w - 20 : x - 9, flat ? y - 4 : y - 9, p);
    return hh;
  }

  /* ---- screens ---- */
  const SEAM = 12, HEAD = 46;
  const count = (s) => Math.max(1, ...list(s.rows).map((r) => list(r.columns).length || 1));
  let X = 0;
  screens.forEach((s, i) => {
    scr = s;
    const dev = /^(mobile|modal|site)$/.test(s.device) ? s.device : 'desktop', phone = dev === 'mobile', modal = dev === 'modal', split = dev === 'desktop' && s.list ? 180 : 0;
    s.dev = dev;
    const W = s.w = s.width && s.width < 1300 && many ? s.width : phone ? 300 : modal ? 460 : (many ? 700 : 940) + (count(s) > 2 ? 120 : 0) + split;
    const out = links.filter((l) => String(l.from) === s.id), room = Math.max(90, ...out.map((l) => (l.label ? wide(l.label, 10) + 64 : 0)));
    s.x = X; X += W + (i < screens.length - 1 ? room : 0); s.gap = room;
    const f = s.frame = box('1', s.x, HEAD, W, 200, '', Object.assign(round(phone ? 22 : 10), { fillColor: modal ? C.line : C.page, strokeColor: C.edge, strokeWidth: 1.5, container: '1', collapsible: '0', recursiveResize: '0' }), 'screen_' + s.id);
    delete f.connectable;
    const what = { mobile: 'Mobile', modal: 'Modal window', site: 'Experience Cloud', desktop: 'Desktop' }[dev];
    text(f, 0, -HEAD, W, 38, `<font style="font-size:10px" color="${C.sub}">${h([many ? `Screen ${i + 1}` : '', what, s.template].filter(Boolean).join('  |  '))}</font><br><b>${h(fit(s.label || s.page || lab(s.object) || 'Screen', W - 4, 15, true))}</b>`, 15, C.ink, { sfdCap: '1' });
    let y = 0, x0 = 0;
    if (modal) {
      const m = s.modal = box(f, 24, 40, W - 48, 100, '', Object.assign(round(10), { strokeColor: C.edge }), 'modal');
      text(m, 16, 0, W - 110, 44, `<b>${h(fit(s.heading || s.label || 'New record', W - 120, 14, true))}</b>`, 14); pic(m, 'close', W - 80, 15, 14);
      box(m, 0, 44, W - 48, 1, '', { fillColor: C.line }, 'rule');
      let my = 58;
      list(s.rows).flatMap((r) => list(r.columns).length ? r.columns.flatMap((c) => list(c.components)) : list(r.components)).forEach((c) => { my += draw(c, m, 18, my, W - 84, true) + 14; });
      box(m, 0, my, W - 48, 1, '', { fillColor: C.line }, 'rule');
      const acts = list(s.actions).length ? s.actions : ['Cancel', 'Save']; let bx = W - 48 - 16;
      acts.map((a, k) => [a, k]).reverse().forEach(([a, k]) => { const bw = btnW(lab(a)); bx -= bw; button(m, bx, my + 12, lab(a), k === acts.length - 1, bw); bx -= 8; });
      m.geo.h = my + 48; s.h = m.geo.h + 80;
      return;
    }
    // the global header and the navigation bar, as on every Salesforce page
    const headBar = (hh) => { box(f, 1, 1, W - 2, hh, '', round(phone ? 21 : 9), 'header'); box(f, 1, hh / 2, W - 2, hh / 2, '', {}, 'header'); };
    if (s.chrome === false) y = 0;
    else if (dev === 'site') {
      headBar(40); box(f, 14, 11, 54, 18, 'Logo', Object.assign(round(4), { fillColor: C.bar, fontSize: 10, fontColor: C.sub, align: 'center' }), 'logo');
      let tx = 86; list(s.tabs).forEach((t, k) => { const tw = wide(t) + 8, on = k === (s.activeTab || 0); if (tx + tw > W - 110) return; spot(t, text(f, tx, 8, tw, 24, on ? `<b>${h(t)}</b>` : h(t), 11, on ? C.ink : C.sub, { align: 'center' })); if (on) box(f, tx, 37, tw, 3, '', { fillColor: C.deep }, 'on'); tx += tw + 12; });
      const u = s.user === false ? 'Log In' : 'My Account'; button(f, W - btnW(u) - 14, 8, u, false); y = 40; box(f, 1, y, W - 2, 1, '', { fillColor: C.line }, 'rule');
    } else {
      headBar(phone ? 44 : 34);
      const cloud = resolveIcon('utility/salesforce1');
      if (cloud) box(f, 14, phone ? 12 : 6, 26, 22, '', { shape: 'image', whiteSpace: undefined, html: undefined, fillColor: undefined, strokeColor: undefined, imageAspect: '1', image: styleImage('data:image/svg+xml;base64,' + Buffer.from(Buffer.from(cloud.entry.uri.split('base64,')[1], 'base64').toString('utf8').replace('fill="#747474"', `fill="${C.edge}"`)).toString('base64')) }, 'cloud');
      if (phone) text(f, 50, 12, W - 110, 22, `<b>${h(fit(s.app || 'Salesforce', W - 114, 12, true))}</b>`, 12);
      else BODY.search(f, W / 2 - 110, 5, 220, { label: 'Search' });
      box(f, W - 36, phone ? 12 : 7, 22, 22, '', { ellipse: '', fillColor: C.mid }, 'user');
      (phone ? ['bell'] : ['bell', 'gear', 'help']).forEach((g, k) => pic(f, g, W - 62 - k * 24, phone ? 15 : 10, 15));
      y = phone ? 44 : 34;
      if (!phone) {
        box(f, 1, y, W - 2, 30, '', {}, 'nav');
        box(f, 14, y + 8, 14, 14, '', { shape: 'image', whiteSpace: undefined, html: undefined, fillColor: undefined, strokeColor: undefined, image: 'data:image/svg+xml,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${C.glyph}">${[3, 12, 21].flatMap((a) => [3, 12, 21].map((b) => `<circle cx="${a}" cy="${b}" r="2.6"/>`)).join('')}</svg>`).toString('base64') }, 'apps');
        const app = s.app || 'Salesforce', aw = wide(app, 13) + 10; text(f, 38, y, aw, 30, `<b>${h(app)}</b>`, 13);
        let tx = 38 + aw + 14;
        // a console has a menu for the object and a tab for each open record; other apps have their navigation items
        const console_ = !!(s.records || s.list || /console/i.test(app)), open = console_ ? (s.records ? list(s.records).map((r) => r.label || r.id) : list(s.rows).flatMap((r) => (list(r.columns).length ? r.columns : [r]).flatMap((c) => list(c.components))).filter((c) => c.type === 'highlights').map((c) => s.tab || c.label || 'Record')).map((t) => fit(lab(t), 150, 11, true)) : [];
        if (console_) {
          const o = s.object || 'Cases', ow = wide(o) + 44; box(f, tx - 8, y, 1, 30, '', { fillColor: C.line }, 'rule');
          spot(o, text(f, tx + 4, y, ow - 24, 28, open.length ? h(o) : `<b>${h(o)}</b>`, 11, open.length ? C.sub : C.ink)); pic(f, 'down', tx + ow - 26, y + 9, 12);
          if (!open.length) box(f, tx - 7, y + 27, ow, 3, '', { fillColor: C.deep }, 'on');
          tx += ow; box(f, tx - 8, y, 1, 30, '', { fillColor: C.line }, 'rule');
        }
        const tabs = console_ ? open : list(s.tabs).length ? s.tabs : [s.object || 'Home'];
        if (console_ && list(s.tabs).length) say(`the console shows open records as tabs, so "tabs" (${s.tabs.map(lab).join(', ')}) is not drawn`);
        tabs.forEach((t, k) => { const tw = wide(lab(t)) + 10, on = k === (s.activeTab || 0); if (tx + tw > W - 10) { say(`no room for the tab "${lab(t)}" in the navigation of "${s.label || s.id}"`); return; } spot(lab(t), text(f, tx, y, tw, 28, on ? `<b>${h(lab(t))}</b>` : h(lab(t)), 11, on ? C.ink : C.sub, { align: 'center' })); if (on) box(f, tx, y + 27, tw, 3, '', { fillColor: C.deep }, 'on'); tx += tw + 12; });
        y += 30;
      }
      box(f, 1, y, W - 2, 1, '', { fillColor: C.line }, 'rule');
    }
    const top = y + 1;
    if (split) {
      const L = s.list, items = list(L.items).length ? L.items : [{}, {}, {}, {}];
      s.split = box(f, 1, top, split, 100, '', {}, 'split'); x0 = split;
      text(s.split, 12, 8, split - 20, 18, `<b>${h(fit(L.label || 'Recently Viewed', split - 24, 12, true))}</b>`, 12);
      items.slice(0, 7).forEach((it, k) => { const iy = 36 + k * 44; const r = box(s.split, 0, iy, split - 1, 43, '', { fillColor: k ? C.card : C.page }, 'row'); if (!k) box(r, 0, 0, 3, 43, '', { fillColor: C.deep }, 'on'); if (it.id || it.title) spot(it.id || it.title, r); bar(r, 14, 10, (split - 30) * VARY[(k + 1) % 6], 7, C.mid); bar(r, 14, 25, (split - 30) * VARY[(k + 3) % 6], 6); });
      box(s.split, split - 1, 0, 1, 100, '', { fillColor: C.line }, 'rule')._stretch = true;
    }
    y = top + 14;
    if (s.heading) { text(f, x0 + 16, y - 2, W - x0 - 32, 22, `<b>${h(fit(s.heading, W - x0 - 34, 15, true))}</b>`, 15); y += 28; }
    list(s.rows).forEach((r) => {
      const cols = phone ? [{ components: (list(r.columns).length ? r.columns : [r]).flatMap((c) => list(c.components)) }] : list(r.columns).length ? r.columns : [r];
      // regions of the standard templates: 25 / 50 / 25, or two thirds and a sidebar
      regions(cols, s.template);
      const sum = cols.reduce((a, c) => a + (c.width || 1), 0), M = phone ? 12 : 14, tw = W - x0 - M * 2 - (cols.length - 1) * SEAM;
      let x = x0 + M, low = y; const ends = [];
      cols.forEach((c) => {
        const w = tw * (c.width || 1) / sum; let cy = y, last = null;
        list(c.components).forEach((k) => { cy += draw(k, f, x, cy, w, false) + SEAM; last = k._cell || null; delete k._cell; });
        ends.push([last, cy - SEAM]); low = Math.max(low, cy); x += w + SEAM;
      });
      for (const [cell, end] of ends) if (cell && cols.length > 1) cell.geo.h += Math.round(low - SEAM - end); // the columns of a row end level
      y = low;
    });
    s.bar = !phone && list(s.utility).length ? 28 : phone && s.chrome !== false ? 40 : 0;
    s.h = Math.max(phone ? 480 : 300, y + 2 + s.bar);
  });
  const H = Math.max(...screens.map((s) => s.h));
  for (const s of screens) {
    s.frame.geo.h = H; scr = s;
    if (s.modal) s.modal.geo.y = Math.round((H - s.modal.geo.h) / 2);
    if (s.split) { const hh = H - s.split.geo.y - (s.bar || 0) - 1; s.split.geo.h = hh; for (const c of d.cells) if (c._stretch && c.parent === s.split.id) { c.geo.h = hh; delete c._stretch; } }
    if (s.bar) {
      const phone = s.dev === 'mobile', b = box(s.frame, 1, H - s.bar - 1, s.w - 2, s.bar, '', round(phone ? 21 : 9), 'utility'), L = phone ? list(s.tabs).slice(0, 4).map(lab) : s.utility;
      box(b, 0, 0, s.w - 2, s.bar / 2, '', {}, 'utility'); box(b, 0, 0, s.w - 2, 1, '', { fillColor: C.line }, 'rule');
      if (phone) (L.length ? L : ['Home', 'Menu']).forEach((t, i, a) => { const cw = (s.w - 2) / a.length, on = i === (s.activeTab || 0); spot(t, text(b, i * cw, 6, cw, 28, on ? `<b>${h(fit(t, cw - 6, 10, true))}</b>` : h(fit(t, cw - 6, 10)), 10, on ? C.ink : C.sub, { align: 'center' })); });
      else { let ux = 14; L.forEach((u) => { const uw = wide(lab(u), 10) + 26; if (ux + uw > s.w) return; pic(b, GLYPH[u.icon] ? u.icon : 'note', ux, 8, 12); spot(lab(u), text(b, ux + 16, 4, uw - 18, 20, h(lab(u)), 10)); ux += uw + 8; }); }
    }
  }

  /* ---- click paths: from the control to the screen it opens ---- */
  const used = new Map(); let under = 0;
  const at = new Map(d.cells.map((c) => [c.id, c]));
  const within = (c, id) => { let p = c, n = 0; while (p && n++ < 20) { if (p.id === id) return true; p = at.get(p.parent); } return false; };
  for (const l of links) {
    const a = screens.findIndex((s) => s.id === String(l.from)), b = screens.findIndex((s) => s.id === String(l.to)), S = screens[a], T = screens[b];
    const from = S.spots.get(lab(l.on).toLowerCase());
    if (l.on && !from) d.warnings.push(`the click path ${l.from} -> ${l.to} starts at "${lab(l.on)}", which is not on that screen: use the exact name of a button, tab, field or list row`);
    const cell = from || S.frame, q = d.abs(cell), parts = d.cells.filter((c) => c.vertex && c !== cell && within(c, S.frame.id) && !within(cell, c.id) && !within(c, cell.id)).map((c) => d.abs(c));
    const free = (y, x) => !parts.some((r) => r.h < 60 && r.x + r.w > x + 1 && y > r.y - 2 && y < r.y + r.h + 2);
    let y = q.y + q.h / 2, exit = { fx: 1, fy: 0.5 }; const pts = [];
    if (from && !free(y, q.x + q.w)) for (let k = 6; k <= 26; k += 2) if (free(q.y + q.h + k, q.x + q.w / 2) || k === 26) { y = q.y + q.h + Math.min(k, 26); if (k === 26) y = q.y + q.h + 8; exit = { fx: 0.5, fy: 1 }; pts.push({ x: q.x + q.w / 2, y }); break; }
    if (!from) y = HEAD + H / 2;
    const n = used.get(a) || 0; used.set(a, n + 1);
    const style = { edgeStyle: 'orthogonalEdgeStyle', strokeColor: C.accent, strokeWidth: 1.5, startArrow: 'oval', startFill: '1', startSize: 5, sfdKeep: '1' };
    let entry, pillAt;
    if (b === a + 1) { entry = { fx: 0, fy: (y - HEAD) / H }; pillAt = [S.x + S.w + S.gap / 2 - 4, y]; } else if (from && !parts.some((r) => r.h < 60 && r.y >= q.y + q.h && r.x < q.x + q.w / 2 + 3 && r.x + r.w > q.x + q.w / 2 - 3 && r.w < S.w * 0.8)) { // nothing below the control: straight down, then across
      const ly = HEAD + H + 26 + under++ * 26, sx = q.x + q.w / 2, tx = T.x + T.w / 2;
      pts.length = 0; pts.push({ x: sx, y: ly }, { x: tx, y: ly }); exit = { fx: 0.5, fy: 1 }; entry = { fx: 0.5, fy: 1 }; pillAt = [(sx + tx) / 2, ly];
    } else {
      const gx = S.x + S.w + 22 + n * 14, ly = HEAD + H + 26 + under++ * 26, tx = T.x + T.w / 2;
      pts.push({ x: gx, y }, { x: gx, y: ly }, { x: tx, y: ly }); entry = { fx: 0.5, fy: 1 }; pillAt = [(gx + tx) / 2, ly];
    }
    const e = d.edge({ id: d.uid(`path_${S.id}_${T.id}`), source: cell.id, target: T.frame.id, points: pts, exit, entry, style, tooltip: l.note });
    if (l.label) { const pw = wide(l.label, 10) + 20; d.node({ id: d.uid('pill'), x: Math.round(pillAt[0] - pw / 2), y: Math.round(pillAt[1] - 11), w: pw, h: 22, value: `<b>${h(l.label)}</b>`, connectable: '0', style: { ...round(11), fillColor: '#ffffff', strokeColor: C.accent, strokeWidth: 1.2, fontFamily: SANS, fontSize: 10, fontColor: C.accent, align: 'center', verticalAlign: 'middle', whiteSpace: undefined, sfdLabelOf: e.id } }); }
  }

  /* ---- notes: cards of one size, beside a single screen or below several ---- */
  if (notes.length) {
    const total = X, N = notes.length, G = 14, beside = !many, bottom = HEAD + H + (under ? 40 + under * 26 : 26);
    // the same card as a persona: title, subtitle, then a section each for data, rule and audience
    const parts = (n) => [['Data', n.data], ['Rule', n.rule], ['Shown to', n.audience]].filter((v) => v[1]).map(([k, v]) => `<font style="font-size:10px" color="#5c5c5c"><b>${k}</b></font><br><div style="margin-top:4px">${h(v)}</div>`);
    const val = (n) => `<b>${h(n.title)}</b><br><font style="font-size:12px" color="#36425c">${h(n.text || '')}</font>`, tall = (v, size, w) => measure(v, { fontFamily: SANS, fontSize: size, whiteSpace: 'wrap', align: 'left' }, w).h;
    const stack = (n, w) => { const v = parts(n); return secStack(w, 46, tall(val(n), 13, w - 58), v.length, (i, r) => tall(v[i], 12, r), MADE[n.type] ? 28 : 0); };
    const size = (w) => up10(Math.max(...notes.map((n) => Math.max(64, stack(n, w).h))));
    let cols = 1, w = 310, x0 = X + 30, y0 = HEAD, hh;
    if (beside) { hh = size(w); while (cols < 3 && Math.ceil(N / cols) * (hh + G) - G > H + 60) cols++; const r = Math.ceil(N / cols), free = (H - (r - 1) * G) / r; if (free > hh && free < hh * 1.2) hh = Math.floor(free); text('1', x0, 0, w, 38, '<b>Notes</b>', 15); } else {
      const most = Math.max(1, Math.floor((total + G) / (270 + G))); cols = Math.min(N, most);
      for (let c = most; c >= Math.max(1, Math.ceil(total / 560)); c--) if (N % c === 0) { cols = c; break; }
      x0 = 0; w = (total - (cols - 1) * G) / cols; y0 = bottom + 32; text('1', 0, bottom, total, 24, '<b>Notes</b>', 15); hh = size(w);
    }
    notes.forEach((n, i) => {
      const m = MADE[n.type], c = box('1', x0 + (i % cols) * (w + G), y0 + Math.floor(i / cols) * (hh + G), w, hh, '', Object.assign(round(8), { strokeColor: '#b9d6f2', strokeWidth: 1.2, sfdSec: '1', sfdCol: '1', container: '1', collapsible: '0', recursiveResize: '0' }), 'note');
      delete c.connectable;
      box(c, 12, 11, 24, 24, `<b>${i + 1}</b>`, { ellipse: '', fillColor: C.accent, fontColor: '#ffffff', fontSize: 11, align: 'center', whiteSpace: undefined }, 'no');
      const L = stack(n, Math.round(w)), words = { part: '1', whiteSpace: 'wrap', verticalAlign: 'top' };
      text(c, 46, 11, L.w, tall(val(n), 13, L.w), val(n), 13, C.ink, Object.assign({ sfdSp: 'name' }, words));
      parts(n).forEach((v, k) => { const q = L.cells[k]; box(c, q.rule.x, q.rule.y, q.rule.w, 1, '', { fillColor: '#d5dbe6', part: '1', sfdSp: 'rule' }, 'note_rule'); text(c, q.text.x, q.text.y, q.text.w, q.text.h, v, 12, C.ink, Object.assign({ sfdSp: 'sec' }, words)); });
      if (m) box(c, 46, hh - 30, wide(m[0], 10) + 18, 20, `<b>${m[0]}</b>`, Object.assign(round(4), { sfdSp: 'chip', part: '1', sfdBadge: '1', sfdBadgePos: 'bl', fillColor: solid(m[1]), fontColor: '#ffffff', fontSize: 10, align: 'center', whiteSpace: undefined }), 'made');
      delete n.screen;
    });
    if (N > 10) d.warnings.push(`${N} notes: keep the ones that settle a question (4 to 8 reads best)`);
    for (const k of Object.keys(MADE)) if (notes.some((n) => n.type === k)) d.legendExtra.push({ swatch: { style: { fillColor: solid(MADE[k][1]), strokeColor: solid(MADE[k][1]), strokeWidth: 1 } }, label: (spec.legendLabels && spec.legendLabels[k]) || { standard: 'Standard component', config: 'Configured, no code', custom: 'Custom build' }[k] });
  }
  if (links.length) d.legendExtra.push({ line: 'x', style: { strokeColor: C.accent, strokeWidth: 1.5, endArrow: 'block', endFill: '1' }, label: 'Click path' });
  for (const c of d.cells) { delete c._card; delete c._stretch; for (const k of Object.keys(c.style)) if (c.style[k] === undefined) delete c.style[k]; }
  return [finishPage(d)];
}

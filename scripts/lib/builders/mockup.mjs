// mockup.mjs — high-fidelity Lightning page mockups in the Salesforce Cosmos look (SLDS 2): a record page, or a whole
// Service Console with split view, workspace tabs, path, case feed, Knowledge, Agentforce panel and utility bar.
// Everything sits on one page. A state that starts hidden (another tab, another case, a panel) is a group with
// visible="0", and what you click carries a draw.io custom action that shows and hides those groups. The clicks are
// worked out from the spec, so an author never writes one.
import { Diagram, finishPage, measure, h, up10, textWidth, resolveIcon, styleImage, GOLDEN, LOOK } from '../dsl.mjs';

const SANS = GOLDEN.sans;
// Colours, radii and sizes follow the Cosmos theme of SLDS 2.
const C = { page: '#f3f3f3', card: '#ffffff', line: '#c9c9c9', soft: '#e5e5e5', edge: '#5c5c5c', ink: '#2e2e2e', sub: '#5c5c5c', head: '#03234d', link: '#0250d9', brand: '#066afe', tint: '#edf4ff', done: '#acf3e4', doneInk: '#056764', dark: '#032d60', warn: '#f9e3b6', warnInk: '#6f3400', bad: '#fddde3', badInk: '#8a033e' };
const TONE = { success: [C.done, C.doneInk], warning: [C.warn, C.warnInk], error: [C.bad, C.badInk], info: ['#d6e6ff', C.dark], neutral: [C.soft, C.ink] };
const TYPE_ICON = { 'record-detail': 'standard/record', fields: 'standard/record', form: 'standard/record', 'related-list': 'generic/list_checks', 'related-lists': 'generic/list_checks', list: 'generic/list_checks', chart: 'standard/report', kpi: 'standard/report', feed: 'standard/question_feed', activity: 'standard/event', milestones: 'standard/entity', flow: 'standard/flow', lwc: 'standard/custom', custom: 'standard/custom', agent: 'standard/agent_astro', knowledge: 'standard/knowledge', search: 'generic/search' };
const TYPE_TAG = { highlights: 'Record', 'record-detail': 'Details', fields: 'Details', 'related-list': 'Related List', 'related-lists': 'Related Lists', chart: 'Report Chart', feed: 'Feed', activity: 'Activity', milestones: 'Milestones', flow: 'Screen Flow', lwc: 'Custom Component', custom: 'Custom Component', agent: 'Agentforce', knowledge: 'Knowledge', list: 'List View', text: 'Rich Text', kpi: 'Metrics', form: 'Form', image: 'Image', map: 'Map', search: 'Search' };
// Small line glyphs (24 x 24), a few hundred bytes each: the full icons are kept for objects.
export const GLYPH = {
  bars: '<path d="M5 20V11M12 20V4M19 20v-6"/>', list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  case: '<path d="M3 8h18v12H3zM9 8V4h6v4M3 13h18"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>', down: '<path d="M6 9l6 6 6-6"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4"/>', star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>', help: '<path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.5v.5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>', sparkle: '<path d="M10 4l1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8zM18.5 3v4M16.5 5h4M18.5 16v4M16.5 18h4"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H4zM17 14h3v5h-3zM20 19c0 2-3 2.5-6 2.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  note: '<path d="M5 3h14v12l-6 6H5zM13 21v-6h6M8 8h8M8 12h5"/>', bolt: '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>', refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>', mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>', pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', check: '<path d="M5 13l4.5 4.5L19 7"/>',
};
const GREY = '#747474'; // readable on white and in dark mode
export const glyph = (name, color = GREY, sw = 2) => 'data:image/svg+xml,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round">${(GLYPH[name] || GLYPH.info)}</svg>`).toString('base64');
const font = (t, size, color, bold) => `<font style="font-size:${size}px" color="${color}">${bold ? '<b>' + t + '</b>' : t}</font>`;
const label = (v) => (v && typeof v === 'object' ? v.label : v);
const isStatus = (f) => /^status$/i.test(String(label(f) || ''));
const initials = (s) => String(s || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export function ell(text, w, size, bold) {
  let t = String(text === undefined || text === null ? '' : text);
  if (textWidth(t, size, !!bold, SANS) <= w) return t;
  while (t.length > 1 && textWidth(t + '…', size, !!bold, SANS) > w) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

// A wireframe spec with "screens" draws one of them here: the one named by "screen", else the first full page.
// Columns without a width take the regions of the standard templates: 25 / 50 / 25, or two thirds and a sidebar.
export function regions(cols, template) {
  if (cols.length < 2 || cols.some((c) => c.width)) return;
  const std = cols.length === 3 ? [1, 2, 1] : cols.length === 2 && !/equal/i.test(template || '') ? (/left/i.test(template || '') ? [1, 2] : [2, 1]) : null;
  if (std) cols.forEach((c, i) => { c.width = std[i]; });
}
export function pickScreen(spec) {
  const all = Array.isArray(spec.screens) ? spec.screens : [];
  const one = !spec.rows && all.length ? all.find((s) => String(s.id) === String(spec.screen)) || all.find((s) => s.device !== 'modal') || all[0] : null;
  if (one) for (const r of one.rows || []) regions(r.columns || [], one.template);
  return one ? Object.assign({}, spec, one, { id: undefined, label: undefined, title: spec.title, type: spec.type, width: undefined }) : spec;
}

export function build(spec, ctx) {
  spec = pickScreen(spec);
  const d = new Diagram(spec, ctx);
  d.ownLook = true; // the page keeps the colours of the Salesforce app
  const mobile = (spec.device || 'desktop') === 'mobile';
  const consoleApp = !mobile && !!(spec.records || spec.list || spec.utility);
  const W = spec.width || (mobile ? 380 : consoleApp ? 1440 : 1200);
  const PAD = mobile ? 10 : 12, GAP = 12;
  const notes = [], later = [], sets = {}, toasts = new Map();

  /* ---- drawing helpers: every cell is a child of the frame, never a connector target ---- */
  const box = (p, x, y, w, hh, value, style, o = {}) => {
    const c = d.node({ id: d.uid(o.id || 'm'), x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(hh), value: value || '', parent: p.id, connectable: '0', hidden: o.hidden, tooltip: o.tip, style: Object.assign({ fillColor: C.card, strokeColor: 'none', fontFamily: SANS, fontColor: C.ink, fontSize: 13, align: 'left', spacing: 0 }, style) });
    if (o.on) c._on = o.on;
    return c;
  };
  const group = (p, x, y, w, hh, o) => box(p, x, y, w, hh, '', { group: '', fillColor: 'none' }, o);
  const text = (p, x, y, w, hh, value, size = 13, color = C.ink, style = {}, o) => box(p, x, y, w, hh, value, Object.assign({ fillColor: 'none', fontSize: size, fontColor: color, verticalAlign: 'middle' }, style), o);
  const line = (p, x, y, w, color = C.soft) => box(p, x, y, w, 1, '', { fillColor: color });
  const img = (p, x, y, s, image, o) => box(p, x, y, s, s, '', { shape: 'image', whiteSpace: undefined, fillColor: undefined, strokeColor: undefined, fontFamily: undefined, fontColor: undefined, fontSize: undefined, align: undefined, spacing: undefined, imageAspect: '1', image, pointerEvents: '0' }, o);
  const icon = (p, key, x, y, s) => { if (key && resolveIcon(key)) { const c = d.icon(key, x, y, s, p.id, d.uid('i'), true); return c; } return null; };
  const round = (r) => ({ rounded: '1', arcSize: r * 2, absoluteArcSize: '1' });
  const pill = (p, x, y, w, hh, value, style, o) => box(p, x, y, w, hh, value, Object.assign(round(hh / 2), { align: 'center' }, style), o);
  const wrapH = (t, size, w) => Math.ceil(measure(t, { fontSize: size, fontFamily: SANS, whiteSpace: 'wrap', align: 'left' }, w - 4).h);
  const btnW = (t, size = 13) => up10(textWidth(t, size, true, SANS) + 32);
  const button = (p, x, y, t, o = {}) => pill(p, x, y, o.w || btnW(t), o.h || 32, `<b>${h(t)}</b>`, { fillColor: o.brand ? C.brand : C.card, strokeColor: o.brand ? C.brand : C.edge, fontColor: o.brand ? '#ffffff' : C.link }, o);
  const round1 = (p, x, y, name, o = {}) => { const b = pill(p, x, y, o.s || 28, o.s || 28, '', { fillColor: C.card, strokeColor: C.edge }, o); const g = (o.s || 28) - 14; img(b, 7, 7, g, glyph(name, C.brand, 2.5)); return b; };
  // buttons that share one outline, as in a page header; returns the left edge
  function joined(p, right, y, labels, on) {
    const ws = labels.map((l) => (l === '▾' ? 34 : btnW(l) - 6)), w = ws.reduce((a, b) => a + b, 0);
    const x = right - w, bar = pill(p, x, y, w, 32, '', { strokeColor: C.edge });
    let bx = 0;
    labels.forEach((l, i) => { const c = box(bar, bx, 0, ws[i], 32, l === '▾' ? '' : `<b>${h(l)}</b>`, { shape: 'partialRectangle', top: '0', left: '0', bottom: '0', right: i < labels.length - 1 ? '1' : '0', strokeColor: C.edge, fillColor: 'none', fontColor: C.link, align: 'center' }, { on: on && on(l, i) }); if (l === '▾') img(c, 10, 9, 14, glyph('down', C.brand, 3)); bx += ws[i]; });
    return x;
  }
  const badge = (p, x, y, t, tone) => { const [f, ink] = TONE[tone] || TONE.neutral, w = Math.ceil(textWidth(t, 11, true, SANS)) + 16; return box(p, x, y, w, 20, `<b>${h(t)}</b>`, Object.assign(round(4), { fillColor: f, fontColor: ink, fontSize: 11, align: 'center' })); };
  const stencil = (p, x, y, w, hh = 8) => box(p, x, y, Math.max(8, w), hh, '', Object.assign(round(hh / 2), { fillColor: C.soft }));

  /* ---- states: a set holds one group of cells per key; showing a key hides the others ---- */
  // (each set and each key is a draw.io tag, so a link names two tags and not every cell)
  const reg = (set, key, cell) => { const s = (sets[set] = sets[set] || { tag: 's' + (Object.keys(sets).length + 1), keys: [] }); if (!s.keys.includes(key)) s.keys.push(key); cell.data = { tags: `${s.tag} ${s.tag}-${s.keys.indexOf(key)}` }; return cell; };
  const pick = (set, key) => { const s = sets[set]; return s ? { hide: ['#' + s.tag], show: s.keys.includes(key) ? [`#${s.tag}-${s.keys.indexOf(key)}`] : [] } : {}; };
  // cells that show the same text in different states: editing one of them edits them all
  const same = (key, c) => { c.style.sfdSame = key; return c; };
  // the same for a value of one record that stands in several places (case number, subject, contact, priority)
  const twin = (r, v, c) => { if (r && v && !c.style.sfdSame) c.style.sfdSame = `${r.key}=${v}`; return c; };
  const block = (c) => { c.style.sfdBlock = '1'; return c; }; // a part of the page that Highlight can put in the light
  const toast = (t) => { if (!toasts.has(t)) toasts.set(t, d.uid('toast')); return toasts.get(t); };
  // steps(...parts): parts are { hide, show, toggle } lists of ids and #tags, or { toast: id }
  const steps = (...parts) => {
    const hide = parts.flatMap((p) => p.hide || []), show = parts.flatMap((p) => p.show || []), tog = parts.flatMap((p) => p.toggle || []), t = parts.map((p) => p.toast).filter(Boolean)[0];
    const out = [];
    const add = (k, list) => {
      const tags = list.filter((i) => i[0] === '#').map((i) => i.slice(1)), cells = list.filter((i) => i[0] !== '#');
      if (list.length) out.push(Object.assign({ [k]: Object.assign({}, cells.length ? { cells } : {}, tags.length ? { tags } : {}, tags.length > 1 ? { tagsMatch: 'or' } : {}) }, out.length ? { immediate: true } : {}));
    };
    add('hide', hide.concat(t ? ['#toast'] : []));
    add('show', show.concat(t || []));
    add('toggle', tog);
    if (t) out.push({ wait: 2600 }, { hide: { cells: [t] }, immediate: true });
    return out;
  };

  /* ---- records: the main one comes from "rows", more from "records" ---- */
  const all = (rows) => (rows || []).flatMap((r) => (r.columns || [r]).flatMap((c) => c.components || []));
  const deep = (cs) => cs.flatMap((c) => [c].concat(deep((c.components || []).concat((c.tabs || []).flatMap((t) => (t && t.components) || [])))));
  const records = (spec.records && spec.records.length ? spec.records : [{ id: 'main', rows: spec.rows }]).map((r, i) => {
    const path = deep(all(r.rows)).find((c) => c.type === 'path');
    const st = path ? path.steps || ['New', 'Working', 'Escalated', 'Closed'] : null;
    return Object.assign({}, r, { key: String(r.id || 'record' + (i + 1)), steps: st, cur: path ? Math.min(path.current === undefined ? 1 : path.current, st.length - 1) : 0, status: [] });
  });
  const byKey = new Map(records.map((r) => [r.key, r]));
  let rec = records[0];
  // one cell per status the record can still reach; they all change together with the path
  function statusCells(r, draw) { for (let k = r.cur; k < r.steps.length; k++) same(`${r.key}-s${k}`, reg('status ' + r.key, k, draw(r.steps[k], k, k !== r.cur))); }
  const setStatus = (r, k) => pick('status ' + r.key, k);

  /* ---- frame, global header and navigation ---- */
  const frame = box({ id: '1' }, 0, 0, W, 100, '', Object.assign(round(12), { strokeColor: C.line, container: '1', collapsible: '0', recursiveResize: '0', sfdMock: '1' }), { id: 'frame' });
  let y = 0, listW = 0;
  const popups = []; // [set key, x, y, w, spec, anchor bottom?]
  const popup = (key) => () => { const own = pick('popup', key).show; return steps({ hide: popups.filter((q) => q[0] !== key).concat(spec.agentforce && key !== 'agent' ? [['agent']] : []).flatMap((q) => pick('popup', q[0]).show) }, { toggle: own }); };
  const chrome = spec.chrome !== false;
  if (chrome) {
    const cloud = resolveIcon('utility/salesforce1');
    if (cloud) img(frame, 14, 6, 38, styleImage('data:image/svg+xml;base64,' + Buffer.from(Buffer.from(cloud.entry.uri.split('base64,')[1], 'base64').toString('utf8').replace('fill="#747474"', 'fill="#00a1e0"')).toString('base64')));
    if (!mobile) { const s = block(pill(frame, W / 2 - 200, 9, 400, 32, h('Search...'), { strokeColor: C.edge, align: 'left', spacingLeft: 38, fontColor: C.sub })); img(s, 14, 8, 16, glyph('search')); }
    let ix = W - 46;
    block(pill(frame, ix, 9, 32, 32, `<b>${h(initials(spec.user || 'Service Agent'))}</b>`, { fillColor: '#107cad', fontColor: '#ffffff', fontSize: 12 }));
    const tools = mobile ? ['bell'] : ['bell', 'gear', 'help', ...(spec.agentforce ? ['sparkle'] : []), 'plus', 'star'];
    for (const t of tools) {
      ix -= 36;
      const key = t === 'bell' && spec.notifications ? 'bell' : t === 'sparkle' ? 'agent' : null;
      const b = block(pill(frame, ix, 9, 32, 32, '', { fillColor: t === 'sparkle' ? C.tint : C.card }, { on: key && popup(key), tip: { bell: 'Notifications', gear: 'Setup', help: 'Salesforce Help', sparkle: 'Agentforce', plus: 'Global Actions', star: 'Favorites' }[t] }));
      img(b, 7, 7, 18, glyph(t, t === 'sparkle' ? C.brand : GREY));
      if (key === 'bell') { pill(b, 17, 1, 15, 15, `<b>${spec.notifications.length}</b>`, { fillColor: '#b60554', fontColor: '#ffffff', fontSize: 10 }); popups.push(['bell', W - 372, 48, 340, { title: 'Notifications', items: spec.notifications }]); }
    }
    y = 50;
    if (!mobile) {
      const launch = block(box(frame, 10, y + 4, 32, 32, '', {}, { on: spec.apps && popup('apps'), tip: 'App Launcher' }));
      img(launch, 7, 7, 18, 'data:image/svg+xml,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${C.sub}">${[3, 12, 21].flatMap((a) => [3, 12, 21].map((b) => `<circle cx="${a}" cy="${b}" r="2.5"/>`)).join('')}</svg>`).toString('base64'));
      if (spec.apps) popups.push(['apps', 10, y + 42, 300, { title: 'App Launcher', items: spec.apps }]);
      const app = spec.app || 'Salesforce', aw = Math.ceil(textWidth(app, 18, false, SANS)) + 12;
      text(frame, 50, y, aw, 40, h(app), 18, C.head);
      let tx = 50 + aw + 14;
      if (consoleApp) {
        const ow = 120, o = block(box(frame, tx, y, ow, 40, `<b>${h(spec.object || 'Cases')}</b>`, { shape: 'partialRectangle', top: '0', bottom: '0', left: '1', right: '1', strokeColor: C.line, spacingLeft: 14, fontColor: C.sub }));
        img(o, ow - 26, 13, 14, glyph('down', GREY, 2.5));
        tx += ow;
        const tw = Math.min(200, (W - tx - 20) / records.length);
        // the plain tab is always there; the open record draws its active tab on top
        records.forEach((r, i) => { r.tab = [tx + i * tw, tw]; workTab(frame, r, false); });
      } else (spec.tabs || []).forEach((t, i) => {
        const on = i === (spec.activeTab || 0), tw = Math.ceil(textWidth(t, 13, true, SANS)) + 28;
        text(frame, tx, y, tw, 40, `<b>${h(t)}</b>`, 13, on ? '#022ac0' : C.sub, { align: 'center' });
        if (on) box(frame, tx, y + 37, tw, 3, '', { fillColor: C.link });
        tx += tw;
      });
      y += 40;
    }
  }
  function workTab(p, r, on) {
    const [tx, tw] = r.tab, hl = deep(all(r.rows)).find((c) => c.type === 'highlights') || {}, no = (hl.fields || []).find((f) => f && f.value && /number$/i.test(f.label || ''));
    const name = r.label || (no && no.value) || hl.label || spec.object || 'Case';
    const c = block(box(p, tx, 50, tw, 40, `<b>${h(ell(name, tw - 74, 13, true))}</b>`, { shape: 'partialRectangle', top: '0', bottom: '0', left: '0', right: '1', strokeColor: C.line, fillColor: on ? C.tint : C.card, fontColor: on ? C.head : C.sub, spacingLeft: 40, sfdSame: `${r.key}=${name}` }, { on: on ? null : () => openRecord(r) }));
    img(c, 15, 12, 16, glyph(GLYPH[r.glyph] ? r.glyph : 'case', GREY));
    if (on) { img(c, tw - 42, 13, 14, glyph('down', GREY, 2.5)); box(c, 0, 37, tw, 3, '', { fillColor: C.link }); }
    // its own cell beside the tab, so that a click on the cross does not open the case
    const x = box(p, tx + tw - 30, 58, 26, 24, '', { fillColor: on ? C.tint : C.card }); img(x, 8, 5, 14, glyph('close', GREY, 2.5));
  }
  const openRecord = (r) => steps(pick('record', r.key), { hide: pick('popup', '').hide || [] });
  const top = y;
  const pageBg = box(frame, 0, top, W, 100, '', { fillColor: C.page });
  const pageEnd = consoleApp && spec.utility ? null : box(frame, 0, top, W, 24, '', Object.assign(round(12), { fillColor: C.page })); // the page follows the rounded corners

  /* ---- split view ---- */
  let listBg = null;
  if (consoleApp && spec.list) {
    listW = 290;
    const L = spec.list, items = L.items || [];
    listBg = block(box(frame, 0, top, listW, 100, '', { shape: 'partialRectangle', top: '0', left: '0', bottom: '0', right: '1', strokeColor: C.line }));
    icon(listBg, L.icon || 'standard/case', 14, 14, 32);
    text(listBg, 56, 12, listW - 100, 36, `${font(h(spec.object || 'Cases'), 11, C.sub)}<br>${font(h(ell(L.label || 'Recently Viewed', listW - 130, 16)), 16, C.head)}`, 13);
    img(listBg, 56 + Math.min(listW - 126, textWidth(L.label || 'Recently Viewed', 16, false, SANS)) + 8, 30, 14, glyph('down', GREY, 2.5));
    round1(listBg, listW - 42, 16, 'refresh');
    text(listBg, 14, 56, listW - 28, 20, h(L.meta || `${items.length} items • Updated a few seconds ago`), 11, C.sub);
    line(listBg, 0, 82, listW - 1, C.line);
    items.forEach((it, i) => {
      const r = byKey.get(String(it.record)), ry = 83 + i * 66;
      const row = box(listBg, 0, ry, listW - 1, 66, `<b>${h(it.id || '')}</b>`, { shape: 'partialRectangle', top: '0', left: '0', right: '0', bottom: '1', strokeColor: C.line, fontColor: C.link, fontSize: 12, verticalAlign: 'top', spacingTop: 9, spacingLeft: 16 }, { on: r && (() => openRecord(r)) });
      block(row); twin(r, it.id, row);
      twin(r, it.title, text(row, 16, 26, listW - 32, 18, h(ell(it.title, listW - 34, 12)), 12));
      if (it.date) text(row, listW - 126, 7, 110, 18, h(it.date), 11, C.sub, { align: 'right' });
      const stat = (s, k, hid) => text(row, 16, 43, 150, 17, h(s), 11, C.sub, {}, { hidden: hid });
      if (r && r.steps) statusCells(r, stat); else if (it.status) stat(it.status);
      if (it.priority) { const w = Math.ceil(textWidth(it.priority, 11, true, SANS)) + 16; twin(r, it.priority, badge(row, listW - 16 - w, 39, it.priority, it.tone || (/^(high|critical)$/i.test(it.priority) ? 'error' : /^medium$/i.test(it.priority) ? 'warning' : 'neutral'))); }
      if (r) r.mark = [ry, 66];
    });
  }

  /* ---- components: each draws at (x, y) inside its parent and returns its height ---- */
  const I = 16; // inner padding of a card
  function fieldCell(p, x, yy, w, f, i) {
    const name = label(f), v = f && typeof f === 'object' ? f.value : undefined, has = v !== undefined && v !== null && v !== '';
    if (isStatus(f) && rec.steps) {
      box(p, x, yy, w, 46, font(h(name), 11, C.sub), { shape: 'partialRectangle', top: '0', left: '0', right: '0', bottom: '1', strokeColor: C.line, fillColor: 'none', verticalAlign: 'top', spacingTop: 5 });
      statusCells(rec, (s, k, hid) => text(p, x, yy + 18, w - 20, 22, h(ell(s, w - 22, 13)), 13, C.ink, { verticalAlign: 'top' }, { hidden: hid }));
    } else {
      const long = has && f.long, t = has ? `<br>${font(h(long ? v : ell(v, w - (f.edit === false ? 2 : 20), 13)), 13, f.link ? C.link : C.ink)}` : '';
      const hh = long ? Math.max(46, wrapH(h(v), 13, w - 4) + 26) : 46;
      const c = box(p, x, yy, w, hh, font(h(name), 11, C.sub) + t, { shape: 'partialRectangle', top: '0', left: '0', right: '0', bottom: '1', strokeColor: C.line, fillColor: 'none', verticalAlign: 'top', spacingTop: 5 });
      if (has) twin(rec, v, c);
      if (!has) stencil(p, x, yy + 26, w * (0.35 + ((i * 37) % 40) / 100)); else if (f.edit !== false && !f.link) img(p, x + w - 14, yy + 26, 12, glyph('pencil'));
      return hh;
    }
    return 46;
  }
  function fieldGrid(p, x, yy, w, list, cols) {
    let cy = yy;
    for (let i = 0; i < list.length;) {
      if (list[i] && list[i].long) { cy += fieldCell(p, x, cy, w, list[i], i) + 4; i++; continue; }
      const row = []; while (row.length < cols && i < list.length && !(list[i] && list[i].long)) row.push(list[i++]);
      const cw = (w - (cols - 1) * 20) / cols;
      row.forEach((f, k) => fieldCell(p, x + k * (cw + 20), cy, cw, f, i + k));
      cy += 50;
    }
    return cy - yy;
  }
  function head(p, c, w) {
    const t = c.type || 'custom', title = c.label || TYPE_TAG[t] || t, key = c.icon || TYPE_ICON[t];
    const ic = icon(p, key, I, 12, 28), tx = ic ? I + 38 : I;
    const custom = /^(flow|lwc|custom)$/.test(t) && c.tag !== false, tag = c.tag || (custom ? TYPE_TAG[t] : null);
    const tw = tag ? Math.ceil(textWidth(tag, 11, true, SANS)) + 16 : 0, showTag = tag && tag !== title && textWidth(title, 16, false, SANS) + tw + 24 < w - tx - I;
    text(p, tx, 10, w - tx - I - (showTag ? tw + 8 : 0), 32, h(ell(title + (c.count !== undefined ? ` (${c.count})` : ''), w - tx - I - (showTag ? tw + 8 : 0), 16)), 16, C.head);
    if (showTag) badge(p, w - I - tw, 16, tag, c.tag ? c.tone : 'info');
    line(p, 0, 52, w, C.line);
    return 62;
  }
  function publisher(p, x, yy, w, c) {
    const acts = (c.publisher || ['Post', 'Log a Call', 'Email']).map((a) => (typeof a === 'string' ? { label: a } : a)), pid = d.uid('p'), set = 'publisher ' + pid;
    rec.reply = [set, acts.findIndex((a) => /mail/i.test(a.label))];
    const b = box(p, x, yy, w, 104, '', round(8));
    box(b, 0, 0, w, 40, '', Object.assign(round(8), { fillColor: C.page }));
    let tx = 0;
    const spot = acts.map((a) => { const tw = Math.ceil(textWidth(a.label, 13, true, SANS)) + 28, s = [tx, tw]; tx += tw; return s; });
    acts.forEach((a, i) => text(b, spot[i][0], 1, spot[i][1], 38, h(a.label), 13, C.ink, { align: 'center', fillColor: C.page, ...round(8), sfdSame: `${pid}-${i}` }, { on: () => steps(pick(set, i)) }));
    acts.forEach((a, i) => {
      const g = reg(set, i, group(b, 0, 0, w, 104, { hidden: i > 0, id: 'publisher' })), go = a.button || (/call/i.test(a.label) ? 'Add' : /mail/i.test(a.label) ? 'Send' : 'Share'), bw = btnW(go);
      box(g, spot[i][0], 0, spot[i][1], 40, `<b>${h(a.label)}</b>`, { shape: 'partialRectangle', top: '0', bottom: '0', left: i ? '1' : '0', right: '1', strokeColor: C.line, fontColor: C.link, align: 'center', sfdSame: `${pid}-${i}` });
      box(g, 12, 54, w - bw - 36, 36, h(a.hint || (/call/i.test(a.label) ? 'Recap your call...' : /mail/i.test(a.label) ? 'Write an email...' : 'Share an update...')), Object.assign(round(8), { strokeColor: C.edge, fontColor: C.sub, spacingLeft: 12 }));
      const tid = toast(a.toast || (/call/i.test(a.label) ? 'Call logged.' : /mail/i.test(a.label) ? 'Email sent.' : 'Your update was shared.'));
      button(g, w - bw - 12, 56, go, { brand: true, w: bw, on: () => steps({ toast: tid }) });
    });
    box(b, 0, 0, w, 104, '', Object.assign(round(8), { fillColor: 'none', strokeColor: C.line, pointerEvents: '0' }));
    return 104;
  }
  function feedItems(p, x, yy, w, items, from = 0) {
    let cy = yy;
    const fid = `${rec.key}-f`, r = rec;
    items.forEach((it, n0) => {
      const n = n0 + from, k = (part, c) => (n < 0 ? c : same(`${fid}${n}${part}`, c));
      k('i', pill(p, x, cy + 10, 32, 32, `<b>${h(initials(it.who))}</b>`, { fillColor: it.color || '#107cad', fontColor: '#ffffff', fontSize: 12 }));
      const tw = it.time ? Math.ceil(textWidth(it.time, 11, false, SANS)) + 6 : 0, bw = w - 44;
      k('w', text(p, x + 44, cy + 8, bw - tw - 6, 36, `${font(h(it.who || ''), 13, C.link, true)}${it.what ? '<br>' + font(h(ell(it.what, bw - tw - 8, 12)), 12, C.sub) : ''}`, 13));
      if (it.time) k('t', text(p, x + w - tw, cy + 8, tw, 18, h(it.time), 11, C.sub, { align: 'right' }));
      let hh = 48;
      if (it.text) { const t = h(it.text).replace(/\n/g, '<br>'), th = wrapH(t, 13, bw - 8) + 4; k('b', text(p, x + 44, cy + 48, bw - 8, th, t, 13, C.ink, { verticalAlign: 'top' })); hh += th + 4; }
      if (it.reply) { text(p, x + 44, cy + hh, bw, 20, '<b>Reply</b>&nbsp;&nbsp;&nbsp;&nbsp;<b>Reply All</b>&nbsp;&nbsp;&nbsp;&nbsp;<b>Forward</b>', 12, C.link, {}, { on: r.reply && r.reply[1] >= 0 ? () => steps(pick(...r.reply)) : null }); hh += 24; }
      cy += hh + 8;
      line(p, x, cy, w);
      cy += 1;
    });
    return cy - yy;
  }
  function feed(p, x, yy, w, c) {
    const items = Array.isArray(c.items) ? c.items : null;
    let cy = yy + publisher(p, x, yy, w, c) + 12;
    text(p, x, cy, 170, 30, '<b>Most Recent Activity</b>', 13, C.sub);
    img(p, x + textWidth('Most Recent Activity', 13, true, SANS) + 8, cy + 9, 12, glyph('down', GREY, 3));
    if (w > 420) { const s = pill(p, x + w - 200, cy, 200, 30, h('Search this feed...'), { strokeColor: C.edge, align: 'left', spacingLeft: 32, fontColor: C.sub, fontSize: 12 }); img(s, 11, 8, 14, glyph('search')); }
    cy += 40;
    if (!items) { for (let r = 0; r < (typeof c.rows === 'number' ? c.rows : 3); r++) { pill(p, x, cy + 4, 30, 30, '', { fillColor: C.soft }); stencil(p, x + 42, cy + 8, w * 0.35); stencil(p, x + 42, cy + 24, w * (0.5 + ((r * 31) % 30) / 100)); cy += 50; } return cy - yy; }
    // a draft that can be sent (from a Knowledge article) adds one item on top: two versions of the list
    const drafts = deep(all(rec.rows)).filter((k) => k.type === 'knowledge').flatMap((k) => k.articles || []).filter((a) => a.draft);
    const sent = drafts.length ? drafts[0].draft : null, set = 'feed ' + rec.key;
    const g0 = sent ? reg(set, 0, group(p, x, cy, w, 10, { id: 'feed' })) : group(p, x, cy, w, 10, { id: 'feed' });
    let hh = feedItems(g0, 0, 0, w, items);
    g0.geo.h = hh;
    if (sent) {
      const me = spec.user || 'Service Agent';
      const g1 = reg(set, 1, group(p, x, cy, w, 10, { hidden: true, id: 'feed' }));
      const h1 = feedItems(g1, 0, 0, w, [{ who: me, what: `Email to ${sent.to || 'customer'}`, time: 'Just now', text: sent.sent || sent.subject, reply: true }].concat(items), -1);
      g1.geo.h = h1; hh = Math.max(hh, h1);
      rec.composer = { p, x, y: yy, w, draft: sent, set };
    }
    return cy + hh - yy;
  }
  function knowledge(p, x, yy, w, c) {
    let cy = yy;
    const s = pill(p, x, cy, w, 32, h('Search Knowledge...'), { strokeColor: C.edge, align: 'left', spacingLeft: 34, fontColor: C.sub }); img(s, 12, 9, 14, glyph('search'));
    cy += 42;
    const arts = c.articles;
    if (!arts) { for (let r = 0; r < (typeof c.rows === 'number' ? c.rows : 3); r++) { stencil(p, x, cy + 6, w * (0.5 + ((r * 29) % 35) / 100)); stencil(p, x, cy + 20, w * 0.8, 6); cy += 38; } return cy - yy; }
    img(p, x, cy + 3, 16, glyph('sparkle', C.brand));
    text(p, x + 24, cy - 2, w - 24, 34, `${font('Einstein Recommendations', 13, C.head, true)}<br>${font(h(c.meta || `${arts.length} recommendations`), 11, C.sub)}`, 13);
    cy += 40;
    arts.forEach((a, i) => {
      line(p, x, cy, w); cy += 8;
      const g = [], mk = c.menu || ['Attach Article', 'Copy URL to Feed'];
      round1(p, x + w - 26, cy, 'down', { s: 26, on: () => steps({ toggle: g }) });
      
      const t = font(h(a.title), 13, C.link, true), th = wrapH(t, 13, w - 36);
      text(p, x, cy, w - 34, th + 2, t, 13, C.link, { verticalAlign: 'top' });
      let hh = th + 4;
      if (a.meta) { text(p, x, cy + hh, w - 34, 16, h(ell(a.meta, w - 36, 11)), 11, C.sub); hh += 18; }
      if (a.text) { const bh = wrapH(h(a.text), 12, w - 2) + 2; text(p, x, cy + hh, w, bh, h(a.text), 12, C.ink, { verticalAlign: 'top' }); hh += bh + 2; }
      if (a.match) { text(p, x, cy + hh, w, 18, `<b>${h(a.match)}</b>`, 11, C.doneInk); hh += 18; }
      const my = cy + 30, mw = 190, labels = mk.concat(a.draft ? ['Draft Einstein Email'] : []);
      later.push(() => {
        const m = box(p, x + w - mw, my, mw, labels.length * 34 + 12, '', Object.assign(round(8), { strokeColor: C.line, shadow: '1' }), { hidden: true, id: 'menu' }); block(m);
        g.push(m.id); p.geo.h = Math.max(p.geo.h, my + m.geo.h);
        labels.forEach((l, k) => { const dr = l === 'Draft Einstein Email', it = box(m, 6, 6 + k * 34, mw - 12, 34, dr ? `<b>${h(l)}</b>` : h(l), Object.assign(round(6), { fillColor: dr ? C.tint : C.card, fontColor: C.link, spacingLeft: dr ? 32 : 10 }), { on: () => steps({ hide: g }, dr ? draftOpen(rec0) : { toast: tid }) }); if (dr) img(it, 9, 9, 16, glyph('sparkle', C.brand)); });
      });
      const rec0 = rec, tid = toast('Article attached to the case.');
      cy += hh + 6;
    });
    return cy - yy;
  }
  const draftOpen = (r) => (r.composer && r.composer.id ? { show: [r.composer.id], ...(r.composer.tab ? { show: [r.composer.id].concat(pick(...r.composer.tab).show), hide: pick(...r.composer.tab).hide } : {}) } : {});
  // the email composer with the drafted reply: it covers the feed until the email is sent or closed
  function composer(r) {
    const k = r.composer; if (!k) return;
    const D = k.draft, w = k.w, g = box(k.p, k.x, k.y, w, 100, '', Object.assign(round(8), { strokeColor: C.line }), { hidden: true, id: 'composer' }); block(g);
    k.id = g.id;
    box(g, 1, 1, w - 2, 38, '', Object.assign(round(8), { fillColor: C.page }));
    text(g, 14, 0, 200, 40, '<b>Email</b>', 13, C.link);
    const cl = box(g, w - 38, 6, 28, 28, '', { fillColor: C.page }, { on: () => steps({ hide: [g.id] }), tip: 'Close' }); img(cl, 7, 7, 14, glyph('close', GREY, 2.5));
    let cy = 50;
    for (const [n, v] of [['From', D.from || 'Customer Support'], ['To', D.to || ''], ['Subject', D.subject || '']]) { text(g, 14, cy, 60, 30, n, 12, C.sub); box(g, 80, cy, w - 94, 30, h(ell(v, w - 118, 13)), Object.assign(round(8), { strokeColor: C.edge, spacingLeft: 10 })); cy += 36; }
    const warn = 'Generated by Einstein. Review for accuracy and safety before you send it.';
    const wb = box(g, 14, cy + 2, w - 28, 34, h(warn), Object.assign(round(8), { fillColor: C.dark, fontColor: '#ffffff', fontSize: 12, spacingLeft: 36, spacingRight: 6 })); img(wb, 11, 9, 16, glyph('info', '#ffffff'));
    cy += 46;
    const body = h(D.body || '').replace(/\n\n/g, '<br>&nbsp;<br>').replace(/\n/g, '<br>'), bh = wrapH(body, 13, w - 56) + 24;
    box(g, 14, cy, w - 28, bh, body, Object.assign(round(8), { strokeColor: C.edge, spacingLeft: 14, spacingRight: 14, spacingTop: 12, verticalAlign: 'top' }));
    cy += bh + 12;
    const next = D.status && r.steps ? r.steps.indexOf(D.status) : -1, tid = toast(next >= 0 ? `Email sent. Case status changed to ${D.status}.` : 'Email sent.');
    button(g, w - 14 - 86, cy, 'Send', { brand: true, w: 86, on: () => steps({ hide: [g.id] }, pick(k.set, 1), next >= 0 ? setStatus(r, next) : {}, { toast: tid }) });
    text(g, 14, cy, w - 120, 32, 'Draft saved', 12, C.sub);
    g.geo.h = cy + 46;
    k.p.geo.h = Math.max(k.p.geo.h, k.y + g.geo.h);
    return g.geo.h;
  }

  function draw(c, p, x, yy, w, flat) {
    const t = c.type || 'custom', fields = c.fields || [];
    if (t === 'highlights') {
      const g = block(group(p, x, yy, w, 100, { id: 'highlights' }));
      const ic = icon(g, c.icon || 'standard/case', 4, 4, 40), tx = ic ? 56 : 4;
      const acts = c.actions || [], labels = acts.map(label).concat(acts.length > 1 && !mobile ? ['▾'] : []);
      const done = labels.map((l, i) => (l === '▾' ? null : toast((acts[i] && acts[i].toast) || (/^follow$/i.test(l) ? 'You are following this record.' : `${l} completed.`))));
      const left = labels.length && !mobile ? joined(g, w - 4, 8, labels, (l, i) => (done[i] ? () => steps({ toast: done[i] }) : null)) : w;
      const size = mobile ? 16 : 22;
      twin(rec, c.label, text(g, tx, 0, left - tx - 12, 48, `${font(h(c.object || spec.object_label || 'Case'), 12, C.sub)}<br>${font(h(ell(c.label || 'Record', left - tx - 16, size)), size, C.head)}`, 13));
      const n = Math.max(1, Math.min(fields.length || 4, Math.floor(w / 110))), cw = Math.min(190, w / n);
      for (let i = 0; i < n; i++) {
        const f = fields[i] || 'Field', fx = 4 + i * cw, v = typeof f === 'object' ? f.value : undefined;
        if (isStatus(f) && rec.steps) { text(g, fx, 54, cw - 10, 16, 'Status', 11, C.sub, { verticalAlign: 'top' }); statusCells(rec, (s, k, hid) => text(g, fx, 67, cw - 10, 20, `<b>${h(ell(s, cw - 12, 13, true))}</b>`, 13, C.ink, { verticalAlign: 'top' }, { hidden: hid })); continue; }
        if (v === undefined) { text(g, fx, 54, cw - 10, 16, h(label(f)), 11, C.sub, { verticalAlign: 'top' }); stencil(g, fx, 76, Math.min(90, cw - 20)); continue; }
        if (f.tone) { text(g, fx, 54, cw - 10, 16, h(label(f)), 11, C.sub, { verticalAlign: 'top' }); twin(rec, v, badge(g, fx, 71, String(v), f.tone)); continue; }
        twin(rec, v, text(g, fx, 54, cw - 10, 36, `${font(h(label(f)), 11, C.sub)}<br>${font(h(ell(v, cw - 12, 13, true)), 13, f.link ? C.link : C.ink, true)}`, 13, C.ink, { verticalAlign: 'top' }));
      }
      g.geo.h = 94;
      return 94;
    }
    if (t === 'path') {
      const S = rec.steps, last = S.length - 1;
      for (let k = rec.cur; k <= last; k++) {
        const g = reg('status ' + rec.key, k, block(group(p, x, yy, w, 32, { hidden: k !== rec.cur, id: 'path' })));
        const mark = k < last && !mobile ? 'Mark Status as Complete' : '', mw = mark ? btnW(mark) : 0;
        const pw = w - (mw ? mw + 12 : 0), sw = pw / S.length;
        const look = (i) => (k === last ? ['#0b827c', '#ffffff'] : i < k ? [C.done, C.doneInk] : i === k ? [C.dark, '#ffffff'] : [C.soft, C.ink]);
        const r = rec;
        // right to left, so each arrow lies over the step after it; the first and last steps have round outer ends
        for (let i = last; i >= 0; i--) {
          const end = i === last && i > 0, x0 = i ? i * sw - (end ? 20 : 0) : 12, x1 = end ? pw : (i + 1) * sw + 8, room = (i + 1) * sw - i * sw - 18;
          const t = i < k && k < last ? '✓' : `<b>${h(ell(S[i], room, 12, true))}</b>`, o = { tip: S[i], on: i >= r.cur && i !== k ? () => steps(setStatus(r, i), { toast: tid }) : null };
          if (end) pill(g, x0, 1, x1 - x0, 30, t, { fillColor: look(i)[0], fontColor: look(i)[1], fontSize: 12, spacingLeft: 24 }, o).style.sfdSame = `${r.key}-s${i}`;
          else box(g, x0, 0, x1 - x0, 32, t, { shape: 'step', size: 10, fixedSize: '1', fillColor: look(i)[0], strokeColor: C.page, strokeWidth: 2, fontColor: look(i)[1], fontSize: 12, align: 'center' }, o).style.sfdSame = `${r.key}-s${i}`;
        }
        pill(g, 0, 1, 30, 30, '', { fillColor: look(0)[0] });
        const tid = toast('Status changed successfully.');
        if (mark) button(g, w - mw, 0, mark, { brand: true, w: mw, on: () => steps(setStatus(r, k + 1), { toast: tid }) });
      }
      return 32;
    }
    if (t === 'buttons') { let bx = x + 4; for (const a of c.actions || [c.label || 'Action']) { const m = a && a.toast ? toast(a.toast) : null, b = button(p, bx, yy, label(a), { on: m && (() => steps({ toast: m })) }); bx += b.geo.w + 8; } return 32; }
    // a card, or a flat block inside a tab
    const card = flat ? group(p, x, yy, w, 100, { id: t }) : box(p, x, yy, w, 100, '', round(mobile ? 14 : 20), { id: t });
    if (!flat) block(card);
    const L = flat ? 0 : I, iw = w - L * 2;
    let cy = 0;
    if (t === 'tabs') {
      const tabs = (c.tabs && c.tabs.length ? c.tabs : ['Details', 'Related']).map((v, i) => (typeof v === 'string' ? { label: v, components: i === 0 ? c.components : null } : v));
      const tid = d.uid('t'), set = 'tab ' + tid, top0 = 48;
      let tx = I, hh = 0;
      const long = tabs.reduce((a, v) => a + Math.ceil(textWidth(v.label, 13, true, SANS)) + 28, I) > w; // too many or too long: equal tabs, their words cut
      const even = Math.floor((w - 2 * I) / tabs.length), tab = (v) => (long ? ell(v.label, even - 12, 13, true) : v.label);
      const spots = long ? tabs.map((v, i) => [I + i * even, even]) : tabs.map((v) => { const tw = Math.ceil(textWidth(v.label, 13, true, SANS)) + 28, s = [tx, tw]; tx += tw; return s; });
      if (long) d.warnings.push(`tabs "${tabs.map((v) => v.label).join(', ')}" are wider than their column: shorten the labels or widen the column`);
      line(card, 0, 43, w, C.line);
      tabs.forEach((v, i) => text(card, spots[i][0], 4, spots[i][1], 39, `<b>${h(tab(v))}</b>`, 13, C.sub, { align: 'center', fillColor: C.card, sfdSame: `${tid}-${i}` }, { on: () => steps(pick(set, i)) }));
      const panes = tabs.map((v, i) => {
        const g = reg(set, i, group(card, 0, 0, w, 100, { hidden: i > 0, id: 'tab' }));
        text(g, spots[i][0], 4, spots[i][1], 37, `<b>${h(tab(v))}</b>`, 13, '#022ac0', { align: 'center', fillColor: C.card, sfdSame: `${tid}-${i}` });
        box(g, spots[i][0], 41, spots[i][1], 3, '', { fillColor: C.link });
        let ky = top0 + 8;
        const had = rec.composer;
        for (const kid of v.components || []) { const kh = draw(kid, g, I, ky, w - I * 2, true); marker(g, w - 34, ky - 4, kid); ky += kh + 12; }
        if (!v.components) { fieldGrid(g, I, ky, w - I * 2, ['', '', '', ''], w > 420 ? 2 : 1); ky += 100; }
        if (rec.composer && rec.composer !== had) rec.composer.tab = [set, i];
        hh = Math.max(hh, ky);
        return g;
      });
      card.geo.h = hh + 4;
      card._panes = panes;
      panes.forEach((g) => { g.geo.h = hh + 4; });
      return card.geo.h;
    }
    if (flat && /^(record-detail|fields)$/.test(t)) {
      if (c.label) { const s = box(card, 0, 0, w, 32, h(c.label), Object.assign(round(8), { fillColor: C.page, fontSize: 15, fontColor: C.head, spacingLeft: 34 })); img(s, 11, 9, 14, glyph('down', GREY, 2.5)); cy = 40; }
    } else if (!(flat && /^(feed|knowledge)$/.test(t) && !c.label)) { cy = flat ? 0 : head(card, c, w); if (flat && c.label) { text(card, 0, 0, w, 28, h(c.label), 15, C.head); cy = 36; } }
    if (t === 'record-detail' || t === 'fields') cy += fieldGrid(card, L, cy, iw, fields.length ? fields : ['Field', 'Field', 'Field', 'Field'], c.columns || (w > 420 ? 2 : 1));
    else if (t === 'form') { const cols = c.columns || (w > 420 ? 2 : 1), fw = (iw - (cols - 1) * 16) / cols; (fields.length ? fields : ['Field', 'Field']).forEach((f, i) => { const fx = L + (i % cols) * (fw + 16), fy = cy + Math.floor(i / cols) * 60; text(card, fx, fy, fw, 18, h(label(f)), 11, C.sub); box(card, fx, fy + 19, fw, 32, h(ell((f && f.value) || '', fw - 20, 13)), Object.assign(round(8), { strokeColor: C.edge, spacingLeft: 10 })); }); cy += Math.ceil((fields.length || 2) / cols) * 60; }
    else if (t === 'related-list' || t === 'list') {
      const cols = c.columns || ['Name', 'Status', 'Date'], rows = Array.isArray(c.rows) ? c.rows : null, narrow = w < 400;
      if (!narrow) { box(card, flat ? 0 : 1, cy - 9, flat ? w : w - 2, 30, '', { fillColor: C.page }); cols.forEach((n, i) => text(card, L + i * (iw / cols.length), cy - 9, iw / cols.length - 8, 30, `<b>${h(n)}</b>`, 11, C.sub)); cy += 24; }
      for (let r = 0; r < (rows ? rows.length : typeof c.rows === 'number' ? c.rows : 3); r++) {
        const row = rows ? rows[r] : null;
        if (narrow) {
          if (row) text(card, L, cy, iw, 40, `${font(h(ell(row[0], iw - 2, 13, true)), 13, C.link, true)}<br>${font(h(ell(row.slice(1).join(' • '), iw - 2, 12)), 12, C.sub)}`, 13); else { stencil(card, L, cy + 8, iw * (0.45 + ((r * 29) % 30) / 100)); stencil(card, L, cy + 24, iw * 0.7, 6); }
          cy += 44;
        } else { cols.forEach((n, i) => { const cx = L + i * (iw / cols.length), cw = iw / cols.length - 8; if (row) text(card, cx, cy, cw, 32, h(ell(row[i], cw, 13)), 13, i === 0 ? C.link : C.ink); else stencil(card, cx, cy + 12, cw * (0.45 + (((r + 1) * (i + 3) * 29) % 45) / 100)); }); cy += 34; }
        line(card, L, cy - 1, iw); cy += 3;
      }
      if (!flat && c.viewAll !== false) { text(card, 0, cy, w, 30, '<b>View All</b>', 12, C.link, { align: 'center' }); cy += 26; }
    } else if (t === 'related-lists') for (const l of c.lists || ['Related']) { const s = box(card, L, cy, iw, 38, `<b>${h(typeof l === 'string' ? l + ' (3)' : `${l.label} (${l.count === undefined ? 0 : l.count})`)}</b>`, Object.assign(round(8), { fillColor: C.page, spacingLeft: 14, fontColor: C.head })); img(s, iw - 28, 12, 14, glyph('down', C.brand, 2.5)); cy += 46; }
    else if (t === 'milestones') for (const m of c.items || [{ label: 'First Response' }]) {
      const [f, ink] = TONE[m.tone || 'success'] || TONE.success, solid = { success: '#0b827c', warning: '#ca8501', error: '#e3066a' }[m.tone || 'success'] || C.brand; void f;
      text(card, L, cy, iw * 0.55, 20, `<b>${h(ell(m.label, iw * 0.55, 13, true))}</b>`, 13); text(card, L + iw * 0.45, cy, iw * 0.55, 20, `<b>${h(m.value || '')}</b>`, 12, ink, { align: 'right' });
      box(card, L, cy + 26, iw, 8, '', Object.assign(round(4), { fillColor: C.soft })); if (m.percent) box(card, L, cy + 26, Math.max(8, iw * Math.min(100, m.percent) / 100), 8, '', Object.assign(round(4), { fillColor: solid })); cy += 48;
    } else if (t === 'chart') {
      const items = c.items || [0.5, 0.8, 0.35, 0.95, 0.6, 0.75].map((v) => ({ value: v })), mx = Math.max(...items.map((v) => v.value || 0)) || 1, bw = (iw - (items.length - 1) * 12) / items.length;
      items.forEach((v, i) => { const bh = Math.max(4, ((v.value || 0) / mx) * 110); box(card, L + i * (bw + 12), cy + 124 - bh, bw, bh, '', Object.assign(round(4), { fillColor: ['#066afe', '#0b827c', '#9050e9', '#ff5d2d', '#ca8501', '#107cad'][i % 6] })); if (v.label) { text(card, L + i * (bw + 12) - 5, cy + 104 - bh, bw + 10, 18, `<b>${h(v.value)}</b>`, 12, C.ink, { align: 'center' }); text(card, L + i * (bw + 12) - 5, cy + 128, bw + 10, 18, h(ell(v.label, bw + 8, 11)), 11, C.sub, { align: 'center' }); } });
      cy += 150;
    } else if (t === 'kpi') { const items = c.items || ['Open Cases', 'Avg Handle Time', 'CSAT'], kw = iw / items.length; items.forEach((it, i) => { text(card, L + i * kw, cy, kw - 8, 16, h(label(it)), 11, C.sub); if (it && it.value !== undefined) text(card, L + i * kw, cy + 18, kw - 8, 32, h(it.value), 24, C.head); else stencil(card, L + i * kw, cy + 26, Math.min(70, kw - 12), 14); }); cy += 60; }
    else if (t === 'feed' || t === 'activity') cy += t === 'activity' && Array.isArray(c.items) ? feedItems(card, L, cy, iw, c.items) : feed(card, L, cy, iw, c);
    else if (t === 'knowledge' || t === 'search') cy += knowledge(card, L, cy, iw, c);
    else if (t === 'text') { if (c.text) { const tt = h(c.text).replace(/\n/g, '<br>'), th = wrapH(tt, 13, iw) + 4; text(card, L, cy, iw, th, tt, 13, C.ink, { verticalAlign: 'top' }); cy += th; } else for (let r = 0; r < (c.lines || 3); r++) { stencil(card, L, cy + 4, iw * (r === (c.lines || 3) - 1 ? 0.55 : 0.92)); cy += 18; } }
    else if (t === 'image' || t === 'map') { box(card, L, cy, iw, 120, t === 'map' ? 'Map' : 'Image', Object.assign(round(8), { fillColor: C.page, align: 'center', fontColor: C.sub })); cy += 124; }
    else if (t === 'flow' && c.screens) {
      const set = 'flow ' + d.uid('s'); let hh = 0;
      c.screens.forEach((s, i) => {
        const g = reg(set, i, group(card, L, cy, iw, 100, { hidden: i > 0, id: 'screen' })), q = h(s.text || ''), th = wrapH(q, 13, iw) + 4; let sy = th + 6;
        text(g, 0, 0, iw, th, q, 13, C.ink, { verticalAlign: 'top' });
        const pickOne = 'option ' + d.uid('s');
        (s.options || []).forEach((o, k) => {
          const row = box(g, 0, sy, iw, 28, h(ell(o, iw - 30, 13)), { fillColor: C.card, spacingLeft: 28 }, { on: () => steps(pick(pickOne, k)) });
          pill(row, 0, 5, 18, 18, '', { strokeColor: C.edge });
          reg(pickOne, k, pill(row, 0, 5, 18, 18, '', { strokeColor: C.brand, strokeWidth: 5 }, { hidden: k !== (s.selected || 0), id: 'chosen' })); sy += 30;
        });
        sy += 6;
        const end = i === c.screens.length - 1, go = s.button || (end ? 'Finish' : 'Next'), tid = end ? toast(s.toast || 'Guided steps completed.') : null;
        const b = button(g, iw - btnW(go), sy, go, { brand: true, on: () => (end ? steps(pick(set, 0), { toast: tid }) : steps(pick(set, i + 1))) }); void b;
        if (i) button(g, 0, sy, 'Previous', { on: () => steps(pick(set, i - 1)) });
        g.geo.h = sy + 34; hh = Math.max(hh, g.geo.h);
      });
      cy += hh + 4;
    } else { const tt = c.description ? h(c.description) : ''; if (tt) { const th = wrapH(tt, 13, iw) + 4; text(card, L, cy, iw, th, tt, 13, C.ink, { verticalAlign: 'top' }); cy += th + 4; } else { stencil(card, L, cy + 4, iw * 0.9); stencil(card, L, cy + 22, iw * 0.6); cy += 40; } if (t === 'agent') { for (const a of c.actions || []) { pill(card, L, cy + 4, Math.min(iw, btnW(a)), 30, `<b>${h(ell(a, iw - 24, 12, true))}</b>`, { strokeColor: C.brand, fillColor: C.tint, fontColor: C.link, fontSize: 12 }); cy += 38; } } }
    card.geo.h = Math.max(c.height || 0, cy + (flat ? 0 : 10));
    return card.geo.h;
  }
  function marker(p, x, yy, c) { if (!c.note) return; notes.push(typeof c.note === 'object' ? c.note.text || c.note.title : c.note); pill(p, x, yy, 24, 24, `<b>${notes.length}</b>`, { strokeColor: GOLDEN.accent, strokeWidth: 1.2, fontColor: GOLDEN.accent, fontSize: 10 }); }

  /* ---- the open record(s) ---- */
  const cx0 = listW, cw0 = W - listW;
  let bottom = top + (consoleApp ? 760 : 0);
  const stretch = [];
  records.forEach((r, ri) => {
    rec = r;
    const g = reg('record', r.key, group(frame, 0, 0, W, 100, { hidden: ri > 0, id: 'record' }));
    r.group = g;
    if (r.tab) workTab(g, r, true);
    if (r.mark && listBg) box(g, 0, top + r.mark[0], 4, r.mark[1], '', { fillColor: C.brand });
    let ry = top + PAD;
    const crumb = r.page || (ri === 0 ? spec.page : null);
    if (crumb && !mobile) { text(g, cx0 + PAD + 4, ry - 4, cw0 - PAD * 2, 18, h(ell(crumb, cw0 - 40, 11)), 11, C.sub); ry += 20; }
    const rows = r.rows || [];
    rows.forEach((row, i) => {
      const cols = mobile ? [{ width: 12, components: (row.columns || []).flatMap((c) => c.components || []) }] : row.columns || [row];
      const total = cols.reduce((s, c) => s + (c.width || 1), 0), avail = cw0 - PAD * 2 - GAP * (cols.length - 1);
      let x = cx0 + PAD, rowH = 0, used = 0;
      const marks = [];
      cols.forEach((c, ci) => {
        const cw = ci === cols.length - 1 ? avail - used : Math.round((avail * (c.width || 1)) / total);
        used += cw;
        let cy = ry; let n0 = null;
        for (const comp of c.components || []) {
          const before = d.cells.length, hh = draw(comp, g, x, cy, cw, false);
          n0 = d.cells[before]; if (comp.note) marks.push([x + cw - 16, cy - 10, comp]);
          cy += hh + GAP;
        }
        if (consoleApp && i === rows.length - 1 && n0 && n0._panes) stretch.push(n0);
        rowH = Math.max(rowH, cy - ry); x += cw + GAP;
      });
      marks.forEach((m) => marker(g, ...m));
      ry += rowH;
    });
    const ch = composer(r);
    if (ch) { let py = r.composer.y, p = r.composer.p; while (p && p !== g) { py += p.geo.y; p = d.cells.find((q) => q.id === p.parent); } ry = Math.max(ry, py + ch + 2 * GAP); }
    later.splice(0).forEach((f) => f());
    bottom = Math.max(bottom, ry);
  });
  bottom = up10(bottom);
  for (const c of stretch) { const gh = bottom - GAP - c.geo.y; if (gh > c.geo.h) { c.geo.h = gh; c._panes.forEach((g) => { g.geo.h = gh; }); } }
  const util = consoleApp ? spec.utility || [] : [], H = bottom + (util.length ? 40 : mobile ? 16 : 0);
  pageBg.geo.h = (util.length ? bottom : H - 12) - top;
  if (pageEnd) pageEnd.geo.y = H - 24;
  if (listBg) listBg.geo.h = bottom - top;
  for (const r of records) r.group.geo.h = bottom;
  frame.geo.h = H;

  /* ---- utility bar, docked panels, menus, Agentforce panel, toasts: on top of the page ---- */
  // a bar with more than fits: equal items, their words cut
  const utilW = (u) => Math.ceil(textWidth(u.label, 13, true, SANS)) + 46, utilMax = util.reduce((a, u) => a + utilW(u) + 6, 12) > W ? Math.floor((W - 24) / util.length) - 6 : Infinity;
  let ux = 12;
  if (util.length) line(frame, 0, bottom, W, C.line);
  util.forEach((u, i) => {
    const uw = Math.min(utilMax, utilW(u));
    const b = block(box(frame, ux, bottom + 1, uw, 36, `<b>${h(uw < utilW(u) ? ell(u.label, uw - 42, 13, true) : u.label)}</b>`, { spacingLeft: 32, fontColor: C.head }, { on: u.items || u.text ? popup('util' + i) : null }));
    img(b, 9, 10, 16, glyph(GLYPH[u.icon] ? u.icon : 'note', GREY));
    if (u.items || u.text) popups.push(['util' + i, Math.min(ux, Math.max(12, W - 332)), bottom, 320, Object.assign({ title: u.title || u.label }, u), true]);
    ux += uw + 6;
  });
  for (const [key, x, py, w, P, up] of popups) {
    const g = reg('popup', key, box(frame, x, py, w, 100, '', Object.assign(round(12), { strokeColor: C.line, shadow: '1' }), { hidden: true, id: 'panel' })); block(g);
    text(g, 16, 0, w - 90, 44, h(P.title), 15, C.head);
    if (P.state) { const sw = Math.ceil(textWidth(P.state, 11, true, SANS)) + 16; badge(g, w - 48 - sw, 12, P.state, P.tone || 'success'); }
    const cl = box(g, w - 40, 8, 28, 28, '', {}, { on: () => steps({ hide: [g.id] }), tip: 'Close' }); img(cl, 7, 7, 14, glyph('close', GREY, 2.5));
    box(g, 0, 44, w, 2, '', { fillColor: C.brand });
    let py2 = 52;
    if (P.text) { const t = h(P.text).replace(/\n/g, '<br>'), th = wrapH(t, 13, w - 34) + 8; text(g, 16, py2 + 4, w - 32, th, t, 13, C.ink, { verticalAlign: 'top' }); py2 += th + 12; }
    for (const raw of P.items || []) {
      const it = typeof raw === 'string' ? { label: raw } : raw, r = byKey.get(String(it.record)), k = it.icon && resolveIcon(it.icon) ? it.icon : null, tid = it.toast ? toast(it.toast) : null, tx = k ? 52 : 16;
      const row = box(g, 1, py2, w - 2, it.sub ? 48 : 38, `${font(h(ell(it.label, w - tx - 18, 13, true)), 13, r || tid ? C.link : C.ink, true)}${it.sub ? '<br>' + font(h(ell(it.sub, w - tx - 18, 12)), 12, C.sub) : ''}`, { spacingLeft: tx - 1 }, { on: r ? () => openRecord(r) : tid ? () => steps({ hide: [g.id], toast: tid }) : null });
      if (k) icon(row, k, 14, (row.geo.h - 26) / 2, 26);
      py2 += row.geo.h; line(g, 16, py2, w - 32); py2 += 1;
    }
    g.geo.h = py2 + 10;
    if (up) g.geo.y = bottom - 6 - g.geo.h;
  }
  if (spec.agentforce && chrome && !mobile) {
    const A = spec.agentforce, w = 340, ah = bottom - top - 16, g = reg('popup', 'agent', box(frame, W - w - 8, top + 8, w, ah, '', Object.assign(round(20), { strokeColor: C.line, shadow: '1' }), { hidden: true, id: 'agentforce' })); block(g);
    icon(g, 'standard/agent_astro', 16, 12, 28); text(g, 54, 10, 200, 32, 'Agentforce', 16, C.head);
    const cl = box(g, w - 44, 12, 28, 28, '', {}, { on: () => steps({ hide: [g.id] }), tip: 'Close' }); img(cl, 7, 7, 14, glyph('close', GREY, 2.5));
    line(g, 0, 52, w, C.line);
    const hi = h(A.greeting || 'Hi, how can I help with this case?'), hh = wrapH(hi, 13, w - 62) + 22;
    box(g, 16, 66, w - 32, hh, hi, Object.assign(round(12), { fillColor: C.page, spacingLeft: 14, spacingRight: 14 }));
    let ay = 66 + hh + 12;
    const asks = (A.prompts || []).map((q) => { const c = pill(g, 16, ay, Math.min(w - 32, btnW(q.label, 12)), 32, `<b>${h(ell(q.label, w - 64, 12, true))}</b>`, { strokeColor: C.brand, fontColor: C.link, fontSize: 12 }); ay += 40; return c; });
    asks.forEach((c, i) => {
      const t = h(A.prompts[i].answer || '').replace(/\n/g, '<br>').replace(/(^|<br>)([A-Z][\w ]{2,24}:)/g, '$1<b>$2</b>'), th = wrapH(t, 13, w - 62) + 26;
      const b = reg('ask', i, box(g, 16, ay + 6, w - 32, th, t, Object.assign(round(12), { fillColor: C.tint, spacingLeft: 14, spacingRight: 14 }), { hidden: true, id: 'answer' }));
      if (ay + th + 90 > ah) d.warnings.push(`the Agentforce answer to "${A.prompts[i].label}" is too long for its panel: shorten it`);
      c._on = () => steps(pick('ask', i)); void b;
    });
    const s = pill(g, 16, ah - 52, w - 32, 36, h('Ask Agentforce...'), { strokeColor: C.edge, align: 'left', spacingLeft: 16, fontColor: C.sub }); img(s, w - 62, 9, 18, glyph('sparkle', C.brand));
  }
  // an action may ask for a toast while it is read, so the toasts come last
  for (const c of d.cells) if (c._on) { const a = c._on(); delete c._on; if (a.length) c.link = 'data:action/json,' + JSON.stringify({ actions: a }); }
  const links = d.cells.map((c) => c.link || '').join('');
  for (const [t, id] of toasts) {
    if (!links.includes(`"${id}"`)) continue;
    const tw = Math.ceil(textWidth(t, 13, true, SANS)) + 76, c = box(frame, (W - tw) / 2, top + 6, tw, 44, `<b>${h(t)}</b>`, Object.assign(round(8), { fillColor: C.done, fontColor: C.doneInk, spacingLeft: 42, shadow: '1' }), { hidden: true, id: 'toast_box' });
    c.id = id; c.data = { tags: 'toast' }; img(c, 14, 13, 18, glyph('check', C.doneInk, 2.5));
  }
  // light files: a cell carries only the styles it needs, and a shared key only where two cells share it
  const uses = new Map(), short = new Map();
  for (const c of d.cells) if (c.style.sfdSame) uses.set(c.style.sfdSame, (uses.get(c.style.sfdSame) || 0) + 1);
  for (const c of d.cells) { const q = c.style.sfdSame; if (!q) continue; if (uses.get(q) < 2) delete c.style.sfdSame; else { if (!short.has(q)) short.set(q, String(short.size + 1)); c.style.sfdSame = short.get(q); } }
  for (const c of d.cells) {
    delete c._panes;
    const st = c.style;
    if (c.connectable !== '0' || st.shape === 'image') { delete st.whiteSpace; delete st.html; continue; }
    if (!c.value) for (const k of ['html', 'whiteSpace', 'fontFamily', 'fontColor', 'fontSize', 'align', 'spacing', 'verticalAlign', 'fontStyle']) delete st[k];
    else { if (st.align === 'center') { delete st.align; delete st.spacing; } if (st.verticalAlign === 'middle') delete st.verticalAlign; if (String(st.fontSize) === '12') delete st.fontSize; }
  }

  /* ---- annotations, to the right of the page ---- */
  if (notes.length) {
    const nx = W + 40, nw = 300;
    d.text(nx, 0, nw, 16, '<b>ANNOTATIONS</b>', { fontFamily: SANS, fontSize: 10, fontColor: LOOK.sub });
    let ny = 26;
    notes.forEach((n, i) => {
      const hh = Math.max(30, up10(measure(h(n), { fontSize: 11 }, nw - 44).h + 10));
      d.node({ id: d.uid('ann_n'), x: nx, y: ny + 3, w: 24, h: 24, value: `<b>${i + 1}</b>`, connectable: '0', style: { ellipse: '', fillColor: '#ffffff', strokeColor: GOLDEN.accent, strokeWidth: 1.2, fontColor: GOLDEN.accent, fontFamily: SANS, fontSize: 10, whiteSpace: undefined } });
      d.text(nx + 34, ny, nw - 34, hh, h(n), { fontSize: 11, verticalAlign: 'middle' });
      ny += hh + 8;
    });
  }
  return [finishPage(d)];
}

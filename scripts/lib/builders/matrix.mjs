// matrix.mjs — grids in the house look: table (RACI, fit-gap, traceability, permission matrix, test strategy, persona map,
// workshop plan), quadrant (prioritisation, stakeholder map), heat grid (risk matrix) and board (story map, MoSCoW, SWOT).
// Tables are one panel on hairlines, the other modes white cards on tinted panels; values and badges are solid chips with white text.
import { Diagram, avatarFor, finishPage, measure, h, small, up10, clamp, textWidth, mixHex, bodyGap, LOOK, stackLanes, resolveIcon, groupIconNote, styleImage, solid, band as headBand } from '../dsl.mjs';

const VALUE_PRESETS = {
  raci: { kinds: { R: 'salesforce', A: 'danger', C: 'warning', I: 'external', S: 'purple' }, labels: { R: 'Responsible', A: 'Accountable', C: 'Consulted', I: 'Informed', S: 'Supports' }, solid: true },
  'fit-gap-analysis': { kinds: { Fit: 'success', Standard: 'success', OOTB: 'success', Config: 'salesforce', Configure: 'salesforce', Custom: 'warning', Customise: 'warning', AppExchange: 'purple', Gap: 'danger', Partial: 'warning', 'N/A': 'muted' }, labels: {} },
  'traceability-matrix': { kinds: { '✓': 'success', Pass: 'success', Fail: 'danger', Missing: 'danger', Blocked: 'danger', 'In progress': 'warning', 'Not run': 'muted', Planned: 'muted', '—': 'muted' }, labels: {} },
  'permission-matrix': { kinds: { CRUD: 'success', CRU: 'salesforce', CR: 'salesforce', RU: 'salesforce', R: 'warning', '—': 'muted', None: 'muted', Private: 'danger', 'Public Read Only': 'warning', 'Public Read/Write': 'success', 'Controlled by Parent': 'purple' }, labels: {} },
  'test-strategy': { kinds: {}, labels: {} },
};

const GAP = 4; // gap between table cells
const TABLE_MIN_W = 1100; // table-mode grids are at least this wide (the header card is sized from it)
const QUAD_MIN_W = 1500; // 2x2 quadrant boards are at least this wide
const TXT = 12; // body text size in cells
function cellText(v) { return v === null || v === undefined ? '' : typeof v === 'object' ? String(v.text === undefined ? '' : v.text) : String(v); }
const strongOf = (k) => k.strong || k.stroke;
const upper = (s) => String(s === undefined || s === null ? '' : s).toUpperCase();
const capW = (d, t) => textWidth(upper(t), 10, true, d.skin.sans) + 4;
const boldW = (d, t) => textWidth(String(t), 13, true, d.skin.sans) + 4;
// small grey caps caption (column / axis headers)
const cap = (t) => `<font style="font-size:10px" color="${LOOK.sub}"><b>${h(upper(t))}</b></font>`;
const subLine = (t) => bodyGap(small(h(t), LOOK.sub, 11));
const titled = (t, sub) => `<b>${h(t)}</b>${sub ? '<br>' + subLine(sub) : ''}`;
const boxStyle = (d, extra = {}) => Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: TXT }, extra);

// ---- table and calendar: one rounded panel on hairlines, as the timeline and the journey (user, 2026-12-28). Rows are lanes,
// words stand on them without boxes, values are solid chips of one size and "none" is a quiet dash.
const TB_DETAIL = '#36425c', TB_RULE = '#dfe5ee', TB_RULE2 = '#c3cddb', TB_SLATE = '#5a7299', TB_DASH = '#8a97ab';
const TB_HUES = ['#0176d3', '#5a1ba9', '#0b827c', '#dd5a1b', '#3a49da', '#2e844a'], TB_TILES = ['blue', 'purple', 'teal', 'orange', 'indigo', 'green'];
// solid chip colours: amber and grey need a deeper tone under white text; A is the one name a RACI row is read for
const TB_CHIP = { warning: '#b45f06', muted: TB_SLATE, external: TB_SLATE, neutral: TB_SLATE };
const TB_RACI = { R: '#0176d3', A: '#c64f00', C: '#0b827c', I: TB_SLATE, S: '#5a1ba9' };
// icons from the usual names; an own "icon" wins, "icon": false leaves it out
const TB_PEOPLE = [[/sponsor|executive|steering|\bc[efit]o\b/i, 'landmark'], [/product owner|business owner/i, 'lightbulb'], [/project|programme|program manager|pmo|scrum/i, 'clipboard_list'], [/data architect|data (owner|steward|engineer)/i, 'database'], [/architect/i, 'puzzle'], [/\bbas?\b|business analyst/i, 'file_search'], [/\bqa\b|test/i, 'list_checks'], [/chang|training|adoption/i, 'megaphone'], [/knowledge|author/i, 'book_open'], [/integration|api user|middleware/i, 'plug'], [/partner|dealer|reseller/i, 'handshake'], [/lead(er)?$|supervisor|manager/i, 'gauge'], [/\bdev(eloper)?s?\b|consultant/i, 'code'], [/admin/i, 'settings'], [/security|compliance/i, 'shield_check'], [/technician|engineer|field/i, 'wrench'], [/dispatch|schedul/i, 'calendar'], [/sales|account exec/i, 'trending_up'], [/service|agent|contact cent|support/i, 'headset'], [/residential|resident|home/i, 'house'], [/customer|shopper|buyer/i, 'shopping_bag'], [/finance|billing/i, 'calculator'], [/operation/i, 'settings'], [/user|team|people/i, 'users']];
const TB_ROWS = [[/goal|objective/i, 'target'], [/pain|risk|frustrat/i, 'triangle_alert'], [/words|quote|says/i, 'message_square'], [/task|job/i, 'list_checks'], [/channel|device|touch/i, 'smartphone'], [/salesforce|solution|need/i, 'lightbulb'], [/priorit|phase|release/i, 'flag'], [/skill/i, 'graduation_cap'], [/metric|kpi|measure/i, 'gauge'], [/tool|system/i, 'layers']];
const TB_TESTS = [[/unit|apex/i, 'code'], [/static|code (quality|scan)|analysis/i, 'scan_line'], [/integration|\bsit\b|api/i, 'plug'], [/agent/i, 'bot'], [/accept|\buat\b/i, 'badge_check'], [/perform|load|volume/i, 'gauge'], [/regress/i, 'repeat'], [/smoke|sanity/i, 'activity'], [/secur|penetr/i, 'shield_check'], [/migrat|data/i, 'database'], [/access/i, 'users'], [/system|end.to.end|e2e/i, 'workflow']];
const TB_GROUPS = [[/discover|analy/i, 'search'], [/design|architect/i, 'lightbulb'], [/commit|pull request/i, 'git_branch'], [/build|develop|config/i, 'wrench'], [/before|release|deploy|go.?live|launch/i, 'rocket'], [/test|sprint|quality/i, 'list_checks'], [/standard obj/i, 'cloud'], [/custom obj/i, 'puzzle'], [/self.?service|portal|site|web/i, 'globe'], [/case|service|support/i, 'headset'], [/report|analytic|dashboard|insight/i, 'trending_up'], [/data|migrat/i, 'database'], [/integrat|interface/i, 'plug'], [/sale|lead|opportun/i, 'handshake'], [/secur|access|sharing/i, 'shield_check'], [/train|adopt|change/i, 'graduation_cap'], [/market|campaign/i, 'megaphone'], [/order|commerce/i, 'shopping_cart'], [/day|context/i, 'calendar']];
const TB_SESSIONS = [[/vision|objective|goal/i, 'target'], [/stakeholder|persona/i, 'users'], [/as.is|walk|current/i, 'file_search'], [/journey|pain/i, 'map_pin'], [/value stream|process|\bmap/i, 'workflow'], [/to.be|design|future/i, 'lightbulb'], [/fit|gap|requirement/i, 'puzzle'], [/priorit|backlog|rank/i, 'list_checks'], [/roadmap|next|plan|release/i, 'flag'], [/data|migrat/i, 'database'], [/integrat|system/i, 'plug'], [/secur|access/i, 'shield_check'], [/report/i, 'trending_up'], [/demo|show/i, 'monitor'], [/kick|welcome|intro/i, 'handshake'], [/risk/i, 'triangle_alert'], [/test/i, 'badge_check']];
const tbFind = (list, t) => (list.find(([re]) => re.test(String(t || ''))) || [])[1];
// icons the catalogue does not have, and the marks on status chips
const TB_DRAWN = { target: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>', flag: '<path d="M5 21V4M5 4.5c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>' };
const TB_MARK = { done: '<path d="M4.5 12.5l5 5L19.5 7"/>', no: '<path d="M6 6l12 12M18 6L6 18"/>', stop: '<circle cx="12" cy="12" r="9"/><path d="M5.8 5.8l12.4 12.4"/>', run: '<path d="M7 5l11 7-11 7z" fill="#ffffff"/>', wait: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>' };
const TB_MARKS = { Pass: 'done', Passed: 'done', Fail: 'no', Failed: 'no', Blocked: 'stop', 'In progress': 'run', 'Not run': 'wait', Planned: 'wait', Missing: 'no' };
const tbSvg = (body, color, fill, w = 2) => styleImage('data:image/svg+xml;base64,' + Buffer.from(fill
  ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="15" fill="${fill}"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`
  : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`).toString('base64'));
const TB_FILL = { blue: '#0176d3', teal: '#06a59a', green: '#3ba755', orange: '#dd7a01', purple: '#9050e9', indigo: '#5867e8', navy: '#032d60' };
const tbPicture = (d, image, x, y, size, parent = '1') => d.node({ id: d.uid('ico'), x, y, w: size, h: size, value: '', parent, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image, part: '1', pointerEvents: '0' } });
const tbBody = (name) => { const r = !TB_DRAWN[name] && resolveIcon('generic/' + name), s = r && Buffer.from(String(r.entry.uri).split(',')[1] || '', 'base64').toString('utf8'); return TB_DRAWN[name] || (r ? s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '') : ''); };
// look: "line" a dark line icon ("line:<colour>" in a colour), "white" a white one for solid heads, or a tile colour; a full key ("product/...") keeps its own look
function tbIcon(d, name, look, x, y, size, parent) {
  const body = !/\//.test(name) && tbBody(name);
  if (!body) return d.icon(name, x, y, size, parent);
  const line = /^line/.test(look), s = line || look === 'white' ? Math.round(size * 0.72) : size, o = Math.round((size - s) / 2);
  return tbPicture(d, line ? tbSvg(body, look.slice(5) || '#66789a') : look === 'white' ? tbSvg(body, '#ffffff') : tbSvg(body, '#ffffff', TB_FILL[look] || look), x + o, y + o, s, parent);
}
// one icon per entry, so labels keep one edge: when most names are known the others get "rest", else there are none
function tbIcons(entries, find, on, rest) {
  const auto = entries.map((e) => e.icon || find(e)), most = on && auto.filter(Boolean).length > entries.length / 2;
  return entries.map((e, i) => (e.icon === false ? null : e.icon || (most ? auto[i] || rest : null)));
}
const tbFont = (t, size, color) => `<font style="font-size:${size}px" color="${color}">${t}</font>`;
const tbTitle = (t, sub) => { const m = /^([A-Z][A-Z0-9]*-\d+)\s{2,}(.+)$/.exec(String(t || '')); return m ? `<b>${h(m[2])}</b><br>${tbFont(h(m[1]) + (sub ? ' · ' + h(sub) : ''), 11, LOOK.sub)}` : `<b>${h(t)}</b>${sub ? '<br>' + tbFont(h(sub), 11, LOOK.sub) : ''}`; };
const tbNone = (t) => /^(|[-–—]|none|n\/a)$/i.test(String(t).trim());
const tbQuote = (t) => (/^["“].*["”]$/.test(t) ? `<i>${h(t)}</i>` : h(t));
const tbHex = (d, kind) => { const k = d.kind(kind, false); return solid((!d.palette.name && TB_CHIP[kind]) || strongOf(k), 4.5); };
const tbLine = (d, of, x1, y1, x2, y2, color) => { d.edge({ id: d.uid('rule'), style: { endArrow: 'none', strokeColor: color, strokeWidth: 1, rounded: '0', jumpStyle: 'none', sfdOf: of }, sourcePoint: { x: x1, y: y1 }, targetPoint: { x: x2, y: y2 } }); return d.cells.pop(); }; // drawn as part of a shape
const tbTall = (d, v, w, size = TXT) => measure(v, { fontFamily: d.skin.sans, fontSize: size, align: 'left', whiteSpace: 'wrap' }, w).h;

function buildTable(d, spec, targetW = 0) {
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const type = spec.type, sans = d.skin.sans, INK = d.ink.text;
  const preset = VALUE_PRESETS[type] || { kinds: {}, labels: {} };
  const ownKinds = spec.valueKinds || {}, valueKinds = Object.assign({}, preset.kinds, ownKinds);
  const valueLabels = Object.assign({}, preset.labels, spec.valueLabels || {});
  const cols = (spec.columns || spec.roles || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = spec.rows || [];
  if (!cols.length || !rows.length) throw new Error('a table needs "columns" and "rows"');
  const dataRows = rows.filter((r) => !r.section), groups = rows.filter((r) => r.section), n = cols.length;
  const people = type === 'raci' || type === 'permission-matrix', persona = type === 'persona-map' && !groups.length;
  const raw = (r, i) => (r.cells || r.values || [])[i];

  // ---- what each cell shows: nothing, a chip, the four letters of a permission, or words
  const LETTERS = ['C', 'R', 'U', 'D'], letterName = { C: 'Create', R: 'Read', U: 'Edit', D: 'Delete' };
  const look = (v) => {
    const t = cellText(v).trim(), own = v && typeof v === 'object' ? v : {};
    if (tbNone(t) && !own.kind && !(t && ownKinds[t] && ownKinds[t] !== 'muted')) return { kind: 'none', t };
    if (type === 'permission-matrix' && !own.kind && /^[CRUD]+$/.test(t)) return { kind: 'letters', t, color: ownKinds[t] ? tbHex(d, ownKinds[t]) : null };
    const vk = own.kind || valueKinds[t];
    if (!vk || textWidth(t, 11, true, sans) > 170) return { kind: 'text', t, sub: own.sub, ink: vk && tbHex(d, vk) }; // a sentence is no chip: it takes the colour as text
    return { kind: 'chip', t, sub: own.sub, mark: TB_MARKS[t], color: !own.kind && !ownKinds[t] && type === 'raci' && !d.palette.name && TB_RACI[t] ? solid(TB_RACI[t], 4.5) : tbHex(d, vk) };
  };
  const cells = new Map(dataRows.map((r) => [r, cols.map((_, i) => look(raw(r, i)))]));
  const all = [...cells.values()].flat(), chips = all.filter((c) => c.kind === 'chip');
  const tiny = chips.length > 0 && chips.every((c) => c.t.length <= 2), marked = chips.length > 0 && !tiny && chips.every((c) => c.mark);
  // one chip size per table
  const CH = tiny ? 28 : 24, CW = tiny ? 28 : clamp(Math.max(56, ...chips.map((c) => Math.ceil(textWidth(c.t, 11, true, sans) * 1.04) + (marked ? 42 : 24))), 56, 200), SQ = 24, SQG = 4;
  const centred = cols.map((_, i) => {
    if (persona) return false;
    const list = dataRows.map((r) => cells.get(r)[i]).filter((c) => c.kind !== 'none');
    return !list.length || list.filter((c) => c.kind !== 'text').length >= list.length / 2 || list.every((c) => c.t.length <= 3);
  });

  // ---- icons
  const headIc = tbIcons(cols, (c) => tbFind(TB_PEOPLE, c.label), people || type === 'persona-map', 'briefcase');
  if (persona) cols.forEach((c, i) => { if (!c.icon && c.icon !== false) headIc[i] = avatarFor(d, c.label, c.sub, headIc.concat(cols.map((k) => k.icon))); });
  const objectIcon = (r) => { const k = 'standard/' + String(r.label || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_'); return resolveIcon(k) ? k : 'component'; };
  const rowIc = tbIcons(dataRows, (r) => (type === 'permission-matrix' ? objectIcon(r) : tbFind(type === 'test-strategy' ? TB_TESTS : TB_ROWS, r.label)), type === 'persona-map' || type === 'test-strategy' || type === 'permission-matrix', 'list_checks');
  const groupIc = tbIcons(groups, (g) => tbFind(TB_GROUPS, g.section), true, 'folder');
  const RI = 28, rowPad = rowIc.some(Boolean) ? 14 + RI + 12 : 14;

  // ---- widths: rows of values share one width, in a mixed table the words get the room
  const labelW = Math.max(boldW(d, spec.rowHeader || ''), ...dataRows.map((r) => measure(tbTitle(r.label, r.sub), { fontFamily: sans, fontSize: 13 }, 0).w * 1.04 + 4));
  let LW = clamp(up10(labelW + rowPad + 16), 150, Math.max(spec.rowHeaderWidth || 320, 150) + (rowPad - 14));
  const headV = (c, color = INK, sub = TB_DETAIL) => `<b>${h(c.label)}</b>${c.sub ? '<br>' + tbFont(h(c.sub), 11, sub) : ''}`;
  const hasRoom = Math.max(TABLE_MIN_W, targetW), GP = persona ? 14 : 0, side = 14;
  let colW = cols.map((c, i) => {
    if (c.width) return Math.max(up10(c.width), dataRows.some((r) => cells.get(r)[i].kind === 'chip') ? CW + 16 : 0);
    const words = dataRows.map((r) => cells.get(r)[i]).filter((v) => v.kind === 'text').map((v) => textWidth(v.t, TXT, false, sans) * 1.03 + 2 * side + 4);
    const head = Math.max(boldW(d, c.label) * 1.03, c.sub ? textWidth(c.sub, 11, false, sans) + 4 : 0) + 2 * side + (headIc[i] && !people ? (persona ? 58 : 30) : 0);
    const val = dataRows.some((r) => cells.get(r)[i].kind === 'letters') ? 4 * SQ + 3 * SQG + 24 : dataRows.some((r) => cells.get(r)[i].kind === 'chip') ? Math.max(CW, ...dataRows.map((r) => cells.get(r)[i]).map((v) => (v.kind === 'chip' && v.sub ? Math.min(textWidth(v.sub, 11, false, sans) * 1.04 + 10, 170) : 0))) + 28 : 0;
    return Math.max(90, up10(Math.max(val, Math.min(head, persona ? 300 : 220), ...words.map((w) => Math.min(w, spec.maxColWidth || 220)))));
  });
  if (people || persona) { const m = Math.max(...colW); if (cols.every((c) => !c.width)) colW = colW.map(() => m); }
  const spare = hasRoom - LW - n * GP - colW.reduce((a, v) => a + v, 0);
  if (spare > 0) {
    const wide = cols.map((_, i) => i).filter((i) => !centred[i] && !people), to = wide.length ? wide : cols.map((_, i) => i);
    const own = wide.length && !persona ? Math.floor(spare / (to.length + 1)) : 0, rest = spare - own; // the row names take their share
    LW += own;
    to.forEach((i, k) => { colW[i] += Math.floor(rest / to.length) + (k < rest % to.length ? 1 : 0); });
  }
  const W = LW + n * GP + colW.reduce((a, v) => a + v, 0), xs = colW.map((_, i) => LW + GP * (i + 1) + colW.slice(0, i).reduce((a, v) => a + v, 0));
  // a text cell has 2px of air of its own: words start on the same edge as chips and lines
  const text = (x, y, w, hh, value, st = {}, parent) => d.text(st.align === 'center' ? x : x - 2, y, st.align === 'center' ? w : w + 4, hh, value, Object.assign({ fontFamily: sans, fontSize: TXT, fontColor: INK, verticalAlign: 'middle', whiteSpace: 'wrap' }, st), parent);
  const lanes = [], back = [], lines = [];
  const lane = (y, w, hh, value, extra) => { const c = d.node({ id: d.uid('lane'), x: 0, y, w, h: hh, value, connectable: '0', style: Object.assign({ strokeColor: LOOK.greyline, fontFamily: sans, fontSize: 13, fontColor: INK, align: 'left', verticalAlign: 'middle', spacingLeft: 14, spacingRight: w - LW + 8, whiteSpace: 'wrap' }, extra) }); lanes.push(c); return c; };

  // ---- heights: every row the same, unless one has much more to say
  const need = dataRows.map((r) => Math.max(tbTall(d, tbTitle(r.label, r.sub), LW - rowPad - 10, 13) + 18, ...cells.get(r).map((c, i) => (c.kind === 'text' || c.sub ? (c.kind === 'chip' ? CH + 4 : 0) + tbTall(d, tbQuote(c.kind === 'chip' ? c.sub : c.t) + (c.kind === 'text' && c.sub ? '<br>' + h(c.sub) : ''), colW[i] - 2 * side) + 20 : CH + 16)), 44));
  const top = Math.max(...need), rowH = need.map((v) => up10(top - Math.min(...need) <= 24 ? top : v));
  const stackHead = people && headIc.some(Boolean), persH = 64;
  const headH = persona ? persH + 16 : up10(Math.max(44, ...cols.map((c, i) => tbTall(d, headV(c), colW[i] - 16, 13) + (stackHead ? 58 : 22))));

  // ---- heads: a tinted strip, or a solid card head per persona
  let y = headH, strip = null;
  if (persona) {
    const H = headH + rowH.reduce((a, v) => a + v, 0);
    cols.forEach((c, i) => {
      const col = c.kind ? tbHex(d, c.kind) : solid(TB_HUES[i % TB_HUES.length], 4.5);
      back.push(d.node({ id: d.uid('persona_' + c.label), x: xs[i], y: 0, w: colW[i], h: H, value: '', connectable: '0', style: { rounded: '1', arcSize: 18, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: col, strokeWidth: LOOK.stroke } }));
      const hd = d.node({ id: d.uid('head_' + c.label), x: xs[i] + 8, y: 8, w: colW[i] - 16, h: persH, value: headV(c, '#ffffff', '#ffffff'), connectable: '0', tooltip: c.note, style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: col, strokeColor: 'none', fontFamily: sans, fontSize: 14, fontColor: '#ffffff', align: 'left', verticalAlign: 'middle', spacingLeft: headIc[i] ? 58 : 14, spacingRight: 8, container: '1', collapsible: '0' } });
      if (headIc[i]) { const S = /^avatar\//.test(headIc[i]) ? 46 : 40; tbIcon(d, headIc[i], 'white', S === 46 ? 6 : 10, (persH - S) / 2, S, hd.id); }
    });
    if (spec.rowHeader) text(0, 8, LW, persH, cap(spec.rowHeader), { spacingLeft: 14, fontSize: 10 });
  } else {
    strip = lane(0, W, headH, `<b>${h(upper(spec.rowHeader || ''))}</b>`, { fontSize: 10, fontColor: TB_DETAIL });
    cols.forEach((c, i) => {
      const col = c.kind ? tbHex(d, c.kind) : 'navy';
      if (stackHead) {
        if (headIc[i]) tbIcon(d, headIc[i], col, Math.round(xs[i] + colW[i] / 2 - 16), 12, 32);
        text(xs[i], headIc[i] ? 48 : 0, colW[i], headH - (headIc[i] ? 54 : 0), headV(c), { fontSize: 13, align: 'center', verticalAlign: headIc[i] ? 'top' : 'middle', spacingLeft: 6, spacingRight: 6 });
        return;
      }
      if (c.kind && !headIc[i]) d.node({ id: d.uid('mark'), x: xs[i] + side, y: headH - 4, w: colW[i] - 2 * side, h: 4, value: '', connectable: '0', style: { fillColor: col, strokeColor: 'none' } });
      const lw = Math.min(colW[i] - 2 * side, measure(headV(c), { fontFamily: sans, fontSize: 13 }, 0).w * 1.04 + 4), ic = headIc[i] ? 28 : 0;
      const x0 = centred[i] ? xs[i] + Math.round((colW[i] - lw - ic) / 2) : xs[i] + side;
      if (ic) tbIcon(d, headIc[i], c.kind ? col : 'line', x0 - 2, Math.round((headH - 24) / 2), 24);
      text(centred[i] && !ic ? xs[i] + 4 : x0 + ic, 0, centred[i] && !ic ? colW[i] - 8 : xs[i] + colW[i] - x0 - ic - 6, headH, headV(c), { fontSize: 13, align: centred[i] && !ic ? 'center' : 'left' });
    });
  }

  // ---- rows
  const used = new Set(), letters = new Set(), bands = [];
  let none = false, ri = -1, gi = -1, from = 0;
  const rule = (to) => { if (!persona && to > from) lines.push(tbLine(d, strip.id, LW, from, LW, to, TB_RULE2)); };
  for (const r of rows) {
    if (r.section) {
      gi++; rule(y);
      const k = r.kind ? strongOf(d.kind(r.kind, false)) : TB_HUES[gi % TB_HUES.length], b = lane(y, W, 38, `<b>${h(r.section)}</b>`, { spacingLeft: !groupIc[gi] ? 14 : rowPad > 14 ? rowPad : 48, spacingRight: 14 });
      bands.push([b, k]);
      // a tile, or a line icon where the rows below have the tiles
      if (groupIc[gi]) tbIcon(d, groupIc[gi], rowPad > 14 ? 'line:' + (r.kind ? k : TB_FILL[TB_TILES[gi % TB_TILES.length]]) : r.kind ? k : TB_TILES[gi % TB_TILES.length], 14, y + (rowPad > 14 ? 5 : 7), rowPad > 14 ? 28 : 24);
      y += 38; from = y; continue;
    }
    ri++;
    const H = rowH[ri];
    lane(y, persona ? LW : W, H, tbTitle(r.label, r.sub), { spacingLeft: rowPad, spacingRight: persona ? 8 : W - LW + 8 }).tooltip = r.note;
    if (rowIc[ri]) tbIcon(d, rowIc[ri], type === 'persona-map' ? 'line' : type === 'test-strategy' ? TB_TILES[ri % TB_TILES.length] : 'teal', 14, y + Math.round((H - RI) / 2), RI);
    cells.get(r).forEach((c, i) => {
      const x = xs[i], w = colW[i], mid = y + H / 2;
      if (persona && ri) lines.push(tbLine(d, back[i].id, x + side, y, x + w - side, y, TB_RULE));
      if (c.kind === 'none') { none = true; text(x + (centred[i] ? 0 : side), y, w - (centred[i] ? 0 : 2 * side), H, '-', { align: centred[i] ? 'center' : 'left', fontSize: 14, fontColor: TB_DASH }); return; }
      if (c.kind === 'text') { text(x + (centred[i] ? 4 : side), y, w - (centred[i] ? 8 : 2 * side), H, (c.ink ? `<b>${h(c.t)}</b>` : tbQuote(c.t)) + (c.sub ? '<br>' + tbFont(h(c.sub), 11, LOOK.sub) : ''), Object.assign({ align: centred[i] ? 'center' : 'left' }, c.ink ? { fontColor: c.ink } : {})); return; }
      if (c.kind === 'letters') {
        const x0 = Math.round(x + (w - 4 * SQ - 3 * SQG) / 2);
        LETTERS.forEach((l, j) => {
          const on = c.t.includes(l), col = c.color || (l === 'D' ? '#ba0517' : tbHex(d, 'salesforce'));
          if (on && !c.color) letters.add(l);
          d.node({ id: d.uid('perm'), x: x0 + j * (SQ + SQG), y: Math.round(mid - SQ / 2), w: SQ, h: SQ, value: `<b>${l}</b>`, connectable: '0', tooltip: (on ? '' : 'No ') + letterName[l].toLowerCase(), style: Object.assign({ rounded: '1', arcSize: 7, absoluteArcSize: '1', strokeColor: 'none', fontFamily: sans, fontSize: 11, align: 'center', verticalAlign: 'middle', whiteSpace: undefined }, on ? { fillColor: col, fontColor: '#ffffff' } : { fillColor: '#eef2f8', sfdTint: '1', fontColor: '#8a97ab' }) });
        });
        if (c.color) used.add(c.t);
        return;
      }
      used.add(c.t);
      const subH = c.sub ? tbTall(d, h(c.sub), w - 2 * side - 4, 11) + 2 : 0, cx = Math.round(centred[i] ? x + (w - CW) / 2 : x + side), cy = Math.round(mid - (CH + (subH ? subH + 3 : 0)) / 2);
      const chip = d.node({ id: d.uid('val'), x: cx, y: cy, w: CW, h: CH, value: `<b>${h(c.t)}</b>`, connectable: '0', style: { rounded: '1', arcSize: tiny ? 9 : CH, absoluteArcSize: '1', fillColor: c.color, strokeColor: 'none', fontFamily: sans, fontSize: tiny ? 13 : 11, fontColor: '#ffffff', align: marked ? 'left' : 'center', verticalAlign: 'middle', spacingLeft: marked ? 28 : undefined, whiteSpace: undefined, container: marked ? '1' : undefined, collapsible: marked ? '0' : undefined } });
      if (marked) tbPicture(d, tbSvg(TB_MARK[c.mark], '#ffffff', null, 2.8), 10, (CH - 13) / 2, 13, chip.id);
      if (subH) text(x + side, cy + CH + 3, w - 2 * side, subH, h(c.sub), { fontSize: 11, fontColor: LOOK.sub, align: centred[i] ? 'center' : 'left' });
    });
    y += H;
  }
  rule(y);

  // ---- key: only what the table does not spell out
  const swatch = (t, fill, label, extra) => d.legendExtra.push({ swatch: { text: t, style: Object.assign({ fillColor: fill, strokeColor: 'none', fontColor: '#ffffff' }, extra) }, label });
  const quiet = { sfdTint: '1', fontColor: TB_SLATE };
  if (letters.size) { for (const l of LETTERS) if (letters.has(l)) swatch(l, l === 'D' ? '#ba0517' : tbHex(d, 'salesforce'), letterName[l]); swatch('', '#eef2f8', 'Not granted', { sfdTint: '1', strokeColor: TB_RULE2 }); }
  const colorOf = new Map(all.filter((c) => c.color).map((c) => [c.t, c.color]));
  for (const t of Object.keys(valueKinds)) if (used.has(t) && colorOf.has(t) && (valueLabels[t] || t.length < 3)) swatch(t.length === 1 ? t : '', colorOf.get(t), !valueLabels[t] ? t : t.length === 1 ? valueLabels[t] : `${t} · ${valueLabels[t]}`);
  if (none && (letters.size || tiny || valueLabels['—'])) swatch('-', '#eef2f8', valueLabels['—'] || (type === 'raci' ? 'Not involved' : type === 'permission-matrix' ? 'No access' : 'None'), quiet);

  stackLanes(lanes);
  for (const c of lanes) c.style.fillColor = '#fcfcfd';
  for (const [b, k] of bands) Object.assign(b.style, { fillColor: headBand(k), sfdTint: '2' });
  if (persona) for (const c of lanes) Object.assign(c.style, { fillColor: '#f3f6fb', sfdTint: '2' });
  if (strip) Object.assign(strip.style, { fillColor: '#eef2f8', sfdTint: '2' });
  d.cells = [...lanes, ...back, ...lines, ...d.cells.filter((c) => !lanes.includes(c) && !back.includes(c))];
  return W;
}

// ---- quadrants and the risk map. The three must not look alike (user, 2026-12-28), after how Salesforce draws them on Trailhead:
// solid navy axis arrows that carry the axis name and Low / High; one colour per quadrant; white cards on it.
//   prioritization - a head per quadrant, cards with their scores and their priority
//   stakeholder    - a solid strategy rail per quadrant, cards with the current stance
//   risk           - a strong heat grid with the score, the risks in their cells, the risk register beside it
const Q_NAVY = '#032d60', Q_DETAIL = '#36425c', Q_SLATE = '#4f6a9c', Q_MARK = '#6b7c98', Q_BAR = 36, Q_HEAD = 56, Q_AX = 66, Q_GAP = 14;
const qSmall = (t, color = Q_DETAIL, size = 11) => `<font style="font-size:${size}px" color="${color}">${h(t)}</font>`;
const qColor = (d, kind) => { const c = strongOf(d.kind(kind, false)); const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) < 20 ? Q_SLATE : c; }; // a grey kind becomes a cool slate, never a dull grey
const qSvg = (box, body) => styleImage('data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`).toString('base64'));
const qImage = (d, image, x, y, w, hh, parent = '1') => d.node({ id: d.uid('ico'), x, y, w, h: hh, value: '', parent, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image, part: '1', pointerEvents: '0' } });
// a line icon on a tile of any colour (the tile/ icons know nine); products and logos keep their own picture
function qIcon(d, key, x, y, size, parent, fill, ink = '#ffffff') {
  const r = resolveIcon(/\//.test(key) ? key : 'generic/' + key) || resolveIcon(key);
  if (!r) { d.warnings.push(`icon not found: ${key}`); return; }
  if (!/^generic\//.test(r.key)) { d.icon(r.key, x, y, size, parent); return; }
  const s = Buffer.from(String(r.entry.uri).split(',')[1] || '', 'base64').toString('utf8'), body = s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '');
  qImage(d, qSvg('0 0 100 100', `<rect width="100" height="100" rx="18" fill="${fill}"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g>`), x, y, size, size, parent);
}
// an icon for the usual backlog items; "icon" names another one, false leaves it out. Quadrants and stakeholders have one only when the spec names it
const Q_ITEM_ICONS = [[/agentforce|\bagent (for|that)/i, 'product/agentforce'], [/data (360|cloud)/i, 'product/data_360'], [/mulesoft/i, 'product/mulesoft'], [/portal|self.?service|web ?site/i, 'globe'], [/secur|ciso|\bsso\b|privacy|consent/i, 'shield_check'], [/works council|union|\bhr\b|people/i, 'scale'], [/legal|compliance|regulat/i, 'gavel'], [/\bcfo\b|financ|invoice|payment|pric/i, 'calculator'], [/architect|\bit\b|\bcio\b|\bcto\b|infrastr/i, 'network'], [/market|campaign|\bcmo\b/i, 'megaphone'], [/service|support|contact cent|call/i, 'headset'], [/customer/i, 'smile'], [/sales|revenue|opportunit|forecast/i, 'trending_up'], [/rout|automat|approv/i, 'workflow'], [/search|knowledge/i, 'book_open'], [/\berp\b|sync|integrat|\bapi\b|interface/i, 'plug'], [/mail|template/i, 'mail'], [/mobile|\bapp\b/i, 'smartphone'], [/report|dashboard|analytic/i, 'gauge'], [/data|migrat/i, 'database'], [/train|learn/i, 'graduation_cap'], [/partner|vendor|supplier/i, 'handshake'], [/lead(er)?s?\b|manager/i, 'clipboard_list']];
const qPick = (list, text, other) => (list.find(([re]) => re.test(text)) || [])[1] || other;
// the two arrows meet in the corner under the board: a bar with a head, the axis name, Low and High and thin lines between
function qAxes(d, X, Y, W, H, xa, ya, ends) {
  const sans = d.skin.sans, white = { fontFamily: sans, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined };
  const bx = (Q_HEAD - Q_BAR) / 2, by = Y + H + 20, bottom = by + Q_BAR, tip = Q_HEAD / 2; // bar of 36, head 56 wide and 28 long
  const arrow = (id, axis, x, y, w, hh, up) => {
    const bar = d.node({ id: d.uid(id), x, y, w, h: hh, value: axis.label ? `<b>${h(axis.label)}</b>` : '', connectable: '0', style: Object.assign({ fillColor: Q_NAVY, strokeColor: 'none', fontSize: 14 }, white, up ? { horizontal: '0' } : {}) });
    const len = up ? hh : w, half = axis.label ? textWidth(String(axis.label), 14, true, sans) / 2 + 12 : 0, mid = len / 2;
    // at = distance from the corner side of the bar
    const put = (t, at, s) => d.text(up ? 0 : at, up ? hh - at - s : 0, up ? Q_BAR : s, up ? s : Q_BAR, `<b>${h(t)}</b>`, Object.assign({ fontSize: 12 }, white, up ? { horizontal: '0' } : {}), bar.id);
    const rule = (a, b) => { if (b - a < 24) return; const p = (v) => (up ? { x: x + Q_BAR / 2, y: y + hh - v } : { x: x + v, y: y + Q_BAR / 2 }); d.edge({ id: d.uid('rule'), style: { endArrow: 'none', strokeColor: '#7f97b8', strokeWidth: 1.2, rounded: '0', jumpStyle: 'none', sfdOf: bar.id }, sourcePoint: p(a), targetPoint: p(b) }); };
    if (!ends) { rule(Q_AX - bx, mid - half); rule(mid + half, len - 6); return; }
    const lo = String(axis.low || 'Low'), hi = String(axis.high || 'High'), lw = Math.ceil(textWidth(lo, 12, true, sans)) + 8, hw = Math.ceil(textWidth(hi, 12, true, sans)) + 8, s0 = Q_AX - bx;
    if (half && mid - half + 8 < s0 + lw) d.warnings.push(`the axis name "${axis.label}" is too long for its arrow: shorten it`);
    put(lo, s0, lw); put(hi, len - hw - 6, hw);
    rule(s0 + lw + 8, mid - half); rule(mid + half, len - hw - 14);
  };
  arrow('axis_y', ya, bx, Y + tip - 0.5, Q_BAR, bottom - Y - tip + 0.5, true);
  arrow('axis_x', xa, bx, by, X + W - tip - bx + 0.5, Q_BAR, false);
  qImage(d, qSvg('0 0 56 28', `<path d="M28 0L56 28H0z" fill="${Q_NAVY}"/>`), 0, Y, Q_HEAD, tip);
  qImage(d, qSvg('0 0 28 56', `<path d="M28 28L0 56V0z" fill="${Q_NAVY}"/>`), X + W - tip, by + Q_BAR / 2 - Q_HEAD / 2, tip, Q_HEAD);
}
// Every card gets the free place nearest to its real value: a grid of equal places, so cards never touch and always line up.
function qPlaces(items, cols, rows) {
  const spots = Array.from({ length: cols * rows }, (_, i) => ({ c: i % cols, r: Math.floor(i / cols) }));
  const cost = (it, s) => ((s.c + 0.5) / cols - it.u) ** 2 + ((s.r + 0.5) / rows - it.v) ** 2;
  const at = []; // place -> item
  for (const it of items) { let b = -1; spots.forEach((s, i) => { if (!at[i] && (b < 0 || cost(it, s) < cost(it, spots[b]))) b = i; }); at[b] = it; }
  for (let more = true, n = 0; more && n++ < 50;) { // swap while it brings the cards nearer to their values
    more = false;
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
      const now = (at[i] ? cost(at[i], spots[i]) : 0) + (at[j] ? cost(at[j], spots[j]) : 0), then = (at[i] ? cost(at[i], spots[j]) : 0) + (at[j] ? cost(at[j], spots[i]) : 0);
      if (then < now - 1e-9) { [at[i], at[j]] = [at[j], at[i]]; more = true; }
    }
  }
  return spots.map((s, i) => ({ it: at[i], c: s.c, r: s.r })).filter((p) => p.it);
}
const qContact = (ink) => qSvg('0 0 24 24', `<g fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.7 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/></g>`); // a speech bubble: who keeps the contact
const Q_STANCE = [[/champion|advocate|sponsor/i, '#2e844a'], [/support|positive/i, '#0176d3'], [/concern|sceptic|skeptic|unsure/i, '#ca8501'], [/critic|resist|oppos|block|negative/i, '#ba0517']];

function buildQuadrant(d, spec, targetW = 0) {
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const n = spec.grid || 2;
  if (n > 2 || spec.heat) return buildRiskMap(d, spec, n, targetW);
  const sans = d.skin.sans, INK = d.ink.text, people = spec.type === 'stakeholder-map', ranked = spec.type === 'prioritization-matrix';
  const xa = spec.xAxis || {}, ya = spec.yAxis || {}, axis = (a) => ({ label: a.label, low: a.low || (a.labels || [])[0], high: a.high || (a.labels || [])[1] });
  const zones = [0, 1, 2, 3].map((i) => { const q = (spec.quadrants || [])[i], o = typeof q === 'string' ? { label: q } : Object.assign({}, q); o.col = qColor(d, o.kind || ['warning', 'success', 'muted', 'salesforce'][i]); o.items = []; return o; }); // no icon on a quadrant by itself: the cards are what counts (user, 2026-12-28)
  for (const z of zones) groupIconNote(d, z.label, z.icon);
  if (people && (spec.items || []).some((it) => it.icon)) d.warnings.push('leave the icons off the people in a stakeholder map: names and stance come first');
  const CWID = spec.cellWidth ? Math.max(people ? 480 : 240, spec.cellWidth - Q_GAP) : Math.floor((Math.max(QUAD_MIN_W, targetW) - Q_AX - Q_GAP) / 2);
  const PAD = 14, RAIL = people ? 180 : 0, inner = CWID - PAD * 2 - (RAIL ? RAIL + PAD : 0), cols = clamp(Math.floor((inner + Q_GAP) / (190 + Q_GAP)), 1, people ? 2 : 3), BW = Math.floor((inner - Q_GAP * (cols - 1)) / cols);

  // ---- what each card says; all cards have one size
  const last = (t) => { const w = String(t || '').trim().split(/\s+/).pop() || ''; return w.charAt(0).toUpperCase() + w.slice(1); };
  const score = (v) => clamp(Math.round(v * 10), 1, 10), wrapAt = (size) => ({ fontFamily: sans, fontSize: size, align: 'left', whiteSpace: 'wrap' });
  const all = (spec.items || []).map((it) => {
    const fx = clamp(it.x === undefined ? 0.5 : it.x, 0, 1), fy = clamp(it.y === undefined ? 0.5 : it.y, 0, 1), qi = (fy >= 0.5 ? 0 : 2) + (fx >= 0.5 ? 1 : 0), label = String(it.label || it.id || '');
    const o = { it, label, fx, fy, qi, u: fx >= 0.5 ? (fx - 0.5) * 2 : fx * 2, v: fy >= 0.5 ? (1 - fy) * 2 : 1 - fy * 2 };
    o.icon = it.icon === false ? null : it.icon || (people ? null : qPick(Q_ITEM_ICONS, label, 'lightbulb'));
    o.sub = it.sub !== undefined ? String(it.sub) : ranked && xa.label && ya.label ? `${last(ya.label)} ${score(fy)} · ${last(xa.label)} ${score(fx)}` : '';
    zones[qi].items.push(o);
    return o;
  });
  // the priority: quadrant by quadrant, inside one the most value for the effort first; only where low on the x axis is better
  if (ranked && /effort|cost|complex|time|risk/i.test(xa.label || '')) [...all].sort((a, b) => a.qi - b.qi || b.fy / Math.max(b.fx, 0.05) - a.fy / Math.max(a.fx, 0.05)).forEach((o, i) => { o.rank = i + 1; });
  for (const o of all) if (o.it.rank !== undefined) o.rank = o.it.rank;
  const TILE = 32, TX = 54, hasRank = all.some((o) => o.rank);
  const valueOf = (o) => `<b>${h(o.label)}</b>` + (o.sub ? `<br>${qSmall(o.sub)}` : '');
  for (const o of all) { o.tx = o.icon ? TX : 14; o.right = hasRank ? 38 : 8; o.th = Math.ceil(measure(valueOf(o), wrapAt(13), BW - o.tx - o.right).h); }
  const foot = all.some((o) => o.it.stance || o.it.owner), TH = Math.max(all.some((o) => o.icon) ? TILE : 0, ...all.map((o) => o.th)), CH = up10(TH + 22) + (foot ? 26 : 0);

  // ---- the panels: a tint of their colour, with a head (or, for people, a solid rail that says how to engage)
  const lead = (z) => `<b>${h(z.label || '')}</b>`;
  const HEAD = RAIL || !zones.some((z) => z.label) ? 0 : 64, rows = Math.max(2, ...zones.map((z) => Math.ceil(z.items.length / cols)));
  const railText = (z) => [z.group && `<b>${qSmall(z.group, '#ffffff', 12)}</b>`, z.sub && qSmall(z.sub, '#ffffff', 12)].filter(Boolean).join('<br>');
  const railH = RAIL ? Math.max(...zones.map((z) => (z.icon ? 68 : 16) + measure(lead(z), wrapAt(17), RAIL - 32).h + 6 + measure(railText(z), wrapAt(12), RAIL - 32).h + 16)) : 0;
  const PH = Math.max(spec.cellHeight || 0, HEAD + (HEAD ? 0 : PAD) + rows * CH + (rows - 1) * Q_GAP + PAD, railH + PAD * 2, Math.ceil(textWidth(String(ya.label || ''), 14, true, sans) / 2 + textWidth(String(axis(ya).low || 'Low'), 12, true, sans)) + 66); // the upright arrow has room for its words
  zones.forEach((z, qi) => {
    const x = Q_AX + (qi % 2) * (CWID + Q_GAP), y = qi < 2 ? 0 : PH + Q_GAP, fill = solid(z.col, 4.6);
    const panel = d.node({ id: d.uid('q_' + (z.label || qi)), x, y, w: CWID, h: PH, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: mixHex(z.col, 0.13), sfdTint: '2', strokeColor: mixHex(z.col, 0.45), strokeWidth: 1, fontFamily: sans, fontColor: INK, container: '1', collapsible: '0', recursiveResize: '0' } });
    const plain = { text: '', strokeColor: 'none', fillColor: 'none', fontFamily: sans, align: 'left', whiteSpace: 'wrap', part: '1' };
    if (RAIL) {
      const rail = d.node({ id: d.uid('rail'), x: PAD, y: PAD, w: RAIL, h: PH - PAD * 2, value: '', parent: panel.id, connectable: '0', style: { rounded: '1', arcSize: 14, absoluteArcSize: '1', fillColor: fill, strokeColor: 'none', container: '1', collapsible: '0' } });
      if (z.icon) qIcon(d, z.icon, 18, 18, 36, rail.id, '#ffffff', fill);
      const ty = z.icon ? 64 : 16, th = Math.ceil(measure(lead(z), wrapAt(17), RAIL - 32).h) + 2;
      d.text(16, ty, RAIL - 28, th, lead(z), { ...plain, fontSize: 17, fontColor: '#ffffff', verticalAlign: 'top' }, rail.id);
      if (railText(z)) d.text(16, ty + th + 6, RAIL - 28, PH - PAD * 2 - ty - th - 16, railText(z), { ...plain, fontSize: 12, fontColor: '#ffffff', verticalAlign: 'top' }, rail.id);
    } else {
      if (z.icon) qIcon(d, z.icon, PAD, 14, 36, panel.id, fill);
      const tag = z.badge ? up10(textWidth(String(z.badge), 12, true, sans) + 26) : 0, tx = z.icon ? PAD + 48 : PAD + 2;
      if (z.label) d.text(tx, 10, CWID - tx - tag - PAD - 8, 44, lead(z) + (z.sub ? `<br>${qSmall(z.sub, Q_DETAIL, 12)}` : ''), { ...plain, fontSize: 18, fontColor: INK, verticalAlign: 'middle' }, panel.id);
      if (tag) d.node({ id: d.uid('badge'), x: CWID - PAD - tag, y: 20, w: tag, h: 24, value: `<b>${h(z.badge)}</b>`, parent: panel.id, connectable: '0', style: { rounded: '1', arcSize: 24, absoluteArcSize: '1', fillColor: fill, strokeColor: 'none', fontFamily: sans, fontSize: 12, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1', sfdBadge: '1' } });
    }
    const X0 = RAIL ? RAIL + PAD * 2 : PAD, Y0 = HEAD || PAD, slack = (PH - Y0 - PAD - rows * CH) / Math.max(1, rows - 1); // the rows fill the panel
    for (const p of qPlaces(z.items, cols, rows)) {
      const o = p.it, it = o.it, k = it.kind && d.kind(it.kind), col = k ? qColor(d, it.kind) : z.col, strong = solid(col, 4.6), top = Math.round((CH - (foot ? 26 : 0) - TILE) / 2);
      const card = d.node({ id: d.uid('item_' + (it.id || o.label)), x: X0 + p.c * (BW + Q_GAP), y: Math.round(Y0 + p.r * (CH + slack)), w: BW, h: CH, value: valueOf(o), parent: panel.id, tooltip: it.note, link: it.link, style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: col, strokeWidth: LOOK.stroke, fontFamily: sans, fontSize: 13, fontColor: INK, align: 'left', verticalAlign: 'middle', spacingLeft: o.tx, spacingRight: o.right, spacingBottom: foot ? 26 : undefined, whiteSpace: 'wrap', container: '1', collapsible: '0' } });
      if (o.icon) qIcon(d, o.icon, 12, top, TILE, card.id, strong);
      if (o.rank) d.node({ id: d.uid('rank'), x: BW - 32, y: Math.round((CH - (foot ? 26 : 0) - 22) / 2), w: 22, h: 22, value: `<b>${h(o.rank)}</b>`, parent: card.id, connectable: '0', style: { rounded: '1', arcSize: 22, absoluteArcSize: '1', fillColor: strong, strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
      let fx = o.icon ? o.tx : o.tx + 2;
      if (it.stance) {
        const w = Math.ceil(textWidth(String(it.stance), 10, true, sans)) + 18, sc = solid(qPick(Q_STANCE, it.stance, Q_SLATE), 4.6);
        d.node({ id: d.uid('stance'), x: fx, y: CH - 30, w, h: 18, value: `<b>${h(it.stance)}</b>`, parent: card.id, connectable: '0', style: { rounded: '1', arcSize: 18, absoluteArcSize: '1', fillColor: sc, strokeColor: 'none', fontFamily: sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1', sfdBadge: '1', sfdBadgePos: 'bl' } });
        fx += w + 8;
      }
      if (it.owner) {
        const t = String(it.owner); if (textWidth(t, 11, false, sans) > BW - fx - 22) d.warnings.push(`owner "${t}" is too long for its card: shorten it`);
        // the words hold their icon, so both can be changed in the editor
        const who = d.text(fx, CH - 30, BW - fx - 6, 18, h(t), { ...plain, part: undefined, fontSize: 11, fontColor: Q_DETAIL, verticalAlign: 'middle', whiteSpace: undefined, spacingLeft: 16, sfdMini: '1', container: '1', collapsible: '0' }, card.id);
        qImage(d, qContact(Q_MARK), 0, 2, 14, 14, who.id).style.pointerEvents = undefined;
      }
    }
  });
  const W = CWID * 2 + Q_GAP;
  qAxes(d, Q_AX, 0, W, PH * 2 + Q_GAP, axis(xa), axis(ya), true);
  if (hasRank) d.legendExtra.push({ swatch: { text: '1', style: { arcSize: 20, fillColor: Q_NAVY, strokeColor: 'none', fontFamily: sans, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle' } }, label: 'Priority' });
  const stanceAt = (t) => { const i = Q_STANCE.findIndex(([re]) => re.test(t)); return i < 0 ? 1.5 : i; }; // best first, neutral in the middle
  for (const s of [...new Set(all.map((o) => o.it.stance).filter(Boolean))].sort((a, b) => stanceAt(a) - stanceAt(b))) d.legendExtra.push({ swatch: { style: { arcSize: 20, fillColor: solid(qPick(Q_STANCE, s, Q_SLATE), 4.6), strokeColor: 'none' } }, label: String(s) });
  if (all.some((o) => o.it.owner)) d.legendExtra.push({ swatch: { style: { shape: 'image', html: '1', aspect: 'fixed', imageAspect: '1', image: qContact(Q_MARK), strokeColor: 'none' } }, label: 'Who keeps the contact' });
  return Q_AX + W; // the right edge of the board
}

// The four levels of a risk score (likelihood x impact): low up to 4, medium up to 9, high up to 14, extreme from 15 on a 5x5 grid
const Q_RISK = { success: ['#2e844a', '#b5dfc1', 'Low', 'accept and watch'], warning: ['#a86403', '#fbe08c', 'Medium', 'reduce by plan'], danger: ['#c64f00', '#f9b98a', 'High', 'mitigate now'], extreme: ['#ba0517', '#f08f8c', 'Extreme', 'escalate now'] };
function buildRiskMap(d, spec, n, targetW) {
  const sans = d.skin.sans, INK = d.ink.text, xa = spec.xAxis || {}, ya = spec.yAxis || {}, xl = xa.labels || [], yl = ya.labels || [], own = spec.heatLabels || {}, CG = 6;
  const levels = own.danger && !own.extreme ? 3 : 4; // older specs name three levels
  const levelOf = (s) => { const r = s / (n * n); return s === 1 || r <= 0.161 ? 'success' : r <= 0.361 ? 'warning' : r < 0.6 && levels === 4 ? 'danger' : levels === 4 ? 'extreme' : 'danger'; };
  const lookOf = (l) => (levels === 3 && l === 'danger' ? [...Q_RISK.extreme.slice(0, 2), ...Q_RISK.danger.slice(2)] : Q_RISK[l]);
  const nameOf = (l) => String(own[l] || Q_RISK[l][2]).split(/[:(]/)[0].trim();
  const wrapAt = (size) => ({ fontFamily: sans, fontSize: size, align: 'left', whiteSpace: 'wrap' });
  const plain = { fontFamily: sans, align: 'left', verticalAlign: 'middle', whiteSpace: 'wrap' };
  const risks = (spec.items || []).map((it, i) => {
    const x = clamp(Math.round(it.x || 1), 1, n), y = clamp(Math.round(it.y || 1), 1, n), full = String(it.label || it.id || ''), m = full.match(/^([A-Z]{1,3}-?\d+)[\s:.-]+(.+)$/);
    return { it, x, y, s: x * y, level: levelOf(x * y), no: String(it.id && /^[A-Za-z]{0,3}-?\d+$/.test(it.id) ? it.id : m ? m[1] : 'R' + (i + 1)), label: m ? m[2] : full };
  });

  // ---- sizes: the map on the left, the register on the right, both equally high
  const hasReg = risks.length > 0, REG = hasReg ? (risks.some((r) => r.it.owner) ? 620 : 500) : 0, RG = hasReg ? 24 : 0;
  const LW = yl.length ? up10(Math.max(...yl.map((t) => textWidth(String(t), 12, true, sans))) + 10) : 0, X = Q_AX + LW;
  const total = Math.max(QUAD_MIN_W, targetW), CW = spec.cellWidth || Math.max(116, Math.floor((total - X - REG - RG + CG) / n)), GW = CW * n - CG;
  const IDW = Math.max(28, ...risks.map((r) => Math.ceil(textWidth(r.no, 11, true, sans)) + 14)), NO = IDW + 4, cardW = CW - CG - 12;
  const under = risks.some((r) => r.label.split(/\s+/).some((w) => textWidth(w, 11, true, sans) > cardW - NO - 18)), room = cardW - (under ? 18 : NO + 18); // a name too wide beside its number stands under it
  const cells = new Map();
  for (const r of risks) { const k = r.x + ',' + r.y; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); }
  const nameV = (r) => `<b>${h(r.label)}</b>`;
  const cardH = Math.max(44, ...risks.map((r) => Math.ceil(measure(nameV(r), wrapAt(11), room).h) + (under ? 40 : 14))), most = Math.min(2, Math.max(1, ...[...cells.values()].map((l) => l.length)));
  const cols = [{ w: IDW + 30, t: 'Risk' }, { w: 0 }, { w: 74, t: 'Score' }, { w: 0, t: 'Response' }].concat(REG > 600 ? [{ w: 104, t: 'Owner' }] : []);
  const RX = X + GW + RG, RW = Math.max(REG, total - RX), flex = RW - cols.reduce((a, c) => a + c.w, 0);
  cols[1].w = Math.round(flex * 0.48); cols[3].w = flex - cols[1].w;
  cols.reduce((x, c) => { c.x = x; return x + c.w; }, 0);
  const riskV = (r) => nameV(r) + (r.it.note ? `<br>${qSmall(r.it.note)}` : '');
  const replyV = (r) => { const w = r.it.response, a = r.it.action; const t = Q_RISK[r.level][3]; return w && a ? `<b>${h(w)}</b><br>${qSmall(a)}` : w || a ? qSmall(w || a) : qSmall(t.charAt(0).toUpperCase() + t.slice(1)); };
  const list = [...risks].sort((a, b) => b.s - a.s || b.y - a.y), RHEAD = 34;
  const tall = list.map((r) => Math.max(46, Math.ceil(Math.max(measure(riskV(r), wrapAt(12), cols[1].w - 28).h, measure(replyV(r), wrapAt(12), cols[3].w - 28).h)) + 16)), rowH = tall.map(() => Math.max(...tall)); // rows of one height
  const XLAB = xl.length ? 26 : 0, below = XLAB + 20 + Q_BAR + 10; // under the cells: labels, then the axis
  let CH = spec.cellHeight || Math.max(84, Math.ceil(270 / n), cardH * most + 8 * most + CG + 8);
  const need = RHEAD + rowH.reduce((a, b) => a + b, 0), high = () => CH * n - CG + below;
  if (!spec.cellHeight && hasReg && need > high()) CH = Math.min(140, Math.ceil((need - below + CG) / n));
  const GH = CH * n - CG;

  // ---- the map
  const ranges = {};
  for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) {
    const s = i * j, l = levelOf(s), look = lookOf(l), here = cells.get(i + ',' + j) || [], x = X + (i - 1) * CW, y = (n - j) * CH;
    ranges[l] = [Math.min(s, (ranges[l] || [s])[0]), Math.max(s, (ranges[l] || [0, s])[1])];
    const cell = d.node({ id: d.uid(`cell_${i}_${j}`), x, y, w: CW - CG, h: CH - CG, value: here.length ? '' : `<b>${s}</b>`, connectable: '0', style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: look[1], sfdTint: '1', strokeColor: 'none', fontFamily: sans, fontSize: 14, fontColor: solid(look[0], 5.6), align: 'center', verticalAlign: 'middle', container: '1', collapsible: '0', recursiveResize: '0' } });
    const deep = solid(look[0], 4.6), fits = here.length <= Math.floor((CH - CG) / (cardH + 8)), chip = (r, cx, cy, parent) => d.node({ id: d.uid('no'), x: cx, y: cy, w: IDW, h: 22, value: `<b>${h(r.no)}</b>`, parent, connectable: '0', tooltip: r.label, style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: deep, strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
    const top = Math.round((CH - CG - here.length * cardH - (here.length - 1) * 8) / 2), per = Math.max(1, Math.floor((CW - CG - 10) / NO));
    here.forEach((r, k) => { // cards with the name; a crowded cell shows the numbers, the register has the names
      if (!fits) { const rowsN = Math.ceil(here.length / per), inRow = Math.min(per, here.length - Math.floor(k / per) * per); chip(r, Math.round((CW - CG - inRow * NO + 4) / 2) + (k % per) * NO, Math.round((CH - CG - rowsN * 28 + 6) / 2) + Math.floor(k / per) * 28, cell.id); return; }
      const c = d.node({ id: d.uid('item_' + (r.it.id || r.no + '_' + r.label)), x: 6, y: top + k * (cardH + 8), w: cardW, h: cardH, value: nameV(r), parent: cell.id, tooltip: r.it.note, link: r.it.link, style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: deep, strokeWidth: LOOK.stroke, fontFamily: sans, fontSize: 11, fontColor: INK, align: 'left', verticalAlign: under ? 'top' : 'middle', spacingTop: under ? 29 : undefined, spacingLeft: under ? 6 : NO + 8, spacingRight: 2, whiteSpace: 'wrap', container: '1', collapsible: '0' } });
      chip(r, 6, under ? 7 : Math.round((cardH - 22) / 2), c.id);
    });
  }
  const lab = { fontFamily: sans, fontSize: 12, fontColor: INK, verticalAlign: 'middle', whiteSpace: undefined };
  for (let i = 0; i < n; i++) {
    if (yl[i] !== undefined) d.text(Q_AX - 6, (n - 1 - i) * CH, LW - 2, CH - CG, `<b>${h(yl[i])}</b>`, { ...lab, align: 'right' });
    if (xl[i] !== undefined) d.text(X + i * CW, GH + 6, CW - CG, 20, `<b>${h(xl[i])}</b>`, { ...lab, align: 'center' });
  }
  qAxes(d, X, 0, GW, GH + XLAB, xa, ya, !(xl.length || yl.length));

  // ---- the register: the plans' panel, the worst risk on top
  if (hasReg) {
    const full = Math.max(need, high()), extra = (full - need) / list.length, lanes = [], hair = [];
    const lane = (y, hh, r) => { const c = d.node({ id: d.uid(r ? 'risk_' + r.no : 'register'), x: RX, y, w: RW, h: hh, value: '', connectable: '0', tooltip: r && r.it.note, style: { strokeColor: LOOK.greyline, fontFamily: sans, fontColor: INK } }); lanes.push(c); return c; };
    const strip = lane(0, RHEAD);
    cols.forEach((c, i) => { if (c.t) d.text(RX + c.x + (i ? 6 : 14), 0, c.w + (i ? -8 : 30), RHEAD, cap(c.t), { ...plain, fontSize: 10, fontColor: Q_DETAIL, whiteSpace: undefined }); });
    let y = RHEAD, spent = 0;
    list.forEach((r, i) => {
      const upto = Math.round(extra * (i + 1)), hh = rowH[i] + upto - spent, deep = solid(lookOf(r.level)[0], 4.6);
      spent = upto;
      lane(y, hh, r);
      d.node({ id: d.uid('no'), x: RX + 14, y: y + Math.round((hh - 24) / 2), w: IDW + 4, h: 24, value: `<b>${h(r.no)}</b>`, connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: deep, strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
      const put = (k, v, size = 12) => d.text(RX + cols[k].x + 6, y, cols[k].w - 20, hh, v, { ...plain, fontSize: size, fontColor: INK });
      put(1, riskV(r)); put(2, `<b>${r.s}</b><br>${qSmall(nameOf(r.level), deep)}`, 14); put(3, replyV(r));
      if (cols[4]) put(4, h(r.it.owner || 'To be named'));
      y += hh;
    });
    for (const c of cols.slice(2)) { d.edge({ id: d.uid('rule'), style: { endArrow: 'none', strokeColor: '#dfe5ee', strokeWidth: 1, rounded: '0', jumpStyle: 'none', sfdOf: strip.id }, sourcePoint: { x: RX + c.x - 4, y: 0 }, targetPoint: { x: RX + c.x - 4, y } }); hair.push(d.cells.pop()); }
    stackLanes(lanes);
    for (const c of lanes) c.style.fillColor = '#fcfcfd';
    Object.assign(strip.style, { fillColor: '#eef2f8', sfdTint: '2' });
    d.cells = [...lanes, ...hair, ...d.cells.filter((c) => !lanes.includes(c))];
  }
  for (const l of ['success', 'warning', 'danger', 'extreme']) if (ranges[l]) { const [a, b] = ranges[l], k = lookOf(l); d.legendExtra.push({ swatch: { style: { fillColor: k[1], sfdTint: '1', strokeColor: k[0] } }, label: own[l] || `${k[2]} (${a === b ? a : a + ' to ' + b}): ${k[3]}` }); }
  return RX + (hasReg ? RW : -RG);
}

// ---- board: a story map after Jeff Patton (the backbone of activities as solid arrows, release slices as lanes of one panel),
// and with the same cards a board of columns (MoSCoW, kanban) or a grid with row labels (SWOT). One gap everywhere: BD.gap is
// the clear space around the cards on all four sides and between them; every card has the same width and height.
const BD = { gap: 12, notch: 14, detail: '#36425c', navy: '#032d60', slate: '#5a7299', grid: '#dfe5ee', grid2: '#c3cddb', chip: 20, foot: 18, minW: 1200, ownW: 960 };
const BD_STAGE = ['#0176d3', '#0b827c', '#5a1ba9', '#dd5a1b', '#8a2f7b', '#2e844a']; // activities without a kind; indigo stays free for AI
// icons for the usual columns and rows; each can name its own
const BD_ICON = [[/^must\b/i, 'badge_check'], [/^should\b/i, 'trending_up'], [/^could\b|^opportunit(y|ies)$|\bideas?\b/i, 'lightbulb'], [/^won.?t\b|\bbacklog|\barchive/i, 'archive'], [/\bblocked|^weakness|^harmful/i, 'triangle_alert'], [/^threat/i, 'siren'], [/^strength/i, 'zap'], [/^helpful/i, 'trending_up'], [/\bto.?do\b|\bready\b|^new$/i, 'clipboard_list'], [/\bprogress\b|^doing\b/i, 'timer'], [/\breview|\btest|\bqa\b/i, 'file_search'], [/\bdone\b/i, 'badge_check'], [/^internal\b/i, 'building_2'], [/^external\b/i, 'globe'],
  [/\bmvp\b|\bpilot\b|\brelease 1\b|^first\b/i, 'rocket'], [/\blater\b|\bfuture\b|^next\b/i, 'hourglass'], [/\brelease|\bphase|\bwave|\bsprint/i, 'layers'], [/\bplan|\bschedul|\bbook/i, 'calendar'], [/\btravel|\bdeliver|\bship/i, 'truck'], [/\bclose|\bcomplete|\bsign\b/i, 'file_check'], [/\bfollow|\bfeedback|\bcare\b/i, 'smile'], [/\brepair|\bfix|\bjob\b|\binstall|\bbuild/i, 'wrench'], [/\bsearch|\bfind|\bdiscover/i, 'search'], [/\bbuy|\border\b|\bcart\b/i, 'shopping_cart'], [/\bpay|\binvoice|\bbill/i, 'credit_card'], [/\bcontact|\bcall/i, 'phone'], [/\breport|\banaly|\binsight/i, 'gauge']];
const bdIconKey = (o) => { if (o.icon === false) return null; if (o.icon) return resolveIcon('generic/' + o.icon) ? 'generic/' + o.icon : o.icon; const m = BD_ICON.find(([re]) => re.test(o.label || '')); return m ? 'generic/' + m[1] : null; };
// a line icon on a tile of its own colours (white on the solid arrows, solid on the lanes); a picture icon stays as it is
const bdTile = (key, bg, fg) => {
  const r = resolveIcon(key); if (!r) return null;
  if (!/^generic\//.test(r.key)) return styleImage(r.entry.uri);
  const s = Buffer.from(String(r.entry.uri).split(',')[1] || '', 'base64').toString('utf8'), body = s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '');
  return styleImage('data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${bg}"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="${fg}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`).toString('base64'));
};

function buildBoard(d, spec) {
  const cols = (spec.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c)), n = cols.length;
  if (!n) throw new Error('a board needs "columns"');
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const sans = d.skin.sans, INK = d.ink.text, G = BD.gap;
  const hasRows = !!(spec.rows && spec.rows.length), rows = hasRows ? spec.rows : [{ label: '', cells: cols.map((c) => c.cards || []) }];
  const named = rows.some((r) => r.label);
  // activities in order are arrows; the sides of a SWOT, priorities, or columns without rows are plain heads
  const plain = cols.every((c) => /^(helpful|harmful|strengths?|weakness(es)?|opportunit(y|ies)|threats?|positives?|negatives?|(must|should|could|won.?t)\b.*)$/i.test(String(c.label || '').trim()));
  const arrows = hasRows && (spec.backbone === undefined ? named && !plain : !!spec.backbone);
  const colorOf = (kind, other) => { if (!kind) return other; const c = strongOf(d.kind(kind, false)), v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) < 20 ? BD.slate : c; };
  const colCol = cols.map((c, i) => colorOf(c.kind, arrows ? BD_STAGE[i % BD_STAGE.length] : '#0176d3'));
  // icons on all heads or on none, so the row stays even; a named icon always shows
  const iconsOf = (list) => { const keys = list.map(bdIconKey), all = keys.every((k) => k && resolveIcon(k)); return keys.map((k, i) => (all || list[i].icon ? k : null)); };
  const colIcon = iconsOf(cols), rowIcon = named ? iconsOf(rows) : [];
  const css = (size, extra) => Object.assign({ fontFamily: sans, fontSize: size, align: 'left', whiteSpace: 'wrap' }, extra);
  const high = (v, size, w) => (v ? Math.ceil(measure(v, css(size), w).h) : 0);
  const named2 = (t, sub, color, size = 11) => `<b>${h(t)}</b>` + (sub ? `<br><font style="font-size:${size}px" color="${color}">${h(sub)}</font>` : '');
  const image = (img, x, y, s, parent) => img && d.node({ id: d.uid('ico'), x, y, w: s, h: s, value: '', parent, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: img, part: '1', pointerEvents: '0' } });
  const chipW = (t) => up10(textWidth(t, 10, true) + 18);
  const chip = (id, x, y, t, fill, hh, parent) => d.node({ id: d.uid(id), x, y, w: chipW(t), h: hh, value: `<b>${h(t)}</b>`, parent, connectable: '0', style: { rounded: '1', arcSize: hh, absoluteArcSize: '1', fillColor: fill, strokeColor: 'none', fontFamily: sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });

  // ---- one size for all cards
  const perRow = Math.max(1, spec.cardsPerRow || 1), CG = hasRows ? 0 : G; // columns without rows stand apart
  const LW = named ? 200 : 0, blockW = (cw) => G * 2 + cw * perRow + G * (perRow - 1);
  const fit = Math.floor((((spec.cardWidth ? BD.ownW : BD.minW) - LW - CG * (n - 1)) / n - G * (perRow + 1)) / perRow); // few columns: wider cards, so the board is as wide as its header and nothing is stretched
  const CW = Math.max(spec.cardWidth || 200, fit), colW = blockW(CW), pitch = colW + CG, W = LW + pitch * n - CG;
  const isAi = (c, i) => d.palette.kindKey(c.kind) === 'ai' && d.palette.kindKey(cols[i].kind) !== 'ai';
  const PADX = 12, PADY = 11;
  const cells = rows.map((r) => cols.map((_, i) => ((r.cells || [])[i] || []).map((o) => {
    const c = typeof o === 'string' ? { label: o } : o, badge = c.badge === undefined || c.badge === null ? '' : String(c.badge);
    const lines = [...(c.sub ? String(c.sub).split('\n') : [].concat(c.lines || [])), ...(c.items || []).map((t) => '· ' + t)];
    const ai = isAi(c, i), points = /^\d+$/.test(badge), long = !points && chipW(badge) > CW - PADX * 2 - (ai ? 28 : 0); // a long status is a line of its own
    if (long) lines.push(badge);
    const icon = c.icon && resolveIcon(c.icon) ? c.icon : null, value = `<b>${h(c.label || '')}</b>` + (lines.length ? `<br><div style="margin-top:3px"><font style="font-size:11px" color="${BD.detail}">${lines.map(h).join('<br>')}</font></div>` : '');
    if (c.icon && !icon) d.warnings.push(`icon not found: ${c.icon}`);
    const left = icon ? 48 : PADX, chipText = points ? badge + (badge === '1' ? ' pt' : ' pts') : long ? '' : badge, foot = !!(chipText || ai);
    return { c, value, icon, left, ai, chipText, foot, points: points ? +badge : null, hh: high(value, 13, CW - left - PADX) + PADY * 2 + (foot ? BD.foot + 8 : 0) };
  })));
  const CH = Math.max(48, ...cells.flat(2).map((c) => Math.ceil(c.hh / 2) * 2));
  const ownKeys = new Map(); // cards in a colour of their own, for the key
  const drawCards = (list, i, x0, y0, parent) => list.forEach((s, k) => {
    const own = s.c.kind && !s.ai ? colorOf(s.c.kind, colCol[i]) : colCol[i];
    if (own !== colCol[i]) ownKeys.set(d.palette.kindKey(s.c.kind), own);
    const card = d.node({ id: d.uid('card'), x: x0 + G + (k % perRow) * (CW + G), y: y0 + Math.floor(k / perRow) * (CH + G), w: CW, h: CH, value: s.value, parent, link: s.c.link, tooltip: s.c.note || s.c.tooltip, style: Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: own, strokeWidth: LOOK.stroke, fontColor: INK, verticalAlign: s.foot ? 'top' : 'middle', spacingLeft: s.left - 2, spacingRight: PADX - 4, spacingTop: s.foot ? PADY - 2 : 0, container: '1', collapsible: '0', recursiveResize: '0' }, css(13), s.c.dashed ? { dashed: '1' } : {}) });
    if (s.icon) d.icon(s.icon, PADX, s.foot ? PADY : (CH - 28) / 2, 28, card.id);
    // points or status in the lower left corner, the Agentforce mark in the lower right one
    if (s.chipText) Object.assign(chip('badge', PADX, CH - PADY - BD.foot, s.chipText, solid(own, 4.5), BD.foot, card.id).style, { part: '1', sfdBadge: '1', sfdBadgePos: 'bl' });
    if (s.ai) d.icon('product/agentforce', CW - PADX - 22, CH - PADY - 20, 22, card.id);
  });

  // ---- heads: solid arrows for a journey, solid boxes otherwise
  const lead = (key) => (key ? 40 : 0), inset = arrows ? BD.notch + 10 : 14;
  const headW = arrows ? colW - inset - BD.notch : colW - inset * 2, headV = cols.map((c) => named2(c.label || '', c.sub, '#ffffff'));
  const HH = up10(Math.max(cols.some((c) => c.sub) || colIcon.some(Boolean) ? 56 : 44, ...cols.map((c, i) => high(headV[i], 14, headW - lead(colIcon[i])) + 18)));
  if (arrows && named) d.text(0, 0, LW - 10, HH, `<b>${h(String(spec.phaseLabel || 'Activity').toUpperCase())}</b>`, { fontFamily: sans, fontSize: 10, fontColor: LOOK.sub, verticalAlign: 'middle', spacingLeft: 14 });
  const head = (i, x, w) => {
    const fill = solid(colCol[i], 4.5), shape = arrows ? { shape: 'step', perimeter: 'stepPerimeter', size: BD.notch, fixedSize: '1' } : { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1' };
    const c = d.node({ id: d.uid('head_' + (cols[i].label || i)), x, y: 0, w, h: HH, value: headV[i], connectable: '0', tooltip: cols[i].note, style: Object.assign(shape, { fillColor: fill, strokeColor: 'none', fontColor: '#ffffff', verticalAlign: 'middle', spacingLeft: inset + lead(colIcon[i]), spacingRight: arrows ? BD.notch : 10, container: '1', collapsible: '0' }, css(14)) });
    if (colIcon[i]) image(bdTile(colIcon[i], '#ffffff', fill), inset, (HH - 30) / 2, 30, c.id);
  };
  const ai = cells.flat(2).some((s) => s.ai), aiLabel = (spec.legendLabels || {}).ai;
  if (ai && aiLabel !== false) d.legendExtra.push({ swatch: { style: { shape: 'image', html: '1', aspect: 'fixed', imageAspect: '1', image: styleImage(resolveIcon('product/agentforce').entry.uri), strokeColor: 'none' } }, label: aiLabel || 'Agentforce or AI' });
  const keyOwn = () => { for (const [k, c] of ownKeys) { const l = (spec.legendLabels || {})[k]; if (l !== false) d.legendExtra.push({ swatch: { style: { fillColor: '#ffffff', strokeColor: c, strokeWidth: LOOK.stroke } }, label: l || d.palette.kinds[k].label }); } };

  // ---- columns without rows: a tinted column under each head
  if (!hasRows) {
    const most = Math.max(1, ...cells[0].map((l) => Math.ceil(l.length / perRow))), bodyH = G + most * (CH + G);
    cols.forEach((c, i) => {
      const x = i * pitch;
      head(i, x, colW);
      const z = d.node({ id: d.uid('column'), x, y: HH + 8, w: colW, h: bodyH, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: mixHex(colCol[i], 0.07), sfdTint: '2', strokeColor: mixHex(colCol[i], 0.3), strokeWidth: 1, container: '1', collapsible: '0', recursiveResize: '0' } });
      drawCards(cells[0][i], i, 0, G, z.id);
    });
    keyOwn();
    return;
  }

  // ---- rows: lanes of one rounded panel, a clear slice line between them
  cols.forEach((c, i) => (arrows ? head(i, LW + i * colW, i === n - 1 ? colW : colW - 8 + BD.notch) : head(i, LW + i * colW + G, colW - G * 2)));
  const lanes = [], lines = [], top = HH + 12;
  const line = (of, x1, y1, x2, y2, color, w = 1, extra = {}) => { d.edge({ id: d.uid('rule'), style: Object.assign({ endArrow: 'none', strokeColor: color, strokeWidth: w, rounded: '0', jumpStyle: 'none', sfdOf: of.id }, extra), sourcePoint: { x: x1, y: y1 }, targetPoint: { x: x2, y: y2 } }); lines.push(d.cells.pop()); };
  const cuts = [];
  let y = top;
  rows.forEach((r, ri) => {
    const list = cells[ri], key = rowIcon[ri], left = key ? 58 : 14, color = solid(colorOf(r.kind, BD.navy), 4.5), value = r.label ? named2(r.label, r.sub, BD.detail) : '';
    // the size of the release, when every story in it has points
    const all = list.flat(), sum = spec.totals !== false && named && all.length && all.every((s) => s.points !== null) ? all.reduce((a, s) => a + s.points, 0) : null;
    const deep = Math.max(1, ...list.map((l) => Math.ceil(l.length / perRow))), body = deep * CH + (deep - 1) * G;
    const th = high(value, 14, LW - left - 16), foot = sum === null ? 0 : BD.chip + 8, rh = Math.max(body, Math.ceil((th + foot) / 2) * 2) + G * 2, off = (rh - body) / 2;
    const ln = d.node({ id: d.uid('lane_' + (r.label || ri)), x: 0, y, w: W, h: rh, value, connectable: '0', tooltip: r.note, style: Object.assign({ strokeColor: LOOK.greyline, fontColor: INK, verticalAlign: 'middle', spacingLeft: left - 2, spacingRight: W - LW + 12, spacingBottom: foot || undefined }, css(14)) });
    lanes.push(ln);
    if (key) image(bdTile(key, color, '#ffffff'), 14, y + (rh - 32) / 2, 32);
    if (sum !== null) chip('total', left, y + (rh + th + foot) / 2 - BD.chip, `${sum} pts`, color, BD.chip);
    list.forEach((l, i) => drawCards(l, i, LW + i * colW, y + off));
    if (ri && arrows) cuts.push([ln, y]);
    y += rh;
  });
  for (let i = named ? 0 : 1; i < n; i++) line(lanes[0], LW + i * colW, top, LW + i * colW, y, i ? BD.grid : BD.grid2);
  for (const [ln, cy] of cuts) line(ln, 0, cy, W, cy, BD.slate, 1.5);
  keyOwn();
  stackLanes(lanes);
  for (const l of lanes) l.style.fillColor = '#f7f9fc';
  d.cells = [...lanes, ...lines, ...d.cells.filter((c) => !lanes.includes(c))]; // lanes at the back, then the lines, then what stands on them
}

// Calendar (workshop plan): a solid arrow per day, as the stages of a journey, over a tinted column with one white card per
// session: its time as a chip, what it is about, then who comes and what comes out. All cards have one size.
// Rows with "section" start a day; "view": "table" keeps the plain table.
function buildCalendar(d, spec, targetW = 0) {
  d.ownLook = true;
  const sans = d.skin.sans, INK = d.ink.text, GP = 14, PAD = 12, NOTCH = 14, ARROW = 46, IC = 34, IN = 14;
  const cols = (spec.columns || []).map((c) => (typeof c === 'string' ? c : c.label || ''));
  const days = [];
  for (const r of spec.rows) { if (r.section) days.push({ label: r.section, kind: r.kind, items: [] }); else (days[days.length - 1] || days[days.push({ label: '', items: [] }) - 1]).items.push(r); }
  const colW = Math.max(300, Math.floor((Math.max(TABLE_MIN_W, targetW) - GP * (days.length - 1)) / days.length)), cardW = colW - 2 * PAD;
  const parts = (r) => {
    const o = { time: '', about: '', facts: [] };
    (r.cells || r.values || []).forEach((v, i) => { const t = cellText(v); if (!t) return; if (/^(time|when|date)$/i.test(cols[i] || '')) o.time = t; else if (/^(topic|agenda|description)$/i.test(cols[i] || '')) o.about = t; else o.facts.push([cols[i] || '', t]); });
    return o;
  };
  const items = days.flatMap((x) => x.items);
  const icons = new Map(items.map((r) => [r, r.icon === false ? null : r.icon || tbFind(TB_SESSIONS, r.label) || 'clipboard_list']));
  const P = new Map(items.map((r) => [r, parts(r)])), all = [...P.values()];
  const CH = 22, chipW = all.some((p) => p.time) ? Math.ceil(Math.max(...all.map((p) => textWidth(p.time, 11, true, sans))) * 1.04) + 22 : 0;
  const L = IN + IC + 12, title = (r) => `<b>${h(r.label || '')}</b>`, about = (p) => (p.about ? `<br>${tbFont(h(p.about), 11, TB_DETAIL)}` : '');
  // the time stands right of the names when the longest name leaves room, else on a line above them
  const beside = chipW && items.every((r) => textWidth(r.label || '', 13, true, sans) * 1.05 + chipW + 12 <= cardW - L - IN), y0 = chipW && !beside ? IN + CH + 8 : IN;
  const bodyV = (r) => title(r) + about(P.get(r)), bodyH = Math.max(IC, ...items.map((r) => Math.ceil(tbTall(d, bodyV(r), cardW - L - IN, 13)) + 2));
  const half = (cardW - 2 * IN - 12) / 2, factV = ([k, t]) => `${k ? tbFont(`<b>${h(k)}</b>`, 10, LOOK.sub) + '<br>' : ''}${tbFont(h(t), 11, INK)}`;
  const factW = (p, i) => (p.facts.length % 2 && i === p.facts.length - 1 ? cardW - 2 * IN : half);
  const lines = Math.max(0, ...all.map((p) => Math.ceil(p.facts.length / 2))), factH = lines ? Math.max(...all.flatMap((p) => p.facts.map((f, i) => Math.ceil(tbTall(d, factV(f), factW(p, i), 11)) + 2))) : 0;
  const ruleY = y0 + bodyH + 10, cardH = lines ? ruleY + 10 + lines * factH + (lines - 1) * 6 + 10 : y0 + bodyH + IN;
  const slots = Math.max(1, ...days.map((x) => x.items.length)), named = days.some((x) => x.label), top = named ? ARROW + 10 : 0;
  const H = slots * (cardH + PAD) + PAD, front = [];
  days.forEach((day, c) => {
    const x = c * (colW + GP), hue = day.kind || spec.kind ? strongOf(d.kind(day.kind || spec.kind, false)) : TB_HUES[c % TB_HUES.length], col = solid(hue, 4.5);
    if (named) d.node({ id: d.uid('day'), x, y: 0, w: c === days.length - 1 ? colW : colW + NOTCH, h: ARROW, value: `<b>${h(day.label)}</b>`, connectable: '0', style: { shape: 'step', perimeter: 'stepPerimeter', size: NOTCH, fixedSize: '1', fillColor: col, strokeColor: 'none', fontFamily: sans, fontSize: 14, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', spacingLeft: NOTCH, spacingRight: NOTCH } });
    d.node({ id: d.uid('col'), x, y: top, w: colW, h: H, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: headBand(hue), sfdTint: '2', strokeColor: mixHex(hue, 0.3), strokeWidth: 1 } });
    day.items.forEach((r, i) => {
      const p = P.get(r), ic = icons.get(r), cy = top + PAD + i * (cardH + PAD), cx = x + PAD;
      const card = d.node({ id: d.uid('session'), x: cx, y: cy, w: cardW, h: cardH, value: bodyV(r), connectable: '0', tooltip: r.note, style: boxStyle(d, { fillColor: '#ffffff', strokeColor: hue, fontSize: 13, align: 'left', verticalAlign: 'top', spacingLeft: ic ? L : IN, spacingTop: y0 - 2, spacingRight: IN, whiteSpace: 'wrap', container: '1', collapsible: '0' }) });
      if (ic) tbIcon(d, ic, col, IN, y0, IC, card.id);
      if (p.time) d.node({ id: d.uid('time'), x: beside ? cardW - IN - chipW : IN, y: IN - 3, w: chipW, h: CH, value: `<b>${h(p.time)}</b>`, parent: card.id, connectable: '0', style: { rounded: '1', arcSize: CH, absoluteArcSize: '1', fillColor: col, strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1', sfdBadge: '1', sfdBadgePos: beside ? undefined : 'tl' } });
      if (p.facts.length) front.push(tbLine(d, card.id, cx + IN, cy + ruleY, cx + cardW - IN, cy + ruleY, TB_RULE));
      p.facts.forEach((f, j) => d.text(IN - 2 + (j % 2) * (half + 12), ruleY + 10 + (j >> 1) * (factH + 6), factW(p, j), factH, factV(f), { fontFamily: sans, fontSize: 11, fontColor: INK, verticalAlign: 'top', whiteSpace: 'wrap' }, card.id));
    });
  });
  d.cells.push(...front);
  return colW * days.length + GP * (days.length - 1);
}

export function build(spec, ctx) {
  const mode = spec.mode || (spec.items || spec.quadrants || spec.grid ? 'quadrant' : spec.rows && (spec.roles || (spec.columns && !(spec.columns || []).some((c) => c && c.cards)) && !(spec.rows || []).some((r) => r.cells && r.cells.some((c) => Array.isArray(c)))) ? 'table' : 'board');
  const calendar = mode === 'table' && spec.type === 'workshop-plan' && spec.view !== 'table' && (spec.rows || []).some((r) => r.section);
  const draw = (targetW) => {
    const d = new Diagram(spec, ctx);
    let minWidth = 0;
    if (mode === 'quadrant') { const right = buildQuadrant(d, spec, targetW); minWidth = wide ? right : 0; }
    else if (mode === 'table') minWidth = (calendar ? buildCalendar : buildTable)(d, spec, targetW);
    else buildBoard(d, spec);
    return finishPage(d, minWidth ? { minWidth } : {});
  };
  // tables and 2x2 boards: a first pass measures the header card, a second pass stretches the grid so its right edge meets it
  const wide = mode === 'table' || (mode === 'quadrant' && (spec.grid || 2) === 2);
  if (!wide) return [draw(0)];
  const first = draw(0);
  return [draw(Math.max(mode === 'table' ? TABLE_MIN_W : QUAD_MIN_W, Number(first.attrs.pageWidth) - 80))];
}

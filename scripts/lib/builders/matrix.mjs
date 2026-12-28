// matrix.mjs — grids in the house look: table (RACI, fit-gap, traceability, permission matrix, test strategy, persona map,
// workshop plan), quadrant (prioritisation, stakeholder map), heat grid (risk matrix) and board (story map, MoSCoW, SWOT).
// Headers are 10px bold grey sans caps (or bold 13px sentence case group titles); cells and cards are rounded 16 boxes with a
// 1.5 stroke and a tinted kind fill; values are white chips with a kind-coloured border.
import { Diagram, finishPage, measure, h, small, up10, up20, snap10, clamp, textWidth, mixHex, drawCard, measureCard, bodyGap, LOOK, wash as boxTint, heatTint, stackLanes, resolveIcon, styleImage, solid } from '../dsl.mjs';

const ACCENT = '#c2410c';
const VALUE_PRESETS = {
  raci: { kinds: { R: 'salesforce', A: 'danger', C: 'warning', I: 'external', S: 'purple' }, labels: { R: 'Responsible', A: 'Accountable', C: 'Consulted', I: 'Informed', S: 'Supports' }, solid: true },
  'fit-gap-analysis': { kinds: { Fit: 'success', Standard: 'success', OOTB: 'success', Config: 'salesforce', Configure: 'salesforce', Custom: 'warning', Customise: 'warning', AppExchange: 'purple', Gap: 'danger', Partial: 'warning', 'N/A': 'muted' }, labels: {} },
  'traceability-matrix': { kinds: { '✓': 'success', Pass: 'success', Fail: 'danger', Blocked: 'danger', 'In progress': 'warning', 'Not run': 'muted', Planned: 'muted', '—': 'muted' }, labels: {} },
  'permission-matrix': { kinds: { CRUD: 'success', CRU: 'salesforce', CR: 'salesforce', RU: 'salesforce', R: 'warning', '—': 'muted', None: 'muted', Private: 'danger', 'Public Read Only': 'warning', 'Public Read/Write': 'success', 'Controlled by Parent': 'purple' }, labels: {} },
  'test-strategy': { kinds: {}, labels: {} },
};

const GAP = 4; // gap between table cells
const TABLE_MIN_W = 1100; // table-mode grids are at least this wide (the header card is sized from it)
const QUAD_MIN_W = 1500; // 2x2 quadrant boards are at least this wide
const PAD_X = 12; // horizontal padding inside body cells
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
const QUIET = '#f7f9fc'; // a cell whose value needs no attention (none, informed, not run)
const cellTint = (hex) => { const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.max(...v) - Math.min(...v) < 20 ? QUIET : boxTint(hex); };
const RULE = '#d5dbe6'; // table borders stay quiet so the coloured cells speak
const wash = (d, k) => (k ? k.fill : mixHex(d.palette.kinds.salesforce.strong, 0.05));
const boxStyle = (d, extra = {}) => Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: TXT }, extra);
const chipStyle = (d, k, size = 10) => ({ rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: strongOf(k), strokeWidth: 1.2, fontFamily: d.skin.sans, fontStyle: 1, fontColor: d.ink.text, fontSize: size, whiteSpace: undefined, part: '1' });

function buildTable(d, spec, targetW = 0) {
  const preset = VALUE_PRESETS[spec.type] || { kinds: {}, labels: {} };
  const valueKinds = Object.assign({}, preset.kinds, spec.valueKinds || {});
  const valueLabels = Object.assign({}, preset.labels, spec.valueLabels || {});
  const solid = spec.solidChips !== undefined ? spec.solidChips : !!preset.solid;
  const cols = (spec.columns || spec.roles || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = spec.rows || [];
  if (!cols.length || !rows.length) throw new Error('a table needs "columns" and "rows"');
  const dataRows = rows.filter((r) => !r.section);
  const firstW = clamp(up20(Math.max(...dataRows.map((r) => Math.max(boldW(d, r.label || ''), r.sub ? textWidth(r.sub, 11, false, d.skin.sans) + 4 : 0)), capW(d, spec.rowHeader || ''), 0) + 36), 140, spec.rowHeaderWidth || 320);
  const colW = cols.map((c, i) => {
    if (c.width) return up20(c.width);
    const texts = dataRows.map((r) => cellText((r.cells || r.values || [])[i]));
    const mx = Math.max(capW(d, c.label) + 28, ...texts.map((t) => Math.min(textWidth(t, TXT, false, d.skin.sans) + 2 * PAD_X + 6, spec.maxColWidth || 220)));
    return clamp(up20(mx), 80, spec.maxColWidth || 220);
  });
  // stretch the data columns evenly so the table is at least TABLE_MIN_W wide and its right edge meets the header card (targetW)
  const spare = Math.max(0, Math.max(TABLE_MIN_W, targetW ? targetW + GAP : 0) - firstW - colW.reduce((s, v) => s + v, 0));
  if (spare && cols.length) {
    const per = Math.floor(spare / cols.length), rem = spare - per * cols.length;
    colW.forEach((_, i) => { colW[i] += per + (i < rem ? 1 : 0); });
  }
  const colHead = (c) => `${cap(c.label)}${c.sub ? '<br>' + subLine(c.sub) : ''}`;
  const headH = up10(Math.max(40, ...cols.map((c, i) => measure(colHead(c), { fontFamily: d.skin.sans, fontSize: 10, align: 'center' }, colW[i] - GAP - 16).h + 18)));
  const totalW = firstW + colW.reduce((s, v) => s + v, 0);
  let y = 0;
  const hdr = (x, w, k, value, align) => d.node({ id: d.uid('th'), x, y, w: w - GAP, h: headH - GAP, value, connectable: '0', style: boxStyle(d, { fillColor: k ? boxTint(strongOf(k)) : wash(d, k), sfdTint: k ? '1' : undefined, strokeColor: k ? strongOf(k) : RULE, fontSize: 10, fontColor: LOOK.sub, align, verticalAlign: 'middle', spacingLeft: 12, spacingRight: 8 }) });
  hdr(0, firstW, null, cap(spec.rowHeader || ''), 'left');
  let x = firstW;
  cols.forEach((c, i) => {
    const k = c.kind ? d.kind(c.kind, false) : null;
    hdr(x, colW[i], k, colHead(c), 'center');
    x += colW[i];
  });
  y += headH;
  const used = new Set();
  for (const r of rows) {
    if (r.section) {
      d.node({ id: d.uid('sec'), x: 0, y, w: totalW - GAP, h: 32, value: `<b>${h(r.section)}</b>`, connectable: '0', style: boxStyle(d, { fillColor: wash(d, null), strokeColor: RULE, fontSize: 13, align: 'left', verticalAlign: 'middle', spacingLeft: 14 }) });
      y += 32 + GAP; continue;
    }
    const vals = r.cells || r.values || [];
    const labelV = titled(r.label || '', r.sub);
    let rh = measure(labelV, { fontFamily: d.skin.sans, fontSize: 13, align: 'left' }, firstW - GAP - 24).h + 18;
    vals.forEach((v, i) => { if (i < cols.length && !(cellText(v) in valueKinds) && !(v && typeof v === 'object' && v.kind)) rh = Math.max(rh, measure(h(cellText(v)), { fontFamily: d.skin.sans, fontSize: TXT, align: 'left' }, colW[i] - GAP - 2 * PAD_X - 4).h + 18); });
    rh = up10(Math.max(40, rh));
    d.node({ id: d.uid('rh'), x: 0, y, w: firstW - GAP, h: rh - GAP, value: labelV, connectable: '0', style: boxStyle(d, { fillColor: r.bold ? wash(d, null) : '#ffffff', strokeColor: RULE, fontSize: 13, align: 'left', verticalAlign: 'middle', spacingLeft: 14, spacingRight: 8 }), tooltip: r.note });
    x = firstW;
    cols.forEach((c, i) => {
      const v = vals[i];
      const t = cellText(v);
      const explicitKind = v && typeof v === 'object' ? v.kind : null;
      const vk = explicitKind || valueKinds[t];
      const k = vk ? d.kind(vk, false) : null;
      const cell = d.node({ id: d.uid('c'), x, y, w: colW[i] - GAP, h: rh - GAP, value: vk ? '' : h(t), connectable: '0', style: boxStyle(d, { fillColor: k ? cellTint(strongOf(k)) : '#ffffff', sfdTint: k ? '1' : undefined, strokeColor: k ? (cellTint(strongOf(k)) === QUIET ? RULE : strongOf(k)) : RULE, align: 'left', verticalAlign: 'middle', spacingLeft: PAD_X, spacingRight: PAD_X, whiteSpace: 'wrap', container: vk ? '1' : undefined, collapsible: vk ? '0' : undefined }) });
      if (vk && t) {
        used.add(t);
        const cw = clamp(up10(textWidth(t, 10, true, d.skin.sans) + 24), 32, colW[i] - GAP - 12);
        d.node({ id: d.uid('chip'), x: Math.round((colW[i] - GAP - cw) / 2), y: Math.round((rh - GAP - 22) / 2), w: cw, h: 22, value: h(t), parent: cell.id, connectable: '0', style: chipStyle(d, k) });
      }
      x += colW[i];
    });
    y += rh;
  }
  // key swatches are small squares: one-character codes sit inside, longer codes go in the label instead of spilling out
  for (const t of Object.keys(valueKinds)) if (used.has(t)) { const k = d.kind(valueKinds[t], false); const short = t.length === 1; d.legendExtra.push({ swatch: { text: short ? t : '', style: { fillColor: cellTint(strongOf(k)), sfdTint: '1', strokeColor: strongOf(k), fontColor: d.ink.text } }, label: !valueLabels[t] ? t : short ? valueLabels[t] : `${t} · ${valueLabels[t]}` }); }
  return totalW - GAP; // the last column ends GAP short of totalW, so this is the table's true right edge
}

// ---- quadrants and the risk map. The three must not look alike (user, 2026-12-28), after how Salesforce draws them on Trailhead:
// solid navy axis arrows that carry the axis name and Low / High; one colour per quadrant; white cards on it.
//   prioritization - a head per quadrant, cards with their scores and their priority
//   stakeholder    - a solid strategy rail per quadrant, cards with the department icon and the current stance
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
// an icon for the usual quadrants, backlog items and stakeholders; "icon" names another one, false leaves it out
const Q_ICONS = [[/quick|\bwins?\b/i, 'zap'], [/strateg|big bet|major/i, 'rocket'], [/fill.?in|low.?hanging/i, 'puzzle'], [/reconsider|avoid|drop|money pit|thankless/i, 'scale'], [/satisf|garner/i, 'smile'], [/manage|engage|co.?create/i, 'handshake'], [/monitor|onlook/i, 'activity'], [/inform|enable/i, 'megaphone']];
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
  const zones = [0, 1, 2, 3].map((i) => { const q = (spec.quadrants || [])[i], o = typeof q === 'string' ? { label: q } : Object.assign({}, q); o.col = qColor(d, o.kind || ['warning', 'success', 'muted', 'salesforce'][i]); o.items = []; if (o.icon === undefined && o.label) o.icon = qPick(Q_ICONS, o.label); return o; });
  const CWID = spec.cellWidth ? Math.max(people ? 480 : 240, spec.cellWidth - Q_GAP) : Math.floor((Math.max(QUAD_MIN_W, targetW) - Q_AX - Q_GAP) / 2);
  const PAD = 14, RAIL = people ? 180 : 0, inner = CWID - PAD * 2 - (RAIL ? RAIL + PAD : 0), cols = clamp(Math.floor((inner + Q_GAP) / (190 + Q_GAP)), 1, people ? 2 : 3), BW = Math.floor((inner - Q_GAP * (cols - 1)) / cols);

  // ---- what each card says; all cards have one size
  const last = (t) => { const w = String(t || '').trim().split(/\s+/).pop() || ''; return w.charAt(0).toUpperCase() + w.slice(1); };
  const score = (v) => clamp(Math.round(v * 10), 1, 10), wrapAt = (size) => ({ fontFamily: sans, fontSize: size, align: 'left', whiteSpace: 'wrap' });
  const all = (spec.items || []).map((it) => {
    const fx = clamp(it.x === undefined ? 0.5 : it.x, 0, 1), fy = clamp(it.y === undefined ? 0.5 : it.y, 0, 1), qi = (fy >= 0.5 ? 0 : 2) + (fx >= 0.5 ? 1 : 0), label = String(it.label || it.id || '');
    const o = { it, label, fx, fy, qi, u: fx >= 0.5 ? (fx - 0.5) * 2 : fx * 2, v: fy >= 0.5 ? (1 - fy) * 2 : 1 - fy * 2 };
    o.icon = it.icon === false ? null : it.icon || qPick(Q_ITEM_ICONS, label, people ? 'building_2' : 'lightbulb');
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
  const foot = all.some((o) => o.it.stance || o.it.owner), TH = Math.max(TILE, 0, ...all.map((o) => o.th)), CH = up10(TH + 22) + (foot ? 26 : 0);

  // ---- the panels: a tint of their colour, with a head (or, for people, a solid rail that says how to engage)
  const lead = (z) => `<b>${h(z.label || '')}</b>`;
  const HEAD = RAIL || !zones.some((z) => z.label) ? 0 : 64, rows = Math.max(2, ...zones.map((z) => Math.ceil(z.items.length / cols)));
  const railText = (z) => [z.group && `<b>${qSmall(z.group, '#ffffff', 12)}</b>`, z.sub && qSmall(z.sub, '#ffffff', 12)].filter(Boolean).join('<br>');
  const railH = RAIL ? Math.max(...zones.map((z) => 20 + 36 + 12 + measure(lead(z), wrapAt(17), RAIL - 32).h + 6 + measure(railText(z), wrapAt(12), RAIL - 32).h + 16)) : 0;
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
      if (tag) d.node({ id: d.uid('badge'), x: CWID - PAD - tag, y: 20, w: tag, h: 24, value: `<b>${h(z.badge)}</b>`, parent: panel.id, connectable: '0', style: { rounded: '1', arcSize: 24, absoluteArcSize: '1', fillColor: fill, strokeColor: 'none', fontFamily: sans, fontSize: 12, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
    }
    const X0 = RAIL ? RAIL + PAD * 2 : PAD, Y0 = HEAD || PAD, slack = (PH - Y0 - PAD - rows * CH) / Math.max(1, rows - 1); // the rows fill the panel
    for (const p of qPlaces(z.items, cols, rows)) {
      const o = p.it, it = o.it, k = it.kind && d.kind(it.kind), col = k ? qColor(d, it.kind) : z.col, strong = solid(col, 4.6), top = Math.round((CH - (foot ? 26 : 0) - TILE) / 2);
      const card = d.node({ id: d.uid('item_' + (it.id || o.label)), x: X0 + p.c * (BW + Q_GAP), y: Math.round(Y0 + p.r * (CH + slack)), w: BW, h: CH, value: valueOf(o), parent: panel.id, tooltip: it.note, link: it.link, style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: col, strokeWidth: LOOK.stroke, fontFamily: sans, fontSize: 13, fontColor: INK, align: 'left', verticalAlign: 'middle', spacingLeft: o.tx, spacingRight: o.right, spacingBottom: foot ? 26 : undefined, whiteSpace: 'wrap', container: '1', collapsible: '0' } });
      if (o.icon) qIcon(d, o.icon, 12, top, TILE, card.id, strong);
      if (o.rank) d.node({ id: d.uid('rank'), x: BW - 32, y: Math.round((CH - (foot ? 26 : 0) - 22) / 2), w: 22, h: 22, value: `<b>${h(o.rank)}</b>`, parent: card.id, connectable: '0', style: { rounded: '1', arcSize: 22, absoluteArcSize: '1', fillColor: strong, strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
      let fx = o.tx;
      if (it.stance) {
        const w = Math.ceil(textWidth(String(it.stance), 10, true, sans)) + 18, sc = solid(qPick(Q_STANCE, it.stance, Q_SLATE), 4.6);
        d.node({ id: d.uid('stance'), x: fx, y: CH - 30, w, h: 18, value: `<b>${h(it.stance)}</b>`, parent: card.id, connectable: '0', style: { rounded: '1', arcSize: 18, absoluteArcSize: '1', fillColor: sc, strokeColor: 'none', fontFamily: sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
        fx += w + 8;
      }
      if (it.owner) {
        qImage(d, qContact(Q_MARK), fx, CH - 28, 14, 14, card.id); fx += 16;
        const t = String(it.owner); if (textWidth(t, 11, false, sans) > BW - fx - 6) d.warnings.push(`owner "${t}" is too long for its card: shorten it`);
        d.text(fx, CH - 30, BW - fx - 6, 18, h(t), { ...plain, part: undefined, fontSize: 11, fontColor: Q_DETAIL, verticalAlign: 'middle', whiteSpace: undefined }, card.id);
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
import { resolveIcon as bdResolve, solid as bdSolid, stackLanes as bdStack, styleImage as bdImage } from '../dsl.mjs';
const BD = { gap: 12, notch: 14, detail: '#36425c', navy: '#032d60', slate: '#5a7299', grid: '#dfe5ee', grid2: '#c3cddb', chip: 20, foot: 18, minW: 1200, ownW: 960 };
const BD_STAGE = ['#0176d3', '#0b827c', '#5a1ba9', '#dd5a1b', '#8a2f7b', '#2e844a']; // activities without a kind; indigo stays free for AI
// icons for the usual columns and rows; each can name its own
const BD_ICON = [[/^must\b/i, 'badge_check'], [/^should\b/i, 'trending_up'], [/^could\b|^opportunit(y|ies)$|\bideas?\b/i, 'lightbulb'], [/^won.?t\b|\bbacklog|\barchive/i, 'archive'], [/\bblocked|^weakness|^harmful/i, 'triangle_alert'], [/^threat/i, 'siren'], [/^strength/i, 'zap'], [/^helpful/i, 'trending_up'], [/\bto.?do\b|\bready\b|^new$/i, 'clipboard_list'], [/\bprogress\b|^doing\b/i, 'timer'], [/\breview|\btest|\bqa\b/i, 'file_search'], [/\bdone\b/i, 'badge_check'], [/^internal\b/i, 'building_2'], [/^external\b/i, 'globe'],
  [/\bmvp\b|\bpilot\b|\brelease 1\b|^first\b/i, 'rocket'], [/\blater\b|\bfuture\b|^next\b/i, 'hourglass'], [/\brelease|\bphase|\bwave|\bsprint/i, 'layers'], [/\bplan|\bschedul|\bbook/i, 'calendar'], [/\btravel|\bdeliver|\bship/i, 'truck'], [/\bclose|\bcomplete|\bsign\b/i, 'file_check'], [/\bfollow|\bfeedback|\bcare\b/i, 'smile'], [/\brepair|\bfix|\bjob\b|\binstall|\bbuild/i, 'wrench'], [/\bsearch|\bfind|\bdiscover/i, 'search'], [/\bbuy|\border\b|\bcart\b/i, 'shopping_cart'], [/\bpay|\binvoice|\bbill/i, 'credit_card'], [/\bcontact|\bcall/i, 'phone'], [/\breport|\banaly|\binsight/i, 'gauge']];
const bdIconKey = (o) => { if (o.icon === false) return null; if (o.icon) return bdResolve('generic/' + o.icon) ? 'generic/' + o.icon : o.icon; const m = BD_ICON.find(([re]) => re.test(o.label || '')); return m ? 'generic/' + m[1] : null; };
// a line icon on a tile of its own colours (white on the solid arrows, solid on the lanes); a picture icon stays as it is
const bdTile = (key, bg, fg) => {
  const r = bdResolve(key); if (!r) return null;
  if (!/^generic\//.test(r.key)) return bdImage(r.entry.uri);
  const s = Buffer.from(String(r.entry.uri).split(',')[1] || '', 'base64').toString('utf8'), body = s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '');
  return bdImage('data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${bg}"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="${fg}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`).toString('base64'));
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
  const iconsOf = (list) => { const keys = list.map(bdIconKey), all = keys.every((k) => k && bdResolve(k)); return keys.map((k, i) => (all || list[i].icon ? k : null)); };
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
    const icon = c.icon && bdResolve(c.icon) ? c.icon : null, value = `<b>${h(c.label || '')}</b>` + (lines.length ? `<br><div style="margin-top:3px"><font style="font-size:11px" color="${BD.detail}">${lines.map(h).join('<br>')}</font></div>` : '');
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
    if (s.chipText) chip('badge', PADX, CH - PADY - BD.foot, s.chipText, bdSolid(own, 4.5), BD.foot, card.id);
    if (s.ai) d.icon('product/agentforce', CW - PADX - 22, CH - PADY - 20, 22, card.id);
  });

  // ---- heads: solid arrows for a journey, solid boxes otherwise
  const lead = (key) => (key ? 40 : 0), inset = arrows ? BD.notch + 10 : 14;
  const headW = arrows ? colW - inset - BD.notch : colW - inset * 2, headV = cols.map((c) => named2(c.label || '', c.sub, '#ffffff'));
  const HH = up10(Math.max(cols.some((c) => c.sub) || colIcon.some(Boolean) ? 56 : 44, ...cols.map((c, i) => high(headV[i], 14, headW - lead(colIcon[i])) + 18)));
  if (arrows && named) d.text(0, 0, LW - 10, HH, `<b>${h(String(spec.phaseLabel || 'Activity').toUpperCase())}</b>`, { fontFamily: sans, fontSize: 10, fontColor: LOOK.sub, verticalAlign: 'middle', spacingLeft: 14 });
  const head = (i, x, w) => {
    const fill = bdSolid(colCol[i], 4.5), shape = arrows ? { shape: 'step', perimeter: 'stepPerimeter', size: BD.notch, fixedSize: '1' } : { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1' };
    const c = d.node({ id: d.uid('head_' + (cols[i].label || i)), x, y: 0, w, h: HH, value: headV[i], connectable: '0', tooltip: cols[i].note, style: Object.assign(shape, { fillColor: fill, strokeColor: 'none', fontColor: '#ffffff', verticalAlign: 'middle', spacingLeft: inset + lead(colIcon[i]), spacingRight: arrows ? BD.notch : 10, container: '1', collapsible: '0' }, css(14)) });
    if (colIcon[i]) image(bdTile(colIcon[i], '#ffffff', fill), inset, (HH - 30) / 2, 30, c.id);
  };
  const ai = cells.flat(2).some((s) => s.ai), aiLabel = (spec.legendLabels || {}).ai;
  if (ai && aiLabel !== false) d.legendExtra.push({ swatch: { style: { shape: 'image', html: '1', aspect: 'fixed', imageAspect: '1', image: bdImage(bdResolve('product/agentforce').entry.uri), strokeColor: 'none' } }, label: aiLabel || 'Agentforce or AI' });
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
    const list = cells[ri], key = rowIcon[ri], left = key ? 58 : 14, color = bdSolid(colorOf(r.kind, BD.navy), 4.5), value = r.label ? named2(r.label, r.sub, BD.detail) : '';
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
  bdStack(lanes);
  for (const l of lanes) l.style.fillColor = '#f7f9fc';
  d.cells = [...lanes, ...lines, ...d.cells.filter((c) => !lanes.includes(c))]; // lanes at the back, then the lines, then what stands on them
}

// Calendar (workshop plan), after the Salesforce Architects roadmap grid: a bordered column per day, every other one
// shaded, and the sessions as cards. Rows with "section" start a day; "view": "table" keeps the plain table.
function buildCalendar(d, spec, targetW = 0) {
  const GRID = '#c9cfd8', SHADE = '#f3f5f9', HEAD = 36;
  const cols = (spec.columns || []).map((c) => (typeof c === 'string' ? c : c.label || ''));
  const days = [];
  for (const r of spec.rows) { if (r.section) days.push({ label: r.section, items: [] }); else (days[days.length - 1] || days[days.push({ label: '', items: [] }) - 1]).items.push(r); }
  const colW = up10(Math.max(280, Math.max(TABLE_MIN_W, targetW) / days.length));
  const grey = (t) => `<font style="font-size:11px" color="${LOOK.sub}">${t}</font>`;
  const value = (r) => {
    const cells = r.cells || r.values || [];
    const when = [], about = [];
    cells.forEach((v, i) => {
      const t = cellText(v); if (!t) return;
      if (/^(time|when|date)$/i.test(cols[i] || '')) when.push(`<font style="font-size:11px"><b>${h(t)}</b></font>`);
      else about.push(/^(topic|agenda|description)$/i.test(cols[i] || '') ? `<font style="font-size:11px">${h(t)}</font>` : grey(`${h(cols[i] || '')}: ${h(t)}`));
    });
    return `<b>${h(r.label || '')}</b>` + (when.length || about.length ? '<br>' + bodyGap(when.concat(about).join('<br>')) : '');
  };
  const style = { fontFamily: d.skin.sans, fontSize: 13, align: 'left', whiteSpace: 'wrap' };
  const slots = Math.max(...days.map((x) => x.items.length));
  // sessions in the same position line up across days
  const rowH = Array.from({ length: slots }, (_, i) => up10(Math.max(...days.map((x) => (x.items[i] ? measure(value(x.items[i]), style, colW - 24 - 28).h + 24 : 0)))));
  const bodyH = rowH.reduce((a, v) => a + v + 12, 12);
  const k = d.kind(spec.kind || 'salesforce', false);
  days.forEach((day, c) => {
    const x = c * colW, shaded = c % 2 ? SHADE : '#ffffff';
    const cell = (id, y, hh, v, extra) => d.node({ id: d.uid(id), x, y, w: colW, h: hh, value: v, connectable: '0', style: Object.assign({ fillColor: shaded, strokeColor: GRID, strokeWidth: 1, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 13, align: 'center', verticalAlign: 'middle' }, extra) });
    cell('day', 0, HEAD, `<b>${h(day.label)}</b>`, {});
    cell('col', HEAD, bodyH, '', { pointerEvents: '0' });
    let y = HEAD + 12;
    day.items.forEach((r, i) => {
      d.node({ id: d.uid('session'), x: x + 12, y, w: colW - 24, h: rowH[i], value: value(r), connectable: '0', tooltip: r.note, style: boxStyle(d, { fillColor: mixHex(strongOf(k), 0.07), strokeColor: strongOf(k), fontSize: 13, align: 'left', verticalAlign: 'middle', spacingLeft: 12, spacingRight: 10, whiteSpace: 'wrap' }) });
      y += rowH[i] + 12;
    });
  });
  return colW * days.length;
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

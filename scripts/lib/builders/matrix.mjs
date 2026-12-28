// matrix.mjs — grids in the house look: table (RACI, fit-gap, traceability, permission matrix, test strategy, persona map,
// workshop plan), quadrant (prioritisation, stakeholder map), heat grid (risk matrix) and board (story map, MoSCoW, SWOT).
// Headers are 10px bold grey sans caps (or bold 13px sentence case group titles); cells and cards are rounded 16 boxes with a
// 1.5 stroke and a tinted kind fill; values are white chips with a kind-coloured border.
import { Diagram, finishPage, measure, h, small, up10, up20, snap10, clamp, textWidth, mixHex, drawCard, measureCard, bodyGap, LOOK, wash as boxTint, heatTint } from '../dsl.mjs';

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

function buildQuadrant(d, spec, targetW = 0) {
  const n = spec.grid || 2;
  const heat = n > 2 || spec.heat;
  const ZG = n === 2 ? 8 : GAP; // gap between zones
  const xa = spec.xAxis || {}, ya = spec.yAxis || {};
  const xl = xa.labels || (n === 2 ? [xa.low || 'Low', xa.high || 'High'] : []), yl = ya.labels || (n === 2 ? [ya.low || 'Low', ya.high || 'High'] : []);
  const AX = up10(Math.max(70, 48 + Math.max(0, ...yl.map((t) => capW(d, String(t))))));
  // a 2x2 board is stretched to at least QUAD_MIN_W and to the header card's width (targetW); cells widen evenly
  const CW = spec.cellWidth || (n === 2 ? Math.max(340, Math.ceil((Math.max(QUAD_MIN_W, targetW) - AX + ZG) / 2)) : 170), CH = spec.cellHeight || (n === 2 ? 240 : 100);
  const W = CW * n, H = CH * n;
  const q = spec.quadrants || [];
  const heatKind = (i, j) => { const s = (i + (n - 1 - j)) / (2 * (n - 1)); return s < 0.34 ? 'success' : s < 0.67 ? 'warning' : 'danger'; };
  let titleBand = 44;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let k, title = '', sub = '';
    if (heat) k = d.kind(heatKind(i, j), false);
    else { const qi = j * 2 + i; const qd = q[qi] || {}; k = d.kind(typeof qd === 'object' && qd.kind ? qd.kind : ['warning', 'success', 'muted', 'salesforce'][qi], false); title = typeof qd === 'string' ? qd : qd.label || ''; sub = typeof qd === 'object' ? qd.sub || '' : ''; }
    const fill = heat ? heatTint(strongOf(k)) : k.fill;
    const zv = title ? titled(title, sub) : '';
    if (title) titleBand = Math.max(titleBand, 9 + measure(zv, { fontFamily: d.skin.sans, fontSize: 13, align: 'left' }, CW - ZG - 28).h + 10);
    d.node({ id: d.uid(`q_${i}_${j}`), x: AX + i * CW, y: j * CH, w: CW - ZG, h: CH - ZG, value: zv, connectable: '0', style: { rounded: '1', arcSize: heat ? LOOK.cardArc : LOOK.zoneArc, absoluteArcSize: '1', fillColor: fill, sfdTint: heat ? '1' : undefined, strokeColor: heat ? mixHex(strongOf(k), 0.35) : strongOf(k), strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 13, align: 'left', verticalAlign: 'top', spacingLeft: 14, spacingTop: 9, spacingRight: 10, container: '1', collapsible: '0' } });
  }
  // axes: grey caps captions
  if (ya.label) d.node({ id: d.uid('yaxis'), x: 0, y: 0, w: 22, h: H - ZG, value: cap(ya.label), connectable: '0', style: { text: '', fillColor: 'none', strokeColor: 'none', horizontal: '0', whiteSpace: undefined, fontFamily: d.skin.sans, fontSize: 10, fontColor: LOOK.sub } });
  if (xa.label) d.text(AX, H + 22, W - ZG, 18, cap(xa.label), { align: 'center', whiteSpace: undefined, fontFamily: d.skin.sans, fontSize: 10, fontColor: LOOK.sub });
  for (let i = 0; i < n; i++) {
    if (xl[i] !== undefined) d.text(AX + i * CW, H - ZG + 6, CW - ZG, 16, cap(xl[i]), { align: 'center', whiteSpace: undefined, fontFamily: d.skin.sans, fontSize: 10, fontColor: LOOK.sub });
    if (yl[i] !== undefined) d.text(24, (n - 1 - i) * CH, AX - 30, CH - ZG, cap(yl[i]), { align: 'right', verticalAlign: 'middle', fontFamily: d.skin.sans, fontSize: 10, fontColor: LOOK.sub });
  }
  // items
  const placed = [];
  if (!heat) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) placed.push({ x: AX + i * CW, y: j * CH, w: 190, h: 40 });
  const items = (spec.items || []).map((it, i) => Object.assign({ _i: i }, it));
  const useCell = (it) => heat || (Number.isInteger(it.x) && Number.isInteger(it.y) && it.x >= 1 && it.y >= 1 && n > 2);
  let top = null; // the single highest heat score gets the terracotta accent
  if (heat) for (const it of items) { const s = clamp(it.x, 1, n) * clamp(it.y, 1, n); if (!top || s > top.s) top = { it, s }; }
  const perCell = new Map();
  const itemW = Math.max(0, ...items.map((it) => clamp(up10(textWidth(it.label || it.id || '', 11, true, d.skin.sans) + 28), 60, heat ? CW - 16 : 200))); // one width for all items
  for (const it of items) {
    const label = it.label || it.id || '';
    const w = itemW;
    const m = measure(`<b>${h(label)}</b>`, { fontFamily: d.skin.sans, fontSize: 11, align: 'left', whiteSpace: 'wrap' }, w - 24);
    const hh = up10(Math.max(28, m.h + (m.h > 20 ? 20 : 12))); // a wrapped label gets air above and below
    let px, py;
    if (useCell(it)) {
      const ci = clamp(it.x, 1, n) - 1, cj = n - clamp(it.y, 1, n);
      const key = ci + ',' + cj;
      const cnt = perCell.get(key) || 0;
      perCell.set(key, cnt + 1);
      px = AX + ci * CW + 8; py = cj * CH + 8 + cnt * (hh + 4);
      if (py + hh > (cj + 1) * CH - ZG - 2) d.warnings.push(`risk grid cell (${it.x},${it.y}) is crowded — "${label}" may overlap`);
    } else {
      const fx = clamp(it.x === undefined ? 0.5 : it.x, 0, 1), fy = clamp(it.y === undefined ? 0.5 : it.y, 0, 1);
      px = snap10(AX + fx * W - w / 2); py = snap10((1 - fy) * H - hh / 2);
      if (n === 2) { const qi = fx >= 0.5 ? 1 : 0, qj = fy >= 0.5 ? 0 : 1; px = clamp(px, AX + qi * CW + 8, AX + (qi + 1) * CW - ZG - w - 8); py = clamp(py, qj * CH + titleBand, (qj + 1) * CH - ZG - hh - 8); }
      else { px = clamp(px, AX + 6, AX + W - w - 6); py = clamp(py, 30, H - hh - 6); }
      let guard = 0;
      const clash = () => placed.some((p) => px < p.x + p.w + 6 && p.x < px + w + 6 && py < p.y + p.h + 6 && p.y < py + hh + 6);
      while (clash() && guard++ < 40) { py += 10; if (py > H - hh - 10) { py = titleBand; px = clamp(px + 20, AX + 6, AX + W - w - 6); } }
    }
    placed.push({ x: px, y: py, w, h: hh });
    const k = d.kind(it.kind || 'neutral', !heat && !!it.kind);
    const isTop = top && top.it === it;
    const stroke = isTop ? ACCENT : it.kind ? strongOf(k) : LOOK.greyline;
    d.node({ id: d.uid('item_' + (it.id || label)), x: px, y: py, w, h: hh, value: `<b>${h(label)}</b>`, style: boxStyle(d, { fillColor: !heat && it.kind ? k.fill : '#ffffff', strokeColor: stroke, fontColor: isTop ? ACCENT : d.ink.text, fontSize: 11, align: 'left', verticalAlign: 'middle', spacingLeft: 12, spacingRight: 8 }), tooltip: it.note });
  }
  if (heat) for (const [kind, label] of [['success', 'Low'], ['warning', 'Medium'], ['danger', 'High']]) { const k = d.kind(kind, false); d.legendExtra.push({ swatch: { style: { fillColor: heatTint(strongOf(k)), sfdTint: '1', strokeColor: strongOf(k) } }, label: (spec.heatLabels && spec.heatLabels[kind]) || label }); }
  return AX + W - ZG; // the right edge of the board
}

function buildBoard(d, spec) {
  const cols = (spec.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  if (!cols.length) throw new Error('a board needs "columns"');
  const rows = spec.rows && spec.rows.length ? spec.rows : [{ label: '', cells: cols.map((c) => c.cards || []) }];
  const hasRowLabels = rows.some((r) => r.label);
  const CW = spec.cardWidth || 200, PAD = 14, GP = 12;
  const perRow = spec.cardsPerRow || 1;
  const colW = PAD * 2 + CW * perRow + GP * (perRow - 1);
  const CG = 8; // gap between columns / rows
  const LW = hasRowLabels ? Math.max(120, up10(Math.max(0, ...rows.map((r) => Math.max(boldW(d, r.label || ''), r.sub ? textWidth(r.sub, 11, false, d.skin.sans) + 4 : 0)))) + 36) : 0;
  const colHead = (c) => titled(c.label || '', c.sub);
  const HEADH = up10(Math.max(40, ...cols.map((c) => measure(colHead(c), { fontFamily: d.skin.sans, fontSize: 13, align: 'left' }, colW - CG - 28).h + 20)));
  const norm = (c) => (typeof c === 'string' ? { label: c } : c);
  // a badge (story points, status) is a detail line inside the card, so it never sits on the card border
  const badgeLine = (c) => (c.badge === undefined || c.badge === null || c.badge === '' ? [] : [/^\d+$/.test(String(c.badge)) ? `${c.badge} pts` : String(c.badge)]);
  const cardOf = (c, colKind) => ({ id: undefined, label: c.label || '', lines: [...(c.sub ? String(c.sub).split('\n') : c.lines || []), ...badgeLine(c)], items: c.items, icon: c.icon, kind: c.kind || colKind, tooltip: c.note || c.tooltip, link: c.link });
  cols.forEach((c, i) => {
    const k = d.kind(c.kind || 'salesforce', false);
    d.node({ id: d.uid('bh'), x: LW + i * colW, y: 0, w: colW - CG, h: HEADH, value: colHead(c), connectable: '0', style: boxStyle(d, { fillColor: '#ffffff', strokeColor: strongOf(k), fontSize: 13, align: 'left', verticalAlign: 'middle', spacingLeft: 14, spacingRight: 8 }) });
  });
  let y = HEADH + CG;
  for (const r of rows) {
    const cells = (r.cells || []).map((list) => (list || []).map(norm));
    let rh = 56;
    cells.forEach((list, ci) => {
      const ck = cols[ci] && cols[ci].kind || 'salesforce';
      let colH = PAD, lineH = 0;
      list.forEach((c, i) => { const cd = cardOf(c, ck); c._h = measureCard(d, cd, { minW: CW, maxW: CW, minH: 44 }).h; lineH = Math.max(lineH, c._h); if (i % perRow === perRow - 1 || i === list.length - 1) { colH += lineH + GP; lineH = 0; } });
      rh = Math.max(rh, colH + PAD - GP);
    });
    if (hasRowLabels) rh = Math.max(rh, measure(titled(r.label || '', r.sub), { fontFamily: d.skin.sans, fontSize: 13, align: 'left' }, LW - CG - 24).h + 20);
    rh = up10(rh);
    if (hasRowLabels) { const rk = d.kind(r.kind || 'external', false); d.node({ id: d.uid('br'), x: 0, y, w: LW - CG, h: rh, value: titled(r.label || '', r.sub), connectable: '0', style: boxStyle(d, { arcSize: LOOK.zoneArc, fillColor: rk.fill, strokeColor: strongOf(rk), fontSize: 13, align: 'left', verticalAlign: 'middle', spacingLeft: 14, spacingRight: 8 }) }); }
    cols.forEach((c, i) => {
      const k = d.kind(c.kind || 'salesforce', false);
      const zone = d.node({ id: d.uid('bz'), x: LW + i * colW, y, w: colW - CG, h: rh, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: mixHex(strongOf(k), 0.04), strokeColor: strongOf(k), strokeWidth: LOOK.stroke, container: '1', collapsible: '0' } });
      let cy = PAD, lineH = 0;
      (cells[i] || []).forEach((card, ci) => {
        const col = ci % perRow;
        const bx = { x: PAD + col * (CW + GP), y: cy, w: CW, h: card._h };
        drawCard(d, cardOf(card, c.kind || 'salesforce'), bx, zone.id);
        lineH = Math.max(lineH, card._h);
        if (col === perRow - 1) { cy += lineH + GP; lineH = 0; }
      });
    });
    y += rh + CG;
  }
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

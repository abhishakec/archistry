// matrix.mjs — grids in the golden look: table (RACI, fit-gap, traceability, permission matrix, test strategy, persona map,
// workshop plan), quadrant (prioritisation, stakeholder map), heat grid (risk matrix) and board (story map, MoSCoW, SWOT).
// Headers are mono UPPERCASE on a soft wash, body cells white with a hairline, values are small chips in the kind colour.
import { Diagram, finishPage, measure, h, small, up10, up20, snap10, clamp, textWidth, mixHex, drawCard, measureCard } from '../dsl.mjs';

const ACCENT = '#c2410c';
const VALUE_PRESETS = {
  raci: { kinds: { R: 'salesforce', A: 'danger', C: 'warning', I: 'external', S: 'purple' }, labels: { R: 'Responsible', A: 'Accountable', C: 'Consulted', I: 'Informed', S: 'Supports' }, solid: true },
  'fit-gap-analysis': { kinds: { Fit: 'success', Standard: 'success', OOTB: 'success', Config: 'salesforce', Configure: 'salesforce', Custom: 'warning', Customise: 'warning', AppExchange: 'purple', Gap: 'danger', Partial: 'warning', 'N/A': 'muted' }, labels: {} },
  'traceability-matrix': { kinds: { '✓': 'success', Pass: 'success', Fail: 'danger', Blocked: 'danger', 'In progress': 'warning', 'Not run': 'muted', Planned: 'muted', '—': 'muted' }, labels: {} },
  'permission-matrix': { kinds: { CRUD: 'success', CRU: 'salesforce', CR: 'salesforce', RU: 'salesforce', R: 'warning', '—': 'muted', None: 'muted', Private: 'danger', 'Public Read Only': 'warning', 'Public Read/Write': 'success', 'Controlled by Parent': 'purple' }, labels: {} },
  'test-strategy': { kinds: {}, labels: {} },
};

const GAP = 4; // hairline gap between table cells
const TABLE_MIN_W = 1100; // table-mode grids are at least this wide (the header card is sized from it)
const QUAD_MIN_W = 1500; // 2x2 quadrant boards are at least this wide
const PAD_X = 12; // horizontal padding inside body cells
function cellText(v) { return v === null || v === undefined ? '' : typeof v === 'object' ? String(v.text === undefined ? '' : v.text) : String(v); }
const strongOf = (k) => k.strong || k.stroke;
const upper = (s) => String(s === undefined || s === null ? '' : s).toUpperCase();
const monoW = (d, t, size) => textWidth(upper(t), size, false, d.skin.mono) + String(t).length + 2;
// mono UPPERCASE caption (column / row / zone titles)
const MONO = (d, color, size = 9, extra = {}) => Object.assign({ fontFamily: d.skin.mono, fontSize: size, fontColor: color, letterSpacing: 1 }, extra);
const wash = (d, k) => (k ? k.fill : mixHex(d.palette.kinds.salesforce.strong, 0.05));
const washStroke = (d, k) => (k ? k.stroke : d.ink.border);
const chipStyle = (d, k, solid, size = 10) => ({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: solid ? mixHex(strongOf(k), 0.16) : k.fill, strokeColor: strongOf(k), strokeWidth: 1.2, fontFamily: d.skin.mono, fontColor: solid ? strongOf(k) : d.ink.text, fontSize: size, whiteSpace: undefined, part: '1' });

function buildTable(d, spec, targetW = 0) {
  const preset = VALUE_PRESETS[spec.type] || { kinds: {}, labels: {} };
  const valueKinds = Object.assign({}, preset.kinds, spec.valueKinds || {});
  const valueLabels = Object.assign({}, preset.labels, spec.valueLabels || {});
  const solid = spec.solidChips !== undefined ? spec.solidChips : !!preset.solid;
  const cols = (spec.columns || spec.roles || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = spec.rows || [];
  if (!cols.length || !rows.length) throw new Error('a table needs "columns" and "rows"');
  const rowText = (r) => (r.bold ? upper(r.label || '') : r.label || '');
  const firstW = clamp(up20(Math.max(...rows.filter((r) => !r.section).map((r) => r.bold ? monoW(d, r.label || '', 9) : textWidth(r.label || '', 11)), monoW(d, spec.rowHeader || '', 9), 0) + 30), 140, spec.rowHeaderWidth || 320);
  const colW = cols.map((c, i) => {
    if (c.width) return up20(c.width);
    const texts = rows.filter((r) => !r.section).map((r) => cellText((r.cells || r.values || [])[i]));
    const mx = Math.max(monoW(d, c.label, 9) + 24, ...texts.map((t) => Math.min(textWidth(t, 11) + 28, spec.maxColWidth || 220)));
    return clamp(up20(mx), 80, spec.maxColWidth || 220);
  });
  // stretch the data columns evenly so the table is at least TABLE_MIN_W wide and its right edge meets the header card (targetW)
  const spare = Math.max(0, Math.max(TABLE_MIN_W, targetW ? targetW + GAP : 0) - firstW - colW.reduce((s, v) => s + v, 0));
  if (spare && cols.length) {
    const per = Math.floor(spare / cols.length), rem = spare - per * cols.length;
    colW.forEach((_, i) => { colW[i] += per + (i < rem ? 1 : 0); });
  }
  const headH = up10(Math.max(32, ...cols.map((c, i) => (c.sub ? 44 : 32))));
  const totalW = firstW + colW.reduce((s, v) => s + v, 0);
  let y = 0;
  const hdr = (x, w, k, value, align) => d.node({ id: d.uid('th'), x, y, w: w - GAP, h: headH - GAP, value, connectable: '0', style: Object.assign({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: wash(d, k), strokeColor: washStroke(d, k), strokeWidth: 1, align, verticalAlign: 'middle', spacingLeft: 10, spacingRight: 6 }, MONO(d, d.ink.sub, 9)) });
  hdr(0, firstW, null, upper(spec.rowHeader || ''), 'left');
  let x = firstW;
  cols.forEach((c, i) => {
    const k = c.kind ? d.kind(c.kind, false) : null;
    hdr(x, colW[i], k, `${h(upper(c.label))}${c.sub ? '<br>' + small(h(c.sub), d.ink.sub, 8) : ''}`, 'center');
    x += colW[i];
  });
  y += headH;
  const used = new Set();
  for (const r of rows) {
    if (r.section) {
      d.node({ id: d.uid('sec'), x: 0, y, w: totalW - GAP, h: 24, value: h(upper(r.section)), connectable: '0', style: Object.assign({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: wash(d, null), strokeColor: 'none', align: 'left', verticalAlign: 'middle', spacingLeft: 10 }, MONO(d, d.ink.text, 9)) });
      y += 24 + GAP; continue;
    }
    const vals = r.cells || r.values || [];
    let rh = measure(`${h(rowText(r))}${r.sub ? '<br>' + small(h(r.sub), d.ink.sub, 8) : ''}`, { fontSize: 11 }, firstW - 22).h + 14;
    vals.forEach((v, i) => { if (i < cols.length && !(cellText(v) in valueKinds) && !(v && typeof v === 'object' && v.kind)) rh = Math.max(rh, measure(h(cellText(v)), { fontSize: 11 }, colW[i] - GAP - 2 * PAD_X - 4).h + 14); });
    rh = up10(Math.max(32, rh));
    const lbl = r.bold
      ? d.node({ id: d.uid('rh'), x: 0, y, w: firstW - GAP, h: rh - GAP, value: `${h(rowText(r))}${r.sub ? '<br>' + small(h(r.sub), d.ink.sub, 8) : ''}`, connectable: '0', style: Object.assign({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: wash(d, null), strokeColor: d.ink.border, strokeWidth: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 10, spacingRight: 6 }, MONO(d, d.ink.sub, 9)), tooltip: r.note })
      : d.node({ id: d.uid('rh'), x: 0, y, w: firstW - GAP, h: rh - GAP, value: `<b>${h(r.label || '')}</b>${r.sub ? '<br>' + small(h(r.sub), d.ink.sub, 8) : ''}`, connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: d.ink.border, strokeWidth: 1, fontColor: d.ink.text, fontSize: 11, align: 'left', verticalAlign: 'middle', spacingLeft: 10, spacingRight: 6 }, tooltip: r.note });
    void lbl;
    x = firstW;
    cols.forEach((c, i) => {
      const v = vals[i];
      const t = cellText(v);
      const explicitKind = v && typeof v === 'object' ? v.kind : null;
      const vk = explicitKind || valueKinds[t];
      const cell = d.node({ id: d.uid('c'), x, y, w: colW[i] - GAP, h: rh - GAP, value: vk ? '' : h(t), connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: d.ink.border, strokeWidth: 1, fontColor: d.ink.text, fontSize: 11, align: 'left', verticalAlign: 'middle', spacingLeft: PAD_X, spacingRight: PAD_X, whiteSpace: 'wrap', container: vk ? '1' : undefined, collapsible: vk ? '0' : undefined } });
      if (vk && t) {
        used.add(t);
        const k = d.kind(vk, false);
        const cw = clamp(up10(textWidth(t, 10, true, d.skin.mono) + 18), 28, colW[i] - GAP - 12);
        d.node({ id: d.uid('chip'), x: Math.round((colW[i] - GAP - cw) / 2), y: Math.round((rh - GAP - 20) / 2), w: cw, h: 20, value: h(t), parent: cell.id, connectable: '0', style: chipStyle(d, k, solid && !explicitKind) });
      }
      x += colW[i];
    });
    y += rh;
  }
  // key swatches are small squares: one-character codes sit inside, longer codes go in the label instead of spilling out
  for (const t of Object.keys(valueKinds)) if (used.has(t)) { const k = d.kind(valueKinds[t], false); const short = t.length === 1; d.legendExtra.push({ swatch: { text: short ? t : '', style: { fillColor: solid ? mixHex(strongOf(k), 0.16) : k.fill, strokeColor: strongOf(k), fontColor: solid ? strongOf(k) : d.ink.text } }, label: !valueLabels[t] ? t : short ? valueLabels[t] : `${t} · ${valueLabels[t]}` }); }
  return totalW - GAP; // the last column ends GAP short of totalW, so this is the table's true right edge
}

function buildQuadrant(d, spec, targetW = 0) {
  const n = spec.grid || 2;
  const heat = n > 2 || spec.heat;
  const ZG = n === 2 ? 8 : GAP; // gap between zones
  const xa = spec.xAxis || {}, ya = spec.yAxis || {};
  const xl = xa.labels || (n === 2 ? [xa.low || 'Low', xa.high || 'High'] : []), yl = ya.labels || (n === 2 ? [ya.low || 'Low', ya.high || 'High'] : []);
  const AX = up10(Math.max(70, 44 + Math.max(0, ...yl.map((t) => monoW(d, String(t), 8)))));
  // a 2x2 board is stretched to at least QUAD_MIN_W and to the header card's width (targetW); cells widen evenly
  const CW = spec.cellWidth || (n === 2 ? Math.max(340, Math.ceil((Math.max(QUAD_MIN_W, targetW) - AX + ZG) / 2)) : 170), CH = spec.cellHeight || (n === 2 ? 240 : 100);
  const W = CW * n, H = CH * n;
  const q = spec.quadrants || [];
  const heatKind = (i, j) => { const s = (i + (n - 1 - j)) / (2 * (n - 1)); return s < 0.34 ? 'success' : s < 0.67 ? 'warning' : 'danger'; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let k, title = '', sub = '';
    if (heat) k = d.kind(heatKind(i, j), false);
    else { const qi = j * 2 + i; const qd = q[qi] || {}; k = d.kind(typeof qd === 'object' && qd.kind ? qd.kind : ['warning', 'success', 'muted', 'salesforce'][qi], false); title = typeof qd === 'string' ? qd : qd.label || ''; sub = typeof qd === 'object' ? qd.sub || '' : ''; }
    const fill = heat ? mixHex(strongOf(k), 0.1) : k.fill;
    const zone = d.node({ id: d.uid(`q_${i}_${j}`), x: AX + i * CW, y: j * CH, w: CW - ZG, h: CH - ZG, value: '', connectable: '0', style: { rounded: '1', arcSize: heat ? 6 : 8, absoluteArcSize: '1', fillColor: fill, strokeColor: heat ? mixHex(strongOf(k), 0.35) : k.stroke, strokeWidth: 1, container: '1', collapsible: '0' } });
    if (title) d.node({ id: d.uid(zone.id + '_t'), x: 6, y: 6, w: CW - ZG - 12, h: 16, value: h(upper(title)), parent: zone.id, connectable: '0', style: Object.assign({ fillColor: 'none', strokeColor: 'none', align: 'left', verticalAlign: 'middle', spacingLeft: 6, part: '1' }, MONO(d, strongOf(k) === d.palette.kinds.muted.strong ? d.ink.sub : strongOf(k), 9)) });
    if (sub) d.node({ id: d.uid(zone.id + '_s'), x: 6, y: 22, w: CW - ZG - 12, h: 16, value: h(sub), parent: zone.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 9, fontColor: d.ink.sub, align: 'left', verticalAlign: 'middle', spacingLeft: 6, part: '1' } });
  }
  // axes: mono captions
  if (ya.label) d.node({ id: d.uid('yaxis'), x: 0, y: 0, w: 22, h: H - ZG, value: h(upper(ya.label)), connectable: '0', style: Object.assign({ text: '', fillColor: 'none', strokeColor: 'none', horizontal: '0', whiteSpace: undefined }, MONO(d, d.ink.text, 9)) });
  if (xa.label) d.text(AX, H + 22, W - ZG, 18, h(upper(xa.label)), Object.assign({ align: 'center', whiteSpace: undefined }, MONO(d, d.ink.text, 9)));
  for (let i = 0; i < n; i++) {
    if (xl[i] !== undefined) d.text(AX + i * CW, H - ZG + 6, CW - ZG, 16, h(upper(xl[i])), Object.assign({ align: 'center', whiteSpace: undefined }, MONO(d, d.ink.sub, 8)));
    if (yl[i] !== undefined) d.text(24, (n - 1 - i) * CH, AX - 30, CH - ZG, h(upper(yl[i])), Object.assign({ align: 'right', verticalAlign: 'middle' }, MONO(d, d.ink.sub, 8)));
  }
  // items
  const placed = [];
  if (!heat) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) placed.push({ x: AX + i * CW, y: j * CH, w: 190, h: 40 });
  const items = (spec.items || []).map((it, i) => Object.assign({ _i: i }, it));
  const useCell = (it) => heat || (Number.isInteger(it.x) && Number.isInteger(it.y) && it.x >= 1 && it.y >= 1 && n > 2);
  let top = null; // the single highest heat score gets the terracotta accent
  if (heat) for (const it of items) { const s = clamp(it.x, 1, n) * clamp(it.y, 1, n); if (!top || s > top.s) top = { it, s }; }
  const perCell = new Map();
  for (const it of items) {
    const label = it.label || it.id || '';
    const w = clamp(up10(textWidth(label, 10, true) + 22), 60, heat ? CW - 16 : 180);
    const m = measure(`<b>${h(label)}</b>`, { fontSize: 10 }, w - 14);
    const hh = up10(m.h + 10);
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
      if (n === 2) { const qi = fx >= 0.5 ? 1 : 0, qj = fy >= 0.5 ? 0 : 1; px = clamp(px, AX + qi * CW + 8, AX + (qi + 1) * CW - ZG - w - 8); py = clamp(py, qj * CH + 44, (qj + 1) * CH - ZG - hh - 8); }
      else { px = clamp(px, AX + 6, AX + W - w - 6); py = clamp(py, 30, H - hh - 6); }
      let guard = 0;
      const clash = () => placed.some((p) => px < p.x + p.w + 6 && p.x < px + w + 6 && py < p.y + p.h + 6 && p.y < py + hh + 6);
      while (clash() && guard++ < 40) { py += 10; if (py > H - hh - 10) { py = 44; px = clamp(px + 20, AX + 6, AX + W - w - 6); } }
    }
    placed.push({ x: px, y: py, w, h: hh });
    const k = d.kind(it.kind || 'neutral', !heat && !!it.kind);
    const isTop = top && top.it === it;
    const stroke = isTop ? ACCENT : it.kind ? strongOf(k) : d.ink.border;
    d.node({ id: d.uid('item_' + (it.id || label)), x: px, y: py, w, h: hh, value: `<b>${h(label)}</b>`, style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: stroke, strokeWidth: 1.2, fontColor: isTop ? ACCENT : d.ink.text, fontSize: 10 }, tooltip: it.note });
  }
  if (heat) for (const [kind, label] of [['success', 'Low'], ['warning', 'Medium'], ['danger', 'High']]) { const k = d.kind(kind, false); d.legendExtra.push({ swatch: { style: { fillColor: mixHex(strongOf(k), 0.1), strokeColor: strongOf(k) } }, label: (spec.heatLabels && spec.heatLabels[kind]) || label }); }
  return AX + W - ZG; // the right edge of the board
}

function buildBoard(d, spec) {
  const cols = (spec.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  if (!cols.length) throw new Error('a board needs "columns"');
  const rows = spec.rows && spec.rows.length ? spec.rows : [{ label: '', cells: cols.map((c) => c.cards || []) }];
  const hasRowLabels = rows.some((r) => r.label);
  const CW = spec.cardWidth || 200, PAD = 12, GP = 12;
  const perRow = spec.cardsPerRow || 1;
  const colW = PAD * 2 + CW * perRow + GP * (perRow - 1);
  const CG = 8; // gap between columns / rows
  const LW = hasRowLabels ? Math.max(110, up10(Math.max(0, ...rows.map((r) => monoW(d, r.label || '', 9))) + 28)) : 0;
  const HEADH = Math.max(32, cols.some((c) => c.sub) ? 44 : 32);
  const norm = (c) => (typeof c === 'string' ? { label: c } : c);
  // a badge (story points, status) is a mono detail line inside the card, so it never sits on the card border
  const badgeLine = (c) => (c.badge === undefined || c.badge === null || c.badge === '' ? [] : [/^\d+$/.test(String(c.badge)) ? `${c.badge} pts` : String(c.badge)]);
  const cardOf = (c, colKind) => ({ id: undefined, label: c.label || '', lines: [...(c.sub ? String(c.sub).split('\n') : c.lines || []), ...badgeLine(c)], items: c.items, icon: c.icon, kind: c.kind || colKind, tooltip: c.note || c.tooltip, link: c.link });
  cols.forEach((c, i) => {
    const k = d.kind(c.kind || 'salesforce', false);
    d.node({ id: d.uid('bh'), x: LW + i * colW, y: 0, w: colW - CG, h: HEADH, value: `${h(upper(c.label))}${c.sub ? '<br>' + small(h(c.sub), d.ink.sub, 8) : ''}`, connectable: '0', style: Object.assign({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: strongOf(k), strokeWidth: 1.2, align: 'center', verticalAlign: 'middle' }, MONO(d, d.ink.text, 9)) });
  });
  let y = HEADH + CG;
  for (const r of rows) {
    const cells = (r.cells || []).map((list) => (list || []).map(norm));
    let rh = 56;
    cells.forEach((list, ci) => {
      const ck = cols[ci] && cols[ci].kind || 'salesforce';
      let colH = PAD, lineH = 0;
      list.forEach((c, i) => { const cd = cardOf(c, ck); c._h = measureCard(d, cd, { minW: CW, maxW: CW, minH: 44 }).h + (textWidth(cd.label, 12, true) * 1.04 + (cd.icon ? 30 : 0) > CW - 20 ? 16 : 0); lineH = Math.max(lineH, c._h); if (i % perRow === perRow - 1 || i === list.length - 1) { colH += lineH + GP; lineH = 0; } });
      rh = Math.max(rh, colH + PAD - GP);
    });
    rh = up10(rh);
    if (hasRowLabels) { const rk = d.kind(r.kind || 'external', false); d.node({ id: d.uid('br'), x: 0, y, w: LW - CG, h: rh, value: `${h(upper(r.label || ''))}${r.sub ? '<br>' + small(h(r.sub), d.ink.sub, 8) : ''}`, connectable: '0', style: Object.assign({ rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: rk.fill, strokeColor: rk.stroke, strokeWidth: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 10 }, MONO(d, d.ink.text, 9)) }); }
    cols.forEach((c, i) => {
      const k = d.kind(c.kind || 'salesforce', false);
      const zone = d.node({ id: d.uid('bz'), x: LW + i * colW, y, w: colW - CG, h: rh, value: '', connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.stroke, strokeWidth: 1, container: '1', collapsible: '0' } });
      let cy = PAD, lineH = 0;
      (cells[i] || []).forEach((card, ci) => {
        const col = ci % perRow;
        const box = { x: PAD + col * (CW + GP), y: cy, w: CW, h: card._h };
        const cc = drawCard(d, cardOf(card, c.kind || 'salesforce'), box, zone.id);
        lineH = Math.max(lineH, card._h);
        if (col === perRow - 1) { cy += lineH + GP; lineH = 0; }
      });
    });
    y += rh + CG;
  }
}

export function build(spec, ctx) {
  const mode = spec.mode || (spec.items || spec.quadrants || spec.grid ? 'quadrant' : spec.rows && (spec.roles || (spec.columns && !(spec.columns || []).some((c) => c && c.cards)) && !(spec.rows || []).some((r) => r.cells && r.cells.some((c) => Array.isArray(c)))) ? 'table' : 'board');
  const draw = (targetW) => {
    const d = new Diagram(spec, ctx);
    let minWidth = 0;
    if (mode === 'quadrant') { const right = buildQuadrant(d, spec, targetW); minWidth = wide ? right : 0; }
    else if (mode === 'table') minWidth = buildTable(d, spec, targetW);
    else buildBoard(d, spec);
    return finishPage(d, minWidth ? { minWidth } : {});
  };
  // tables and 2x2 boards: a first pass measures the header card, a second pass stretches the grid so its right edge meets it
  const wide = mode === 'table' || (mode === 'quadrant' && (spec.grid || 2) === 2);
  if (!wide) return [draw(0)];
  const first = draw(0);
  return [draw(Math.max(mode === 'table' ? TABLE_MIN_W : QUAD_MIN_W, Number(first.attrs.pageWidth) - 80))];
}

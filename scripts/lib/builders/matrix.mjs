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

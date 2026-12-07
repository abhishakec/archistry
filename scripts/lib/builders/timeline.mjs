// timeline.mjs — time-accurate plans: roadmap, project-plan (gantt), release-plan, cutover-plan.
// Drawn as the Salesforce Architects calendar grid: bordered date cells, every other column shaded, a named cell per
// row. A roadmap shows cards that state their own dates and dependencies; gantt and cutover keep bars and arrows.
import { Diagram, finishPage, h, up10, snap10, clamp, textWidth, mixHex, measure, GOLDEN, LOOK } from '../dsl.mjs';

const DAY = 86400000;
const cap = (t, color = LOOK.sub) => `<font style="font-size:10px" color="${color}"><b>${t}</b></font>`;
const parseDate = (s) => { const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) throw new Error(`invalid date "${s}" — use YYYY-MM-DD`); return Date.UTC(+m[1], +m[2] - 1, +m[3]); };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATUS_KIND = { done: 'success', complete: 'success', 'in progress': 'salesforce', active: 'salesforce', planned: 'external', 'at risk': 'warning', risk: 'warning', blocked: 'danger', late: 'danger' };

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const lanes = spec.lanes || [];
  if (!lanes.length) throw new Error('a timeline needs "lanes"');
  const stepAxis = Array.isArray(spec.axis) ? spec.axis : null;
  const LW = spec.laneWidth || 180, ROWH = 28, ROWGAP = 10, LPAD = 14;
  let X, totalW, headerRows = [];
  if (stepAxis) {
    const cw = spec.columnWidth || 120;
    totalW = cw * stepAxis.length;
    const pos = (v, end) => { let i = typeof v === 'number' ? v : stepAxis.indexOf(v) + 1; if (!i || i < 0) throw new Error(`"${v}" is not on the axis`); return (i - (end ? 0 : 1)) * cw; };
    X = { start: (v) => pos(v, false), end: (v) => pos(v, true), point: (v) => (typeof v === 'number' ? (v - 0.5) * cw : pos(v, false) + cw / 2) };
    headerRows.push(stepAxis.map((label, i) => ({ x: i * cw, w: cw, label })));
    if (Array.isArray(spec.axisGroups)) { let gx = 0; headerRows.unshift(spec.axisGroups.map((g) => { const o = { x: gx, w: g.span * cw, label: g.label, group: true }; gx += g.span * cw; return o; })); }
  } else {
    let t0 = spec.start ? parseDate(spec.start) : Infinity, t1 = spec.end ? parseDate(spec.end) : -Infinity;
    const all = [];
    for (const l of lanes) { for (const b of l.bars || []) all.push(parseDate(b.start), parseDate(b.end)); for (const m of l.milestones || []) all.push(parseDate(m.date)); }
    for (const m of spec.milestones || []) all.push(parseDate(m.date));
    if (!spec.start) t0 = Math.min(...all);
    if (!spec.end) t1 = Math.max(...all);
    // snap to month boundaries
    const d0 = new Date(t0), d1 = new Date(t1);
    t0 = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1);
    t1 = Date.UTC(d1.getUTCFullYear(), d1.getUTCMonth() + 1, 1);
    const days = (t1 - t0) / DAY;
    const ppd = spec.pixelsPerDay || clamp(1300 / days, 1.2, 24);
    totalW = snap10(days * ppd);
    const px = (t) => ((t - t0) / DAY) * (totalW / days);
    X = { start: (v) => px(parseDate(v)), end: (v) => px(parseDate(v) + DAY), point: (v) => px(parseDate(v) + DAY / 2) };
    const months = [];
    for (let t = t0; t < t1;) { const dt = new Date(t); const nx = Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1); months.push({ x: px(t), w: px(nx) - px(t), label: MONTHS[dt.getUTCMonth()] + (dt.getUTCMonth() === 0 || t === t0 ? ' ' + dt.getUTCFullYear() : ''), y: dt.getUTCFullYear(), q: Math.floor(dt.getUTCMonth() / 3) + 1 }); t = nx; }
    const useQuarters = spec.unit === 'quarter' || (spec.unit !== 'month' && months.length > 15);
    if (useQuarters || months.length > 5) {
      const qs = [];
      for (const m of months) { const last = qs[qs.length - 1]; const label = `Q${m.q} ${m.y}`; if (last && last.label === label) last.w += m.w; else qs.push({ x: m.x, w: m.w, label, group: true }); }
      headerRows.push(qs);
    }
    if (!useQuarters) headerRows.push(months.map((m) => ({ x: m.x, w: m.w, label: m.w < 46 ? m.label.slice(0, 1) : m.label })));
    if (spec.sprints) {
      const s0 = parseDate(spec.sprints.start), len = spec.sprints.lengthDays || 14;
      const row = [];
      for (let i = 0; i < (spec.sprints.count || 99); i++) { const a = s0 + i * len * DAY, b = a + len * DAY; if (a >= t1) break; row.push({ x: px(a), w: px(Math.min(b, t1)) - px(a), label: `${spec.sprints.prefix || 'S'}${i + (spec.sprints.first || 1)}`, sprint: true }); }
      headerRows.push(row);
    } else if (spec.unit === 'week' || (!spec.unit && ppd >= 6)) {
      const row = [];
      let t = t0; const dow = new Date(t0).getUTCDay(); t += ((8 - dow) % 7) * DAY;
      let wn = 1;
      for (; t < t1; t += 7 * DAY) row.push({ x: px(t), w: px(Math.min(t + 7 * DAY, t1)) - px(t), label: 'W' + wn++, sprint: true });
      headerRows.push(row);
    }
  }
  // global lines (milestones, today) stay GUARD px clear of bar edges; a bar is at least BAR_MIN wide
  const cards = spec.cards !== undefined ? !!spec.cards : spec.type === 'roadmap' && !stepAxis;
  const BAR_MIN = cards ? 96 : 24, GUARD = 6;
  const guardX = (spec.milestones || []).map((m) => X.point(m.date !== undefined ? m.date : m.at));
  if (spec.today) guardX.push(X.point(spec.today));
  const clearGuards = (a, b) => {
    for (const g of guardX) {
      if (a < g && b > g) continue; // a line through the bar interior is fine (the bar sits over it)
      if (a >= g && a < g + GUARD) a = g + GUARD;
      if (b > g - GUARD && b <= g) b = g - GUARD;
    }
    return [a, Math.max(b, a + BAR_MIN)];
  };
  // a week or sprint row that starts late or ends early still spans the chart
  for (const row of headerRows) {
    if (!row.length) continue;
    const end = row[row.length - 1].x + row[row.length - 1].w;
    if (totalW - end > 1) row.push({ x: end, w: totalW - end, label: '' });
    if (row[0].x > 1) row.unshift({ x: 0, w: row[0].x, label: '' });
  }
  const HROW = 24;
  const headH = headerRows.length * HROW;
  const SOFT = GOLDEN.soft, ACCENT = GOLDEN.accent;
  const monoStyle = (size, color, extra = {}) => Object.assign({ fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: size, fontColor: color, whiteSpace: undefined }, extra);
  // the calendar: a bordered cell for every date column, every other one shaded
  const GRID = '#c9cfd8', SHADE = '#f3f5f9';
  const gridCell = (id, x, y0, w, hh, shaded, value, extra) => d.node({ id: d.uid(id), x, y: y0, w, h: hh, value, connectable: '0', style: monoStyle(11, d.ink.text, Object.assign({ fillColor: shaded ? SHADE : '#ffffff', strokeColor: GRID, strokeWidth: 1, align: 'center', verticalAlign: 'middle' }, extra)) });
  headerRows.forEach((row, ri) => row.forEach((c, i) => gridCell('hd', LW + c.x, ri * HROW, c.w, HROW, i % 2, c.label === '' ? '' : `<b>${h(String(c.label))}</b>`)));
  let y = headH;
  const barCells = new Map();
  const deferred = [];
  const allBars = [];
  const labelCells = []; // labels drawn outside bars / beside milestones: dependency lines must avoid them
  const grid = headerRows[headerRows.length - 1] || [];
  const gridTop = y, bodyAt = d.cells.length;
  const names = new Map(lanes.flatMap((l) => (l.bars || []).concat(l.milestones || [])).filter((b) => b.id).map((b) => [b.id, b.label || b.id]));
  const day = (v) => { const t = new Date(parseDate(v)); return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`; };
  // a roadmap card: name, then its dates and what it depends on
  const cardValue = (b) => {
    const lines = [];
    if (b.start !== undefined) lines.push(b.end !== undefined && b.end !== b.start ? `${day(b.start)} - ${day(b.end)}` : day(b.start));
    const needs = (spec.dependencies || []).filter((x) => x.to === b.id && names.has(x.from)).map((x) => names.get(x.from));
    if (b.id && needs.length) lines.push('Needs: ' + needs.join(', '));
    return `<b>${h(b.label || '')}</b><br><font style="font-size:10px" color="${LOOK.sub}">${lines.map(h).join('<br>')}</font>`;
  };
  lanes.forEach((lane, li) => {
    const k = d.kind(lane.kind || 'salesforce', false);
    // pack bars into sub-rows
    const subs = [];
    const items = [];
    for (const b of lane.bars || []) {
      const [x0, x1] = clearGuards(X.start(b.start), Math.max(X.end(b.end === undefined ? b.start : b.end), X.start(b.start) + BAR_MIN));
      const label = String(b.label || '');
      const lw = textWidth(label, 11, true) + 14;
      // Label placement: inside; else wrapped on two lines inside; else outside on the side with room.
      let mode = 'inside', lines = null;
      if (!cards && lw > x1 - x0) {
        const two = twoLines(label, 10);
        if (two && two.w + 12 <= x1 - x0) { mode = 'wrap'; lines = two.lines; }
        else mode = x1 + lw + 4 <= totalW || x0 - lw - 4 < 0 ? 'right' : 'left';
      }
      const extL = mode === 'left' ? x0 - lw - 4 : x0;
      const extR = mode === 'right' ? x1 + lw + 4 : x1;
      let r = b.row !== undefined ? b.row : subs.findIndex((end) => end <= extL - 4);
      if (r < 0) { r = subs.length; subs.push(0); }
      while (subs.length <= r) subs.push(0);
      subs[r] = Math.max(subs[r], extR);
      items.push({ b, x0, x1, r, mode, lines, lw });
    }
    const ms = [];
    for (const m of lane.milestones || []) {
      const mx = X.point(m.date !== undefined ? m.date : m.at);
      const lw = textWidth(m.label || '', 10) + 12;
      // label right of the diamond, or left of it when it would run past the end of the grid
      const left = mx + 12 + lw > totalW && mx - 12 - lw >= 0;
      const extL = left ? mx - 12 - lw : mx - 12;
      let r = subs.findIndex((end) => end <= extL - 4);
      if (r < 0) { r = subs.length; subs.push(0); }
      subs[r] = Math.max(subs[r], left ? mx + 12 : mx + 12 + lw);
      ms.push({ m, mx, r, left, lw });
    }
    const rowsN = Math.max(1, subs.length);
    // each sub-row is as tall as its tallest card
    const rowH = Array.from({ length: rowsN }, (_, r) => (cards ? Math.max(ROWH, ...items.filter((it) => it.r === r).map((it) => Math.ceil(measure(cardValue(it.b), { fontFamily: d.skin.sans, fontSize: 11, align: 'left', whiteSpace: 'wrap' }, it.x1 - it.x0 - 16).h) + 18)) : ROWH));
    const rowY = rowH.map((_, r) => rowH.slice(0, r).reduce((a, v) => a + v + ROWGAP, LPAD));
    // a dependency inside one row runs under its bars: that row keeps a strip free so the line stays off the border
    const ids = new Set((lane.bars || []).concat(lane.milestones || []).map((b) => b.id).filter(Boolean));
    const strip = !cards && (spec.dependencies || []).some((x) => ids.has(x.from) && ids.has(x.to)) ? 20 : 0;
    const lh = rowY[rowsN - 1] + rowH[rowsN - 1] + LPAD + strip;
    gridCell('row_title', 0, y, LW, lh, false, `<b>${h(String(lane.label || ''))}</b>` + (lane.sub ? '<br>' + `<font style="font-size:11px" color="${LOOK.sub}">${h(lane.sub)}</font>` : ''), { fontSize: LOOK.title, align: 'left', spacingLeft: 18, spacingRight: 6, whiteSpace: 'wrap' });
    d.node({ id: d.uid('row_mark'), x: 7, y: y + 10, w: 4, h: lh - 20, value: '', connectable: '0', style: { rounded: '1', arcSize: 4, absoluteArcSize: '1', fillColor: k.strong || k.stroke, strokeColor: 'none' } });
    d.node({ id: d.uid('row_frame'), x: LW, y, w: totalW, h: lh, value: '', connectable: '0', style: { fillColor: 'none', strokeColor: GRID, strokeWidth: 1, pointerEvents: '0' } });
    const y0 = y;
    deferred.push(() => { const y = y0;
    for (const it of items) {
      const b = it.b;
      const bk = d.kind(b.kind || (b.status && STATUS_KIND[String(b.status).toLowerCase()]) || lane.kind || 'salesforce', false);
      const strong = bk.strong || bk.stroke;
      const by = y + rowY[it.r];
      const w = it.x1 - it.x0, bh = rowH[it.r];
      const value = cards ? cardValue(b) : it.mode === 'inside' ? `<b>${h(b.label || '')}</b>` : it.mode === 'wrap' ? `<b>${it.lines.map(h).join('<br>')}</b>` : '';
      const cell = d.node({ id: d.uid(b.id || 'bar_' + (b.label || '')), x: LW + it.x0, y: by, w, h: bh, value, style: { ...(cards ? { align: 'left', verticalAlign: 'middle', spacingLeft: 6, spacingRight: 6 } : {}), rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: mixHex(strong, cards ? 0.08 : 0.16), strokeColor: strong, strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: it.mode === 'wrap' ? 10 : 11, whiteSpace: cards ? 'wrap' : undefined, spacing: it.mode === 'wrap' ? 0 : undefined, container: b.progress ? '1' : undefined, collapsible: b.progress ? '0' : undefined }, tooltip: b.note });
      if (b.progress) d.node({ id: d.uid('prog'), x: 4, y: bh - 6, w: Math.max(4, (w - 8) * clamp(b.progress, 0, 1)), h: 3, value: '', parent: cell.id, connectable: '0', style: { rounded: '1', arcSize: 3, absoluteArcSize: '1', fillColor: strong, strokeColor: 'none', part: '1' } });
      if (it.mode === 'right') labelCells.push(d.text(LW + it.x1 + 6, by, it.lw - 2, ROWH, `<b>${h(b.label || '')}</b>`, { fontFamily: d.skin.sans, fontSize: 11, verticalAlign: 'middle', whiteSpace: undefined }));
      if (it.mode === 'left') labelCells.push(d.text(LW + it.x0 - it.lw - 2, by, it.lw - 2, ROWH, `<b>${h(b.label || '')}</b>`, { fontFamily: d.skin.sans, fontSize: 11, verticalAlign: 'middle', align: 'right', whiteSpace: undefined }));
      if (b.id) barCells.set(b.id, cell);
      allBars.push(cell);
    }
    for (const it of ms) {
      const mk = d.kind(it.m.kind || lane.kind || 'neutral', false);
      const by = y + rowY[it.r];
      const c = d.node({ id: d.uid(it.m.id || 'ms_' + (it.m.label || '')), x: LW + it.mx - 8, y: by + (ROWH - 16) / 2, w: 16, h: 16, value: '', style: { rhombus: '', fillColor: mk.strong || mk.stroke, strokeColor: mk.strong || mk.stroke, strokeWidth: 1.2 }, tooltip: it.m.note });
      if (it.m.id) barCells.set(it.m.id, c);
      allBars.push(c);
      labelCells.push(it.left
        ? d.text(LW + it.mx - 12 - it.lw, by, it.lw, ROWH, h(it.m.label || ''), { fontFamily: d.skin.sans, fontSize: 10, verticalAlign: 'middle', align: 'right', whiteSpace: undefined })
        : d.text(LW + it.mx + 12, by, it.lw, ROWH, h(it.m.label || ''), { fontFamily: d.skin.sans, fontSize: 10, verticalAlign: 'middle', whiteSpace: undefined }));
    }
    });
    y += lh;
  });
  const bottom = y;
  // the date columns run behind all rows
  const drawn = d.cells.length;
  grid.forEach((c, i) => gridCell('col', LW + c.x, gridTop, c.w, bottom - gridTop, i % 2, '', { pointerEvents: '0' }));
  d.cells.splice(bodyAt, 0, ...d.cells.splice(drawn));
  // global milestones + today
  const vline = (x, label, color, dashed) => {
    d.edge({ id: d.uid('vl'), style: { endArrow: 'none', strokeColor: color, strokeWidth: 1.2, dashed: dashed ? '1' : '0', dashPattern: '4 3', rounded: '0', jumpStyle: 'none' }, sourcePoint: { x: LW + x, y: headH }, targetPoint: { x: LW + x, y: bottom + 8 } });
    const t = String(label), w = up10(textWidth(t, 10, true, d.skin.sans) + 20);
    d.node({ id: d.uid('vl_tag'), x: snap10(LW + x - w / 2), y: bottom + 8, w, h: 16, value: `<b>${h(t)}</b>`, connectable: '0', style: monoStyle(10, color, { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: color, strokeWidth: 1.2 }) });
  };
  for (const m of spec.milestones || []) vline(X.point(m.date !== undefined ? m.date : m.at), m.label || '', d.kind(m.kind || 'external', false).strong, true);
  if (spec.today) vline(X.point(spec.today), spec.todayLabel || 'Today', ACCENT, false);
  for (const fn of deferred) fn(); // bars last, so they sit over the today line
  // phases band (above the axis): soft zones with mono caps titles
  if (spec.phases && spec.phases.length) {
    for (const p of spec.phases) {
      const k = d.kind(p.kind || 'purple', false);
      const x0 = X.start(p.start), x1 = X.end(p.end);
      d.node({ id: d.uid('phase_' + p.label), x: LW + x0, y: -34, w: x1 - x0, h: 26, value: `<b>${h(String(p.label))}</b>`, connectable: '0', style: monoStyle(LOOK.title, d.ink.text, { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.strong || k.stroke, strokeWidth: LOOK.stroke, align: 'left', verticalAlign: 'middle', spacingLeft: 12 }) });
    }
  }
  // dependencies: routed around the bars
  const deps = [];
  for (const dep of cards ? [] : spec.dependencies || []) {
    const a = barCells.get(dep.from), b = barCells.get(dep.to);
    if (!a || !b) { d.warnings.push(`dependency skipped — unknown bar id: ${!a ? dep.from : dep.to}`); continue; }
    deps.push({ from: a.id, to: b.id, fromSides: { E: 0, S: 6, N: 6 }, toSides: { W: 0, N: 6, S: 6 }, style: { strokeColor: d.ink.line, strokeWidth: 1.2, endArrow: 'block', endSize: 5, arcSize: 8 } });
  }
  if (deps.length) d.routeEdges(deps, allBars.concat(labelCells), { bendCost: 8, exact: true, soft: [{ x: 0, y: 0, w: LW + totalW, h: headH, cost: 60 }, { x: 0, y: 0, w: LW, h: bottom, cost: 60 }, ...guardX.slice(0, (spec.milestones || []).length).map((g) => ({ x: LW + g - 3, y: headH, w: 6, h: bottom - headH, cost: 400 }))] });
  const statuses = new Set();
  for (const l of lanes) for (const b of l.bars || []) if (b.status && STATUS_KIND[String(b.status).toLowerCase()]) statuses.add(String(b.status).toLowerCase());
  for (const s of statuses) { const k = d.kind(STATUS_KIND[s], false); d.legendExtra.push({ swatch: { style: { fillColor: mixHex(k.strong || k.stroke, 0.13), strokeColor: k.strong || k.stroke, strokeWidth: 1.2 } }, label: s.charAt(0).toUpperCase() + s.slice(1) }); }
  if (lanes.some((l) => (l.milestones || []).length)) d.legendExtra.push({ swatch: { style: { rhombus: '', rounded: '0', fillColor: d.ink.line, strokeColor: d.ink.line, strokeWidth: 1.2 } }, label: 'Milestone' });
  return [finishPage(d)];
}

// Best split of a label over two lines (bold): returns { lines, w } or null for a single word.
function twoLines(label, size) {
  const words = label.split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const w = Math.max(textWidth(a, size, true), textWidth(b, size, true));
    if (!best || w < best.w) best = { lines: [a, b], w };
  }
  return best;
}

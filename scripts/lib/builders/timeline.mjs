// timeline.mjs - time-accurate plans: roadmap, project-plan (gantt), release-plan, cutover-plan.
// Same look as the journey: solid phase arrows on top, one rounded panel with the calendar and the lanes on hairline grid
// lines, light bars with a crisp border (user, 2026-12-23). One meaning per colour: with a status the bar shows the status;
// without one it takes its kind, its lane's kind or, on a step axis, the colour of its phase. A roadmap shows cards that
// state their dates and what they need; gantt and cutover have bars, arrows and a critical path.
import { Diagram, finishPage, stackLanes, resolveIcon, styleImage, h, up10, snap10, clamp, textWidth, measure, wash, solid, LOOK } from '../dsl.mjs';

const DAY = 86400000;
const parseDate = (s) => { const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) throw new Error(`invalid date "${s}" — use YYYY-MM-DD`); return Date.UTC(+m[1], +m[2] - 1, +m[3]); };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const STATUS = { done: 'done', complete: 'done', 'in progress': 'active', active: 'active', planned: 'planned', 'at risk': 'risk', risk: 'risk', blocked: 'late', late: 'late' };
const PLANNED = '#5a7299', NAVY = '#032d60', DETAIL = '#36425c', RED = '#ba0517';
const STATUS_LOOK = { done: '#2e844a', active: '#0176d3', planned: PLANNED, risk: '#ca8501', late: RED };
const STATUS_MARK = { done: '<path d="M7.5 12.5l3 3 6-6.5"/>', active: '<path d="M10 8l6 4-6 4z" fill="#ffffff"/>', risk: '<path d="M12 7v6M12 16.6v.1"/>', late: '<path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>' };
const svg = (body) => styleImage('data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`).toString('base64'));
const statusMark = (s) => svg(`<circle cx="12" cy="12" r="11.5" fill="${solid(STATUS_LOOK[s], 4.5)}"/><g fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${STATUS_MARK[s]}</g>`);
const LINE_ICON = { flag: '<path d="M5 21V4M5 4.5c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>', undo: '<path d="M8 4L3.5 8.5 8 13M4 8.5h10a6 6 0 0 1 0 12h-4"/>', pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>' };
const lineIcon = (n) => svg(`<g fill="none" stroke="#5c5c5c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LINE_ICON[n]}</g>`);
// going live is the milestone a plan is about: a solid orange badge with a rocket, on its date ("badge" turns it on or off)
const LIVE = '#c64f00', LIVE_H = 26, TODAY = '#0b5cab';
const isLive = (m) => (m.badge === undefined ? /\bgo[- ]?live\b|\blive$/i.test(String(m.label || '').trim()) : !!m.badge);
const whiteIcon = (key, fill) => {
  const r = resolveIcon(/\//.test(key) ? key : 'generic/' + key), s = r && Buffer.from(String(r.entry.uri).split(',')[1] || '', 'base64').toString('utf8');
  if (!r || !/^generic\//.test(r.key)) return r ? styleImage(r.entry.uri) : null;
  const body = s.slice(s.indexOf('>', s.indexOf('<svg')) + 1, s.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '');
  const g = `fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
  return svg(fill ? `<rect width="24" height="24" rx="6" fill="${fill}"/><g transform="translate(4.5 4.5) scale(0.625)" ${g}>${body}</g>` : `<g ${g}>${body}</g>`);
};
// arrow colours: a plan with statuses keeps blue, green, amber and red for them
const PHASE = ['#0176d3', '#5a1ba9', '#0b827c', '#dd5a1b', '#3a49da', '#2e844a'], PHASE_S = ['#5a1ba9', '#0b827c', '#3a49da', '#8a2f7b', '#032d60'];
// a line icon for the usual lanes; a lane can name its own, a Salesforce product gets its product icon
const LANE_ICON = [[/checkpoint|milestone|gate|decision/i, 'flag'], [/roll.?back/i, 'undo'], [/hold|pause|freeze/i, 'pause'], [/data|migrat/i, 'database'], [/integrat|interface/i, 'plug'], [/support|hypercare|service desk/i, 'headset'], [/test|quality|\bqa\b/i, 'list_checks'], [/training|change|adoption/i, 'graduation_cap'], [/design|architect/i, 'lightbulb'], [/build|config|develop/i, 'wrench'], [/release|deploy|go.?live/i, 'rocket'], [/business|user/i, 'users']];
const productIcon = (label) => { const k = 'product/' + String(label).toLowerCase().replace(/[^a-z0-9]+/g, '_'); return resolveIcon(k) ? k : null; };

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const lanes = spec.lanes || [];
  if (!lanes.length) throw new Error('a timeline needs "lanes"');
  const stepAxis = Array.isArray(spec.axis) ? spec.axis : null;
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const sans = d.skin.sans, INK = d.ink.text, NOTCH = 14, GAP = 8;
  const bars = lanes.flatMap((l) => l.bars || []);
  const LW = spec.laneWidth || 190, LPAD = 10, ROWGAP = 8;
  let X, totalW, headerRows = [];
  if (stepAxis) {
    const cw = spec.columnWidth || 124;
    totalW = cw * stepAxis.length;
    const pos = (v, end) => { let i = typeof v === 'number' ? v : stepAxis.indexOf(v) + 1; if (!i || i < 0) throw new Error(`"${v}" is not on the axis`); return (i - (end ? 0 : 1)) * cw; };
    X = { start: (v) => pos(v, false), end: (v) => pos(v, true), point: (v) => (typeof v === 'number' ? (v - 0.5) * cw : pos(v, false) + cw / 2) };
    // "Fri 18:00", "Fri 22:00": the days get a row of their own above the hours
    const parts = stepAxis.map((s) => String(s).match(/^(\S+) (\d{1,2}[:.]\d{2}.*)$/));
    if (parts.every(Boolean)) {
      const days = [];
      parts.forEach((p, i) => { const last = days[days.length - 1]; if (last && last.label === p[1]) last.w += cw; else days.push({ x: i * cw, w: cw, label: p[1], group: true }); });
      const full = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
      headerRows.push(days.map((g) => ({ ...g, label: full[g.label] || g.label })));
      headerRows.push(parts.map((p, i) => ({ x: i * cw, w: cw, label: p[2] })));
    } else headerRows.push(stepAxis.map((label, i) => ({ x: i * cw, w: cw, label })));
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
    // with sprints the calendar ends with the last sprint, unless something comes later
    const lastSprint = spec.sprints && spec.sprints.count ? parseDate(spec.sprints.start) + spec.sprints.count * (spec.sprints.lengthDays || 14) * DAY : 0;
    if (lastSprint && lastSprint < t1 && all.concat((spec.phases || []).flatMap((q) => [q.start, q.end].filter(Boolean).map(parseDate))).every((t) => t < lastSprint)) t1 = lastSprint;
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
  // a month or quarter that changes inside a sprint or a week starts at the nearest column, so its line meets a column line
  const lastRow = headerRows[headerRows.length - 1] || [];
  if (lastRow.some((c) => c.sprint)) {
    const starts = lastRow.map((c) => c.x), near = (x) => starts.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
    headerRows.slice(0, -1).forEach((row, ri) => {
      const at = row.map((g, i) => (i ? near(g.x) : g.x)).concat(totalW);
      headerRows[ri] = row.map((g, i) => Object.assign({}, g, { x: at[i], w: at[i + 1] - at[i] })).filter((g) => g.w > 1);
    });
  }
  const cards = spec.cards !== undefined ? !!spec.cards : spec.type === 'roadmap' && !stepAxis;
  const statusOf = (b) => STATUS[String(b.status || '').toLowerCase()];
  const hasStatus = bars.some(statusOf);
  // phases: solid arrows, from "phases" or from the groups of a step axis
  let phases = (spec.phases || []).map((p) => ({ label: p.label, kind: p.kind, x0: X.start(p.start), x1: X.end(p.end) }));
  if (stepAxis && Array.isArray(spec.axisGroups)) { let g = 0; phases = spec.axisGroups.map((p) => { const w = p.span * (totalW / stepAxis.length), o = { label: p.label, kind: p.kind, x0: g, x1: g + w }; g += w; return o; }); }
  phases.sort((a, b) => a.x0 - b.x0);
  phases.forEach((p, i) => { const k = p.kind && d.kind(p.kind, false), set = hasStatus ? PHASE_S : PHASE; p.color = k ? k.strong || k.stroke : set[i % set.length]; });
  const phaseAt = (x) => phases.find((p) => x >= p.x0 - 1 && x < p.x1);
  // decision and today lines stay GUARD px clear of bar edges; a bar is at least BAR_MIN wide
  const BAR_MIN = cards ? 96 : 24, GUARD = 6, INSET = stepAxis ? GAP : 1.5;
  const guardX = (spec.milestones || []).map((m) => X.point(m.date !== undefined ? m.date : m.at));
  for (const l of lanes) for (const m of l.milestones || []) if (m.line) guardX.push(X.point(m.date !== undefined ? m.date : m.at));
  if (spec.today) guardX.push(X.point(spec.today));
  const span = (b) => {
    const s = X.start(b.start), e = Math.max(X.end(b.end === undefined ? b.start : b.end), s + BAR_MIN);
    let x0 = s + INSET, x1 = e - INSET;
    if (!stepAxis) for (const g of guardX) {
      if (x0 < g && x1 > g + GUARD) continue; // a line through the bar interior is fine (the bar sits over it)
      if (x0 >= g && x0 < g + GUARD) x0 = g + GUARD;
      if (x1 > g - GUARD && x1 <= g + GUARD) x1 = g - GUARD;
    }
    x0 = Math.max(x0, 6); x1 = Math.min(Math.max(x1, x0 + BAR_MIN), totalW - 6); // never on the edge of the panel
    return [Math.min(x0, x1 - BAR_MIN), x1];
  };
  // a week or sprint row that starts late or ends early still spans the chart
  for (const row of headerRows) {
    if (!row.length) continue;
    const end = row[row.length - 1].x + row[row.length - 1].w;
    if (totalW - end > 1) row.push({ x: end, w: totalW - end, label: '' });
    if (row[0].x > 1) row.unshift({ x: 0, w: row[0].x, label: '' });
  }
  const W = LW + totalW, laneCells = [], hair = [], front = [];
  const line = (into, x1, y1, x2, y2, color, w = 1, extra = {}) => { d.edge({ id: d.uid('rule'), style: Object.assign({ endArrow: 'none', strokeColor: color, strokeWidth: w, rounded: '0', jumpStyle: 'none' }, extra), sourcePoint: { x: x1, y: y1 }, targetPoint: { x: x2, y: y2 } }); into.push(d.cells.pop()); };
  const small = (t, color = DETAIL) => `<font style="font-size:10px" color="${color}">${t}</font>`;
  let y = 0;

  // ---- phase arrows
  if (phases.length) {
    const PH = 40;
    d.text(0, y, LW - 10, PH, `<b>${h(String(spec.phaseLabel || 'Phase').toUpperCase())}</b>`, { fontFamily: sans, fontSize: 10, fontColor: LOOK.sub, verticalAlign: 'middle', spacingLeft: 14 });
    phases.forEach((p, i) => {
      const next = phases[i + 1], joined = next && next.x0 - p.x1 < 40;
      const x1 = joined ? next.x0 - GAP + NOTCH : Math.min(p.x1, totalW - 1);
      d.node({ id: d.uid('phase_' + p.label), x: LW + p.x0, y, w: x1 - p.x0, h: PH, value: `<b>${h(String(p.label))}</b>`, connectable: '0', style: { shape: 'step', perimeter: 'stepPerimeter', size: NOTCH, fixedSize: '1', fillColor: solid(p.color, 4.5), strokeColor: 'none', fontFamily: sans, fontSize: 13, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', spacingLeft: NOTCH, spacingRight: NOTCH } });
    });
    y += PH + 12;
  }
  const lane = (yy, hh, value, extra) => { const c = d.node({ id: d.uid('lane'), x: 0, y: yy, w: W, h: hh, value, connectable: '0', style: Object.assign({ strokeColor: LOOK.greyline, fontFamily: sans, fontSize: LOOK.title, fontColor: INK, align: 'left', verticalAlign: 'middle', spacingLeft: 14, spacingRight: W - LW + 6, whiteSpace: 'wrap' }, extra) }); laneCells.push(c); return c; };

  // ---- the calendar: one strip on top of the lanes
  const HROW = 24, top = y, headH = headerRows.length * HROW + 4, GRID = '#dfe5ee', GRID2 = '#c3cddb';
  const strip = lane(y, headH, `<b>${h(String(spec.laneLabel || (spec.type === 'cutover-plan' ? 'Owner' : 'Workstream')).toUpperCase())}</b>`, { fontSize: 10, fontColor: DETAIL });
  headerRows.forEach((row, ri) => row.forEach((c) => {
    const last = ri === headerRows.length - 1;
    if (c.label !== '') d.node({ id: d.uid('hd'), x: LW + c.x, y: y + 2 + ri * HROW, w: c.w, h: HROW, value: last ? h(String(c.label)) : `<b>${h(String(c.label))}</b>`, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: INK, align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
  }));
  y += headH;
  const gridTop = y;

  // ---- lanes
  const names = new Map(lanes.flatMap((l) => (l.bars || []).concat(l.milestones || [])).filter((b) => b.id).map((b) => [b.id, b.label || b.id]));
  const day = (v, short) => { const t = new Date(parseDate(v)); return t.getUTCDate() + (short ? '' : ' ' + MONTHS[t.getUTCMonth()]); };
  const dates = (b) => (b.end !== undefined && b.end !== b.start ? `${day(b.start, String(b.start).slice(0, 7) === String(b.end).slice(0, 7))} - ${day(b.end)}` : day(b.start));
  // the lines under a name: its own detail, or the dates, how far it is and (on a card) what it needs
  const details = (b) => {
    const out = [];
    if (!stepAxis) out.push(dates(b) + (b.progress ? ` · ${Math.round(clamp(b.progress, 0, 1) * 100)}%` : ''));
    if (b.sub) out.push(String(b.sub));
    if (cards) { const needs = (spec.dependencies || []).filter((x) => b.id && x.to === b.id && names.has(x.from)).map((x) => names.get(x.from)); if (needs.length) out.push('Needs: ' + needs.join(', ')); }
    return out;
  };
  const valueOf = (b, lines) => `<b>${h(b.label || '')}</b>` + (lines.length ? '<br>' + small(lines.map(h).join('<br>')) : '');
  const wrapStyle = (size) => ({ fontFamily: sans, fontSize: size, align: 'left', whiteSpace: 'wrap' });
  const barCells = new Map(), allBars = [], labelCells = [], statuses = new Set(), feet = [];
  let holds = false, diamonds = false, live = null;
  const PADX = 10;
  for (const ln of lanes) {
    const subs = [], items = [], ms = [];
    const put = (row, a, b) => { let r = row !== undefined ? row : subs.findIndex((end) => end <= a - 4); if (r < 0) { r = subs.length; subs.push(0); } while (subs.length <= r) subs.push(0); subs[r] = Math.max(subs[r], b); return r; };
    for (const b of ln.bars || []) {
      const [x0, x1] = span(b), w = x1 - x0, st = statusOf(b), label = String(b.label || '');
      const mark = st && STATUS_MARK[st] ? 18 : 0, room = w - PADX * 2 + 2, lw = textWidth(label, 11, true) * 1.06;
      const all = details(b);
      // the name stands inside; else on two lines inside; else beside the bar
      let mode = 'inside', lines = cards ? all : all.filter((t) => textWidth(t, 10) * 1.03 <= room - (lw + mark > room ? 0 : mark)), marked = mark && lw + mark <= room;
      if (!cards && lw > room) {
        const two = twoLines(label, 11);
        if (two && two.w * 1.06 <= room) { mode = 'wrap'; lines = []; } else { const free = (a, z) => a >= 0 && z <= totalW && !guardX.some((g) => g > a - 4 && g < z + 4); mode = !free(x1, x1 + lw + 14) && free(x0 - lw - 14, x0) ? 'left' : 'right'; lines = []; }
      }
      const r = put(b.row, mode === 'left' ? x0 - lw - 10 : x0, mode === 'right' ? x1 + lw + 14 : x1);
      const value = mode === 'inside' ? valueOf(b, lines) : mode === 'wrap' ? `<b>${h(label)}</b>` : '';
      const hh = value ? Math.ceil(measure(value, wrapStyle(11), room).h) + (cards ? 20 : 12) + (b.progress ? 6 : 0) : 0;
      items.push({ b, x0, x1, r, mode, lw, st, value, hh, marked });
    }
    for (const m of ln.milestones || []) {
      if (isLive(m)) {
        const mx = X.point(m.date !== undefined ? m.date : m.at), w = up10(textWidth(m.label || '', 12, true) * 1.03 + 44), x0 = clamp(mx - w / 2, 2, totalW - w - 6);
        ms.push({ m, mx, live: true, x0, w, r: put(m.row, x0 - 6, x0 + w + 6) });
        live = live || m;
        continue;
      }
      const mx = X.point(m.date !== undefined ? m.date : m.at), lw = Math.max(textWidth(m.label || '', 11, true), textWidth(m.sub || '', 10)) * 1.03 + 4;
      const left = m.side === 'left' || (mx + 14 + lw > totalW && mx - 14 - lw >= 0);
      ms.push({ m, mx, left, lw, r: put(m.row, left ? mx - 14 - lw : mx - 12, left ? mx + 12 : mx + 14 + lw) });
      diamonds = true;
    }
    const rowsN = Math.max(1, subs.length), min = cards && items.length ? 48 : 32;
    const rowH = Array.from({ length: rowsN }, (_, r) => up10(Math.max(items.some((it) => it.r === r) ? min : 32, ...items.filter((it) => it.r === r).map((it) => it.hh), ...ms.filter((it) => it.r === r && it.m.sub).map(() => 36)) - 2) + 0);
    const rowY = rowH.map((_, r) => rowH.slice(0, r).reduce((a, v) => a + v + ROWGAP, LPAD));
    const lh = rowY[rowsN - 1] + rowH[rowsN - 1] + LPAD, y0 = y;
    const label = String(ln.label || ''), auto = (LANE_ICON.find(([re]) => re.test(label)) || [])[1];
    const own = ln.icon && (resolveIcon(ln.icon) ? ln.icon : resolveIcon('generic/' + ln.icon) ? 'generic/' + ln.icon : ln.icon);
    const key = ln.icon === false ? null : LINE_ICON[ln.icon] ? ln.icon : own || productIcon(label) || auto, IC = key && /^product\//.test(key) ? 26 : 20;
    lane(y, lh, `<b>${h(label)}</b>` + (ln.sub ? `<br><font style="font-size:11px" color="${DETAIL}">${h(ln.sub)}</font>` : ''), { spacingLeft: key ? 48 : 14 });
    if (key) {
      const ix = 24 - IC / 2, iy = y + Math.round((lh - IC) / 2);
      if (LINE_ICON[key]) d.node({ id: d.uid('ico'), x: ix, y: iy, w: IC, h: IC, value: '', connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: lineIcon(key), part: '1', pointerEvents: '0' } });
      else d.icon(/\//.test(key) ? key : 'generic/' + key, ix, iy, IC);
    }
    const lk = ln.kind && d.kind(ln.kind, false);
    for (const it of items) {
      const b = it.b, w = it.x1 - it.x0, bh = rowH[it.r], by = y0 + rowY[it.r];
      const bk = b.kind ? d.kind(b.kind, false) : it.st ? null : lk, ph = phaseAt(it.x0 + 1);
      const col = b.hold ? PLANNED : it.st && !b.kind ? STATUS_LOOK[it.st] : bk ? bk.strong || bk.stroke : ph ? ph.color : '#0176d3';
      if (b.hold) holds = true;
      if (it.st) statuses.add(it.st);
      // planned is white: it stands out by its border; a hold is a dashed bar: nothing happens, something stays off
      const look = b.hold ? { fillColor: '#eef2f8', sfdTint: '1', dashed: '1', dashPattern: '5 3' } : it.st === 'planned' && !b.kind ? { fillColor: '#ffffff' } : { fillColor: wash(col), sfdTint: '1' };
      const c = d.node({ id: d.uid(b.id || 'bar_' + (b.label || '')), x: LW + it.x0, y: by, w, h: bh, value: it.value, tooltip: b.note, style: Object.assign({ rounded: '1', arcSize: 16, absoluteArcSize: '1', strokeColor: col, strokeWidth: LOOK.stroke, fontFamily: sans, fontColor: INK, fontSize: 11, align: it.mode === 'wrap' ? 'center' : 'left', verticalAlign: 'middle', spacingLeft: it.mode === 'wrap' ? 4 : PADX, spacingRight: it.mode === 'wrap' ? 4 : 6, spacingBottom: b.progress ? 6 : undefined, whiteSpace: 'wrap', container: '1', collapsible: '0' }, look) });
      if (it.marked) d.node({ id: d.uid('mark'), x: w - 14 - 8, y: cards ? 9 : Math.round((bh - 14 - (b.progress ? 6 : 0)) / 2), w: 14, h: 14, value: '', parent: c.id, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: statusMark(it.st), part: '1', pointerEvents: '0' } });
      if (b.progress && w > 40) for (const [pw, op] of [[w - PADX * 2, 25], [Math.max(4, (w - PADX * 2) * clamp(b.progress, 0, 1)), 100]]) d.node({ id: d.uid('prog'), x: PADX, y: bh - 9, w: pw, h: 4, value: '', parent: c.id, connectable: '0', style: { rounded: '1', arcSize: 4, absoluteArcSize: '1', fillColor: col, strokeColor: 'none', opacity: op < 100 ? op : undefined, part: '1', sfdProg: op < 100 ? 'all' : 'done' } });
      if (it.mode === 'right' || it.mode === 'left') labelCells.push(d.text(LW + (it.mode === 'right' ? it.x1 + 6 : it.x0 - it.lw - 10), by, it.lw + 4, bh, `<b>${h(b.label || '')}</b>`, { fontFamily: sans, fontSize: 11, verticalAlign: 'middle', align: it.mode === 'left' ? 'right' : 'left', whiteSpace: undefined }));
      if (b.id) barCells.set(b.id, c);
      allBars.push(c);
    }
    for (const it of ms) {
      const m = it.m, mk = m.kind && d.kind(m.kind, false), col = mk ? mk.strong || mk.stroke : lk ? lk.strong || lk.stroke : NAVY, by = y0 + rowY[it.r], bh = rowH[it.r];
      if (it.live) {
        const fill = mk ? solid(mk.strong || mk.stroke, 4.5) : LIVE, top = by + (bh - LIVE_H) / 2, img = m.icon === false ? null : whiteIcon(m.icon || 'rocket');
        const c = d.node({ id: d.uid(m.id || 'ms_' + (m.label || '')), x: LW + it.x0, y: top, w: it.w, h: LIVE_H, value: `<b>${h(m.label || '')}</b>`, tooltip: m.note, style: { rounded: '1', arcSize: LIVE_H, absoluteArcSize: '1', fillColor: fill, strokeColor: 'none', fontFamily: sans, fontSize: 12, fontColor: '#ffffff', align: 'left', verticalAlign: 'middle', spacingLeft: img ? 30 : 12, whiteSpace: undefined, container: '1', collapsible: '0' } });
        if (img) d.node({ id: d.uid('ico'), x: 10, y: (LIVE_H - 16) / 2, w: 16, h: 16, value: '', parent: c.id, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: img, part: '1', pointerEvents: '0' } });
        if (m.id) barCells.set(m.id, c);
        allBars.push(c);
        if (m.line) feet.push({ x: it.mx, from: top + LIVE_H, color: fill, dashed: true, tag: m.tag, of: c.id });
        continue;
      }
      const c = d.node({ id: d.uid(m.id || 'ms_' + (m.label || '')), x: LW + it.mx - 9, y: by + bh / 2 - 9, w: 18, h: 18, value: '', style: { rhombus: '', rounded: '1', arcSize: 3, absoluteArcSize: '1', fillColor: solid(col), strokeColor: 'none' }, tooltip: m.note });
      if (m.id) barCells.set(m.id, c);
      allBars.push(c);
      labelCells.push(d.text(LW + (it.left ? it.mx - 14 - it.lw : it.mx + 14), by, it.lw, bh, `<b>${h(m.label || '')}</b>` + (m.sub ? '<br>' + small(h(m.sub)) : ''), { fontFamily: sans, fontSize: 11, verticalAlign: 'middle', align: it.left ? 'right' : 'left', whiteSpace: undefined, fillColor: '#fcfcfd' }));
      if (m.line) feet.push({ x: it.mx, from: by + bh / 2 + 9, color: solid(col), dashed: true, tag: m.tag, of: c.id });
    }
    y += lh;
  }
  const bottom = y;

  // ---- grid lines, under the bars; a milestone or today line right beside a column line takes its place
  const groups = new Set(headerRows.slice(0, -1).flatMap((r) => r.map((c) => Math.round(c.x))));
  headerRows.forEach((row, ri) => row.forEach((c) => { if (c.x > 1 && ri < headerRows.length - 1) line(hair, LW + c.x, top + 2 + ri * HROW, LW + c.x, top + 2 + (ri + 1) * HROW, GRID2); }));
  // so the column line runs down to where that line starts: the marker in its lane (user, 2026-12-28), or the top of the lanes
  const colEnd = (x) => {
    if (x <= 1 || !guardX.some((g) => Math.abs(g - x) < 14)) return bottom;
    const from = feet.filter((f) => Math.abs(f.x - x) < 14).map((f) => f.from), whole = (spec.milestones || []).map((m) => X.point(m.date !== undefined ? m.date : m.at)).concat(spec.today ? [X.point(spec.today)] : []);
    return from.length && !whole.some((g) => Math.abs(g - x) < 14) ? Math.min(...from) : gridTop;
  };
  for (const c of headerRows[headerRows.length - 1] || []) line(hair, LW + c.x, c.x < 1 ? top : top + 2 + (headerRows.length - 1) * HROW, LW + c.x, colEnd(c.x), c.x < 1 || groups.has(Math.round(c.x)) ? GRID2 : GRID);
  for (const l of hair) l.style.sfdOf = strip.id; // the column lines are part of the calendar, not connectors

  // ---- lines through all lanes: programme milestones, decisions and today, their tags under the chart
  for (const m of spec.milestones || []) { const k = d.kind(m.kind || 'external', false); feet.push({ x: X.point(m.date !== undefined ? m.date : m.at), from: gridTop, color: solid(k.strong || k.stroke), dashed: true, tag: m.label || '' }); }
  if (spec.today) feet.push({ x: X.point(spec.today), from: gridTop, color: TODAY, tag: spec.todayLabel || 'Today' });
  const placed = [];
  for (const f of feet.sort((a, b) => a.x - b.x)) {
    const w = f.tag ? up10(textWidth(String(f.tag), 10, true) + 24) : 0, tx = clamp(LW + f.x - w / 2, 0, W - w);
    let ty = bottom + 10;
    if (f.tag) { while (placed.some((p) => p.y === ty && tx < p.x + p.w + 6 && p.x < tx + w + 6)) ty += 26; placed.push({ x: tx, y: ty, w }); }
    const tag = f.tag && d.node({ id: d.uid('vl_tag'), x: tx, y: ty, w, h: 20, value: `<b>${h(String(f.tag))}</b>`, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: f.color, strokeColor: 'none', fontFamily: sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
    line(front, LW + f.x, f.from, LW + f.x, f.tag ? ty : bottom, f.color, 1.6, Object.assign({ sfdOf: tag ? tag.id : f.of || strip.id }, f.dashed ? { dashed: '1', dashPattern: '5 4' } : {})); // part of its tag
  }

  // ---- dependencies: routed around the bars, the critical path in a heavier line
  const deps = [], path = (spec.criticalPath || []).map(String), crit = new Set(path.slice(1).map((id, i) => path[i] + '>' + id));
  const wanted = (spec.dependencies || []).slice();
  for (const k of crit) { const [from, to] = k.split('>'); if (!wanted.some((x) => x.from === from && x.to === to)) wanted.push({ from, to }); }
  let heavy = false;
  for (const dep of cards ? [] : wanted) {
    const a = barCells.get(dep.from), b = barCells.get(dep.to);
    if (!a || !b) { d.warnings.push(`dependency skipped — unknown bar id: ${!a ? dep.from : dep.to}`); continue; }
    const hot = dep.critical || crit.has(dep.from + '>' + dep.to);
    if (hot) heavy = true;
    deps.push({ from: a.id, to: b.id, fromSides: { E: 0, S: 40, N: 40 }, toSides: { W: 0, N: 6, S: 6 }, style: { strokeColor: hot ? NAVY : crit.size ? PLANNED : d.ink.line, strokeWidth: hot ? 2.4 : 1.2, endArrow: 'block', endSize: hot ? 4 : 5, arcSize: 8, jumpStyle: 'none' } });
  }
  // straight where the two share a height, else one bend into the start of the bar (x is time), else two bends in the gap,
  // else one bend into its middle; the router takes the rest
  const box = allBars.concat(labelCells).map((c) => d.abs(c)), byId = new Map(box.map((b) => [b.id, b]));
  const clear = (x1, y1, x2, y2, skip) => !box.some((b) => !skip.includes(b.id) && Math.max(x1, x2) > b.x - 5 && Math.min(x1, x2) < b.x + b.w + 5 && Math.max(y1, y2) > b.y - 5 && Math.min(y1, y2) < b.y + b.h + 5);
  const simple = (l) => {
    const a = byId.get(l.from), b = byId.get(l.to), skip = [a.id, b.id], ax = a.x + a.w, ay = a.y + a.h / 2, by = b.y + b.h / 2, cx = b.x + b.w / 2, down = by > ay;
    const put = (entry, points) => d.edge({ id: d.uid(`e_${l.from}_${l.to}`), source: l.from, target: l.to, exit: { fx: 1, fy: 0.5 }, entry, points, style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle' }, l.style) });
    if (Math.abs(ay - by) < 1 && b.x > ax && clear(ax, ay, b.x, by, skip)) return put({ fx: 0, fy: 0.5 });
    if (Math.abs(ay - by) < 1) return null;
    const bend = (x) => x > ax + 14 && clear(ax, ay, x, ay, skip) && clear(x, ay, x, down ? b.y : b.y + b.h, skip) && put({ fx: (x - b.x) / b.w, fy: down ? 0 : 1 }, [{ x, y: ay }]);
    const early = bend(Math.min(cx, b.x + 18));
    if (early) return early;
    if (b.x - ax >= 28) for (const t of [0.5, 0.25, 0.75]) { const x = Math.round(ax + (b.x - ax) * t); if (clear(ax, ay, x, ay, skip) && clear(x, ay, x, by, skip) && clear(x, by, b.x, by, skip)) return put({ fx: 0, fy: 0.5 }, [{ x, y: ay }, { x, y: by }]); }
    return bend(cx) || null;
  };
  const hard = deps.filter((l) => !simple(l));
  if (hard.length) d.routeEdges(hard, allBars.concat(labelCells), { bendCost: 8, exact: true, soft: [{ x: 0, y: 0, w: W, h: gridTop, cost: 60 }, { x: 0, y: 0, w: LW, h: bottom, cost: 60 }, ...feet.map((f) => ({ x: LW + f.x - 3, y: f.from, w: 6, h: bottom - f.from, cost: 400 }))] });

  // ---- key
  const swatch = (label, style) => d.legendExtra.push({ swatch: { style }, label });
  const NAME = { done: 'Done', active: 'In progress', planned: 'Planned', risk: 'At risk', late: 'Blocked or late' };
  for (const s of Object.keys(NAME)) if (statuses.has(s)) swatch(NAME[s], Object.assign({ strokeColor: STATUS_LOOK[s], strokeWidth: 1.5 }, s === 'planned' ? { fillColor: '#ffffff' } : { fillColor: wash(STATUS_LOOK[s]), sfdTint: '1' }));
  if (holds) swatch(spec.holdLabel || 'On hold', { fillColor: '#eef2f8', sfdTint: '1', strokeColor: PLANNED, strokeWidth: 1.5, dashed: '1', dashPattern: '3 2' });
  if (heavy) d.legendExtra.push({ line: 'x', style: { strokeColor: NAVY, strokeWidth: 2.4, endArrow: 'block', endFill: '1', endSize: 4 }, label: 'Critical path' });
  if (heavy && deps.some((x) => x.style.strokeWidth < 2)) d.legendExtra.push({ line: 'y', style: { strokeColor: PLANNED, strokeWidth: 1.2, endArrow: 'block', endFill: '1', endSize: 5 }, label: 'Dependency' });
  if (diamonds) swatch(spec.milestoneLabel || (spec.type === 'cutover-plan' ? 'Checkpoint' : 'Milestone'), { rhombus: '', rounded: '0', fillColor: NAVY, strokeColor: NAVY, strokeWidth: 1.2 });

  if (live) d.legendExtra.push({ swatch: { style: { shape: 'image', html: '1', aspect: 'fixed', imageAspect: '1', image: whiteIcon(live.icon || 'rocket', LIVE), strokeColor: 'none' } }, label: spec.goLiveLabel || 'Go-live' });

  // lanes at the back, then the grid, the lines through the chart, and everything that stands on them
  stackLanes(laneCells);
  for (const c of laneCells) c.style.fillColor = '#fcfcfd';
  Object.assign(strip.style, { fillColor: '#eef2f8', sfdTint: '2' });
  d.cells = [...laneCells, ...hair, ...front, ...d.cells.filter((c) => !laneCells.includes(c))];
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

// sequence.mjs — sequence diagrams (golden look): integration call order, OAuth flows, agent conversations.
// Participants are golden cards with an icon, lifelines dashed hairlines, messages 1.2px connectors with sentence-case
// labels above the line, activations thin soft bars, notes and fragments soft zones with mono caps titles.
import { Diagram, finishPage, measure, h, up10, snap10, textWidth, wrapPlain, measureCard, drawCard, GOLDEN } from '../dsl.mjs';

const MONO = GOLDEN.mono;
const mono = (t, size, color) => `<font style="font-family:${MONO};font-size:${size}px" color="${color}">${t}</font>`;
const LBL = 9, LBL_LH = 11.5;

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const parts = (spec.participants || []).map((p) => (typeof p === 'string' ? { id: p, label: p } : Object.assign({}, p)));
  if (parts.length < 2) throw new Error('a sequence diagram needs at least two participants');
  const idx = new Map(parts.map((p, i) => [p.id, i]));
  const auto = spec.autonumber === true; // golden connector labels carry no step numbers; numbering is opt-in
  let counter = 0;

  // ---- flatten messages into rows
  const rows = [];
  const frames = [];
  function walk(list, depth) {
    for (const m of list || []) {
      if (m.fragment) {
        const fr = { kind: m.fragment, label: m.label || '', depth, start: rows.length, seps: [], lo: Infinity, hi: -Infinity };
        rows.push({ type: 'fragStart', fr });
        frames.push(fr);
        walk(m.messages, depth + 1);
        for (const alt of m.else || []) { rows.push({ type: 'fragSep', fr, label: alt.label || 'else' }); walk(alt.messages, depth + 1); }
        rows.push({ type: 'fragEnd', fr });
        continue;
      }
      if (m.divider !== undefined) { rows.push({ type: 'divider', label: m.divider }); continue; }
      if (m.note !== undefined && !m.from) { rows.push({ type: 'note', text: m.note, over: [].concat(m.over || parts[0].id) }); continue; }
      if (!idx.has(m.from) || !idx.has(m.to)) throw new Error(`message refers to unknown participant: ${m.from} -> ${m.to}`);
      const kind = m.kind || 'sync';
      const n = auto ? ++counter : null;
      const lines = wrapPlain((n ? n + '. ' : '') + (m.label || ''), m.from === m.to ? 170 : 340, LBL);
      rows.push({ type: 'msg', m, kind, n, lines, a: idx.get(m.from), b: idx.get(m.to) });
    }
  }
  walk(spec.messages, 0);
  // which lifelines each fragment spans
  const stack = [];
  for (const r of rows) {
    if (r.type === 'fragStart') stack.push(r.fr);
    else if (r.type === 'fragEnd') stack.pop();
    else if (r.type === 'msg') for (const f of stack) { f.lo = Math.min(f.lo, r.a, r.b); f.hi = Math.max(f.hi, r.a, r.b); }
    else if (r.type === 'note') for (const f of stack) for (const o of r.over) if (idx.has(o)) { f.lo = Math.min(f.lo, idx.get(o)); f.hi = Math.max(f.hi, idx.get(o)); }
  }

  // ---- participant cards and horizontal layout
  let HEAD_H = 48;
  for (const p of parts) {
    const card = { id: p.id, label: p.label || p.id, lines: p.sub ? [p.sub] : [], icon: p.icon, kind: p.kind || 'neutral', role: p.role, focal: p.focal };
    p._card = card;
    p._m = measureCard(d, card, { minW: 150, maxW: 240 });
    HEAD_H = Math.max(HEAD_H, p._m.h);
  }
  const dist = [];
  for (let i = 0; i < parts.length - 1; i++) dist.push(Math.max(180, (parts[i]._m.w + parts[i + 1]._m.w) / 2 + 32));
  let rightPad = 0;
  const labelW = (r) => Math.max(0, ...r.lines.map((t) => textWidth(t, LBL)));
  for (const r of rows) {
    if (r.type !== 'msg') continue;
    const lw = labelW(r) + 44;
    if (r.a === r.b) { if (r.a === parts.length - 1) rightPad = Math.max(rightPad, lw + 40); else dist[r.a] = Math.max(dist[r.a], lw + 60); continue; }
    const lo = Math.min(r.a, r.b), hi = Math.max(r.a, r.b);
    let span = 0;
    for (let i = lo; i < hi; i++) span += dist[i];
    if (span < lw) { const add = (lw - span) / (hi - lo); for (let i = lo; i < hi; i++) dist[i] += add; }
  }
  const cx = [Math.ceil((parts[0]._m.w / 2 + 20) / 4) * 4];
  for (let i = 0; i < dist.length; i++) cx.push(cx[i] + Math.ceil(dist[i] / 4) * 4);

  // ---- vertical layout
  let y = HEAD_H + 28;
  for (const r of rows) {
    r.y0 = y;
    if (r.type === 'msg') { const lh = r.lines.length * LBL_LH; r.h = r.a === r.b ? up10(Math.max(50, lh + 28)) : up10(Math.max(40, lh + 28)); r.y = r.a === r.b ? y + 14 : y + r.h - 12; }
    else if (r.type === 'note') { const w = r.over.length > 1 ? Math.abs(cx[idx.get(r.over[r.over.length - 1])] - cx[idx.get(r.over[0])]) + 120 : 190; r.w = w; const m = measure(h(r.text), { fontSize: 10 }, w - 40); r.hh = up10(m.h + 22); r.h = r.hh + 16; }
    else if (r.type === 'divider') r.h = 40;
    else if (r.type === 'fragStart') { r.h = 34; r.fr.y0 = y; }
    else if (r.type === 'fragSep') { r.h = 28; r.fr.seps.push({ y: y + 4, label: r.label }); }
    else if (r.type === 'fragEnd') { r.h = 14; r.fr.y1 = y + 4; }
    y += r.h;
  }
  const total = Math.ceil((y + 30) / 20) * 20;

  // ---- frames first (behind lifelines)
  const left = cx[0] - parts[0]._m.w / 2, right = cx[cx.length - 1] + parts[parts.length - 1]._m.w / 2 + rightPad;
  const fk = d.kind('external', false);
  const fragTitles = [];
  for (const f of frames) {
    const lo = Number.isFinite(f.lo) ? f.lo : 0, hi = Number.isFinite(f.hi) ? f.hi : parts.length - 1;
    const inset = f.depth * 10;
    const x0 = snap10(Math.max(left - 30, cx[lo] - 90) + inset), x1 = snap10(Math.min(right + 30, cx[hi] + 90 + (hi === parts.length - 1 ? rightPad : 0)) - inset);
    d.node({ id: d.uid('frag'), x: x0, y: f.y0, w: x1 - x0, h: f.y1 - f.y0, value: '', connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: fk.fill, strokeColor: fk.stroke, strokeWidth: 0.8 } });
    const title = String(f.kind).toUpperCase() + (f.label ? '  ' + String(f.label).toUpperCase() : '');
    fragTitles.push({ x: x0 + 10, y: f.y0 + 4, w: Math.ceil(textWidth(title, 7, false, MONO) + title.length + 14), text: title });
    for (const s of f.seps) {
      d.edge({ id: d.uid('fragsep'), style: { endArrow: 'none', dashed: '1', dashPattern: '4 3', strokeColor: fk.stroke, strokeWidth: 0.8 }, sourcePoint: { x: x0, y: s.y }, targetPoint: { x: x1, y: s.y } });
      const t = String(s.label).toUpperCase();
      fragTitles.push({ x: x0 + 10, y: s.y + 4, w: Math.ceil(textWidth(t, 7, false, MONO) + t.length + 14), text: t });
    }
  }

  // ---- lifelines (hairline dashes) with the participant card drawn over the head
  const life = parts.map((p, i) => {
    const st = d.kind(p.kind || 'neutral', false);
    const w = p._m.w;
    const cell = d.node({ id: d.uid(p.id + '_life'), x: cx[i] - w / 2, y: 0, w, h: total, value: '', connectable: '0', style: { shape: 'umlLifeline', perimeter: 'lifelinePerimeter', size: HEAD_H, container: '1', collapsible: '0', recursiveResize: '0', rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: st.stroke, strokeWidth: 1 } });
    drawCard(d, p._card, { x: 0, y: 0, w, h: HEAD_H }, cell.id);
    return cell;
  });

  // ---- activations (thin soft bars)
  const open = parts.map(() => []);
  const bars = [];
  for (const r of rows) {
    if (r.type !== 'msg' || r.a === r.b) continue;
    if (r.kind === 'sync') open[r.b].push({ y: r.y, caller: r.a });
    else if (r.kind === 'reply' || r.kind === 'error') { const s = open[r.a]; if (s.length) { const o = s.pop(); bars.push({ p: r.a, y0: o.y, y1: r.y }); } }
  }
  open.forEach((s, p) => s.forEach((o) => bars.push({ p, y0: o.y, y1: Math.min(total - 20, o.y + 30) })));
  for (const b of bars) {
    const p = parts[b.p], k = d.kind(p.kind || 'neutral', false);
    d.node({ id: d.uid('act'), x: p._m.w / 2 - 4, y: b.y0, w: 8, h: Math.max(10, b.y1 - b.y0), value: '', parent: life[b.p].id, connectable: '0', style: { rounded: '1', arcSize: 3, absoluteArcSize: '1', fillColor: k.fill === '#ffffff' ? '#f3f3f3' : k.fill, strokeColor: k.stroke, strokeWidth: 1, part: '1' } });
  }
  const active = (p, yy) => bars.some((b) => b.p === p && yy >= b.y0 - 0.5 && yy <= b.y1 + 0.5);

  // fragment titles sit above the lifelines, on the zone wash, so a dashed line never runs through the text
  for (const t of fragTitles) d.node({ id: d.uid('fragtitle'), x: t.x, y: t.y, w: t.w, h: 12, value: mono(h(t.text), 7, GOLDEN.soft), connectable: '0', style: { fillColor: fk.fill, strokeColor: 'none', fontFamily: MONO, fontSize: 7, fontColor: GOLDEN.soft, letterSpacing: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 2, spacingRight: 0, whiteSpace: undefined } });

  // a label sits in the widest gap between lifelines along its message, so no dashed line runs through the text
  const labelShift = (a, b, w) => {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (hi - lo < 2) return 0;
    const mid = (cx[lo] + cx[hi]) / 2;
    let best = null;
    for (let i = lo; i < hi; i++) { const g = cx[i + 1] - cx[i]; if (!best || g > best.g) best = { g, c: (cx[i] + cx[i + 1]) / 2 }; }
    const clear = Math.abs(mid - cx.slice(lo + 1, hi).reduce((p, x) => (Math.abs(x - mid) < Math.abs(p - mid) ? x : p), Infinity)) ;
    const crosses = cx.slice(lo + 1, hi).some((x) => Math.abs(x - mid) < w / 2 + 6);
    void clear;
    return crosses && best.g > w + 20 ? best.c - mid : 0;
  };

  // ---- messages, notes, dividers
  const danger = d.kind('danger', false).strong;
  for (const r of rows) {
    if (r.type === 'divider') {
      d.edge({ id: d.uid('div'), style: { endArrow: 'none', dashed: '1', dashPattern: '6 4', strokeColor: d.ink.border, strokeWidth: 0.8 }, sourcePoint: { x: left - 20, y: r.y0 + 20 }, targetPoint: { x: right + 20, y: r.y0 + 20 } });
      const t = String(r.label).toUpperCase(), w = up10(textWidth(t, 8, false, MONO) + t.length * 1.2 + 24);
      d.node({ id: d.uid('divl'), x: snap10((left + right) / 2 - w / 2), y: r.y0 + 12, w, h: 16, value: mono(h(t), 8, GOLDEN.soft), connectable: '0', style: { rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: d.ink.border, strokeWidth: 0.8, fontFamily: MONO, fontSize: 8, fontColor: GOLDEN.soft, letterSpacing: 1, whiteSpace: undefined } });
      continue;
    }
    if (r.type === 'note') {
      const ids = r.over.filter((o) => idx.has(o)).map((o) => idx.get(o));
      const mid = ids.reduce((s, i) => s + cx[i], 0) / ids.length;
      const wk = d.kind('warning', false);
      d.node({ id: d.uid('note'), x: snap10(mid - r.w / 2), y: r.y0 + 6, w: r.w, h: r.hh, value: h(r.text), connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: wk.fill, strokeColor: wk.stroke, strokeWidth: 1, fontFamily: GOLDEN.sans, fontSize: 10, fontColor: d.ink.text, align: 'left', spacingLeft: 8, spacingRight: 8 } });
      continue;
    }
    if (r.type !== 'msg') continue;
    const { a, b, kind, m } = r;
    const st = { edgeStyle: 'none', rounded: '0', strokeColor: d.ink.line, strokeWidth: 1.2, fontSize: LBL, verticalAlign: 'bottom', labelBackgroundColor: 'none' };
    if (kind === 'async') Object.assign(st, { endArrow: 'open', endSize: 5 });
    else if (kind === 'reply') Object.assign(st, { endArrow: 'open', endSize: 5, dashed: '1', dashPattern: '5 4' });
    else if (kind === 'error') Object.assign(st, { endArrow: 'open', endSize: 5, dashed: '1', dashPattern: '5 4', strokeColor: danger, fontColor: danger });
    else if (kind === 'create') Object.assign(st, { endArrow: 'open', endSize: 5, dashed: '1', dashPattern: '2 3' });
    const label = r.lines.map(h).join('<br>');
    const lh = r.lines.length * LBL_LH;
    if (a === b) {
      const fy0 = r.y / total, fy1 = (r.y + r.h - 26) / total;
      const off = active(a, r.y) ? 4 : 0;
      const px = cx[a] + 40;
      d.edge({ id: d.uid('m_self'), source: life[a].id, target: life[a].id, value: label, style: Object.assign(st, { align: 'left', rounded: '1', arcSize: 8 }), exit: { fx: 0.5, fy: fy0, dx: off }, entry: { fx: 0.5, fy: fy1, dx: off }, points: [{ x: px, y: r.y }, { x: px, y: r.y + r.h - 26 }], labelOffset: { x: labelW(r) / 2 + 10, y: 0 }, tooltip: m.note });
      continue;
    }
    const dir = b > a ? 1 : -1;
    const fy = r.y / total;
    d.edge({ id: d.uid('m_x'), source: life[a].id, target: life[b].id, value: label, style: st, exit: { fx: 0.5, fy, dx: active(a, r.y) ? dir * 4 : 0 }, entry: { fx: 0.5, fy, dx: active(b, r.y) ? -dir * 4 : 0 }, labelOffset: { x: labelShift(a, b, labelW(r)), y: -(lh / 2 + 6) }, tooltip: m.note });
  }
  if (spec.legend !== false) {
    const kinds = new Set(rows.filter((r) => r.type === 'msg').map((r) => r.kind));
    if (kinds.size > 1) {
      if (kinds.has('sync')) d.legendExtra.push({ line: 'x', style: {}, label: 'Synchronous call' });
      if (kinds.has('async')) d.legendExtra.push({ line: 'x', style: { endArrow: 'open' }, label: 'Asynchronous message' });
      if (kinds.has('reply')) d.legendExtra.push({ line: 'x', style: { endArrow: 'open', dashed: '1', dashPattern: '5 4' }, label: 'Response' });
      if (kinds.has('error')) d.legendExtra.push({ line: 'x', style: { endArrow: 'open', dashed: '1', dashPattern: '5 4', strokeColor: danger }, label: 'Error' });
    }
  }
  return [finishPage(d)];
}

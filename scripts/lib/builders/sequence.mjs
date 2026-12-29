// sequence.mjs: sequence diagrams (integration call order, OAuth flows, agent conversations).
// Participants are cards of one size at one distance, each with its own lifeline as a child, so card, line and messages
// move together. Messages are coloured by what the caller does (waits, does not wait, gets an answer, gets an error) and
// may carry a numbered circle. Phases are full-width bands; every branch of an alt is a panel of its own.
import { Diagram, finishPage, measure, h, textWidth, wrapPlain, tile, wash, solid, mixHex, LOOK } from '../dsl.mjs';

const LBL = 12, LH = 15;             // message label
const BAR = 10, NUM = 18;            // activation bar, number circle
const PAD = 8, PILL = 20, BAND = 26; // frame padding, branch title, phase band
const up4 = (v) => Math.ceil(v / 4 - 1e-9) * 4;
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const KIND = { sync: '#0176d3', async: '#7526c9', reply: '#5c5c5c', error: '#ba0517', create: '#0b827c' };
const NAMES = { sync: 'Call, waits for the answer', async: 'Event or message, no waiting', reply: 'Answer', error: 'Error', create: 'Creates the participant' };
const LINE = {
  sync: { endArrow: 'block', endFill: '1', endSize: 6 },
  async: { endArrow: 'open', endSize: 7 },
  reply: { endArrow: 'open', endSize: 7, dashed: '1', dashPattern: '5 4' },
  error: { endArrow: 'open', endSize: 7, dashed: '1', dashPattern: '5 4' },
  create: { endArrow: 'open', endSize: 7, dashed: '1', dashPattern: '2 3' },
};

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const T = d.skin;
  const parts = (spec.participants || []).map((p) => (typeof p === 'string' ? { id: p, label: p } : Object.assign({}, p)));
  if (parts.length < 2) throw new Error('a sequence diagram needs at least two participants');
  const N = parts.length, idx = new Map(parts.map((p, i) => [p.id, i]));
  const auto = spec.autonumber === true;
  let counter = 0;
  const colOf = (p) => { if (p.color) return p.color; const k = d.kind(p.kind || 'neutral', false); return k.strong || k.stroke; };

  // ---- flatten messages into rows
  const rows = [], frames = [];
  const hasError = (list) => (list || []).some((m) => m.kind === 'error' || (m.fragment && hasError(m.messages)));
  function walk(list, depth) {
    for (const m of list || []) {
      if (m.fragment) {
        const alts = m.else || [], bad = [m, ...alts].map((b) => hasError(b.messages));
        const tone = (b, i) => b.kind || (bad[i] ? 'danger' : bad.some(Boolean) ? 'success' : 'salesforce');
        const fr = { depth, branches: [], lo: Infinity, hi: -Infinity, multi: alts.length > 0 };
        frames.push(fr);
        [m, ...alts].forEach((b, i) => {
          const op = i ? 'ELSE' : String(m.fragment).toUpperCase();
          const br = { op, label: String(b.label || '').replace(/^[a-z]/, (c) => c.toUpperCase()), kind: tone(b, i) };
          fr.branches.push(br);
          rows.push({ type: 'open', fr, br, first: !i });
          walk(b.messages, depth + 1);
          rows.push({ type: 'close', fr, br, last: i === alts.length });
        });
        continue;
      }
      if (m.divider !== undefined) { const v = m.divider && typeof m.divider === 'object' ? m.divider : { label: m.divider, sub: m.sub }; rows.push({ type: 'phase', label: String(v.label || ''), sub: v.sub ? String(v.sub) : '' }); continue; }
      if (m.note !== undefined && !m.from) { rows.push({ type: 'note', text: m.note, over: [].concat(m.over || parts[0].id).filter((o) => idx.has(o)) }); continue; }
      if (!m.from || !m.to) throw new Error(`a message has no "from" or "to"${m.label ? ` ("${m.label}")` : ''}: write { "from": "a", "to": "b", "label": "..." }, or "note", "divider" or "fragment"`);
      if (!idx.has(m.from) || !idx.has(m.to)) throw new Error(`message refers to unknown participant: ${m.from} -> ${m.to}`);
      rows.push({ type: 'msg', m, kind: LINE[m.kind] ? m.kind : 'sync', n: auto ? ++counter : null, text: String(m.label || ''), a: idx.get(m.from), b: idx.get(m.to) });
    }
  }
  walk(spec.messages, 0);
  // which lifelines each frame spans
  {
    const stack = [];
    const span = (i) => { for (const f of stack) { f.lo = Math.min(f.lo, i); f.hi = Math.max(f.hi, i); } };
    for (const r of rows) {
      if (r.type === 'open' && r.first) stack.push(r.fr);
      else if (r.type === 'close' && r.last) stack.pop();
      else if (r.type === 'msg') { span(r.a); span(r.b); }
      else if (r.type === 'note') r.over.forEach((o) => span(idx.get(o)));
    }
    for (const f of frames) if (f.lo > f.hi) { f.lo = 0; f.hi = N - 1; }
  }
  const msgs = rows.filter((r) => r.type === 'msg');

  // ---- participants: one card size, one distance
  const face = (p) => ({ id: p.id, label: p.label || p.id, sub: p.sub, icon: p.icon, link: p.link, tooltip: p.tooltip });
  const cardW = clampN(up4(Math.max(...parts.map((p) => Math.max(textWidth(String(p.label || p.id), LOOK.title, true, T.sans), textWidth(String(p.sub || ''), LOOK.detail, false, T.sans)) * 1.04 + (p.icon ? 52 : 14) + 14))), 148, 208);
  const head = Math.max(60, ...parts.map((p) => { const m = measure(`<b>${h(p.label || p.id)}</b>` + (p.sub ? `<br><div style="margin-top:6px"><font style="font-size:${LOOK.detail}px">${h(p.sub)}</font></div>` : ''), { fontFamily: T.sans, fontSize: LOOK.title, whiteSpace: 'wrap' }, cardW - (p.icon ? 52 : 14) - 12); return Math.ceil((m.h + 20) / 2) * 2; }));
  const width = (t) => textWidth(t, LBL, false, T.sans);
  const room = (r, pitch) => (r.a === r.b ? pitch - 76 : pitch - 40);
  // the smallest distance at which every label takes two lines; with many participants three lines are fine
  const most = N > 6 ? 212 : 268, longest = Math.max(0, ...msgs.map((r) => Math.max(0, ...r.text.split(/\s+/).map(width)) + (r.a === r.b ? 80 : 44)));
  let pitch = Math.max(cardW + 28, up4(longest));
  while (pitch < most && msgs.some((r) => wrapPlain(r.text, room(r, pitch), LBL).length > 2)) pitch += 4;
  // lines of even length: as narrow as the same number of lines allows
  const even = (t, w) => { const n = wrapPlain(t, w, LBL).length; if (n > 1) while (w > 60 && wrapPlain(t, w - 6, LBL).length === n) w -= 6; return wrapPlain(t, w, LBL); };
  for (const r of msgs) r.lines = even(r.text, room(r, pitch));
  const cx = parts.map((_, i) => cardW / 2 + i * pitch);
  const selfLast = msgs.some((r) => r.a === r.b && r.a === N - 1), noteLast = rows.some((r) => r.type === 'note' && r.over.length === 1 && idx.get(r.over[0]) === N - 1);
  const tail = selfLast || noteLast ? Math.max(0, pitch - cardW / 2) : 0; // room right of the last lifeline
  const GUT = 16 + (frames.length ? PAD * Math.max(...frames.map((f) => f.depth + 1)) : 0);
  const left = -GUT, right = cx[N - 1] + cardW / 2 + tail + GUT;

  // ---- frames: from the first to the last lifeline they touch, a deeper one lies further in
  for (const f of frames) {
    const inset = f.depth * (PAD + 4);
    f.x0 = cx[f.lo] - cardW / 2 - GUT + inset;
    f.x1 = cx[f.hi] + cardW / 2 + GUT - inset + (f.hi === N - 1 ? tail : 0);
    for (const b of f.branches) { b.text = b.label ? `${b.op}   ${b.label}` : b.op; b.w = up4(textWidth(b.text, 11, true, T.sans) * 1.04 + 22); f.x1 = Math.max(f.x1, f.x0 + b.w + 32); }
  }

  // ---- vertical layout
  let y = head + 22;
  const inFrames = [];
  rows.forEach((r, i) => {
    r.y0 = y;
    if (r.type === 'msg') {
      const lh = r.lines.length * LH;
      if (r.a === r.b) { r.h = Math.max(54, lh + 24); r.y = y + 14; r.y2 = r.y + Math.max(24, lh); }
      else { r.h = lh + 27; r.y = y + r.h - 9; }
    } else if (r.type === 'note') {
      r.w = r.over.length > 1 ? Math.abs(cx[idx.get(r.over[r.over.length - 1])] - cx[idx.get(r.over[0])]) + 120 : pitch - 36;
      r.hh = Math.max(36, Math.ceil(measure(h(r.text), { fontFamily: T.sans, fontSize: 11 }, r.w - 24).h + 18)); r.h = r.hh + 18;
    } else if (r.type === 'phase') { r.top = y + (i ? 12 : 0); r.h = BAND + (i ? 12 : 0) + 4; r.in = inFrames[inFrames.length - 1]; }
    else if (r.type === 'open') {
      if (r.first) { r.fr.y0 = y + 14; inFrames.push(r.fr); }
      r.br.y0 = r.first ? r.fr.y0 + (r.fr.multi ? PAD : 0) : y + PAD;
      r.h = r.br.y0 - y + 8 + PILL + 2;
    } else if (r.type === 'close') {
      r.br.y1 = y + 14; r.h = 14;
      if (r.last) { r.fr.y1 = r.br.y1 + (r.fr.multi ? PAD : 0); r.h = r.fr.y1 - y + 4; inFrames.pop(); }
    }
    y += r.h;
  });
  const total = Math.ceil(y + 24), lifeH = total - head;

  // ---- frames first, behind the lifelines: a light frame, a panel for every branch, its title as a solid pill
  for (const f of frames) {
    let host = '1', ox = 0, oy = 0;
    if (f.multi) { host = d.node({ id: d.uid('frag'), x: f.x0, y: f.y0, w: f.x1 - f.x0, h: f.y1 - f.y0, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: '#fcfcfd', strokeColor: '#c9c7c5', strokeWidth: 1, container: '1', collapsible: '0', recursiveResize: '0' } }).id; ox = f.x0; oy = f.y0; }
    const p = f.multi ? PAD : 0;
    for (const b of f.branches) {
      const k = d.kind(b.kind, false), col = k.strong || k.stroke;
      const panel = d.node({ id: d.uid('fragpart'), x: f.x0 + p - ox, y: b.y0 - oy, w: f.x1 - f.x0 - 2 * p, h: b.y1 - b.y0, value: '', parent: host, connectable: '0', style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: wash(col), strokeColor: mixHex(col, 0.45), strokeWidth: 1, sfdTint: '2', container: '1', collapsible: '0', recursiveResize: '0' } });
      b.at = { x: f.x0 + p + 8, y: b.y0 + 8, col, panel };
    }
  }

  // ---- participants: the card, its lifeline as a child, activation bars on the lifeline
  const life = parts.map((p, i) => {
    const col = colOf(p);
    const card = tile(d, face(p), { x: cx[i] - cardW / 2, y: 0, w: cardW, h: head }, '1', wash(col), col);
    card.style.sfdTint = '1';
    return d.node({ id: d.uid(p.id + '_life'), x: cardW / 2 - BAR / 2, y: head, w: BAR, h: lifeH, value: '', parent: card.id, style: { shape: 'line', direction: 'south', anchorPointDirection: '0', strokeColor: mixHex(col, 0.6), strokeWidth: 1.5, dashed: '1', dashPattern: '4 4', fillColor: 'none', part: '1', sfdLife: '1' } });
  });

  // ---- activations: from a call to its answer. After an event the receiver is busy for as long as it takes part.
  // Every branch of an alt starts from what was open before the alt.
  const bars = [], open = parts.map(() => []), saved = [];
  const shut = (p, o, y1) => { if (y1 - o.y > 4) bars.push({ p, y0: o.y, y1 }); };
  rows.forEach((r, i) => {
    if (r.type === 'open') {
      if (r.first) saved.push(open.map((s) => s.slice()));
      else { const was = saved[saved.length - 1]; open.forEach((s, p) => { const back = was[p].map((o) => (s.includes(o) ? o : { y: r.br.y0 + 8 + PILL + 10, reply: o.reply })); s.length = 0; s.push(...back); }); }
    } else if (r.type === 'close' && r.last) saved.pop();
    if (r.type !== 'msg' || r.a === r.b) return;
    if (r.kind === 'sync') open[r.b].push({ y: r.y, reply: true });
    else if (r.kind === 'reply' || r.kind === 'error') { const o = open[r.a].pop(); if (o) shut(r.a, o, r.y); }
    else if (r.kind === 'async' && !open[r.b].length) {
      // busy until its last part in the messages that follow, inside the same branch
      let end = null, lvl = 0;
      for (let j = i + 1; j < rows.length; j++) {
        const q = rows[j];
        if (q.type === 'open') lvl++;
        else if (q.type === 'close') { if (!lvl) break; lvl--; }
        else if (q.type === 'msg') { if (q.b === r.b && q.a !== r.b && q.kind !== 'reply' && q.kind !== 'error') break; if (q.a === r.b || q.b === r.b) end = q.a === q.b ? q.y2 : q.y; }
      }
      if (end) bars.push({ p: r.b, y0: r.y, y1: end });
    }
  });
  open.forEach((s, p) => s.forEach((o) => shut(p, o, Math.min(total - 16, o.y + 34))));
  for (const b of bars) {
    const col = colOf(parts[b.p]);
    b.cell = d.node({ id: d.uid('act'), x: cardW / 2 - BAR / 2, y: b.y0, w: BAR, h: Math.max(10, b.y1 - b.y0), value: '', parent: life[b.p].parent, connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: mixHex(col, 0.3), strokeColor: col, strokeWidth: 1, part: '1' } });
  }
  const active = (p, yy) => bars.some((b) => b.p === p && yy >= b.y0 - 0.5 && yy <= b.y1 + 0.5);

  for (const f of frames) for (const b of f.branches) d.node({ id: d.uid('fragtitle'), x: b.at.x, y: b.at.y, w: b.w, h: PILL, value: `<b>${h(b.text).replace(/ {3}/, '&nbsp;&nbsp; ')}</b>`, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: solid(b.at.col), strokeColor: 'none', fontFamily: T.sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, sfdOf: b.at.panel.id } });

  // ---- phases, notes, messages
  const used = new Set();
  for (const r of rows) {
    if (r.type === 'phase') {
      const x0 = r.in ? r.in.x0 + (r.in.multi ? PAD : 0) + 8 : left, x1 = r.in ? r.in.x1 - (r.in.multi ? PAD : 0) - 8 : right;
      d.node({ id: d.uid('phase'), x: x0, y: r.top, w: x1 - x0, h: BAND, value: `<b>${h(r.label)}</b>` + (r.sub ? `<font color="${LOOK.sub}">&nbsp;&nbsp; ${h(r.sub)}</font>` : ''), connectable: '0', style: { rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: '#eaeff7', sfdTint: '2', strokeColor: 'none', fontFamily: T.sans, fontSize: 12, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: 12, whiteSpace: undefined } });
      continue;
    }
    if (r.type === 'note') {
      const at = r.over.map((o) => idx.get(o)), mid = at.reduce((s, i) => s + cx[i], 0) / (at.length || 1), col = '#ca8501';
      d.node({ id: d.uid('note'), x: at.length === 1 ? cx[at[0]] + 18 : mid - r.w / 2, y: r.y0 + 10, w: r.w, h: r.hh, value: h(r.text), connectable: '0', style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: wash(col), sfdTint: '1', strokeColor: col, strokeWidth: 1, fontFamily: T.sans, fontSize: 11, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: 10, spacingRight: 8 } });
      continue;
    }
    if (r.type !== 'msg') continue;
    const { a, b, kind, m } = r, col = KIND[kind];
    used.add(kind);
    const st = Object.assign({ edgeStyle: 'none', rounded: '0', strokeColor: col, strokeWidth: 1.5, fontSize: LBL, fontColor: kind === 'error' ? col : d.ink.text, labelBackgroundColor: 'none', exitPerimeter: '0', entryPerimeter: '0' }, LINE[kind]);
    const value = r.lines.map(h).join('<br>'), fy = (v) => (v - head) / lifeH;
    let e;
    if (a === b) {
      const off = active(a, r.y) ? BAR / 2 : 0, px = cx[a] + 40;
      const lw = Math.max(0, ...r.lines.map(width));
      e = d.edge({ id: d.uid('m_self'), source: life[a].id, target: life[a].id, value, style: Object.assign(st, { align: 'left', rounded: '1', arcSize: 8 }), exit: { fx: 0.5, fy: fy(r.y), dx: off }, entry: { fx: 0.5, fy: fy(r.y2), dx: off }, points: [{ x: px, y: r.y }, { x: px, y: r.y2 }], labelOffset: { x: lw / 2 + 10, y: 0 }, tooltip: m.note });
    } else {
      // the label sits over its line inside one gap between two neighbours, so it never crosses a third lifeline
      const lo = Math.min(a, b), hi = Math.max(a, b), mid = (cx[lo] + cx[hi]) / 2, dir = b > a ? 1 : -1;
      const gap = b > a ? Math.floor((lo + hi - 1) / 2) : Math.ceil((lo + hi - 1) / 2);
      e = d.edge({ id: d.uid('m_x'), source: life[a].id, target: life[b].id, value, style: st, exit: { fx: 0.5, fy: fy(r.y), dx: active(a, r.y) ? (dir * BAR) / 2 : 0 }, entry: { fx: 0.5, fy: fy(r.y), dx: active(b, r.y) ? (-dir * BAR) / 2 : 0 }, labelOffset: { x: (cx[gap] + cx[gap + 1]) / 2 - mid, y: -((r.lines.length * LH) / 2 + 5) }, tooltip: m.note });
    }
    // the number rides on the start of its arrow
    if (r.n) {
      const c = d.node({ id: d.uid('num'), x: -1, y: 0, w: NUM, h: NUM, value: `<b>${r.n}</b>`, parent: e.id, connectable: '0', style: { ellipse: '', fillColor: col, strokeColor: '#ffffff', strokeWidth: 1.5, fontFamily: T.sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1' } });
      c.geo.relative = true; c.geo.offset = { x: -NUM / 2 - (e.style.exitDx || 0), y: -NUM / 2 };
    }
  }
  if (spec.legend !== false && used.size > 1) for (const k of ['sync', 'reply', 'async', 'error', 'create']) if (used.has(k)) d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: KIND[k], strokeWidth: 1.5 }, LINE[k], { endSize: 5 }), label: (spec.legendLabels || {})[k] === false ? false : (spec.legendLabels || {})[k] || NAMES[k] });
  return [finishPage(d)];
}

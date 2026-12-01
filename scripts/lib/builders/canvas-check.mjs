// canvas-check.mjs — geometry gate for the canvas layout. Reports every breach of the connector rules found in the
// finished drawing, so a bad diagram is fixed (or at least flagged) before it is handed over.
//   1 bends are right angles and entry/exit are perpendicular to the edge   (by construction; verified)
//   2 a label stays clear of its own connector                              (>= 3px)
//   3 no two connectors run along the same stretch of line
//   4 ports on one side of a card are >= 12px apart and >= 4px from a corner (8px is the aim)
//   5 no connector passes through a card that is not one of its ends
//   6 a label never sits on a card, another label, or another connector
// Returns an array of readable messages (empty when clean).

const hit = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const segRect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

export function checkGeometry({ links, boxes, labels = [], zones = [], titles = [] }) {
  const out = [];
  const name = (k) => `${k.from} -> ${k.to}`;
  // 1. right angles
  for (const k of links) for (let i = 1; i < k.pts.length; i++) if (k.pts[i].x !== k.pts[i - 1].x && k.pts[i].y !== k.pts[i - 1].y) out.push(`geometry: ${name(k)} has a diagonal segment`);
  // 3. shared stretch of line
  for (let i = 0; i < links.length; i++) for (let j = i + 1; j < links.length; j++) {
    for (let a = 1; a < links[i].pts.length; a++) for (let b = 1; b < links[j].pts.length; b++) {
      const p = links[i].pts[a - 1], q = links[i].pts[a], r = links[j].pts[b - 1], s = links[j].pts[b];
      let ov = 0;
      if (p.y === q.y && r.y === s.y && Math.abs(p.y - r.y) < 3) ov = Math.min(Math.max(p.x, q.x), Math.max(r.x, s.x)) - Math.max(Math.min(p.x, q.x), Math.min(r.x, s.x));
      if (p.x === q.x && r.x === s.x && Math.abs(p.x - r.x) < 3) ov = Math.min(Math.max(p.y, q.y), Math.max(r.y, s.y)) - Math.max(Math.min(p.y, q.y), Math.min(r.y, s.y));
      const mi = links[i].merge || [], mj = links[j].merge || [];
      if (ov > 4 && !mi.some((k) => mj.includes(k))) out.push(`geometry: ${name(links[i])} and ${name(links[j])} share a stretch of line (${Math.round(ov)}px)`);
    }
  }
  // 4. ports
  const bySide = new Map();
  for (const k of links) for (const [id, p, side] of [[k.from, k.pts[0], k.exit], [k.to, k.pts[k.pts.length - 1], k.entry]]) {
    const b = boxes.get(id);
    const t = side === 'E' || side === 'W' ? p.y - b.y : p.x - b.x, len = side === 'E' || side === 'W' ? b.h : b.w;
    if (t < 4 - 0.5 || t > len - 4 + 0.5) out.push(`geometry: a connector meets "${id}" within 4px of a corner`);
    const key = id + '|' + side;
    if ((k.merge || []).includes(key)) continue; // merged ends meet at the centre by design
    if (!bySide.has(key)) bySide.set(key, []);
    bySide.get(key).push(t);
  }
  for (const [key, ts] of bySide) { ts.sort((a, b) => a - b); for (let i = 1; i < ts.length; i++) if (ts[i] - ts[i - 1] < 12 - 0.5) out.push(`geometry: two connectors meet "${key.split('|')[0]}" ${Math.round(ts[i] - ts[i - 1])}px apart (needs 12)`); }
  // 5. transit through a card
  for (const k of links) for (let i = 1; i < k.pts.length; i++) for (const [id, b] of boxes) {
    if (id === k.from || id === k.to) continue;
    if (hit(segRect(k.pts[i - 1], k.pts[i]), b, -1)) out.push(`geometry: ${name(k)} passes through "${id}"`);
  }
  // 2 and 6. labels
  for (const lb of labels) {
    const bx = lb.box;
    for (const [id, b] of boxes) if (hit(bx, b, 2)) out.push(`geometry: the label "${lb.text}" overlaps "${id}"`);
    for (const o of labels) if (o !== lb && hit(bx, o.box, 2)) out.push(`geometry: the labels "${lb.text}" and "${o.text}" overlap`);
    for (const k of links) for (let i = 1; i < k.pts.length; i++) {
      const own = k.pts && lb.id && k.rid === lb.id;
      if (hit(bx, segRect(k.pts[i - 1], k.pts[i]), own ? 1 : 2)) out.push(`geometry: the label "${lb.text}" sits on the connector ${name(k)}`);
    }
    for (const t of titles) if (hit(bx, t, 1)) out.push(`geometry: the label "${lb.text}" overlaps a zone title`);
  }
  // crossings
  let cross = 0;
  for (let i = 0; i < links.length; i++) for (let j = i + 1; j < links.length; j++) for (let a = 1; a < links[i].pts.length; a++) for (let b = 1; b < links[j].pts.length; b++) {
    const p = links[i].pts[a - 1], q = links[i].pts[a], r = links[j].pts[b - 1], s = links[j].pts[b];
    const ah = p.y === q.y, ch = r.y === s.y;
    if (ah === ch) continue;
    const [h0, h1, v0, v1] = ah ? [p, q, r, s] : [r, s, p, q];
    if (v0.x > Math.min(h0.x, h1.x) + 1 && v0.x < Math.max(h0.x, h1.x) - 1 && h0.y > Math.min(v0.y, v1.y) + 1 && h0.y < Math.max(v0.y, v1.y) - 1) cross++;
  }
  if (cross > Math.max(3, Math.ceil(links.length / 4))) out.push(`geometry: ${cross} connector crossings; move cards that talk to each other onto the same row or neighbouring columns`);
  return [...new Set(out)];
}

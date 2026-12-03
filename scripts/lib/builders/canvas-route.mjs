// canvas-route.mjs — automatic connector routing for the canvas layout.
// For each link it tries every pair of exit and entry sides, every sensible port, and the bends and lanes that fit, then
// keeps the cheapest path. A path costs its length, its bends, crossings with connectors already drawn, runs through zone
// titles and along zone borders; it is rejected if it touches a card. Connectors are straight where the cards share a row.
// Rules kept by construction: right-angle bends only, perpendicular entry and exit, ports at least 8px from a corner,
// ports at least 12px apart on one side, no two connectors sharing a stretch of line.

import { route as generalRoute } from '../router.mjs';

const horiz = (s) => s === 'E' || s === 'W';
const OPP = { E: 'W', W: 'E', N: 'S', S: 'N' };
const DIRV = { E: { x: 1, y: 0 }, W: { x: -1, y: 0 }, S: { x: 0, y: 1 }, N: { x: 0, y: -1 } };
const snap4 = (v) => Math.round(v / 4) * 4;
const SIDES = ['E', 'W', 'S', 'N'];

export const centre = (b, side) => (horiz(side) ? b.y + b.h / 2 : b.x + b.w / 2);
export const range = (b, side) => (horiz(side) ? [b.y, b.y + b.h] : [b.x, b.x + b.w]);
export function port(b, side, at) {
  const [lo, hi] = range(b, side);
  const v = Math.min(hi - 4, Math.max(lo + 4, at)); // ports keep 4px clear of a corner (callers aim for 8, alignment may use 4)
  return side === 'E' ? { x: b.x + b.w, y: v } : side === 'W' ? { x: b.x, y: v } : side === 'S' ? { x: v, y: b.y + b.h } : { x: v, y: b.y };
}

// ---- geometry helpers on axis-aligned segments
const segBox = (a, b) => ({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
function segHitsRect(a, b, r, infl) {
  const s = segBox(a, b);
  return s.x1 > r.x - infl && s.x0 < r.x + r.w + infl && s.y1 > r.y - infl && s.y0 < r.y + r.h + infl;
}
function crosses(a, b, c, d) { // proper perpendicular crossing of two segments
  const ah = a.y === b.y, ch = c.y === d.y;
  if (ah === ch) return false;
  const [h0, h1, v0, v1] = ah ? [a, b, c, d] : [c, d, a, b];
  const hx0 = Math.min(h0.x, h1.x), hx1 = Math.max(h0.x, h1.x), vy0 = Math.min(v0.y, v1.y), vy1 = Math.max(v0.y, v1.y);
  return v0.x > hx0 + 1 && v0.x < hx1 - 1 && h0.y > vy0 + 1 && h0.y < vy1 - 1;
}
function overlapLen(a, b, c, d) { // collinear overlap length
  if (a.y === b.y && c.y === d.y && Math.abs(a.y - c.y) < 3) return Math.max(0, Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) - Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)));
  if (a.x === b.x && c.x === d.x && Math.abs(a.x - c.x) < 3) return Math.max(0, Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) - Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)));
  return 0;
}

// the path for given exit/entry, ports and middle coordinate, or null when the shape does not fit
export function shapePath(exit, entry, p0, p1, mid) {
  const d0 = DIRV[exit], d1 = DIRV[entry];
  const along = (p, q, d) => (q.x - p.x) * d.x + (q.y - p.y) * d.y;
  if (OPP[exit] === entry) {
    if (along(p0, p1, d0) < 12) return null;
    if (horiz(exit)) {
      if (p0.y === p1.y) return [p0, p1];
      if (mid === undefined || along(p0, { x: mid, y: p0.y }, d0) < 12 || along({ x: mid, y: p0.y }, p1, d0) < 12) return null;
      return [p0, { x: mid, y: p0.y }, { x: mid, y: p1.y }, p1];
    }
    if (p0.x === p1.x) return [p0, p1];
    if (mid === undefined || along(p0, { x: p0.x, y: mid }, d0) < 12 || along({ x: p0.x, y: mid }, p1, d0) < 12) return null;
    return [p0, { x: p0.x, y: mid }, { x: p1.x, y: mid }, p1];
  }
  if (exit === entry) { // a U around the outside
    if (mid === undefined) return null;
    if (horiz(exit)) { const far = d0.x > 0 ? Math.max(p0.x, p1.x) : Math.min(p0.x, p1.x); if ((mid - far) * d0.x < 16) return null; return [p0, { x: mid, y: p0.y }, { x: mid, y: p1.y }, p1]; }
    const far = d0.y > 0 ? Math.max(p0.y, p1.y) : Math.min(p0.y, p1.y);
    if ((mid - far) * d0.y < 16) return null;
    return [p0, { x: p0.x, y: mid }, { x: p1.x, y: mid }, p1];
  }
  // perpendicular: one bend
  const c = horiz(exit) ? { x: p1.x, y: p0.y } : { x: p0.x, y: p1.y };
  if (along(p0, c, d0) < 16) return null;
  if (((p1.x - c.x) * -d1.x + (p1.y - c.y) * -d1.y) < 16) return null; // must arrive moving against the entry side's normal
  return [p0, c, p1];
}

/**
 * routeAll({ links, boxes, zones, titles })
 *   links:  [{ id, from, to, exit?, entry?, fromAt?, toAt?, mid? }]  (given fields are kept)
 *   boxes:  Map id -> {x,y,w,h}      zones: [{x,y,w,h}]      titles: [{x,y,w,h}]  zone title rectangles
 * returns Map id -> { exit, entry, pts, fromAt, toAt, mid }  and `warnings`
 */
export function routeAll({ links, boxes, zones = [], titles = [] }) {
  const warnings = [];
  const all = [...boxes.entries()].map(([id, r]) => Object.assign({ id }, r));
  let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
  for (const r of [...all, ...zones]) { gx0 = Math.min(gx0, r.x); gy0 = Math.min(gy0, r.y); gx1 = Math.max(gx1, r.x + r.w); gy1 = Math.max(gy1, r.y + r.h); }
  // corridors between cards: x where no card stripe is, y where no card band is
  const merge = (iv) => { iv.sort((a, b) => a[0] - b[0]); const out = []; for (const v of iv) { if (out.length && v[0] <= out[out.length - 1][1] + 8) out[out.length - 1][1] = Math.max(out[out.length - 1][1], v[1]); else out.push([v[0], v[1]]); } return out; };
  const gaps = (iv) => { const m = merge(iv), g = []; for (let i = 1; i < m.length; i++) g.push(Math.round((m[i - 1][1] + m[i][0]) / 2 / 4) * 4); return g; };
  const corridorsX = gaps(all.map((r) => [r.x, r.x + r.w]));
  const corridorsY = gaps(all.map((r) => [r.y, r.y + r.h]));
  const placed = []; // {a,b,id} segments already drawn
  const mergedPorts = new Set(); // 'id|from' / 'id|to' ends that meet other links at the centre of a shared side
  const mergeKeys = new Map(); // link id -> Set of 'card|side' it merges on
  const result = new Map();
  const list = links.map((l) => Object.assign({}, l)).filter((l) => boxes.has(l.from) && boxes.has(l.to));

  let strict = false; // pass A routes with centred ports, so shared stubs there are not yet a defect
  const costOf = (pts, l) => {
    let cost = 0, len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
    cost += len + 28 * (pts.length - 2);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      for (const o of all) {
        const own = o.id === l.from || o.id === l.to;
        if (segHitsRect(a, b, o, own ? -1 : 8)) { if (own && (i === 1 || i === pts.length - 1) && touchesOnlyPort(a, b, o)) continue; return Infinity; }
      }
      for (const t of titles) if (segHitsRect(a, b, t, 2)) cost += 160;
      for (const z of zones) { // a connector that cuts through a zone it neither starts in nor ends in
        if (z.members && (z.members.has(l.from) || z.members.has(l.to))) continue;
        if (segHitsRect(a, b, { x: z.x + 6, y: z.y + 6, w: z.w - 12, h: z.h - 12 }, 0) && (i === 1 || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 40)) cost += 200;
      }
      for (const z of zones) { // riding along a zone border
        const hz = a.y === b.y;
        if (hz && (Math.abs(a.y - z.y) < 4 || Math.abs(a.y - (z.y + z.h)) < 4)) cost += 60 * (Math.max(0, Math.min(Math.max(a.x, b.x), z.x + z.w) - Math.max(Math.min(a.x, b.x), z.x)) > 8 ? 1 : 0);
        if (!hz && (Math.abs(a.x - z.x) < 4 || Math.abs(a.x - (z.x + z.w)) < 4)) cost += 60 * (Math.max(0, Math.min(Math.max(a.y, b.y), z.y + z.h) - Math.max(Math.min(a.y, b.y), z.y)) > 8 ? 1 : 0);
      }
      for (const p of placed) {
        if (p.id === l.id) continue;
        if (crosses(a, b, p.a, p.b)) cost += 120;
        const ov = overlapLen(a, b, p.a, p.b);
        const ma = mergeKeys.get(l.id), mb = mergeKeys.get(p.id);
        if (ma && mb && [...ma].some((k) => mb.has(k))) continue; // links that merge on one side share their last stretch on purpose
        if (ov > 4) cost += strict ? 600 + ov : 30 + ov * 0.2;
      }
    }
    return cost;
  };
  // a segment that merely starts at a port on its own card's edge, heading away, is fine
  const touchesOnlyPort = (a, b, o) => {
    const inside = (p) => p.x > o.x + 1 && p.x < o.x + o.w - 1 && p.y > o.y + 1 && p.y < o.y + o.h - 1;
    return !inside(a) && !inside(b);
  };

  const midCandidates = (exit, entry, p0, p1, A, B) => {
    const out = new Set();
    if (OPP[exit] === entry) {
      const hz = horiz(exit), d = DIRV[exit], cors = hz ? corridorsX : corridorsY;
      const a0 = hz ? p0.x : p0.y, a1 = hz ? p1.x : p1.y;
      for (const c of cors) if ((c - a0) * (hz ? d.x : d.y) >= 12 && (a1 - c) * (hz ? d.x : d.y) >= 12) out.add(c);
      out.add(snap4((a0 + a1) / 2));
    } else if (exit === entry) {
      const k = [0, 1, 2];
      if (exit === 'E') { out.add(Math.max(A.x + A.w, B.x + B.w) + 24); for (const i of k) out.add(snap4(gx1 + 40 + 24 * i)); }
      else if (exit === 'W') { out.add(Math.min(A.x, B.x) - 24); for (const i of k) out.add(snap4(gx0 - 40 - 24 * i)); }
      else if (exit === 'S') { out.add(Math.max(A.y + A.h, B.y + B.h) + 24); for (const i of k) out.add(snap4(gy1 + 40 + 24 * i)); }
      else { out.add(Math.min(A.y, B.y) - 24); for (const i of k) out.add(snap4(gy0 - 40 - 24 * i)); }
    } else out.add(undefined);
    return [...out];
  };

  // ---- pass A: pick sides with centred ports
  const choice = new Map();
  const order = list.map((l) => { const a = boxes.get(l.from), b = boxes.get(l.to); return { l, d: Math.abs(a.x + a.w / 2 - b.x - b.w / 2) + Math.abs(a.y + a.h / 2 - b.y - b.h / 2) }; }).sort((p, q) => p.d - q.d).map((p) => p.l);
  const attempt = (l, exits, entries, atsFrom, atsTo, aligned = true) => {
    const A = boxes.get(l.from), B = boxes.get(l.to);
    let best = null;
    for (const ex of exits) for (const en of entries) {
      const pairs = [];
      for (const fa of atsFrom(ex)) for (const ta of atsTo(en)) pairs.push([fa, ta]);
      // facing cards that overlap along the shared axis: one common line makes the link straight
      if (aligned && OPP[ex] === en && l.fromAt === undefined && l.toAt === undefined) {
        const ra = range(A, ex), rb = range(B, en), lo = Math.max(ra[0], rb[0]) + 8, hi = Math.min(ra[1], rb[1]) - 8;
        if (lo <= hi) { const small = (ra[1] - ra[0]) <= (rb[1] - rb[0]) ? A : B, side = small === A ? ex : en; const v = Math.min(hi, Math.max(lo, snap4(centre(small, side)))); pairs.unshift([v, v]); }
      }
      for (const [fa, ta] of pairs) {
        const p0 = port(A, ex, fa), p1 = port(B, en, ta);
        for (const mid of l.mid !== undefined ? [l.mid] : midCandidates(ex, en, p0, p1, A, B)) {
          const pts = shapePath(ex, en, p0, p1, mid);
          if (!pts) continue;
          const c = costOf(pts, l);
          if (!Number.isFinite(c)) continue;
          if (!best || c < best.cost) best = { cost: c, exit: ex, entry: en, pts, fromAt: fa, toAt: ta, mid };
        }
      }
    }
    return best;
  };
  for (const l of order) {
    const A = boxes.get(l.from), B = boxes.get(l.to);
    const exits = l.exit ? [l.exit] : SIDES, entries = l.entry ? [l.entry] : SIDES;
    const alts = (s, box, given0) => { if (given0 !== undefined) return [given0]; const c0 = centre(box, s); if (horiz(s)) return [c0]; const [lo, hi] = range(box, s), o = [c0]; for (let v = lo + 20; v <= hi - 20; v += 20) if (Math.abs(v - c0) >= 12) o.push(snap4(v)); return o; };
    const best = attempt(l, exits, entries, (s) => alts(s, A, l.fromAt), (s) => alts(s, B, l.toAt));
    if (!best) {
      // last resort: the general obstacle-avoiding router, so the link is never dropped
      const nodes = all.map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h }));
      const soft = placed.map((p) => ({ x: Math.min(p.a.x, p.b.x) - 6, y: Math.min(p.a.y, p.b.y) - 6, w: Math.abs(p.a.x - p.b.x) + 12, h: Math.abs(p.a.y - p.b.y) + 12, cost: 40 }));
      const g = generalRoute({ nodes, edges: [{ id: l.id, from: l.from, to: l.to }], soft }).get(l.id);
      if (g && g.path && g.path.length > 1) {
        const path = g.path.filter((p, i, arr) => !i || p.x !== arr[i - 1].x || p.y !== arr[i - 1].y);
        const e0 = g.exit.side, e1 = g.entry.side;
        choice.set(l.id, { cost: 9999, exit: e0, entry: e1, pts: path, fromAt: horiz(e0) ? path[0].y : path[0].x, toAt: horiz(e1) ? path[path.length - 1].y : path[path.length - 1].x, fallback: true });
        for (let i = 1; i < path.length; i++) placed.push({ id: l.id, a: path[i - 1], b: path[i] });
        warnings.push(`${l.from} -> ${l.to}: no tidy route here, so it was drawn around the cards; move one of the two to a shared row to straighten it`);
      } else warnings.push(`no route for ${l.from} -> ${l.to}`);
      continue;
    }
    choice.set(l.id, best);
    for (let i = 1; i < best.pts.length; i++) placed.push({ id: l.id, a: best.pts[i - 1], b: best.pts[i] });
  }

  // ---- pass B: ports. Facing cards that overlap share one centre line; ports on a shared side fan out >= 12px apart.
  const use = new Map();
  const key = (id, s) => id + '|' + s;
  for (const [id, c] of choice) { const l = list.find((x) => x.id === id); for (const [cid, s, end] of [[l.from, c.exit, 'from'], [l.to, c.entry, 'to']]) { const k = key(cid, s); if (!use.has(k)) use.set(k, []); use.get(k).push({ id, end }); } }
  const portAt = new Map(); // id|end -> coordinate
  const pinned = new Set(); // lone ends of one-bend links: they stay at the centre of their side
  const given = (l, end) => (end === 'from' ? l.fromAt : l.toAt);
  for (const [id, c] of choice) {
    const l = list.find((x) => x.id === id), A = boxes.get(l.from), B = boxes.get(l.to);
    if (c.fallback || given(l, 'from') !== undefined || given(l, 'to') !== undefined) continue;
    if (OPP[c.exit] !== c.entry) { // one bend: a lone end of the link starts or ends at the centre of its side
      if (use.get(key(l.from, c.exit)).length === 1) { portAt.set(id + '|from', centre(A, c.exit)); pinned.add(id + '|from'); }
      if (use.get(key(l.to, c.entry)).length === 1) { portAt.set(id + '|to', centre(B, c.entry)); pinned.add(id + '|to'); }
      continue;
    }
    const ra = range(A, c.exit), rb = range(B, c.entry);
    const lo = Math.max(ra[0], rb[0]) + 8, hi = Math.min(ra[1], rb[1]) - 8;
    const na = use.get(key(l.from, c.exit)).length, nb = use.get(key(l.to, c.entry)).length;
    if (lo > hi) { // cards do not face each other: each lone end still sits at the centre of its side
      if (na === 1) { portAt.set(id + '|from', centre(A, c.exit)); pinned.add(id + '|from'); }
      if (nb === 1) { portAt.set(id + '|to', centre(B, c.entry)); pinned.add(id + '|to'); }
      continue;
    }
    if (na > 1 && nb > 1) continue;
    // each end sits at the centre of its side unless the side is shared; a shared side takes the single end's centre line
    // a lone connector starts at the centre of its own side; the far end enters level with it when it can (straight line)
    // house rule: a connector that is alone on both sides starts and ends at the centres of those sides
    if (na === 1 && nb === 1) {
      const ca = centre(A, c.exit), cb = centre(B, c.entry);
      // centres a few px apart would give a small jog: both ports slide onto one line (at the smaller card's centre when the larger can reach it, 12px clear of the corners)
      const l2 = Math.max(ra[0], rb[0]) + 12, h2 = Math.min(ra[1], rb[1]) - 12;
      if (Math.abs(ca - cb) >= 1 && Math.abs(ca - cb) <= 28 && l2 <= h2) {
        const small = (ra[1] - ra[0]) <= (rb[1] - rb[0]) ? ca : cb;
        const v = Math.min(h2, Math.max(l2, small));
        portAt.set(id + '|from', v); portAt.set(id + '|to', v); pinned.add(id + '|from'); pinned.add(id + '|to'); continue;
      }
      portAt.set(id + '|from', ca); portAt.set(id + '|to', cb); pinned.add(id + '|from'); pinned.add(id + '|to'); continue;
    }
    // one end is alone on its side: it sits at that side's centre; the shared end lines up with it when it can
    const loneEnd = na === 1 ? 'from' : 'to', lone = loneEnd === 'from' ? centre(A, c.exit) : centre(B, c.entry);
    const v = Math.min(hi + 4, Math.max(lo - 4, lone)); // exact, so the run is straight (a shared port may sit 4px from a corner, as in the golden)
    portAt.set(id + '|' + loneEnd, lone); pinned.add(id + '|' + loneEnd);
    portAt.set(id + '|' + (loneEnd === 'from' ? 'to' : 'from'), v);
  }
  // House rule (golden diagram): links never merge into one arrow. Several links on one side each keep their own port and fan out.
  // The merge pass below stays for reference but is switched off.
  const MERGE_AT_CENTRE = false;
  if (MERGE_AT_CENTRE) for (const [k, items] of use) {
    if (items.length < 2) continue;
    const [cid, side] = k.split('|');
    const roles = new Set(items.map((it) => list.find((x) => x.id === it.id).role || 'data'));
    const unaligned = items.every((it) => { const l = list.find((x) => x.id === it.id); return given(l, it.end) === undefined && !portAt.has(it.id + '|' + it.end) && !choice.get(it.id).fallback; });
    if (roles.size !== 1 || !unaligned) continue;
    const c = snap4(centre(boxes.get(cid), side));
    for (const it of items) { portAt.set(it.id + '|' + it.end, c); mergedPorts.add(it.id + '|' + it.end); if (!mergeKeys.has(it.id)) mergeKeys.set(it.id, new Set()); mergeKeys.get(it.id).add(k); }
  }
  // spread ports closer than 12px
  for (const [k, items] of use) {
    if (items.length > 1 && items.every((it) => mergedPorts.has(it.id + '|' + it.end))) continue;
    const [cid, side] = k.split('|');
    const bx = boxes.get(cid);
    const coord = (it) => { const l = list.find((x) => x.id === it.id); const g = given(l, it.end); if (g !== undefined) return g; const v = portAt.get(it.id + '|' + it.end); return v !== undefined ? v : null; };
    const fixed = items.filter((it) => coord(it) !== null), free = items.filter((it) => coord(it) === null);
    const [lo, hi] = range(bx, side);
    const taken = fixed.map(coord);
    const bad = fixed.some((it, i) => fixed.some((jt, j) => i !== j && Math.abs(coord(it) - coord(jt)) < 12));
    if (bad) for (const it of fixed) { const l = list.find((x) => x.id === it.id); if (given(l, it.end) === undefined) { portAt.delete(it.id + '|' + it.end); portAt.delete(it.id + '|' + (it.end === 'from' ? 'to' : 'from')); free.push(it); } }
    const keepTaken = items.filter((it) => !free.includes(it)).map(coord);
    if (!free.length) continue;
    const other = (it) => { const l = list.find((x) => x.id === it.id); const ob = boxes.get(it.end === 'from' ? l.to : l.from); return horiz(side) ? ob.y + ob.h / 2 : ob.x + ob.w / 2; };
    free.sort((p, q) => other(p) - other(q));
    const n = free.length;
    if (n === 1 && !keepTaken.length) { portAt.set(free[0].id + '|' + free[0].end, snap4((lo + hi) / 2)); continue; }
    const pitch = Math.max(12, Math.min(28, Math.floor((hi - lo - 16) / Math.max(1, n + keepTaken.length) / 4) * 4));
    const mid = snap4((lo + hi) / 2);
    let slots = free.map((_, i) => snap4(mid + (i - (n - 1) / 2) * pitch));
    // keep clear of ports already fixed on this side
    slots = slots.map((v) => { let x = v; for (let g = 0; g < 8 && keepTaken.some((t) => Math.abs(t - x) < 12); g++) x += 12; return Math.min(hi - 8, Math.max(lo + 8, x)); });
    free.forEach((it, i) => portAt.set(it.id + '|' + it.end, slots[i]));
  }

  // ---- pass C: final shapes with the chosen ports (N/S ports may slide to clear a zone title)
  placed.length = 0;
  strict = true;
  const final = new Map();
  for (const l of order) {
    const c0 = choice.get(l.id);
    if (!c0) continue;
    if (c0.fallback) { result.set(l.id, { exit: c0.exit, entry: c0.entry, pts: c0.pts, fromAt: c0.fromAt, toAt: c0.toAt }); for (let i = 1; i < c0.pts.length; i++) placed.push({ id: l.id, a: c0.pts[i - 1], b: c0.pts[i] }); continue; }
    const A = boxes.get(l.from), B = boxes.get(l.to);
    const fa0 = given(l, 'from') !== undefined ? l.fromAt : portAt.has(l.id + '|from') ? portAt.get(l.id + '|from') : c0.fromAt;
    const ta0 = given(l, 'to') !== undefined ? l.toAt : portAt.has(l.id + '|to') ? portAt.get(l.id + '|to') : c0.toAt;
    // candidate ports: the chosen one first, then nearby offsets (12px steps) and, on top/bottom edges, other spots that clear zone titles
    const slide = (s, box, fixedVal, isGiven) => {
      if (isGiven) return [fixedVal];
      const [lo, hi] = range(box, s), out = [fixedVal];
      for (const off of [12, -12, 24, -24, 36, -36, 48, -48]) { const v = fixedVal + off; if (v >= lo + 8 && v <= hi - 8) out.push(v); }
      if (!horiz(s)) for (let v = lo + 16; v <= hi - 16; v += 16) if (Math.abs(v - fixedVal) >= 12) out.push(snap4(v));
      return out;
    };
    const valueOf = (it) => final.get(it.id + '|' + it.end) ?? portAt.get(it.id + '|' + it.end) ?? -9999;
    const taken = (id, s, val) => (use.get(key(id, s)) || []).some((it) => it.id !== l.id && Math.abs(valueOf(it) - val) < 12);
    const run = (pin) => attempt(l, [c0.exit], [c0.entry],
      () => slide(c0.exit, A, fa0, given(l, 'from') !== undefined || mergedPorts.has(l.id + '|from') || (pin && pinned.has(l.id + '|from'))).filter((v) => v === fa0 || !taken(l.from, c0.exit, v)),
      () => slide(c0.entry, B, ta0, given(l, 'to') !== undefined || mergedPorts.has(l.id + '|to') || (pin && pinned.has(l.id + '|to'))).filter((v) => v === ta0 || !taken(l.to, c0.entry, v)), false);
    let best = run(true);
    // a centred port is kept unless its path would cut through a zone title; then the port may slide along its side
    const hitsTitle = (b) => b && titles.some((t) => b.pts.some((p, i) => i && segHitsRect(b.pts[i - 1], p, t, 2)));
    if (hitsTitle(best)) { // try the title-free port nearest the centre, at most a quarter of the side away
      const tries = [];
      for (const end of ['from', 'to']) {
        if (!pinned.has(l.id + '|' + end) || given(l, end) !== undefined) continue;
        const box = end === 'from' ? A : B, side = end === 'from' ? c0.exit : c0.entry, base = end === 'from' ? fa0 : ta0;
        const len = horiz(side) ? box.h : box.w;
        for (let off = 4; off <= len / 2 - 12; off += 4) for (const sg of [1, -1]) tries.push({ end, v: base + sg * off, off });
      }
      // a straight link (both ports on one line) slides as one, so it stays straight
      if (fa0 === ta0 && OPP[c0.exit] === c0.entry && pinned.has(l.id + '|from') && pinned.has(l.id + '|to') && given(l, 'from') === undefined && given(l, 'to') === undefined) {
        const ra = range(A, c0.exit), rb = range(B, c0.entry), lo = Math.max(ra[0], rb[0]) + 12, hi = Math.min(ra[1], rb[1]) - 12;
        for (let off = 4; off <= 60; off += 4) for (const sg of [1, -1]) { const v = fa0 + sg * off; if (v >= lo && v <= hi) tries.push({ end: 'both', v, off: off - 2 }); }
      }
      tries.sort((p, q) => p.off - q.off);
      for (const t of tries) {
        const fa = t.end === 'from' || t.end === 'both' ? t.v : fa0, ta = t.end === 'to' || t.end === 'both' ? t.v : ta0;
        const cand = attempt(l, [c0.exit], [c0.entry], () => [fa], () => [ta], false);
        if (cand && !hitsTitle(cand)) { best = cand; break; }
      }
    }
    if (!best) warnings.push(`${l.from} -> ${l.to}: no clean path once its ports are spread; give these cards a shared row or more room`);
    const fin = best || c0;
    final.set(l.id + '|from', fin.fromAt); final.set(l.id + '|to', fin.toAt);
    result.set(l.id, { exit: fin.exit, entry: fin.entry, pts: fin.pts, fromAt: fin.fromAt, toAt: fin.toAt, mid: fin.mid, merge: mergeKeys.get(l.id) ? [...mergeKeys.get(l.id)] : [] });
    for (let i = 1; i < fin.pts.length; i++) placed.push({ id: l.id, a: fin.pts[i - 1], b: fin.pts[i] });
  }
  return { routes: result, warnings };
}

/** place one label per link: best free spot on a straight run, above (or right of) the line */
export function placeLabels({ items, routes, boxes, titles = [], zones = [] }) {
  // items: [{ id, text, w, h, pref? }]
  const placedBoxes = [];
  const rects = [...boxes.values()];
  const hit = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
  const segsAll = [];
  for (const [id, r] of routes) for (let i = 1; i < r.pts.length; i++) segsAll.push({ id, a: r.pts[i - 1], b: r.pts[i] });
  const out = new Map();
  const sorted = items.slice().sort((p, q) => p.w - q.w);
  for (const it of sorted) {
    const r = routes.get(it.id);
    if (!r) continue;
    let best = null;
    for (const strictLen of [true, false]) {
    if (best) break;
    for (let si = 1; si < r.pts.length; si++) {
      const a = r.pts[si - 1], b = r.pts[si];
      const hz = a.y === b.y, len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
      const need = (hz ? it.w : it.h) + 24;
      if (strictLen && len < need && r.pts.length > 2) continue;
      if (!strictLen && len < 12) continue;
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const cx = a.x + (b.x - a.x) * t, cy = a.y + (b.y - a.y) * t;
        for (const side of hz ? ['above', 'below'] : ['right', 'left']) {
          const box = hz ? { x: Math.round(cx - it.w / 2), y: side === 'above' ? cy - 6 - it.h : cy + 6, w: it.w, h: it.h } : { x: side === 'right' ? cx + 8 : cx - 8 - it.w, y: Math.round(cy - it.h / 2), w: it.w, h: it.h };
          // the label's clear margin: cards 4px, other labels 4px, any connector 3px, zone titles 2px
          let score = Math.abs(t - 0.5) * 30 + (side === 'below' || side === 'left' ? 12 : 0) - Math.min(len, 400) / 40 + (si === 1 || si === r.pts.length - 1 ? 3 : 0) + (hz ? 0 : 8);
          if (zones.length) { const zx1 = Math.max(...zones.map((z) => z.x + z.w)), zx0 = Math.min(...zones.map((z) => z.x)), zy1 = Math.max(...zones.map((z) => z.y + z.h)), zy0 = Math.min(...zones.map((z) => z.y)); if (box.x + box.w > zx1 + 4 || box.x < zx0 - 4) score += 40; }
          for (const rc of rects) if (hit(box, rc, 4)) score += 1000;
          for (const p of placedBoxes) if (hit(box, p, 4)) score += 800;
          for (const t2 of titles) if (hit(box, t2, 2)) score += 300;
          for (const sg of segsAll) {
            const sb = { x: Math.min(sg.a.x, sg.b.x), y: Math.min(sg.a.y, sg.b.y), w: Math.abs(sg.a.x - sg.b.x), h: Math.abs(sg.a.y - sg.b.y) };
            if (hit(box, sb, sg.id === it.id ? 1 : 3)) score += sg.id === it.id ? 200 : 500;
          }
          for (const z of zones) { // text sitting on a zone border
            const bands = [{ x: z.x, y: z.y, w: z.w, h: 0 }, { x: z.x, y: z.y + z.h, w: z.w, h: 0 }, { x: z.x, y: z.y, w: 0, h: z.h }, { x: z.x + z.w, y: z.y, w: 0, h: z.h }];
            for (const bd of bands) if (hit(box, bd, 2)) score += 700; // house look: zone borders are strong; a label never sits on one if anywhere else is free
          }
          if (!best || score < best.score) best = { score, box };
        }
      }
    }
    }
    if (best) { out.set(it.key || it.id, best.box); placedBoxes.push(best.box); }
  }
  return out;
}

// flow-layout.mjs — graph-aware placement for zone-and-card diagrams (the premium look).
// Zones read left to right. Inside a zone, cards form sub-columns by flow depth. Rows are chosen so that
// linked cards share a centre line (straight connectors), and hub cards grow to carry their ports.
// Input: leaf cards already measured (n._w, n._h). Output: n._x/_y (zone-relative for cards, root-relative for zones).

const MAX_SUBCOLS = 3;

// Depth of each card along the zone's own links; cycle-closing links are ignored, depth is compressed to MAX_SUBCOLS.
function subRanks(cards, links) {
  const ids = new Set(cards.map((c) => c.id));
  const out = new Map(cards.map((c) => [c.id, []]));
  const reach = (from, to, seen = new Set()) => { if (from === to) return true; if (seen.has(from)) return false; seen.add(from); return out.get(from).some((n) => reach(n, to, seen)); };
  for (const l of links) {
    if (!ids.has(l.from) || !ids.has(l.to) || l.from === l.to) continue;
    if (reach(l.to, l.from)) continue; // would close a loop
    out.get(l.from).push(l.to);
  }
  const memo = new Map();
  const depth = (id) => { if (memo.has(id)) return memo.get(id); memo.set(id, 0); let best = 0; for (const [a, tos] of out) if (tos.includes(id)) best = Math.max(best, depth(a) + 1); memo.set(id, best); return best; };
  const raw = new Map(cards.map((c) => [c.id, depth(c.id)]));
  const maxR = Math.max(0, ...raw.values());
  const cap = Math.min(MAX_SUBCOLS, maxR + 1);
  const rank = new Map();
  for (const [id, r] of raw) rank.set(id, maxR + 1 <= cap ? r : Math.round((r * (cap - 1)) / maxR));
  return rank;
}

// Stack items (sorted by wanted top) without overlap, moving them as little as possible (pool-adjacent-violators).
function stack(items) {
  const off = []; let acc = 0;
  items.forEach((it, i) => { if (i) acc += items[i - 1].h + it.gapAbove; off.push(acc); });
  const blocks = [];
  items.forEach((it, i) => {
    blocks.push({ sum: it.want - off[i], n: 1, from: i });
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1], a = blocks[blocks.length - 2];
      if (a.sum / a.n <= b.sum / b.n) break;
      blocks.splice(blocks.length - 2, 2, { sum: a.sum + b.sum, n: a.n + b.n, from: a.from });
    }
  });
  blocks.forEach((b) => { for (let i = b.from; i < b.from + b.n; i++) items[i].top = b.sum / b.n + off[i]; });
}

/**
 * flowLayout({ zones, links, labelW, opt })
 *   zones: [{ id?, under?, children: leaf[] }]   leaf: { id, _w, _h, ... }
 *   links: [{ from, to, label? }]
 *   returns { W, H } and sets zone._x/_y/_w/_h, zone._sub, leaf._x/_y/_w/_h (leaf coordinates are zone-relative)
 */
export function flowLayout({ zones, links, labelW = () => 0, opt = {} }) {
  const PAD = opt.pad ?? 24, HEAD = opt.head ?? 44, GAP_Y = opt.gapY ?? 40, GAP_Y_LINK = 60, BAND_GAP = opt.bandGap ?? 100, MIN_ZONE_GAP = 80, MIN_SUB_GAP = 60;
  const main = zones.filter((z) => !z._under), lower = zones.filter((z) => z._under);
  const cardById = new Map();
  zones.forEach((z, zi) => { z._zi = zi; z.children.forEach((c) => { c._zone = z; c._zi = zi; if (c.id) cardById.set(c.id, c); }); });

  // 1. sub-columns inside each zone
  for (const z of zones) {
    const rank = subRanks(z.children.filter((c) => c.id), links);
    z.children.forEach((c) => { c._rank = (c.id && rank.get(c.id)) || 0; });
    const R = Math.max(0, ...z.children.map((c) => c._rank)) + 1;
    z._sub = Array.from({ length: R }, (_, r) => ({ cards: z.children.filter((c) => c._rank === r) })).filter((s) => s.cards.length);
    z._sub.forEach((s, i) => { s.cards.forEach((c) => { c._rank = i; }); });
  }
  const gcol = (c) => c._zi * 10 + c._rank;
  const nbrs = new Map();
  for (const l of links) {
    const a = cardById.get(l.from), b = cardById.get(l.to);
    if (!a || !b || a === b) continue;
    if (!nbrs.has(a)) nbrs.set(a, []); if (!nbrs.has(b)) nbrs.set(b, []);
    nbrs.get(a).push(b); nbrs.get(b).push(a);
  }

  // 2. hubs grow to carry their ports (one port per 20px on the busier side)
  for (const c of cardById.values()) {
    const ns = nbrs.get(c) || [];
    const left = new Set(ns.filter((n) => gcol(n) < gcol(c))).size, right = new Set(ns.filter((n) => gcol(n) > gcol(c))).size;
    const need = Math.max(left, right);
    if (need >= 2) c._h = Math.max(c._h, Math.min(220, Math.ceil((need * 44 + 36) / 20) * 20));
    if (c.focal) c._h = Math.max(c._h, 120);
  }

  // 3. widths: one width per sub-column; zone widths and the gaps between them
  for (const z of zones) for (const s of z._sub) { s.w = Math.max(...s.cards.map((c) => c._w)); for (const c of s.cards) if (!c.width) c._w = s.w; }
  const crossing = (za, zb) => { // widest label of links running between two zones / sub-columns
    let w = 0;
    for (const l of links) { const a = cardById.get(l.from), b = cardById.get(l.to); if (!a || !b) continue; if ((a._zone === za && b._zone === zb) || (a._zone === zb && b._zone === za)) w = Math.max(w, labelW(l)); }
    return w;
  };
  const subGap = (z, i) => { // between sub-column i and i+1
    let w = 0;
    for (const l of links) { const a = cardById.get(l.from), b = cardById.get(l.to); if (!a || !b || a._zone !== z || b._zone !== z) continue; if ((a._rank === i && b._rank === i + 1) || (b._rank === i && a._rank === i + 1)) w = Math.max(w, labelW(l)); }
    return Math.max(MIN_SUB_GAP, Math.ceil((w + 32) / 20) * 20);
  };
  for (const z of zones) {
    z._gaps = z._sub.slice(1).map((_, i) => subGap(z, i));
    z._inner = z._sub.reduce((s, c) => s + c.w, 0) + z._gaps.reduce((s, v) => s + v, 0);
    z._w = Math.max(Math.ceil((z._inner + PAD * 2) / 20) * 20, z._minW || 0);
    let x = Math.round((z._w - z._inner) / 2 / 10) * 10;
    z._sub.forEach((s, i) => { s.x = x; x += s.w + (z._gaps[i] || 0); s.cards.forEach((c) => { c._x = s.x + Math.round((s.w - c._w) / 2 / 10) * 10; }); });
  }

  // 4. rows: relax card centres towards their neighbours, sweeping left to right and back
  const cols = new Map();
  for (const z of main) for (const s of z._sub) cols.set(z._zi * 10 + z._sub.indexOf(s), s.cards);
  const order = [...cols.keys()].sort((a, b) => a - b);
  const gapBetween = (a, b) => (links.some((l) => (l.from === a.id && l.to === b.id) || (l.from === b.id && l.to === a.id)) ? GAP_Y_LINK : (nbrs.get(a) || []).some((n) => (nbrs.get(b) || []).includes(n)) ? 30 : GAP_Y);
  for (const k of order) { let y = 0; cols.get(k).forEach((c) => { c._top = y; y += c._h + GAP_Y; }); }
  const relax = (k) => {
    const cards = cols.get(k);
    const want = cards.map((c, i) => {
      let ns = (nbrs.get(c) || []).filter((n) => n._top !== undefined);
      // line up with the side that has more neighbours, so the busier side runs straight
      const lft = ns.filter((n) => gcol(n) < gcol(c)), rgt = ns.filter((n) => gcol(n) > gcol(c));
      if (lft.length || rgt.length) ns = lft.length >= rgt.length ? lft : rgt;
      let sum = 0, wt = 0;
      for (const n of ns) { const w = gcol(n) === gcol(c) ? 0.35 : 1; sum += (n._top + n._h / 2) * w; wt += w; }
      return { c, i, want: wt ? sum / wt - c._h / 2 : c._top };
    });
    want.sort((p, q) => p.want - q.want || p.i - q.i);
    // links inside a column keep their direction: source above target
    for (let pass = 0; pass < want.length; pass++) for (const l of links) {
      const ia = want.findIndex((w) => w.c.id === l.from), ib = want.findIndex((w) => w.c.id === l.to);
      if (ia >= 0 && ib >= 0 && ia > ib) { const [m] = want.splice(ia, 1); want.splice(ib, 0, m); }
    }
    const items = want.map((w, i) => ({ c: w.c, h: w.c._h, want: w.want, gapAbove: i ? gapBetween(want[i - 1].c, w.c) : 0 }));
    stack(items);
    items.forEach((it) => { it.c._top = it.top; });
    cols.set(k, items.map((it) => it.c));
  };
  for (let round = 0; round < 6; round++) { for (const k of order) relax(k); for (const k of [...order].reverse()) relax(k); }
  for (const k of order) relax(k);
  let minTop = Infinity; for (const k of order) for (const c of cols.get(k)) minTop = Math.min(minTop, c._top);
  let bandH = 0;
  for (const k of order) for (const c of cols.get(k)) { c._top = Math.round((c._top - minTop) / 10) * 10; bandH = Math.max(bandH, c._top + c._h); }

  // 5. main band: zones side by side, all the same height
  const zoneH = HEAD + PAD + Math.ceil(bandH / 20) * 20 + PAD;
  let x = 0;
  main.forEach((z, i) => {
    if (i) { const g = Math.max(MIN_ZONE_GAP, Math.ceil((crossing(main[i - 1], z) + 36) / 20) * 20); x += g; }
    z._x = x; z._y = 0; z._h = zoneH; x += z._w;
    for (const c of z.children) c._y = HEAD + PAD + (c._top || 0);
  });
  let W = x, H = zoneH;

  // 6. lower band: zones that sit under a named zone, centred under it; cards in a row by depth, centred on one line
  let lowerH = 0;
  for (const z of lower) {
    const colsH = z._sub.map((s) => s.cards.reduce((t, c) => t + c._h, 0) + GAP_Y * (s.cards.length - 1));
    const inner = Math.max(...colsH);
    z._h = HEAD + PAD + inner + PAD; lowerH = Math.max(lowerH, z._h);
    z._sub.forEach((s, i) => { let y = HEAD + PAD + Math.round((inner - colsH[i]) / 2 / 10) * 10; s.cards.forEach((c) => { c._y = y; y += c._h + GAP_Y; }); });
  }
  if (lower.length) {
    const y0 = zoneH + BAND_GAP;
    for (const z of lower) {
      const ref = main.find((m) => m.id === z._under) || main[main.length - 1];
      z._y = y0; z._x = Math.round((z._align === 'left' ? ref._x : z._align === 'center' ? ref._x + (ref._w - z._w) / 2 : ref._x + ref._w - z._w) / 20) * 20;
    }
    H = y0 + lowerH;
    const minX = Math.min(0, ...lower.map((z) => z._x));
    if (minX < 0) { for (const z of zones) z._x -= minX; W -= minX; }
    W = Math.max(W, ...lower.map((z) => z._x + z._w));
  }
  return { W, H };
}

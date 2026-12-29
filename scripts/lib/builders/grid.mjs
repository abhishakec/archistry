// grid.mjs — turns a coarse grid spec into coordinates for the canvas builder.
// The author says which zone a card belongs to, which column it sits in, which row it starts on and how many rows it spans.
// This module sizes the columns from the card text, opens the gaps the connector labels and zone borders need, spaces the
// rows, centres each card in its row slot and fits each zone around its cards.
//   cards: [{ id, zone, col, row, rows?, label, icon?, lines? }]   zones: [{ id, label, kind? }]
// Rows may be halves (row: 1.5) to sit a card between two rows. Cards that share a row share a centre line, so the
// connectors between them run straight.
import { textWidth } from '../mx.mjs';

// Calibrated to the approved Service Cloud reference: 80px row pitch, 160-200px cards, ~96px column gaps, 36px zone titles.
export const GRID = { slot: 64, rowGap: 16, minColGap: 96, zonePad: 16, zoneBottom: 24, zoneTop: 36, zoneGap: 48, minCardW: 160, maxCardW: 220, cardPadX: 14 };

const snap4 = (v) => Math.round(v / 4) * 4;
const up4 = (v) => Math.ceil(v / 4 - 1e-9) * 4;

/** natural card width from its title row (icon + title) and detail lines */
export function naturalWidth(c, T) {
  const title = String(c.label || c.id || '');
  const badgeText = c.badge || c.status || ''; const badgeW = badgeText ? Math.ceil(textWidth(String(badgeText).toUpperCase(), 9, true, T.sans) + 14) + 6 : 0; // the corner chip must not touch the title
  const titleW = textWidth(title, 12, true, T.sans) * 1.04 + (c.icon ? 30 : 0) + 2 * (badgeW + 8);
  const lineW = Math.max(0, ...(Array.isArray(c.lines) ? c.lines : c.sub ? String(c.sub).split('\n') : []).map((l) => String(l).length * 5.5));
  return Math.min(GRID.maxCardW, Math.max(GRID.minCardW, up4(Math.max(titleW, lineW) + GRID.cardPadX * 2)));
}
export function naturalHeight(c) {
  const lines = Array.isArray(c.lines) ? c.lines.length : c.sub ? String(c.sub).split('\n').length : 0;
  return lines === 0 ? 48 : lines <= 2 ? 64 : 80;
}

/**
 * layoutGrid({ zones, cards, links, T })  ->  { cards, zones, warnings }
 * Returns cards with x,y,w,h and zones with x,y,w,h (same objects, mutated copies).
 */
export function layoutGrid({ zones = [], cards = [], links = [], T, columnGaps = {}, fitSpans = false, rowGap = GRID.rowGap }) {
  const warnings = [];
  const cs = cards.map((c) => Object.assign({}, c));
  const zs = zones.map((z) => Object.assign({}, z));
  const byId = new Map(cs.map((c) => [c.id, c]));
  const zoneOf = new Map(zs.map((z) => [z.id, z]));
  for (const c of cs) {
    if (typeof c.col !== 'number' || typeof c.row !== 'number') { warnings.push(`card "${c.id}" needs "col" and "row" (grid position)`); c.col = c.col || 0; c.row = c.row || 0; }
    c.rows = c.rows || 1;
    if (c.zone && !zoneOf.has(c.zone)) warnings.push(`card "${c.id}" is in unknown zone "${c.zone}"`);
    c._nw = c.w ? (c.badge || c.status ? Math.max(c.w, naturalWidth(Object.assign({}, c, { w: undefined }), T)) : c.w) : naturalWidth(c, T); // a pinned width still leaves room for the badge chip
    c._nh = c.h || naturalHeight(c);
  }
  // ---- columns
  const colIds = [...new Set(cs.map((c) => c.col))].sort((a, b) => a - b);
  const colW = new Map(colIds.map((k) => [k, Math.max(...cs.filter((c) => c.col === k).map((c) => c._nw))]));
  const zonesInCol = (k) => new Set(cs.filter((c) => c.col === k && c.zone).map((c) => c.zone));
  const labelW = (l) => (l.label ? textWidth(String(l.label), 9, false, T.sans) * 1.04 + 8 : 0);
  // a zone must be wide enough for its title
  for (const z of zs) {
    const members = cs.filter((c) => c.zone === z.id);
    if (!members.length || !z.label) continue;
    const ks = [...new Set(members.map((c) => c.col))].sort((a, b) => a - b);
    const need = textWidth(String(z.label), 13, true, T.sans) + 44;
    const span = ks.reduce((s, k) => s + colW.get(k), 0) + 2 * GRID.zonePad;
    if (span < need) colW.set(ks[0], colW.get(ks[0]) + up4(need - span));
  }
  // gap after each column: room for the label of any link running between the two columns, and for zone borders
  const gapAfter = new Map();
  colIds.forEach((k, i) => {
    const next = colIds[i + 1];
    if (next === undefined) return;
    let need = 0;
    for (const l of links) {
      const a = byId.get(l.from), b = byId.get(l.to);
      if (!a || !b) continue;
      const lo = Math.min(a.col, b.col), hi = Math.max(a.col, b.col);
      if (lo === k && hi === next) need = Math.max(need, labelW(l));
    }
    const here = zonesInCol(k), there = zonesInCol(next);
    const ends = [...here].some((z) => !there.has(z)), starts = [...there].some((z) => !here.has(z));
    gapAfter.set(k, columnGaps[k] !== undefined ? columnGaps[k] : up4(Math.max(GRID.minColGap, need + (ends || starts ? 48 : 24))));
  });
  const colX = new Map();
  let x = 0;
  colIds.forEach((k) => { colX.set(k, x); x += colW.get(k) + (gapAfter.get(k) || 0); });

  // ---- rows: slot pitch, with extra space where one zone sits above another
  const slot = GRID.slot, rg = rowGap, pitch = slot + rg;
  const rowSet = new Set();
  for (const c of cs) { rowSet.add(Math.floor(c.row)); rowSet.add(Math.floor(c.row + c.rows - 1e-6)); }
  const maxRow = Math.max(0, ...rowSet);
  const extra = new Array(maxRow + 2).fill(0); // extra[k]: added before integer row k
  const yOf = (r) => { const k = Math.floor(r); let y = 0; for (let i = 1; i <= k; i++) y += pitch + extra[i]; return y + (r - k) * pitch; };
  const endOf = (r) => { const k = Math.floor(r + 1e-6); return k >= 1 && r - k < 1e-6 ? yOf(k - 1) + pitch : yOf(r); }; // where a span ends: the extra room before the next row is not part of it
  const zoneExtent = (z) => {
    const m = cs.filter((c) => c.zone === z.id);
    if (!m.length) return null;
    return { r0: Math.min(...m.map((c) => c.row)), r1: Math.max(...m.map((c) => c.row + c.rows)), c0: Math.min(...m.map((c) => c.col)), c1: Math.max(...m.map((c) => c.col)) };
  };
  const ext = new Map(zs.map((z) => [z.id, zoneExtent(z)]));
  const NEED = GRID.zonePad + GRID.zoneGap + GRID.zoneTop; // card bottom of the upper zone to card top of the lower one
  // cards linked one above the other need room for a connector (and its arrowhead) between them
  const cardsById = new Map(cs.map((c) => [c.id, c]));
  for (let it = 0; it < 6; it++) {
    let changed = false;
    for (const l of links) {
      const a = cardsById.get(l.from), b = cardsById.get(l.to);
      if (!a || !b || a.col !== b.col) continue;
      const [up, dn] = a.row <= b.row ? [a, b] : [b, a];
      if (dn.row < up.row + up.rows - 1e-6) continue;
      const gapY = yOf(dn.row) - (yOf(up.row) + up.rows * slot + (up.rows - 1) * rg);
      if (gapY < 44 - 0.5) { extra[Math.max(1, Math.floor(dn.row + 1e-6))] += 44 - gapY; changed = true; }
    }
    if (!changed) break;
  }
  for (let it = 0; it < 12; it++) {
    let changed = false;
    for (const a of zs) for (const b of zs) {
      if (a === b) continue;
      const ea = ext.get(a.id), eb = ext.get(b.id);
      if (!ea || !eb || ea.r1 > eb.r0 + 1e-6 || ea.c1 < eb.c0 || eb.c1 < ea.c0) continue; // not stacked in overlapping columns
      const bottomA = endOf(ea.r1) - rg, topB = yOf(eb.r0);
      const dist = topB - bottomA;
      if (dist < NEED - 0.5) { extra[Math.max(1, Math.floor(eb.r0 + 1e-6))] += NEED - dist; changed = true; }
    }
    if (!changed) break;
  }
  const slotTop = (c) => yOf(c.row);
  const slotH = (c) => (fitSpans ? endOf(c.row + c.rows) - yOf(c.row) - rg : c.rows * slot + (c.rows - 1) * rg); // fitSpans: a spanning card also covers any extra gap opened inside its span
  for (const c of cs) {
    const colx = colX.get(c.col), cw = colW.get(c.col);
    c.w = c.w || cw;
    c.x = snap4(colx + (cw - c.w) / 2);
    const sh = slotH(c);
    c.h = c.h || (c.rows > 1 ? sh : Math.min(sh, c._nh));
    c.y = snap4(slotTop(c) + (sh - c.h) / 2);
    delete c._nw; delete c._nh;
  }
  // ---- single-link neighbours share a centre line: a connector that is alone on its side starts at that side's centre,
  // so when two such cards face each other and are nearly level, nudge the single-row one onto the other's centre
  {
    const sideCount = new Map();
    const sideOfEnd = (a, b) => (b.col > a.col ? 'E' : b.col < a.col ? 'W' : null);
    for (const l of links) {
      const a = byId.get(l.from), b = byId.get(l.to);
      if (!a || !b) continue;
      const sa = sideOfEnd(a, b), sb = sideOfEnd(b, a);
      if (!sa) continue;
      for (const [c, s] of [[a, sa], [b, sb]]) sideCount.set(c.id + '|' + s, (sideCount.get(c.id + '|' + s) || 0) + 1);
    }
    for (const l of links) {
      const a = byId.get(l.from), b = byId.get(l.to);
      if (!a || !b) continue;
      const sa = sideOfEnd(a, b), sb = sideOfEnd(b, a);
      if (!sa || sideCount.get(a.id + '|' + sa) !== 1 || sideCount.get(b.id + '|' + sb) !== 1) continue;
      const ca = a.y + a.h / 2, cb = b.y + b.h / 2, dlt = ca - cb;
      if (Math.abs(dlt) < 2 || Math.abs(dlt) > 72) continue;
      const mover = (b.rows || 1) <= (a.rows || 1) ? b : a; // the smaller card moves; hubs stay put
      const other = mover === b ? a : b;
      const ny = snap4(mover.y + (other.y + other.h / 2 - (mover.y + mover.h / 2)));
      const clash = cs.some((o) => o !== mover && o.col === mover.col && o.y < ny + mover.h + 12 && ny < o.y + o.h + 12);
      if (!clash) mover.y = ny;
    }
  }
  // ---- zones fit around their cards
  const P = GRID.zonePad;
  for (const z of zs) {
    const m = cs.filter((c) => c.zone === z.id);
    if (!m.length) { warnings.push(`zone "${z.label || z.id}" has no cards`); continue; }
    // zones follow the row slots (not the card heights), so zones that share a row share a top and a bottom
    const top = Array.isArray(z.rows) ? yOf(z.rows[0]) : Math.min(...m.map((c) => slotTop(c)));
    const bottom = Array.isArray(z.rows) ? yOf(z.rows[1]) - rg : Math.max(...m.map((c) => slotTop(c) + slotH(c))) - 16 + GRID.zoneBottom;
    const zp = typeof z.pad === 'number' ? z.pad : P;
    z.x = Math.min(...m.map((c) => c.x)) - zp; z.y = snap4(top) - GRID.zoneTop;
    z.w = Math.max(...m.map((c) => c.x + c.w)) + (typeof z.padRight === 'number' ? z.padRight : zp) - z.x; z.h = snap4(bottom) + (Array.isArray(z.rows) ? 0 : 16) - z.y;
  }
  // zones that sit side by side in the same band share a top edge
  const sidePlaced = zs.filter((z) => typeof z.x === 'number');
  for (const a of sidePlaced) {
    const peers = sidePlaced.filter((b) => b !== a && a.y < b.y + b.h && b.y < a.y + a.h && Math.abs(a.y - b.y) <= GRID.slot + GRID.zoneTop);
    if (!peers.length) continue;
    const top = Math.min(a.y, ...peers.map((p) => p.y));
    if (top < a.y) { a.h += a.y - top; a.y = top; }
  }
  const placed = zs.filter((z) => typeof z.x === 'number');
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
    const a = placed[i], b = placed[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) warnings.push(`zones "${a.label || a.id}" and "${b.label || b.id}" overlap: move a card to another column or row`);
  }
  return { cards: cs, zones: zs, warnings };
}

/**
 * autoPlace({ zones, cards, links }) fills in col, row and rows for cards that lack them.
 * Zones read left to right; inside a zone, cards form up to three columns by flow depth; rows are chosen so linked cards
 * share a row (straight connectors); busy hubs span extra rows. Positions the author gave are kept.
 */
export function autoPlace({ zones = [], cards = [], links = [], maxCols = 3 }) {
  const cs = cards.map((c) => Object.assign({}, c));
  const need = cs.filter((c) => typeof c.col !== 'number' || typeof c.row !== 'number');
  if (!need.length) return cs;
  const byId = new Map(cs.map((c) => [c.id, c]));
  const zoneIdx = new Map(zones.map((z, i) => [z.id, i]));
  const ZI = (c) => (zoneIdx.has(c.zone) ? zoneIdx.get(c.zone) : zones.length);
  // columns: zone order, then flow depth inside the zone (cycle-closing links ignored, depth squeezed to 3)
  let base = 0;
  const zoneIds = [...new Set(cs.map((c) => ZI(c)))].sort((a, b) => a - b);
  for (const zi of zoneIds) {
    const members = cs.filter((c) => ZI(c) === zi);
    const ids = new Set(members.map((c) => c.id));
    const out = new Map(members.map((c) => [c.id, []]));
    const reach = (f, t, seen = new Set()) => { if (f === t) return true; if (seen.has(f)) return false; seen.add(f); return out.get(f).some((n) => reach(n, t, seen)); };
    for (const l of links) { if (!ids.has(l.from) || !ids.has(l.to) || l.from === l.to || reach(l.to, l.from)) continue; out.get(l.from).push(l.to); }
    const memo = new Map();
    const depth = (id) => { if (memo.has(id)) return memo.get(id); memo.set(id, 0); let b = 0; for (const [a, tos] of out) if (tos.includes(id)) b = Math.max(b, depth(a) + 1); memo.set(id, b); return b; };
    const raw = new Map(members.map((c) => [c.id, depth(c.id)]));
    const maxR = Math.max(0, ...raw.values()), cap = Math.min(maxCols, maxR + 1);
    let used = 0;
    for (const c of members) {
      if (typeof c.col === 'number') continue;
      const r = maxR + 1 <= cap ? raw.get(c.id) : Math.round((raw.get(c.id) * (cap - 1)) / maxR);
      c.col = base + r; used = Math.max(used, r + 1);
    }
    base += Math.max(1, used);
  }
  // rows: start in listed order, then pull cards towards the rows of the cards they talk to
  const cols = [...new Set(cs.map((c) => c.col))].sort((a, b) => a - b);
  for (const k of cols) { let r = 0; for (const c of cs.filter((x) => x.col === k)) { if (typeof c.row !== 'number') { c.row = r; c._auto = true; } r = Math.max(r, c.row) + (c.rows || 1); } }
  const nb = new Map(cs.map((c) => [c.id, []]));
  for (const l of links) { if (byId.has(l.from) && byId.has(l.to) && l.from !== l.to) { nb.get(l.from).push(byId.get(l.to)); nb.get(l.to).push(byId.get(l.from)); } }
  // hubs: a card with several neighbours on one side spans several rows
  for (const c of cs) {
    if (c.rows || !c._auto) continue;
    const left = new Set(nb.get(c.id).filter((n) => n.col < c.col)).size, right = new Set(nb.get(c.id).filter((n) => n.col > c.col)).size;
    const side = Math.max(left, right);
    c.rows = side >= 2 ? Math.min(4, side) : 1;
  }
  const settle = (k) => {
    const col = cs.filter((c) => c.col === k);
    const want = col.map((c, i) => {
      const ns = nb.get(c.id).filter((n) => n.col !== c.col);
      const lft = ns.filter((n) => n.col < c.col), rgt = ns.filter((n) => n.col > c.col);
      const use = lft.length >= rgt.length && lft.length ? lft : rgt.length ? rgt : [];
      const centre = (x) => x.row + (x.rows || 1) / 2;
      return { c, i, d: c._auto === undefined ? c.row : use.length ? use.reduce((s, n) => s + centre(n), 0) / use.length - (c.rows || 1) / 2 : c.row };
    });
    want.sort((p, q) => p.d - q.d || p.i - q.i);
    let next = -Infinity;
    for (const w of want) { if (w.c._auto === undefined) { next = Math.max(next, w.c.row + (w.c.rows || 1)); continue; } const r = Math.max(Math.round(w.d), next === -Infinity ? 0 : Math.ceil(next)); w.c.row = r; next = r + (w.c.rows || 1); }
  };
  for (let it = 0; it < 5; it++) { for (const k of cols) settle(k); for (const k of [...cols].reverse()) settle(k); }
  const minRow = Math.min(...cs.map((c) => c.row));
  for (const c of cs) { if (c._auto) c.row -= minRow; delete c._auto; }
  return cs;
}

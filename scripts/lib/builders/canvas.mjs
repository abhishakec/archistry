// canvas.mjs — grid architecture diagrams (layout "canvas"): the golden look.
// The author places zones and cards on a coarse grid (zone, col, row, rows); grid.mjs turns that into coordinates, canvas-route.mjs
// routes every connector (right angles, r=8 corners, ports at the centre of a side or fanned >= 12px apart (never merged), outer
// lanes for long returns), canvas-check.mjs gates the result and this file draws it with the shared card helpers.
// Spec:
//   { layout: "canvas", zones: [{ id, label, kind, rows?, pad?, padRight? }],
//     cards: [{ id, zone, col, row, rows?, label, lines?, icon, kind?, role?, status?, badge?, w?, h? }],
//     links: [{ from, to, label, role?: data | main | api | dashed, exit?, entry?, fromAt?, toAt?, mid? }],
//     lineLabels: { main: "Main journey", ... }, columnGaps: { "<col>": px } }
import { Diagram, finishPage, h, drawCard, resolveIcon, productIcon, groupIconNote, wash, solid, mixHex, zoneBox, zoneLine, measure, tint, measureCard, cardLines, productColor, LOOK, PILL } from '../dsl.mjs';
import { textWidth } from '../mx.mjs';
import { layoutGrid, autoPlace } from './grid.mjs';
import { routeAll, placeLabels } from './canvas-route.mjs';
import { checkGeometry } from './canvas-check.mjs';

const up4 = (v) => Math.ceil(v / 4 - 1e-9) * 4;
const snap4 = (v) => Math.round(v / 4) * 4;

// card roles (weight) and the kind a role takes when the card gives none
const ROLE_ALIAS = { default: 'card', capability: 'card', salesforce: 'card', hub: 'focal', data: 'store', system: 'external', backoffice: 'external', user: 'channel', actor: 'channel' };
const ROLES = new Set(['card', 'focal', 'store', 'external', 'channel', 'terminal', 'decision']);
const DEFAULT_KIND = { card: 'salesforce', focal: 'salesforce', store: 'data', external: 'external', channel: 'user', terminal: 'neutral', decision: 'warning' };
// card status: colour and a small badge on the card's top edge
const STATUS0 = {
  new: { kind: 'salesforce', badge: 'NEW', label: 'New' },
  keep: { kind: 'success', badge: 'KEEP', label: 'Keep' },
  retire: { kind: 'danger', badge: 'RETIRE', label: 'Retire' },
  gap: { kind: 'warning', badge: 'GAP', label: 'Gap' },
};
// The grid family: every box one size, zones level with their neighbours, equal gaps, straight lines (user, 2026-12-23)
const LEVEL = new Set(['current-future-state', 'data-flow', 'solution-architecture', 'integration-architecture', 'environment-strategy', 'omni-channel-routing', 'system-context', 'flow-logic', 'state-lifecycle', 'defect-lifecycle']);
const LINK_ALIAS = { sync: 'api', flow: 'data', read: 'data', feed: 'data', async: 'dashed', event: 'dashed', batch: 'dashed', writeback: 'dashed', reference: 'dashed' };

// A flow-style spec ({ nodes, edges, lanes }: from `flow-from-metadata` or written for the old flow engine) is turned into a grid spec:
// start / end become terminals, gateways become decisions, lanes become zones; autoPlace chooses the columns and rows.
const NODE_KIND = { state: 'salesforce', task: 'salesforce', system: 'salesforce', subprocess: 'salesforce', user: 'user', manual: 'warning', event: 'warning' };
function fromFlowSpec(spec) {
  const cards = spec.nodes.map((n) => {
    const k = String(n.kind || 'task').toLowerCase();
    const c = { id: n.id, label: n.label || (k === 'start' ? 'Start' : k === 'end' ? 'End' : n.id), icon: n.icon, rows: 1, lines: n.lines || (n.sub ? String(n.sub).split(/\r?\n/) : undefined), zone: n.lane };
    if (k === 'start' || k === 'end') c.role = 'terminal';
    else if (k === 'gateway' || k === 'event') c.role = 'decision';
    else c.kind = n.color || NODE_KIND[k] || 'salesforce';
    if (n.color && c.role) c.kind = n.color;
    return c;
  });
  const links = spec.edges.map((e) => ({ from: e.from, to: e.to, label: e.label, role: e.kind === 'exception' ? 'dashed' : e.main ? 'main' : 'data' }));
  return Object.assign({}, spec, { cards, links, zones: spec.zones || spec.lanes || [], nodes: undefined, edges: undefined, lanes: undefined, flowSpec: true });
}

export function build(spec, ctx) {
  if (!spec.cards && Array.isArray(spec.nodes)) spec = fromFlowSpec(spec);
  const d = new Diagram(spec, ctx);
  d.gridLook = true; // one look for the family: light boxes on near-white containers
  const T = d.skin, ink = d.ink;
  const LINKS = {
    main: { stroke: T.accent, w: 1.4 }, api: { stroke: T.link, w: 1.2 }, data: { stroke: ink.line, w: 1.2 }, dashed: { stroke: ink.line, w: 1, dash: '4 3' },
  };
  const roleOf = (c) => { const r = String(c.role || 'card').toLowerCase(); return ROLES.has(r) ? r : ROLE_ALIAS[r] || 'card'; };
  const linkRoleOf = (l) => { const r = String(l.role || 'data').toLowerCase(); return LINKS[r] ? r : LINK_ALIAS[r] || 'data'; };
  const usedLinkRoles = new Set();
  const zoneIcon = (z) => { const k = z.icon === undefined && !spec.flowSpec ? productIcon(z.label) : z.icon, r = k && z.label ? resolveIcon(k) : null; return r ? r.key : null; }; // a zone that is a product shows which one
  const zoneTitleW = (z) => Math.ceil(textWidth(String(z.label), LOOK.title, true, T.sans) + 2) + (zoneIcon(z) ? 24 : 0);
  const titleRect = (z) => ({ x: z.x + 14, y: z.y + 9, w: zoneTitleW(z), h: 18 });

  if (!(spec.cards || []).length) throw new Error('layout "canvas" needs "cards": [{ id, zone, col, row, label }]');
  const links0 = (spec.links || []).map((l) => Object.assign({}, l));
  // terminals (start / end) are small rounded pills; decisions are plain cards that carry a branch icon (the question is the label)
  const sized = spec.cards.map((c) => { const r = String(c.role || '').toLowerCase(); if (r === 'terminal') return Object.assign({ h: c.icon ? 40 : 32, w: Math.max(96, up4(textWidth(String(c.label || c.id), 12, true, T.sans) * 1.04 + (c.icon ? 24 : 0) + 40)) }, c); if (r === 'decision' && !c.icon) return Object.assign({}, c, { icon: 'tile/git_branch:orange' }); return c; });
  // start and end pills share one width
  { const ends = sized.filter((c, i) => /^terminal$/i.test(c.role || '') && !spec.cards[i].w), w = Math.max(0, ...ends.map((c) => c.w)); for (const c of ends) c.w = w; }
  // rows are read across, so every box has the same width, rows keep one spacing and every connector runs level from box to box
  const level = LEVEL.has(spec.typeName || spec.type), terminal = (c) => /^terminal$/i.test(c.role || '');
  const STATUS = STATUS0;
  const chipW = (txt) => up4(textWidth(String(txt).toUpperCase(), 10, true, T.sans) + 18);
  const badgeOf = (c) => { const st = c.status ? STATUS[String(c.status).toLowerCase()] : null; return c.badge === undefined ? st && st.badge : c.badge; };
  // the width a card's title and detail lines need, with room for its icon and badge
  const needW = (c) => {
    const badge = badgeOf(c), side = (c.icon ? 52 : 14) + (badge ? chipW(badge) + 12 : 8);
    return Math.max(Math.ceil(textWidth(String(c.label || c.id), LOOK.title, true, T.sans) * 1.04) + 2 + (tall(c) ? 24 : side) + 4, Math.max(0, ...cardLines(c).map((l) => textWidth(l, LOOK.detail, false, T.sans))) + (tall(c) ? 24 : side) + 8);
  };
  // a block over several rows is not a common card: large icon on top, then title and detail, all centred in the block
  const tall = (c) => (c.rows || 1) >= 2 && c.icon && resolveIcon(c.icon) && !terminal(c), HUB = 14, hubIcon = (c) => (c.rows >= 3 ? 64 : 44);
  const hubW = (c) => (tall(c) ? up4(Math.max(...String(c.label || c.id).split(/\s+/).map((x) => textWidth(x, 16, true, T.sans))) * 1.06 + 32) : 0); // no word of its title breaks
  if (level) { const w = Math.max(120, ...sized.filter((c) => !terminal(c)).map((c) => Math.max(c.w || 0, up4(Math.min(needW(c), 300)), hubW(c)))); for (let i = 0; i < sized.length; i++) if (!terminal(sized[i])) sized[i] = Object.assign({}, sized[i], { w }); }
  const g = layoutGrid({ zones: spec.zones || [], cards: autoPlace({ maxCols: spec.flowSpec ? 7 : 3, zones: spec.zones || [], cards: sized, links: links0 }), links: links0, T, columnGaps: spec.columnGaps || {}, fitSpans: level || sized.some((c) => /^(terminal|decision)$/i.test(c.role || '')), rowGap: level ? 44 : undefined });
  const zones = g.zones.filter((z) => typeof z.x === 'number'), cards = g.cards;
  for (const w of g.warnings) d.warnings.push(w);
  // size every card from its measured text (title, detail, badge chip) so nothing clips: it grows taller where the text wraps
  // and wider only where the title needs it; a wider column pushes the columns (and zones) to its right along.
  const zoneLeft = new Map(zones.map((z) => { const m = cards.filter((c) => c.zone === z.id); return [z.id, m.length ? Math.min(...m.map((c) => c.x)) - z.x : 0]; }));
  const growth = new Map();
  for (const c of cards) {
    if (!c.id || /^terminal$/i.test(c.role || '')) continue;
    const badge = badgeOf(c);
    const cc = Object.assign({}, c, { badge: undefined });
    const need = needW(c);
    const nw = Math.max(c.w, up4(Math.min(need, Math.max(c.w, 300))));
    const m = measureCard(d, Object.assign({}, cc, badge ? { badge: 'x'.repeat(4) } : {}), { minW: nw, maxW: nw, minH: c.h });
    const extra = badge ? Math.max(0, chipW(badge) - up4(textWidth('XXXX', 9, true, T.sans) + 14)) : 0;
    const mm = extra ? measureCard(d, Object.assign({}, cc, { badge: 'x'.repeat(4) }), { minW: nw, maxW: nw, minH: c.h }) : m;
    const nh = Math.max(c.h, mm.h);
    if (nh > c.h) { c.y -= Math.floor((nh - c.h) / 2 / 4) * 4; c.h = nh; }
    growth.set(c.col, Math.max(growth.get(c.col) || 0, nw - c.w));
    c._nw2 = nw;
  }
  if (level) { // one height for every single-row box, so rows line up across the page
    const one = cards.filter((c) => c.rows === 1 && !terminal(c)), h1 = Math.max(0, ...one.map((c) => c.h));
    for (const c of one) if (c.h < h1) { c.y = snap4(c.y + c.h / 2 - h1 / 2); c.h = h1; }
    for (const c of cards) if (c.rows > 1 && Number.isInteger(c.row) && Number.isInteger(c.rows)) { // a hub starts and ends with the rows it spans
      const first = one.filter((o) => o.row === c.row).map((o) => o.y), last = one.filter((o) => o.row === c.row + c.rows - 1).map((o) => o.y + o.h);
      const top = Math.min(c.y, ...first), bottom = Math.max(c.y + c.h, ...last);
      c.y = top; c.h = bottom - top;
    }
  }
  {
    const cols = [...new Set(cards.map((c) => c.col))].sort((x, y) => x - y);
    const shift = new Map();
    let acc = 0;
    // level lines run straight, so a label needs its own width only, and every gap between two zones takes the widest one's
    const levelNeed = level ? Math.max(0, ...links0.map((l) => { const a = cards.find((c) => c.id === l.from), b = cards.find((c) => c.id === l.to); return a && b && l.label && a.zone !== b.zone && a.col !== b.col ? up4(textWidth(String(l.label), 9, false, T.sans) * 1.04 + 8) : 0; })) : 0;
    const byCol = new Map(cols.map((k) => [k, cards.filter((c) => c.col === k)]));
    const zonesOf = (k) => new Set(byCol.get(k).map((c) => c.zone).filter(Boolean));
    cols.forEach((k, i) => {
      shift.set(k, acc); acc += growth.get(k) || 0;
      const nx = cols[i + 1];
      if (nx === undefined) return;
      // room between two columns for the connector labels, clear of the zone borders on either side
      const here = zonesOf(k), there = zonesOf(nx), cross = [...here].some((z) => !there.has(z)) || [...there].some((z) => !here.has(z));
      let need = 0;
      for (const l of links0) { const a = cards.find((c) => c.id === l.from), b = cards.find((c) => c.id === l.to); if (!a || !b || !l.label) continue; if (Math.min(a.col, b.col) === k && Math.max(a.col, b.col) === nx) { const lw = up4(textWidth(String(l.label), 9, false, T.sans) * 1.04 + 8); need = Math.max(need, Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) > 12 ? lw * 2 - 16 : lw); } }
      if (level && cross) { if ((spec.columnGaps || {})[k] !== undefined) return; need = Math.max(levelNeed, 32); }
      if (!need) return;
      const have = Math.min(...byCol.get(nx).map((c) => c.x)) - Math.max(...byCol.get(k).map((c) => c.x + c.w)) + (growth.get(k) || 0) * 0;
      const rights = byCol.get(k).map((c) => c.x + c.w), want = need + (cross ? 64 : 16) + (Math.max(...rights) - Math.min(...rights));
      if (have < want || (level && cross)) acc += want - have;
    });
    for (const c of cards) { c.x += shift.get(c.col) || 0; if (c._nw2) c.w = c._nw2; }
    for (const z of zones) { const m = cards.filter((c) => c.zone === z.id); if (m.length) z.x = Math.min(...m.map((c) => c.x)) - zoneLeft.get(z.id); }
  }

  // level lines: both ends stand at the centre height of the smaller of the two boxes
  if (level) for (const l of links0) {
    const a = cards.find((c) => c.id === l.from), b = cards.find((c) => c.id === l.to);
    if (!a || !b || a.col === b.col || l.fromAt !== undefined || l.toAt !== undefined || l.exit || l.entry) continue;
    const s = a.h <= b.h ? a : b, o = s === a ? b : a, y = s.y + s.h / 2;
    if (y < o.y + 12 || y > o.y + o.h - 12) continue;
    if (links0.some((k) => k !== l && ((k.from === l.from && k.to === l.to) || (k.from === l.to && k.to === l.from)))) continue; // a pair of lines fans out
    const [lo, hi] = a.x < b.x ? [a.x + a.w, b.x] : [b.x + b.w, a.x];
    if (cards.some((c) => c !== a && c !== b && c.x < hi && c.x + c.w > lo && c.y - 8 < y && c.y + c.h + 8 > y)) continue; // a box stands in the way
    l.fromAt = l.toAt = y; l.exit = a.col < b.col ? 'E' : 'W'; l.entry = a.col < b.col ? 'W' : 'E';
  }

  // A connector that is alone on its side starts at that side's centre. Where two such cards face each other a little off
  // level, the connector would jog; move the smaller card onto the other's centre line so it runs straight (kept only when
  // the layout scores better: fewer bends and warnings).
  const zoneRects = () => zones.map((z) => Object.assign({}, z, { members: new Set(cards.filter((c) => c.zone === z.id).map((c) => c.id)) }));
  const trial = () => {
    const bx = new Map(cards.map((c) => [c.id, { x: c.x, y: c.y, w: c.w, h: c.h }]));
    const lk = links0.filter((l) => bx.has(l.from) && bx.has(l.to)).map((l, i) => ({ id: 'T' + i, from: l.from, to: l.to, exit: l.exit ? String(l.exit)[0].toUpperCase() : undefined, entry: l.entry ? String(l.entry)[0].toUpperCase() : undefined, fromAt: l.fromAt, toAt: l.toAt, mid: l.mid }));
    return { res: routeAll({ links: lk, boxes: bx, zones: zoneRects(), titles: zones.filter((z) => z.label).map(titleRect) }), lk };
  };
  const settle = !level; // level rows are already where they belong
  const score = (res) => { let n = res.warnings.length * 6; for (const r of res.routes.values()) n += r.pts.length - 2; return n; };
  // House rule: stacked cards are evenly spaced (the hand-drawn look). In each zone column, a run of three or more cards
  // that are not held level with a partner (a connector alone on both of its sides) gets equal gaps between them; the
  // run's first top and last bottom stay put. Kept only when the routing scores no worse.
  if (settle) {
    const { res, lk } = trial();
    const uses = new Map();
    for (const l of lk) { const r = res.routes.get(l.id); if (!r) continue; for (const k of [l.from + '|' + r.exit, l.to + '|' + r.entry]) uses.set(k, (uses.get(k) || 0) + 1); }
    const anchored = new Set();
    for (const l of lk) {
      const r = res.routes.get(l.id);
      if (!r || !((r.exit === 'E' && r.entry === 'W') || (r.exit === 'W' && r.entry === 'E'))) continue;
      if (uses.get(l.from + '|' + r.exit) === 1 && uses.get(l.to + '|' + r.entry) === 1) { anchored.add(l.from); anchored.add(l.to); }
    }
    const before = score(res);
    const saved = cards.map((c) => [c, c.y]);
    let changed = false;
    const groups = new Map();
    for (const c of cards) { const k = c.zone + '|' + c.col; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
    for (const list of groups.values()) {
      list.sort((p, q) => p.y - q.y);
      const runs = [];
      let cur = [];
      for (const c of list) { if (anchored.has(c.id)) { if (cur.length) runs.push(cur); cur = []; } else cur.push(c); }
      if (cur.length) runs.push(cur);
      for (const run of runs) {
        if (run.length < 3) continue;
        const top = run[0].y, bottom = run[run.length - 1].y + run[run.length - 1].h;
        const gap = (bottom - top - run.reduce((s, c) => s + c.h, 0)) / (run.length - 1);
        if (gap < 16) continue;
        let y = top;
        for (const c of run) { const ny = snap4(y); if (Math.abs(ny - c.y) >= 2) { c.y = ny; changed = true; } y += c.h + gap; }
      }
    }
    if (changed && score(trial().res) > before) for (const [c, y] of saved) c.y = y;
  }
  for (let round = 0; settle && round < 3; round++) {
    const { res, lk } = trial();
    const uses = new Map();
    for (const l of lk) { const r = res.routes.get(l.id); if (!r) continue; for (const k of [l.from + '|' + r.exit, l.to + '|' + r.entry]) uses.set(k, (uses.get(k) || 0) + 1); }
    let moved = false, best = score(res);
    const byId = new Map(cards.map((c) => [c.id, c]));
    for (const l of lk) {
      const r = res.routes.get(l.id);
      if (!r || r.pts.length !== 4 || !((r.exit === 'E' && r.entry === 'W') || (r.exit === 'W' && r.entry === 'E'))) continue;
      if (uses.get(l.from + '|' + r.exit) !== 1 || uses.get(l.to + '|' + r.entry) !== 1) continue;
      if (l.fromAt !== undefined || l.toAt !== undefined) continue;
      const a2 = byId.get(l.from), b2 = byId.get(l.to);
      for (const mover of [b2, a2].slice().sort((p, q) => (p.rows || 1) - (q.rows || 1))) { // smaller cards move first; a tall card moves only a little
        const other = mover === b2 ? a2 : b2;
        const ny = snap4(other.y + other.h / 2 - mover.h / 2);
        if (Math.abs(ny - mover.y) < 2 || Math.abs(ny - mover.y) > ((mover.rows || 1) > 1 ? 40 : 56)) continue;
        if (cards.some((o) => o !== mover && o.x < mover.x + mover.w + 8 && mover.x < o.x + o.w + 8 && o.y < ny + mover.h + 12 && ny < o.y + o.h + 12)) continue;
        const old = mover.y;
        mover.y = ny;
        const after = score(trial().res);
        if (after <= best) // a tie still wins: the move makes this lone link run straight, centre to centre
         { best = after; moved = true; break; }
        mover.y = old;
      }
    }
    if (!moved) break;
  }
  for (const z of zones) { // keep every zone around its cards
    const m = cards.filter((c) => c.zone === z.id);
    if (!m.length) continue;
    const top = Math.min(...m.map((c) => c.y)) - 46, bottom = Math.max(...m.map((c) => c.y + c.h)) + 16;
    if (top < z.y) { z.h += z.y - top; z.y = top; }
    if (bottom > z.y + z.h) z.h = bottom - z.y;
    const right = Math.max(...m.map((c) => c.x + c.w)) + 16;
    if (right > z.x + z.w) z.w = right - z.x;
    if (z.label && z.w < zoneTitleW(z) + 28) z.w = zoneTitleW(z) + 28;
  }

  if (level) { // zones that stand side by side share their top and bottom
    const band = zones.filter((z) => cards.some((c) => c.zone === z.id)).sort((p, q) => p.y - q.y), groups = [];
    for (const z of band) { const g0 = groups[groups.length - 1]; if (g0 && z.y < g0.bottom) { g0.list.push(z); g0.bottom = Math.max(g0.bottom, z.y + z.h); } else groups.push({ list: [z], bottom: z.y + z.h }); }
    for (const g0 of groups) {
      if (g0.list.some((p) => g0.list.some((q) => p !== q && p.x < q.x + q.w && q.x < p.x + p.w))) continue; // stacked zones keep their own size
      const top = Math.min(...g0.list.map((z) => z.y));
      for (const z of g0.list) { z.y = top; z.h = g0.bottom - top; }
    }
  }

  const box = new Map(), cellOf = new Map();
  const blocks = { zones: [], cards: [], edges: [], labels: [] };
  const mark = (arr, fn) => { const a = d.cells.length; fn(); arr.push(...d.cells.splice(a)); };

  // ---- zones: the house zone box (bold sentence-case title, tint wash, strong border)
  for (const z of zones) {
    const zt = tint(d, z.kind || 'neutral'), neutral = !z.kind || d.palette.kindKey(z.kind) === 'neutral';
    const zs = neutral ? LOOK.greyline : zt[1], ownLine = (spec.typeName || spec.type) === 'current-future-state'; // that type has the user's own hairline (typeLook)
    const zi = zoneIcon(z);
    if (z.icon && !zi && z.label) d.warnings.push(`icon not found: ${z.icon}`);
    groupIconNote(d, z.label, zi);
    mark(blocks.zones, () => { const zc = zoneBox(d, z.id || 'zone_' + (z.label || ''), z.x, z.y, z.w, z.h, z.label || '', neutral ? '#ffffff' : zt[0], ownLine ? zs : zoneLine(zs), Object.assign(ownLine ? {} : { strokeWidth: 1 }, zi ? { spacingLeft: 38 } : {})); if (zi) d.icon(zi, 14, 8, 18, zc.id); });
  }

  // ---- cards (shared helpers: the same drawing every golden engine uses)
  const statusSeen = new Map();
  let ownKey = '';
  const plainKinds = new Set(level ? [] : zones.map((z) => z.kind && d.palette.kindKey(z.kind)).filter(Boolean));
  for (const c of cards) {
    if (!c.id) { d.warnings.push('a card has no id'); continue; }
    const role = roleOf(c), st = c.status ? STATUS[String(c.status).toLowerCase()] : null;
    if (c.status && !st) d.warnings.push(`card "${c.id}": unknown status "${c.status}" (use new, keep, retire or gap)`);
    const kind = c.kind || (st ? st.kind : DEFAULT_KIND[role]);
    if (st) statusSeen.set(String(c.status).toLowerCase(), st); else plainKinds.add(d.palette.kindKey(kind));
    const badge = st ? (c.badge === undefined ? st.badge : c.badge) : c.badge;
    const spec1 = Object.assign({}, c, { role: role === 'terminal' ? 'channel' : role === 'decision' ? 'card' : role, kind, badge: undefined });
    if (c.icon && !resolveIcon(c.icon)) d.warnings.push(`icon not found: ${c.icon}`);
    const tw = Math.ceil(textWidth(String(c.label || c.id), LOOK.title, true, T.sans) * 1.04) + 2;
    if ((c.icon ? 44 : 0) + tw > c.w - 12) d.warnings.push(`card "${c.id}": the title is wider than the card; widen it or shorten the title`);
    const bw = badge ? chipW(badge) : 0, bk = badge ? d.kind(c.badgeKind || kind, false) : null, bcol = bk && (bk.strong || bk.stroke);
    mark(blocks.cards, () => {
      const cell = drawCard(d, spec1, { x: c.x, y: c.y, w: c.w, h: c.h }, '1', role === 'terminal' ? (c.icon ? { pill: true, style: { arcSize: 100, spacingLeft: PILL.text, spacingRight: PILL.right } } : { style: { arcSize: Math.round(c.h / 2) } }) : badge ? { style: { spacingRight: bw + 12 } } : {});
      cellOf.set(c.id, cell);
      if (level && st) { // a fill that shows on the zone; the hub wears its own product colour
        const own = role === 'focal' && productColor(c.label), k = d.kind(kind, false), col = own || k.strong || k.stroke;
        Object.assign(cell.style, { fillColor: wash(col), strokeColor: col, sfdTint: '1' });
      }
      const pink = level && !st && /^service cloud$/i.test(String(c.label || '')) && productColor(c.label); // Service Cloud wears its own colour
      if (pink) { Object.assign(cell.style, { fillColor: wash(pink), strokeColor: pink, sfdTint: '1' }); ownKey = pink; }
      if (tall(c)) { // the editor's "Above title" place (sfdIco), with the side layout as its base; sfdHub keeps the wider gap
        const ic = d.cells.find((k) => k.parent === cell.id && k.style && k.style.shape === 'image'), n = hubIcon(c);
        if (ic) {
          Object.assign(cell.style, { fontSize: c.rows >= 3 ? 16 : LOOK.title, align: 'center', spacingLeft: 8, spacingRight: 8, spacingTop: 8 + n + HUB - 2, spacingBottom: 6, sfdHub: '1', sfdIco: 'above', sfdIcoA: 'left', sfdIcoBase: [16, Math.round((c.h - n) / 2), 16 + n + HUB, 12, '', '', n].join(',') });
          const th = measure(cell.value, cell.style, c.w - 20).h;
          Object.assign(ic.geo, { x: Math.round((c.w - n) / 2), y: Math.round((c.h - n - HUB - th) / 2), w: n, h: n });
        }
      }
      if (badge) d.node({ id: d.uid(cell.id + '_badge'), x: c.w - bw - 8, y: 8, w: bw, h: 18, value: `<b>${h(String(badge).toUpperCase())}</b>`, parent: cell.id, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: level ? solid(bcol) : '#ffffff', strokeColor: level ? 'none' : bcol, strokeWidth: level ? undefined : 1.2, fontFamily: T.sans, fontSize: 10, fontColor: level ? '#ffffff' : bcol, align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1' } });
    });
    box.set(c.id, { x: c.x, y: c.y, w: c.w, h: c.h });
  }

  // ---- links: routes, then labels
  const links = [];
  for (const l of links0) {
    if (!box.has(l.from) || !box.has(l.to)) { d.warnings.push(`link skipped - unknown id: ${box.has(l.from) ? l.to : l.from}`); continue; }
    links.push({ l, from: l.from, to: l.to, a: box.get(l.from), b: box.get(l.to) });
  }
  const titles = zones.filter((z) => z.label).map(titleRect);
  const side = (v) => (v ? String(v).trim()[0].toUpperCase() : undefined);
  const req = links.map((k, i) => ({ id: 'L' + i, from: k.from, to: k.to, exit: side(k.l.exit), entry: side(k.l.entry), fromAt: k.l.fromAt, toAt: k.l.toAt, mid: k.l.mid, role: linkRoleOf(k.l) }));
  const res = routeAll({ links: req, boxes: box, zones: zoneRects(), titles });
  for (const w of res.warnings) d.warnings.push(w);
  const routed = [];
  links.forEach((k, i) => { const r = res.routes.get('L' + i); if (r) routed.push(Object.assign(k, { exit: r.exit, entry: r.entry, pts: r.pts, merge: r.merge || [], rid: 'L' + i })); });

  const labelItems = [];
  for (const k of routed) {
    const { l, a, b, pts } = k;
    const sty = LINKS[linkRoleOf(l)];
    usedLinkRoles.add(linkRoleOf(l));
    const fr = (bx, p) => ({ fx: (p.x - bx.x) / bx.w, fy: (p.y - bx.y) / bx.h });
    k.eid = d.uid(`e_${l.from}_${l.to}`);
    mark(blocks.edges, () => {
      d.edge({ id: k.eid, source: cellOf.get(l.from).id, target: cellOf.get(l.to).id, value: '', points: pts.slice(1, -1),
        exit: Object.assign({ side: k.exit }, fr(a, pts[0])), entry: Object.assign({ side: k.entry }, fr(b, pts[pts.length - 1])), tooltip: l.tooltip,
        style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', rounded: '1', arcSize: 16, strokeColor: sty.stroke, strokeWidth: sty.w, endArrow: 'block', endFill: '1', endSize: 5 }, sty.dash ? { dashed: '1', dashPattern: sty.dash } : {}) });
    });
    const text = String(l.label || '');
    if (text) labelItems.push({ id: k.rid, key: k.rid, eid: k.eid, text, w: up4(textWidth(text, 9, false, T.sans) * 1.04 + 8), h: 12, color: sty.stroke, l });
  }
  const spots = placeLabels({ items: labelItems, routes: new Map(routed.map((k) => [k.rid, { pts: k.pts }])), boxes: box, titles, zones });
  for (const it of labelItems) {
    const b = spots.get(it.key);
    if (!b) { d.warnings.push(`no free spot for the label "${it.text}"; shorten it or give the link more room`); continue; }
    it.box = b;
    mark(blocks.labels, () => { d.node({ id: d.uid(`lbl_${it.l.from}_${it.l.to}`), x: b.x, y: b.y, w: b.w, h: b.h, value: h(it.text), connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.sans, fontSize: 9, fontColor: it.color, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, whiteSpace: undefined, sfdLabelOf: it.eid } }); }); // sfdLabelOf: the editor keeps the label on its connector
  }
  for (const msg of checkGeometry({ links: routed, boxes: box, labels: labelItems.filter((x) => x.box), zones, titles })) d.warnings.push(msg);

  // the zones say what they are in their title, so here a colour means a status only
  if (level) for (const z of zones) { const kk = z.kind && d.palette.kindKey(z.kind); if (kk && !plainKinds.has(kk)) d.usedKinds.delete(kk); }
  // ---- key entries (the header card draws the key): hub swatch, status swatches, line styles
  const LABELS = Object.assign({ main: 'Main journey', api: 'API / SSO', data: 'Data feed / read', dashed: 'Write-back / async', focal: 'Hub / focal system' }, spec.lineLabels || {});
  for (const k of ['main', 'api', 'dashed', 'focal']) if ((spec.legendLabels || {})[k] === false) LABELS[k] = false; // "data" is a colour there: lineLabels drops that line
  if (LABELS.focal !== false && cards.some((c) => roleOf(c) === 'focal' && !(level && c.status))) { const k = d.kind('salesforce', false); d.legendExtra.push({ swatch: { style: { fillColor: mixHex(k.strong || k.stroke, 0.08), strokeColor: k.strong || k.stroke, strokeWidth: 1.6 } }, label: LABELS.focal }); }
  if (ownKey) d.legendExtra.push({ swatch: { style: { fillColor: wash(ownKey), strokeColor: ownKey, strokeWidth: 1.2, sfdTint: '1' } }, label: 'Service Cloud' });
  for (const [key, st] of statusSeen) {
    const k = d.kind(st.kind, false), kk = d.palette.kindKey(st.kind);
    if (!plainKinds.has(kk)) d.usedKinds.delete(kk); // a status colour is keyed by its status name, not its kind
    d.legendExtra.push({ swatch: { style: Object.assign({ fillColor: level ? wash(k.strong || k.stroke) : k.fill, strokeColor: k.strong || k.stroke, strokeWidth: 1.2 }, level ? { sfdTint: '1' } : {}) }, label: (spec.statusLabels && spec.statusLabels[key]) || st.label });
  }
  for (const r of ['main', 'api', 'data', 'dashed']) if (usedLinkRoles.has(r)) { const sty = LINKS[r]; d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: sty.stroke, strokeWidth: sty.w, endArrow: 'block', endFill: '1', endSize: 5 }, sty.dash ? { dashed: '1', dashPattern: sty.dash } : {}), label: LABELS[r] }); }

  d.cells = [...blocks.zones, ...blocks.edges, ...blocks.labels, ...blocks.cards];
  d.spec = Object.assign({}, d.spec, { legend: undefined });
  return [finishPage(d)];
}

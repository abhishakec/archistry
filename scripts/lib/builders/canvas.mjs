// canvas.mjs — hand-placed diagrams on a 4px grid (the "canvas" layout).
// The author (or an agent) gives every zone and card a position, and each link its exit side, entry side and, when the
// route bends, the coordinate of the middle segment. This builder draws it the way a designer would:
//   - connectors are straight, or bend at right angles with r=8 corners; they leave and enter a box perpendicular
//     to its edge, at a port at least 8px from a corner
//   - links that share one side of a box fan out, at least 12px apart
//   - every connector label sits on an opaque mask, 6px above a horizontal segment or 8px beside a vertical one
//   - cards are coloured by role (card, focal, store, external, channel), connectors by role (main, api, data, dashed)
// Spec:
//   { layout: "canvas", zones: [{ id, label, x, y, w, h }],
//     cards: [{ id, label, lines: ["detail", ...], tag, role, x, y, w, h }],
//     links: [{ from, to, label, step, role, exit: "E", entry: "W", fromAt, toAt, mid, labelT }],
//     legend: [{ role: "focal", label: "Focal hub" }, { line: "main", label: "Main journey" }] }
import { Diagram, finishPage, h, resolveIcon } from '../dsl.mjs';
import { textWidth } from '../mx.mjs';
import { layoutGrid, autoPlace } from './grid.mjs';
import { routeAll, placeLabels } from './canvas-route.mjs';
import { checkGeometry } from './canvas-check.mjs';

const hex2rgb = (hx) => { const n = parseInt(String(hx).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
// colour `hx` at opacity `a` over `base`
const over = (hx, a, base) => { const f = hex2rgb(hx), b = hex2rgb(base); return rgb2hex(f.map((v, i) => b[i] + (v - b[i]) * a)); };
const snap4 = (v) => Math.round(v / 4) * 4;
const up4 = (v) => Math.ceil(v / 4 - 1e-9) * 4;
const DIR = { E: { x: 1, y: 0 }, W: { x: -1, y: 0 }, S: { x: 0, y: 1 }, N: { x: 0, y: -1 } };
const OPP = { E: 'W', W: 'E', N: 'S', S: 'N' };
const horiz = (s) => s === 'E' || s === 'W';

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const T = d.skin;
  if (!T || !T.paper) throw new Error('layout "canvas" needs "skin": "design" (more skins follow)');
  const paper = T.paper;
  const ink = T.ink2, muted = T.muted, soft = T.soft, accent = T.accent, link = T.link;
  const sansBold = `font-family:${T.sans}`;
  const mono = (t, size, color, extra = '') => `<font style="font-family:${T.mono};font-size:${size}px${extra}" color="${color}">${t}</font>`;

  const ROLES = {
    card: { fill: '#ffffff', stroke: ink, tagStroke: over(ink, 0.4, '#ffffff'), tagText: ink },
    focal: { fill: over(accent, 0.08, paper), stroke: accent, tagStroke: over(accent, 0.5, over(accent, 0.08, paper)), tagText: accent },
    store: { fill: over(ink, 0.05, paper), stroke: muted, tagStroke: over(muted, 0.5, over(ink, 0.05, paper)), tagText: muted },
    external: { fill: over(ink, 0.03, paper), stroke: over(ink, 0.3, paper), tagStroke: over(ink, 0.22, over(ink, 0.03, paper)), tagText: soft },
    channel: { fill: over(muted, 0.1, paper), stroke: soft, tag: false },
  };
  const ROLE_ALIAS = { default: 'card', capability: 'card', salesforce: 'card', hub: 'focal', data: 'store', system: 'external', backoffice: 'external', user: 'channel', actor: 'channel' };
  const LINKS = {
    main: { stroke: accent, w: 1.4 }, api: { stroke: link, w: 1.2 }, data: { stroke: muted, w: 1.2 }, dashed: { stroke: muted, w: 1, dash: '4 3' },
  };
  const LINK_ALIAS = { sync: 'api', flow: 'data', read: 'data', feed: 'data', async: 'dashed', event: 'dashed', batch: 'dashed', writeback: 'dashed', reference: 'dashed' };
  const roleOf = (c) => { const r = String(c.role || 'card').toLowerCase(); return ROLES[r] ? r : ROLE_ALIAS[r] || 'card'; };
  const linkRoleOf = (l) => { const r = String(l.role || (l.step ? 'main' : 'data')).toLowerCase(); return LINKS[r] ? r : LINK_ALIAS[r] || 'data'; };

  const SF = T.name === 'salesforce';
  const KIND_FOR_ROLE = { card: 'salesforce', focal: 'salesforce', store: 'data', external: 'external', channel: 'user' };
  // Salesforce look: the role sets the weight (white, tinted, hub), the kind sets the colour
  const sfRole = (c) => {
    const r = roleOf(c);
    const k = d.kind(c.kind || KIND_FOR_ROLE[r]);
    const strong = k.strong || k.stroke;
    const base = { stroke: strong, tagStroke: over(strong, 0.45, '#ffffff'), tagText: strong, w: 1 };
    if (r === 'focal') return Object.assign(base, { fill: over(strong, 0.08, '#ffffff'), w: 1.6 });
    if (r === 'store') return Object.assign(base, { fill: over(strong, 0.06, '#ffffff') });
    if (r === 'external') return Object.assign(base, { fill: '#fafaf9', stroke: over(strong, 0.75, '#ffffff'), tagStroke: over(strong, 0.35, '#ffffff'), tagText: soft });
    if (r === 'channel') return Object.assign(base, { fill: over(strong, 0.07, '#ffffff'), stroke: over(strong, 0.85, '#ffffff'), tag: false });
    return Object.assign(base, { fill: '#ffffff' });
  };
  const usedLinkRoles = new Set();
  let k_titleRects = [];
  // Grid mode: cards say zone/col/row/rows and the engine places everything. Pixel mode: cards carry x, y, w, h.
  const GRID_MODE = (spec.cards || []).some((c) => typeof c.x !== 'number');
  let zones = spec.zones || [], cards = spec.cards || [];
  if (!cards.length) throw new Error('layout "canvas" needs "cards": [{ id, zone, col, row, label }]');
  if (GRID_MODE) {
    const g = layoutGrid({ zones, cards: autoPlace({ zones, cards, links: spec.links || [] }), links: spec.links || [], T, columnGaps: spec.columnGaps || {} });
    zones = g.zones; cards = g.cards;
    for (const w of g.warnings) d.warnings.push(w);
    // A connector that is alone on its side starts at that side's centre. Where two such cards face each other a little off
    // level, the connector would jog; move the smaller card onto the other's centre line so it runs straight.
    const trial = () => {
      const bx = new Map(cards.map((c) => [c.id, { x: c.x, y: c.y, w: c.w, h: c.h }]));
      const zr = zones.filter((z) => typeof z.x === 'number').map((z) => Object.assign({}, z, { members: new Set(cards.filter((c) => c.zone === z.id).map((c) => c.id)) }));
      const tr = zr.filter((z) => z.label).map((z) => ({ x: z.x + 10, y: z.y + 4, w: up4(textWidth(String(z.label).toUpperCase(), 7, false, T.mono) + String(z.label).length + 14), h: 16 }));
      const lk = (spec.links || []).filter((l) => bx.has(l.from) && bx.has(l.to)).map((l, i) => ({ id: 'T' + i, from: l.from, to: l.to, exit: l.exit ? String(l.exit)[0].toUpperCase() : undefined, entry: l.entry ? String(l.entry)[0].toUpperCase() : undefined, fromAt: l.fromAt, toAt: l.toAt, mid: l.mid }));
      return { res: routeAll({ links: lk, boxes: bx, zones: zr, titles: tr }), lk };
    };
    // a layout scores by its bends and its warnings (fewer is better); a nudge is kept only if the score improves
    const score = (res) => { let n = res.warnings.length * 6; for (const r of res.routes.values()) n += r.pts.length - 2; return n; };
    for (let round = 0; round < 3; round++) {
      const { res, lk } = trial();
      const uses = new Map();
      for (const l of lk) { const r = res.routes.get(l.id); if (!r) continue; for (const k of [l.from + '|' + r.exit, l.to + '|' + r.entry]) uses.set(k, (uses.get(k) || 0) + 1); }
      let moved = false, best = score(res);
      const byIdc = new Map(cards.map((c) => [c.id, c]));
      for (const l of lk) {
        const r = res.routes.get(l.id);
        if (!r || r.pts.length !== 4 || !((r.exit === 'E' && r.entry === 'W') || (r.exit === 'W' && r.entry === 'E'))) continue;
        if (uses.get(l.from + '|' + r.exit) !== 1 || uses.get(l.to + '|' + r.entry) !== 1) continue;
        if (l.fromAt !== undefined || l.toAt !== undefined) continue;
        const a2 = byIdc.get(l.from), b2 = byIdc.get(l.to);
        for (const mover of [b2, a2].filter((c) => (c.rows || 1) === 1)) { // only single-row cards move; hubs stay put
          const other = mover === b2 ? a2 : b2;
          const ny = Math.round((other.y + other.h / 2 - mover.h / 2) / 4) * 4;
          if (Math.abs(ny - mover.y) < 2 || Math.abs(ny - mover.y) > 56) continue;
          const clash = cards.some((o) => o !== mover && o.x < mover.x + mover.w + 8 && mover.x < o.x + o.w + 8 && o.y < ny + mover.h + 12 && ny < o.y + o.h + 12);
          if (clash) continue;
          const old = mover.y;
          mover.y = ny;
          const after = score(trial().res);
          if (after < best) { best = after; moved = true; break; }
          mover.y = old;
        }
      }
      if (!moved) break;
    }
    for (const z of zones) { // keep every zone around its cards
      const m = cards.filter((c) => c.zone === z.id);
      if (!m.length || typeof z.x !== 'number') continue;
      const top = Math.min(...m.map((c) => c.y)) - 36, bottom = Math.max(...m.map((c) => c.y + c.h)) + 16;
      if (top < z.y) { z.h += z.y - top; z.y = top; }
      if (bottom > z.y + z.h) z.h = bottom - z.y;
    }
  }
  const box = new Map();
  const cellOf = new Map();
  const blocks = { zones: [], cards: [], edges: [], labels: [], legend: [] };
  const mark = (arr, fn) => { const a = d.cells.length; fn(); arr.push(...d.cells.splice(a)); };

  // ---- zones
  for (const z of zones) {
    if ([z.x, z.y, z.w, z.h].some((v) => typeof v !== 'number')) { d.warnings.push(`zone "${z.label || z.id}" needs numeric x, y, w, h`); continue; }
    const zk = SF && z.kind ? d.kind(z.kind, false) : null;
    const zoneFill = () => (zk ? zk.fill : over(ink, 0.012, paper)), zoneStroke = () => (zk ? zk.stroke : over(ink, 0.1, paper));
    mark(blocks.zones, () => {
      const cell = d.node({ id: d.uid(z.id || 'zone_' + (z.label || '')), x: z.x, y: z.y, w: z.w, h: z.h, value: '', connectable: '0',
        style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: zoneFill(z), strokeColor: zoneStroke(z), strokeWidth: 0.8, container: '1', collapsible: '0', recursiveResize: '0' } });
      if (z.label) {
        const lw = up4(textWidth(String(z.label).toUpperCase(), 7, false, T.mono) + String(z.label).length * 1 + 14);
        d.node({ id: d.uid(cell.id + '_label'), x: 10, y: 4, w: lw, h: 12, value: mono(h(String(z.label).toUpperCase()), 7, soft), parent: cell.id, connectable: '0',
          style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.mono, fontSize: 7, fontColor: soft, letterSpacing: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 6, spacingRight: 0, part: '1' } });
      }
    });
  }

  // ---- cards
  for (const c of cards) {
    if (!c.id) { d.warnings.push('a card has no id'); continue; }
    if ([c.x, c.y, c.w, c.h].some((v) => typeof v !== 'number')) { d.warnings.push(`card "${c.id}" needs numeric x, y, w, h`); continue; }
    const role = SF ? sfRole(c) : ROLES[roleOf(c)];
    const iconR = SF && c.icon ? resolveIcon(c.icon) : null;
    if (SF && c.icon && !iconR) d.warnings.push(`icon not found: ${c.icon}`);
    const lines = Array.isArray(c.lines) ? c.lines : c.sub ? String(c.sub).split('\n') : [];
    const tag = iconR || c.tag === false || role.tag === false ? null : c.tag ? String(c.tag).toUpperCase() : null;
    // text block: name 12px bold, details 9px mono on a 16px pitch, centred on the box and pushed below the tag
    const blockH = 12 + 16 * lines.length;
    const natural = (c.h - blockH) / 2;
    const iconSide = iconR && !lines.length; // a one-line card: icon at the left, text centred
    const shift = tag || (iconR && !iconSide) ? Math.max(0, (iconR ? 31 : 27) - natural) : 0;
    let value = `<b>${h(c.label || c.id)}</b>`;
    for (const ln of lines) value += `<br>${mono(h(ln), 9, muted)}`;
    if (SF) {
      // icon + title on one row, details below; the whole block centred in the card both ways
      const title = String(c.label || c.id);
      const tw = Math.ceil(textWidth(title, 12, true, T.sans) * 1.04) + 2;
      const ICON = 22, GAP = 8, rowW = (iconR ? ICON + GAP : 0) + tw, rowH = iconR ? ICON : 16, SUB = 14;
      if (rowW > c.w - 12) d.warnings.push(`card "${c.id}": the title is wider than the card — widen it or shorten the title`);
      const bH = rowH + (lines.length ? 4 + SUB * lines.length : 0);
      const top = Math.round((c.h - bH) / 2), x0 = Math.round((c.w - rowW) / 2);
      mark(blocks.cards, () => {
        const cell = d.node({ id: d.uid(c.id), x: c.x, y: c.y, w: c.w, h: c.h, value: '', link: c.link, tooltip: c.tooltip || c.note,
          style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: role.fill, strokeColor: role.stroke, strokeWidth: role.w || 1, container: '1', collapsible: '0', recursiveResize: '0' } });
        cellOf.set(c.id, cell);
        box.set(c.id, { x: c.x, y: c.y, w: c.w, h: c.h });
        if (iconR) d.icon(iconR.key, x0, top, ICON, cell.id);
        d.node({ id: d.uid(cell.id + '_title'), x: x0 + (iconR ? ICON + GAP : 0), y: top, w: tw + 4, h: rowH, value: `<b>${h(title)}</b>`, parent: cell.id, connectable: '0',
          style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.sans, fontSize: 12, fontColor: ink, align: 'left', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } });
        lines.forEach((ln, i) => d.node({ id: d.uid(cell.id + '_sub'), x: 6, y: top + rowH + 4 + i * SUB, w: c.w - 12, h: SUB, value: mono(h(ln), 9, muted), parent: cell.id, connectable: '0',
          style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.mono, fontSize: 9, fontColor: muted, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } }));
      });
      continue;
    }
    mark(blocks.cards, () => {
      const cell = d.node({ id: d.uid(c.id), x: c.x, y: c.y, w: c.w, h: c.h, value, link: c.link, tooltip: c.tooltip || c.note,
        style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: role.fill, strokeColor: role.stroke, strokeWidth: role.w || 1, fontFamily: T.sans, fontSize: 12, fontColor: ink, align: 'center', verticalAlign: 'middle', spacingTop: Math.round(shift * 2), spacingLeft: iconSide ? 40 : 6, spacingRight: 6, container: '1', collapsible: '0', recursiveResize: '0' } });
      cellOf.set(c.id, cell);
      box.set(c.id, { x: c.x, y: c.y, w: c.w, h: c.h });
      if (iconR) d.icon(iconR.key, iconSide ? 12 : 8, iconSide ? Math.round((c.h - 22) / 2) : 8, 22, cell.id);
      if (tag) {
        const tw = tag.length <= 3 ? 28 : tag.length <= 5 ? 32 : 36;
        d.node({ id: d.uid(cell.id + '_tag'), x: 8, y: 8, w: tw, h: 12, value: mono(h(tag), 7, role.tagText), parent: cell.id, connectable: '0',
          style: { rounded: '1', arcSize: 2, absoluteArcSize: '1', fillColor: 'none', strokeColor: role.tagStroke, strokeWidth: 0.8, fontFamily: T.mono, fontSize: 7, fontColor: role.tagText, letterSpacing: 0.6, align: 'center', verticalAlign: 'middle', part: '1' } });
      }
    });
  }

  // ---- links: ports, routes, labels
  let links = [];
  for (const l of spec.links || []) {
    const a = box.get(l.from), b = box.get(l.to);
    if (!a || !b) { d.warnings.push(`link skipped — unknown id: ${!a ? l.from : l.to}`); continue; }
    links.push({ l, a, b, from: l.from, to: l.to });
  }
  const labelItems = [];
  if (GRID_MODE) {
    const titleRects = zones.filter((z) => typeof z.x === 'number' && z.label).map((z) => ({ x: z.x + 10, y: z.y + 4, w: up4(textWidth(String(z.label).toUpperCase(), 7, false, T.mono) + String(z.label).length + 14), h: 16 }));
    const side = (v) => (v ? String(v).trim()[0].toUpperCase() : undefined);
    const req = links.map((k, i) => ({ id: 'L' + i, from: k.from, to: k.to, exit: side(k.l.exit || k.l.fromSide), entry: side(k.l.entry || k.l.toSide), fromAt: k.l.fromAt, toAt: k.l.toAt, mid: k.l.mid, role: linkRoleOf(k.l) }));
    const zoneRects = zones.filter((z) => typeof z.x === 'number').map((z) => Object.assign({}, z, { members: new Set(cards.filter((c) => c.zone === z.id).map((c) => c.id)) }));
    const res = routeAll({ links: req, boxes: box, zones: zoneRects, titles: titleRects });
    for (const w of res.warnings) d.warnings.push(w);
    links.forEach((k, i) => { const r = res.routes.get('L' + i); if (!r) { k.skip = true; return; } Object.assign(k, { exit: r.exit, entry: r.entry, pts: r.pts, fromAt: r.fromAt, toAt: r.toAt, merge: r.merge || [], routed: true, rid: 'L' + i }); });
    links = links.filter((k) => !k.skip);
    k_titleRects = titleRects;
  }
  // sides: given, or the facing sides of the two boxes
  for (const k of links) {
    if (k.routed) continue;
    const { l, a, b } = k;
    const dx = (b.x + b.w / 2) - (a.x + a.w / 2), dy = (b.y + b.h / 2) - (a.y + a.h / 2);
    const facingX = b.x >= a.x + a.w || a.x >= b.x + b.w, facingY = b.y >= a.y + a.h || a.y >= b.y + b.h;
    const auto = facingX && (!facingY || Math.abs(dx) >= Math.abs(dy)) ? (dx >= 0 ? ['E', 'W'] : ['W', 'E']) : (dy >= 0 ? ['S', 'N'] : ['N', 'S']);
    k.exit = String(l.exit || l.fromSide || auto[0]).toUpperCase()[0];
    k.entry = String(l.entry || l.toSide || auto[1]).toUpperCase()[0];
  }
  // how many links use each side of each box (decides whose centre a straight line prefers, and the fan)
  const sideUse = new Map();
  const useKey = (id, side) => id + '|' + side;
  for (const k of links) { for (const [id, side, end] of [[k.from, k.exit, 'from'], [k.to, k.entry, 'to']]) { const key = useKey(id, side); if (!sideUse.has(key)) sideUse.set(key, []); sideUse.get(key).push({ k, end }); } }
  const along = (box1, side) => (horiz(side) ? { lo: box1.y, hi: box1.y + box1.h } : { lo: box1.x, hi: box1.x + box1.w });
  const centreOf = (box1, side) => (horiz(side) ? box1.y + box1.h / 2 : box1.x + box1.w / 2);
  for (const k of links) {
    if (k.routed) continue;
    const { l, a, b } = k;
    k.fromAt = l.fromAt; k.toAt = l.toAt;
    if (k.fromAt !== undefined || k.toAt !== undefined || OPP[k.exit] !== k.entry || horiz(k.exit) !== horiz(k.entry)) continue;
    // facing boxes that overlap: one shared centre line, so the connector runs straight
    const ra = along(a, k.exit), rb = along(b, k.entry);
    const lo = Math.max(ra.lo, rb.lo) + 8, hi = Math.min(ra.hi, rb.hi) - 8;
    if (lo > hi) continue;
    const na = sideUse.get(useKey(k.from, k.exit)).length, nb = sideUse.get(useKey(k.to, k.entry)).length;
    if (na > 1 && nb > 1) continue;
    const pref = nb < na ? centreOf(b, k.entry) : centreOf(a, k.exit);
    k.fromAt = k.toAt = Math.min(hi, Math.max(lo, snap4(pref)));
  }
  // two auto ports closer than 12px on one side: let the fan below place them instead
  for (const list of sideUse.values()) {
    const given = (it) => (it.end === 'from' ? it.k.l.fromAt : it.k.l.toAt) !== undefined;
    const at = (it) => (it.end === 'from' ? it.k.fromAt : it.k.toAt);
    const auto = list.filter((it) => !given(it) && at(it) !== undefined);
    if (auto.some((p) => auto.some((q) => p !== q && Math.abs(at(p) - at(q)) < 12))) for (const it of auto) { it.k.fromAt = it.k.l.fromAt; it.k.toAt = it.k.l.toAt; }
  }
  // fan: remaining free ports on a shared side are spread evenly, at least 12px apart
  const setAt = (it, v) => { if (it.end === 'from') it.k.fromAt = v; else it.k.toAt = v; };
  for (const [key, list] of sideUse) {
    const [id, side] = key.split('|');
    const bx = box.get(id), r = along(bx, side);
    const free = list.filter((it) => (it.end === 'from' ? it.k.fromAt : it.k.toAt) === undefined);
    if (!free.length) continue;
    if (free.length === 1 && list.length === 1) { setAt(free[0], snap4(centreOf(bx, side))); continue; }
    const other = (it) => { const ob = box.get(it.end === 'from' ? it.k.to : it.k.from); return horiz(side) ? ob.y + ob.h / 2 : ob.x + ob.w / 2; };
    free.sort((p, q) => other(p) - other(q));
    const n = free.length, pitch = Math.max(12, Math.min(32, Math.floor((r.hi - r.lo - 16) / n / 4) * 4));
    const mid = snap4((r.lo + r.hi) / 2);
    free.forEach((it, i) => setAt(it, snap4(mid + (i - (n - 1) / 2) * pitch)));
  }

  const port = (b, side, at) => {
    const lo = (horiz(side) ? b.y : b.x) + 8, hi = (horiz(side) ? b.y + b.h : b.x + b.w) - 8;
    const v = Math.min(hi, Math.max(lo, at));
    return side === 'E' ? { x: b.x + b.w, y: v } : side === 'W' ? { x: b.x, y: v } : side === 'S' ? { x: v, y: b.y + b.h } : { x: v, y: b.y };
  };
  for (const k of links) {
    const { l, a, b } = k;
    const p0 = port(a, k.exit, k.fromAt === undefined ? centreOf(a, k.exit) : k.fromAt), p1 = port(b, k.entry, k.toAt === undefined ? centreOf(b, k.entry) : k.toAt);
    let pts;
    const sameAxis = horiz(k.exit) === horiz(k.entry);
    if (k.routed) pts = k.pts;
    else if (OPP[k.exit] === k.entry) { // facing: straight, or a Z with its middle segment at `mid`
      if (horiz(k.exit)) {
        if (p0.y === p1.y) pts = [p0, p1];
        else { const m = l.mid !== undefined ? l.mid : snap4((p0.x + p1.x) / 2); pts = [p0, { x: m, y: p0.y }, { x: m, y: p1.y }, p1]; }
      } else if (p0.x === p1.x) pts = [p0, p1];
      else { const m = l.mid !== undefined ? l.mid : snap4((p0.y + p1.y) / 2); pts = [p0, { x: p0.x, y: m }, { x: p1.x, y: m }, p1]; }
    } else if (sameAxis) { // same side: a U with its middle segment at `mid` (a lane outside both boxes)
      if (horiz(k.exit)) {
        const m = l.mid !== undefined ? l.mid : k.exit === 'E' ? Math.max(a.x + a.w, b.x + b.w) + 24 : Math.min(a.x, b.x) - 24;
        pts = [p0, { x: m, y: p0.y }, { x: m, y: p1.y }, p1];
      } else {
        const m = l.mid !== undefined ? l.mid : k.exit === 'S' ? Math.max(a.y + a.h, b.y + b.h) + 24 : Math.min(a.y, b.y) - 24;
        pts = [p0, { x: p0.x, y: m }, { x: p1.x, y: m }, p1];
      }
    } else if (horiz(k.exit)) pts = [p0, { x: p1.x, y: p0.y }, p1]; // an L
    else pts = [p0, { x: p0.x, y: p1.y }, p1];
    // drop doubled points
    pts = pts.filter((p, i) => !i || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
    k.pts = pts;
    const sty = LINKS[linkRoleOf(l)];
    usedLinkRoles.add(linkRoleOf(l));
    const fr = (bx, p) => ({ fx: (p.x - bx.x) / bx.w, fy: (p.y - bx.y) / bx.h });
    mark(blocks.edges, () => {
      d.edge({ id: d.uid(`e_${l.from}_${l.to}`), source: cellOf.get(l.from).id, target: cellOf.get(l.to).id, value: '', points: pts.slice(1, -1),
        exit: Object.assign({ side: k.exit }, fr(a, pts[0])), entry: Object.assign({ side: k.entry }, fr(b, pts[pts.length - 1])), tooltip: l.tooltip,
        style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', rounded: '1', arcSize: 16, strokeColor: sty.stroke, strokeWidth: sty.w, endArrow: 'block', endFill: '1', endSize: 5 }, sty.dash ? { dashed: '1', dashPattern: sty.dash } : {}) });
    });
    // labels
    const texts = Array.isArray(l.labels) ? l.labels : [{ text: SF ? l.label : [l.step, l.label].filter((v) => v !== undefined && v !== '').join(' '), t: l.labelT }];
    if (k.routed) { for (const lb of texts) { const text = String(lb.text || ''); if (text) labelItems.push({ id: k.rid, key: k.rid + '#' + labelItems.length, text, w: up4(textWidth(text, 9, false, T.sans) * 1.04 + 8), h: 12, color: sty.stroke, l }); } continue; }
    for (const lb of texts) {
      let text = String(lb.text || '');
      if (!SF) text = text.toUpperCase();
      if (!text) continue;
      const lw = SF ? up4(textWidth(text, 9, false, T.sans) * 1.04 + 8) : up4(text.length * 5.44 + 8);
      // segment: the longest straight run (labels need room clear of the corners), or the one asked for
      const segs = [];
      for (let i = 1; i < pts.length; i++) segs.push({ a: pts[i - 1], b: pts[i], len: Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y) });
      let si = lb.seg !== undefined ? lb.seg : segs.reduce((best, s, i) => (s.len > segs[best].len ? i : best), 0);
      const s = segs[Math.min(si, segs.length - 1)];
      const t = lb.t !== undefined && lb.t !== null ? lb.t : 0.5;
      const cx = s.a.x + (s.b.x - s.a.x) * t, cy = s.a.y + (s.b.y - s.a.y) * t;
      const isH = s.a.y === s.b.y;
      const side = String(lb.side || l.labelSide || (isH ? 'above' : 'right'));
      let mx, my;
      if (isH) { mx = cx - lw / 2; my = side === 'below' ? cy + 6 : cy - 18; } else { mx = side === 'left' ? cx - 8 - lw : cx + 8; my = cy - 6; }
      mx = snap4(mx); my = Math.round(my);
      const color = sty.stroke;
      mark(blocks.labels, () => {
        if (SF) d.node({ id: d.uid(`lbl_${l.from}_${l.to}`), x: mx, y: my, w: lw, h: 12, value: h(text), connectable: '0',
          style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.sans, fontSize: 9, fontColor: color, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, whiteSpace: undefined } });
        else d.node({ id: d.uid(`lbl_${l.from}_${l.to}`), x: mx, y: my, w: lw, h: 12, value: mono(h(text), 8, color), connectable: '0',
          style: { rounded: '1', arcSize: 2, absoluteArcSize: '1', fillColor: paper, strokeColor: 'none', fontFamily: T.mono, fontSize: 8, fontColor: color, letterSpacing: 0.64, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0 } });
      });
    }
  }

  if (GRID_MODE) {
    const routes = new Map(links.map((k) => [k.rid, { pts: k.pts }]));
    const spots = placeLabels({ items: labelItems, routes, boxes: box, titles: k_titleRects, zones: zones.filter((z) => typeof z.x === 'number') });
    for (const it of labelItems) {
      const b = spots.get(it.key);
      if (!b) { d.warnings.push(`no free spot for the label "${it.text}"; shorten it or give the link more room`); continue; }
      it.box = b;
      mark(blocks.labels, () => { d.node({ id: d.uid(`lbl_${it.l.from}_${it.l.to}`), x: b.x, y: b.y, w: b.w, h: b.h, value: h(it.text), connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.sans, fontSize: 9, fontColor: it.color, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, whiteSpace: undefined } }); });
    }
    for (const msg of checkGeometry({ links, boxes: box, labels: labelItems.filter((x) => x.box), zones: zones.filter((z) => typeof z.x === 'number'), titles: k_titleRects })) d.warnings.push(msg);
  }

  // ---- legend (under the diagram)
  const headerKey = SF && spec.title && spec.header !== false && spec.header !== 'title' && spec.header !== 'banner';
  const items = !headerKey && Array.isArray(spec.legend) ? spec.legend : [];
  if (SF) {
    const LABELS = Object.assign({ main: 'Main journey', api: 'API / SSO', data: 'Data feed / read', dashed: 'Write-back / async', focal: 'Hub / focal system' }, spec.lineLabels || {});
    if (cards.some((c) => roleOf(c) === 'focal')) { const k = d.kind('salesforce', false); d.legendExtra.push({ swatch: { style: { fillColor: over(k.strong || k.stroke, 0.08, '#ffffff'), strokeColor: k.strong || k.stroke, strokeWidth: 1.6 } }, label: LABELS.focal }); }
    for (const r of ['main', 'api', 'data', 'dashed']) if (usedLinkRoles.has(r)) { const sty = LINKS[r]; d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: sty.stroke, strokeWidth: sty.w, endArrow: 'block', endFill: '1', endSize: 5 }, sty.dash ? { dashed: '1', dashPattern: sty.dash } : {}), label: LABELS[r] }); }
  }
  if (items.length) {
    let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of [...box.values(), ...zones.filter((z) => typeof z.x === 'number')]) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); }
    for (const k of links) for (const p of k.pts) { x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const ly = y1 + 40;
    mark(blocks.legend, () => {
      d.edge({ id: d.uid('legend_rule'), value: '', sourcePoint: { x: x0, y: ly }, targetPoint: { x: x1, y: ly }, style: { endArrow: 'none', strokeColor: over(ink, 0.1, paper), strokeWidth: 0.8, rounded: '0' } });
      d.text(x0, ly + 8, 80, 12, mono('LEGEND', 8, muted), { fontFamily: T.mono, fontSize: 8, fontColor: muted, letterSpacing: 1.44, align: 'left', whiteSpace: undefined }, '1');
      let x = x0;
      for (const it of items) {
        const label = String(it.label || '');
        const tw = textWidth(label, 8.5, false, T.sans);
        if (it.line) {
          const sty = LINKS[LINKS[it.line] ? it.line : LINK_ALIAS[it.line] || 'data'];
          d.edge({ id: d.uid('legend_line'), value: '', sourcePoint: { x, y: ly + 33 }, targetPoint: { x: x + 28, y: ly + 33 }, style: Object.assign({ strokeColor: sty.stroke, strokeWidth: sty.w, endArrow: 'block', endFill: '1', endSize: 4, rounded: '0' }, sty.dash ? { dashed: '1', dashPattern: sty.dash } : {}) });
          d.text(x + 36, ly + 27, tw + 8, 12, h(label), { fontFamily: T.sans, fontSize: 8.5, fontColor: muted, align: 'left', whiteSpace: undefined, spacingLeft: 0 }, '1');
          x += 36 + tw + 40;
        } else {
          const role = ROLES[ROLES[it.role] ? it.role : ROLE_ALIAS[it.role] || 'card'];
          d.node({ id: d.uid('legend_sw'), x, y: ly + 28, w: 14, h: 10, value: '', connectable: '0', style: { rounded: '1', arcSize: 2, absoluteArcSize: '1', fillColor: role.fill, strokeColor: role.stroke, strokeWidth: 1 } });
          d.text(x + 20, ly + 27, tw + 8, 12, h(label), { fontFamily: T.sans, fontSize: 8.5, fontColor: muted, align: 'left', whiteSpace: undefined, spacingLeft: 0 }, '1');
          x += 20 + tw + 40;
        }
      }
    });
  }

  d.cells = [...blocks.zones, ...blocks.edges, ...blocks.labels, ...blocks.cards, ...blocks.legend];
  d.spec = Object.assign({}, d.spec, headerKey ? { legend: undefined } : { legend: false });
  return [finishPage(d)];
}

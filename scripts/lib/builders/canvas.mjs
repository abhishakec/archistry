// canvas.mjs — grid architecture diagrams (layout "canvas"): the golden look.
// The author places zones and cards on a coarse grid (zone, col, row, rows); grid.mjs turns that into coordinates, canvas-route.mjs
// routes every connector (right angles, r=8 corners, ports at the centre of a side or fanned >= 12px apart (never merged), outer
// lanes for long returns), canvas-check.mjs gates the result and this file draws it with the shared card helpers.
// Spec:
//   { layout: "canvas", zones: [{ id, label, kind, rows?, pad?, padRight? }],
//     cards: [{ id, zone, col, row, rows?, label, lines?, icon, kind?, role?, status?, badge?, w?, h? }],
//     links: [{ from, to, label, role?: data | main | api | dashed, exit?, entry?, fromAt?, toAt?, mid? }],
//     lineLabels: { main: "Main journey", ... }, columnGaps: { "<col>": px } }
import { Diagram, finishPage, h, drawCard, resolveIcon, mixHex } from '../dsl.mjs';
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
const STATUS = {
  new: { kind: 'salesforce', badge: 'NEW', label: 'New' },
  keep: { kind: 'success', badge: 'KEEP', label: 'Keep' },
  retire: { kind: 'danger', badge: 'RETIRE', label: 'Retire' },
  gap: { kind: 'warning', badge: 'GAP', label: 'Gap' },
};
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
  const T = d.skin, ink = d.ink;
  const LINKS = {
    main: { stroke: T.accent, w: 1.4 }, api: { stroke: T.link, w: 1.2 }, data: { stroke: ink.line, w: 1.2 }, dashed: { stroke: ink.line, w: 1, dash: '4 3' },
  };
  const roleOf = (c) => { const r = String(c.role || 'card').toLowerCase(); return ROLES.has(r) ? r : ROLE_ALIAS[r] || 'card'; };
  const linkRoleOf = (l) => { const r = String(l.role || 'data').toLowerCase(); return LINKS[r] ? r : LINK_ALIAS[r] || 'data'; };
  const usedLinkRoles = new Set();
  const mono = (t, size, color) => `<font style="font-family:${T.mono};font-size:${size}px" color="${color}">${t}</font>`;
  const titleRect = (z) => ({ x: z.x + 10, y: z.y + 4, w: up4(textWidth(String(z.label).toUpperCase(), 7, false, T.mono) + String(z.label).length + 14), h: 16 });

  if (!(spec.cards || []).length) throw new Error('layout "canvas" needs "cards": [{ id, zone, col, row, label }]');
  const links0 = spec.links || [];
  // terminals (start / end) are small rounded pills; decisions are plain cards that carry a branch icon (the question is the label)
  const sized = spec.cards.map((c) => { const r = String(c.role || '').toLowerCase(); if (r === 'terminal') return Object.assign({ h: 32, w: Math.max(96, up4(textWidth(String(c.label || c.id), 12, true, T.sans) * 1.04 + (c.icon ? 30 : 0) + 40)) }, c); if (r === 'decision' && !c.icon) return Object.assign({}, c, { icon: 'generic/git_branch' }); return c; });
  const g = layoutGrid({ zones: spec.zones || [], cards: autoPlace({ maxCols: spec.flowSpec ? 7 : 3, zones: spec.zones || [], cards: sized, links: links0 }), links: links0, T, columnGaps: spec.columnGaps || {}, fitSpans: sized.some((c) => /^(terminal|decision)$/i.test(c.role || '')) });
  const zones = g.zones.filter((z) => typeof z.x === 'number'), cards = g.cards;
  for (const w of g.warnings) d.warnings.push(w);

  // A connector that is alone on its side starts at that side's centre. Where two such cards face each other a little off
  // level, the connector would jog; move the smaller card onto the other's centre line so it runs straight (kept only when
  // the layout scores better: fewer bends and warnings).
  const zoneRects = () => zones.map((z) => Object.assign({}, z, { members: new Set(cards.filter((c) => c.zone === z.id).map((c) => c.id)) }));
  const trial = () => {
    const bx = new Map(cards.map((c) => [c.id, { x: c.x, y: c.y, w: c.w, h: c.h }]));
    const lk = links0.filter((l) => bx.has(l.from) && bx.has(l.to)).map((l, i) => ({ id: 'T' + i, from: l.from, to: l.to, exit: l.exit ? String(l.exit)[0].toUpperCase() : undefined, entry: l.entry ? String(l.entry)[0].toUpperCase() : undefined, fromAt: l.fromAt, toAt: l.toAt, mid: l.mid }));
    return { res: routeAll({ links: lk, boxes: bx, zones: zoneRects(), titles: zones.filter((z) => z.label).map(titleRect) }), lk };
  };
  const score = (res) => { let n = res.warnings.length * 6; for (const r of res.routes.values()) n += r.pts.length - 2; return n; };
  // House rule: stacked cards are evenly spaced (the hand-drawn look). In each zone column, a run of three or more cards
  // that are not held level with a partner (a connector alone on both of its sides) gets equal gaps between them; the
  // run's first top and last bottom stay put. Kept only when the routing scores no worse.
  {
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
  for (let round = 0; round < 3; round++) {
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
    const top = Math.min(...m.map((c) => c.y)) - 36, bottom = Math.max(...m.map((c) => c.y + c.h)) + 16;
    if (top < z.y) { z.h += z.y - top; z.y = top; }
    if (bottom > z.y + z.h) z.h = bottom - z.y;
  }

  const box = new Map(), cellOf = new Map();
  const blocks = { zones: [], cards: [], edges: [], labels: [] };
  const mark = (arr, fn) => { const a = d.cells.length; fn(); arr.push(...d.cells.splice(a)); };

  // ---- zones: a soft wash of the kind with a light hairline and a mono title
  for (const z of zones) {
    const zk = d.kind(z.kind || 'neutral', false);
    mark(blocks.zones, () => {
      const cell = d.node({ id: d.uid(z.id || 'zone_' + (z.label || '')), x: z.x, y: z.y, w: z.w, h: z.h, value: '', connectable: '0',
        style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: zk.fill, strokeColor: zk.stroke, strokeWidth: 0.8, container: '1', collapsible: '0', recursiveResize: '0' } });
      if (z.label) {
        const lw = up4(textWidth(String(z.label).toUpperCase(), 7, false, T.mono) + String(z.label).length + 14);
        d.node({ id: d.uid(cell.id + '_label'), x: 10, y: 4, w: lw, h: 12, value: mono(h(String(z.label).toUpperCase()), 7, T.soft), parent: cell.id, connectable: '0',
          style: { fillColor: 'none', strokeColor: 'none', fontFamily: T.mono, fontSize: 7, fontColor: T.soft, letterSpacing: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 6, spacingRight: 0, part: '1' } });
      }
    });
  }

  // ---- cards (shared helpers: the same drawing every golden engine uses)
  const statusSeen = new Map();
  const plainKinds = new Set(zones.map((z) => z.kind && d.palette.kindKey(z.kind)).filter(Boolean));
  for (const c of cards) {
    if (!c.id) { d.warnings.push('a card has no id'); continue; }
    const role = roleOf(c), st = c.status ? STATUS[String(c.status).toLowerCase()] : null;
    if (c.status && !st) d.warnings.push(`card "${c.id}": unknown status "${c.status}" (use new, keep, retire or gap)`);
    const kind = c.kind || (st ? st.kind : DEFAULT_KIND[role]);
    if (st) statusSeen.set(String(c.status).toLowerCase(), st); else plainKinds.add(d.palette.kindKey(kind));
    const spec1 = Object.assign({}, c, { role: role === 'terminal' ? 'channel' : role === 'decision' ? 'card' : role, kind }, st ? { badge: c.badge === undefined ? st.badge : c.badge, badgeKind: c.badgeKind || kind } : {});
    if (c.icon && !resolveIcon(c.icon)) d.warnings.push(`icon not found: ${c.icon}`);
    const tw = Math.ceil(textWidth(String(c.label || c.id), 12, true, T.sans) * 1.04) + 2;
    if ((c.icon ? 30 : 0) + tw > c.w - 12) d.warnings.push(`card "${c.id}": the title is wider than the card — widen it or shorten the title`);
    mark(blocks.cards, () => { cellOf.set(c.id, drawCard(d, spec1, { x: c.x, y: c.y, w: c.w, h: c.h }, '1', role === 'terminal' ? { style: { arcSize: Math.round(c.h / 2) } } : {})); });
    box.set(c.id, { x: c.x, y: c.y, w: c.w, h: c.h });
  }

  // ---- links: routes, then labels
  const links = [];
  for (const l of links0) {
    if (!box.has(l.from) || !box.has(l.to)) { d.warnings.push(`link skipped — unknown id: ${box.has(l.from) ? l.to : l.from}`); continue; }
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

  // ---- key entries (the header card draws the key): hub swatch, status swatches, line styles
  const LABELS = Object.assign({ main: 'Main journey', api: 'API / SSO', data: 'Data feed / read', dashed: 'Write-back / async', focal: 'Hub / focal system' }, spec.lineLabels || {});
  if (cards.some((c) => roleOf(c) === 'focal')) { const k = d.kind('salesforce', false); d.legendExtra.push({ swatch: { style: { fillColor: mixHex(k.strong || k.stroke, 0.08), strokeColor: k.strong || k.stroke, strokeWidth: 1.6 } }, label: LABELS.focal }); }
  for (const [key, st] of statusSeen) {
    const k = d.kind(st.kind, false), kk = d.palette.kindKey(st.kind);
    if (!plainKinds.has(kk)) d.usedKinds.delete(kk); // a status colour is keyed by its status name, not its kind
    d.legendExtra.push({ swatch: { style: { fillColor: k.fill, strokeColor: k.strong || k.stroke, strokeWidth: 1.2 } }, label: (spec.statusLabels && spec.statusLabels[key]) || st.label });
  }
  for (const r of ['main', 'api', 'data', 'dashed']) if (usedLinkRoles.has(r)) { const sty = LINKS[r]; d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: sty.stroke, strokeWidth: sty.w, endArrow: 'block', endFill: '1', endSize: 5 }, sty.dash ? { dashed: '1', dashPattern: sty.dash } : {}), label: LABELS[r] }); }

  d.cells = [...blocks.zones, ...blocks.edges, ...blocks.labels, ...blocks.cards];
  d.spec = Object.assign({}, d.spec, { legend: undefined });
  return [finishPage(d)];
}

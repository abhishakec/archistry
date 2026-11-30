// flow.mjs — ranked flows with optional swimlanes, drawn in the golden look.
// Powers: business-process (BPMN-style swimlanes), flowchart, decision-tree, state-lifecycle, approval flows,
// devops-pipeline, branching-strategy, flow-logic, and the Agent Instruction Diagram (UPN-style).
import { Diagram, finishPage, measureCard, drawCard, cardLabel, measure, h, small, up20, snap10, clamp, textWidth, wrapPlain, resolveIcon } from '../dsl.mjs';

const ACCENT = '#c2410c', LINK = '#0176d3';
const UPN_KINDS = { instruction: { color: 'ai', res: 'AI Agent', icon: 'standard/agent_astro' }, action: { color: 'salesforce', res: 'Action', icon: 'standard/flow' }, prompt: { color: 'data', res: 'Prompt Template', icon: 'standard/prompt_builder' }, handoff: { color: 'warning', res: 'Human handoff', icon: 'utility/user' } };
const DEFAULT_ICON = { user: 'utility/user', ai: 'standard/agent_astro', data: 'utility/database', document: 'standard/document', subprocess: 'standard/flow' };
const LANE_TITLE = 20;
const NL = String.fromCharCode(10);

// the card a node draws as (task family, states, stores, documents, agent steps)
function cardSpec(n) {
  const k = n.kind || 'task';
  if (UPN_KINDS[k]) {
    const u = UPN_KINDS[k];
    let res = n.resource || u.res;
    if (!/:/.test(res) && n.resource && k !== 'instruction') res = `${u.res}: ${res}`;
    let ic = u.icon;
    if (k === 'action' && /apex/i.test(res)) ic = 'standard/apex';
    if (k === 'action' && /api|mule|http|rest/i.test(res)) ic = 'utility/integration';
    return Object.assign({}, n, { kind: n.color || u.color, icon: n.icon || ic, lines: [res].concat(n.lines || (n.sub ? String(n.sub).split(NL) : [])), badge: n.number !== undefined ? String(n.number) : undefined, role: 'card' });
  }
  const dflt = { system: 'salesforce', service: 'salesforce', script: 'salesforce', ai: 'ai', manual: 'external', user: 'user', state: 'salesforce', subprocess: 'salesforce', data: 'data', document: 'neutral' }[k] || 'salesforce';
  return Object.assign({}, n, { kind: n.color || dflt, icon: n.icon || DEFAULT_ICON[k], role: k === 'data' ? 'store' : k === 'manual' ? 'external' : n.role || 'card' });
}

function sizeNode(d, n) {
  const k = n.kind || 'task';
  const label = n.label || '';
  if (k === 'start' || k === 'end') {
    if (!label) return { w: 28, h: 28 };
    const w = clamp(up20(textWidth(label, 12, false, d.skin.sans) + 40), 80, 180);
    const m = measure(h(label), { fontSize: 12 }, w - 24);
    return { w, h: Math.max(32, up20(m.h + 12)) };
  }
  if (k === 'gateway' || k === 'decision') {
    if (label.length <= 2) return { w: 48, h: 48 };
    for (const [w, hh] of [[128, 72], [168, 88], [208, 108], [248, 128], [288, 148]]) {
      const m = measure(h(label), { fontSize: 12 }, w * 0.52);
      if (m.h <= hh * 0.46 || w === 288) return { w, h: hh };
    }
  }
  if (k === 'event') return { w: 56, h: 56 };
  if (k === 'commit') return { w: 16, h: 16 };
  if (k === 'note') { const m = measure(h(label), { fontSize: 11 }, 150); return { w: 180, h: Math.max(48, up20(m.h + 20)) }; }
  const c = cardSpec(n);
  const o = UPN_KINDS[k] ? { minW: n.width ? up20(n.width) : 200, maxW: n.width ? up20(n.width) : 220, minH: 56 } : { minW: 160, maxW: 280, minH: 48 };
  const sz = measureCard(d, c, o);
  const icon = c.icon && resolveIcon(c.icon) ? 30 : 8;
  const tw = textWidth(String(c.label || c.id || ''), 12, true, d.skin.sans) * 1.04 + (c.icon && resolveIcon(c.icon) ? 30 : 0);
  if (tw > sz.w - 12) { const m = measure(cardLabel(d, c), { fontSize: 12 }, sz.w - 8 - icon); sz.h = Math.max(sz.h, Math.ceil((m.h + 18) / 4) * 4); }
  return sz;
}

function drawNode(d, n, box, parent) {
  const k = n.kind || 'task';
  const col = n.color ? d.kind(n.color) : null;
  const id = d.uid(n.id);
  const base = { fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 12, strokeWidth: 1.2 };
  const mk = (style, value) => d.node({ id, x: box.x, y: box.y, w: box.w, h: box.h, value: value === undefined ? h(n.label || '') : value, parent, style: Object.assign({}, base, style, n.style || {}), link: n.link, tooltip: n.tooltip || n.note });
  const rnd = { rounded: '1', arcSize: 100, absoluteArcSize: '1' };
  if (k === 'start') { const c = col || d.kind('success'); return mk(Object.assign({}, rnd, { fillColor: c.fill, strokeColor: c.strong || c.stroke }), n.label ? h(n.label) : ''); }
  if (k === 'end') { const c = col || { fill: d.ink.muted, strong: d.ink.text }; return mk(Object.assign({}, rnd, { fillColor: c.fill, strokeColor: c.strong || c.stroke, strokeWidth: 1.6 }), n.label ? h(n.label) : ''); }
  if (k === 'gateway' || k === 'decision') { const c = col || d.kind('warning'); const small2 = (n.label || '').length <= 2; return mk({ rhombus: '', fillColor: '#ffffff', strokeColor: c.strong || c.stroke, fontSize: small2 ? 14 : 12, fontStyle: small2 ? 1 : 0 }); }
  if (k === 'event') { const c = col || d.kind('purple'); return mk({ shape: 'doubleEllipse', perimeter: 'ellipsePerimeter', fillColor: '#ffffff', strokeColor: c.strong || c.stroke, fontSize: 10 }); }
  if (k === 'commit') { const c = col || d.kind('salesforce'); return mk({ ellipse: '', fillColor: c.strong || c.stroke, strokeColor: c.strong || c.stroke, noLabel: '1' }, ''); }
  if (k === 'note') { const c = d.kind('warning', false); return mk({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: c.fill, strokeColor: c.stroke, strokeWidth: 1, fontSize: 11, fontColor: d.ink.sub, align: 'left', spacingLeft: 8, spacingRight: 8 }); }
  return drawCard(d, Object.assign(cardSpec(n), { id: n.id }), box, parent, {});
}

// golden connector labels: 6px above a horizontal segment, 8px beside a vertical one (draw.io centres them on the line)
function placeLabelsAbove(d, made) {
  const byId = new Map(d.cells.map((c) => [c.id, c]));
  for (const e of made) {
    if (!e.value || !byId.get(e.source) || !byId.get(e.target)) continue;
    const st = e.style, A = d.abs(byId.get(e.source)), B = d.abs(byId.get(e.target));
    if (st.exitX === undefined || st.entryX === undefined) continue;
    const path = [{ x: A.x + st.exitX * A.w + (st.exitDx || 0), y: A.y + st.exitY * A.h + (st.exitDy || 0) }, ...(e.geo.points || []), { x: B.x + st.entryX * B.w + (st.entryDx || 0), y: B.y + st.entryY * B.h + (st.entryDy || 0) }];
    let total = 0; const segs = [];
    for (let i = 0; i + 1 < path.length; i++) { const l = Math.abs(path[i + 1].x - path[i].x) + Math.abs(path[i + 1].y - path[i].y); segs.push(l); total += l; }
    let at = ((e.geo.x + 1) / 2) * total, k = 0;
    while (k < segs.length - 1 && at > segs[k]) { at -= segs[k]; k++; }
    const horiz = Math.abs(path[k + 1].y - path[k].y) <= Math.abs(path[k + 1].x - path[k].x);
    const lines = String(e.value).split('<br>');
    const lw = Math.max(...lines.map((t) => textWidth(t.replace(/<[^>]*>/g, ''), 9, false, d.skin.sans)));
    e.geo.offset = horiz ? { x: 0, y: -(5 + lines.length * 6) } : { x: Math.round(lw / 2) + 8, y: 0 };
  }
}

/** Lays out and draws a flow into diagram d. Returns { cells: Map(id->cell) }. */
export function drawFlow(d, spec, opts = {}) {
  const LR = (spec.direction || opts.direction || 'LR').toUpperCase() !== 'TB';
  const lanes = (spec.lanes || []).map((l) => (typeof l === 'string' ? { id: l, label: l } : l));
  const laneIds = new Set(lanes.map((l) => l.id));
  const nodes = (spec.nodes || []).map((n) => Object.assign({}, n));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = (spec.edges || []).map((e) => Object.assign({}, e));
  // implicit terminals
  for (const e of edges) for (const end of ['from', 'to']) {
    const id = e[end];
    if (!byId.has(id) && (id === 'start' || id === 'end')) { const n = { id, kind: id, label: '' }; if (lanes.length) n.lane = (byId.get(end === 'from' ? e.to : e.from) || {}).lane; byId.set(id, n); if (id === 'start') nodes.unshift(n); else nodes.push(n); }
  }
  if (!nodes.length) throw new Error('flow spec has no nodes');
  for (const e of edges) { if (!byId.has(e.from)) throw new Error(`edge refers to unknown node "${e.from}"`); if (!byId.has(e.to)) throw new Error(`edge refers to unknown node "${e.to}"`); }
  for (const n of nodes) { if (!n.id) throw new Error('every flow node needs an id'); if (lanes.length && !laneIds.has(n.lane)) n.lane = lanes[0].id; Object.assign(n, { _s: sizeNode(d, n) }); }

  // ---- ranks (longest path over forward edges)
  const out = new Map(nodes.map((n) => [n.id, []]));
  const layoutEdges = edges.filter((e) => e.kind !== 'note' && e.layout !== false && e.from !== e.to);
  for (const e of layoutEdges) out.get(e.from).push(e);
  const state = new Map(), back = new Set();
  const dfs = (u) => { state.set(u, 1); for (const e of out.get(u)) { const s = state.get(e.to); if (s === 1) back.add(e); else if (!s) dfs(e.to); } state.set(u, 2); };
  const indeg0 = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of layoutEdges) indeg0.set(e.to, indeg0.get(e.to) + 1);
  for (const n of nodes) if (!indeg0.get(n.id) && !state.get(n.id)) dfs(n.id);
  for (const n of nodes) if (!state.get(n.id)) dfs(n.id);
  const fwd = layoutEdges.filter((e) => !back.has(e));
  const indeg = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of fwd) indeg.set(e.to, indeg.get(e.to) + 1);
  const rank = new Map();
  const queue = nodes.filter((n) => !indeg.get(n.id)).map((n) => n.id);
  for (const id of queue) rank.set(id, byId.get(id).rank !== undefined ? byId.get(id).rank : 0);
  while (queue.length) {
    const u = queue.shift();
    for (const e of out.get(u)) {
      if (back.has(e)) continue;
      const r = Math.max(rank.get(e.to) || 0, rank.get(u) + (e.sameRank ? 0 : 1), byId.get(e.to).rank !== undefined ? byId.get(e.to).rank : 0);
      rank.set(e.to, r);
      indeg.set(e.to, indeg.get(e.to) - 1);
      if (!indeg.get(e.to)) queue.push(e.to);
    }
  }
  for (const n of nodes) { n._r = rank.get(n.id) || 0; }
  // notes sit in the rank of the node they annotate
  for (const e of edges) if (e.kind === 'note') { const a = byId.get(e.from), b = byId.get(e.to); const note = a.kind === 'note' ? a : b, other = a.kind === 'note' ? b : a; if (note.rank === undefined) note._r = other._r; if (lanes.length && !note.lane) note.lane = other.lane; }
  const maxRank = Math.max(...nodes.map((n) => n._r));
  const wrap = !lanes.length && spec.wrap > 0 ? spec.wrap : 0;
  const colOf = (r) => (wrap ? r % wrap : r), bandOf = (r) => (wrap ? Math.floor(r / wrap) : 0);
  const nCols = wrap ? Math.min(wrap, maxRank + 1) : maxRank + 1;
  const mainSize = (n) => (LR ? n._s.w : n._s.h), crossSize = (n) => (LR ? n._s.h : n._s.w);

  // ---- main axis
  const colMain = new Array(nCols).fill(0);
  for (const n of nodes) colMain[colOf(n._r)] = Math.max(colMain[colOf(n._r)], mainSize(n));
  const gapAfter = new Array(nCols).fill(spec.gap || 64);
  for (const e of fwd) {
    if (!e.label) continue;
    const lines = wrapPlain(e.label, 150, 9);
    e._lines = lines;
    const lw = Math.max(...lines.map((t) => textWidth(t, 9, false, d.skin.sans))), lh = lines.length * 11;
    const a = byId.get(e.from), b = byId.get(e.to);
    if (b._r <= a._r) continue;
    const need = LR ? up20(lw + 36) : up20(lh + 36);
    for (let r = a._r; r < b._r; r++) { const c = colOf(r); if (b._r - a._r === 1 || r === a._r) gapAfter[c] = Math.max(gapAfter[c], need); }
  }
  for (const e of edges) if (e.label && !e._lines) e._lines = wrapPlain(e.label, 150, 9);
  const colPos = [];
  let acc = 0;
  for (let c = 0; c < nCols; c++) { colPos.push(acc); acc += colMain[c] + gapAfter[c]; }
  const mainTotal = acc - gapAfter[nCols - 1];

  // ---- cross axis
  const sep = spec.spacing || (LR ? 24 : 40);
  const pos = new Map(); // id -> {m, c} top-left in abstract axes
  const laneBox = new Map();
  if (lanes.length) {
    let off = 0;
    for (const L of lanes) {
      const stacks = new Map();
      for (const n of nodes) if (n.lane === L.id) { if (!stacks.has(n._r)) stacks.set(n._r, []); stacks.get(n._r).push(n); }
      let maxStack = 0;
      for (const st of stacks.values()) maxStack = Math.max(maxStack, st.reduce((s, n) => s + crossSize(n), 0) + sep * (st.length - 1));
      const size = Math.max(L.size || 0, up20(maxStack + 44 + (LR ? LANE_TITLE : 0)), 88);
      for (const [r, st] of stacks) {
        const total = st.reduce((s, n) => s + crossSize(n), 0) + sep * (st.length - 1);
        let c = off + (LR ? LANE_TITLE : 0) + snap10((size - (LR ? LANE_TITLE : 0) - total) / 2);
        for (const n of st) { pos.set(n.id, { m: colPos[r] + snap10((colMain[r] - mainSize(n)) / 2), c }); c += crossSize(n) + sep; }
      }
      laneBox.set(L.id, { off, size });
      off += size + 10;
    }
  } else {
    const preds = new Map(nodes.map((n) => [n.id, []]));
    for (const e of fwd) preds.get(e.to).push(e.from);
    let bandOff = 0;
    const nBands = bandOf(maxRank) + 1;
    for (let b = 0; b < nBands; b++) {
      let lo = Infinity, hi = -Infinity;
      const placedBand = [];
      for (let r = b * (wrap || maxRank + 1); r <= Math.min(maxRank, (b + 1) * (wrap || maxRank + 1) - 1); r++) {
        const col = nodes.filter((n) => n._r === r);
        if (!col.length) continue;
        for (const n of col) {
          const ps = preds.get(n.id).map((p) => pos.get(p)).filter((p, i) => p && bandOf(byId.get(preds.get(n.id)[i])._r) === b);
          n._want = ps.length ? ps.reduce((s, p) => s + p._center, 0) / ps.length : null;
        }
        const anyWant = col.some((n) => n._want !== null);
        col.forEach((n, i) => { if (n._want === null) n._want = anyWant ? 0 : 0; n._i = i; });
        col.sort((p, q) => (p._want - q._want) || (p._i - q._i));
        const cs = [];
        let prevEnd = -Infinity;
        for (const n of col) { let c = n._want - crossSize(n) / 2; if (c < prevEnd + sep) c = prevEnd + sep; cs.push(c); prevEnd = c + crossSize(n); }
        let shift = 0;
        col.forEach((n, i) => { shift += cs[i] + crossSize(n) / 2 - n._want; });
        shift /= col.length;
        col.forEach((n, i) => {
          const c = snap10(cs[i] - shift);
          const p = { m: colPos[colOf(r)] + snap10((colMain[colOf(r)] - mainSize(n)) / 2), c, _center: c + crossSize(n) / 2 };
          pos.set(n.id, p); placedBand.push([n, p]);
          lo = Math.min(lo, c); hi = Math.max(hi, c + crossSize(n));
        });
      }
      for (const [, p] of placedBand) { p.c = p.c - lo + bandOff; p._center = p._center - lo + bandOff; }
      bandOff += hi - lo + (spec.bandGap || 100);
    }
  }

  // ---- draw
  const cells = new Map();
  const laneCells = new Map();
  if (lanes.length) {
    const pad = 24;
    for (const L of lanes) {
      const lb = laneBox.get(L.id);
      const k = d.kind(L.kind || 'neutral', !!L.kind);
      const geo = LR ? { x: -pad, y: lb.off, w: mainTotal + pad * 2, h: lb.size } : { x: lb.off, y: -pad - LANE_TITLE, w: lb.size, h: mainTotal + pad * 2 + LANE_TITLE };
      const cell = d.node({ id: d.uid('lane_' + L.id), x: geo.x, y: geo.y, w: geo.w, h: geo.h, value: '', connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: L.kind ? k.fill : '#fafaf9', strokeColor: L.kind ? k.stroke : d.ink.border, strokeWidth: 0.8, container: '1', collapsible: '0', recursiveResize: '0' } });
      const title = String(L.label || L.id).toUpperCase();
      d.node({ id: d.uid('lane_' + L.id + '_t'), x: 0, y: 2, w: Math.min(geo.w, Math.ceil(textWidth(title, 7, false, d.skin.mono)) + title.length + 30), h: 16, value: h(title), parent: cell.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.mono, fontSize: 7, fontColor: d.ink.sub, letterSpacing: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 10, spacingRight: 0, part: '1', whiteSpace: undefined } });
      laneCells.set(L.id, { cell, geo });
      d.soft.push({ x: geo.x, y: geo.y, w: Math.min(geo.w, 150), h: LANE_TITLE, cost: 40 });
    }
  }
  for (const n of nodes) {
    const p = pos.get(n.id);
    const ax = LR ? p.m : p.c, ay = LR ? p.c : p.m;
    let parent = '1', bx = ax, by = ay;
    if (lanes.length) { const lc = laneCells.get(n.lane); parent = lc.cell.id; bx = ax - lc.geo.x; by = ay - lc.geo.y; }
    cells.set(n.id, drawNode(d, n, { x: bx, y: by, w: n._s.w, h: n._s.h }, parent));
  }
  // ---- edges
  const links = [];
  for (const e of edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    const st = { fontSize: 9, labelBackgroundColor: 'none' };
    if (e.kind === 'note') Object.assign(st, { endArrow: 'none', dashed: '1', dashPattern: '2 3', strokeWidth: 1 });
    else if (e.kind === 'exception' || e.kind === 'error') Object.assign(st, { strokeColor: d.kind('danger', false).strong, fontColor: d.kind('danger', false).strong });
    else if (e.kind === 'message' || e.kind === 'async') Object.assign(st, { dashed: '1', dashPattern: '6 4', endArrow: 'open' });
    else if (e.kind === 'optional') Object.assign(st, { dashed: '1', dashPattern: '4 4' });
    else if (e.kind === 'api' || e.kind === 'integration') Object.assign(st, { strokeColor: LINK, fontColor: LINK });
    if (e.main) Object.assign(st, { strokeColor: ACCENT, fontColor: ACCENT });
    if (e.color) st.strokeColor = d.kind(e.color, false).strong;
    let fromSides, toSides;
    const isBack = back.has(e) || b._r < a._r;
    const gw = a.kind === 'gateway' || a.kind === 'decision';
    if (e.fromSide) fromSides = e.fromSide;
    if (e.toSide) toSides = e.toSide;
    if (!fromSides && !toSides && e.kind !== 'note') {
      if (wrap && bandOf(a._r) !== bandOf(b._r)) { fromSides = LR ? { S: 0, E: 4 } : { E: 0, S: 4 }; toSides = LR ? { N: 0, W: 4 } : { W: 0, N: 4 }; }
      else if (!isBack && b._r > a._r) {
        if (LR) { fromSides = gw ? { E: 0, N: 1, S: 1 } : { E: 0, N: 10, S: 10 }; toSides = { W: 0, N: 10, S: 10 }; }
        else { fromSides = gw ? { S: 0, E: 1, W: 1 } : { S: 0, E: 10, W: 10 }; toSides = { N: 0, E: 10, W: 10 }; }
      } else if (isBack) {
        if (LR) { fromSides = { N: 0, S: 0, W: 6 }; toSides = { N: 0, S: 0, E: 6 }; } else { fromSides = { E: 0, W: 0, N: 6 }; toSides = { E: 0, W: 0, S: 6 }; }
      }
    }
    links.push({ from: cells.get(e.from).id, to: cells.get(e.to).id, label: e._lines ? e._lines.map(h).join('<br>') : '', style: st, fromSides, toSides, tooltip: e.tooltip });
  }
  if (links.length) placeLabelsAbove(d, d.routeEdges(links, [...cells.values()]));
  return { cells, LR };
}

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  drawFlow(d, spec);
  return [finishPage(d)];
}

/* ------------------------------------------------ Agent Instruction Diagram -- */
// UPN-style rendition of a single Agentforce topic: guardrails, instruction steps, deterministic actions,
// prompt templates and the conditions on the lines between them.
export function drawAid(d, spec) {
  const steps = (spec.steps || spec.nodes || []).map((s, i) => Object.assign({ kind: 'instruction' }, s, { number: s.number !== undefined ? s.number : i + 1 }));
  for (const s of steps) if (['start', 'end', 'gateway', 'decision', 'note'].includes(s.kind)) delete s.number;
  const flowSpec = { direction: spec.direction || 'LR', nodes: steps, edges: spec.flows || spec.edges || [], wrap: spec.wrap === undefined ? 4 : spec.wrap, gap: spec.gap, bandGap: 80 };
  drawFlow(d, flowSpec);
  // bounding box of what we just drew
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity;
  for (const c of d.cells) { if (c.vertex && c.parent === '1') { x0 = Math.min(x0, c.geo.x); y0 = Math.min(y0, c.geo.y); x1 = Math.max(x1, c.geo.x + c.geo.w); } if (c.edge) for (const p of c.geo.points || []) { y0 = Math.min(y0, p.y); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); } }
  const t = spec.topic || {};
  const panels = [];
  const cap = (txt) => `<font style="font-family:${d.skin.mono};font-size:8px;letter-spacing:1px" color="${d.ink.sub}">${h(txt)}</font>`;
  if (t.name || t.classification || t.scope) {
    let v = `${cap('TOPIC · JOB TO BE DONE')}<br><b><font style="font-size:14px">${h(t.name || spec.title || 'Topic')}</font></b>`;
    if (t.classification) v += `<br>${small('<b>Classification description</b>', d.ink.sub, 10)}<br>${small(h(t.classification), d.ink.text, 11)}`;
    if (t.scope) v += `<br>${small('<b>Scope</b>', d.ink.sub, 10)}<br>${small(h(t.scope), d.ink.text, 11)}`;
    panels.push({ v, w: 440, kind: 'ai', icon: 'standard/agent_astro' });
  }
  const guard = spec.guardrails || [];
  if (guard.length) {
    const v = `${cap('GUARDRAILS · ALWAYS / NEVER')}` + guard.map((g) => `<br>${small('• ' + h(g), d.ink.text, 11)}`).join('');
    panels.push({ v, w: 380, kind: 'security', icon: 'utility/lock' });
  }
  const io = [];
  if (spec.inputs && spec.inputs.length) io.push(`${small('<b>Variables / inputs</b>', d.ink.sub, 10)}<br>${small(spec.inputs.map(h).join(' · '), d.ink.text, 11)}`);
  if (spec.data && spec.data.length) io.push(`${small('<b>Grounding data</b>', d.ink.sub, 10)}<br>${small(spec.data.map(h).join(' · '), d.ink.text, 11)}`);
  if (io.length) panels.push({ v: `${cap('CONTEXT')}<br>` + io.join('<br>'), w: 300, kind: 'data', icon: 'standard/data_cloud' });
  if (panels.length) {
    for (const p of panels) p.h = up20(measure(p.v, { fontSize: 11 }, p.w - 62).h * 1.12 + 30);
    const ph = Math.max(...panels.map((p) => p.h));
    let px = snap10(x0);
    const py = snap10(y0) - ph - 40;
    for (const p of panels) {
      const k = d.kind(p.kind, false);
      const cell = d.node({ id: d.uid('panel'), x: px, y: py, w: p.w, h: ph, value: p.v, connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.stroke, strokeWidth: 0.8, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 11, align: 'left', verticalAlign: 'top', spacingLeft: 44, spacingTop: 8, spacingRight: 10, container: '1', collapsible: '0' } });
      d.icon(p.icon, 12, 12, 22, cell.id);
      px += p.w + 24;
    }
  }
  const used = new Set(steps.map((s) => s.kind));
  for (const k of ['instruction', 'action', 'prompt', 'handoff']) if (used.has(k)) { const c = d.kind(UPN_KINDS[k].color, false); d.legendExtra.push({ swatch: { style: { fillColor: '#ffffff', strokeColor: c.strong || c.stroke, strokeWidth: 1.2 } }, label: { instruction: 'Agent instruction step (LLM reasoning)', action: 'Agent action (deterministic: Flow / Apex / API)', prompt: 'Prompt template', handoff: 'Human handoff' }[k] }); }
  void x1;
}
export function buildAid(spec, ctx) {
  const d = new Diagram(spec, ctx);
  drawAid(d, spec);
  return [finishPage(d)];
}

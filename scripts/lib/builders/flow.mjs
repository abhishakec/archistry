// flow.mjs — ranked flows with optional swimlanes, drawn in the golden look.
// Powers: business-process (BPMN-style swimlanes), flowchart, decision-tree, state-lifecycle, approval flows,
// devops-pipeline, branching-strategy, flow-logic, and the Agent Instruction Diagram (UPN-style).
import { edgePath as renderedPath } from '../mx.mjs';
import { Diagram, finishPage, measureCard, drawCard, cardStyle, cardLines, cardLabel, measure, h, small, up20, snap10, clamp, textWidth, wrapPlain, resolveIcon, LOOK, tint, bodyGap, zoneBox } from '../dsl.mjs';

const ACCENT = '#c2410c', LINK = '#0176d3';
const UPN_KINDS = { instruction: { color: 'ai', res: 'AI Agent', icon: 'product/agentforce' }, action: { color: 'salesforce', res: 'Action', icon: 'standard/flow' }, prompt: { color: 'data', res: 'Prompt Template', icon: 'standard/prompt_builder' }, handoff: { color: 'warning', res: 'Human handoff', icon: 'utility/user' } };
const DEFAULT_ICON = { user: 'utility/user', ai: 'product/agentforce', data: 'utility/database', document: 'standard/document', subprocess: 'standard/flow' };
const LANE_TITLE = 30; // room for the lane's bold 13px label (house look)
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

// Agent-step cards carry a number chip in the top-right corner. The title keeps clear of it: either it sits on one
// row with two chip widths of room, or it wraps inside a text area that stops short of the chip.
const chipWidth = (d, n) => Math.ceil((textWidth(String(n.number).toUpperCase(), 8, false, d.skin.mono) + 14) / 4) * 4;
const iconWidth = (c) => (c.icon && resolveIcon(c.icon) ? 22 + 8 : 0);
const titleWidth = (d, c) => Math.ceil(textWidth(String(c.label || c.id || ''), 12, true, d.skin.sans) * 1.04) + 2;
// Agent Instruction Diagram step: no icon, the label centred over the full card (10px each side), and the number
// in a small circle centred on the top-right corner, outside the text (the user's edited reference, 2026-12-02).
const aidCardSpec = (n) => Object.assign(cardSpec(n), { icon: undefined });
const aidChip = (d, n) => Math.max(18, Math.ceil(textWidth(String(n.number).toUpperCase(), 9, true, d.skin.sans) + 10) - 2);
// house look: bold 13px title, grey 11px sans detail under a clear gap, tinted fill (centred: the user's AID edit)
const aidValue = (d, c) => `<b>${h(c.label || c.id || '')}</b>` + (cardLines(c).length ? '<br>' + bodyGap(`<font style="font-size:${LOOK.detail}px" color="${LOOK.sub}">${cardLines(c).map(h).join('<br>')}</font>`) : '');
function aidSize(d, n) {
  const c = aidCardSpec(n);
  const w = n.width ? up20(n.width) : 220;
  const m = measure(aidValue(d, c), { fontFamily: d.skin.sans, fontSize: LOOK.title, whiteSpace: 'wrap' }, w - 20 - 4);
  return { w, h: Math.max(64, Math.ceil((m.h + 20) / 4) * 4) };
}
function drawAidCard(d, n, box, parent) {
  const c = Object.assign(aidCardSpec(n), { id: n.id });
  const [fill, stroke] = tint(d, c.kind || 'salesforce');
  const cell = d.node({ id: d.uid(c.id), x: box.x, y: box.y, w: box.w, h: box.h, value: aidValue(d, c), parent, link: c.link, tooltip: c.tooltip || c.note,
    style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: fill, strokeColor: stroke, strokeWidth: LOOK.stroke, container: '1', collapsible: '0', recursiveResize: '0', fontFamily: d.skin.sans, fontSize: LOOK.title, fontColor: d.ink.text, align: 'center', verticalAlign: 'middle', spacingLeft: 10, spacingRight: 10 } });
  const col = stroke, D = aidChip(d, n);
  d.node({ id: d.uid(cell.id + '_badge'), x: box.w - Math.round(D / 2), y: -Math.round(D / 2), w: D, h: D, value: `<b>${h(String(n.number).toUpperCase())}</b>`, parent: cell.id, connectable: '0',
    style: { ellipse: '', fillColor: '#ffffff', strokeColor: col, strokeWidth: 1.5, fontFamily: d.skin.sans, fontSize: 9, fontColor: col, whiteSpace: undefined, part: '1', sfdBadge: '1', sfdBadgeEdge: '1' } });
  return cell;
}
function badgedSize(d, n) {
  if (n._aid) return aidSize(d, n);
  const c = cardSpec(n);
  const o = { minW: n.width ? up20(n.width) : 200, maxW: n.width ? up20(n.width) : 220, minH: 56 };
  const sz = measureCard(d, c, o);
  const bw = chipWidth(d, n);
  if (iconWidth(c) + titleWidth(d, c) + 2 * (bw + 12) <= sz.w) return sz;
  const m = measure(cardLabel(d, c), { fontSize: 12 }, sz.w - (iconWidth(c) ? 38 : 8) - (bw + 14));
  return { w: sz.w, h: Math.max(sz.h, Math.ceil((m.h + 20) / 4) * 4) };
}
function drawBadgedCard(d, n, box, parent) {
  const c = Object.assign(cardSpec(n), { id: n.id });
  const st = cardStyle(d, c, {});
  const iconR = c.icon ? resolveIcon(c.icon) : null;
  const bw = chipWidth(d, n), G = { icon: 22, gap: 8, sub: 14, titleH: 16 };
  const title = String(c.label || c.id || ''), lines = cardLines(c);
  const style = { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: st.fill, strokeColor: st.stroke, strokeWidth: st.w, container: '1', collapsible: '0', recursiveResize: '0' };
  let cell;
  if (iconWidth(c) + titleWidth(d, c) + 2 * (bw + 12) <= box.w) {
    cell = d.node({ id: d.uid(c.id), x: box.x, y: box.y, w: box.w, h: box.h, value: '', parent, style, link: c.link, tooltip: c.tooltip || c.note });
    const tw = titleWidth(d, c), rowW = (iconR ? G.icon + G.gap : 0) + tw, rowH = iconR ? G.icon : G.titleH;
    const bH = rowH + (lines.length ? 4 + G.sub * lines.length : 0);
    const top = Math.round((box.h - bH) / 2), x0 = Math.round((box.w - rowW) / 2);
    if (iconR) d.icon(iconR.key, x0, top, G.icon, cell.id);
    d.node({ id: d.uid(cell.id + '_title'), x: x0 + (iconR ? G.icon + G.gap : 0), y: top, w: tw + 4, h: rowH, value: `<b>${h(title)}</b>`, parent: cell.id, connectable: '0',
      style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 12, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } });
    lines.forEach((ln, i) => d.node({ id: d.uid(cell.id + '_sub'), x: 6, y: top + rowH + 4 + i * G.sub, w: box.w - 12, h: G.sub, value: `<font style="font-family:${d.skin.mono};font-size:9px" color="${d.ink.sub}">${h(ln)}</font>`, parent: cell.id, connectable: '0',
      style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.mono, fontSize: 9, fontColor: d.ink.sub, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } }));
  } else {
    cell = d.node({ id: d.uid(c.id), x: box.x, y: box.y, w: box.w, h: box.h, value: cardLabel(d, c), parent, link: c.link, tooltip: c.tooltip || c.note,
      style: Object.assign({}, style, { fontFamily: d.skin.sans, fontSize: 12, fontColor: d.ink.text, align: 'center', verticalAlign: 'middle', spacingLeft: iconR ? 38 : 8, spacingRight: bw + 14 }) });
    if (iconR) d.icon(iconR.key, 8, Math.round((box.h - G.icon) / 2), G.icon, cell.id);
  }
  const bk = d.kind(c.kind || 'salesforce', false), col = bk.strong || bk.stroke;
  d.node({ id: d.uid(cell.id + '_badge'), x: box.w - bw - 6, y: 5, w: bw, h: 14, value: `<font style="font-family:${d.skin.mono};font-size:8px" color="${col}">${h(String(n.number).toUpperCase())}</font>`, parent: cell.id, connectable: '0',
    style: { rounded: '1', arcSize: 4, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: col, strokeWidth: 1, fontFamily: d.skin.mono, fontSize: 8, fontColor: col, whiteSpace: undefined, part: '1' } });
  return cell;
}

function sizeNode(d, n) {
  if (UPN_KINDS[n.kind || 'task'] && n.number !== undefined) return badgedSize(d, n);
  const k = n.kind || 'task';
  const label = n.label || '';
  if (k === 'start' || k === 'end') {
    if (!label) return { w: 28, h: 28 };
    const ico = n.icon && resolveIcon(n.icon) ? 24 : 0;
    const w = clamp(up20(textWidth(label, 12, false, d.skin.sans) + 40 + ico), 80, 180);
    const m = measure(h(label), { fontSize: 12 }, w - 24 - ico);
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
  // a labelled start or end pill can carry an icon at its left edge, like a card
  const pillIcon = (cell) => { const r = n.icon && resolveIcon(n.icon); if (r) d.icon(r.key, 12, Math.round((box.h - 18) / 2), 18, cell.id); return cell; };
  const ico = n.icon && resolveIcon(n.icon) ? { spacingLeft: 30 } : {};
  if (k === 'start') { const c = col || d.kind('success'); return pillIcon(mk(Object.assign({}, rnd, ico, { fillColor: c.fill, strokeColor: c.strong || c.stroke }), n.label ? h(n.label) : '')); }
  if (k === 'end') { const c = col || { fill: d.ink.muted, strong: d.ink.text }; return pillIcon(mk(Object.assign({}, rnd, ico, { fillColor: c.fill, strokeColor: c.strong || c.stroke, strokeWidth: 1.6 }), n.label ? h(n.label) : '')); }
  if (k === 'gateway' || k === 'decision') { const c = col || d.kind('warning'); const small2 = (n.label || '').length <= 2; return mk({ rhombus: '', fillColor: '#ffffff', strokeColor: c.strong || c.stroke, fontSize: small2 ? 14 : 12, fontStyle: small2 ? 1 : 0 }); }
  if (k === 'event') { const c = col || d.kind('purple'); return mk({ shape: 'doubleEllipse', perimeter: 'ellipsePerimeter', fillColor: '#ffffff', strokeColor: c.strong || c.stroke, fontSize: 10 }); }
  if (k === 'commit') { const c = col || d.kind('salesforce'); return mk({ ellipse: '', fillColor: c.strong || c.stroke, strokeColor: c.strong || c.stroke, noLabel: '1' }, ''); }
  if (k === 'note') { const c = d.kind('warning', false); return mk({ rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: c.fill, strokeColor: c.stroke, strokeWidth: 1, fontSize: 11, fontColor: d.ink.sub, align: 'left', spacingLeft: 8, spacingRight: 8 }); }
  if (UPN_KINDS[k] && n.number !== undefined) return n._aid ? drawAidCard(d, n, box, parent) : drawBadgedCard(d, n, box, parent);
  return drawCard(d, Object.assign(cardSpec(n), { id: n.id }), box, parent, {});
}

// Connector labels: 6px above a horizontal segment, 8px beside a vertical one (the golden spacing).
// The path comes from the renderer itself (mx.mjs edgePath), so a label's anchor is exactly on the segment it
// belongs to. Each label tries positions beside every segment of its own connector, nearest to the connector's
// midpoint first, and takes the first one that clears cards, other connectors and other labels. When none is
// clear it takes the position with the fewest collisions, so it still hangs from its own connector.
const LABEL_GAP = 6;
function placeLabelsAbove(d, made, nodeCells, opts = {}) {
  const idx = { byId: new Map(d.cells.map((c) => [c.id, c])) };
  const bounds = new Map(d.cells.filter((c) => c.vertex).map((c) => [c.id, d.abs(c)]));
  const paths = new Map();
  for (const e of made) {
    if (!e.style || e.style.exitX === undefined || e.style.entryX === undefined) continue;
    const r = renderedPath(e, idx, bounds);
    if (r && r.pts && r.pts.length > 1) paths.set(e, r.pts);
  }
  const cards = [...nodeCells].map((c) => { const A = d.abs(c); return { x0: A.x - LABEL_GAP, y0: A.y - LABEL_GAP, x1: A.x + A.w + LABEL_GAP, y1: A.y + A.h + LABEL_GAP }; });
  // a label never sits on a lane's border (house look: lanes have a strong 1.5px edge)
  for (const c of d.cells) if (c.vertex && c.parent === '1' && /^lane_/.test(c.id)) { const A = d.abs(c); for (const y of [A.y, A.y + A.h]) cards.push({ x0: A.x, x1: A.x + A.w, y0: y - 3, y1: y + 3 }); }
  const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const segRect = (p, q, pad) => ({ x0: Math.min(p.x, q.x) - pad, x1: Math.max(p.x, q.x) + pad, y0: Math.min(p.y, q.y) - pad, y1: Math.max(p.y, q.y) + pad });
  const lines_ = [];
  for (const pp of paths.values()) for (let i = 1; i < pp.length; i++) lines_.push(segRect(pp[i - 1], pp[i], 2));
  const placed = [];
  for (const e of made) {
    if (!e.value || !paths.has(e)) continue;
    const path = paths.get(e);
    const lines = String(e.value).split('<br>');
    const lw = Math.max(...lines.map((t) => textWidth(t.replace(/<[^>]*>/g, ''), 9, false, d.skin.sans)));
    const lh = lines.length * 11, hw = lw / 2, hh = lh / 2;
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
    const total = cum[cum.length - 1];
    if (total <= 0) continue;
    const conflicts = (R) => cards.filter((b) => hit(R, b)).length
      + lines_.filter((b) => hit(R, b)).length
      + placed.filter((b) => hit(R, { x0: b.x0 - 4, x1: b.x1 + 4, y0: b.y0 - 4, y1: b.y1 + 4 })).length;
    // Agent Instruction Diagram: links fanned out of one side label their outer sides, at the middle of the path:
    // the first link above (left of a vertical run), the last below (right of one). The editor calls these above / below.
    // Only when that spot is clear and fits on its segment; otherwise the usual search below picks the place.
    const side = opts.fanSide && opts.fanSide.get(e);
    if (side) {
      let k = 0; while (k < cum.length - 2 && cum[k + 1] < total / 2) k++;
      const p = path[k], q = path[k + 1], f = (total / 2 - cum[k]) / (cum[k + 1] - cum[k] || 1);
      const P = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f }, sg = side === 'above' ? -1 : 1;
      const horiz = Math.abs(q.y - p.y) <= Math.abs(q.x - p.x);
      const fits = horiz ? Math.abs(q.x - p.x) >= 2 * hw : Math.abs(q.y - p.y) >= 2 * hh;
      const cx = horiz ? P.x : P.x + sg * (hw + 8), cy = horiz ? P.y + sg * (hh + LABEL_GAP) : P.y;
      const R = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
      if (fits && !conflicts(R)) {
        e.geo.x = 0;
        e.geo.offset = { x: Math.round(cx - P.x), y: Math.round(cy - P.y) };
        e.style.sfdLabelPos = side; e.style.sfdLabelT = '0.5';
        placed.push(R);
        continue;
      }
    }
    const cands = [];
    for (let k = 0; k + 1 < path.length; k++) {
      const p = path[k], q = path[k + 1], L = cum[k + 1] - cum[k];
      if (L <= 0) continue;
      const horiz = Math.abs(q.y - p.y) <= Math.abs(q.x - p.x);
      for (const off of [0, -24, 24, -48, 48, -72, 72, -96, 96]) {
        const t = Math.min(L, Math.max(0, L / 2 + off)), f = t / L;
        const P = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
        const s = cum[k] + t;
        if (horiz) {
          const lo = Math.min(p.x, q.x) + hw, hi = Math.max(p.x, q.x) - hw;
          if (lo > hi || P.x < lo || P.x > hi) continue;
          for (const sign of [-1, 1]) cands.push({ s, P, cx: P.x, cy: P.y + sign * (hh + LABEL_GAP) });
        } else {
          const lo = Math.min(p.y, q.y) + hh, hi = Math.max(p.y, q.y) - hh;
          if (lo > hi || P.y < lo || P.y > hi) continue;
          for (const sign of [1, -1]) cands.push({ s, P, cx: P.x + sign * (hw + 8), cy: P.y });
        }
      }
    }
    cands.sort((a, b) => Math.abs(a.s - total / 2) - Math.abs(b.s - total / 2));
    let best = null, bestN = Infinity;
    for (const c of cands) {
      const R = { x0: c.cx - hw, x1: c.cx + hw, y0: c.cy - hh, y1: c.cy + hh };
      const n = conflicts(R);
      if (n < bestN) { best = { c, R }; bestN = n; }
      if (n === 0) break;
    }
    if (!best) continue;
    const { c, R } = best;
    e.geo.x = (2 * c.s) / total - 1;
    e.geo.offset = { x: Math.round(c.cx - c.P.x), y: Math.round(c.cy - c.P.y) };
    placed.push(R);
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
  const aid = !!opts.aid;
  for (const n of nodes) { if (!n.id) throw new Error('every flow node needs an id'); if (lanes.length && !laneIds.has(n.lane)) n.lane = lanes[0].id; if (aid) n._aid = true; Object.assign(n, { _s: sizeNode(d, n) }); }
  // Agent Instruction Diagram: every step card has one size (the largest)
  if (aid) {
    const st = nodes.filter((n) => UPN_KINDS[n.kind || 'task'] && n.number !== undefined);
    const W = Math.max(0, ...st.map((n) => n._s.w)), H = Math.max(0, ...st.map((n) => n._s.h));
    for (const n of st) n._s = { w: W, h: H };
  }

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
  // swimlanes (left to right): compact columns. A step takes the column of its predecessor when it sits in another
  // lane (one straight vertical run), the next column when it stays in the lane; busy cells push it right.
  const laneIdx = new Map(lanes.map((l, i) => [l.id, i]));
  const cellOf = (l, c) => l + '|' + c;
  let taken = new Set();
  const assignCols = (mode) => {
    const taken = new Set();
    const preds = new Map(nodes.map((n) => [n.id, []]));
    for (const e of fwd) preds.get(e.to).push(e);
    const indeg2 = new Map(nodes.map((n) => [n.id, preds.get(n.id).length]));
    const q2 = nodes.filter((n) => !indeg2.get(n.id)).map((n) => n.id), order = [];
    while (q2.length) { const u = q2.shift(); order.push(u); for (const e of out.get(u)) if (!back.has(e)) { indeg2.set(e.to, indeg2.get(e.to) - 1); if (!indeg2.get(e.to)) q2.push(e.to); } }
    const col = new Map();
    for (const id of order) {
      const n = byId.get(id), li = laneIdx.get(n.lane);
      let c = n.rank !== undefined ? n.rank : 0;
      const between = [];
      for (const e of preds.get(id)) {
        const p = byId.get(e.from), pc = col.get(e.from), pl = laneIdx.get(p.lane);
        if (p.lane === n.lane || e.sameRank) c = Math.max(c, pc + (p.lane === n.lane && !e.sameRank ? 1 : 0));
        else if (mode === 'all' || (mode === 'adj' && Math.abs(pl - li) === 1)) { c = Math.max(c, pc); between.push([pl, pc]); }
        else c = Math.max(c, pc + 1);
      }
      const free = () => !taken.has(cellOf(n.lane, c)) && between.every(([pl, pc]) => pc !== c || ![...Array(Math.abs(pl - li) - 1 > 0 ? Math.abs(pl - li) - 1 : 0).keys()].some((i) => taken.has(cellOf(lanes[Math.min(pl, li) + 1 + i].id, c))));
      while (!free()) c++;
      col.set(id, c); taken.add(cellOf(n.lane, c));
      for (const [pl, pc] of between) if (pc === c) for (let l = Math.min(pl, li) + 1; l < Math.max(pl, li); l++) taken.add(cellOf(lanes[l].id, c));
    }
    return { col, taken };
  };
  if (lanes.length && LR) {
    // try the three ways of sharing columns and keep the one nearest a golden 1.9:1 page
    let best = null;
    for (const mode of ['all', 'adj', 'none']) {
      const r = assignCols(mode);
      const nC = Math.max(...r.col.values()) + 1, cw = new Array(nC).fill(0);
      for (const n of nodes) cw[r.col.get(n.id)] = Math.max(cw[r.col.get(n.id)], n._s.w);
      const W = Math.max(cw.reduce((s, v) => s + v + (spec.gap || 96), 0) + 100, 1000);
      const rows = lanes.map((L) => Math.max(64, ...nodes.filter((n) => n.lane === L.id).map((n) => n._s.h + LANE_TITLE + 14)));
      const H = rows.reduce((s, v) => s + v + 8, 0) + 260;
      const score = Math.abs(Math.log(W / H / 1.9)) + (mode === 'all' ? 0 : 0.04);
      if (!best || score < best.score) best = { r, score };
    }
    taken = best.r.taken;
    for (const n of nodes) n._r = best.r.col.get(n.id) || 0;
  }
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
  const gapAfter = new Array(nCols).fill(spec.gap || (lanes.length && LR ? 96 : 64));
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
  const sep = spec.spacing || (lanes.length ? 16 : LR ? 24 : 40);
  const pos = new Map(); // id -> {m, c} top-left in abstract axes
  const laneBox = new Map();
  // a same-lane link that jumps over another step runs under it: its lane keeps a strip free at the bottom
  const skipLane = new Set();
  if (lanes.length && LR) for (const e of fwd) { const a = byId.get(e.from), b = byId.get(e.to); if (a.lane === b.lane && b._r - a._r > 1 && nodes.some((n) => n.lane === a.lane && n._r > a._r && n._r < b._r)) { skipLane.add(a.lane); e._skip = true; } }
  if (lanes.length) {
    let off = 0;
    for (const L of lanes) {
      const stacks = new Map();
      for (const n of nodes) if (n.lane === L.id) { if (!stacks.has(n._r)) stacks.set(n._r, []); stacks.get(n._r).push(n); }
      let maxStack = 0;
      for (const st of stacks.values()) maxStack = Math.max(maxStack, st.reduce((s, n) => s + crossSize(n), 0) + sep * (st.length - 1));
      const xtra = skipLane.has(L.id) ? 22 : 0;
      const size = Math.max(L.size || 0, LR ? Math.ceil((maxStack + LANE_TITLE + 14 + xtra) / 2) * 2 : up20(maxStack + 24), LR ? 64 : 72);
      for (const [r, st] of stacks) {
        const total = st.reduce((s, n) => s + crossSize(n), 0) + sep * (st.length - 1);
        let c = off + (LR ? LANE_TITLE : 0) + Math.round((size - xtra - (LR ? LANE_TITLE : 0) - total) / 2);
        // Agent Instruction Diagram: steps sit in the middle of the whole lane, unless that would put one (or its
        // corner badge) under the lane title
        if (aid && LR) {
          const titleR = -24 + 16 + Math.ceil(textWidth(String(L.label || L.id), LOOK.title, true, d.skin.sans));
          const c2 = off + Math.round((size - xtra - total) / 2);
          const under = st.some((n) => colPos[r] + Math.round((colMain[r] - mainSize(n)) / 2) < titleR + 4) && c2 - off - (st.some((n) => n.number !== undefined) ? 9 : 0) < LANE_TITLE;
          if (!under) c = c2;
        }
        for (const n of st) { pos.set(n.id, { m: colPos[r] + Math.round((colMain[r] - mainSize(n)) / 2), c }); c += crossSize(n) + sep; }
      }
      laneBox.set(L.id, { off, size });
      off += size + 24; // room between lanes for a label on a link that crosses from one lane to the next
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

  // Agent Instruction Diagram: links leaving one side of a step spread evenly over it (1/3, 2/3 ...). An end circle
  // fed straight from such a side moves level with its own port, so that link stays one straight line.
  if (aid && lanes.length && LR) {
    for (const t of nodes) {
      if (t.kind !== 'end') continue;
      const ins = fwd.filter((e) => e.to === t.id && byId.get(e.from).lane === t.lane && byId.get(e.from)._r < t._r);
      if (ins.length !== 1) continue;
      const a = byId.get(ins[0].from), pa = pos.get(a.id), pt = pos.get(t.id);
      const outs = fwd.filter((e) => e.from === a.id && byId.get(e.to)._r > a._r && !(laneIdx.get(byId.get(e.to).lane) !== laneIdx.get(a.lane) && pos.get(e.to).m + byId.get(e.to)._s.w / 2 === pa.m + a._s.w / 2));
      if (outs.length < 2) continue;
      const cy = (id) => pos.get(id).c + byId.get(id)._s.h / 2;
      outs.sort((p, q) => cy(p.to) - cy(q.to));
      const i = outs.findIndex((e) => e.to === t.id);
      const want = pa.c + (a._s.h * (i + 1)) / (outs.length + 1);
      const lb = laneBox.get(t.lane), c = want - t._s.h / 2;
      if (c >= lb.off + 2 && c + t._s.h <= lb.off + lb.size - 2) pt.c = c;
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
      // house look: a zone with its own bold sentence-case label, a soft tint and the kind's strong border
      const cell = zoneBox(d, 'lane_' + L.id, geo.x, geo.y, geo.w, geo.h, String(L.label || L.id), L.kind ? k.fill : '#fafaf9', L.kind ? (k.strong || k.stroke) : LOOK.greyline);
      laneCells.set(L.id, { cell, geo });
      d.soft.push({ x: geo.x, y: geo.y, w: Math.min(geo.w, 30 + Math.ceil(textWidth(String(L.label || L.id), LOOK.title, true, d.skin.sans))), h: LANE_TITLE, cost: 40 });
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
  const links = [], manual = [], corr = { top: 0, bot: 0 };
  for (const e of edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    const st = { fontSize: 9, labelBackgroundColor: 'none' };
    // every look but the plain arrow carries a meaning, which the key shows (spec "meaning" overrides the wording)
    let meaning;
    if (e.kind === 'note') { Object.assign(st, { endArrow: 'none', dashed: '1', dashPattern: '2 3', strokeWidth: 1 }); meaning = 'Note / comment'; }
    else if (e.kind === 'exception' || e.kind === 'error') { Object.assign(st, { strokeColor: d.kind('danger', false).strong, fontColor: d.kind('danger', false).strong }); meaning = 'Exception / failure path'; }
    else if (e.kind === 'message' || e.kind === 'async') { Object.assign(st, { dashed: '1', dashPattern: '6 4', endArrow: 'open' }); meaning = 'Message / event (async)'; }
    else if (e.kind === 'optional') { Object.assign(st, { dashed: '1', dashPattern: '4 4' }); meaning = 'Optional / alternative path'; }
    else if (e.kind === 'api' || e.kind === 'integration') { Object.assign(st, { strokeColor: LINK, fontColor: LINK }); meaning = 'Integration / API call'; }
    if (e.main) { Object.assign(st, { strokeColor: ACCENT, fontColor: ACCENT }); meaning = 'Main path'; }
    if (e.color) { st.strokeColor = d.kind(e.color, false).strong; meaning = d.palette.kindKey(e.color) === 'danger' ? 'Exception / failure path' : d.kind(e.color, false).label || meaning; }
    if (e.meaning) meaning = e.meaning;
    let fromSides, toSides;
    const isBack = back.has(e) || b._r < a._r;
    const gw = a.kind === 'gateway' || a.kind === 'decision';
    if (e.fromSide) fromSides = e.fromSide;
    if (e.toSide) toSides = e.toSide;
    if (lanes.length && LR && !fromSides && !toSides && e.kind !== 'note') {
      const la = laneIdx.get(a.lane), lb2 = laneIdx.get(b.lane);
      const pa = pos.get(a.id), pb = pos.get(b.id);
      if (isBack) {
        // loops run on one outer corridor above or below the lanes, never across them
        const clearUp = (li, c) => { for (let l = 0; l < li; l++) if (taken.has(cellOf(lanes[l].id, c))) return false; return true; };
        const clearDown = (li, c) => { for (let l = li + 1; l < lanes.length; l++) if (taken.has(cellOf(lanes[l].id, c))) return false; return true; };
        const srcUp = clearUp(la, a._r), srcDown = clearDown(la, a._r);
        const tgtUp = clearUp(lb2, b._r), tgtDown = clearDown(lb2, b._r);
        const upCost = Math.min(la, lb2), downCost = lanes.length - 1 - Math.max(la, lb2);
        const top = srcUp && (!srcDown || (tgtUp && !tgtDown) || (tgtUp === tgtDown && upCost <= downCost));
        if (top || srcDown) {
          const lastL = laneBox.get(lanes[lanes.length - 1].id), k = top ? corr.top++ : corr.bot++;
          const cy = top ? -22 - 12 * k : lastL.off + lastL.size + 22 + 12 * k;
          const sx = pa.m + a._s.w / 2, tx = pb.m + b._s.w / 2;
          let pts, entry;
          if (top ? tgtUp : tgtDown) { pts = [{ x: sx, y: cy }, { x: tx, y: cy }]; entry = { fx: 0.5, fy: top ? 0 : 1 }; }
          else {
            // the target's own column is busy: drop down the gap just left of it and enter its left side
            const busy = fwd.some((f) => f.to === e.to && (byId.get(f.from).lane === b.lane || byId.get(f.from)._r < b._r));
            const fy = busy && !['gateway', 'decision', 'event'].includes(b.kind) ? 0.25 : 0.5, gx = colPos[b._r] - 24;
            pts = [{ x: sx, y: cy }, { x: gx, y: cy }, { x: gx, y: pb.c + Math.round(b._s.h * fy) }]; entry = { fx: 0, fy };
          }
          const ed = d.edge({ id: d.uid(`e_${e.from}_${e.to}`), source: cells.get(e.from).id, target: cells.get(e.to).id, value: e._lines ? e._lines.map(h).join('<br>') : '', style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle' }, st), points: pts, exit: { fx: 0.5, fy: top ? 0 : 1 }, entry, tooltip: e.tooltip, meaning });
          manual.push(ed);
          continue;
        }
        fromSides = { N: 0, S: 0, W: 6 }; toSides = { N: 0, S: 0, E: 6 };
      } else if (la !== lb2 && pa.m + a._s.w / 2 === pb.m + b._s.w / 2) {
        fromSides = lb2 > la ? { S: 0 } : { N: 0 }; toSides = lb2 > la ? { N: 0 } : { S: 0 };
      } else if (e._skip) {
        fromSides = { S: 0 }; toSides = { S: 0 };
      } else if (b._r > a._r) {
        fromSides = gw ? { E: 0, N: 2, S: 2 } : { E: 0 }; toSides = { W: 0 };
      }
    }
    if (!fromSides && !toSides && e.kind !== 'note') {
      if (wrap && bandOf(a._r) !== bandOf(b._r)) { fromSides = LR ? { S: 0, E: 4 } : { E: 0, S: 4 }; toSides = LR ? { N: 0, W: 4 } : { W: 0, N: 4 }; }
      else if (!isBack && b._r > a._r) {
        if (LR) { fromSides = gw ? { E: 0, N: 1, S: 1 } : { E: 0, N: 10, S: 10 }; toSides = { W: 0, N: 10, S: 10 }; }
        else { fromSides = gw ? { S: 0, E: 1, W: 1 } : { S: 0, E: 10, W: 10 }; toSides = { N: 0, E: 10, W: 10 }; }
      } else if (isBack) {
        if (LR) { fromSides = { N: 0, S: 0, W: 6 }; toSides = { N: 0, S: 0, E: 6 }; } else { fromSides = { E: 0, W: 0, N: 6 }; toSides = { E: 0, W: 0, S: 6 }; }
      }
    }
    links.push({ from: cells.get(e.from).id, to: cells.get(e.to).id, label: e._lines ? e._lines.map(h).join('<br>') : '', style: st, fromSides, toSides, tooltip: e.tooltip, meaning });
  }
  if (links.length) {
    const made = d.routeEdges(links, [...cells.values()], aid ? { exact: true } : {}).concat(manual);
    // AID: links sharing one side of a step (ports off the side centre) get their labels on the outer sides
    const fanSide = new Map();
    if (aid) {
      const groups = new Map();
      for (const e of made) {
        const s = e.style || {}; if (s.exitX === undefined || !e.value) continue;
        const fx = +s.exitX, fy = +s.exitY, sideKey = fx === 1 ? 'E' : fx === 0 ? 'W' : fy === 0 ? 'N' : fy === 1 ? 'S' : '';
        if (!sideKey) continue;
        const k = e.source + '|' + sideKey; if (!groups.has(k)) groups.set(k, []); groups.get(k).push({ e, v: sideKey === 'E' || sideKey === 'W' ? fy : fx });
      }
      for (const g of groups.values()) {
        if (g.length < 2) continue;
        g.sort((a, b) => a.v - b.v);
        fanSide.set(g[0].e, 'above'); fanSide.set(g[g.length - 1].e, 'below');
      }
    }
    placeLabelsAbove(d, made, [...cells.values()], { fanSide });
  }
  else if (manual.length) placeLabelsAbove(d, manual, [...cells.values()]);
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
  // one lane per kind of step (agent reasoning, deterministic actions, prompt templates, human): a short, straight flow
  const LANE_OF = { instruction: { id: 'instruction', label: 'Agent reasoning', kind: 'ai' }, action: { id: 'action', label: 'Deterministic actions', kind: 'salesforce' }, prompt: { id: 'prompt', label: 'Prompt templates', kind: 'data' }, handoff: { id: 'handoff', label: 'Human handoff', kind: 'warning' } };
  const useLanes = !spec.lanes && spec.wrap === undefined && (spec.direction || 'LR').toUpperCase() !== 'TB';
  let lanes;
  if (spec.lanes) lanes = spec.lanes;
  else if (useLanes) {
    const kinds = ['instruction', 'action', 'prompt', 'handoff'].filter((k) => steps.some((s) => s.kind === k));
    lanes = kinds.map((k) => LANE_OF[k]);
    for (const s of steps) s.lane = s.lane || (LANE_OF[s.kind] ? s.kind : kinds[0]);
  }
  const flowSpec = { direction: spec.direction || 'LR', nodes: steps, edges: spec.flows || spec.edges || [], wrap: spec.wrap === undefined ? (lanes ? 0 : 4) : spec.wrap, gap: spec.gap, bandGap: 80 };
  if (lanes) flowSpec.lanes = lanes;
  drawFlow(d, flowSpec, { aid: true });
  // bounding box of what we just drew
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity;
  for (const c of d.cells) { if (c.vertex && c.parent === '1') { x0 = Math.min(x0, c.geo.x); y0 = Math.min(y0, c.geo.y); x1 = Math.max(x1, c.geo.x + c.geo.w); } if (c.edge) for (const p of c.geo.points || []) { y0 = Math.min(y0, p.y); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); } }
  const t = spec.topic || {};
  const panels = [];
  const cap = (txt) => `<font style="font-size:10px" color="${LOOK.sub}"><b>${h(txt)}</b></font>`;
  // panel text: 6px after each eyebrow, around the topic name and before every later subheading (user's edit, 2026-12-02)
  const SP = 6;
  const block = (inner, top, bot) => `<div style="${top ? `margin-top:${SP}px;` : ''}${bot ? `margin-bottom:${SP}px;` : ''}">${inner}</div>`;
  const sections = (list) => list.map(([head, body], i) => (i ? `<br>${block(head, true, false)}` : `${head}<br>`) + body).join('');
  if (t.name || t.classification || t.scope) {
    const name = `<b><font style="font-size:14px">${h(t.name || spec.title || 'Topic')}</font></b>`;
    const secs = [];
    if (t.classification) secs.push([small('<b>Classification description</b>', d.ink.sub, 10), small(h(t.classification), d.ink.text, 11)]);
    if (t.scope) secs.push([small('<b>Scope</b>', d.ink.sub, 10), small(h(t.scope), d.ink.text, 11)]);
    const v = `${cap('TOPIC · JOB TO BE DONE')}<br>${block(name, true, true)}` + sections(secs);
    panels.push({ v, w: 440, kind: 'ai', icon: 'product/agentforce' });
  }
  const guard = spec.guardrails || [];
  if (guard.length) {
    // each guardrail hangs: wrapped lines line up with the text after the bullet
    const hw = Math.round(textWidth('• ', 11, false, d.skin.sans) * 10) / 10;
    const v = block(cap('GUARDRAILS · ALWAYS / NEVER'), false, true) + guard.map((g) => `<div style="padding-left:${hw}px;text-indent:-${hw}px">${small('• ' + h(g), d.ink.text, 11)}</div>`).join('');
    panels.push({ v, w: 380, kind: 'security', icon: 'utility/lock' });
  }
  const io = [];
  if (spec.inputs && spec.inputs.length) io.push([small('<b>Variables / inputs</b>', d.ink.sub, 10), small(spec.inputs.map(h).join(' · '), d.ink.text, 11)]);
  if (spec.data && spec.data.length) io.push([small('<b>Grounding data</b>', d.ink.sub, 10), small(spec.data.map(h).join(' · '), d.ink.text, 11)]);
  if (io.length) panels.push({ v: block(cap('CONTEXT'), false, true) + sections(io), w: 300, kind: 'data', icon: 'product/data_360' });
  if (panels.length) {
    const span = x1 - x0;
    if (span > 600) { const pw = Math.max(280, Math.min(560, Math.floor((span - 24 * (panels.length - 1)) / panels.length))); for (const p of panels) p.w = pw; }
    let px = snap10(x0);
    // the last panel reaches the right edge of the lanes, inset as much as the first one (user's edit, 2026-12-02)
    const last = panels[panels.length - 1], used = panels.reduce((s, p) => s + p.w + 24, -24);
    if (span > 600) last.w = Math.max(last.w, Math.round(x1 - (px - x0) - px - (used - last.w)));
    // fitted to the text as the renderer wraps it (panel font, inner width w - 46 - 12), 10px above and about 8px below (user's edit)
    const pst = { fontFamily: d.skin.sans, fontSize: 11, align: 'left', whiteSpace: 'wrap' };
    for (const p of panels) p.h = Math.ceil((measure(p.v, pst, p.w - 58).h + 20) / 10) * 10;
    const ph = Math.max(...panels.map((p) => p.h));
    const py = snap10(y0) - ph - 30; // the same 30px as between the header and the panels
    for (const p of panels) {
      const k = d.kind(p.kind, false);
      const cell = d.node({ id: d.uid('panel'), x: px, y: py, w: p.w, h: ph, value: p.v, connectable: '0', style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.strong || k.stroke, strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 11, align: 'left', verticalAlign: 'top', spacingLeft: 54, spacingTop: 8, spacingRight: 10, container: '1', collapsible: '0' } });
      d.icon(p.icon, 12, 12, LOOK.icon, cell.id);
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

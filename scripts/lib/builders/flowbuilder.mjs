// flowbuilder.mjs - flow-logic: one Salesforce Flow, laid out from top to bottom like the auto-layout canvas of Flow Builder
// (user, 2026-12-28), so a developer sees the flow they know: white cards with the element's own icon, its name and its type,
// path names on pills, branches side by side that join again, a loop that runs back on the left, a dashed red Fault path on
// the right and "Go to" where a path continues elsewhere. Checked against Salesforce Help (release 264) and Trailhead pictures.
import { Diagram, finishPage, drawCard, tileValue, capWrap, h, up10, textWidth, solid, LOOK } from '../dsl.mjs';
import { build as buildCanvas } from './canvas.mjs';

const PROMPT = '#2f2cb7', ORANGE = '#dd7a01', PINK = '#ff538a', NAVY = '#032d60', RED = '#ea001e', LINE = '#5c5c5c';
// element -> its name in Flow Builder, its icon, the group of the "Add Element" menu
const EL = {
  start: ['Start', 'standard/flow_start'], end: ['', 'standard/flow_end'],
  screen: ['Screen', 'standard/screen', 'screen'], action: ['Action', 'standard/lightning_component', 'interaction'], subflow: ['Subflow', 'standard/flow', 'interaction'], apex: ['Apex', 'standard/apex', 'interaction'],
  error: ['Custom Error Message', 'tile/triangle_alert:red'], stage: ['Stage', 'standard/orchestrator', 'stage'],
  prompt: ['Add Prompt Instructions', 'standard/prompt_builder', 'prompt'],
  assignment: ['Assignment', 'standard/assignment', 'logic'], decision: ['Decision', 'standard/decision', 'logic'], loop: ['Loop', 'standard/loop', 'logic'], wait: ['Wait', 'tile/clock:orange', 'logic'],
  filter: ['Collection Filter', 'standard/filter', 'logic'], sort: ['Collection Sort', 'standard/sort', 'logic'], transform: ['Transform', 'standard/data_mapping', 'logic'],
  get: ['Get Records', 'standard/record_lookup', 'data'], create: ['Create Records', 'standard/record_create', 'data'], update: ['Update Records', 'standard/record_update', 'data'], delete: ['Delete Records', 'standard/record_delete', 'data'], rollback: ['Roll Back Records', 'tile/refresh_cw:pink', 'data'],
};
const GROUPS = [['screen', 'Screen', '#1b96ff'], ['interaction', 'Action or subflow', NAVY], ['stage', 'Stage', '#107cad'], ['prompt', 'Prompt instructions', PROMPT], ['logic', 'Logic', ORANGE], ['data', 'Data', PINK]];
// specs written before "element" existed say it in the kind, the sub line or a "Loop:" name
const BY_SUB = [[/^get record/i, 'get'], [/^create record/i, 'create'], [/^update record/i, 'update'], [/^delete record/i, 'delete'], [/^roll ?back/i, 'rollback'], [/^assign/i, 'assignment'], [/^screen/i, 'screen'], [/^subflow/i, 'subflow'], [/^custom error/i, 'error'], [/^transform/i, 'transform'], [/sort/i, 'sort'], [/^collection|filter/i, 'filter'], [/^apex/i, 'apex'], [/^stage/i, 'stage'], [/^action/i, 'action']];
const BY_KIND = { start: 'start', end: 'end', gateway: 'decision', decision: 'decision', event: 'wait', user: 'screen', subprocess: 'subflow' };
const elementOf = (n) => {
  if (n.element && EL[n.element]) return n.element;
  const k = String(n.kind || '').toLowerCase();
  if (/^loop:/i.test(n.label || '')) return 'loop';
  if (BY_KIND[k]) return BY_KIND[k];
  const hit = BY_SUB.find(([re]) => re.test(String(n.sub || '').trim()));
  return hit ? hit[1] : 'action';
};

const H0 = 56, GAP = 40, BRANCH = 84, SIDE = 40; // card height, between two cards, between a decision and its branches, between two branches
const PILL_H = 22;

// the Start card: what starts the flow, one setting a line, as Flow Builder lists it. The HTML editor lays the rows out
// again with the same numbers (sfdTbl "flow" in viewer.js). An element has the same card with one short text instead:
// what happens there (sfdTbl "step").
function drawFlowCard(d, c, box, settings, does, HEAD) {
  const cell = d.node({ id: d.uid(c.id), x: box.x, y: box.y, w: box.w, h: box.h, value: '', link: c.link, tooltip: c.tooltip, style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', container: '1', collapsible: '0', recursiveResize: '0', sfdTbl: does ? 'step' : 'flow' } });
  const put = (id, x, y, w, hh, value, style) => d.node({ id: d.uid(cell.id + id), x, y, w, h: hh, value, parent: cell.id, connectable: '0', style: Object.assign({ fillColor: 'none', strokeColor: 'none', part: '1', whiteSpace: undefined, spacingLeft: 0, spacingRight: 0, fontFamily: d.skin.sans, align: 'left', verticalAlign: 'middle' }, style) });
  put('_head', 1, 1, box.w - 2, HEAD - 1, '', { rounded: '1', arcSize: LOOK.cardArc - 1, absoluteArcSize: '1', fillColor: '#ffffff', sfdTp: 'head' });
  put('_head_sq', 1, HEAD / 2, box.w - 2, HEAD / 2, '', { fillColor: '#ffffff', sfdTp: 'square' });
  put('_rule', 1, HEAD, box.w - 2, 1, '', { fillColor: '#d5dbe6', sfdTp: 'rule' });
  d.icon(c.icon, 10, (HEAD - LOOK.icon) / 2, LOOK.icon, cell.id);
  put('_title', 52, 0, box.w - 60, HEAD, tileValue(c), { fontSize: LOOK.title, fontColor: d.ink.text, sfdTp: 'title', ...(HEAD > 56 ? { whiteSpace: 'wrap' } : {}) });
  if (does) put('_f', 14, HEAD + 6, box.w - 26, 18 + 14 * (does.length - 1), does.map(h).join('<br>'), { fontSize: LOOK.detail, fontColor: d.ink.text, sfdRow: 'f1', sfdFld: 'name' });
  else settings.forEach(([k, v], i) => {
    const own = (fld) => ({ sfdRow: 'f' + (i + 1), sfdFld: fld, fontSize: LOOK.detail }), name = k + ':', y = HEAD + 6 + i * 18, nw = Math.ceil(textWidth(name, LOOK.detail, false, d.skin.sans)) + 4;
    put('_f', 14, y, nw, 18, h(name), { fontColor: d.ink.sub, ...own('name') });
    put('_t', 18 + nw, y, Math.max(20, box.w - nw - 28), 18, `<b>${h(v)}</b>`, { fontColor: d.ink.text, ...own('type') });
  });
  return cell;
}

export function build(spec, ctx) {
  // cards on a grid, lanes or a sideways direction: the older canvas layout
  if (!(spec.nodes || []).length || spec.lanes || spec.layout === 'canvas' || /^(LR|RL)$/i.test(spec.direction || '')) return buildCanvas(spec, ctx);
  const d = new Diagram(spec, ctx);
  d.ownLook = true;
  const sans = d.skin.sans, pillW = (t) => up10(textWidth(String(t), 11, true, sans) * 1.03 + 24);

  // ---- the graph: every path that ends gets its own End, a jump back that is no loop becomes a "Go to"
  const nodes = new Map();
  for (const n of spec.nodes) if (n && n.id !== undefined) nodes.set(String(n.id), Object.assign({}, n, { id: String(n.id), el: elementOf(n) }));
  const edges = [];
  for (const e of spec.edges || []) {
    const from = String(e.from), to = String(e.to);
    for (const id of [from, to]) if (!nodes.has(id) && /^(start|end)$/.test(id)) nodes.set(id, { id, el: id });
    if (!nodes.has(from) || !nodes.has(to)) { d.warnings.push(`edge skipped - unknown id: ${!nodes.has(from) ? from : to}`); continue; }
    edges.push({ from, to, label: e.label === undefined ? '' : String(e.label), fault: e.kind === 'exception' || e.kind === 'fault' || /^fault$/i.test(e.label || ''), tooltip: e.note });
  }
  const start = [...nodes.values()].find((n) => n.el === 'start') || [...nodes.values()].find((n) => !edges.some((e) => e.to === n.id)) || [...nodes.values()][0];
  const outsOf = new Map([...nodes.keys()].map((id) => [id, []]));
  const ended = new Set(); let extra = 0;
  const pseudo = (o) => { const id = `~${++extra}`; nodes.set(id, Object.assign({ id }, o)); outsOf.set(id, []); return id; };
  for (const e of edges) {
    if (nodes.get(e.to).el === 'end') { if (ended.has(e.to)) e.to = pseudo(Object.assign({}, nodes.get(e.to), { id: undefined, el: 'end' })), nodes.get(e.to).id = e.to; else ended.add(e.to); }
    outsOf.get(e.from).push(e);
  }
  for (const n of [...nodes.values()]) if (n.el !== 'end' && !outsOf.get(n.id).some((e) => !e.fault)) outsOf.get(n.id).push({ from: n.id, to: pseudo({ el: 'end', label: 'End' }), label: '' });
  // a loop with nothing after it still has its After Last path
  for (const n of [...nodes.values()]) if (n.el === 'loop') { const o = outsOf.get(n.id).filter((e) => !e.fault); if (o.length === 1 && nodes.get(o[0].to).el !== 'end' && !/last/i.test(o[0].label)) { o[0].label = o[0].label || 'For Each'; outsOf.get(n.id).push({ from: n.id, to: pseudo({ el: 'end', label: 'End' }), label: 'After Last' }); } }
  const flow = (id) => outsOf.get(id).filter((e) => !e.fault), faultOf = (id) => outsOf.get(id).find((e) => e.fault);
  { const on = new Set(), done = new Set();
    const walk = (id) => { on.add(id); for (const e of outsOf.get(id)) { if (on.has(e.to) && nodes.get(e.to).el !== 'loop') e.to = pseudo({ go: e.to }); else if (!done.has(e.to) && !on.has(e.to)) walk(e.to); } on.delete(id); done.add(id); };
    walk(start.id); }
  const reach = (from, stop) => { const seen = new Set(), todo = [from]; while (todo.length) { const id = todo.pop(); if (seen.has(id)) continue; seen.add(id); if (!stop.has(id)) for (const e of flow(id)) todo.push(e.to); } return seen; };
  const main = reach(start.id, new Set()); // reached without a fault
  // a fault path that several elements share is drawn beside the first of them, the others go to it
  const owner = new Map(), order = [start.id];
  for (const id of order) { const f = faultOf(id); if (f && !owner.has(f.to)) owner.set(f.to, id); for (const e of flow(id)) if (!order.includes(e.to)) order.push(e.to); }
  // where branches meet again: the first node that every branch which gets that far passes through
  const meet = (tos, stop) => {
    const rs = tos.map((t) => reach(t, stop)), shared = [...new Set(rs.flatMap((r) => [...r]))].filter((c) => !stop.has(c) && rs.filter((r) => r.has(c)).length > 1);
    const good = shared.filter((c) => { const past = reach(c, stop); past.delete(c); return tos.every((t) => t === c || ![...reach(t, new Set([...stop, c]))].some((x) => x !== c && (past.has(x) || stop.has(x)))); });
    return good.find((c) => !good.some((o) => o !== c && reach(o, stop).has(c)));
  };

  // ---- sizes: every card the same, but for an End
  let subOf = (n) => (n.sub !== undefined && n.sub !== null ? String(n.sub) : EL[n.el][0]);
  const nameOf = (n) => String(n.label || (n.el === 'end' ? 'End' : n.el === 'start' ? 'Start' : n.id)).replace(/^loop:\s*/i, '');
  const cards = [...nodes.values()].filter((n) => !n.go);
  const settings = Object.entries(start.settings || {}).filter(([, v]) => v !== undefined && v !== '' && v !== null);
  let W = 240;
  for (const n of cards) W = Math.max(W, textWidth(nameOf(n), LOOK.title, true, sans) * 1.03 + 72, textWidth(subOf(n), LOOK.detail, false, sans) * 1.03 + 72);
  if (settings.length) W = Math.max(W, ...settings.map(([k, v]) => textWidth(k + ':', 11, false, sans) + textWidth(String(v), 11, true, sans) + 42));
  const doesOf = (n) => (n.el === 'end' || n.go || (n.el === 'start' && settings.length) ? '' : String(n.detail || '').trim());
  const told = cards.some(doesOf);
  if (told) W = Math.max(W, 290);
  W = Math.min(320, up10(W / 2) * 2);
  { // the line under the name is one line: a longer text is cut there and shown in full as the tooltip
    const full = subOf, room = W - 62, width = (t) => textWidth(t, LOOK.detail, false, sans), long = new Map();
    for (const n of cards) if (width(full(n)) > room) { let t = full(n); while (t && width(t + '...') > room) t = t.slice(0, -1); long.set(n, t.trimEnd() + '...'); n.tooltip = n.tooltip || full(n); d.warnings.push(`"${n.id}": "sub" is too long for one line, so it was cut: put what the element does in "detail"`); }
    subOf = (n) => long.get(n) || full(n);
  }
  const does = new Map(cards.filter(doesOf).map((n) => [n.id, capWrap(d, doesOf(n), W - 26)]));
  const two = cards.some((n) => textWidth(nameOf(n), LOOK.title, true, sans) * 1.03 + 66 > W), HEAD = two ? 74 : 56, H = told ? HEAD + 30 + 14 * (Math.max(...[...does.values()].map((l) => l.length)) - 1) : two ? 74 : H0;
  // an End is only as wide as its icon and text (52 before the text, 16 after it), and lower than a step
  const endW = (n) => Math.min(W, up10((52 + 16 + Math.max(textWidth(nameOf(n), LOOK.title, true, sans), textWidth(subOf(n), LOOK.detail, false, sans)) * 1.03) / 2) * 2), endH = (n) => (subOf(n) || endW(n) === W ? H0 : 44);
  const startH = settings.length ? HEAD + 12 + settings.length * 18 : H, hOf = (n) => (n.el === 'start' ? startH : n.go ? 30 : n.el === 'end' ? endH(n) : H);
  const portOf = (n) => (does.has(n.id) || (n.el === 'start' && settings.length) ? HEAD / 2 : hOf(n) / 2); // side paths leave beside the title
  const goW = (n) => up10(textWidth('Go to ' + nameOf(nodes.get(n.go)), 11, true, sans) * 1.03 + 44);
  const wOf = (n) => (n.go ? goW(n) : n.el === 'end' ? endW(n) : W);

  // ---- layout: a block is a run of elements around x = 0 that starts at y = 0
  const placed = new Set();
  const newBlock = () => ({ els: [], lines: [], outs: [], bottom: 0 });
  const shift = (b, dx, dy) => { const p = (q) => { q.x += dx; q.y += dy; }; b.els.forEach(p); for (const l of [...b.lines, ...b.outs]) { l.pts.forEach(p); if (l.pill) p(l.pill); if (l.end) p(l.end); if (l.at) p(l.at); } b.bottom += dy; return b; };
  // how far the block reaches to the left and to the right, below the height y
  const side = (b, sign, y = -Infinity) => {
    let m = W / 2;
    for (const e of b.els) if (e.y + hOf(e.n) > y) m = Math.max(m, sign * e.x + wOf(e.n) / 2);
    for (const l of [...b.lines, ...b.outs]) { for (const q of [...l.pts, l.end].filter(Boolean)) if (q.y > y) m = Math.max(m, sign * q.x); if (l.pill && l.pill.y > y) m = Math.max(m, sign * l.pill.x + pillW(l.label) / 2); }
    return m;
  };
  const arrive = (b, o, n, y) => { if (Math.abs(o.at.x) > 0.5) o.pts.push({ x: o.at.x, y: y - 22 }, { x: 0, y: y - 22 }); o.end = { x: 0, y }; o.to = n.id; b.lines.push(o); };
  // paths that leave for a later meeting point while the run goes on below them: "Go to", so no line passes behind a card
  const settle = (b) => { for (const o of b.outs.splice(0)) { const g = nodes.get(pseudo({ go: o.want })); placed.add(g.id); b.els.push({ n: g, x: o.at.x, y: o.at.y + GAP }); o.end = { x: o.at.x, y: o.at.y + GAP }; o.to = g.id; b.lines.push(o); b.bottom = Math.max(b.bottom, o.at.y + GAP + 30); } };
  const take = (b, c) => { b.els.push(...c.els); b.lines.push(...c.lines); b.bottom = Math.max(b.bottom, c.bottom); };

  function run(first, stop) {
    const b = newBlock(), own = [];
    let cur = first, y = 0, ins = [];
    while (cur) {
      if (stop.has(cur)) { b.outs.push(...ins.map((o) => Object.assign(o, { want: cur }))); break; }
      let n = nodes.get(cur);
      if (placed.has(cur)) n = nodes.get(pseudo({ go: cur }));
      placed.add(n.id);
      b.els.push({ n, x: 0, y });
      for (const o of ins) arrive(b, o, n, y);
      const top = y, yb = y + hOf(n), outs = n.go ? [] : flow(n.id);
      b.bottom = Math.max(b.bottom, yb);
      ins = [];
      if (n.go || n.el === 'end') break;
      if (faultOf(n.id)) own.push({ n, y: top });
      const each = n.el === 'loop' && outs.length > 1 ? outs.find((e) => /each/i.test(e.label)) || outs[0] : null;
      if (each) {
        const after = outs.find((e) => e !== each), body = each.to === n.id ? null : run(stop.has(each.to) || placed.has(each.to) ? pseudo({ go: each.to }) : each.to, new Set([...stop, n.id])), mid = top + portOf(n);
        let low = yb + 66, L = W / 2, R = W / 2;
        if (body) {
          shift(body, 0, yb + BRANCH); L = side(body, -1); R = side(body, 1); low = body.bottom;
          b.lines.push({ from: n.id, to: body.els[0].n.id, pts: [], end: { x: 0, y: yb + BRANCH }, label: each.label, pill: each.label && { x: 0, y: yb + 46 } });
          for (const o of body.outs) {
            if (o.want === n.id) { const xl = -L - 28; o.pts.push({ x: o.at.x, y: low + 22 }, { x: xl, y: low + 22 }, { x: xl, y: mid }); o.end = { x: -W / 2, y: mid }; o.to = n.id; o.back = true; b.lines.push(o); }
            else b.outs.push(o);
          }
          take(b, body);
        }
        const xr = R + 28 + (after.label ? pillW(after.label) / 2 : 0);
        ins = [{ from: n.id, side: true, pts: [{ x: xr, y: mid }], at: { x: xr, y: Math.max(low, yb + 66) }, label: after.label, pill: after.label && { x: xr, y: yb + 46 } }];
        settle(b);
        b.bottom = Math.max(b.bottom, low + 22); y = b.bottom + 56; cur = after.to;
        continue;
      }
      if (outs.length > 1) {
        const tos = outs.map((e) => e.to), m = meet(tos, stop), halt = new Set(m ? [...stop, m] : stop);
        const parts = outs.map((e) => { const c = halt.has(e.to) ? null : run(e.to, halt), pw = Math.max(e.label ? pillW(e.label) / 2 + 8 : 20, !c && e.to !== m ? goW({ go: e.to }) / 2 : 0); return { e, c, l: c ? Math.max(pw, side(c, -1)) : pw, r: c ? Math.max(pw, side(c, 1)) : pw }; });
        let x = 0; parts.forEach((p, i) => { x += i ? parts[i - 1].r + SIDE + p.l : 0; p.x = x; });
        const mid = (parts[0].x + x) / 2;
        for (const p of parts) {
          p.x -= mid;
          const o = { from: n.id, pts: Math.abs(p.x) > 0.5 ? [{ x: 0, y: yb + 22 }, { x: p.x, y: yb + 22 }] : [], at: { x: p.x, y: yb + 66 }, label: p.e.label, pill: p.e.label && { x: p.x, y: yb + 46 }, want: p.e.to };
          if (!p.c) { b.outs.push(o); b.bottom = Math.max(b.bottom, yb + 66); continue; }
          shift(p.c, p.x, yb + BRANCH);
          o.end = { x: p.x, y: yb + BRANCH }; o.to = p.c.els[0].n.id;
          b.lines.push(o); b.outs.push(...p.c.outs); take(b, p.c);
        }
        ins = m ? b.outs.filter((o) => o.want === m) : [];
        b.outs = b.outs.filter((o) => !ins.includes(o));
        if (ins.length) settle(b);
        y = b.bottom + 48; cur = ins.length ? m : null;
        continue;
      }
      const e = outs[0];
      ins = [{ from: n.id, pts: [], at: { x: 0, y: yb }, label: e.label, pill: e.label && { x: 0, y: yb + 36 }, want: e.to }];
      y = yb + (e.label ? 72 : GAP); cur = e.to;
    }
    // faults last and from the bottom up, each clear of everything beside and below it
    for (const { n, y: fy } of own.reverse()) {
      const e = faultOf(n.id), mid = fy + portOf(n);
      const c = main.has(e.to) || placed.has(e.to) || (owner.has(e.to) && owner.get(e.to) !== n.id) ? run(pseudo({ go: e.to }), new Set()) : run(e.to, main);
      settle(c);
      const x = side(b, 1, fy) + SIDE + side(c, -1);
      shift(c, x, mid + 68);
      b.lines.push({ from: n.id, to: c.els[0].n.id, side: true, pts: [{ x, y: mid }], end: { x, y: mid + 68 }, label: e.label || 'Fault', pill: { x, y: mid + 34 }, fault: true });
      for (const l of c.lines) l.fault = l.fault || 'after';
      take(b, c);
    }
    return b;
  }
  const all = run(start.id, new Set());
  for (const o of all.outs) d.warnings.push(`the path from "${o.from}" has no end`);
  const lost = [...nodes.values()].filter((n) => !placed.has(n.id) && !n.go && !String(n.id).startsWith('~') && n.el !== 'end');
  if (lost.length) d.warnings.push(`not connected to the start, left out: ${lost.map((n) => n.id).join(', ')}`);

  // ---- draw: the grey canvas, the lines, the path names, the cards
  const PAD = 40, L = side(all, -1), R = side(all, 1), PW = Math.max(L + R + PAD * 2, spec.width || 1200), ox = Math.round((PW - L - R) / 2 + L), oy = PAD;
  const panel = d.node({ id: d.uid('canvas'), x: 0, y: 0, w: PW, h: all.bottom + PAD * 2, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: '#f3f4f7', sfdTint: '2', strokeColor: '#d5dbe6', strokeWidth: 1 } });
  const cell = new Map(), used = new Set(), boxes = [];
  for (const { n, x, y } of all.els) {
    const w = wOf(n), hh = hOf(n), box = { x: ox + x - w / 2, y: oy + y, w, h: hh };
    let c;
    if (n.go) c = d.node({ id: d.uid('go_to'), x: box.x, y: box.y, w, h: hh, value: `<b>${h('Go to ' + nameOf(nodes.get(n.go)))}</b>`, tooltip: 'Go To connector: the flow continues at this element', style: { rounded: '1', arcSize: 30, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: LINE, strokeWidth: 1.2, dashed: '1', dashPattern: '4 3', fontFamily: sans, fontSize: 11, fontColor: d.ink.text, align: 'center', verticalAlign: 'middle' } });
    else {
      const [, icon, group] = EL[n.el];
      if (group) used.add(group);
      const o = { id: String(n.id).startsWith('~') ? 'end' : n.id, label: nameOf(n), sub: subOf(n), icon: n.icon && !/^(tile|utility|standard|generic)\//.test(n.icon) ? n.icon : icon, link: n.link, tooltip: n.note || n.tooltip, kind: 'neutral' };
      c = n.el === 'start' && settings.length ? drawFlowCard(d, o, box, settings, null, HEAD) : does.has(n.id) ? drawFlowCard(d, o, box, [], does.get(n.id), HEAD) : drawCard(d, o, box);
      Object.assign(c.style, { fillColor: '#ffffff', strokeColor: '#b3c0cf', strokeWidth: 1.2 }, n.el === 'end' ? { sfdHug: W } : {});
      delete c.style.sfdTint;
    }
    cell.set(n.id, c); boxes.push(c);
  }
  const lines = [], pills = [];
  let faults = false;
  for (const l of all.lines) {
    const a = cell.get(l.from), z = cell.get(l.to), red = l.fault === true;
    if (red) faults = true;
    const pts = l.pts.map((p) => ({ x: ox + p.x, y: oy + p.y })).filter((p, i, s) => !i || Math.abs(p.x - s[i - 1].x) > 0.5 || Math.abs(p.y - s[i - 1].y) > 0.5);
    const e = d.edge({ id: d.uid(`e_${a.id}_${z.id}`), source: a.id, target: z.id, points: pts, exit: l.side ? { fx: 1, fy: portOf(nodes.get(l.from)) / a.geo.h } : { fx: 0.5, fy: 1 }, entry: l.back ? { fx: 0, fy: portOf(nodes.get(l.to)) / z.geo.h } : { fx: 0.5, fy: 0 }, meaning: red ? 'Fault path' : undefined,
      style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', arcSize: 16, strokeColor: red ? RED : LINE, strokeWidth: 1.6, endArrow: l.back ? 'block' : 'none', jumpStyle: 'none', sfdKeep: '1' }, red ? { dashed: '1', dashPattern: '6 4' } : {}) });
    lines.push(d.cells.pop());
    if (!l.pill || !l.label) continue;
    const w = pillW(l.label);
    d.node({ id: d.uid('path_' + l.label), x: ox + l.pill.x - w / 2, y: oy + l.pill.y - PILL_H / 2, w, h: PILL_H, value: `<b>${h(l.label)}</b>`, connectable: '0', style: { rounded: '1', arcSize: PILL_H, absoluteArcSize: '1', fillColor: red ? solid(RED, 4.5) : '#ffffff', strokeColor: red ? 'none' : LINE, strokeWidth: 1, fontFamily: sans, fontSize: 11, fontColor: red ? '#ffffff' : d.ink.text, align: 'center', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, whiteSpace: undefined, sfdLabelOf: e.id } });
    pills.push(d.cells.pop());
  }
  for (const [g, label, color] of GROUPS) if (used.has(g)) d.legendExtra.push({ swatch: { style: { fillColor: color, strokeColor: color, strokeWidth: 1 } }, label: (spec.legendLabels || {})[g] === false ? false : (spec.legendLabels || {})[g] || label });
  d.cells = [panel, ...lines, ...pills, ...d.cells.filter((c) => c !== panel)];
  return [finishPage(d, { minWidth: PW })];
}

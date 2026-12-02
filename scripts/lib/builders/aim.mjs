// aim.mjs — Agent Interaction Map: one page that shows who talks to an Agentforce agent, how the reasoning
// engine picks a topic (classification description on the line, scope in the box), which actions each topic
// can run and what grounds them. Topics that carry "steps" get their own Agent Instruction Diagram page,
// linked from the topic box (drill-down). Approach inspired by Elements.cloud's AIM / AID diagrams.
// Golden look: soft mono-caps zones for people, the agent and data & systems; hairline cards with icons; grey connectors.
import { Diagram, finishPage, measure, measureCard, drawCard, cardStyle, h, small, up10, up20, snap10, textWidth, wrapPlain, GOLDEN } from '../dsl.mjs';
import { drawAid } from './flow.mjs';

const ACTION_KINDS = {
  flow: { icon: 'standard/flow', color: 'salesforce', tag: 'Flow' },
  apex: { icon: 'standard/apex', color: 'salesforce', tag: 'Apex' },
  prompt: { icon: 'standard/prompt_builder', color: 'data', tag: 'Prompt Template' },
  api: { icon: 'utility/integration', color: 'integration', tag: 'External API' },
  mulesoft: { icon: 'product/mulesoft', color: 'integration', tag: 'MuleSoft API' },
  retriever: { icon: 'standard/knowledge', color: 'data', tag: 'Retriever / RAG' },
  standard: { icon: 'product/agentforce', color: 'ai', tag: 'Standard action' },
  handoff: { icon: 'generic/user', color: 'warning', tag: 'Human handoff' },
};
const TOPIC_ICON = 'generic/workflow', ESC_ICON = 'generic/headset';
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'topic';
const wrapChars = (text, n) => { const out = []; let cur = ''; for (const w of String(text).split(/\s+/).filter(Boolean)) { if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } if (cur) out.push(cur); return out; };

// golden zone: soft wash of the kind, light hairline, mono caps title at the top left
function zone(d, id, x, y, w, hh, label, kind) {
  const k = d.kind(kind, false);
  const z = d.node({ id: d.uid(id), x, y, w, h: hh, value: '', connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.stroke, strokeWidth: 0.8, container: '1', collapsible: '0', recursiveResize: '0' } });
  d.node({ id: d.uid(id + '_t'), x: 4, y: 3, w: Math.max(60, up10(textWidth(String(label).toUpperCase(), 7, false, d.skin.mono) + String(label).length + 20)), h: 14, value: h(String(label).toUpperCase()), parent: z.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.mono, fontSize: 7, fontColor: d.ink.sub, letterSpacing: 1, align: 'left', verticalAlign: 'middle', spacingLeft: 6, part: '1', whiteSpace: undefined } });
  return z;
}
const monoCaps = (d, t) => `<font style="font-family:${d.skin.mono};font-size:8px" color="${d.ink.sub}">${h(String(t).toUpperCase())}</font>`;

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const agent = spec.agent || {};
  const topics = (spec.topics || []).map((t) => Object.assign({}, t));
  if (!topics.length) throw new Error('an agent interaction map needs "topics"');
  const esc = spec.escalation;
  if (esc) topics.push({ name: esc.label || 'Escalation', classification: esc.classification || 'The agent cannot resolve the request, or the user asks for a person.', scope: esc.scope || esc.target || 'Transfer the conversation with full context to a human.', actions: [{ label: esc.target || 'Route to service rep', kind: 'handoff' }], _esc: true });
  const firstPageId = 'aim';
  topics.forEach((t, i) => { t._n = i + 1; if (t.steps && t.steps.length) t._pageId = 'aid-' + slug(t.name) + '-' + (i + 1); });
  const LINK = d.ink.line;

  // ---- column A: users & channels
  const people = [...(agent.users || spec.users || []).map((u) => (typeof u === 'string' ? { label: u, icon: 'generic/user' } : Object.assign({ icon: 'generic/user' }, u))), ...(agent.channels || spec.channels || []).map((c) => (typeof c === 'string' ? { label: c, icon: /whats|sms|chat|messag/i.test(c) ? 'utility/chat' : /mail/i.test(c) ? 'utility/email' : /slack/i.test(c) ? 'product/slack' : /voice|phone|call/i.test(c) ? 'utility/phone_portrait' : /mobile|app/i.test(c) ? 'platform/apps_mobile' : 'platform/web' } : c))];
  const cardO = { minW: 140, maxW: 170, minH: 48 };
  for (const p of people) Object.assign(p, { _s: measureCard(d, p, cardO) });
  const AW = people.length ? Math.max(...people.map((p) => p._s.w)) + 32 : 0;
  const AH = people.length ? 34 + people.reduce((s, p) => s + p._s.h + 16, 0) - 16 + 16 : 0;

  // ---- column B: the agent (zone with a focal head card and hairline section cards)
  const BW = 260, IN = BW - 32;
  const sections = [];
  const eng = agent.engine || 'Atlas Reasoning Engine';
  const bullets = (arr) => arr.map((s) => small('• ' + h(s), d.ink.text, 10)).join('<br>');
  sections.push({ kind: 'ai', icon: 'generic/cpu', title: `<b>${h(eng)}</b>`, body: small((agent.reasoning || ['Understand the request', 'Classify to a topic', 'Plan and run actions', 'Check and respond']).map((s, i) => `${i + 1}. ${h(s)}`).join('<br>'), d.ink.text, 10) });
  if ((agent.instructions || []).length) sections.push({ kind: 'neutral', icon: 'generic/file_text', title: monoCaps(d, 'Global instructions'), body: bullets(agent.instructions) });
  if ((agent.guardrails || []).length) sections.push({ kind: 'security', icon: 'generic/shield_check', title: monoCaps(d, 'Guardrails'), body: bullets(agent.guardrails) });
  if ((agent.variables || []).length) sections.push({ kind: 'data', icon: 'standard/system_and_global_variable', title: monoCaps(d, 'Variables & filters'), body: small(agent.variables.map(h).join(' · '), d.ink.text, 10) });
  // user's edit (2026-12-02): 4px more air under each section's text
  for (const s of sections) s.h = up10(26 + measure(s.body, { fontSize: 11 }, IN - 24).h + 14) + 4;
  const headCard = { label: agent.name || 'Agent', icon: agent.icon || 'product/agentforce', kind: 'ai', role: 'focal', lines: agent.description ? wrapChars(agent.description, 34) : [] };
  const headS = measureCard(d, headCard, { minW: IN, maxW: IN, minH: 56 });
  const BH = up10(30 + headS.h + 12 + sections.reduce((s, x) => s + x.h - 4 + 10, 0) + 6) + 4 * sections.length;

  // ---- columns C/D: topics and their actions
  // the action card is wide enough for its title plus the badge chip (2 x chip width), so the chip never touches the title
  const CW = 260, DW = 210;
  const GAP_BC = 160, GAP_CD = 50, ROWGAP = 20, AG = 18;
  for (const t of topics) {
    t._eyebrow = ((t._esc ? 'Escalation' : 'Topic ' + t._n) + ' · job to be done').toUpperCase();
    t._detail = t.scope ? wrapChars('Scope ' + t.scope, 42) : [];
    t._h = Math.max(72, up10(26 + 14 * (1 + t._detail.length) + (t._pageId ? 56 : 28)));
    t._lines = t.classification ? wrapPlain(t.classification, GAP_BC - 56, 9) : [];
    t._acts = (t.actions || []).map((a) => (typeof a === 'string' ? { label: a } : Object.assign({}, a)));
    for (const a of t._acts) { const ak = ACTION_KINDS[String(a.kind || 'flow').toLowerCase()] || ACTION_KINDS.flow; a._ak = ak; a._card = { label: a.label, sub: a.target || ak.tag, icon: a.icon || ak.icon, kind: ak.color }; a._s = measureCard(d, a._card, { minW: DW, maxW: DW, minH: 48 }); }
    const actsH = t._acts.reduce((s, a) => s + a._s.h + AG, -AG);
    t._rowH = up10(Math.max(t._h, actsH, t._lines.length * 11.5 + 24));
  }
  const bary = new Map();
  topics.forEach((t, i) => t._acts.forEach((a) => [].concat(a.uses || []).forEach((u) => { const b = bary.get(u) || []; b.push(i); bary.set(u, b); })));
  const actKey = (a) => Math.min(...[].concat(a.uses).map((u) => { const b = bary.get(u); return b.reduce((s, v) => s + v, 0) / b.length; }));
  for (const t of topics) {
    const slots = t._acts.map((a, i) => ([].concat(a.uses || []).length ? i : -1)).filter((i) => i >= 0);
    const g = slots.map((i) => t._acts[i]).sort((p, q) => actKey(p) - actKey(q));
    slots.forEach((i, j) => { t._acts[i] = g[j]; });
  }
  const rowsH = topics.reduce((s, t) => s + t._rowH + ROWGAP, -ROWGAP);
  const totalH = Math.max(BH, rowsH, AH);

  const ax = 0, bx = AW ? AW + 96 : 0, cx = bx + BW + GAP_BC, dx = cx + CW + GAP_CD;
  // A
  let zoneA = null;
  if (people.length) {
    // centred on the agent zone, so the request line runs straight between the two side centres (user's edit)
    const ay = snap10((totalH - BH) / 2) + Math.round((BH - AH) / 2);
    zoneA = zone(d, 'users_channels', ax, ay, AW, AH, 'Users & channels', 'user');
    let y = 34;
    for (const p of people) { const pc = drawCard(d, Object.assign({ kind: 'user', role: 'channel' }, p), { x: 16, y, w: AW - 32, h: p._s.h }, zoneA.id, cardO); Object.assign(pc.style, { fillColor: '#ffffff', strokeColor: d.ink.text }); y += p._s.h + 16; }
  }
  // B
  const by = snap10((totalH - BH) / 2);
  const agentCell = zone(d, 'agent', bx, by, BW, BH, agent.type || 'Agentforce agent', 'ai');
  Object.assign(agentCell.style, { fillColor: '#eef1ff', strokeColor: '#3a49da' });
  const headCell = drawCard(d, headCard, { x: 16, y: 30, w: IN, h: headS.h }, agentCell.id, { minW: IN, maxW: IN });
  Object.assign(headCell.style, { fillColor: '#ffffff', strokeColor: d.ink.text });
  let sy = 30 + headS.h + 12;
  for (const s of sections) {
    const st = cardStyle(d, { kind: s.kind }, {});
    // no icon: the title starts at the text edge (user's edit); the neutral section gets the navy border like the head card
    const sec = d.node({ id: d.uid('agent_sec'), x: 16, y: sy, w: IN, h: s.h, value: '', parent: agentCell.id, connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: st.fill, strokeColor: s.kind === 'neutral' ? d.ink.text : st.stroke, strokeWidth: st.w, part: '1' } });
    d.node({ id: d.uid('agent_sec_t'), x: 12, y: 6, w: IN - 22, h: 20, value: s.title, parent: sec.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 11, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } });
    d.node({ id: d.uid('agent_sec_b'), x: 12, y: 28, w: IN - 24, h: s.h - 36, value: s.body, parent: sec.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 11, fontColor: d.ink.text, align: 'left', verticalAlign: 'top', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } });
    sy += s.h + 10;
  }
  if (zoneA) d.edge({ id: d.uid('e_request'), source: zoneA.id, target: agentCell.id, value: 'Utterance /<br>request', style: { edgeStyle: 'orthogonalEdgeStyle', arcSize: 8, labelBackgroundColor: 'none' }, exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: (zoneA.geo.y + AH / 2 - by) / BH }, points: [], labelOffset: { x: 0, y: -18 } });

  // C / D
  let ty = snap10((totalH - rowsH) / 2);
  const trunk1 = bx + BW + 30, agentMidY = by + BH / 2;
  const actionCells = new Map();
  const dotted = '4 3';
  for (const t of topics) {
    const kind = t._esc ? 'warning' : (t.kind || 'salesforce');
    const st = cardStyle(d, { kind }, {});
    const tcy = ty + t._rowH / 2;
    const topicCell = drawCard(d, { id: 'topic_' + slug(t.name), label: t.name, icon: t.icon || (t._esc ? ESC_ICON : TOPIC_ICON), kind, lines: [t._eyebrow, ...t._detail], link: t._pageId ? 'data:page/id,' + t._pageId : undefined, tooltip: t._pageId ? 'Open the Agent Instruction Diagram for this topic' : t.note }, { x: cx, y: snap10(tcy - t._h / 2), w: CW, h: t._h }, '1', { minW: CW, maxW: CW });
    if (t._pageId) d.node({ id: d.uid('drill'), x: (CW - 120) / 2, y: t._h - 24, w: 120, h: 16, value: 'Instruction diagram ▸', parent: topicCell.id, connectable: '0', link: 'data:page/id,' + t._pageId, style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ebf6ff', strokeColor: GOLDEN.link, strokeWidth: 0.8, fontFamily: d.skin.mono, fontColor: GOLDEN.link, fontSize: 8, whiteSpace: undefined, part: '1' } });
    if (t._pageId) {
      const kids = d.cells.filter((c) => c.parent === topicCell.id && c.geo);
      const top = Math.min(...kids.map((c) => c.geo.y)), bot = Math.max(...kids.map((c) => c.geo.y + c.geo.h)), dy = Math.round((t._h - (bot - top)) / 2 - top);
      for (const c of kids) c.geo.y += dy;
    }
    const cyPort = topicCell.geo.y + t._h / 2;
    const L1 = trunk1 - (bx + BW), L2 = Math.abs(cyPort - agentMidY), L3 = cx - trunk1;
    d.edge({ id: d.uid('e_classify'), source: agentCell.id, target: topicCell.id, value: t._lines.map(h).join('<br>'), style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', arcSize: 8, labelBackgroundColor: 'none' }, t._esc ? { dashed: '1', dashPattern: dotted } : {}), exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, points: L2 < 1 ? [] : [{ x: trunk1, y: agentMidY }, { x: trunk1, y: cyPort }], labelT: (L1 + L2 + L3 * 0.5) / (L1 + L2 + L3), labelOffset: { x: 0, y: -Math.round(t._lines.length * 5.75 + 8) }, meaning: t._esc ? 'Escalation route' : undefined });
    const actsH = t._acts.reduce((s, a) => s + a._s.h + AG, -AG);
    // the action stack is centred exactly on the topic: a lone or middle action's line runs straight (user's edit)
    let ay2 = Math.round(cyPort - actsH / 2);
    const trunk2 = cx + CW + 30;
    for (const a of t._acts) {
      const cell = drawCard(d, a._card, { x: dx, y: ay2, w: DW, h: a._s.h }, '1', { minW: DW, maxW: DW });
      if (a.id) actionCells.set(a.id, cell);
      a._cell = cell;
      const acy = ay2 + a._s.h / 2;
      d.edge({ id: d.uid('e_action'), source: topicCell.id, target: cell.id, style: { edgeStyle: 'orthogonalEdgeStyle', arcSize: 8 }, exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, points: Math.abs(acy - cyPort) < 1 ? [] : [{ x: trunk2, y: cyPort }, { x: trunk2, y: acy }] });
      ay2 += a._s.h + AG;
    }
    ty += t._rowH + ROWGAP;
  }
  // E: grounding & systems
  const data = (spec.data || spec.grounding || []).map((x) => (typeof x === 'string' ? { label: x } : Object.assign({}, x)));
  if (data.length) {
    const ex = dx + DW + 40;
    const o = { minW: 160, maxW: 190, minH: 48 };
    // keep the order of the spec when nothing uses a source; otherwise stack sources by where their actions sit, which untangles the lines
    const order = []; for (const t of topics) for (const a of t._acts) order.push(a);
    for (const x of data) {
      const ext = /erp|sap|api|carrier|oms/i.test(x.label);
      if (!x.icon) x.icon = /data cloud|data 360/i.test(x.label) ? 'product/data_360' : /knowledge/i.test(x.label) ? 'standard/knowledge' : ext ? 'utility/integration' : 'utility/database';
      if (!x.kind && !x.role) Object.assign(x, ext ? { kind: 'external', role: 'external' } : { kind: 'data', role: 'store' });
      x._s = measureCard(d, x, o);
      const hit = order.map((a, i) => ([].concat(a.uses || []).includes(x.id || x.label) ? i : -1)).filter((i) => i >= 0);
      x._pos = hit.length ? hit.reduce((s, i) => s + i, 0) / hit.length : 1e9;
    }
    const ordered = data.map((x, i) => [x, i]).sort((p, q) => (p[0]._pos - q[0]._pos) || (p[1] - q[1])).map((p) => p[0]);
    const EW = Math.max(...data.map((x) => x._s.w)) + 32;
    const EH = 34 + ordered.reduce((s, x) => s + x._s.h + 16, -16) + 16;
    const users = new Map();
    for (const t of topics) for (const a of t._acts) for (const u of [].concat(a.uses || [])) { const l = users.get(u) || []; l.push(a._cell.geo.y + a._cell.geo.h / 2); users.set(u, l); }
    let prev = -1e9;
    const placed = ordered.map((x) => { const l = users.get(x.id || x.label); return { x, want: l ? (Math.min(...l) + Math.max(...l)) / 2 - x._s.h / 2 : null }; })
      .sort((p, q) => (p.want === null) - (q.want === null) || (p.want || 0) - (q.want || 0))
      .map((p) => { const y = Math.round(Math.max(p.want === null ? prev : p.want, prev)); prev = y + p.x._s.h + 16; return { x: p.x, y }; });
    const zTop = placed.length ? placed[0].y - 34 : snap10((totalH - EH) / 2);
    const zone2 = zone(d, 'grounding', ex, zTop, EW, prev - zTop, 'Grounding & systems', 'data');
    const dataCells = new Map();
    for (const p of placed) { const c = drawCard(d, p.x, { x: 16, y: p.y - zTop, w: EW - 32, h: p.x._s.h }, zone2.id, o); dataCells.set(p.x.id || p.x.label, c); }
    const links = [];
    const obstacles = [...dataCells.values()];
    for (const t of topics) for (const a of t._acts) for (const u of [].concat(a.uses || [])) { const target = dataCells.get(u); if (!target) { d.warnings.push(`action "${a.label}" uses unknown data source "${u}"`); continue; } if (!obstacles.includes(a._cell)) obstacles.push(a._cell); links.push({ from: a._cell.id, to: target.id, style: { dashed: '1', dashPattern: dotted, startArrow: 'open', endArrow: 'open', strokeColor: LINK, strokeWidth: 1.2, arcSize: 8 }, fromSides: 'E', toSides: 'W', meaning: 'Grounding: action reads or writes the system' }); }
    if (links.length) d.routeEdges(links, obstacles, { exact: true });
  }
  // trust layer band
  if ((spec.trustLayer || []).length) {
    let x1 = 0;
    for (const c of d.cells) if (c.vertex && c.parent === '1') x1 = Math.max(x1, c.geo.x + c.geo.w);
    const band = zone(d, 'trust', 0, totalH + 40, x1, 56, 'Einstein Trust Layer', 'security');
    d.icon('utility/lock', 12, 23, 20, band.id);
    const k = d.kind('security', false);
    let px = 44;
    for (const t of spec.trustLayer) { const w = up10(textWidth(t, 9) + 22); d.node({ id: d.uid('trust_chip'), x: px, y: 24, w, h: 20, value: h(t), parent: band.id, connectable: '0', style: { rounded: '1', arcSize: 50, fillColor: '#ffffff', strokeColor: k.strong || k.stroke, strokeWidth: 0.8, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 9, whiteSpace: undefined, part: '1' } }); px += w + 8; }
  }
  d.usedKinds.clear();
  const sw = (kind, label) => { const k = d.kind(kind, false); d.legendExtra.push({ swatch: { style: { fillColor: k.fill, strokeColor: k.strong || k.stroke, strokeWidth: 1.2 } }, label }); };
  sw('ai', 'Agent + reasoning engine');
  sw('salesforce', 'Topic (scope in the box, classification description on the line in)');
  if (topics.some((t) => t._esc)) sw('warning', 'Escalation to a human');
  const pages = [finishPage(d, { id: firstPageId, name: 'Agent Interaction Map' })];

  // ---- drill-down pages: one Agent Instruction Diagram per topic that has steps
  for (const t of topics) {
    if (!t._pageId) continue;
    const sub = { type: 'agent-instruction-diagram', header: spec.header, meta: spec.meta, illustrative: spec.illustrative, title: `${t.name} — Agent Instruction Diagram`, subtitle: `Topic ${t._n} of ${agent.name || 'the agent'} · drill-down from the Agent Interaction Map`, topic: { name: t.name, classification: t.classification, scope: t.scope }, guardrails: t.guardrails || [], inputs: t.inputs, data: t.data, steps: t.steps, flows: t.flows || [], wrap: t.wrap, brand: spec.brand };
    const d2 = new Diagram(sub, ctx);
    drawAid(d2, sub);
    let x0 = Infinity, y0 = Infinity;
    for (const c of d2.cells) if (c.vertex && c.parent === '1') { x0 = Math.min(x0, c.geo.x); y0 = Math.min(y0, c.geo.y); }
    d2.node({ id: d2.uid('back'), x: x0, y: y0 - 44, w: 200, h: 22, value: '◂ Back to Agent Interaction Map', link: 'data:page/id,' + firstPageId, connectable: '0', style: { rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: GOLDEN.link, strokeWidth: 0.8, fontFamily: d2.skin.mono, fontColor: GOLDEN.link, fontSize: 8, whiteSpace: undefined } });
    pages.push(finishPage(d2, { id: t._pageId, name: t.name }));
    for (const w of d2.warnings) d.warnings.push(w);
  }
  pages.warnings = d.warnings;
  return pages;
}

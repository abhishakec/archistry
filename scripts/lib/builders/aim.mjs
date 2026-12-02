// aim.mjs — Agent Interaction Map: one page that shows who talks to an Agentforce agent, how the reasoning
// engine picks a topic (classification description on the line, scope in the box), which actions each topic
// can run and what grounds them. Topics that carry "steps" get their own Agent Instruction Diagram page,
// linked from the topic box (drill-down). Approach inspired by Elements.cloud's AIM / AID diagrams.
// Golden look: soft mono-caps zones for people, the agent and data & systems; hairline cards with icons; grey connectors.
import { Diagram, finishPage, measure, measureCard, drawCard, cardStyle, h, small, up10, up20, snap10, textWidth, wrapPlain, GOLDEN, bodyGap } from '../dsl.mjs';
import { drawAid } from './flow.mjs';

const ACTION_KINDS = {
  flow: { icon: 'standard/flow', color: 'salesforce', tag: 'Flow' },
  apex: { icon: 'standard/apex', color: 'salesforce', tag: 'Apex' },
  prompt: { icon: 'standard/prompt_builder', color: 'data', tag: 'Prompt Template' },
  api: { icon: 'utility/integration', color: 'integration', tag: 'External API' },
  mulesoft: { icon: 'product/mulesoft', color: 'integration', tag: 'MuleSoft API' },
  retriever: { icon: 'standard/knowledge', color: 'data', tag: 'Retriever / RAG' },
  standard: { icon: 'product/agentforce', color: 'ai', tag: 'Standard action' },
  handoff: { icon: 'utility/user', color: 'warning', tag: 'Human handoff' },
};
const TOPIC_ICON = 'generic/workflow', ESC_ICON = 'generic/headset';
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'topic';
const wrapChars = (text, n) => { const out = []; let cur = ''; for (const w of String(text).split(/\s+/).filter(Boolean)) { if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } if (cur) out.push(cur); return out; };

// The AIM look (user, 2026-12-02, from the archistry.dev example): every box carries its own sans text, left set;
// cards have the icon on the left (32px tile, centred on the card height), tinted fills and rounder corners;
// zones carry a bold sentence-case label; the agent zone has an icon, eyebrow, title and subtitle of its own.
const SUB = '#5c5c5c', GREYLINE = '#969492';
const lbl = (t) => h(String(t));
function zone(d, id, x, y, w, hh, label, fill, stroke, o = {}) {
  return d.node({ id: d.uid(id), x, y, w, h: hh, value: label ? `<b>${lbl(label)}</b>` : '', connectable: '0', style: Object.assign({ rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: fill, strokeColor: stroke, strokeWidth: 1.5, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 13, align: 'left', verticalAlign: 'top', spacingLeft: 14, spacingTop: 9, container: '1', collapsible: '0', recursiveResize: '0' }, o) });
}
const tileValue = (c) => `<b>${lbl(c.label)}</b>` + (c.sub ? '<br>' + bodyGap(`<font style="font-size:11px" color="${SUB}">${lbl(c.sub)}</font>`) : '');
// height of an own-text card: its text as the renderer wraps it, 10px above and below, at least 60
function tileH(d, c, w) {
  const m = measure(tileValue(c), { fontFamily: d.skin.sans, fontSize: 13, align: 'left', whiteSpace: 'wrap' }, w - (c.icon ? 52 : 14) - 8 - 4);
  return Math.max(60, Math.ceil((m.h + 20) / 2) * 2);
}
function tile(d, c, box, parent, fill, stroke) {
  const cell = d.node({ id: c.id ? d.uid(c.id) : d.uid('card'), x: box.x, y: box.y, w: box.w, h: box.h, value: tileValue(c), parent, link: c.link, tooltip: c.tooltip, style: { rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: fill, strokeColor: stroke, strokeWidth: 1.5, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 13, align: 'left', verticalAlign: 'middle', spacingLeft: c.icon ? 52 : 14, spacingRight: 8, container: '1', collapsible: '0', recursiveResize: '0' } });
  if (c.icon) d.icon(c.icon, 10, Math.round((box.h - 32) / 2), 32, cell.id);
  return cell;
}
const tint = (d, kind) => { const k = d.kind(kind, false); return [k.fill, k.strong || k.stroke]; };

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
  const people = [...(agent.users || spec.users || []).map((u) => (typeof u === 'string' ? { label: u, icon: 'utility/user' } : Object.assign({ icon: 'utility/user' }, u))),...(agent.channels || spec.channels || []).map((c) => (typeof c === 'string' ? { label: c, icon: /whats|sms|chat|messag/i.test(c) ? 'utility/chat' : /mail/i.test(c) ? 'utility/email' : /slack/i.test(c) ? 'product/slack' : /voice|phone|call/i.test(c) ? 'utility/phone_portrait' : /mobile|app/i.test(c) ? 'platform/apps_mobile' : 'platform/web' } : c))];
  const PW = 200; // channel card width; the zone adds 20 each side
  for (const p of people) p._h = tileH(d, p, PW);
  const AW = people.length ? PW + 40 : 0;
  const AH = people.length ? 46 + people.reduce((s, p) => s + p._h + 16, 0) - 16 + 20 : 0;

  // ---- column B: the agent zone: icon tile, eyebrow, title and subtitle of its own, then the section cards
  const BW = 320, IN = BW - 28;
  const ln11 = (t) => `<font style="font-size:11px" color="${d.ink.text}">${t}</font>`;
  const cap10 = (t) => `<font style="font-size:10px" color="${SUB}"><b>${lbl(String(t).toUpperCase())}</b></font>`;
  const sections = [];
  const eng = agent.engine || 'Atlas Reasoning Engine';
  const bullets = (arr) => arr.map((s) => ln11('• ' + lbl(s))).join('<br>');
  sections.push({ fill: '#ffffff', stroke: '#3a49da', w: 1.5, v: `<b>${lbl(eng)}</b><br>` + bodyGap(ln11((agent.reasoning || ['Understand the request', 'Classify to a topic', 'Plan and run actions', 'Check and respond']).map((s, i) => `${i + 1}. ${lbl(s)}`).join('<br>'))) });
  if ((agent.instructions || []).length) sections.push({ fill: '#ffffff', stroke: GREYLINE, w: 1, v: cap10('Global instructions') + '<br>' + bodyGap(bullets(agent.instructions)) });
  if ((agent.guardrails || []).length) sections.push({ fill: '#fdf0f7', stroke: '#b60554', w: 1, v: cap10('Guardrails') + '<br>' + bodyGap(bullets(agent.guardrails)) });
  if ((agent.variables || []).length) sections.push({ fill: '#f6f2fb', stroke: '#5a1ba9', w: 1, v: cap10('Variables & filters') + '<br>' + bodyGap(ln11(agent.variables.map(lbl).join(' · '))) });
  const secSt = { fontFamily: d.skin.sans, fontSize: 12, align: 'left', whiteSpace: 'wrap' };
  for (const s of sections) s.h = Math.ceil((measure(s.v, secSt, IN - 10 - 8 - 4).h + 16) / 10) * 10;
  const headV = `<font style="font-size:10px" color="${SUB}">${lbl(String(agent.type || 'Agentforce agent').toUpperCase())}</font><br><b><font style="font-size:16px">${lbl(agent.name || 'Agent')}</font></b>` + (agent.description ? '<br>' + bodyGap(ln11(lbl(agent.description))) : '');
  const headH = measure(headV, secSt, BW - 66 - 12 - 4).h;
  const secTop = Math.ceil(Math.max(16 + 38, 12 + headH) + 14);
  const BH = secTop + sections.reduce((s, x) => s + x.h + 10, -10) + 20;

  // ---- columns C/D: topics and their actions
  // topic cards hold eyebrow, title and scope as their own text; action cards are icon tiles, all one height
  const CW = 300, DW = 260; // Inter runs wider than the site's Helvetica: 260 keeps one-line titles on one line
  const GAP_BC = 160, GAP_CD = 50, ROWGAP = 20, AG = 18;
  const topSt = { fontFamily: d.skin.sans, fontSize: 12, align: 'left', whiteSpace: 'wrap' };
  for (const t of topics) {
    t._v = `<font style="font-size:10px" color="${SUB}">${lbl(((t._esc ? 'Escalation' : 'Topic ' + t._n) + ' · job to be done').toUpperCase())}</font><br><b><font style="font-size:14px">${lbl(t.name)}</font></b>` + (t.scope ? '<br>' + bodyGap(ln11('<b>Scope</b> ' + lbl(t.scope))) : '');
    t._h = Math.max(64, Math.ceil((measure(t._v, topSt, CW - 14 - 12 - 4).h + 22 + (t._pageId ? 22 : 0)) / 10) * 10);
    t._lines = t.classification ? wrapPlain(t.classification, GAP_BC - 56, 9) : [];
    t._acts = (t.actions || []).map((a) => (typeof a === 'string' ? { label: a } : Object.assign({}, a)));
    for (const a of t._acts) { const ak = ACTION_KINDS[String(a.kind || 'flow').toLowerCase()] || ACTION_KINDS.flow; a._ak = ak; a._card = { label: a.label, sub: a.target || ak.tag, icon: a.icon || ak.icon, kind: ak.color }; }
  }
  // one height for every action card keeps the stacks evenly spaced and the middle lines straight
  const actH = Math.max(60, ...topics.flatMap((t) => t._acts.map((a) => tileH(d, a._card, DW))));
  for (const t of topics) {
    for (const a of t._acts) a._s = { w: DW, h: actH };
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
    zoneA = zone(d, 'users_channels', ax, ay, AW, AH, 'Users & channels', '#ffffff', d.ink.text);
    let y = 46;
    for (const p of people) { tile(d, p, { x: 20, y, w: PW, h: p._h }, zoneA.id, '#ffffff', GREYLINE); y += p._h + 16; }
  }
  // B
  const by = snap10((totalH - BH) / 2);
  const agentCell = zone(d, 'agent', bx, by, BW, BH, null, '#eef1ff', '#3a49da', { strokeWidth: 2, fontSize: 12, spacingLeft: 66, spacingTop: 12, spacingRight: 12, shadow: '1' });
  agentCell.value = headV;
  d.icon(agent.icon || 'standard/agent_astro', 16, 16, 38, agentCell.id);
  let sy = secTop;
  for (const s of sections) {
    d.node({ id: d.uid('agent_sec'), x: 14, y: sy, w: IN, h: s.h, value: s.v, parent: agentCell.id, connectable: '0', style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: s.fill, strokeColor: s.stroke, strokeWidth: s.w, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 12, align: 'left', verticalAlign: 'top', spacingLeft: 10, spacingTop: 6, spacingRight: 8, part: '1' } });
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
    const [tf, ts] = tint(d, kind);
    const tcy = ty + t._rowH / 2;
    const topicCell = d.node({ id: d.uid('topic_' + slug(t.name)), x: cx, y: snap10(tcy - t._h / 2), w: CW, h: t._h, value: t._v, link: t._pageId ? 'data:page/id,' + t._pageId : undefined, tooltip: t._pageId ? 'Open the Agent Instruction Diagram for this topic' : t.note, style: { rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: tf, strokeColor: ts, strokeWidth: 1.5, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 12, align: 'left', verticalAlign: 'top', spacingLeft: 14, spacingTop: 10, spacingRight: 12, container: '1', collapsible: '0', recursiveResize: '0' } });
    if (t._pageId) d.node({ id: d.uid('drill'), x: CW - 150, y: t._h - 26, w: 140, h: 18, value: '<b>Instruction diagram ▸</b>', parent: topicCell.id, connectable: '0', link: 'data:page/id,' + t._pageId, style: { rounded: '1', arcSize: 18, absoluteArcSize: '1', fillColor: GOLDEN.link, strokeColor: 'none', fontFamily: d.skin.sans, fontColor: '#ffffff', fontSize: 9, whiteSpace: undefined, part: '1' } });
    const cyPort = topicCell.geo.y + t._h / 2;
    const L1 = trunk1 - (bx + BW), L2 = Math.abs(cyPort - agentMidY), L3 = cx - trunk1;
    d.edge({ id: d.uid('e_classify'), source: agentCell.id, target: topicCell.id, value: t._lines.map(h).join('<br>'), style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', arcSize: 8, labelBackgroundColor: 'none' }, t._esc ? { dashed: '1', dashPattern: dotted } : {}), exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, points: L2 < 1 ? [] : [{ x: trunk1, y: agentMidY }, { x: trunk1, y: cyPort }], labelT: (L1 + L2 + L3 * 0.5) / (L1 + L2 + L3), labelOffset: { x: 0, y: -Math.round(t._lines.length * 5.75 + 8) }, meaning: t._esc ? 'Escalation route' : undefined });
    const actsH = t._acts.reduce((s, a) => s + a._s.h + AG, -AG);
    // the action stack is centred exactly on the topic: a lone or middle action's line runs straight (user's edit)
    let ay2 = Math.round(cyPort - actsH / 2);
    const trunk2 = cx + CW + 30;
    for (const a of t._acts) {
      const [af, as] = tint(d, a._card.kind);
      const cell = tile(d, a._card, { x: dx, y: ay2, w: DW, h: a._s.h }, '1', af, as);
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
    const GW = 220; // grounding card width; the zone adds 20 each side
    // keep the order of the spec when nothing uses a source; otherwise stack sources by where their actions sit, which untangles the lines
    const order = []; for (const t of topics) for (const a of t._acts) order.push(a);
    for (const x of data) {
      const ext = /erp|sap|api|carrier|oms/i.test(x.label);
      if (!x.icon) x.icon = /data cloud|data 360/i.test(x.label) ? 'product/data_360' : /knowledge/i.test(x.label) ? 'standard/knowledge' : ext ? 'utility/integration' : 'utility/database';
      if (!x.kind && !x.role) Object.assign(x, ext ? { kind: 'external', role: 'external' } : { kind: 'data', role: 'store' });
      x._s = { w: GW, h: tileH(d, x, GW) };
      const hit = order.map((a, i) => ([].concat(a.uses || []).includes(x.id || x.label) ? i : -1)).filter((i) => i >= 0);
      x._pos = hit.length ? hit.reduce((s, i) => s + i, 0) / hit.length : 1e9;
    }
    const ordered = data.map((x, i) => [x, i]).sort((p, q) => (p[0]._pos - q[0]._pos) || (p[1] - q[1])).map((p) => p[0]);
    const EW = GW + 40;
    const EH = 46 + ordered.reduce((s, x) => s + x._s.h + 16, -16) + 16;
    const users = new Map();
    for (const t of topics) for (const a of t._acts) for (const u of [].concat(a.uses || [])) { const l = users.get(u) || []; l.push(a._cell.geo.y + a._cell.geo.h / 2); users.set(u, l); }
    let prev = -1e9;
    const placed = ordered.map((x) => { const l = users.get(x.id || x.label); return { x, want: l ? (Math.min(...l) + Math.max(...l)) / 2 - x._s.h / 2 : null }; })
      .sort((p, q) => (p.want === null) - (q.want === null) || (p.want || 0) - (q.want || 0))
      .map((p) => { const y = Math.round(Math.max(p.want === null ? prev : p.want, prev)); prev = y + p.x._s.h + 16; return { x: p.x, y }; });
    const zTop = placed.length ? placed[0].y - 46 : snap10((totalH - EH) / 2);
    const zone2 = zone(d, 'grounding', ex, zTop, EW, prev - zTop, 'Grounding & systems', '#f6f2fb', '#5a1ba9');
    const dataCells = new Map();
    for (const p of placed) { const c = tile(d, p.x, { x: 20, y: p.y - zTop, w: GW, h: p.x._s.h }, zone2.id, '#ffffff', GREYLINE); dataCells.set(p.x.id || p.x.label, c); }
    const links = [];
    const obstacles = [...dataCells.values()];
    for (const t of topics) for (const a of t._acts) for (const u of [].concat(a.uses || [])) { const target = dataCells.get(u); if (!target) { d.warnings.push(`action "${a.label}" uses unknown data source "${u}"`); continue; } if (!obstacles.includes(a._cell)) obstacles.push(a._cell); links.push({ from: a._cell.id, to: target.id, style: { dashed: '1', dashPattern: dotted, startArrow: 'open', endArrow: 'open', strokeColor: LINK, strokeWidth: 1.2, arcSize: 8 }, fromSides: 'E', toSides: 'W', meaning: 'Grounding: action reads or writes the system' }); }
    if (links.length) d.routeEdges(links, obstacles, { exact: true });
  }
  // trust layer band
  if ((spec.trustLayer || []).length) {
    let x1 = 0;
    for (const c of d.cells) if (c.vertex && c.parent === '1') x1 = Math.max(x1, c.geo.x + c.geo.w);
    // one row: lock, bold title, then the chips
    const band = zone(d, 'trust', 0, totalH + 40, x1, 50, 'Einstein Trust Layer', '#fdf0f7', '#b60554', { arcSize: 16, fontSize: 12, verticalAlign: 'middle', spacingLeft: 44, spacingTop: 0 });
    d.icon('utility/lock', 12, 13, 24, band.id);
    let px = Math.ceil((44 + textWidth('Einstein Trust Layer', 12, true, d.skin.sans) + 24) / 10) * 10;
    for (const t of spec.trustLayer) { const w = up10(textWidth(t, 10, true, d.skin.sans) + 20); d.node({ id: d.uid('trust_chip'), x: px, y: 15, w, h: 20, value: `<b>${lbl(t)}</b>`, parent: band.id, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: '#b60554', strokeWidth: 1, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 10, whiteSpace: undefined, part: '1' } }); px += w + 8; }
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

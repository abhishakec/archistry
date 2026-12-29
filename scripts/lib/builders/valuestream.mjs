// valuestream.mjs — value-stream-map: what a record waits for and what is done on it, step by step.
// From top to bottom: the totals, a bar that shows where the time goes, the steps, the time ladder, what improves each step.
// Every total is worked out from the steps. The longest wait is the bottleneck.
import { Diagram, finishPage, measure, textWidth, drawCard, measureCard, resolveIcon, solid, wash, mixHex, nearTile, h, up10, LOOK } from '../dsl.mjs';
import { secStack } from '../mx.mjs';

const WORK = '#0176d3', WAIT = '#c25e00', STOP = '#ba0517', BETTER = '#2e844a', INK = '#36425c';
const GAP = 58, BAR = 30, X0 = 54;
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

/** "1 d 4 h", "30 m", "1.5 h" or a number of minutes -> minutes. A day is 24 hours on the clock. */
export function minutes(v) {
  if (typeof v === 'number') return v;
  let t = 0, hit = false;
  for (const [, n, u] of String(v || '').matchAll(/([\d.,]+)\s*(d|h|m)/gi)) { t += parseFloat(n.replace(',', '.')) * { d: 1440, h: 60, m: 1 }[u.toLowerCase()]; hit = true; }
  return hit ? Math.round(t) : NaN;
}
/** minutes -> "48 h 30 m"; from four days on in days */
export function clock(t) {
  const d = t >= 5760 ? Math.floor(t / 1440) : 0, hh = Math.floor((t - d * 1440) / 60), m = Math.round(t % 60);
  return [d && `${d} d`, hh && `${hh} h`, m && `${m} m`].filter(Boolean).join(' ') || '0 m';
}

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx), sans = d.skin.sans;
  d.ownLook = true;
  const time = (s, k, o = s) => { if (o[k] === undefined) return 0; const t = minutes(o[k]); if (!Number.isFinite(t)) { d.warnings.push(`"${s.label}": ${k} "${o[k]}" is not a time: write "20 m", "4 h" or "1 d"`); return 0; } return t; };
  const steps = spec.steps.map((s) => Object.assign({}, s, { wait: time(s, 'wait'), work: time(s, 'work'), to: s.to && { wait: time(s, 'wait', s.to), work: time(s, 'work', s.to) } }));
  if (!steps.length) throw new Error('a value stream map needs "steps": [{ label, who, wait, work }]');
  const n = steps.length, sum = (f) => steps.reduce((a, s) => a + f(s), 0);
  const work = sum((s) => s.work), wait = sum((s) => s.wait), lead = work + wait, longest = Math.max(...steps.map((s) => s.wait)), stop = longest > 0 ? steps.find((s) => s.wait === longest) : null;
  if (steps.some((s) => s.bottleneck) && !(stop && stop.bottleneck)) d.warnings.push(`the bottleneck is the longest wait (${stop ? stop.label : 'none'}); "bottleneck" is not read`);
  if (n > 9) d.warnings.push(`${n} steps: a value stream map reads best with 5 to 9; group the small ones`);
  const right = steps.filter((s) => s.right !== undefined), rolled = right.length ? Math.round(right.reduce((a, s) => a * s.right / 100, 1) * 100) : null;
  const pct = (a, b) => { const v = b ? a / b * 100 : 0; return (v < 1 ? Math.round(v * 10) / 10 : Math.round(v)) + '%'; };

  const tall = (v, size, w) => measure(v, { fontFamily: sans, fontSize: size, whiteSpace: 'wrap', align: 'left' }, w).h;
  const words = { fontFamily: sans, whiteSpace: 'wrap', align: 'left', verticalAlign: 'top', part: '1', fillColor: 'none', strokeColor: 'none' };
  const plain = { fontFamily: sans, fillColor: 'none', strokeColor: 'none', align: 'left', verticalAlign: 'middle', whiteSpace: undefined, fontColor: d.ink.text };
  const tile = (icon, hue) => { const m = /^generic\/([a-z0-9_]+)$/.exec(String(icon || '')), k = m && `tile/${m[1]}:${nearTile(hue)}`; return k && resolveIcon(k) ? k : icon; };

  // ---- the steps: one size for all, in sections that can be edited one by one
  const parts = (s) => [['Work time', clock(s.work)], ['Right first time', s.right === undefined ? null : s.right + '%'], [s.object || 'Case', s.status]].filter((v) => v[1]).map(([k, v]) => `<font style="font-size:10px" color="#5c5c5c"><b>${h(k)}</b></font><br><div style="margin-top:3px">${h(v)}</div>`);
  const name = (s) => `<b>${h(s.label || '')}</b>` + (s.who ? `<br><font style="font-size:11px" color="${INK}">${h(s.who)}</font>` : '');
  const mark = (s) => (s === stop ? ['Bottleneck', STOP] : s.right !== undefined && s.right <= 75 ? ['Rework', solid(WAIT)] : null), marks = steps.some(mark);
  const CW = Math.max(180, spec.cardWidth || 0), stack = (s, w) => { const v = parts(s); return secStack(w, X0, tall(name(s), LOOK.title, w - X0 - 12), v.length, (i, r) => tall(v[i], 12, r), marks ? 28 : 0); };
  // names of one line and of two start their sections at the same height
  const NH = Math.max(32, ...steps.map((s) => tall(name(s), LOOK.title, CW - X0 - 12))), lay = (s) => { const v = parts(s); return secStack(CW, X0, NH, v.length, (i, r) => tall(v[i], 12, r), marks ? 28 : 0); };
  const CH = up10(Math.max(...steps.map((s) => lay(s).h))), W0 = n * CW + (n - 1) * GAP, x = (i) => i * (CW + GAP);

  // ---- the totals
  const facts = [['Lead time', clock(lead), 'From start to finish', 'timer', WORK], ['Work time', clock(work), `${pct(work, lead)} of the lead time`, 'wrench', WORK], ['Waiting', clock(wait), `${pct(wait, lead)} of the lead time`, 'hourglass', WAIT]];
  if (rolled !== null) facts.push(['Right first time', rolled + '%', 'Through all steps, no rework', 'badge_check', '#3a49da']);
  if (steps.some((s) => s.to)) facts.push(['Target lead time', clock(sum((s) => (s.to ? s.to.wait + s.to.work : s.wait + s.work))), 'With the improvements below', 'rocket', BETTER]);
  const FG = 16, W = Math.max(W0, facts.length * 190 + (facts.length - 1) * FG), fw = // with few steps the totals set the width
    (W - FG * (facts.length - 1)) / facts.length, FH = 84;
  facts.forEach(([label, value, sub, icon, hue], i) => {
    const c = d.node({ id: d.uid('total'), x: Math.round(i * (fw + FG)), y: 0, w: Math.round(fw), h: FH, value: `<font style="font-size:12px" color="${INK}">${h(label)}</font><br><b><font style="font-size:22px">${h(value)}</font></b><br><font style="font-size:11px" color="${INK}">${h(sub)}</font>`, connectable: '0', style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: wash(hue), strokeColor: mixHex(hue, 0.6), strokeWidth: 1.2, fontFamily: sans, fontSize: 12, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: 64, spacingRight: 8, container: '1', collapsible: '0', recursiveResize: '0' } });
    d.icon(`tile/${icon}:${nearTile(hue)}`, 14, (FH - 38) / 2, 38, c.id);
  });
  let y = FH + 26;
  const head = (t) => { d.text(0, y, W, 22, `<b>${h(t)}</b>`, { ...plain, fontSize: 14 }); y += 30; };
  const block = (id, bx, by, w, hh, text, hue, parent = '1', arc = 8) => d.node({ id: d.uid(id), x: bx, y: by, w, h: hh, value: text ? `<b>${h(text)}</b>` : '', parent, connectable: '0', style: { rounded: '1', arcSize: arc, absoluteArcSize: '1', fillColor: solid(hue, 4.6), strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });

  // ---- where the time goes: every wait to scale, and all the work together
  if (spec.bar !== false && lead) {
    head(spec.barLabel || 'Where the time goes');
    const seg = [...steps.filter((s) => s.wait).map((s) => ({ v: s.wait, t: `${s.label}: ${clock(s.wait)}`, u: clock(s.wait), hue: s === stop ? STOP : WAIT })), { v: work, t: `Work: ${clock(work)}`, u: clock(work), hue: WORK }];
    const room = W - 3 * (seg.length - 1), least = 18, small = seg.filter((s) => s.v / lead * room < least), rest = room - small.length * least, big = lead - small.reduce((a, s) => a + s.v, 0);
    let at = 0;
    seg.forEach((s, i) => { const w = small.includes(s) ? least : i === seg.length - 1 && !small.includes(s) ? W - at : Math.round(s.v / big * rest), fits = (t) => textWidth(t, 11, true, sans) + 14 <= w; const c = block('time', at, y, w, BAR, fits(s.t) ? s.t : fits(s.u) ? s.u : '', s.hue); c.tooltip = s.t; at += w + 3; });
    y += BAR + 28;
  }

  // ---- step cards and arrows
  head(spec.stepsLabel || 'The steps today');
  const cells = steps.map((s, i) => {
    const m = mark(s), hue = s === stop ? STOP : WORK, L = lay(s), v = parts(s), id = s.id ? d.uid(s.id) : d.uid('step');
    const c = d.node({ id, x: x(i), y, w: CW, h: CH, value: '', tooltip: s.note, link: s.link, style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: s === stop ? wash(STOP) : '#ffffff', strokeColor: hue, strokeWidth: s === stop ? 2 : LOOK.stroke, sfdSec: '1', sfdCol: '1', container: '1', collapsible: '0', recursiveResize: '0' } });
    if (s.icon && !resolveIcon(s.icon)) d.warnings.push(`icon not found: ${s.icon}`); else if (s.icon) d.icon(tile(s.icon, hue), 12, 11, 32, c.id);
    d.text(X0, 11, L.w, NH, name(s), { ...words, fontSize: LOOK.title, fontColor: d.ink.text, sfdSp: 'name' }, c.id);
    v.forEach((t, k) => { const q = L.cells[k]; d.node({ id: d.uid('step_rule'), x: q.rule.x, y: q.rule.y, w: q.rule.w, h: 1, value: '', parent: c.id, connectable: '0', style: { fillColor: '#d5dbe6', strokeColor: 'none', part: '1', sfdSp: 'rule', whiteSpace: undefined } }); d.text(q.text.x, q.text.y, q.text.w, q.text.h, t, { ...words, fontSize: 12, fontColor: d.ink.text, sfdSp: 'sec' }, c.id); });
    if (m) { const b = block('mark', X0, CH - 30, Math.ceil(textWidth(m[0], 10, true, sans)) + 18, 20, m[0], m[1], c.id, 4); b.style.fontSize = 10; Object.assign(b.style, { sfdSp: 'chip', part: '1', sfdBadge: '1', sfdBadgePos: 'bl' }); }
    return c;
  });
  for (let i = 1; i < n; i++) d.edge({ id: d.uid('next'), source: cells[i - 1].id, target: cells[i].id, exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, style: { edgeStyle: 'orthogonalEdgeStyle', strokeColor: d.ink.line, strokeWidth: 1.4 } });
  y += CH + 24;

  // ---- the time ladder: waiting on the upper rung, between the steps; work on the lower one, under its step
  head(spec.ladderLabel || 'Time ladder');
  steps.forEach((s, i) => {
    if (i) { const t = clock(s.wait), c = block('wait', x(i) - GAP, y, GAP, BAR, s.wait ? t : '0', s === stop ? STOP : WAIT); if (textWidth(t, 11, true, sans) > GAP - 6) { c.style.whiteSpace = 'wrap'; c.style.fontSize = 10; } c.tooltip = `Waits ${t} before ${s.label}`; }
    block('work', x(i), y + BAR, CW, BAR, clock(s.work), WORK).tooltip = `${s.label}: ${clock(s.work)} of work`;
  });
  if (steps[0].wait) d.warnings.push(`the first step has a wait of ${clock(steps[0].wait)}: it counts in the totals, but the ladder starts with the first step`);
  y += 2 * BAR + 28;

  // ---- what improves each step
  const better = steps.map((s) => { const b = typeof s.improve === 'string' ? { label: s.improve } : s.improve; return b && Object.assign({}, b, { lines: [...list(b.sub), ...(s.to ? [`Now ${clock(s.wait + s.work)}`, `Target ${clock(s.to.wait + s.to.work)}`] : [])], icon: tile(b.icon || 'generic/sparkles', BETTER), sub: undefined, kind: 'success' }); });
  if (better.some(Boolean)) {
    head(spec.improveLabel || 'What improves each step');
    const BH = up10(Math.max(...better.filter(Boolean).map((b) => measureCard(d, b, { minW: CW, maxW: CW }).h)) + 8);
    better.forEach((b, i) => { if (b) drawCard(d, b, { x: x(i), y, w: CW, h: BH }, '1', { style: { fillColor: wash(BETTER), strokeColor: BETTER, strokeWidth: 1.2 } }); });
    d.usedKinds.delete('success');
  }
  const L = spec.legendLabels || {}, key = (k, label, hue) => { if (L[k] !== false) d.legendExtra.push({ swatch: { style: { fillColor: solid(hue, 4.6), strokeColor: solid(hue, 4.6), strokeWidth: 1 } }, label: L[k] || label }); };
  key('work', 'Work', WORK); if (wait) key('wait', 'Waiting', WAIT); if (stop) key('bottleneck', 'Bottleneck: the longest wait', STOP); if (better.some(Boolean)) key('improve', 'Improvement', BETTER);
  return [finishPage(d)];
}

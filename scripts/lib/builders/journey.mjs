// journey.mjs — customer-journey and service-blueprint, one look: coloured stage arrows (user, 2026-12-23), one column colour per stage, thoughts as
// quotes, a smooth emotion line with faces, pain points in red above opportunities in green, systems with their icons.
// Journey after NN/g: person and scenario on top, stages with actions, thoughts and emotions, then opportunities and owners.
// Blueprint after NN/g and IxDF: evidence, customer actions, front stage, back stage, support processes. The three lines have a
// strip of their own between the rows, short arrows cross them (one-way, or both ways where the two sides must agree), and
// what the customer cannot see lies on a darker ground.
import { Diagram, avatarFor, finishPage, stackLanes, measure, h, up10, clamp, textWidth, resolveIcon, mixHex, LOOK, wash, solid, styleImage } from '../dsl.mjs';
import { secLayout, moodOf, moodFace } from '../mx.mjs';

const STAGE = ['#0176d3', '#0b827c', '#5a1ba9', '#dd5a1b', '#3a49da', '#2e844a'];
const DETAIL = '#36425c', NOTCH = 14, GAP = 8;
// a line icon for the usual rows; a row can name its own
const ROW_ICON = [[/customer action/i, 'user'], [/front.?stage/i, 'headset'], [/back.?stage/i, 'users'], [/support|process/i, 'workflow'], [/evidence/i, 'file_text'], [/time|duration/i, 'clock'], [/doing|action|steps?$/i, 'clipboard_list'], [/think|mindset|thought/i, 'message_square'], [/touch|channel/i, 'smartphone'], [/feel|emotion/i, 'heart_pulse'], [/pain|friction|problem|fail|risk/i, 'triangle_alert'], [/opportunit|idea|improve/i, 'lightbulb'], [/owner|team|responsib/i, 'users'], [/system|product|tech/i, 'layers'], [/metric|kpi|measure/i, 'trending_up']];
const rowIcon = (r, label) => r.icon || (ROW_ICON.find(([re]) => re.test(label)) || [])[1];
const MOOD = (s) => moodOf(s)[2];
const face = (s) => 'data:image/svg+xml;base64,' + Buffer.from(moodFace(s)).toString('base64');
// monotone cubic through the points, as a fine polyline: it never swings past a high or a low
const smooth = (p, step = 8) => {
  const n = p.length, s = [], t = [], out = [p[0]];
  for (let i = 0; i < n - 1; i++) s.push((p[i + 1].y - p[i].y) / (p[i + 1].x - p[i].x));
  for (let i = 0; i < n; i++) t.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]));
  for (let i = 0; i < n - 1; i++) for (let k = 1; k <= step; k++) {
    const u = k / step, w = p[i + 1].x - p[i].x, a = u * u * u, b = u * u;
    out.push({ x: Math.round(p[i].x + u * w), y: Math.round(((2 * a - 3 * b + 1) * p[i].y + (a - 2 * b + u) * w * t[i] + (3 * b - 2 * a) * p[i + 1].y + (a - b) * w * t[i + 1]) * 10) / 10 });
  }
  return out;
};

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const sans = d.skin.sans, INK = d.ink.text;
  const phases = (spec.phases || []).map((p) => (typeof p === 'string' ? { label: p } : p)), n = phases.length;
  if (!n) throw new Error('a journey needs "phases"');
  const LW = spec.labelWidth || 150, CW = spec.columnWidth || clamp(Math.round(1240 / n / 10) * 10, 180, 260), W = LW + CW * n;
  const colX = (i) => LW + i * CW, cellW = CW - GAP;
  const stage = phases.map((p, i) => { const k = p.kind && d.kind(p.kind, false); return k ? k.strong || k.stroke : STAGE[i % STAGE.length]; });
  const text = (x, y, w, hh, v, st = {}, parent) => d.text(x, y, w, hh, v, Object.assign({ fontFamily: sans, whiteSpace: 'wrap', connectable: undefined }, st), parent);
  const caption = (t) => `<font style="font-size:10px" color="${LOOK.sub}"><b>${h(t)}</b></font>`;
  const blueprint = (spec.rows || []).some((r) => r.divider !== undefined);
  let y = 0;

  // ---- the person: who, what they want, what happens
  const p = spec.persona;
  if (p) {
    // its sections: goal, scenario and what the person expects, or any others under "sections"
    const facts = [['Goal', p.goal], ['Scenario', p.scenario], ['Expects', p.expects], ...(p.sections || []).map((f) => [f.title || '', f.text || ''])].filter((f) => f[1]);
    const nameV = `<b>${h(p.name || 'Persona')}</b>` + (p.role ? `<br><font style="font-size:12px" color="${DETAIL}">${h(p.role)}</font>` : '');
    const nameW = facts.length ? clamp(up10(measure(nameV, { fontFamily: sans, fontSize: 15 }, 9999).w * 1.05 + 10), 160, 320) : W - 100;
    const factV = facts.map(([k, v]) => `${caption(k)}<br><div style="margin-top:4px">${h(v)}</div>`);
    const L = (H) => secLayout(W, H, 72, nameW, facts.length, (i, w) => measure(factV[i], { fontFamily: sans, fontSize: 12, whiteSpace: 'wrap' }, w).h);
    const hh = up10(Math.max(64, measure(nameV, { fontFamily: sans, fontSize: 15, whiteSpace: 'wrap' }, nameW).h + 24, L(0).h));
    const c = d.node({ id: d.uid('persona'), x: 0, y, w: W, h: hh, value: '', connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: '#b3c0cf', strokeWidth: 1, container: '1', collapsible: '0', sfdSec: '1' } });
    d.icon(p.icon || avatarFor(d, p.name || 'Persona', p.role), 14, Math.round((hh - 44) / 2), 44, c.id, undefined, true);
    text(72, 0, nameW, hh, nameV, { fontSize: 15, verticalAlign: 'middle', fontColor: INK, part: '1', sfdSp: 'name' }, c.id);
    L(hh).cells.forEach((q, i) => {
      d.node(Object.assign({ id: d.uid('persona_rule'), value: '', parent: c.id, connectable: '0', style: { fillColor: '#d5dbe6', strokeColor: 'none', part: '1', sfdSp: 'rule' } }, q.rule));
      text(q.text.x, q.text.y, q.text.w, q.text.h, factV[i], { fontSize: 12, verticalAlign: 'top', fontColor: INK, part: '1', sfdSp: 'sec' }, c.id);
    });
    y += hh + 16;
  }

  // ---- stages: solid arrows
  const PH = phases.some((q) => q.sub) ? 58 : 48;
  text(0, y, LW - 10, PH, caption(String(spec.phaseLabel || 'Stage').toUpperCase()), { verticalAlign: 'middle', spacingLeft: 14 });
  phases.forEach((q, i) => {
    const v = `<b>${h(String(q.label))}</b>` + (q.sub ? `<br><font style="font-size:11px" color="#ffffff">${h(q.sub)}</font>` : '');
    d.node({ id: d.uid('phase_' + q.label), x: colX(i), y, w: i === n - 1 ? CW - 2 : cellW + NOTCH, h: PH, value: v, connectable: '0', style: { shape: 'step', perimeter: 'stepPerimeter', size: NOTCH, fixedSize: '1', fillColor: solid(stage[i], 4.5), strokeColor: 'none', fontFamily: sans, fontSize: 13, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', spacingLeft: NOTCH + 2, spacingRight: NOTCH } });
  });
  y += PH + 12;

  // ---- rows
  const lanes = [], breaks = new Set(); // breaks: the lanes that start a new block below a line
  let hidden = false, above = null, line = null; // below the line of visibility; the last row of boxes; the line just drawn
  const unseen = new Set(), ways = new Set();
  const laneText = (label, sub) => `<b>${h(label)}</b>` + (sub ? `<br><font style="font-size:11px" color="${DETAIL}">${h(sub)}</font>` : '');
  // a row name of many lines makes its row taller; up to 8px over, it stands in the space above and below
  const laneH = (hh, label, sub) => { const m = measure(laneText(label, sub), { fontFamily: sans, fontSize: LOOK.title, whiteSpace: 'wrap', align: 'left' }, LW - 52).h; return m > hh + 8 ? up10(m + 12) : hh; };
  const lane = (yy, hh, label, sub, r) => {
    const ic = rowIcon(r, label), key = ic && (resolveIcon('generic/' + ic) ? 'generic/' + ic : ic);
    const v = laneText(label, sub);
    lanes.push(d.node({ id: d.uid('lane_' + label), x: 0, y: yy, w: W, h: hh, value: v, connectable: '0', style: { fillColor: '#fafafa', strokeColor: LOOK.greyline, fontFamily: sans, fontSize: LOOK.title, fontColor: INK, align: 'left', verticalAlign: 'middle', spacingLeft: key ? 42 : 14, spacingRight: W - LW + 6, whiteSpace: 'wrap' } }));
    if (key) d.icon(key, 14, yy + Math.round((hh - 20) / 2), 20);
    if (hidden) unseen.add(lanes[lanes.length - 1]);
    if (line) breaks.add(lanes[lanes.length - 1]);
  };
  // a line of the blueprint: a strip between two blocks of rows, its name at the left
  const drawLine = (r) => {
    const name = String(r.divider), main = /visib/i.test(name), H = 36, col = main ? '#032d60' : '#5a7299';
    const rule = d.edge({ id: d.uid('divider'), style: Object.assign({ endArrow: 'none', strokeColor: col, strokeWidth: main ? 2 : 1.2, rounded: '0', jumpStyle: 'none' }, main ? {} : { dashed: '1', dashPattern: '5 4' }), sourcePoint: { x: 0, y: y + H / 2 }, targetPoint: { x: W, y: y + H / 2 } });
    const tw = up10(textWidth(name, 10, true) + 24);
    rule.style.sfdOf = d.uid('divider_tag'); // the line belongs to its name
    d.node({ id: rule.style.sfdOf, x: 0, y: y + H / 2 - 10, w: tw, h: 20, value: `<b>${h(name)}</b>`, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: solid(col), strokeColor: 'none', fontFamily: sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
    y += H;
    if (main) hidden = true;
    line = r;
  };
  // the arrows across a line: "down" (default), "up", "both" or "none", one for all or one per step
  const arrows = (row) => {
    if (line && above && line.arrows !== false) for (let i = 0; i < n; i++) {
      const a = above[i], b = row[i], dir = [].concat(line.arrows || 'down'), way = dir.length > 1 ? dir[i] || 'none' : dir[0];
      if (!a || !b || way === 'none') continue;
      const both = way === 'both', up = way === 'up';
      d.edge({ id: d.uid('dep'), source: up ? b.id : a.id, target: up ? a.id : b.id, exit: { fx: 0.5, fy: up ? 0 : 1 }, entry: { fx: 0.5, fy: up ? 1 : 0 }, style: Object.assign({ strokeColor: DETAIL, strokeWidth: 1.4, endArrow: 'block', endFill: '1', endSize: 5, jumpStyle: 'none' }, both ? { startArrow: 'block', startFill: '1', startSize: 5 } : {}) });
      ways.add(both ? 'both' : 'one');
    }
    above = row;
    line = null;
  };
  const emo = spec.emotion || null;
  const drawEmotion = (r) => {
    const pts = [];
    emo.forEach((e, i) => { if (i < n && e !== null && e !== undefined) { const o = typeof e === 'number' ? { score: e } : e; pts.push(Object.assign({}, o, { sc: clamp(o.score || 0, -2, 2), x: colX(i) + cellW / 2 })); } });
    const EH = 184, mid = y + 82, STEP = 26, x0 = LW, w0 = W - LW - GAP;
    lane(y, EH, spec.emotionLabel || r.label || 'Feeling', r.sub, r);
    const sfdOf = lanes[lanes.length - 1].id; // both lines belong to this row
    // above the middle line it goes well, below it goes wrong
    for (const [id, yy, hh, k, t, va] of [['good', y + 8, mid - y - 8, '#2e844a', 'Positive', 'top'], ['bad', mid, y + EH - 8 - mid, '#ba0517', 'Negative', 'bottom']]) d.node({ id: d.uid('emo_' + id), x: x0, y: yy, w: w0, h: hh, value: `<b>${t}</b>`, connectable: '0', style: { fillColor: wash(k), sfdTint: '2', strokeColor: 'none', fontFamily: sans, fontSize: 9, fontColor: DETAIL, align: 'left', verticalAlign: va, spacingLeft: 8, spacingTop: 5, spacingBottom: 5 } });
    d.edge({ id: d.uid('emo_mid'), style: { endArrow: 'none', strokeColor: '#b3c0cf', dashed: '1', dashPattern: '3 4', strokeWidth: 1, rounded: '0', sfdOf }, sourcePoint: { x: x0, y: mid }, targetPoint: { x: x0 + w0, y: mid } });
    for (const q of pts) q.y = mid - q.sc * STEP;
    if (pts.length > 1) { const s = smooth(pts); d.edge({ id: d.uid('emo_line'), style: { endArrow: 'none', strokeColor: INK, strokeWidth: 2.4, rounded: '0', sfdOf }, sourcePoint: s[0], targetPoint: s[s.length - 1], points: s.slice(1, -1) }); }
    const low = pts.length ? Math.min(...pts.map((q) => q.sc)) : 0;
    let marked = false;
    for (const q of pts) {
      // the face carries its word and its tag, so they move and are edited together
      const f = d.node({ id: d.uid('emo_pt'), x: q.x - 14, y: q.y - 14, w: 28, h: 28, value: '', connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: styleImage(face(q.sc)), sfdMood: String(q.sc) } });
      text(14 - cellW / 2, 31, cellW, 18, q.label ? `<b>${h(q.label)}</b>` : '', { align: 'center', fontSize: 11, fontColor: solid(MOOD(q.sc)), part: '1', sfdSp: 'word' }, f.id);
      const tag = q.moment || (!marked && low < 0 && q.sc === low ? spec.lowLabel || 'Lowest point' : null);
      if (tag) {
        if (!q.moment) marked = true;
        const tw = up10(textWidth(tag, 10, true) + 20);
        d.node({ id: d.uid('emo_tag'), x: 14 - tw / 2, y: q.sc > 1 ? (q.label ? 50 : 32) : -26, w: tw, h: 20, parent: f.id, value: `<b>${h(tag)}</b>`, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: solid(MOOD(q.sc)), strokeColor: 'none', fontFamily: sans, fontSize: 10, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined } });
      }
    }
    y += EH;
  };

  let emotionDone = false;
  for (const r of spec.rows || []) {
    if (r.divider !== undefined) { drawLine(r); continue; }
    if (r.summary) { hidden = false; above = null; line = r; y += 12; } // measures of the whole step: a block of their own, on the light ground
    if (r.emotion) { if (emo) { drawEmotion(r); emotionDone = true; } continue; }
    const label = String(r.label || ''), cells = r.cells || [];
    const chips = r.style === 'chips' || cells.some((c) => Array.isArray(c) && r.style !== 'list');
    const quote = r.style === 'quote' || (!r.style && !chips && /think|mindset|thought/i.test(label));
    const icons = chips && (r.icons !== undefined ? r.icons : /system|product|tech/i.test(label));
    // status rows wear the status colour, every other row the colour of its stage
    const k = r.kind && ['danger', 'success', 'warning'].includes(d.palette.kindKey(r.kind)) ? d.kind(r.kind, false) : null;
    const status = k && (k.strong || k.stroke);
    if (chips) {
      const CH = icons ? 28 : 24, placed = Array.from({ length: n }, (_, i) => {
        let cx = 0, cy = 0, ch = CH; // ch: height of the tallest chip in this line
        return [].concat(cells[i] || []).map((t) => {
          const o = typeof t === 'object' && t ? t : { label: String(t) }, ic = icons || o.icon ? resolveIcon(o.icon || o.label) : null;
          const w = icons ? cellW : clamp(up10(textWidth(o.label, 11, true) + 22), 44, cellW);
          // words wider than the stage wrap inside a taller chip
          const inner = w - (icons ? (ic ? 40 : 20) : 4), big = textWidth(o.label, 11, true, sans) > inner ? Math.max(CH, Math.ceil(measure(`<b>${h(o.label)}</b>`, { fontFamily: sans, fontSize: 11, whiteSpace: 'wrap' }, inner - 6).h) + 10) : CH;
          if (cx && cx + w > cellW) { cx = 0; cy += ch + 6; ch = CH; }
          ch = Math.max(ch, big);
          const it = { t: o.label, ic, x: cx, y: cy, w, h: big, wrap: big > CH };
          cx += w + 6;
          return it;
        });
      });
      const lowest = (l) => Math.max(0, ...l.map((it) => it.y + it.h));
      const rh = laneH(Math.max(CH, ...placed.map(lowest)), label, r.sub);
      lane(y, rh + 20, label, r.sub, r);
      placed.forEach((l, i) => {
        const lh = lowest(l), col = status || stage[i];
        for (const it of l) {
          const c = d.node({ id: d.uid('chip'), x: colX(i) + it.x, y: y + 10 + (icons ? 0 : Math.round((rh - lh) / 2)) + it.y, w: it.w, h: it.h, value: `<b>${h(it.t)}</b>`, connectable: '0', style: Object.assign({ rounded: '1', arcSize: icons ? 14 : 24, absoluteArcSize: '1', strokeColor: icons ? mixHex(col, 0.55) : col, strokeWidth: 1.2, fontFamily: sans, fontColor: INK, fontSize: 11, align: icons ? 'left' : 'center', verticalAlign: 'middle', spacingLeft: icons ? (it.ic ? 32 : 12) : 0, whiteSpace: it.wrap ? 'wrap' : undefined }, icons ? { fillColor: '#ffffff', container: '1', collapsible: '0' } : { fillColor: wash(col), sfdTint: '1' }) });
          if (it.ic) d.icon(it.ic.key, 8, (it.h - 18) / 2, 18, c.id);
        }
      });
      y += rh + 20;
      above = line = null;
      continue;
    }
    const vals = Array.from({ length: n }, (_, i) => { const l = [].concat(cells[i] || []).map(String); const t = l.length > 1 ? l.map((s) => '• ' + h(s)).join('<br>') : h(l[0] || ''); return t && quote ? `<i>“${t.replace(/^["“]|["”]$/g, '')}”</i>` : t; });
    const rh0 = up10(Math.max(44, ...vals.map((v) => measure(v, { fontFamily: sans, fontSize: 12, whiteSpace: 'wrap' }, cellW - 26).h + 22)));
    const rh = laneH(rh0, label, r.sub);
    lane(y, rh + 16, label, r.sub, r);
    const boxes = vals.map((v, i) => {
      if (!v) return null; // nothing to say at this stage: no empty box
      const col = status || stage[i], tinted = status || quote;
      return d.node({ id: d.uid('jc'), x: colX(i), y: y + 8, w: cellW, h: rh, value: v, connectable: blueprint ? undefined : '0', style: Object.assign({ rounded: '1', arcSize: 16, absoluteArcSize: '1', strokeColor: quote && !status ? mixHex(col, 0.45) : col, strokeWidth: LOOK.stroke, fontFamily: sans, fontColor: INK, fontSize: 12, align: 'left', verticalAlign: 'middle', spacingLeft: 12, spacingRight: 10 }, tinted ? { fillColor: wash(col), sfdTint: '1' } : { fillColor: '#ffffff' }) });
    });
    arrows(boxes);
    y += rh + 16;
  }
  if (emo && !emotionDone) drawEmotion({});
  const blocks = [];
  for (const l of lanes) if (!blocks.length || breaks.has(l)) blocks.push([l]); else blocks[blocks.length - 1].push(l);
  for (const b of blocks) stackLanes(b);
  for (const l of lanes) Object.assign(l.style, unseen.has(l) ? { fillColor: '#eef2f8', strokeColor: '#d5dbe6', sfdTint: '2' } : { fillColor: '#fafafa' });
  for (const [w, label] of [['one', 'One side hands over'], ['both', 'Both sides must agree']]) if (ways.has(w)) d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: DETAIL, strokeWidth: 1.4, endArrow: 'block', endFill: '1', endSize: 5 }, w === 'both' ? { startArrow: 'block', startFill: '1', startSize: 5 } : {}), label: (spec.arrowLabels && spec.arrowLabels[w]) || label });
  if (unseen.size) d.legendExtra.push({ swatch: { style: { fillColor: '#eef2f8', sfdTint: '2', strokeColor: '#b3c0cf' } }, label: 'Not visible to the customer' });
  // lanes lie behind everything that stands on them
  d.cells = [...lanes, ...d.cells.filter((c) => !lanes.includes(c))];
  return [finishPage(d)];
}

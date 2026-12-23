// journey.mjs (golden look) — phase x row grids: customer-journey map (with emotion curve) and service-blueprint.
// Phases are soft zones with mono caps titles, rows are soft lanes, cells are golden cards, the emotion curve a thin line.
import { Diagram, finishPage, stackLanes, measure, h, small, up10, clamp, textWidth, resolveIcon, mixHex, GOLDEN, LOOK, wash } from '../dsl.mjs';

const cap = (t, color = LOOK.sub) => `<font style="font-size:10px" color="${color}"><b>${t}</b></font>`;
const sans = (t, size, color) => `<font style="font-size:${size}px" color="${color}">${t}</font>`;
const monoStyle = (size, color, extra = {}) => Object.assign({ fillColor: 'none', strokeColor: 'none', fontSize: size, fontColor: color, whiteSpace: undefined }, extra);

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const phases = (spec.phases || []).map((p) => (typeof p === 'string' ? { label: p } : p));
  if (!phases.length) throw new Error('a journey needs "phases"');
  const rows = spec.rows || [];
  const LW = spec.labelWidth || 130, CW = spec.columnWidth || clamp(Math.round(1240 / phases.length / 10) * 10, 170, 260), n = phases.length;
  const W = LW + CW * n;
  const SOFT = GOLDEN.soft;
  let y = 0;
  // persona: a soft zone with the icon, name and the goal and scenario
  const p = spec.persona;
  if (p) {
    const ek = d.kind('external', false);
    const iconR = resolveIcon(p.icon || 'utility/user');
    let v = `<b>${h(p.name || 'Persona')}</b>`;
    if (p.role) v += '  ' + small(h(p.role), d.ink.sub, 11);
    if (p.goal) v += `<br>${small('<b>Goal:</b> ' + h(p.goal), d.ink.text, 11)}`;
    if (p.scenario) v += `<br>${small('<b>Scenario:</b> ' + h(p.scenario), d.ink.text, 11)}`;
    const hh = up10(measure(v, { fontFamily: d.skin.sans, fontSize: 13 }, W - 80).h + 24);
    const c = d.node({ id: d.uid('persona'), x: 0, y, w: W, h: hh, value: v, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: ek.fill, strokeColor: ek.strong || ek.stroke, strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 13, align: 'left', spacingLeft: 62, container: '1', collapsible: '0' } });
    if (iconR) d.icon(iconR.key, 14, Math.round((hh - 32) / 2), 32, c.id);
    y += hh + 16;
  }
  // phases: soft zones with a mono caps title
  const PH = phases.some((ph) => ph.sub) ? 56 : 44;
  phases.forEach((ph, i) => {
    const k = d.kind(ph.kind || 'salesforce', false);
    const v = `<b>${h(String(ph.label))}</b>` + (ph.sub ? '<br>' + sans(h(ph.sub), 11, LOOK.sub) : '');
    d.node({ id: d.uid('phase_' + ph.label), x: LW + i * CW + 2, y, w: CW - 8, h: PH, value: v, connectable: '0', style: monoStyle(LOOK.title, d.ink.text, { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: k.fill, strokeColor: k.strong || k.stroke, strokeWidth: LOOK.stroke, align: 'left', verticalAlign: 'middle', spacingLeft: 12, spacingRight: 6 }) });
  });
  d.text(0, y, LW - 10, PH, cap(h(String(spec.phaseLabel || 'Stage').toUpperCase())), monoStyle(10, LOOK.sub, { verticalAlign: 'middle', spacingLeft: 8 }));
  y += PH + 10;
  const emo = spec.emotion || null;
  const laneRows = [], dividers = [];
  const lane = (yy, hh, label, sub, k) => {
    laneRows.push(d.node({ id: d.uid('lane_' + label), x: 0, y: yy, w: W - 4, h: hh, value: `<b>${h(String(label || ''))}</b>` + (sub ? '<br>' + sans(h(sub), 11, LOOK.sub) : ''), connectable: '0', style: monoStyle(LOOK.title, d.ink.text, { fillColor: k ? k.fill : '#fafaf9', strokeColor: k ? (k.strong || k.stroke) : LOOK.greyline, strokeWidth: LOOK.stroke, align: 'left', verticalAlign: 'middle', spacingLeft: 12, spacingRight: W - 4 - LW + 8, whiteSpace: 'wrap' }) }));
  };
  const drawEmotion = (yy) => {
    const EH = 120;
    lane(yy, EH, spec.emotionLabel || 'Feeling', null, null);
    d.edge({ id: d.uid('emo_mid'), style: { endArrow: 'none', strokeColor: d.ink.border, dashed: '1', dashPattern: '2 4', strokeWidth: 0.6, rounded: '0' }, sourcePoint: { x: LW + 8, y: yy + EH / 2 }, targetPoint: { x: LW + CW * n - 16, y: yy + EH / 2 } });
    const pts = [];
    emo.forEach((e, i) => {
      if (i >= n || e === null || e === undefined) return;
      const o = typeof e === 'number' ? { score: e } : e;
      const sc = clamp(o.score || 0, -2, 2);
      pts.push({ x: LW + i * CW + CW / 2 - 2, y: yy + EH / 2 - sc * 20 - (o.label ? 6 : 0), sc, label: o.label });
    });
    for (let i = 1; i < pts.length; i++) d.edge({ id: d.uid('emo_line'), style: { endArrow: 'none', strokeColor: d.ink.text, strokeWidth: 1.2, rounded: '0' }, sourcePoint: { x: pts[i - 1].x, y: pts[i - 1].y }, targetPoint: { x: pts[i].x, y: pts[i].y } });
    const low = pts.length ? pts.reduce((a, b) => (b.sc < a.sc ? b : a)) : null;
    for (const pt of pts) {
      const worst = pt === low && pt.sc < 0;
      const col = worst ? GOLDEN.accent : d.ink.text;
      d.node({ id: d.uid('emo_pt'), x: pt.x - 5, y: pt.y - 5, w: 10, h: 10, value: '', connectable: '0', style: { ellipse: '', fillColor: worst ? col : '#ffffff', strokeColor: col, strokeWidth: 1.2 } });
      if (pt.label) d.text(pt.x - CW / 2 + 8, pt.y + 9, CW - 20, 28, small(h(pt.label), worst ? GOLDEN.accent : d.ink.sub, 9), { align: 'center', verticalAlign: 'top', fontFamily: d.skin.sans, fontSize: 9 });
    }
    return EH;
  };
  let emotionDone = false;
  for (const r of rows) {
    // a blueprint line (of interaction, of visibility) lies on the border between two lanes
    if (r.divider !== undefined) { dividers.push({ r, y }); continue; }
    if (r.emotion && emo) { y += drawEmotion(y); emotionDone = true; continue; }
    const k = d.kind(r.kind || 'neutral', false);
    const strong = r.kind ? (k.strong || k.stroke) : d.ink.border;
    const cells = r.cells || [];
    const chips = r.style === 'chips' || cells.some((c) => Array.isArray(c));
    let rh = 44;
    const prepared = cells.map((c) => {
      if (chips) {
        const list = [].concat(c || []).map(String);
        let cx = 8, cy = 8;
        const out = [];
        for (const t of list) { const w = clamp(up10(textWidth(t, 10, true) + 22), 40, CW - 28); if (cx + w > CW - 20 && cx > 8) { cx = 8; cy += 26; } out.push({ t, x: cx, y: cy, w }); cx += w + 6; }
        rh = Math.max(rh, cy + 36);
        return out;
      }
      const list = [].concat(c || []).map(String);
      const v = list.length > 1 ? list.map((t) => '• ' + h(t)).join('<br>') : h(list[0] || '');
      rh = Math.max(rh, measure(v, { fontFamily: d.skin.sans, fontSize: 12 }, CW - 40).h + 24);
      return v;
    });
    rh = up10(rh);
    lane(y, rh + 16, r.label || '', r.sub, r.kind ? k : null);
    for (let i = 0; i < n; i++) {
      const cell = d.node({ id: d.uid('jc'), x: LW + i * CW + 2, y: y + 8, w: CW - 8, h: rh, value: chips ? '' : (prepared[i] || ''), connectable: '0', style: { rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: strong, strokeWidth: LOOK.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 12, align: 'left', verticalAlign: chips ? 'top' : 'middle', spacingLeft: 10, spacingRight: 8, container: chips ? '1' : undefined, collapsible: chips ? '0' : undefined } });
      if (chips) for (const ch of prepared[i] || []) {
        const ck = d.kind(r.chipKind || r.kind || 'salesforce', false);
        d.node({ id: d.uid('chip'), x: ch.x + 4, y: ch.y + 4, w: ch.w, h: 20, value: `<b>${h(ch.t)}</b>`, parent: cell.id, connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: wash(ck.strong || ck.stroke), sfdTint: '1', strokeColor: ck.strong || ck.stroke, strokeWidth: 1.2, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 10, whiteSpace: undefined, part: '1' } });
      }
    }
    y += rh + 16;
  }
  if (emo && !emotionDone) drawEmotion(y);
  stackLanes(laneRows);
  for (const { r, y } of dividers) {
    d.edge({ id: d.uid('divider'), style: { endArrow: 'none', strokeColor: d.ink.border, dashed: '1', dashPattern: '6 4', strokeWidth: 0.8, rounded: '0' }, sourcePoint: { x: 0, y }, targetPoint: { x: W - 4, y } });
    const t = String(r.divider), tw = up10(textWidth(t, 10, true, d.skin.sans) + 24);
    d.node({ id: d.uid('divider_tag'), x: W - tw - 20, y: y - 8, w: tw, h: 16, value: `<b>${h(t)}</b>`, connectable: '0', style: monoStyle(10, LOOK.sub, { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: LOOK.greyline, strokeWidth: 1.2 }) });
  }
  return [finishPage(d)];
}

// mapping.mjs — field-level mapping between stages (source -> DLO -> DMO, legacy -> Salesforce, API payload -> object).
// House look: stage zones with a bold sentence-case title and grey sub-line, rounded object tables (32px icon tile,
// bold title, grey API line, mono field rows), grey rounded elbow connectors, sentence-case labels.
import { Diagram, finishPage, h, up20, textWidth, resolveIcon, GOLDEN, LOOK, zoneBox, tint, tileValue } from '../dsl.mjs';

const MAP_KINDS = {
  direct: { color: null, label: 'Direct mapping', style: {} },
  transform: { color: 'link', label: 'Transformation / formula', style: {} },
  formula: { color: 'link', label: 'Transformation / formula', style: {} },
  key: { color: 'accent', label: 'Key / identity field', style: {} },
  lookup: { color: null, label: 'Lookup / reference resolution', style: { dashed: '1', dashPattern: '4 3' } },
  default: { color: null, label: 'Default / constant value', style: { dashed: '1', dashPattern: '1 3' } },
};
const ROW = 24, ICON = LOOK.icon, GAPI = 8, TOP = 60, SEP = '#e6e4e1';

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const MONO = d.skin.mono, SANS = d.skin.sans;
  const stages = spec.stages || [];
  if (stages.length < 2) throw new Error('a mapping diagram needs at least two stages');
  const rowCell = new Map(), rowStage = new Map();
  const mapped = new Set();
  for (const m of spec.maps || []) { mapped.add(m.from); mapped.add(m.to); }
  const tableW = (t) => {
    const fw = Math.max(0, ...(t.fields || []).map((f) => { const o = typeof f === 'string' ? { name: f } : f; return textWidth(o.name, 10, !!o.key, MONO) + (o.type ? textWidth(o.type, 10, false, SANS) + 14 : 0); }));
    const head = Math.max(textWidth(t.label || t.id, LOOK.title, true, SANS) * 1.04, t.api && t.api !== t.label ? textWidth(t.api, LOOK.detail, false, SANS) : 0) + (t.icon ? 52 : 14) + 12;
    return Math.min(360, Math.max(200, up20(Math.max(fw + 32, head))));
  };
  const gap = spec.gap || ((spec.maps || []).some((m) => m.label) ? 150 : 96);
  const HEAD = stages.some((st) => (st.tables || []).some((t) => t.api && t.api !== t.label)) ? 56 : 48;
  let x = 0, maxH = 0;
  const frames = [];
  stages.forEach((st, si) => {
    const k = d.kind(st.kind || 'neutral', false);
    const w = Math.max(...(st.tables || []).map(tableW), 180);
    let y = TOP;
    const zoneX = x;
    for (const t of st.tables || []) {
      const fields = (t.fields || []).map((f) => (typeof f === 'string' ? { name: f } : f));
      const hh = HEAD + fields.length * ROW + 12;
      const iconR = t.icon ? resolveIcon(t.icon) : null;
      const strong = k.strong || k.stroke;
      const hasApi = t.api && t.api !== t.label;
      const cell = d.node({ id: d.uid(t.id || t.label), x: zoneX + 20, y, w, h: hh, value: tileValue({ label: t.label || t.id, sub: hasApi ? t.api : '' }), style: { swimlane: '', startSize: HEAD, rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: k.fill, swimlaneFillColor: '#ffffff', strokeColor: strong, strokeWidth: LOOK.stroke, fontFamily: SANS, fontSize: LOOK.title, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: iconR ? 52 : 14, spacingRight: 8, collapsible: '0', container: '1', recursiveResize: '0' } });
      if (iconR) d.icon(iconR.key, 10, Math.round((HEAD - ICON) / 2), ICON, cell.id);
      fields.forEach((f, i) => {
        const ref = `${t.id || t.label}.${f.name}`;
        const on = mapped.has(ref) || !(spec.maps || []).length;
        let v = f.key ? '<b>' + h(f.name) + '</b>' : h(f.name);
        if (f.type) v += `  <font face="${SANS}" style="font-size:10px" color="${d.ink.sub}">${h(f.type)}</font>`;
        const rc = d.node({ id: d.uid(ref), x: 0, y: HEAD + i * ROW, w, h: ROW, value: v, parent: cell.id, style: { text: '', fillColor: '#ffffff', strokeColor: SEP, strokeWidth: 0.8, fontFamily: MONO, align: 'left', verticalAlign: 'middle', spacingLeft: 12, fontSize: 10, fontColor: on ? d.ink.text : '#a0a0a0', whiteSpace: undefined, part: '1', points: '[[0,0.5],[1,0.5]]', portConstraint: 'eastwest' } });
        rowCell.set(ref, rc); rowStage.set(ref, si);
      });
      y += hh + 20;
    }
    frames.push({ st, k, x: zoneX, w: w + 40 });
    maxH = Math.max(maxH, y - 20 + 20);
    x += w + 40 + gap;
  });
  // stage zones go behind the tables: tinted fill, kind border, bold title with a grey sub-line
  const zoneCells = [];
  for (const f of frames) {
    const before = d.cells.length;
    const z = zoneBox(d, 'stage_' + (f.st.label || 's'), f.x, 0, f.w, maxH, f.st.label || '', f.k.fill, f.k.strong || f.k.stroke);
    if (f.st.sub) z.value = z.value + '<br><div style="margin-top:3px"><font style="font-size:' + LOOK.detail + 'px" color="' + LOOK.sub + '">' + h(f.st.sub) + '</font></div>';
    zoneCells.push(...d.cells.splice(before));
  }
  d.cells.unshift(...zoneCells);

  // connectors: straight when the rows face each other, else a rounded elbow with its own vertical lane per gap
  const links = [];
  for (const m of spec.maps || []) {
    const a = rowCell.get(m.from), b = rowCell.get(m.to);
    if (!a || !b) { d.warnings.push(`map skipped — unknown field: ${!a ? m.from : m.to}`); continue; }
    const pa = d.abs(a), pb = d.abs(b);
    links.push({ m, a, b, pa, pb, ltr: pa.x <= pb.x, bend: Math.abs((pa.y + pa.h / 2) - (pb.y + pb.h / 2)) >= 1 });
  }
  const lanes = new Map();
  for (const l of links) if (l.bend) { const key = rowStage.get(l.m.from) * 10 + (l.ltr ? 1 : 0); if (!lanes.has(key)) lanes.set(key, []); lanes.get(key).push(l); }
  for (const list of lanes.values()) {
    const down = list.filter((l) => l.pb.y > l.pa.y).sort((p, q) => q.pa.y - p.pa.y), up = list.filter((l) => l.pb.y <= l.pa.y).sort((p, q) => p.pa.y - q.pa.y);
    const order = [...down, ...up], n = order.length;
    order.forEach((l, i) => {
      const sx = l.ltr ? l.pa.x + l.pa.w : l.pa.x, tx = l.ltr ? l.pb.x : l.pb.x + l.pb.w;
      let lo = Math.min(sx, tx) + 14, hi = Math.max(sx, tx) - 14;
      // lanes run in the gap between the two stage zones, and a label's first run leaves room for it clear of the zone border
      const fs0 = frames[rowStage.get(l.m.from)], ft = frames[rowStage.get(l.m.to)];
      if (fs0 && ft && fs0 !== ft) {
        const off = l.m.label ? Math.ceil(textWidth(String(l.m.label), 9, false, SANS) * 1.04) + 20 : 14;
        const l2 = l.ltr ? fs0.x + fs0.w + off : ft.x + ft.w + 14, h2 = l.ltr ? ft.x - 14 : fs0.x - off;
        if (l2 < h2) { lo = l2; hi = h2; l.edge = l.ltr ? fs0.x + fs0.w : fs0.x; }
      }
      l.mx = lo + ((i + 1) / (n + 1)) * (hi - lo);
    });
  }
  const lineColor = (mk) => (mk.color === 'link' ? GOLDEN.link : mk.color === 'accent' ? GOLDEN.accent : d.ink.line);
  const seen = new Map();
  for (const { m, a, b, pa, pb, ltr, bend, mx, edge } of links) {
    const mk = MAP_KINDS[m.kind] || MAP_KINDS[m.label ? 'transform' : 'direct'];
    seen.set(mk.label, mk);
    const sy = pa.y + pa.h / 2, ty = pb.y + pb.h / 2, sx = ltr ? pa.x + pa.w : pa.x, tx = ltr ? pb.x : pb.x + pb.w;
    let labelT = 0.5; // the label sits on the middle of the first horizontal run
    if (bend) { const s1 = Math.abs(mx - sx), len = s1 + Math.abs(ty - sy) + Math.abs(tx - mx), from0 = edge === undefined ? sx : edge; labelT = (Math.abs((from0 + mx) / 2 - sx)) / len; }
    d.edge({ id: d.uid('map'), source: a.id, target: b.id, value: m.label ? h(m.label) : '', style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', rounded: '1', arcSize: 8, strokeColor: lineColor(mk), strokeWidth: 1.2, endSize: 5, fontSize: 9, labelBackgroundColor: 'none' }, mk.style), exit: { fx: ltr ? 1 : 0, fy: 0.5 }, entry: { fx: ltr ? 0 : 1, fy: 0.5 }, points: bend ? [{ x: mx, y: sy }, { x: mx, y: ty }] : [], labelT: m.label ? labelT : undefined, labelOffset: m.label ? { x: 0, y: -9 } : undefined, tooltip: m.note });
  }
  for (const [label, mk] of seen) d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: lineColor(mk) }, mk.style), label });
  return [finishPage(d)];
}

// mapping.mjs — field-level mapping between stages (source -> DLO -> DMO, legacy -> Salesforce, API payload -> object).
// Golden look: stage zones as soft washes with a mono caps title, hairline object tables (icon beside the title,
// mono field rows), grey rounded elbow connectors, sentence-case labels.
import { Diagram, finishPage, h, up20, textWidth, resolveIcon, GOLDEN } from '../dsl.mjs';

const MAP_KINDS = {
  direct: { color: null, label: 'Direct mapping', style: {} },
  transform: { color: 'link', label: 'Transformation / formula', style: {} },
  formula: { color: 'link', label: 'Transformation / formula', style: {} },
  key: { color: 'accent', label: 'Key / identity field', style: {} },
  lookup: { color: null, label: 'Lookup / reference resolution', style: { dashed: '1', dashPattern: '4 3' } },
  default: { color: null, label: 'Default / constant value', style: { dashed: '1', dashPattern: '1 3' } },
};
const ROW = 24, ICON = 22, GAPI = 8, SEP = '#e6e4e1';

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const MONO = d.skin.mono, SANS = d.skin.sans;
  const stages = spec.stages || [];
  if (stages.length < 2) throw new Error('a mapping diagram needs at least two stages');
  const rowCell = new Map(), rowStage = new Map();
  const mapped = new Set();
  for (const m of spec.maps || []) { mapped.add(m.from); mapped.add(m.to); }
  const tableW = (t) => {
    const fw = Math.max(0, ...(t.fields || []).map((f) => { const o = typeof f === 'string' ? { name: f } : f; return textWidth(o.name, 10, !!o.key, MONO) + (o.type ? textWidth(o.type, 8, false, MONO) + 14 : 0); }));
    const head = Math.max(textWidth(t.label || t.id, 12, true, SANS) * 1.04 + (t.icon ? ICON + GAPI : 0), t.api && t.api !== t.label ? textWidth(t.api, 9, false, MONO) : 0);
    return Math.min(340, Math.max(180, up20(Math.max(fw + 32, head + 32))));
  };
  const gap = spec.gap || ((spec.maps || []).some((m) => m.label) ? 150 : 96);
  const HEAD = stages.some((st) => (st.tables || []).some((t) => t.api && t.api !== t.label)) ? 52 : 40;
  let x = 0, maxH = 0;
  const frames = [];
  stages.forEach((st, si) => {
    const k = d.kind(st.kind || 'neutral', false);
    const w = Math.max(...(st.tables || []).map(tableW), 180);
    let y = 46;
    const zoneX = x;
    for (const t of st.tables || []) {
      const fields = (t.fields || []).map((f) => (typeof f === 'string' ? { name: f } : f));
      const hh = HEAD + fields.length * ROW;
      const iconR = t.icon ? resolveIcon(t.icon) : null;
      const strong = k.strong || k.stroke;
      const cell = d.node({ id: d.uid(t.id || t.label), x: zoneX + 20, y, w, h: hh, value: '', style: { swimlane: '', startSize: HEAD, rounded: '1', arcSize: 6, absoluteArcSize: '1', fillColor: k.fill, swimlaneFillColor: '#ffffff', strokeColor: strong, strokeWidth: 1.2, collapsible: '0', container: '1', recursiveResize: '0' } });
      // header: icon beside the title, centred; the API name in mono below
      const title = String(t.label || t.id), tw = Math.ceil(textWidth(title, 12, true, SANS) * 1.04) + 2;
      const rowW = (iconR ? ICON + GAPI : 0) + tw, hasApi = t.api && t.api !== t.label;
      const bH = (iconR ? ICON : 16) + (hasApi ? 14 : 0), top = Math.round((HEAD - bH) / 2), x0 = Math.round((w - rowW) / 2);
      if (iconR) d.icon(iconR.key, x0, top, ICON, cell.id);
      d.node({ id: d.uid(cell.id + '_title'), x: x0 + (iconR ? ICON + GAPI : 0), y: top, w: tw + 4, h: iconR ? ICON : 16, value: `<b>${h(title)}</b>`, parent: cell.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: SANS, fontSize: 12, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', spacingLeft: 0, spacingRight: 0, part: '1', whiteSpace: undefined } });
      if (hasApi) d.node({ id: d.uid(cell.id + '_api'), x: 6, y: top + (iconR ? ICON : 16), w: w - 12, h: 14, value: h(t.api), parent: cell.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: MONO, fontSize: 9, fontColor: d.ink.sub, align: 'center', verticalAlign: 'middle', part: '1', whiteSpace: undefined } });
      fields.forEach((f, i) => {
        const ref = `${t.id || t.label}.${f.name}`;
        const on = mapped.has(ref) || !(spec.maps || []).length;
        let v = f.key ? '<b>' + h(f.name) + '</b>' : h(f.name);
        if (f.type) v += `  <font style="font-size:8px" color="${d.ink.sub}">${h(f.type)}</font>`;
        const rc = d.node({ id: d.uid(ref), x: 0, y: HEAD + i * ROW, w, h: ROW, value: v, parent: cell.id, style: { text: '', fillColor: '#ffffff', strokeColor: SEP, strokeWidth: 0.8, fontFamily: MONO, align: 'left', verticalAlign: 'middle', spacingLeft: 12, fontSize: 10, fontColor: on ? d.ink.text : '#a0a0a0', whiteSpace: undefined, part: '1', points: '[[0,0.5],[1,0.5]]', portConstraint: 'eastwest' } });
        rowCell.set(ref, rc); rowStage.set(ref, si);
      });
      y += hh + 16;
    }
    frames.push({ st, k, x: zoneX, w: w + 40 });
    maxH = Math.max(maxH, y - 16 + 20);
    x += w + 40 + gap;
  });
  // stage zones go behind the tables: soft wash, light hairline, mono caps title
  const zoneCells = [];
  for (const f of frames) {
    const before = d.cells.length;
    const z = d.node({ id: d.uid('stage_' + (f.st.label || 's')), x: f.x, y: 0, w: f.w, h: maxH, value: '', connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: f.k.fill, strokeColor: f.k.stroke, strokeWidth: 0.8, container: '1', collapsible: '0', recursiveResize: '0' } });
    const lab = String(f.st.label || '').toUpperCase();
    d.node({ id: d.uid('stage_t'), x: 4, y: 3, w: f.w - 12, h: 16, value: h(lab), parent: z.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: MONO, fontSize: 7, fontColor: d.ink.sub, letterSpacing: 1, align: 'left', verticalAlign: 'top', spacingLeft: 6, spacingTop: 4, part: '1' } });
    if (f.st.sub) d.node({ id: d.uid('stage_sub'), x: 4, y: 20, w: f.w - 12, h: 14, value: h(f.st.sub), parent: z.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: SANS, fontSize: 9, fontColor: d.ink.sub, align: 'left', verticalAlign: 'middle', spacingLeft: 6, part: '1', whiteSpace: undefined } });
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
      const lo = Math.min(sx, tx) + 14, hi = Math.max(sx, tx) - 14;
      l.mx = lo + ((i + 1) / (n + 1)) * (hi - lo);
    });
  }
  const lineColor = (mk) => (mk.color === 'link' ? GOLDEN.link : mk.color === 'accent' ? GOLDEN.accent : d.ink.line);
  const seen = new Map();
  for (const { m, a, b, pa, pb, ltr, bend, mx } of links) {
    const mk = MAP_KINDS[m.kind] || MAP_KINDS[m.label ? 'transform' : 'direct'];
    seen.set(mk.label, mk);
    const sy = pa.y + pa.h / 2, ty = pb.y + pb.h / 2, sx = ltr ? pa.x + pa.w : pa.x, tx = ltr ? pb.x : pb.x + pb.w;
    let labelT = 0.5; // the label sits on the middle of the first horizontal run
    if (bend) { const s1 = Math.abs(mx - sx), len = s1 + Math.abs(ty - sy) + Math.abs(tx - mx); labelT = s1 / 2 / len; }
    d.edge({ id: d.uid('map'), source: a.id, target: b.id, value: m.label ? h(m.label) : '', style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', rounded: '1', arcSize: 8, strokeColor: lineColor(mk), strokeWidth: 1.2, endSize: 5, fontSize: 9, labelBackgroundColor: 'none' }, mk.style), exit: { fx: ltr ? 1 : 0, fy: 0.5 }, entry: { fx: ltr ? 0 : 1, fy: 0.5 }, points: bend ? [{ x: mx, y: sy }, { x: mx, y: ty }] : [], labelT: m.label ? labelT : undefined, labelOffset: m.label ? { x: 0, y: -9 } : undefined, tooltip: m.note });
  }
  for (const [label, mk] of seen) d.legendExtra.push({ line: 'x', style: Object.assign({ strokeColor: lineColor(mk) }, mk.style), label });
  return [finishPage(d)];
}

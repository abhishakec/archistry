// branches.mjs — trees that read top-down or left to right: process-hierarchy, discovery-mind-map, role-hierarchy, territory-model.
// This file draws the cards; treeFlip in mx.mjs gives every card and line its place, here and when the editor flips the diagram.
import { Diagram, finishPage, measureCard, drawCard, cardLines, mixHex, wash, solid, nearTile, resolveIcon, groupIconNote, textWidth, h, LOOK } from '../dsl.mjs';
import { treeFlip } from '../mx.mjs';

const UP = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4M5 11l7-7 7 7"/></svg>').toString('base64');
const LOOKS = {
  'process-hierarchy': { boxed: true, low: true, marks: ['Value chain', 'Process', 'Sub-process', 'Activity', 'Task'] },
  'discovery-mind-map': { boxed: true },
  'role-hierarchy': { axis: 'Record access rolls up', bands: true },
  'territory-model': { axis: 'Record access rolls up' },
};
const LEVELS = ['#032d60', '#0b5cab', '#566d93', '#5c5c5c', '#5c5c5c'], LW = 30; // the chip that names the level of a process: L0, L1, L2
const STEM = 28; // a leaf hangs this far in under its parent and ends on the same right edge

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx), look = LOOKS[spec.typeName] || {};
  d.ownLook = true;
  d.tinted = { get: (hex) => (/^#[0-9a-f]{6}$/i.test(String(hex || '')) ? wash(hex) : undefined) };
  const roots = spec.roots || (spec.root ? [spec.root] : null);
  if (!roots || !roots.length) throw new Error('tree spec needs "root" (or "roots")');
  const dir = String(spec.direction || 'TB').toUpperCase() === 'LR' ? 'LR' : 'TB';
  const all = [], kidsOf = (n) => (Array.isArray(n.children) ? n.children : []);
  (function walk(list, up, depth, kind) {
    for (const n of list) {
      const k = n.kind || (depth ? kind : 'salesforce');
      all.push({ n, up, depth, kind: k, leaf: !kidsOf(n).length });
      if (typeof n.sub === 'string' && !n.lines && n.sub.includes(' | ')) n.lines = n.sub.split(' | ');
      walk(kidsOf(n), all[all.length - 1], depth + 1, depth ? k : undefined);
    }
  })(roots, null, 0);
  // the level stands in a chip on every card, so a subtitle does not say it again
  const marks = look.marks && spec.levels !== false ? look.marks : null;
  if (marks) for (const a of all) { a.n = Object.assign({}, a.n); if (typeof a.n.sub === 'string') a.n.sub = a.n.sub.replace(/^L\d\b[\s:|-]*/, '').replace(/^./, (c) => c.toUpperCase()) || undefined; }
  // branches as containers: one card on top, its branches, and nothing deeper than the leaves in them
  const boxed = look.boxed && spec.boxes !== false && roots.length === 1 && Math.max(...all.map((a) => a.depth)) === 2;
  const chipW = (n) => (n.badge ? Math.ceil(textWidth(String(n.badge), 10, true, d.skin.sans)) + 14 : 0);
  const o = { minW: spec.nodeWidth || 168, maxW: Math.max(260, spec.nodeWidth || 0), minH: 56 };
  // one size for the whole tree: the widest card that is needed, and the tallest
  for (const a of all) {
    a.box = boxed && a.depth === 1;
    a.hang = !boxed && a.leaf && a.up && kidsOf(a.up.n).every((k) => !kidsOf(k).length);
    const m = measureCard(d, Object.assign({}, a.n, { badge: undefined }), o), c = chipW(a.n), titleW = textWidth(String(a.n.label || ''), LOOK.title, true, d.skin.sans) + 52, subW = Math.max(0, ...cardLines(a.n).map((l) => textWidth(l, LOOK.detail, false, d.skin.sans))) + 52;
    a.w = Math.max(m.w, c ? Math.min(o.maxW + 40, Math.ceil((look.low ? subW : titleW) + c + 22)) : 0, marks ? Math.min(o.maxW + 40, Math.ceil(titleW + LW + 20)) : 0) + (a.hang ? STEM : 0); a.h = m.h;
    if (c && look.low && !cardLines(a.n).length) a.h = Math.max(a.h, 60);
  }
  const cards = all.filter((a) => !a.box), W = Math.ceil(Math.max(...(boxed ? all : cards).map((a) => a.w)) / 4) * 4, H = Math.max(...cards.map((a) => a.h));
  // level bands: role-hierarchy has them on its own, "levels" gives them their names (false: none)
  const names = marks || boxed || spec.levels === false ? [] : Array.isArray(spec.levels) ? spec.levels : look.bands ? Array.from({ length: Math.max(...all.map((a) => a.depth)) + 1 }, (_, i) => `Level ${i + 1}`) : [];
  if (boxed && !marks && Array.isArray(spec.levels)) d.warnings.push('"levels" is not drawn here: the branches are containers (set "boxes": false for a tree with level bands)');
  names.forEach((t, i) => d.node({ id: d.uid('level_' + i), w: 100, h: 60, value: `<b>${h(String(t))}</b>`, connectable: '0', style: { rounded: '1', arcSize: 18, absoluteArcSize: '1', fillColor: i % 2 ? '#fafbfd' : '#f1f5fa', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 12, fontColor: '#36425c', sfdBand: String(i) } }));
  const axis = boxed || spec.axis === false ? null : spec.axis || look.axis;
  if (axis) {
    const bar = d.node({ id: d.uid('axis'), w: 32, h: 100, value: `<b>${h(String(axis))}</b>`, connectable: '0', style: { rounded: '1', arcSize: 16, absoluteArcSize: '1', fillColor: '#032d60', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 12, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, sfdAxis: '1' } });
    d.node({ id: d.uid('axis_tip'), x: 7, y: 7, w: 18, h: 18, value: '', parent: bar.id, connectable: '0', style: { shape: 'image', image: UP.replace(';base64', ''), imageAspect: '1', part: '1', whiteSpace: undefined } });
  }
  for (const a of all) {
    const kind = a.kind || 'neutral', k = d.kind(kind), hue = a.kind ? k.strong || k.stroke : LOOK.greyline, top = !a.depth;
    const inside = a.up && a.up.box, n = Object.assign({}, a.n, { kind, badge: undefined, icon: tiled(a.n.icon, hue) });
    if (n.id && d.ids.has(n.id)) d.warnings.push(`two cards have the id "${n.id}"`);
    const style = { fillColor: a.box ? mixHex(hue, 0.075) : top || !a.leaf ? wash(hue) : '#ffffff', strokeColor: a.box ? mixHex(hue, 0.45) : inside ? mixHex(hue, 0.7) : hue, strokeWidth: top ? 2 : a.box ? 1 : 1.4, spacingRight: marks ? LW + 12 : 8 };
    if (a.box) groupIconNote(d, a.n.label, a.n.icon);
    if (a.box) Object.assign(style, { arcSize: LOOK.zoneArc, verticalAlign: 'top', spacingLeft: n.icon ? 12 + LOOK.icon + 10 : 14, sfdBox: '1' });
    if (!inside) Object.assign(style, { sfdTree: dir, sfdUp: a.up ? a.up.cell.id : '0' });
    a.cell = drawCard(d, n, { x: 0, y: 0, w: a.hang ? W - STEM : W, h: H }, inside ? a.up.cell.id : '1', { style });
    if (marks) d.node({ id: d.uid(a.cell.id + '_level'), x: a.cell.geo.w - LW - 8, y: 8, w: LW, h: 18, value: `<b>L${a.depth}</b>`, parent: a.cell.id, connectable: '0', style: lvl(a.depth) });
    if (a.n.badge) {
      const w = chipW(a.n), c = a.cell.geo, tone = solid(d.kind(a.n.badgeKind || kind, false).strong || hue), grey = /^#(..)\1\1$/.test(tone), fill = look.low ? mixHex(tone, grey ? 0.16 : 0.1) : tone; // under a level chip the badge stays quiet, the words of the card come first (user, 2026-12-28)
      d.node({ id: d.uid(a.cell.id + '_badge'), x: c.w - w - 8, y: look.low ? c.h - 24 : 8, w, h: 16, value: `<b>${h(String(a.n.badge))}</b>`, parent: a.cell.id, connectable: '0', style: Object.assign({ rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: fill, strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 10, fontColor: look.low ? '#5c5c5c' : '#ffffff', whiteSpace: undefined, part: '1' }, look.low ? { sfdBadgePos: 'br', sfdTint: '1' } : {}) });
    }
  }
  for (const a of all) if (a.up && !a.up.box) d.edge({ id: d.uid('t'), source: a.up.cell.id, target: a.cell.id, value: a.n.edgeLabel ? h(a.n.edgeLabel) : '', style: Object.assign({ edgeStyle: 'orthogonalEdgeStyle', endArrow: spec.arrows ? 'block' : 'none', strokeColor: d.ink.line, strokeWidth: 1.2, rounded: '0', labelBackgroundColor: 'none', sfdTl: '1' }, a.n.dotted ? { dashed: '1', dashPattern: '4 3' } : {}) });
  for (const l of spec.links || []) {
    const a = d.cells.find((c) => c.id === l.from), b = d.cells.find((c) => c.id === l.to);
    if (!a || !b) { d.warnings.push(`link skipped — unknown id: ${l.from} -> ${l.to}`); continue; }
    d.edge({ id: d.uid('dl'), source: a.id, target: b.id, value: l.label ? h(l.label) : '', meaning: l.meaning, style: { edgeStyle: 'orthogonalEdgeStyle', dashed: '1', dashPattern: '4 3', endArrow: l.arrow === false ? 'none' : 'open', strokeColor: l.color ? d.kind(l.color, false).strong || d.kind(l.color, false).stroke : d.ink.line, strokeWidth: 1.2, arcSize: 8, labelBackgroundColor: 'none' } });
  }
  if (marks) Array.from({ length: Math.max(...all.map((a) => a.depth)) + 1 }, (_, i) => d.legendExtra.push({ swatch: { text: `<b>L${i}</b>`, w: 22, h: 13, style: Object.assign(lvl(i), { arcSize: 6, fontSize: 9, fontStyle: undefined, part: undefined, sfdLevel: undefined, strokeColor: lvl(i).fillColor }) }, label: (Array.isArray(spec.levels) ? spec.levels : marks)[i] || `Level ${i}` }));
  const box = treeFlip(d.cells, dir);
  if (dir === 'TB' && box.w > 2200) d.warnings.push(`the tree is ${box.w}px wide: set "direction": "LR", or give a branch a page of its own`);
  return [finishPage(d, { minWidth: 480 })];
}
const lvl = (i) => ({ rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: LEVELS[Math.min(i, 4)], strokeColor: 'none', fontFamily: 'Inter', fontSize: 11, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1', sfdLevel: '1' });
// a plain line icon becomes a coloured tile in the colour of its branch; product and object icons stay as they are
function tiled(icon, hue) {
  const m = /^generic\/([a-z0-9_]+)$/.exec(String(icon || ''));
  const key = m && `tile/${m[1]}:${nearTile(hue)}`;
  return key && resolveIcon(key) ? key : icon;
}

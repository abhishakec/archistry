// tree.mjs — tidy hierarchies: org-chart, role-hierarchy, governance model, work/process breakdown.
import { Diagram, finishPage, measureCard, drawCard, cardLines, zoneBox, mixHex, h, snap10, textWidth, LOOK } from '../dsl.mjs';

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const TB = (spec.direction || 'TB').toUpperCase() !== 'LR';
  const roots = spec.roots || (spec.root ? [spec.root] : null);
  if (!roots || !roots.length) throw new Error('tree spec needs "root" (or "roots")');
  // LR trees run wide: tighter gaps between siblings and levels; leaves stack from two up, and a branch with more
  // than four leaves lays them out in two columns (a grid), so the tree grows sideways rather than down
  const gapSib = spec.gapX || (TB ? 24 : 20), gapLevel = spec.gapY || (TB ? 56 : 40);
  const stackAt = spec.compactLeaves === false ? Infinity : (spec.stackAt || (TB ? 4 : 2));
  const gridOK = !TB && spec.compactLeaves !== false, GRID_MIN = 4, ROW = 12, COLGAP = 16, stepOf = (hh) => Math.ceil((hh + ROW) / 10) * 10; // rows sit on the 10px grid with an even gap of at least ROW
  // nodeWidth is the minimum card width; cards grow to fit one-line titles (up to 260) so the icon always sits beside the title
  const o = { minW: spec.nodeWidth || 160, maxW: Math.max(260, spec.nodeWidth || 0), minH: 48 };
  const all = [];
  (function prep(n, depth, parent) {
    n._depth = depth; n._parent = parent; n._kids = n.children || [];
    n._team = n.group ? n : parent && parent._team; // a "group" node and everything under it share one container
    if (!n.lines && typeof n.sub === 'string' && n.sub.includes(' | ')) n.lines = n.sub.split(' | '); // a detail line with | separators becomes one line per part
    if (n.badge) { n.lines = [...cardLines(n), String(n.badge).toUpperCase()]; n.badge = undefined; } // a badge becomes the last detail line, so it never sits on a border
    const m = measureCard(d, n, o);
    n._w = m.w; n._h = m.h;
    all.push(n);
    for (const c of n._kids) prep(c, depth + 1, n);
  })({ _virtual: true, children: roots, label: '' }, -1, null);
  const vroot = all[0];
  // uniform size keeps levels tidy
  const byDepth = new Map();
  for (const n of all) { if (n._virtual) continue; if (!byDepth.has(n._depth)) byDepth.set(n._depth, []); byDepth.get(n._depth).push(n); }
  const allW = Math.max(...all.filter((n) => !n._virtual).map((n) => n._w)), allH = Math.max(...all.filter((n) => !n._virtual).map((n) => n._h)); // one width for the whole tree, and one height unless a level holds much more text
  for (const list of byDepth.values()) { const mw = allW, own = Math.max(...list.map((n) => n._h)), mh = allH - own <= 16 ? allH : own; for (const n of list) { n._w = mw; n._h = mh; } }
  const main = (n) => (TB ? n._h : n._w), cross = (n) => (TB ? n._w : n._h);
  // grouped branches stand further apart, so their containers do not touch and a link between them has room for its label
  const gapOf = (n) => (n._virtual && n._kids.some((k) => k.group) ? 168 : gapSib);

  // subtree extents on the cross axis; stacked leaf groups hang under their parent
  const INDENT = 28, STEP = 16;
  function measureTree(n) {
    const kids = n._kids;
    const allLeaves = kids.every((k) => !(k.children && k.children.length));
    n._grid = !n._virtual && gridOK && kids.length > GRID_MIN && allLeaves;
    n._stack = !n._grid && !n._virtual && kids.length >= stackAt && allLeaves;
    if (!kids.length) { n._span = n._virtual ? 0 : cross(n); n._deep = n._virtual ? 0 : main(n); return; }
    for (const k of kids) measureTree(k);
    if (n._grid) { // leaves in two columns, row by row; the grid is as tall as half the leaves
      const rows = Math.ceil(kids.length / 2), kh = Math.max(...kids.map((k) => k._h)), kw = Math.max(...kids.map((k) => k._w));
      n._gridH = rows * stepOf(kh) - (stepOf(kh) - kh);
      n._span = Math.max(cross(n), n._gridH);
      n._deep = main(n) + gapLevel + 2 * kw + COLGAP;
      return;
    }
    if (n._stack) {
      if (TB) { n._span = Math.max(cross(n), INDENT + Math.max(...kids.map((k) => k._w))); n._deep = main(n) + kids.reduce((s, k) => s + k._h + STEP, 0) + STEP; }
      else { n._span = Math.max(cross(n), kids.reduce((s, k) => s + stepOf(k._h), 0) - (stepOf(kids[0]._h) - kids[0]._h)); n._deep = main(n) + gapLevel + Math.max(...kids.map((k) => k._w)); }
      return;
    }
    const sum = kids.reduce((s, k) => s + k._span, 0) + gapOf(n) * (kids.length - 1);
    n._span = Math.max(n._virtual ? 0 : cross(n), sum);
    n._deep = (n._virtual ? 0 : main(n) + gapLevel) + Math.max(...kids.map((k) => k._deep));
  }
  measureTree(vroot);
  const levelMain = [];
  for (const [dep, list] of byDepth) levelMain[dep] = Math.max(...list.map(main));
  const levelPos = [];
  let acc = 0;
  for (let i = 0; i < levelMain.length; i++) { levelPos[i] = acc; acc += (levelMain[i] || 0) + gapLevel; }

  const pos = new Map();
  function placeTree(n, c0) {
    const kids = n._kids;
    if (!n._virtual) {
      let c;
      if (n._stack && TB) c = c0;
      else c = c0 + (n._span - cross(n)) / 2;
      pos.set(n, { m: levelPos[n._depth], c: snap10(c) });
    }
    if (!kids.length) return;
    if (n._grid) {
      const kh = Math.max(...kids.map((k) => k._h)), kw = Math.max(...kids.map((k) => k._w));
      const top = c0 + (n._span - n._gridH) / 2;
      kids.forEach((k, i) => pos.set(k, { m: levelPos[n._depth + 1] + (i % 2) * (kw + COLGAP), c: snap10(top) + Math.floor(i / 2) * stepOf(kh) }));
      return;
    }
    if (n._stack) {
      const p = pos.get(n);
      if (TB) { let y = p.m + main(n) + STEP; for (const k of kids) { pos.set(k, { m: y, c: p.c + INDENT }); y += k._h + STEP; } }
      else { const total = kids.reduce((s, k) => s + stepOf(k._h), 0) - (stepOf(kids[0]._h) - kids[0]._h); let y = snap10(p.c + cross(n) / 2 - total / 2); for (const k of kids) { pos.set(k, { m: levelPos[n._depth + 1], c: y }); y += stepOf(k._h); } }
      return;
    }
    const sum = kids.reduce((s, k) => s + k._span, 0) + gapOf(n) * (kids.length - 1);
    let c = c0 + (n._span - sum) / 2;
    for (const k of kids) { placeTree(k, c); c += k._span + gapOf(n); }
  }
  placeTree(vroot, 0);

  const cells = new Map(), lastLevel = Math.max(...all.map((n) => n._depth));
  for (const n of all) {
    if (n._virtual) continue;
    const p = pos.get(n);
    const box = TB ? { x: p.c, y: p.m, w: n._w, h: n._h } : { x: p.m, y: p.c, w: n._w, h: n._h };
    const cell = drawCard(d, Object.assign({}, n, { kind: n.kind || (n._team && n._team.kind) || (n._depth === 0 ? 'salesforce' : 'neutral'), role: n.role || (n._depth === 0 && roots.length === 1 ? 'focal' : undefined) }), box, '1', o);
    if (n._team) cell.style.fillColor = '#ffffff'; // white on the container's tint
    else if (n._depth > 0 && n._depth === lastLevel) { cell.style.fillColor = '#ffffff'; cell.leaf = true; } // the last level stays white, so the levels above it lead
    cells.set(n, cell);
    if (n.id) cells.set(n.id, cell);
  }
  const line = { edgeStyle: 'orthogonalEdgeStyle', endArrow: spec.arrows ? 'block' : 'none', strokeColor: d.ink.line, strokeWidth: 1.2, rounded: '0', labelBackgroundColor: 'none' }; // square corners: branches that share a trunk meet in a clean T, with no notch
  for (const n of all) {
    if (n._virtual) continue;
    const a = cells.get(n).geo;
    for (const k of n._kids) {
      const b = cells.get(k).geo;
      let exit, entry, points;
      if (n._grid && n._kids.indexOf(k) % 2 === 1) { // right-hand column: the bus runs over the gap above the leaf and drops onto its top edge
        const mx = Math.round((a.x + a.w + Math.min(...n._kids.map((c) => cells.get(c).geo.x))) / 2), gy = b.y - (stepOf(b._h) - b._h) / 2;
        exit = { fx: 1, fy: 0.5 }; entry = { fx: 0.5, fy: 0 }; points = [{ x: mx, y: a.y + a.h / 2 }, { x: mx, y: gy }, { x: b.x + b.w / 2, y: gy }];
      } else if (n._stack && TB) { const x = a.x + 15; exit = { fx: 15 / a.w, fy: 1 }; entry = { fx: 0, fy: 0.5 }; points = [{ x, y: b.y + b.h / 2 }]; }
      // a tiny offset between parent and child centres would show as a step: the child's port slides onto the parent's line instead
      else if (TB && Math.abs((a.x + a.w / 2) - (b.x + b.w / 2)) >= 1 && Math.abs((a.x + a.w / 2) - (b.x + b.w / 2)) < 14 && Math.abs((a.x + a.w / 2) - b.x - b.w / 2) < b.w / 2 - 12) { exit = { fx: 0.5, fy: 1 }; entry = { fx: (a.x + a.w / 2 - b.x) / b.w, fy: 0 }; points = []; }
      else if (!TB && Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) >= 1 && Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) < 14 && Math.abs((a.y + a.h / 2) - b.y - b.h / 2) < b.h / 2 - 12) { exit = { fx: 1, fy: 0.5 }; entry = { fx: 0, fy: (a.y + a.h / 2 - b.y) / b.h }; points = []; }
      else if (TB) { const my = Math.round((a.y + a.h + Math.min(...n._kids.map((c) => cells.get(c).geo.y))) / 2); exit = { fx: 0.5, fy: 1 }; entry = { fx: 0.5, fy: 0 }; points = Math.abs((a.x + a.w / 2) - (b.x + b.w / 2)) < 1 ? [] : [{ x: a.x + a.w / 2, y: my }, { x: b.x + b.w / 2, y: my }]; }
      else { const mx = Math.round((a.x + a.w + Math.min(...n._kids.map((c) => cells.get(c).geo.x))) / 2); exit = { fx: 1, fy: 0.5 }; entry = { fx: 0, fy: 0.5 }; points = Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) < 1 ? [] : [{ x: mx, y: a.y + a.h / 2 }, { x: mx, y: b.y + b.h / 2 }]; }
      d.edge({ id: d.uid('t'), source: cells.get(n).id, target: cells.get(k).id, style: Object.assign({}, line, k.dotted ? { dashed: '1', dashPattern: '4 3' } : {}), exit, entry, points, value: k.edgeLabel ? h(k.edgeLabel) : '' });
    }
  }
  for (const l of spec.links || []) {
    const a = cells.get(l.from), b = cells.get(l.to);
    if (!a || !b) { d.warnings.push(`link skipped — unknown id: ${l.from} -> ${l.to}`); continue; }
    // "arrow": false is a two-way relationship: no head, and straight across when the two cards are level
    const level = l.arrow === false && Math.abs(a.geo.y + a.geo.h / 2 - b.geo.y - b.geo.h / 2) < 2 && a.geo.x < b.geo.x;
    d.edge({ id: d.uid('dl'), source: a.id, target: b.id, value: l.label ? h(l.label) : '', meaning: l.meaning, ...(level ? { exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, labelOffset: { x: 0, y: -10 } } : {}), style: { edgeStyle: 'orthogonalEdgeStyle', dashed: '1', dashPattern: '4 3', endArrow: l.arrow === false ? 'none' : 'open', strokeColor: l.color ? (d.kind(l.color, false).strong || d.kind(l.color, false).stroke) : d.ink.line, strokeWidth: 1.2, arcSize: 8, labelBackgroundColor: 'none' } });
  }
  // optional level bands: spec.levels = ["L0 value chain", "L1 process", ...], drawn behind the cards when no leaf group is stacked
  if ((spec.levels || []).length) {
    if (all.some((n) => n._stack || n._grid)) d.warnings.push('levels bands skipped: stacked leaf groups do not sit on one line per level (set compactLeaves: false)');
    else {
      const lo = new Map();
      for (const n of all) { if (n._virtual) continue; const g = cells.get(n).geo; const r = lo.get(n._depth) || { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; r.x0 = Math.min(r.x0, g.x); r.y0 = Math.min(r.y0, g.y); r.x1 = Math.max(r.x1, g.x + g.w); r.y1 = Math.max(r.y1, g.y + g.h); lo.set(n._depth, r); }
      let X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
      for (const r of lo.values()) { X0 = Math.min(X0, r.x0); X1 = Math.max(X1, r.x1); Y0 = Math.min(Y0, r.y0); Y1 = Math.max(Y1, r.y1); }
      const bands = [];
      spec.levels.forEach((lab, i) => {
        const r = lo.get(i); if (!r || !lab) return;
        const k = d.kind(spec.levelKind || 'neutral', false);
        const b = TB ? { x: X0 - 16, y: r.y0 - 22, w: X1 - X0 + 32, h: r.y1 - r.y0 + 32 } : { x: r.x0 - 16, y: Y0 - 22, w: r.x1 - r.x0 + 32, h: Y1 - Y0 + 32 };
        const z = d.node({ id: d.uid('level_' + i), x: b.x, y: b.y, w: b.w, h: b.h, value: '', connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: spec.levelKind ? k.fill : '#fafaf9', strokeColor: spec.levelKind ? k.stroke : '#e6e4e1', strokeWidth: 0.8, container: '1', collapsible: '0', recursiveResize: '0' } });
        d.node({ id: d.uid('level_t'), x: 4, y: 3, w: Math.ceil(textWidth(String(lab).toUpperCase(), 10, true, d.skin.sans)) + 20, h: 16, value: '<b>' + h(String(lab).toUpperCase()) + '</b>', parent: z.id, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: d.skin.sans, fontSize: 10, fontColor: LOOK.sub, align: 'left', verticalAlign: 'middle', spacingLeft: 6, part: '1', whiteSpace: undefined } });
        bands.push(z, d.cells[d.cells.length - 1]);
      });
      for (const c of bands) d.cells.splice(d.cells.indexOf(c), 1);
      d.cells.unshift(...bands);
    }
  }
  // team containers: one behind each "group" branch, all the same depth; its cards become its children
  const teams = all.filter((n) => !n._virtual && n.group);
  if (teams.length) {
    const mine = teams.map((t) => all.filter((n) => n._team === t).map((n) => cells.get(n)));
    const low = Math.max(...mine.flat().map((c) => c.geo.y + c.geo.h)) + 24;
    const zones = teams.map((t, i) => {
      const kids = mine[i], x0 = Math.min(...kids.map((c) => c.geo.x)) - 24, x1 = Math.max(...kids.map((c) => c.geo.x + c.geo.w)) + 24, y0 = Math.min(...kids.map((c) => c.geo.y)) - 44;
      const k = d.kind(t.kind || 'neutral', false), hue = k.strong || k.stroke;
      const z = zoneBox(d, 'team_' + i, x0, y0, x1 - x0, low - y0, String(t.group), mixHex(hue, 0.025), mixHex(hue, 0.3));
      z.style.strokeWidth = 1;
      for (const c of kids) { c.parent = z.id; c.geo.x -= x0; c.geo.y -= y0; }
      return z;
    });
    // a label on a straight link between two teams sits in the middle of the space between their containers
    for (const e of d.cells.filter((c) => c.edge && c.value && c.geo.offset)) {
      const end = (id) => { const c = d.cells.find((x) => x.id === id), i = zones.findIndex((z) => z.id === c.parent); return i < 0 ? null : { z: zones[i], r: d.abs(c) }; };
      const a = end(e.source), b = end(e.target);
      if (a && b && a.z !== b.z) e.geo.offset.x = Math.round((a.z.geo.x + a.z.geo.w + b.z.geo.x) / 2 - (a.r.x + a.r.w + b.r.x) / 2);
    }
    for (const z of zones) d.cells.splice(d.cells.indexOf(z), 1);
    d.cells.unshift(...zones);
  }
  return [finishPage(d)];
}

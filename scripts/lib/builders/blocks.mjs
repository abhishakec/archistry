// blocks.mjs — zones of golden cards on a grid, with optional routed connectors.
// Powers: capability-map, sharing-model.
// Spec: top-level `children` are zones ({ zone, sub, kind, icon, layout, columns, children: cards });
// the top level is laid out as a row, a column or a grid (`layout`, `columns`).
import { Diagram, finishPage, measureCard, drawCard, lineStyle, h, up10, resolveIcon, productIcon, groupIconNote, textWidth, wrapPlain, LOOK, tint, systemList, drawSystems, SYS, measureCap, capBody, drawCap } from '../dsl.mjs';

const STATUS_KIND = {
  live: 'success', existing: 'success', done: 'success', 'in scope': 'salesforce', 'in-scope': 'salesforce', mvp: 'salesforce', 'phase 1': 'salesforce', new: 'salesforce',
  planned: 'warning', 'phase 2': 'warning', enhance: 'warning', 'in progress': 'warning', future: 'muted', 'out of scope': 'muted', 'phase 3': 'purple', gap: 'danger', retire: 'danger', replace: 'danger',
};
const PAD = 16, GAP = 16, TITLE_H = 46, SUB_LINE = 15;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// a hex colour, halfway to white
const soften = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? '#' + [1, 3, 5].map((i) => Math.round((parseInt(c.slice(i, i + 2), 16) + 255) / 2).toString(16).padStart(2, '0')).join('') : c);

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const T = d.skin;
  const zones = spec.children || [];
  if (!zones.length) throw new Error('spec.children is empty — add at least one zone of cards');
  if (zones.some((z) => !Array.isArray(z.children))) throw new Error('every top-level child must be a zone with children (cards)');
  const links = spec.links || [];
  const cardOpts = Object.assign({ minW: 160, maxW: 240, minH: 48 }, spec.card || {});

  // ---- cards: status sets the kind; one width for every card unless it asks for its own
  const statusKinds = {};
  const cards = zones.flatMap((z) => z.children);
  for (const c of cards) {
    if (c.status && !c.kind) { c.kind = STATUS_KIND[String(c.status).toLowerCase()] || 'neutral'; statusKinds[c.kind] = statusKinds[c.kind] || cap(String(c.status)); }
  }
  const systems = systemList(d, spec, cards);
  const quiet = spec.type === 'capability-map'; // thin, light zone borders, so the capability cards stand out
  let sizes;
  if (quiet) { // capability cards: a head and a list; one width, then the height that the longest list needs at that width
    const wide = Math.max(...cards.map((c) => measureCap(d, c, Object.assign({}, cardOpts, { maxW: (spec.card || {}).maxW }))));
    sizes = cards.map((c) => ({ w: wide, h: Math.max(cardOpts.minH, capBody(d, c, c.width ? up10(c.width) : wide).h) }));
    if (!systems.all.length && !cards.some((c) => capBody(d, c, wide).rows.length)) for (const m of sizes) m.h += 16; // nothing under the head: room for the round corners
  } else sizes = cards.map((c) => measureCard(d, c, cardOpts));
  const cardW = Math.max(...sizes.map((m) => m.w)), cardH = Math.max(...sizes.map((m) => m.h));
  // a conflict card keeps room for its marker chip inside the card (24px band at the bottom)
  const band = systems.all.length ? SYS.band : 0; // the same room on every card, so rows stay even and a system can be added to any of them
  cards.forEach((c, i) => { c._w = c.width ? up10(c.width) : cardW; c._h = (c.height ? (quiet ? Math.max(up10(c.height), sizes[i].h) : up10(c.height)) : cardH) + band + (!quiet && c.kind === 'warning' && c.badge ? 24 : 0); });

  // ---- measure zones
  for (const z of zones) {
    const n = z.children.length;
    const layout = z.layout || (n <= 4 ? 'row' : 'grid');
    z._cols = Math.max(1, layout === 'row' ? n : layout === 'column' ? 1 : z.columns || Math.ceil(n / 2));
    z._rows = Math.ceil(n / z._cols);
    z._label = String(z.zone !== undefined ? z.zone : z.label || '');
    z._colW = Array.from({ length: z._cols }, (_, c) => Math.max(...z.children.filter((_k, i) => i % z._cols === c).map((k) => k._w)));
    z._rowH = Array.from({ length: z._rows }, (_, r) => Math.max(...z.children.slice(r * z._cols, (r + 1) * z._cols).map((k) => k._h)));
    z._cw = z._colW.reduce((s, v) => s + v, 0) + GAP * (z._cols - 1);
    if (z.icon === undefined) z.icon = productIcon(z._label); // a zone that is a product shows which one
    groupIconNote(d, z._label, z.icon);
    z._titleW = textWidth(z._label, LOOK.title, true, T.sans) * 1.04 + 14 - PAD + (z.icon ? 24 : 0);
    z._w = Math.max(z._cw, z._titleW) + 2 * PAD;
  }
  const rootCols = Math.max(1, spec.layout === 'row' ? zones.length : spec.layout === 'column' ? 1 : spec.columns || Math.ceil(Math.sqrt(zones.length)));
  const rootRows = Math.ceil(zones.length / rootCols);
  const gapX = spec.gap !== undefined ? spec.gap : links.length ? 96 : 24;
  const gapY = spec.gap !== undefined ? spec.gap : links.length ? 56 : 24;
  const colW = Array.from({ length: rootCols }, (_, c) => Math.max(...zones.filter((_z, i) => i % rootCols === c).map((z) => z._w)));
  for (const z of zones) {
    z._sub = z.sub ? wrapPlain(z.sub, colW[zones.indexOf(z) % rootCols] - 2 * PAD, 11) : [];
    z._head = (z._sub.length ? TITLE_H - 14 + SUB_LINE * z._sub.length + 8 : TITLE_H) + (!quiet && z.children.some((c) => c.badge) ? 8 : 0);
    z._h = z._head + z._rowH.reduce((s, v) => s + v, 0) + GAP * (z._rows - 1) + PAD;
  }
  const rowH = Array.from({ length: rootRows }, (_, r) => Math.max(...zones.slice(r * rootCols, (r + 1) * rootCols).map((z) => z._h)));

  // ---- place
  const cellOf = new Map(), obstacles = [], conflicts = [];
  const colX = colW.reduce((a, w, i) => (a.push(i ? a[i - 1] + colW[i - 1] + gapX : 0), a), []);
  const rowY = rowH.reduce((a, v, i) => (a.push(i ? a[i - 1] + rowH[i - 1] + gapY : 0), a), []);
  zones.forEach((z, zi) => {
    const x = colX[zi % rootCols], y = rowY[Math.floor(zi / rootCols)], w = colW[zi % rootCols], hh = rowH[Math.floor(zi / rootCols)];
    const k = d.kind(z.kind || 'neutral');
    const iconR = z.icon ? resolveIcon(z.icon) : null;
    const zc = d.node({ id: z.id ? d.uid(z.id) : d.uid('zone_' + z._label), x, y, w, h: hh, value: z._label ? '<b>' + h(z._label) + '</b>' : '', link: z.link, tooltip: z.tooltip,
      style: Object.assign({ rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: k.fill, strokeColor: quiet ? soften(k.strong || k.stroke) : k.strong || k.stroke, strokeWidth: quiet ? 1 : LOOK.stroke, fontFamily: T.sans, fontColor: d.ink.text, fontSize: LOOK.title, align: 'left', verticalAlign: 'top', spacingLeft: 14 + (iconR ? 24 : 0), spacingTop: 9, container: '1', collapsible: '0', recursiveResize: '0' }, z.dashed ? { dashed: '1', dashPattern: '6 4' } : {}, z.style || {}) });
    if (z.id) cellOf.set(z.id, zc);
    if (iconR) d.icon(iconR.key, 14, 8, 18, zc.id);
    if (z._sub.length) d.text(14, 30, w - 28, SUB_LINE * z._sub.length, h(z._sub.join(' ')), { fontFamily: T.sans, fontSize: LOOK.detail, fontColor: LOOK.sub, align: 'left' }, zc.id);
    const a = d.abs(zc);
    d.soft.push({ x: a.x, y: a.y, w: a.w, h: z._head, cost: 14 });
    const gx = PAD + Math.round((w - 2 * PAD - z._cw) / 2);
    const yy = z._rowH.reduce((a2, v, i) => (a2.push(i ? a2[i - 1] + z._rowH[i - 1] + GAP : z._head), a2), []);
    z.children.forEach((c, i) => {
      const cc = i % z._cols, rr = Math.floor(i / z._cols);
      const cx = gx + z._colW.slice(0, cc).reduce((s, v) => s + v + GAP, 0) + Math.round((z._colW[cc] - c._w) / 2);
      const conflict = !quiet && c.kind === 'warning' && c.badge;
      // the conflict card gets a terracotta hairline and a small white chip inside it (not a pill on the border)
      const cell = (quiet ? drawCap : drawCard)(d, conflict ? Object.assign({}, c, { badge: undefined }) : c, { x: cx, y: yy[rr] + Math.round((z._rowH[rr] - c._h) / 2), w: c._w, h: c._h }, zc.id, Object.assign({}, cardOpts, z.kind && !c.kind ? { kind: z.kind } : {}, conflict ? { style: { strokeColor: T.accent } } : {}));
      if (band) {
        cell.style.sfdBand = band;
        if (!quiet) cell.style.spacingBottom = band; // icon and text keep their place in the part above the divider
        if (!quiet) for (const k of d.cells) if (k.parent === cell.id && k.style.shape === 'image') k.geo.y -= band / 2;
        drawSystems(d, cell, { w: c._w, h: c._h }, systems.of(c), systems.all);
      }
      if (conflict) {
        conflicts.push(cell);
        const bw = up10(textWidth(String(c.badge), 9, true) + 16);
        d.node({ id: d.uid(cell.id + '_flag'), x: Math.round((c._w - bw) / 2), y: c._h - 22, w: bw, h: 16, value: `<b>${h(c.badge)}</b>`, parent: cell.id, connectable: '0',
          style: { rounded: '1', arcSize: 50, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: T.accent, strokeWidth: 1.2, fontColor: T.accent, fontSize: 9, align: 'center', verticalAlign: 'middle', whiteSpace: undefined, part: '1' } });
      }
      if (c.id) cellOf.set(c.id, cell);
      obstacles.push(cell);
    });
  });
  if (conflicts.length) { d.usedKinds.delete('warning'); d.legendExtra.push({ swatch: { style: { fillColor: '#ffffff', strokeColor: T.accent, strokeWidth: 1.2 } }, label: 'Conflict' }); }

  for (const s of systems.all) d.legendExtra.push({ dot: s, label: s.label });

  // ---- links
  const routed = [];
  let mainJourney = false;
  for (const l of links) {
    const a = cellOf.get(l.from), b = cellOf.get(l.to);
    if (!a || !b) { d.warnings.push(`link skipped — unknown id: ${!a ? l.from : l.to}`); continue; }
    const st = lineStyle(d, l.style || l.kind || 'sync');
    if (l.color) st.strokeColor = d.kind(l.color, false).stroke;
    if (l.step && !l.color && !l.style && !l.kind) { st.strokeColor = T.accent; mainJourney = true; }
    let label = l.label ? h(l.label) : '';
    if (l.note) label += `<br><font style="font-size:9px" color="${d.ink.sub}">${h(l.note)}</font>`;
    routed.push({ from: a.id, to: b.id, label, style: st, tooltip: l.tooltip, fromSides: l.fromSide, toSides: l.toSide });
  }
  if (mainJourney) d.legendExtra.push({ line: 'x', style: { strokeColor: T.accent, endArrow: 'block', endFill: '1' }, label: 'Main journey' });
  if (routed.length) {
    const ends = new Set(routed.flatMap((l) => [l.from, l.to]));
    d.routeEdges(routed, obstacles.concat([...cellOf.values()].filter((c) => ends.has(c.id) && !obstacles.includes(c))), { exact: true });
  }

  // the legend names statuses as the spec wrote them, unless legendLabels says otherwise
  d.spec = Object.assign({}, d.spec, { legendLabels: Object.assign({}, statusKinds, spec.legendLabels) });
  return [finishPage(d)];
}

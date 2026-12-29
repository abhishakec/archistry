// tiers.mjs - a layered platform picture: data-cloud-architecture with "layers", after the Salesforce "Data 360 - Customer Zero
// Implementation" reference diagram (user, 2026-12-23), simplified. One tinted band per layer with its name in a solid block at the
// left; white cards on a 24-column grid; every connector is one straight line, so linked cards must share columns (or a row).
// Spec: { layers: [{ label, sub, cards: [{ id, label, sub, icon, kind, col, span, row, rows, chips: [name | { label, icon }], chipCols,
//   cards: [...] (a container with a grid of its own) }] }], links: [{ from, to, label, role: "copy" | "live" | "out", both, at }] }
import { textWidth, Diagram, finishPage, h, measure, resolveIcon, productIcon, wash, solid, LOOK, zoneLine } from '../dsl.mjs';

const U = 54, COLS = 24, LABEL_W = 176, GAP = 14, PAD = 16, LINK_GAP = 50, BLOCK = '#4f46c8', DETAIL = '#36425c';
const LINES = {
  copy: { label: 'Data is loaded or processed', both: 'Data is loaded both ways', style: { strokeColor: '#36425c', strokeWidth: 1.4 } },
  live: { label: 'Zero copy: data stays in place', both: 'Zero copy, shared both ways', style: { strokeColor: '#0b827c', strokeWidth: 2.4 } },
  out: { label: 'Shared, queried or activated', both: 'Used both ways', style: { strokeColor: '#5a1ba9', strokeWidth: 1.8 } },
};

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const sans = d.skin.sans, INK = d.ink.text, W = LABEL_W + 2 * PAD + COLS * U - GAP;
  const layers = spec.layers || [], links = spec.links || [];
  const at = new Map(), all = [], kinds = new Set();
  const kindOf = (c) => { const k = d.kind(c.kind || 'salesforce', false); kinds.add(d.palette.kindKey(c.kind || 'salesforce')); return k.strong || k.stroke; };
  const text = (c) => `<b>${h(c.label || '')}</b>` + (c.sub ? `<br><font style="font-size:11px" color="${DETAIL}">${h(c.sub)}</font>` : '');
  const chipsOf = (c) => (c.chips || []).map((x) => (typeof x === 'string' ? { label: x } : x)).map((x) => ({ ...x, ic: resolveIcon(x.icon || x.label) }));
  const linked = (a, b) => links.some((l) => (a.has(l.from) && b.has(l.to)) || (a.has(l.to) && b.has(l.from)));

  // a container is a product or an org, so its icon says which one
  const named = (list) => list.map((c) => {
    if (!c.cards) return c;
    const icon = c.icon === undefined ? productIcon(c.label, true) : c.icon;
    if (icon === undefined) d.warnings.push(`container "${c.label || c.id}" has no icon: give it the icon of its product (icon: false if it is not a product)`);
    return { ...c, icon, cards: named(c.cards) };
  });
  // a grid of cards: the box of every card for a given width, rows as tall as their tallest card
  const plan = (cards, unit) => {
    const n = Math.max(1, ...cards.map((c) => (c.row || 0) + (c.rows || 1)));
    const items = cards.map((c) => {
      const w = Math.round((c.span || 6) * unit) - GAP, x = Math.round((c.col || 0) * unit), it = { c, x, w, row: c.row || 0, rows: c.rows || 1 };
      it.head = Math.max(c.icon ? 30 : 0, Math.ceil(measure(text(c), { fontFamily: sans, fontSize: 13, whiteSpace: 'wrap' }, w - (c.icon ? 58 : 28)).h));
      if (c.cards) { it.in = plan(c.cards, (w - 28 + GAP) / COLS); it.h = 12 + it.head + 10 + it.in.h + 14; }
      else {
        const ch = chipsOf(c); it.chips = ch; it.cc = c.chipCols || 1;
        // words wider than their chip wrap, and every chip of the card gets that height
        const cw = Math.floor((w - 24 + 6) / it.cc) - 6, room = (q) => cw - (q.ic ? 32 : 10) - 6, long = ch.filter((q) => textWidth(String(q.label), 11, true, sans) > room(q));
        it.ch = long.length ? Math.max(32, ...long.map((q) => Math.ceil(measure(`<b>${h(q.label)}</b>`, { fontFamily: sans, fontSize: 11, whiteSpace: 'wrap', align: 'left' }, room(q) - 4).h) + 14)) : 32;
        it.wrap = long.length > 0;
        it.h = Math.max(54, it.head + 24 + (ch.length ? 8 + Math.ceil(ch.length / it.cc) * it.ch - 6 : 0));
      }
      return it;
    });
    const rh = Array.from({ length: n }, (_, r) => Math.max(0, ...items.filter((i) => i.row === r && i.rows === 1).map((i) => i.h)));
    // a card over several rows whose chips wrap may need more room than they have: the last of them gets taller
    for (const i of items) if (i.rows > 1 && i.wrap) { const last = Math.min(n, i.row + i.rows) - 1, have = rh.slice(i.row, last + 1).reduce((a, v) => a + v + GAP, -GAP); if (i.h > have + 16) rh[last] += i.h - have; }
    const ids = (r) => new Set(items.filter((i) => i.row === r).map((i) => i.c.id));
    const gap = Array.from({ length: n }, (_, r) => (r < n - 1 ? (linked(ids(r), ids(r + 1)) ? LINK_GAP : GAP) : 0));
    const top = rh.map((_, r) => rh.slice(0, r).reduce((a, v, i) => a + v + gap[i], 0));
    for (const i of items) { i.y = top[i.row]; i.bh = 0; for (let r = i.row; r < i.row + i.rows; r++) i.bh += rh[r] + (r < i.row + i.rows - 1 ? gap[r] : 0); }
    return { items, h: top[n - 1] + rh[n - 1] };
  };
  const draw = (g, ox, oy, parent, inner) => {
    for (const i of g.items) {
      const c = i.c, col = kindOf(c), box = !!i.in, x = ox + i.x, y = oy + i.y;
      const chips = i.chips && i.chips.length, open = box || chips;
      const cell = d.node({ id: d.uid(c.id || 'card'), x, y, w: i.w, h: i.bh, value: text(c), parent, tooltip: c.tooltip, link: c.link, style: Object.assign({ rounded: '1', arcSize: 16, absoluteArcSize: '1', strokeColor: box ? zoneLine(col) : col, strokeWidth: box ? 1 : LOOK.stroke, fontFamily: sans, fontSize: 13, fontColor: INK, align: 'left', verticalAlign: open ? 'top' : 'middle', spacingTop: open ? 9 : 0, spacingLeft: c.icon ? 50 : 14, spacingRight: 8, whiteSpace: 'wrap', container: '1', collapsible: '0', recursiveResize: '0' }, inner ? { fillColor: wash(col), sfdTint: '1' } : { fillColor: '#ffffff' }) });
      if (c.icon) d.icon(resolveIcon(c.icon) ? c.icon : 'generic/' + c.icon, 12, open ? 11 + Math.round((i.head - 28) / 2) : Math.round((i.bh - 28) / 2), 28, cell.id);
      if (box) draw(i.in, 14, 12 + i.head + 10, cell.id, true);
      else if (chips) {
        const cw = Math.floor((i.w - 24 + 6) / i.cc) - 6, rowsN = Math.ceil(i.chips.length / i.cc), top = i.head + 20;
        const step = c.rows > 1 ? Math.max(i.ch, Math.min(46, Math.floor((i.bh - top - 12 + 6) / rowsN))) : i.ch; // a tall card spreads its chips
        i.chips.forEach((q, k) => {
          const p = d.node({ id: d.uid('chip'), x: 12 + (k % i.cc) * (cw + 6), y: top + Math.floor(k / i.cc) * step, w: cw, h: step - 6, value: `<b>${h(q.label)}</b>`, parent: cell.id, connectable: '0', style: { rounded: '1', arcSize: 12, absoluteArcSize: '1', fillColor: wash(col), sfdTint: '1', strokeColor: 'none', fontFamily: sans, fontSize: 11, fontColor: INK, align: 'left', verticalAlign: 'middle', spacingLeft: q.ic ? 32 : 10, whiteSpace: i.wrap ? 'wrap' : undefined, container: '1', collapsible: '0' } });
          if (q.ic) d.icon(q.ic.key, 8, Math.round((step - 6 - 18) / 2), 18, p.id);
        });
      }
      if (c.id) at.set(c.id, cell);
      all.push(cell);
    }
  };

  let y = 0;
  for (const L of layers) {
    const g = plan(named(L.cards || []), U), name = `<b>${h(L.label || '')}</b>` + (L.sub ? `<br><font style="font-size:11px">${h(L.sub)}</font>` : '');
    const need = Math.ceil(measure(name, { fontFamily: sans, fontSize: 15, whiteSpace: 'wrap' }, LABEL_W - 20).h), room = Math.max(g.h + 2 * PAD, 76), bh = need > room ? need + 16 : room; // a long layer name makes its layer taller
    d.node({ id: d.uid('layer'), x: 0, y, w: W, h: bh, value: '', connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: '#f3f3fd', sfdTint: '2', strokeColor: '#d9d7f3', strokeWidth: 1 } });
    d.node({ id: d.uid('layer_name'), x: 0, y, w: LABEL_W, h: bh, value: `<b>${h(L.label || '')}</b>` + (L.sub ? `<br><font style="font-size:11px" color="#ffffff">${h(L.sub)}</font>` : ''), connectable: '0', style: { rounded: '1', arcSize: 20, absoluteArcSize: '1', fillColor: solid(BLOCK), strokeColor: 'none', fontFamily: sans, fontSize: 15, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', spacingLeft: 12, spacingRight: 12, whiteSpace: 'wrap' } });
    draw(g, LABEL_W + PAD, y + Math.round((bh - g.h) / 2), undefined, false);
    y += bh + LINK_GAP - 2 * PAD;
  }

  // one straight line per link, through the columns (or the row) the two cards share
  const used = new Set(), family = (c) => { const s = new Set(); for (let p = c; p; p = d.cells.find((q) => q.id === p.parent)) s.add(p.id); return s; };
  for (const l of links) {
    const A = at.get(l.from), B = at.get(l.to);
    if (!A || !B) { d.warnings.push(`link skipped - unknown id: ${!A ? l.from : l.to}`); continue; }
    const a = d.abs(A), b = d.abs(B), role = LINES[l.role] ? l.role : 'copy';
    const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w), y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h);
    const level = y1 - y0 > 10, p = level ? (y0 + y1) / 2 : l.at !== undefined ? LABEL_W + PAD + l.at * U - GAP / 2 : (x0 + x1) / 2;
    if (!level && (x1 - x0 < 10 || p < x0 || p > x1)) { d.warnings.push(`no straight line for ${l.from} -> ${l.to}: give the two cards columns in common`); continue; }
    const right = b.x > a.x, down = b.y > a.y, f = (q) => (level ? (p - q.y) / q.h : (p - q.x) / q.w);
    const s = level ? [right ? a.x + a.w : a.x, p] : [p, down ? a.y + a.h : a.y], e = level ? [right ? b.x : b.x + b.w, p] : [p, down ? b.y : b.y + b.h];
    const kin = new Set([...family(A), ...family(B)]);
    for (const c of all) { if (kin.has(c.id)) continue; const q = d.abs(c); if (Math.max(s[0], e[0]) > q.x && Math.min(s[0], e[0]) < q.x + q.w && Math.max(s[1], e[1]) > q.y && Math.min(s[1], e[1]) < q.y + q.h) { d.warnings.push(`${l.from} -> ${l.to} runs through ${c.id}: move the card or set "at"`); break; } }
    used.add(role + (l.both ? '+' : ''));
    d.edge({ id: d.uid(`e_${l.from}_${l.to}`), source: A.id, target: B.id, value: l.label ? h(l.label) : '', exit: level ? { fx: right ? 1 : 0, fy: f(a) } : { fx: f(a), fy: down ? 1 : 0 }, entry: level ? { fx: right ? 0 : 1, fy: f(b) } : { fx: f(b), fy: down ? 0 : 1 }, style: Object.assign({ rounded: '0', endArrow: 'block', endFill: '1', endSize: 5, jumpStyle: 'none', fontSize: 10, fontColor: DETAIL, labelBackgroundColor: '#f3f3fd' }, LINES[role].style, l.both ? { startArrow: 'block', startFill: '1', startSize: 5 } : {}) });
  }
  const names = Object.assign({}, spec.lineLabels);
  for (const [k, l] of Object.entries(spec.legendLabels || {})) if ((names[k] === undefined || l === false) && (LINES[k] || LINES[k.replace(/Both$/, '')])) names[k] = l; // legendLabels names lines too, false drops one
  for (const r of Object.keys(LINES)) for (const two of ['', '+']) if (used.has(r + two)) d.legendExtra.push({ line: r + two, style: Object.assign({ endArrow: 'block', endFill: '1', endSize: 5 }, LINES[r].style, two ? { startArrow: 'block', startFill: '1', startSize: 5 } : {}), label: names[r + (two ? 'Both' : '')] === false ? false : two ? names[r + 'Both'] || LINES[r].both : names[r] || LINES[r].label });
  for (const [k, label] of Object.entries(spec.legendLabels || {})) if (kinds.has(d.palette.kindKey(k))) { const q = d.kind(k, false), c = q.strong || q.stroke; d.legendExtra.push({ swatch: { style: { fillColor: '#ffffff', strokeColor: c, strokeWidth: 1.5 } }, label }); }
  return [finishPage(d)];
}

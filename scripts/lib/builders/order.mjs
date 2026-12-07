// order.mjs — automation-map: the order of execution, read top to bottom. One swimlane per step with its automations
// beside the title, a bar where the record is saved and where it is committed, delete handling in its own stack.
// Spec: the same zones as the grid view ({ zone: "3 · Before-save flows", sub, kind, children: cards }).
import { Diagram, finishPage, stackLanes, drawCard, cardValue, measure, mixHex, h, LOOK } from '../dsl.mjs';

const LW = 320, GAP = 28, ROWGAP = 8, PAD = 10, BAR = 28, SPACE = 10;

export function buildOrder(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const zones = (spec.children || []).filter((z) => (z.children || []).length);
  if (!zones.length) throw new Error('spec.children is empty — add at least one step with its automations');
  // as many columns as the busiest step needs (two or three), so no empty column runs down the page
  const COLS = Math.min(3, Math.max(2, ...zones.map((z) => z.children.length)));
  const CW = COLS === 2 ? 320 : 264, W = LW + COLS * CW + (COLS - 1) * GAP + 16;
  const label = (z) => String(z.zone !== undefined ? z.zone : z.label || '');
  const step = (z) => { const m = label(z).match(/^\s*(\d+)/); return m ? +m[1] : null; };

  // a compact card: name, then one line with when it fires and, in terracotta, why its order is a problem
  const cardOf = (c) => Object.assign({}, c, { badge: undefined, sub: undefined, lines: [c.sub, c.badge].filter(Boolean).length ? [[c.sub, c.badge].filter(Boolean).join(' · ')] : [] });
  const heightOf = (c) => Math.ceil(measure(cardValue(d, cardOf(c)), { fontFamily: d.skin.sans, fontSize: LOOK.title, align: 'left', whiteSpace: 'wrap' }, CW - 72).h) + 16;
  const CH = Math.max(48, ...zones.flatMap((z) => z.children.map(heightOf)));

  let y = 0, conflicts = 0;
  const arrows = [];
  const lanes = (list) => {
    const made = [];
    for (const z of list) {
      const rows = Math.ceil(z.children.length / COLS), block = rows * CH + (rows - 1) * ROWGAP;
      const v = `<b>${h(label(z))}</b>` + (z.sub ? `<br><font style="font-size:${LOOK.detail}px" color="${LOOK.sub}">${h(z.sub)}</font>` : '');
      const noteH = Math.ceil(measure(v, { fontFamily: d.skin.sans, fontSize: LOOK.title, align: 'left', whiteSpace: 'wrap' }, LW - 28).h);
      const lh = Math.ceil(Math.max(block + 2 * PAD, noteH + 2 * PAD) / 2) * 2;
      const k = d.kind(z.kind || 'neutral', false);
      const lane = d.node({ id: d.uid('lane_' + label(z)), x: 0, y, w: W, h: lh, value: v, connectable: '0', tooltip: z.tooltip,
        style: { fillColor: '#ffffff', strokeColor: k.strong || k.stroke, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: LOOK.title, align: 'left', verticalAlign: 'middle', spacingLeft: 16, spacingRight: W - LW + 8, container: '1', collapsible: '0', recursiveResize: '0' } });
      made.push(lane);
      const top = Math.round((lh - block) / 2);
      const drawn = z.children.map((c, i) => {
        const cell = drawCard(d, cardOf(c), { x: LW + (i % COLS) * (CW + GAP), y: top + Math.floor(i / COLS) * (CH + ROWGAP), w: CW, h: CH }, lane.id);
        cell.style.fillColor = '#ffffff';
        if (c.kind === 'warning' && c.badge) {
          conflicts++;
          cell.style.strokeColor = d.skin.accent;
          cell.value = cell.value.replace(h(c.badge), () => `<font color="${d.skin.accent}"><b>${h(c.badge)}</b></font>`);
        }
        return cell;
      });
      // an arrow only where the order is set: two flows with a run order, side by side
      z.children.forEach((c, i) => {
        const next = z.children[i + 1];
        if (next && i % COLS < COLS - 1 && /run order/i.test(c.sub || '') && /run order/i.test(next.sub || '')) arrows.push([drawn[i], drawn[i + 1]]);
      });
      y += lh;
    }
    if (made.length) stackLanes(made);
  };
  // the two moments the database sees the record
  const bar = (text) => {
    y += SPACE;
    d.node({ id: d.uid('moment'), x: 0, y, w: W, h: BAR, value: `<b>${h(text)}</b>`, connectable: '0', style: { rounded: '1', arcSize: 8, absoluteArcSize: '1', fillColor: mixHex(d.ink.text, 0.07), strokeColor: mixHex(d.ink.text, 0.25), strokeWidth: 1, fontFamily: d.skin.sans, fontColor: d.ink.text, fontSize: 12, align: 'center', verticalAlign: 'middle' } });
    y += BAR + SPACE;
  };

  const numbered = zones.filter((z) => step(z) !== null);
  const before = numbered.filter((z) => step(z) < 7), after = numbered.filter((z) => step(z) >= 7 && step(z) < 19), late = numbered.filter((z) => step(z) >= 19);
  lanes(before);
  if (numbered.length) bar('7 · Record saved to the database, not yet committed');
  lanes(after);
  if (numbered.length) bar('19 · Transaction committed, then email and asynchronous work');
  lanes(late);
  if (late.length) y += SPACE;
  lanes(zones.filter((z) => step(z) === null));

  for (const [a, b] of arrows) {
    d.edge({ id: d.uid('then'), source: a.id, target: b.id, exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, meaning: 'Runs first (run order set)',
      style: { edgeStyle: 'orthogonalEdgeStyle', endArrow: 'block', endFill: '1', endSize: 5, strokeColor: d.ink.line, strokeWidth: 1.2 } });
  }
  if (conflicts) { d.usedKinds.delete('warning'); d.legendExtra.push({ swatch: { style: { fillColor: '#ffffff', strokeColor: d.skin.accent, strokeWidth: 1.2 } }, label: 'Conflict' }); }
  return [finishPage(d)];
}

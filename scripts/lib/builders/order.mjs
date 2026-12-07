// order.mjs — automation-map: the order of execution as a flowchart. The steps run down the left, joined by arrows,
// with the save and the commit as stops on the way; each step's automations sit beside it. Delete handling is a second,
// separate flow. Spec: the same zones as the grid view ({ zone: "3 · Before-save flows", sub, kind, children: cards }).
import { Diagram, finishPage, drawCard, cardValue, measure, mixHex, h, LOOK } from '../dsl.mjs';

const SW = 300, LINK = 40, GAP = 28, ROWGAP = 8, PAD = 10, DOWN = 24, STOP = 44;

export function buildOrder(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const zones = (spec.children || []).filter((z) => (z.children || []).length);
  if (!zones.length) throw new Error('spec.children is empty — add at least one step with its automations');
  // as many columns as the busiest step needs (two or three), so no empty column runs down the page
  const COLS = Math.min(3, Math.max(2, ...zones.map((z) => z.children.length)));
  const CW = COLS === 2 ? 320 : 264, BW = 2 * PAD + COLS * CW + (COLS - 1) * GAP;
  const label = (z) => String(z.zone !== undefined ? z.zone : z.label || '');
  const step = (z) => { const m = label(z).match(/^\s*(\d+)/); return m ? +m[1] : null; };
  const text = { fontFamily: d.skin.sans, fontSize: LOOK.title, align: 'left', whiteSpace: 'wrap' };

  // a compact card: name, then one line with when it fires and, in terracotta, why its order is a problem
  const cardOf = (c) => Object.assign({}, c, { badge: undefined, sub: undefined, lines: [c.sub, c.badge].filter(Boolean).length ? [[c.sub, c.badge].filter(Boolean).join(' · ')] : [] });
  const heightOf = (c) => Math.ceil(measure(cardValue(d, cardOf(c)), text, CW - 72).h) + 16;
  const CH = Math.max(48, ...zones.flatMap((z) => z.children.map(heightOf)));

  let y = 0, last = null, conflicts = 0;
  const arrows = [], down = [], across = [];
  const round = { rounded: '1', arcSize: 8, absoluteArcSize: '1', fontFamily: d.skin.sans, fontSize: LOOK.title, verticalAlign: 'middle' };
  // the next box on the way down, joined to the one above it
  const follow = (node) => { if (last) down.push([last, node]); last = node; };
  // a stop that is not an automation: where the save starts, and the two moments the database sees the record
  const stop = (value, solid) => {
    const node = d.node({ id: d.uid('moment'), x: 0, y, w: SW, h: STOP, value: `<b>${h(value)}</b>`,
      style: Object.assign({}, round, { arcSize: solid ? 8 : STOP / 2, fillColor: solid ? d.ink.text : mixHex(d.ink.text, 0.07), strokeColor: d.ink.text, strokeWidth: 1, fontColor: solid ? '#ffffff' : d.ink.text, fontSize: 12, align: 'center' }) });
    follow(node);
    y += STOP + DOWN;
  };
  // A workflow field update repeats only the update triggers, so it is a step on the way down, not a loop back up
  // that would read as the whole order running again.
  const updatesField = (z) => /re-run/i.test(z.sub || '') || z.children.some((c) => c.badge !== 'Inactive' && /field update/i.test(c.sub || ''));
  const again = () => {
    const node = d.node({ id: d.uid('again'), x: 0, y, w: SW, h: 76, value: `<b>If a workflow updates a field</b><br><font style="font-size:${LOOK.detail}px">Before and after update triggers run once more. Flows, custom validation and duplicate rules do not.</font>`,
      style: Object.assign({}, round, { fillColor: '#ffffff', strokeColor: d.ink.line, strokeWidth: 1, dashed: '1', fontColor: d.ink.text, fontSize: 12, align: 'center', spacingLeft: 8, spacingRight: 8 }) });
    follow(node);
    y += 76 + DOWN;
  };
  const steps = (list) => {
    for (const z of list) {
      const rows = Math.ceil(z.children.length / COLS), block = rows * CH + (rows - 1) * ROWGAP;
      const v = `<b>${h(label(z))}</b>` + (z.sub ? `<br><font style="font-size:${LOOK.detail}px" color="${LOOK.sub}">${h(z.sub)}</font>` : '');
      const lh = Math.ceil(Math.max(block + 2 * PAD, Math.ceil(measure(v, text, SW - 28).h) + 2 * PAD) / 2) * 2;
      const k = d.kind(z.kind || 'neutral', false), hue = k.strong || k.stroke;
      const box = d.node({ id: d.uid('step_' + label(z)), x: 0, y, w: SW, h: lh, value: v, tooltip: z.tooltip,
        style: Object.assign({}, round, { fillColor: '#ffffff', strokeColor: hue, strokeWidth: 1.5, fontColor: d.ink.text, align: 'left', spacingLeft: 14, spacingRight: 10 }) });
      const group = d.node({ id: d.uid('does_' + label(z)), x: SW + LINK, y, w: BW, h: lh,
        style: Object.assign({}, round, { fillColor: mixHex(hue, 0.04), strokeColor: mixHex(hue, 0.3), strokeWidth: 1, container: '1', collapsible: '0', recursiveResize: '0' }) });
      follow(box);
      across.push([box, group]);
      const top = Math.round((lh - block) / 2);
      const drawn = z.children.map((c, i) => {
        const cell = drawCard(d, cardOf(c), { x: PAD + (i % COLS) * (CW + GAP), y: top + Math.floor(i / COLS) * (CH + ROWGAP), w: CW, h: CH }, group.id);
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
      y += lh + DOWN;
      if (step(z) === 11 && updatesField(z)) again();
    }
  };

  const numbered = zones.filter((z) => step(z) !== null), apart = zones.filter((z) => step(z) === null);
  if (numbered.length) {
    stop('Record is created or updated', false);
    steps(numbered.filter((z) => step(z) < 7));
    stop('7 · Saved to the database, not committed', true);
    steps(numbered.filter((z) => step(z) >= 7 && step(z) < 19));
    stop('19 · Committed to the database', true);
    const late = numbered.filter((z) => step(z) >= 19);
    if (late.length) steps(late); else stop('20 · Email and asynchronous work', false);
  }
  // zones with no step number (delete, undelete) are not a later part of the save: they start a flow of their own
  if (apart.length) {
    if (numbered.length) y += DOWN;
    last = null;
    stop(apart.some((z) => /delet/i.test(label(z))) ? 'Record is deleted or restored' : 'Separate sequence', false);
    steps(apart);
  }

  const line = { edgeStyle: 'orthogonalEdgeStyle', strokeColor: d.ink.line, strokeWidth: 1.2 };
  const head = { endArrow: 'block', endFill: '1', endSize: 5 };
  for (const [a, b] of down) d.edge({ id: d.uid('next'), source: a.id, target: b.id, exit: { fx: 0.5, fy: 1 }, entry: { fx: 0.5, fy: 0 }, style: Object.assign({}, line, head) });
  for (const [a, b] of across) d.edge({ id: d.uid('runs'), source: a.id, target: b.id, exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, style: Object.assign({}, line, { endArrow: 'none' }) });
  for (const [a, b] of arrows) d.edge({ id: d.uid('then'), source: a.id, target: b.id, exit: { fx: 1, fy: 0.5 }, entry: { fx: 0, fy: 0.5 }, style: Object.assign({}, line, head) });
  if (conflicts) { d.usedKinds.delete('warning'); d.legendExtra.push({ swatch: { style: { fillColor: '#ffffff', strokeColor: d.skin.accent, strokeWidth: 1.2 } }, label: 'Order not guaranteed or not set' }); }
  return [finishPage(d)];
}

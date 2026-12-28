// Golden layout check: the approved grid spec in evals/golden/service-cloud-spec.json must lay out exactly like the approved
// Service Cloud reference (card and zone rectangles within 4px). Run: node evals/golden-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { layoutGrid, autoPlace } from '../scripts/lib/builders/grid.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(fs.readFileSync(path.join(root, 'evals', 'golden', 'service-cloud-spec.json'), 'utf8'));
const gold = JSON.parse(fs.readFileSync(path.join(root, 'evals', 'golden', 'service-cloud-layout.json'), 'utf8'));
const L = layoutGrid({ zones: spec.zones, cards: autoPlace({ zones: spec.zones, cards: spec.cards, links: spec.links }), links: spec.links, T: { sans: 'Inter', mono: 'JetBrains Mono' }, columnGaps: spec.columnGaps });
const cards = new Map(L.cards.map((c) => [c.id, c])), zones = new Map(L.zones.map((z) => [z.id, z]));
const ox = cards.get('portal').x, oy = cards.get('xc').y;
let bad = 0;
const cmp = (kind, id, mine, want) => {
  const d = mine.map((v, i) => Math.abs(v - want[i]));
  if (Math.max(...d) > 4) { bad++; console.log(`FAIL ${kind} ${id}: got ${mine.join(',')} want ${want.join(',')}`); }
};
for (const [id, want] of Object.entries(gold.cards)) {
  const c = cards.get(id);
  if (!c) { bad++; console.log('FAIL missing card', id); continue; }
  cmp('card', id, [c.x - ox, c.y - oy, c.w, c.h], want);
}
for (const [id, want] of Object.entries(gold.zones)) {
  const z = zones.get(id);
  if (!z) { bad++; console.log('FAIL missing zone', id); continue; }
  cmp('zone', id, [z.x - ox, z.y - oy, z.w, z.h], want);
}
console.log(bad ? `${bad} difference(s) from the golden layout` : `golden layout OK (${Object.keys(gold.cards).length} cards, ${Object.keys(gold.zones).length} zones)`);
process.exit(bad ? 1 : 0);

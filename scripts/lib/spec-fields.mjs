// spec-fields.mjs — top-level spec fields archistry reads, used only to print a NOTE for typos.
// Why a global union and not a per-engine list: several types share an engine but read different fields
// through defaults/aliases, and a missed field would wrongly flag a valid spec. A near-miss of ANY known
// field is still a typo in practice, so the union is the safer allow-list. Never affects the output.
// Source: references/spec-common.md + references/<engine>.md + every `spec.<field>` read in
// scripts/lib/builders/*.mjs, dsl.mjs and archistry.mjs (viewer). Add new fields here when a builder reads one.
const FIELDS = `
type title subtitle description illustrative header crossings meta legend legendLabels brand viewer mode direction grid layout
children links nodes edges lanes steps flows wrap gap gapX gapY spacing bandGap compact compactLeaves stackAt levels levelKind
card cardWidth cardsPerRow columns rows rowHeader rowHeaderWidth roles items quadrants xAxis yAxis heat heatLabels
valueKinds valueLabels solidChips maxColWidth cellWidth cellHeight columnWidth labelWidth laneWidth nodeWidth
root roots arrows entities relationships relations classes maxFields maxPerRow groupRows
participants messages autonumber persona phases phaseLabel emotion emotionLabel stages maps
start end today todayLabel sprints unit axis axisGroups milestones dependencies criticalPath phaseLabel laneLabel holdLabel milestoneLabel goLiveLabel pixelsPerDay
agent topic topics users channels data inputs grounding guardrails escalation trustLayer
app tabs activeTab page device chrome width records list utility object user apps notifications agentforce
layers trust icons zones cards view lineLabels eyebrow columnGaps statusLabels systems backbone totals screens screen template
boxes bar barLabel stepsLabel ladderLabel improveLabel
`.split(/\s+/).filter(Boolean);
const KNOWN = new Set(FIELDS);

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** Notes for top-level keys no engine reads, e.g. `unknown field "direcion" (did you mean "direction"?)`. */
export function unknownFieldNotes(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return [];
  const notes = [];
  for (const k of Object.keys(spec)) {
    if (KNOWN.has(k) || /^[$_]|^\/\//.test(k)) continue; // $schema, _comment, // comment: conventional non-content keys
    const lower = k.toLowerCase();
    const max = k.length > 7 ? 3 : 2;
    let best = null, bestD = max + 1;
    for (const f of FIELDS) {
      const d = f.toLowerCase() === lower ? 0 : distance(lower, f.toLowerCase());
      if (d < bestD && d < Math.min(k.length, f.length)) { best = f; bestD = d; }
    }
    notes.push(`unknown field "${k}"` + (best ? ` (did you mean "${best}"?)` : ''));
  }
  return notes;
}

// Lists an engine walks through. OBJECTS hold { ... } items only; some engines take plain words in the others.
const OBJECTS = new Set(['children', 'nodes', 'links', 'edges', 'relationships', 'relations', 'dependencies', 'maps', 'zones', 'messages', 'topics', 'roots', 'layers', 'stages', 'tables', 'screens', 'records', 'bars', 'steps', 'flows']);
const LISTS = new Set([...OBJECTS, 'lanes', 'entities', 'classes', 'participants', 'actions', 'cards', 'rows', 'items', 'cells', 'fields', 'methods', 'phases', 'data', 'quadrants', 'roles', 'milestones', 'columns', 'guardrails', 'inputs', 'lines', 'arrows', 'emotion', 'trustLayer', 'groupRows']);
const SAMPLE = { links: '{ "from": "a", "to": "b", "label": "..." }', edges: '{ "from": "a", "to": "b" }', messages: '{ "from": "a", "to": "b", "label": "..." }', bars: '{ "label": "...", "start": ..., "end": ... }' };
const what = (v) => (v === null ? 'empty (null)' : Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'an object' : `${typeof v === 'string' ? 'text' : 'a ' + typeof v}`);

/** Throws a message that names the place when a list or an item has a form no engine can read. A child written as plain
 * words becomes a box with that label. screens: page layouts have lists of their own (tabs, actions), so only the top is checked. */
export function checkShape(spec, { screens = false } = {}) {
  const go = (o, at) => {
    for (const [k, v] of Object.entries(o)) {
      if (v === null || v === undefined) continue;
      const here = at ? `${at}.${k}` : k;
      if (Array.isArray(v)) {
        v.forEach((x, i) => {
          if (k === 'children' && at && typeof x === 'string') { v[i] = { label: x }; return; }
          if (OBJECTS.has(k) && (x === null || typeof x !== 'object' || Array.isArray(x))) throw new Error(`"${here}" item ${i + 1} is ${what(x)}: every item must be an object such as ${SAMPLE[k] || '{ "id": "a", "label": "..." }'}`);
          if (x === null && LISTS.has(k) && k !== 'cells') throw new Error(`"${here}" item ${i + 1} is empty (null): remove it`);
          if (x && typeof x === 'object' && !Array.isArray(x) && !screens) go(x, `${here}[${i + 1}]`);
        });
      } else if (typeof v === 'object') {
        // the page mock-up has lists that are objects ("list", "data"); a list of drawn items never is
        if (OBJECTS.has(k) || (LISTS.has(k) && !['data', 'items', 'fields'].includes(k)) || (!at && ['items', 'fields'].includes(k))) throw new Error(`"${here}" is an object: it must be a list, [ ... ]`);
        if (!screens) go(v, here);
      } else if (typeof v === 'string' && OBJECTS.has(k)) throw new Error(`"${here}" is text: it must be a list, [ ... ]`);
    }
  };
  go(spec, '');
}

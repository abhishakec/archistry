// automation.mjs — SFDX source -> automation-map spec (what fires when a record of ONE object is saved).
// Reads Apex triggers, record-triggered flows (before and after save, with run order), validation, duplicate,
// assignment, auto-response and escalation rules, legacy workflow rules and Process Builder processes,
// roll-up summaries and asynchronous flow paths.
//
// Step numbers follow the Apex Developer Guide, "Triggers and Order of Execution" (checked against Salesforce
// docs on 2026-11-30); Salesforce renumbers the steps between releases, so re-check before relying on a number.
// Flow order (Salesforce Help, "Guidelines for Defining the Run Order of Record-Triggered Flows for an Object"):
// trigger order 1-1,000 runs first in ascending order, flows without an order run next by activation date
// (which is not in the source), 1,001-2,000 run last; equal values run alphabetically by API name.
// Apex: more than one trigger on an object for the same event runs in no guaranteed order. Process Builder
// processes run in no guaranteed order.
import fs from 'node:fs';
import path from 'node:path';
import { parseXml } from './mx.mjs';

const child = (n, tag) => n.children.find((c) => c.tag === tag);
const kids = (n, tag) => n.children.filter((c) => c.tag === tag);
const txt = (n, tag) => { const c = n && child(n, tag); return c ? (c.text || '').trim() : ''; };

function walk(dir, hit, depth = 0) {
  if (depth > 12) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === '.sfdx' || e.name === '.sf') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, hit, depth + 1); else hit(p, e.name);
  }
}
const stripApexComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
const RULE_SETS = { assignmentRules: ['assignmentRule', 'assignment'], autoResponseRules: ['autoResponseRule', 'autoresponse'], escalationRules: ['escalationRule', 'escalation'] };

/** Every automation item found in the project, grouped by object (case-insensitive key). */
export function collectAutomation(projectDir) {
  const objs = new Map(); // lower-case api -> { api, items: [] }
  const add = (api, item) => { if (!api) return; const k = api.toLowerCase(); if (!objs.has(k)) objs.set(k, { api, items: [] }); objs.get(k).items.push(item); };
  const root = (p, tag) => parseXml(fs.readFileSync(p, 'utf8')).children.find((c) => c.tag === tag);
  const isOn = (n, ...tags) => { for (const t of tags) { const v = txt(n, t); if (v) return v === 'true'; } return true; }; // flag missing = active
  let sawLegacyObject = false;
  walk(projectDir, (p, name) => {
    const norm = p.replace(/\\/g, '/');
    let m;
    try {
      if (/\.trigger$/.test(name)) {
        const src = stripApexComments(fs.readFileSync(p, 'utf8'));
        const t = src.match(/\btrigger\s+(\w+)\s+on\s+(\w+)\s*\(([^)]*)\)/i);
        if (!t) return;
        let status = 'Active';
        try { status = txt(root(p + '-meta.xml', 'ApexTrigger'), 'status') || 'Active'; } catch { /* no meta file */ }
        if (status === 'Deleted') return;
        // one item per trigger here, so it counts once; automationFromSfdx places it at each of its phases
        const phases = new Set(), events = [];
        for (const part of t[3].split(',')) {
          const w = part.trim().toLowerCase().split(/\s+/);
          if (w.length < 2) continue;
          phases.add(`${w[0]} ${w[1]}`);
          events.push(w[1]);
        }
        if (events.length) add(t[2], { kind: 'trigger', name: t[1], label: t[1], events, phases: [...phases], active: status === 'Active' });
      } else if (/\.flow(-meta\.xml)?$/.test(name)) {
        const f = root(p, 'Flow');
        if (!f) return;
        const api = name.replace(/\.flow(-meta\.xml)?$/, '');
        const label = txt(f, 'label') || api;
        const active = txt(f, 'status') === 'Active';
        if (txt(f, 'processType') === 'Workflow') { // Process Builder
          let obj = '';
          for (const pm of kids(f, 'processMetadataValues')) if (txt(pm, 'name') === 'ObjectType') obj = txt(child(pm, 'value'), 'stringValue');
          add(obj, { kind: 'process', name: api, label, active });
          return;
        }
        const start = child(f, 'start');
        if (!start) return;
        const tt = txt(start, 'triggerType'), obj = txt(start, 'object'), rtt = txt(start, 'recordTriggerType');
        if (!obj || !['RecordBeforeSave', 'RecordAfterSave', 'RecordBeforeDelete'].includes(tt)) return;
        const events = tt === 'RecordBeforeDelete' || rtt === 'Delete' ? ['delete'] : rtt === 'Create' ? ['insert'] : rtt === 'Update' ? ['update'] : ['insert', 'update'];
        const order = txt(f, 'triggerOrder');
        // an async path is part of the same flow: it is shown on this flow's card, never as a second card
        const asyncPath = tt === 'RecordAfterSave' && kids(start, 'scheduledPaths').some((sp) => txt(sp, 'pathType') === 'AsyncAfterCommit');
        add(obj, { kind: 'flow', name: api, label, timing: tt === 'RecordAfterSave' ? 'after' : 'before', events, order: order ? +order : null, active, asyncPath });
      } else if ((m = norm.match(/\/objects\/([^/]+)\/validationRules\/([^/]+)\.validationRule-meta\.xml$/))) {
        const v = root(p, 'ValidationRule');
        add(m[1], { kind: 'validation', name: m[2], label: m[2], active: v ? isOn(v, 'active') : true });
      } else if ((m = name.match(/^([^.]+)\.([^.]+)\.duplicateRule-meta\.xml$/))) {
        const d = root(p, 'DuplicateRule');
        add(m[1], { kind: 'duplicate', name: m[2], label: (d && txt(d, 'masterLabel')) || m[2], active: d ? isOn(d, 'isActive', 'active') : true });
      } else if ((m = name.match(/^([^.]+)\.workflow-meta\.xml$/)) && /\/workflows\//.test(norm)) {
        const w = root(p, 'Workflow');
        if (!w) return;
        for (const r of kids(w, 'rules')) add(m[1], { kind: 'workflow', name: txt(r, 'fullName'), label: txt(r, 'fullName'), active: isOn(r, 'active'), fieldUpdate: kids(r, 'actions').some((a) => txt(a, 'type') === 'FieldUpdate') });
      } else if ((m = name.match(/^([^.]+)\.(assignmentRules|autoResponseRules|escalationRules)-meta\.xml$/))) {
        const [tag, kind] = RULE_SETS[m[2]];
        const r = root(p, m[2][0].toUpperCase() + m[2].slice(1));
        if (!r) return;
        for (const x of kids(r, tag)) add(m[1], { kind, name: txt(x, 'fullName'), label: txt(x, 'fullName'), active: isOn(x, 'active') });
      } else if ((m = norm.match(/\/objects\/([^/]+)\/fields\/([^/]+)\.field-meta\.xml$/))) {
        const fld = root(p, 'CustomField');
        const fk = fld && txt(fld, 'summaryForeignKey');
        if (fld && txt(fld, 'type') === 'Summary' && fk) add(fk.split('.')[0], { kind: 'rollup', name: `${m[1]}.${m[2]}`, label: m[2], parent: m[1], active: true });
      } else if (/\.object$/.test(name) && /\/objects\//.test(norm)) { // single-file (MDAPI) format: validation rules and roll-ups only
        sawLegacyObject = true;
        const o = root(p, 'CustomObject');
        const api = name.replace(/\.object$/, '');
        if (!o) return;
        for (const v of kids(o, 'validationRules')) add(api, { kind: 'validation', name: txt(v, 'fullName'), label: txt(v, 'fullName'), active: isOn(v, 'active') });
        for (const fld of kids(o, 'fields')) { const fk = txt(fld, 'summaryForeignKey'); if (txt(fld, 'type') === 'Summary' && fk) add(fk.split('.')[0], { kind: 'rollup', name: `${api}.${txt(fld, 'fullName')}`, label: txt(fld, 'fullName'), parent: api, active: true }); }
      }
    } catch { /* unreadable or malformed file: skip it */ }
  });
  return { objects: objs, sawLegacyObject };
}

/** Objects that have automation, busiest first: [{ api, active, inactive }]. */
export function automationObjects(projectDir) {
  const { objects } = collectAutomation(projectDir);
  return [...objects.values()].map((o) => ({ api: o.api, active: o.items.filter((i) => i.active).length, inactive: o.items.filter((i) => !i.active).length })).sort((a, b) => b.active - a.active || a.api.localeCompare(b.api));
}

const EVT = { insert: 'create', update: 'update', delete: 'delete', undelete: 'undelete' };
const ICON = { flow: 'standard/flow', trigger: 'standard/apex', validation: 'generic/shield_check', duplicate: 'generic/search', process: 'platform/workflow', workflow: 'platform/workflow', rollup: 'generic/trending_up' };
const evText = (events) => events.map((e) => EVT[e] || e).join(' & ');
const sid = (s) => String(s).replace(/[^A-Za-z0-9_]+/g, '_');
const overlap = (a, b) => a.events.some((e) => b.events.includes(e));
const isDel = (i) => i.events && i.events.length > 0 && i.events.every((e) => e === 'delete' || e === 'undelete');

// One zone per phase of the order of execution; step = the number in the Apex Developer Guide list.
const ZONES = [
  { key: 'bflow', step: '3', title: 'Before-save flows', sub: 'Record-triggered flows that run before the record is saved', kind: 'salesforce', pick: (i) => i.kind === 'flow' && i.timing === 'before' && !isDel(i) },
  { key: 'btrig', step: '4', title: 'Before triggers', sub: 'Apex triggers that run before the record is saved', kind: 'purple', pick: (i) => i.kind === 'trigger' && i.timing === 'before' && !isDel(i) },
  { key: 'valid', step: '5', title: 'Validation rules', sub: 'Custom validation rules', kind: 'integration', pick: (i) => i.kind === 'validation' },
  { key: 'dup', step: '6', title: 'Duplicate rules', sub: 'A duplicate rule with the block action stops the save', kind: 'integration', pick: (i) => i.kind === 'duplicate' },
  { key: 'atrig', step: '8', title: 'After triggers', sub: 'Apex triggers that run after the record is saved, before commit', kind: 'purple', pick: (i) => i.kind === 'trigger' && i.timing === 'after' && !isDel(i) },
  { key: 'assign', step: '9-10', title: 'Assignment and auto-response rules', sub: 'Lead and Case routing, and automatic replies', kind: 'integration', pick: (i) => i.kind === 'assignment' || i.kind === 'autoresponse' },
  { key: 'wf', step: '11', title: 'Workflow rules (legacy)', sub: 'Legacy: migrate to flows', kind: 'muted', pick: (i) => i.kind === 'workflow' },
  { key: 'esc', step: '12', title: 'Escalation rules', sub: 'Case escalation', kind: 'integration', pick: (i) => i.kind === 'escalation' },
  { key: 'proc', step: '13', title: 'Process Builder (legacy)', sub: 'Legacy: migrate to flows. No guaranteed order', kind: 'muted', pick: (i) => i.kind === 'process' },
  { key: 'aflow', step: '14', title: 'After-save flows', sub: 'Record-triggered flows that run after the record is saved', kind: 'salesforce', pick: (i) => i.kind === 'flow' && i.timing === 'after' && !isDel(i) },
  { key: 'roll', step: '16-17', title: 'Roll-up summaries', sub: 'Roll-up summary fields on parent records recalculate when this record changes', kind: 'integration', pick: (i) => i.kind === 'rollup' },
  { key: 'del', step: '', title: 'On delete or undelete', sub: 'Runs only when a record is deleted or restored', kind: 'neutral', pick: (i) => isDel(i) },
];

// A trigger runs once for each phase it lists, so the map shows it at each: before save, after save, delete or undelete.
function perPhase(item) {
  if (item.kind !== 'trigger') return [item];
  const parts = new Map();
  for (const p of item.phases) {
    const [when, event] = p.split(' ');
    const key = event === 'delete' || event === 'undelete' ? 'delete' : when;
    if (!parts.has(key)) parts.set(key, { ...item, timing: when, events: [], phases: [] });
    parts.get(key).events.push(event);
    parts.get(key).phases.push(p);
  }
  return [...parts.values()];
}

export function automationFromSfdx(projectDir, { object = null, includeInactive = false, title = null } = {}) {
  const { objects, sawLegacyObject } = collectAutomation(projectDir);
  if (!object) throw new Error('pass the object to map, for example --object Account');
  const entry = objects.get(String(object).toLowerCase());
  if (!entry) {
    const names = [...objects.values()].map((o) => o.api).sort();
    throw new Error(`no automation found for "${object}" under ${projectDir}.${names.length ? ' Objects with automation: ' + names.join(', ') + '.' : ' No triggers, flows or rules were found (expected the source format: force-app/**/triggers, flows, objects/<Object>/validationRules, ...).'}${sawLegacyObject ? ' Metadata in the single-file .object format is only partly read.' : ''}`);
  }
  const items = entry.items.flatMap(perPhase);
  const total = new Set(), conflicts = new Set(); // by name: a trigger shown at two phases is one automation
  const children = [];
  for (const z of ZONES) {
    let list = items.filter(z.pick);
    const inactive = list.filter((i) => !i.active);
    if (!includeInactive) list = list.filter((i) => i.active);
    if (!list.length) continue;
    const act = list.filter((i) => i.active);
    for (const i of list) i._warn = null;
    // Apex triggers: several on one object for the same event run in no guaranteed order.
    // The badge names the shared events, because a trigger can be alone on one event and not on another.
    for (const i of act.filter((x) => x.kind === 'trigger')) {
      const shared = i.phases.filter((p) => act.some((o) => o !== i && o.kind === 'trigger' && o.phases.includes(p)));
      if (shared.length) i._warn = `Order not guaranteed on ${[...new Set(shared.map((p) => p.split(' ')[1]))].join(', ')}`;
    }
    // Process Builder: no guaranteed order.
    if (z.key === 'proc' && act.length > 1) for (const i of act) i._warn = 'Order not guaranteed';
    // Flows: ordered ones are deterministic. An unordered flow runs after those ordered 1-1,000 and before those ordered
    // 1,001-2,000, so its position is known; only two unordered flows that share an event are ambiguous, because they
    // follow activation dates, which the source does not hold.
    const flows = act.filter((x) => x.kind === 'flow');
    for (const i of flows) if (i.order == null && flows.some((o) => o !== i && o.order == null && o.timing === i.timing && overlap(i, o))) i._warn = 'No run order: by activation date';
    const rank = (i) => (i.order == null ? 1 : i.order <= 1000 ? 0 : 2);
    list.sort((a, b) => (a.kind === 'flow' && b.kind === 'flow' ? rank(a) - rank(b) || (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name) : 0));
    for (const i of act) { total.add(`${i.kind} ${i.name}`); if (i._warn) conflicts.add(`${i.kind} ${i.name}`); }
    const cards = list.map((i) => {
      const bits = [];
      if (i.kind === 'flow') { bits.push(evText(i.events)); if (i.order != null) bits.push(`run order ${i.order}`); }
      else if (i.kind === 'trigger') bits.push(i.phases.join(', '));
      else if (i.kind === 'rollup') bits.push(`roll-up on ${i.parent}`);
      if (i.kind === 'flow' && i.asyncPath) bits.push('async path after commit');
      else if (i.kind === 'workflow' && i.fieldUpdate) bits.push('field update');
      const kind = i._warn ? 'warning' : !i.active ? 'muted' : z.kind === 'neutral' ? (i.kind === 'trigger' ? 'purple' : 'salesforce') : z.kind;
      return { id: `${i.kind}_${sid(i.name)}_${i.timing || ''}_${sid((i.events || []).join(''))}`, label: i.label, icon: ICON[i.kind], sub: bits.join(' · ') || undefined, kind, badge: i._warn || (i.active ? undefined : 'Inactive') };
    });
    const wfUpdate = z.key === 'wf' && act.some((i) => i.fieldUpdate);
    const note = [z.sub, wfUpdate ? 'Field updates re-run update triggers once' : '', !includeInactive && inactive.length ? `${inactive.length} inactive not shown` : ''].filter(Boolean).join(' · ');
    children.push({ zone: z.step ? `${z.step} · ${z.title}` : z.title, sub: note, kind: z.kind, layout: 'grid', columns: Math.min(3, cards.length), children: cards });
  }
  if (!children.length) throw new Error(`"${entry.api}" has no active automation in ${projectDir}. Add --include-inactive to show inactive items.`);
  const verdict = conflicts.size ? ` ${conflicts.size} item${conflicts.size === 1 ? '' : 's'} where the run order is not guaranteed or not set.` : ' No ordering conflicts found.';
  return {
    type: 'automation-map', illustrative: false, layout: 'grid', columns: 2,
    title: title || `${entry.api} — Automation Map`,
    subtitle: `What runs, and in what order, when an ${entry.api} record is saved: ${total.size} active automation${total.size === 1 ? '' : 's'} read from the SFDX source.${verdict}`,
    children,
  };
}

// generators.mjs — deterministic spec generators from real project inputs:
//   SFDX source -> data-model spec, CSV -> data-cloud-mapping spec, Flow metadata -> flow-logic spec.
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

/* ------------------------------------------------------------ SFDX -> ERD */
export function erdFromSfdx(projectDir, { objects = null, includeFields = 8, allFields = false, title = null } = {}) {
  const objs = new Map(); // api -> {label, fields:[]}
  const get = (api) => { if (!objs.has(api)) objs.set(api, { api, label: null, fields: [], defined: false }); return objs.get(api); };
  const readField = (f) => ({ name: txt(f, 'fullName'), label: txt(f, 'label'), type: txt(f, 'type'), refTo: txt(f, 'referenceTo'), required: txt(f, 'required') === 'true', externalId: txt(f, 'externalId') === 'true', relName: txt(f, 'relationshipName') });
  walk(projectDir, (p, name) => {
    const norm = p.replace(/\\/g, '/');
    let m = norm.match(/\/objects\/([^/]+)\/\1\.object-meta\.xml$/);
    if (m) { const o = get(m[1]); o.defined = true; const r = parseXml(fs.readFileSync(p, 'utf8')); const root = r.children.find((c) => c.tag === 'CustomObject'); if (root) o.label = txt(root, 'label') || o.label; return; }
    m = norm.match(/\/objects\/([^/]+)\/fields\/([^/]+)\.field-meta\.xml$/);
    if (m) { const o = get(m[1]); o.defined = true; const r = parseXml(fs.readFileSync(p, 'utf8')); const root = r.children.find((c) => c.tag === 'CustomField'); if (root) { const f = readField(root); if (!f.name) f.name = m[2]; o.fields.push(f); } return; }
    if (/\.object$/.test(name) && /\/objects\//.test(norm)) { const api = name.replace(/\.object$/, ''); const o = get(api); o.defined = true; const r = parseXml(fs.readFileSync(p, 'utf8')); const root = r.children.find((c) => c.tag === 'CustomObject'); if (root) { o.label = txt(root, 'label') || o.label; for (const f of kids(root, 'fields')) o.fields.push(readField(f)); } }
  });
  if (!objs.size) throw new Error(`no object metadata found under ${projectDir} (expected **/objects/<Object>/...)`);
  let keep = new Set([...objs.values()].filter((o) => o.defined).map((o) => o.api));
  if (objects && objects.length) {
    const want = new Set(objects);
    keep = new Set([...keep].filter((a) => want.has(a)));
    for (const a of [...keep]) for (const f of objs.get(a).fields) if (f.refTo) keep.add(f.refTo);
    for (const o of objs.values()) if (o.defined && o.fields.some((f) => want.has(f.refTo))) keep.add(o.api);
  } else for (const o of [...objs.values()]) for (const f of o.fields) if (f.refTo && (f.type === 'Lookup' || f.type === 'MasterDetail')) keep.add(f.refTo);
  const entities = [], relationships = [];
  const pretty = (api) => api.replace(/__(c|x|e|mdt|b|dlm|dll)$/, '').replace(/^[A-Za-z0-9]+__/, '').replace(/_/g, ' ');
  for (const api of keep) {
    const o = objs.get(api) || { api, fields: [], label: null };
    const rel = o.fields.filter((f) => f.type === 'Lookup' || f.type === 'MasterDetail');
    const rest = o.fields.filter((f) => !rel.includes(f));
    const ordered = [...o.fields.filter((f) => f.externalId), ...rel, ...rest.filter((f) => !f.externalId && f.required), ...rest.filter((f) => !f.externalId && !f.required)];
    const shown = allFields ? ordered : ordered.slice(0, includeFields);
    entities.push({ id: api, label: o.label || pretty(api), api, fields: shown.map((f) => ({ name: f.name, type: f.type === 'Lookup' || f.type === 'MasterDetail' ? `${f.type}(${f.refTo})` : f.type, key: f.externalId || undefined, required: f.required || undefined })), more: ordered.length - shown.length || undefined });
    for (const f of rel) if (f.refTo && keep.has(f.refTo)) relationships.push({ from: api, to: f.refTo, type: f.type === 'MasterDetail' ? 'master-detail' : f.required ? 'required-lookup' : 'lookup', label: f.name });
  }
  return { type: 'data-model', illustrative: false, title: title || `${path.basename(path.resolve(projectDir))} — Data Model`, subtitle: `Generated from SFDX source · ${entities.length} objects · ${relationships.length} relationships`, entities, relationships };
}

/* ---------------------------------------------------------- CSV -> mapping */
export function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' && false) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((c) => c.trim() !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}
export function mappingFromCsv(csvText, { title = null } = {}) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one mapping row');
  const head = rows[0].map((c) => c.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const col = (...names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
  const ci = { sys: col('source_system', 'system'), sobj: col('source_object', 'source', 'dlo', 'source_dlo'), sfld: col('source_field', 'dlo_field'), tobj: col('target_dmo', 'target_object', 'dmo', 'target'), tfld: col('target_field', 'dmo_field'), cat: col('category'), type: col('mapping_type', 'transformation', 'transform', 'rule'), mid: col('dlo_object', 'staging_object'), midf: col('dlo_field_name', 'staging_field') };
  for (const k of ['sobj', 'sfld', 'tobj', 'tfld']) if (ci[k] < 0) throw new Error(`CSV is missing a required column. Required: source_object, source_field, target_dmo, target_field (optional: source_system, category, mapping_type). Found: ${head.join(', ')}`);
  const src = new Map(), tgt = new Map(), maps = [];
  const table = (m, key, label, extra) => { if (!m.has(key)) m.set(key, Object.assign({ id: key, label, fields: [] }, extra)); return m.get(key); };
  const slug = (p, s) => p + '_' + s.replace(/[^A-Za-z0-9]+/g, '_');
  for (const r of rows.slice(1)) {
    const g = (i) => (i >= 0 && r[i] !== undefined ? r[i].trim() : '');
    const so = g(ci.sobj), sf = g(ci.sfld), to = g(ci.tobj), tf = g(ci.tfld);
    if (!so || !sf || !to || !tf) continue;
    const s = table(src, slug('src', so), so, g(ci.sys) ? { api: g(ci.sys) } : {});
    const t = table(tgt, slug('dmo', to), to, g(ci.cat) ? { api: g(ci.cat) } : {});
    if (!s.fields.includes(sf)) s.fields.push(sf);
    if (!t.fields.includes(tf)) t.fields.push(tf);
    const mt = g(ci.type);
    const direct = !mt || /^direct$/i.test(mt);
    maps.push(Object.assign({ from: `${s.id}.${sf}`, to: `${t.id}.${tf}` }, direct ? {} : { label: mt.replace(/^formula:\s*/i, ''), kind: /key|identity/i.test(mt) ? 'key' : /lookup/i.test(mt) ? 'lookup' : 'transform' }));
  }
  if (!maps.length) throw new Error('no usable mapping rows found in the CSV');
  return { type: 'data-cloud-mapping', illustrative: false, title: title || 'Data Cloud Field Mapping', subtitle: `${maps.length} field mappings · ${src.size} source objects · ${tgt.size} data model objects`, stages: [{ label: 'Source / Data Lake Objects', kind: 'salesforce', tables: [...src.values()] }, { label: 'Data Model Objects', kind: 'data', tables: [...tgt.values()] }], maps };
}

/* ------------------------------------------------ Flow metadata -> flow-logic */
const FLOW_ELEMENTS = {
  decisions: { kind: 'gateway', element: 'decision' }, screens: { kind: 'user', element: 'screen', sub: 'Screen' }, assignments: { kind: 'task', element: 'assignment', sub: 'Assignment' },
  recordLookups: { kind: 'system', element: 'get', sub: 'Get Records' }, recordCreates: { kind: 'system', element: 'create', sub: 'Create Records' },
  recordUpdates: { kind: 'system', element: 'update', sub: 'Update Records' }, recordDeletes: { kind: 'system', element: 'delete', sub: 'Delete Records' },
  actionCalls: { kind: 'system', element: 'action', sub: 'Action' }, subflows: { kind: 'subprocess', element: 'subflow', sub: 'Subflow' }, loops: { kind: 'gateway', element: 'loop' },
  waits: { kind: 'event', element: 'wait' }, collectionProcessors: { kind: 'task', element: 'filter', sub: 'Collection Filter' }, customErrors: { kind: 'task', element: 'error', sub: 'Custom Error Message' },
  transforms: { kind: 'task', element: 'transform', sub: 'Transform' }, orchestratedStages: { kind: 'subprocess', element: 'stage', sub: 'Stage' }, apexPluginCalls: { kind: 'system', element: 'apex', sub: 'Apex Plugin' }, recordRollbacks: { kind: 'system', element: 'rollback', sub: 'Roll Back Records' },
};
// the words Flow Builder shows for the settings of a flow
const FLOW_TYPES = { AutoLaunchedFlow: 'Autolaunched Flow (No Trigger)', Flow: 'Screen Flow', Orchestrator: 'Autolaunched Orchestration (No Trigger)', ApprovalWorkflow: 'Autolaunched Flow Approval Process (No Trigger)', InvocableProcess: 'Process', Workflow: 'Process', CustomEvent: 'Process' };
// what starts a flow (triggerType) -> the first word of its kind
const FLOW_BY = { Scheduled: 'Schedule', PlatformEvent: 'Platform Event', DataCloudDataChange: 'Data Cloud', DataGraphDataChange: 'Data Graph', Capability: 'Template', IndivRelatedRecord: 'Record', Segment: 'Segment', Activation: 'Activation', AutomationEvent: 'Automation Event', ExternalSystemChange: 'External System Change', FormSubmissionEvent: 'Form', RecordBeforeSave: 'Record', RecordAfterSave: 'Record', RecordBeforeDelete: 'Record' };
// elementSubtype -> the name of the element in Flow Builder
const FLOW_SUBTYPES = { WaitDuration: 'Wait for Amount of Time', WaitDate: 'Wait Until Date', WaitUntilEvent: 'Wait Until Event', SplitPathByDate: 'Split Path by Date', SplitPathByField: 'Split Path by Field', SendToFlow: 'Send to Flow', AddPromptInstructions: 'Add Prompt Instructions' };
const FLOW_ACTIONS = { emailSimple: 'Send Email', emailAlert: 'Email Alert', customNotificationAction: 'Send Custom Notification', chatterPost: 'Post to Chatter', submit: 'Submit for Approval', generatePromptResponse: 'Prompt Template', externalService: 'External Service', apex: 'Apex' };
// "Status equals Closed": the conditions of a decision, an entry or a search, in words
const FLOW_OPS = { EqualTo: 'equals', NotEqualTo: 'is not', GreaterThan: 'is greater than', GreaterThanOrEqualTo: 'is at least', LessThan: 'is less than', LessThanOrEqualTo: 'is at most', StartsWith: 'starts with', EndsWith: 'ends with', In: 'is in', NotIn: 'is not in' };
const flowTests = (list, logic, left, right) => list.map((c) => { const v = child(c, right), op = txt(c, 'operator'), val = v && v.children[0] ? (v.children[0].text || '').trim() : ''; if (/^Is(Null|Blank|Empty|Changed)$/.test(op) && /^(true|false|)$/i.test(val)) return `${flowWords(txt(c, left))} ${op === 'IsChanged' ? (/false/i.test(val) ? 'has not changed' : 'has changed') : /false/i.test(val) ? 'has a value' : 'is empty'}`; return `${flowWords(txt(c, left))} ${FLOW_OPS[op] || op.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()} ${flowWords(val)}`.trim(); }).join(/^or$/i.test(logic) ? ' or ' : /^(and|)$/i.test(logic) ? ' and ' : ', ') + (logic && !/^(and|or)$/i.test(logic) && list.length ? ` (logic: ${logic})` : '');
const FLOW_ON = { Create: 'A record is created', Update: 'A record is updated', CreateAndUpdate: 'A record is created or updated', Delete: 'A record is deleted' };
const FLOW_WHEN = { RecordBeforeSave: 'Fast Field Updates', RecordAfterSave: 'Actions and Related Records' };
// One short line on what an element does: its own description when the admin wrote one, else read from its settings.
const flowWords = (s) => String(s || '').replace(/^\$Record\./, '').replace(/^\$/, '').replace(/\{!|\}/g, '');
const flowSome = (list, n = 3) => { const l = [...new Set(list.map(flowWords).filter(Boolean))]; if (l.length > n) return `${l.slice(0, n).join(', ')} and ${l.length - n} more`; return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l.join(''); };
const node0 = (el, name) => txt(el, 'label') || name;
const flowAction = (el) => { const t = txt(el, 'actionType'), n = txt(el, 'actionName'), w = FLOW_ACTIONS[t]; return !w ? `Action: ${n || t}` : n && n !== t && t !== 'customNotificationAction' ? `${w}: ${n}` : w; };
const flowPrompt = (el) => txt(el, 'elementSubtype') === 'AddPromptInstructions' || kids(el, 'assignmentItems').some((a) => /^\$Output\.Prompt/.test(txt(a, 'assignToReference')));
function flowDoes(tag, el) {
  const own = txt(el, 'description').replace(/\s+/g, ' ').trim();
  if (own) { if (own.length <= 100) return own; const first = (/^.{12,99}?[.!?](?=\s)/.exec(own) || [])[0]; return first || own.slice(0, 97).replace(/\s+\S*$/, '') + '...'; }
  const of = (list, field) => kids(el, list).map((k) => txt(k, field)), obj = txt(el, 'object'), by = flowSome(of('filters', 'field')), sets = flowSome(of('inputAssignments', 'field')), ref = flowWords(txt(el, 'inputReference'));
  if (tag === 'recordLookups') return `Finds ${txt(el, 'getFirstRecordOnly') === 'false' ? 'all' : 'the first'} ${obj} record${txt(el, 'getFirstRecordOnly') === 'false' ? 's' : ''}${by ? ` by ${by}` : ''}.`;
  if (tag === 'recordCreates') return sets ? `Fills in ${sets}.` : ref ? `Saves the records in ${ref}.` : 'Creates the record.';
  if (tag === 'recordUpdates') return sets ? `Sets ${sets}${by ? ` where ${by} match${/,| and /.test(by) ? '' : 'es'}` : ''}.` : ref ? `Saves the changes in ${ref}.` : '';
  if (tag === 'recordDeletes') return ref ? `Deletes the records in ${ref}.` : by ? `Deletes the records found by ${by}.` : '';
  if (tag === 'decisions') { const on = flowSome(kids(el, 'rules').flatMap((r) => kids(r, 'conditions').map((c) => txt(c, 'leftValueReference')))); return on ? `Checks ${on}.` : `Chooses between ${flowSome(of('rules', 'label'), 4)}.`; }
  if (tag === 'assignments' && flowPrompt(el)) { const v = kids(el, 'assignmentItems').map((a) => { const k = child(a, 'value'); return k && k.children[0] ? (k.children[0].text || '').trim() : ''; }).filter(Boolean).join(' ').replace(/\{!([^}]*)\}/g, '[$1]').replace(/\s+/g, ' '); return v ? `Adds to the prompt: ${v.length > 78 ? v.slice(0, 75).replace(/\s+\S*$/, '') + '...' : v}` : 'Adds text to the prompt.'; }
  if (tag === 'assignments') { const on = flowSome(of('assignmentItems', 'assignToReference')); return on ? `Sets the value of ${on}.` : ''; }
  if (tag === 'loops') return txt(el, 'collectionReference') ? `Goes through each record in ${flowWords(txt(el, 'collectionReference'))}.` : '';
  if (tag === 'screens') { const on = flowSome(kids(el, 'fields').filter((f) => txt(f, 'fieldType') !== 'DisplayText').map((f) => txt(f, 'fieldText').replace(/<[^>]*>/g, '') || txt(f, 'name'))); const says = kids(el, 'fields').map((f) => txt(f, 'fieldText')).join(' ').replace(/<[^>]*>|&[a-z]+;/g, ' ').replace(/\s+/g, ' ').replace(/\{!([^}]*)\}/g, '[$1]').trim(); return on ? `Asks for ${on}.` : says ? `Shows: ${says.length > 85 ? says.slice(0, 82).replace(/\s+\S*$/, '') + '...' : says}` : ''; }
  if (tag === 'actionCalls' || tag === 'subflows') { const on = flowSome(of(tag === 'subflows' ? 'inputAssignments' : 'inputParameters', 'name')); return on ? `Runs with ${on}.` : tag === 'subflows' ? 'Runs another flow, then continues here.' : 'Runs the action, then continues here.'; }
  if (tag === 'customErrors') { const m = txt(kids(el, 'customErrorMessages')[0] || el, 'errorMessage'); return m && m.length <= 90 ? `Shows "${flowWords(m)}"` : ''; }
  if (tag === 'orchestratedStages') { const on = flowSome(of('stageSteps', 'label')); return on ? `Steps: ${on}.` : ''; }
  if (tag === 'collectionProcessors') return txt(el, 'collectionReference') ? `Works on ${flowWords(txt(el, 'collectionReference'))}.` : '';
  return '';
}
export function flowFromMetadata(xmlText, { title = null, note = () => {} } = {}) {
  const doc = parseXml(xmlText);
  const flow = doc.children.find((c) => c.tag === 'Flow');
  if (!flow) throw new Error('not a Flow metadata file: no <Flow> root element');
  const nodes = [], edges = [];
  const target = (n, tag) => { const c = n && child(n, tag); return c ? txt(c, 'targetReference') : ''; };
  for (const [tag, def] of Object.entries(FLOW_ELEMENTS)) {
    for (const el of kids(flow, tag)) {
      const name = txt(el, 'name');
      if (!name) continue;
      const label = txt(el, 'label') || name;
      const node = { id: name, kind: def.kind, element: def.element, label };
      if (def.sub && def.kind !== 'gateway') node.sub = tag === 'actionCalls' ? flowAction(el) : tag === 'subflows' ? `Subflow: ${txt(el, 'flowName')}` : /^record/.test(tag) && txt(el, 'object') ? `${def.sub}: ${txt(el, 'object')}` : def.sub;
      const detail = flowDoes(tag, el); if (detail) node.detail = detail;
      const subtype = FLOW_SUBTYPES[txt(el, 'elementSubtype')] || (tag === 'waits' ? 'Wait for Conditions' : '');
      if (subtype) node.sub = subtype;
      if (tag === 'assignments' && flowPrompt(el)) Object.assign(node, { element: 'prompt', sub: 'Add Prompt Instructions' });
      if (tag === 'actionCalls' && txt(el, 'actionType') === 'apex') node.element = 'apex';
      if (tag === 'decisions') { const says = kids(el, 'rules').map((r) => { const t = flowTests(kids(r, 'conditions'), txt(r, 'conditionLogic'), 'leftValueReference', 'rightValue'); return t && `${txt(r, 'label') || txt(r, 'name')}: ${t}`; }).filter(Boolean); if (says.length) node.note = says.join('. ') + '.'; }
      if (/^record(Lookups|Updates|Deletes)$/.test(tag) && kids(el, 'filters').length) node.note = `Where ${flowTests(kids(el, 'filters'), txt(el, 'filterLogic'), 'field', 'value')}.`;
      if (tag === 'collectionProcessors' && /sort/i.test(txt(el, 'collectionProcessorType'))) Object.assign(node, { element: 'sort', sub: 'Collection Sort' });
      nodes.push(node);
      if (tag === 'decisions') {
        for (const rule of kids(el, 'rules')) { const t = target(rule, 'connector'); if (t) edges.push({ from: name, to: t, label: txt(rule, 'label') || txt(rule, 'name') }); }
        const dt = target(el, 'defaultConnector'); if (dt) edges.push({ from: name, to: dt, label: txt(el, 'defaultConnectorLabel') || 'Default Outcome' });
      } else if (tag === 'loops') {
        const nx = target(el, 'nextValueConnector'); if (nx) edges.push({ from: name, to: nx, label: 'For Each' });
        const dn = target(el, 'noMoreValuesConnector'); if (dn) edges.push({ from: name, to: dn, label: 'After Last' });
      } else if (tag === 'waits') {
        for (const ev of kids(el, 'waitEvents')) { const t = target(ev, 'connector'); if (t) edges.push({ from: name, to: t, label: txt(ev, 'label') }); }
        const dt = target(el, 'defaultConnector'); if (dt) edges.push({ from: name, to: dt, label: txt(el, 'defaultConnectorLabel') || 'Default Path' });
      } else { const t = target(el, 'connector'); if (t) edges.push({ from: name, to: t }); }
      const ft = target(el, 'faultConnector'); if (ft) edges.push({ from: name, to: ft, label: 'Fault', kind: 'exception' });
    }
  }
  // an element this version does not know yet is still drawn, under its own name, with every path that leaves it
  for (const el of flow.children) {
    const name = txt(el, 'name');
    if (FLOW_ELEMENTS[el.tag] || !name || !child(el, 'locationX')) continue;
    const kind = el.tag.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/s$/, '').replace(/^./, (c) => c.toUpperCase());
    nodes.push(Object.assign({ id: name, kind: 'system', element: 'action', label: txt(el, 'label') || name, sub: kind }, txt(el, 'description') ? { detail: flowDoes(el.tag, el) } : {}));
    const seen = (n, says) => { for (const c of n.children) if (/connector$/i.test(c.tag)) { const t = txt(c, 'targetReference'), bad = /^fault/i.test(c.tag); if (t) edges.push({ from: name, to: t, label: bad ? 'Fault' : says, ...(bad ? { kind: 'exception' } : {}) }); } else if (c.children.length) seen(c, txt(c, 'label') || says); };
    seen(el, '');
    note(`"${node0(el, name)}" is a ${kind} element, which has no picture of its own yet: check what it does in Salesforce Help and write its "sub" and "detail"`);
  }
  // the Start element: the kind of flow and what starts it, in the words of Flow Builder
  const start = child(flow, 'start'), pt = txt(flow, 'processType');
  let name = FLOW_TYPES[pt] || (pt ? pt.replace(/([a-z])([A-Z])/g, '$1 $2') : 'Flow'), trigger = name;
  const settings = {};
  if (start) {
    const obj = txt(start, 'object'), tt = txt(start, 'triggerType'), rt = txt(start, 'recordTriggerType'), sch = child(start, 'schedule'), record = /^Record/.test(tt), conditions = kids(start, 'filters').length,
    by = FLOW_BY[tt] || (tt ? tt.replace(/([a-z])([A-Z])/g, '$1 $2') : sch && 'Schedule');
    if (by) name = `${by}-Triggered ${pt === 'Orchestrator' ? 'Orchestration' : pt === 'ApprovalWorkflow' ? 'Flow Approval Process' : pt === 'PromptFlow' ? 'Prompt Flow' : 'Flow'}`;
    if (tt && !FLOW_BY[tt]) note(`trigger type ${tt} is not known here: check its name and start settings in Salesforce Help`);
    const cap = kids(start, 'capabilityTypes')[0];
    if (cap) { settings['Prompt Template Type'] = txt(cap, 'capabilityName').replace(/^.*:\/\//, '').replace(/([a-z])([A-Z])/g, '$1 $2'); const ins = kids(cap, 'inputs').map((i) => txt(i, 'name')).filter(Boolean); if (ins.length) settings.Inputs = flowSome(ins); }
    if (obj) settings[tt === 'PlatformEvent' ? 'Platform Event' : 'Object'] = obj;
    if (txt(start, 'segment')) settings.Segment = txt(start, 'segment');
    if (record || (tt === 'DataCloudDataChange' && FLOW_ON[rt])) settings.Trigger = FLOW_ON[tt === 'RecordBeforeDelete' ? 'Delete' : rt] || rt || tt;
    if (sch) { settings['Start Date'] = txt(sch, 'startDate'); settings['Start Time'] = txt(sch, 'startTime').replace(/^(\d\d:\d\d).*$/, '$1'); }
    if (txt(sch || start, 'frequency')) settings.Frequency = txt(sch || start, 'frequency');
    if (obj && (conditions || txt(start, 'filterFormula'))) settings.Conditions = conditions ? String(conditions) : 'Formula';
    if (FLOW_WHEN[tt] && pt === 'AutoLaunchedFlow') settings['Optimize for'] = FLOW_WHEN[tt];
    for (const [k, v] of Object.entries(settings)) if (!v) delete settings[k];
    trigger = [obj && `${name} on ${obj}`, settings.Trigger && settings.Trigger.toLowerCase()].filter(Boolean).join(', ') || name;
    const t = target(start, 'connector'); if (t) edges.push(Object.assign({ from: '__start', to: t }, record && !/^(Orchestrator|ApprovalWorkflow)$/.test(pt) ? { label: 'Run Immediately' } : {}));
    for (const sp of kids(start, 'scheduledPaths')) { const st = target(sp, 'connector'); if (st) edges.push({ from: '__start', to: st, label: txt(sp, 'label') || (txt(sp, 'pathType') === 'AsyncAfterCommit' ? 'Run Asynchronously' : 'Scheduled Path') }); }
  } else {
    const se = txt(flow, 'startElementReference');
    if (se) edges.push({ from: '__start', to: se });
  }
  // what the caller passes in and gets back, for a flow that something else runs
  if (!start || !txt(start, 'triggerType')) for (const [k, flag] of [['Inputs', 'isInput'], ['Outputs', 'isOutput']]) { const v = kids(flow, 'variables').filter((x) => txt(x, flag) === 'true').map((x) => txt(x, 'name')); if (v.length) settings[k] = flowSome(v, 2); }
  const entry = start && kids(start, 'filters').length ? `Runs when ${flowTests(kids(start, 'filters'), txt(start, 'filterLogic'), 'field', 'value')}${txt(start, 'doesRequireRecordChangedToMeetCriteria') === 'true' ? ', only when a change makes the record meet this' : ''}.` : '';
  nodes.unshift(Object.assign({ id: '__start', kind: 'start', element: 'start', label: name, sub: 'Start' }, Object.keys(settings).length ? { settings } : {}, entry ? { note: entry } : {}));
  const ids = new Set(nodes.map((n) => n.id));
  const clean = edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  const hasOut = new Set(clean.map((e) => e.from));
  let ends = 0;
  for (const n of [...nodes]) if (!hasOut.has(n.id) && n.kind !== 'start') { if (ends++ === 0) nodes.push({ id: '__end', kind: 'end', element: 'end', label: 'End' }); clean.push({ from: n.id, to: '__end' }); }
  const label = txt(flow, 'label') || 'Flow', count = nodes.length - 1 - (ends ? 1 : 0);
  return { type: 'flow-logic', illustrative: false, title: title || label, subtitle: `${trigger}: ${count} element${count === 1 ? '' : 's'}, generated from Flow metadata`, direction: 'TB', nodes, edges: clean };
}

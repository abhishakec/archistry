// tables.mjs — golden card-tables + notated relationships.
// Powers: data-model (Salesforce ERD notation) and class-diagram (UML, for Apex).
import { Diagram, finishPage, h, small, snap10, clamp, textWidth, resolveIcon, GOLDEN, LOOK, zoneBox, zoneLine, tileValue, wash } from '../dsl.mjs';

const MONO = GOLDEN.mono, SANS = GOLDEN.sans;
const up4 = (v) => Math.ceil(v / 4 - 1e-9) * 4;

const ENTITY_KINDS = {
  standard: { kind: 'salesforce', label: 'Standard object' },
  custom: { kind: 'engagement', label: 'Custom object' },
  external: { kind: 'external', label: 'External object / system' },
  data: { kind: 'data', label: 'Data 360 object (DLO / DMO)' },
  dmo: { kind: 'data', label: 'Data 360 object (DLO / DMO)' },
  dlo: { kind: 'data', label: 'Data 360 object (DLO / DMO)' },
  bigobject: { kind: 'analytics', label: 'Big object / platform event / metadata type' },
  event: { kind: 'analytics', label: 'Big object / platform event / metadata type' },
  metadata: { kind: 'analytics', label: 'Big object / platform event / metadata type' },
  managed: { kind: 'integration', label: 'Managed package object' },
  junction: { kind: 'engagement', label: 'Custom object' },
  interface: { kind: 'purple', label: 'Interface' },
  abstract: { kind: 'analytics', label: 'Abstract class' },
  class: { kind: 'salesforce', label: 'Class' },
  test: { kind: 'success', label: 'Test class' },
  trigger: { kind: 'warning', label: 'Trigger' },
  enum: { kind: 'external', label: 'Enum' },
};
// Salesforce data-model notation: crow's foot on the many (child) end; diamond on the parent of a master-detail.
const REL = {
  lookup: { style: { startArrow: 'ERzeroToMany', startFill: '0', endArrow: 'ERzeroToOne', endFill: '0' }, label: 'Lookup (optional parent)' },
  'required-lookup': { style: { startArrow: 'ERzeroToMany', startFill: '0', endArrow: 'ERmandOne', endFill: '0' }, label: 'Required lookup' },
  'master-detail': { style: { startArrow: 'ERzeroToMany', startFill: '0', endArrow: 'diamond', endFill: '0' }, label: 'Master-detail (parent-child)' },
  'many-to-many': { style: { startArrow: 'ERzeroToMany', startFill: '0', endArrow: 'ERzeroToMany', endFill: '0' }, label: 'Many-to-many' },
  'one-to-one': { style: { startArrow: 'ERmandOne', startFill: '0', endArrow: 'ERmandOne', endFill: '0' }, label: 'One-to-one' },
  external: { style: { startArrow: 'ERzeroToMany', startFill: '0', endArrow: 'ERzeroToOne', endFill: '0', dashed: '1', dashPattern: '6 4' }, label: 'External / indirect lookup' },
  hierarchy: { style: { startArrow: 'ERzeroToMany', startFill: '0', endArrow: 'ERzeroToOne', endFill: '0' }, label: 'Lookup (optional parent)' },
  // UML
  extends: { style: { endArrow: 'block', endFill: '0', startArrow: 'none' }, label: 'Extends' },
  implements: { style: { endArrow: 'block', endFill: '0', startArrow: 'none', dashed: '1', dashPattern: '6 4' }, label: 'Implements' },
  uses: { style: { endArrow: 'open', startArrow: 'none', dashed: '1', dashPattern: '6 4' }, label: 'Uses / depends on' },
  association: { style: { endArrow: 'open', startArrow: 'none' }, label: 'Association' },
  composition: { style: { startArrow: 'diamond', startFill: '1', endArrow: 'open' }, label: 'Composition (owns)' },
  aggregation: { style: { startArrow: 'diamond', startFill: '0', endArrow: 'open' }, label: 'Aggregation' },
};
const REL_ALIAS = { md: 'master-detail', masterdetail: 'master-detail', lk: 'lookup', 'm:n': 'many-to-many', junction: 'many-to-many', '1:1': 'one-to-one', required: 'required-lookup', dependency: 'uses', inherits: 'extends', realizes: 'implements', 'external-lookup': 'external', 'indirect-lookup': 'external', self: 'hierarchy' };

// Salesforce data-model notation (architect.salesforce.com, Data Model Notation):
// "#" marks a field in the logical unique key, "•" any other attribute.
// Entity styling: focus-cloud colour = comes with the cloud in focus; white + dark border = another
// licence, not extended; light grey + dark border = another licence, extended by the focus cloud;
// no border = virtual (external API / Salesforce Connect); dashed = record type; dotted = virtual subtype.
const LICENSE = {
  focus: null,
  other: { head: '#ffffff', stroke: '#032d60', label: 'Object from another licence (not extended)' },
  extended: { head: '#e5e5e5', stroke: '#032d60', label: 'Object from another licence, extended here' },
};
const LICENSE_ALIAS = { platform: 'other', 'other-license': 'other', 'other-licence': 'other', extends: 'extended', extend: 'extended' };
const MODELED = {
  object: null,
  'record-type': { style: { dashed: '1', dashPattern: '6 4' }, label: 'Modelled as a record type' },
  virtual: { style: { strokeColor: 'none' }, label: 'Virtual entity (external API / Salesforce Connect)' },
  'virtual-subtype': { style: { dashed: '1', dashPattern: '1 3' }, label: 'Virtual subtype (no record type or object)' },
};
const MODELED_ALIAS = { recordtype: 'record-type', 'record type': 'record-type', rt: 'record-type', external: 'virtual', connect: 'virtual', subtype: 'virtual-subtype' };

// Field rows are those of the data-cloud-mapping tables (user, 2026-12-28): 24px high, a thin divider after every field but the last.
const MONO_SZ = 10, TYPE_SZ = 10, ROW_H = 24, BODY_END = 12, SEP = '#e6e4e1', HEAD_ICON = LOOK.icon;
const STD_ICON = (api) => { const r = resolveIcon('standard/' + String(api).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()); return r ? r.key : null; };

// Row model: { mark, markType: 'key' | 'dot' | 'vis' | '', name, type, req, bold }
function fieldRow(f, isClass) {
  if (typeof f === 'string') {
    const m = f.match(/^([#+*~•-])\s*(.*)$/);
    let mark = m ? m[1] : (isClass ? '' : '•');
    if (!isClass && mark !== '#') mark = '•';
    const body = m ? m[2] : f;
    const parts = body.split(/\s*:\s*/);
    return { mark, markType: isClass ? (mark ? 'vis' : '') : mark === '#' ? 'key' : 'dot', name: parts[0], type: parts.slice(1).join(': '), bold: mark === '#' && !isClass };
  }
  const key = f.key === true || ['pk', 'ext', 'id', 'key', 'unique'].includes(String(f.key || '').toLowerCase());
  if (isClass) return { mark: f.visibility === 'private' ? '-' : f.visibility === 'protected' ? '#' : '+', markType: 'vis', name: f.name, type: f.type || '' };
  return { mark: key ? '#' : '•', markType: key ? 'key' : 'dot', name: f.name, type: f.type || '', req: !!f.required, bold: key };
}

// Golden label placement: sentence case, no background; 6px above a horizontal segment, 8px beside a vertical one.
function liftLabel(d, ed, cells) {
  if (!ed.value || !ed.geo.points || !ed.geo.points.length) return;
  const src = [...cells.values()].find((c) => c.id === ed.source), tgt = [...cells.values()].find((c) => c.id === ed.target);
  if (!src || !tgt) return;
  const st = ed.style, a = d.abs(src), b = d.abs(tgt);
  const at = (c, fx, fy, dx = 0, dy = 0) => ({ x: c.x + c.w * fx + dx, y: c.y + c.h * fy + dy });
  const pts = [at(a, st.exitX, st.exitY, st.exitDx, st.exitDy), ...ed.geo.points, at(b, st.entryX, st.entryY, st.entryDx, st.entryDy)];
  if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return;
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.abs(pts[i + 1].x - pts[i].x) + Math.abs(pts[i + 1].y - pts[i].y); segs.push({ p: pts[i], q: pts[i + 1], l }); total += l; }
  const lw = textWidth(String(ed.value).replace(/&[a-z]+;/g, 'x'), 9, false, SANS);
  // the label sits mid-way along the longest straight run that holds it (a horizontal run if one fits, else a vertical one),
  // so it never lands on a bend or on a corner of a table
  const isH = (s) => Math.abs(s.q.x - s.p.x) >= Math.abs(s.q.y - s.p.y);
  const fits = (s) => (isH(s) ? s.l >= lw + 16 : s.l >= 30);
  let start = 0;
  const ranked = segs.map((s) => { const r = { s, start }; start += s.l; return r; })
    .sort((a, b) => (fits(b.s) - fits(a.s)) || (isH(b.s) - isH(a.s)) || (b.s.l - a.s.l));
  const pick = ranked[0];
  if (!pick || !(total > 0)) return;
  ed.geo.x = (2 * (pick.start + pick.s.l / 2)) / total - 1;
  const horizontal = isH(pick.s);
  ed.geo.offset = horizontal ? { x: 0, y: -10 } : { x: Math.round(lw / 2) + 8, y: 0 };
}

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const isClass = spec.type === 'class-diagram' || spec.mode === 'class';
  const ents = (spec.entities || spec.classes || []).map((e) => (typeof e === 'string' ? { id: e, label: e } : Object.assign({}, e)));
  if (!ents.length) throw new Error(isClass ? 'a class diagram needs "classes": [{ id, fields, methods }]' : 'a data model needs "entities": [{ id, label, fields }]');
  const maxFields = spec.maxFields || 12;
  const byId = new Map();
  const kindsSeen = new Map();
  const modsSeen = new Map();
  for (const e of ents) {
    e.id = e.id || e.api || e.label;
    if (!e.label) e.label = e.id;
    if (byId.has(e.id)) throw new Error(`two ${isClass ? 'classes' : 'entities'} have the id "${e.id}": give each its own id, or merge them`);
    byId.set(e.id, e);
    let kind = String(e.kind || (isClass ? 'class' : (/__c$/.test(e.api || e.id) ? 'custom' : /__x$/.test(e.api || e.id) ? 'external' : /__(dlm|dll)$/.test(e.api || e.id) ? 'data' : /__(e|mdt|b)$/.test(e.api || e.id) ? 'bigobject' : 'standard'))).toLowerCase();
    if (!ENTITY_KINDS[kind]) kind = isClass ? 'class' : 'standard';
    e._ek = ENTITY_KINDS[kind];
    if (!isClass) {
      const lk = String(e.license || e.licence || 'focus').toLowerCase();
      e._lic = LICENSE[LICENSE_ALIAS[lk] || lk] || null;
      const mk = String(e.modeled || e.modelled || 'object').toLowerCase();
      e._mod = MODELED[MODELED_ALIAS[mk] || mk] || null;
      if (e.license && !(LICENSE_ALIAS[lk] || lk in LICENSE)) d.warnings.push(`unknown license "${e.license}" on ${e.id}: use focus, other or extended`);
      if (e.modeled && !(MODELED_ALIAS[mk] || mk in MODELED)) d.warnings.push(`unknown modeled "${e.modeled}" on ${e.id}: use object, record-type, virtual or virtual-subtype`);
    }
    if (e._lic) kindsSeen.set(e._lic.label, e._lic); else kindsSeen.set(e._ek.label, e._ek.kind);
    if (e._mod) modsSeen.set(e._mod.label, e._mod.style);
    // header + body rows
    e._api = e.api && e.api !== e.label ? e.api : null;
    e._stereo = e.stereotype || (isClass && ['interface', 'abstract', 'enum', 'trigger', 'test'].includes(kind) ? kind : null);
    const fields = (e.fields || []).slice(0, maxFields);
    const hidden = (e.fields || []).length - fields.length + (e.more || 0);
    e._rows = fields.map((f) => fieldRow(f, isClass));
    if (hidden > 0) e._rows.push({ mark: '', markType: '', name: '… +' + hidden + ' more', type: '', muted: true });
    e._methods = isClass && e.methods && e.methods.length ? e.methods.slice(0, maxFields).map((m) => fieldRow(typeof m === 'string' ? m : Object.assign({}, m, { name: m.name + (/\)$/.test(m.name) ? '' : '()') }), true)) : [];
    const autoIcon = isClass ? 'standard/apex' : (kind === 'custom' || kind === 'junction') ? 'standard/custom' : kind === 'standard' ? STD_ICON(e.api || e.id) : null;
    e._icon = (e.icon ? resolveIcon(e.icon) : null) || (autoIcon ? resolveIcon(autoIcon) : null);
    const rowW = (r) => (r.markType ? 16 : 0) + textWidth(r.name, MONO_SZ, !!r.bold, MONO) + (r.type ? 14 + textWidth(r.type, TYPE_SZ, false, SANS) : 0) + (r.req ? 20 : 0);
    const bodyW = Math.max(0, ...[...e._rows, ...e._methods].map(rowW)) + 24;
    const titleW = textWidth(e.label, LOOK.title, true, SANS) * 1.04 + (e._icon ? HEAD_ICON + 20 : 14) + 14;
    const subT = e._stereo ? '«' + e._stereo + '»' : e._api;
    const subW = (subT ? textWidth(subT, LOOK.detail, false, SANS) : 0) + (e._icon ? HEAD_ICON + 20 : 14) + 14;
    e._w = clamp(up4(Math.max(titleW, subW, bodyW)), 160, Math.max(340, Math.min(720, up4(Math.max(titleW, bodyW))))); // a name never wraps, so a long one may pass 340
    e._hh = subT ? 56 : 48;
    const n = e._rows.length + e._methods.length;
    e._bh = n ? n * ROW_H + BODY_END : 0;
    e._h = e._hh + (e._bh || 6);
  }
  // one width for every table; the height follows its rows
  const tableW = Math.max(...ents.map((e) => e._w));
  for (const e of ents) e._w = tableW;
  const rels = (spec.relationships || spec.relations || []).map((r) => Object.assign({}, r)).filter((r) => {
    if (!byId.has(r.from) || !byId.has(r.to)) { d.warnings.push(`relationship skipped - unknown entity: ${r.from} -> ${r.to}`); return false; }
    const t = String(r.type || (isClass ? 'association' : 'lookup')).toLowerCase();
    r._t = REL[t] ? t : (REL_ALIAS[t] && REL[REL_ALIAS[t]] ? REL_ALIAS[t] : (isClass ? 'association' : 'lookup'));
    return true;
  });

  // ---- placement
  const labelNeed = Math.max(0, ...rels.map((r) => (r.label ? textWidth(r.label, 9) + 44 : 0)));
  const gapX = up4(Math.max(spec.gapX || 96, labelNeed)), gapY = spec.gapY || 72;
  const place = new Map();
  const groups = [...new Set(ents.map((e) => e.group).filter(Boolean))];
  const explicit = ents.every((e) => e.row !== undefined && e.col !== undefined);
  const zoneFrames = [];
  if (explicit) {
    const colW = [], rowH = [];
    for (const e of ents) { colW[e.col] = Math.max(colW[e.col] || 0, e._w); rowH[e.row] = Math.max(rowH[e.row] || 0, e._h); }
    const colX = [], rowY = [];
    let acc = 0;
    for (let i = 0; i < colW.length; i++) { colX[i] = acc; acc += (colW[i] || 0) + (colW[i] ? gapX : 0); }
    acc = 0;
    for (let i = 0; i < rowH.length; i++) { rowY[i] = acc; acc += (rowH[i] || 0) + (rowH[i] ? gapY : 0); }
    for (const e of ents) place.set(e.id, { x: colX[e.col] + snap10((colW[e.col] - e._w) / 2), y: rowY[e.row] });
  } else if (groups.length > 1) {
    // one soft zone per domain
    let x = 0;
    const order = [...groups, null];
    for (const g of order) {
      const members = ents.filter((e) => (e.group || null) === g);
      if (!members.length) continue;
      const cols = members.length > (spec.groupRows || 4) ? 2 : 1;
      const colW = [0, 0];
      members.forEach((e, i) => { colW[i % cols] = Math.max(colW[i % cols], e._w); });
      const ys = [50, 50];
      const inner = 56;
      members.forEach((e, i) => { const c = i % cols; place.set(e.id, { x: x + 24 + (c ? colW[0] + inner : 0) + snap10((colW[c] - e._w) / 2), y: ys[c] }); ys[c] += e._h + 48; });
      const w = 48 + colW[0] + (cols > 1 ? inner + colW[1] : 0), hh = Math.max(ys[0], ys[1]) - 24;
      if (g) zoneFrames.push({ label: g, x, y: 0, w: Math.max(w, up4(textWidth(String(g), LOOK.title, true, SANS) + 40)), h: hh });
      x += w + gapX;
    }
    const maxH = Math.max(...zoneFrames.map((z) => z.h), 0);
    for (const z of zoneFrames) z.h = maxH;
  } else {
    // layered: parents above children
    const parents = new Map(ents.map((e) => [e.id, []])), children = new Map(ents.map((e) => [e.id, []]));
    for (const r of rels) {
      if (r.from === r.to) continue;
      const up = ['composition', 'aggregation'].includes(r._t) ? r.from : r.to, down = up === r.to ? r.from : r.to;
      if (r._t === 'many-to-many' || r._t === 'one-to-one' || r._t === 'association' || r._t === 'uses') { parents.get(r.to).push(r.from); children.get(r.from).push(r.to); continue; }
      parents.get(down).push(up); children.get(up).push(down);
    }
    const level = new Map(), state = new Map();
    const visit = (id) => {
      if (state.get(id) === 2) return level.get(id);
      if (state.get(id) === 1) return 0;
      state.set(id, 1);
      let l = 0;
      for (const p of parents.get(id)) l = Math.max(l, visit(p) + 1);
      state.set(id, 2); level.set(id, l);
      return l;
    };
    for (const e of ents) visit(e.id);
    const maxRow = spec.maxPerRow || 4;
    let rows = [];
    for (const e of ents) { const l = level.get(e.id); (rows[l] = rows[l] || []).push(e); }
    rows = rows.filter(Boolean);
    // split over-wide rows
    const split = [];
    for (const r of rows) for (let i = 0; i < r.length; i += maxRow) split.push(r.slice(i, i + maxRow));
    rows = split;
    const xOf = new Map();
    const cellW = Math.max(...ents.map((e) => e._w)) + gapX;
    rows.forEach((r) => r.forEach((e, i) => xOf.set(e.id, i)));
    for (let sweep = 0; sweep < 4; sweep++) {
      const seq = sweep % 2 === 0 ? rows : rows.slice().reverse();
      for (const r of seq) {
        const bary = new Map();
        for (const e of r) { const nb = [...parents.get(e.id), ...children.get(e.id)].filter((n) => xOf.has(n) && !r.some((x) => x.id === n)); bary.set(e.id, nb.length ? nb.reduce((s, n) => s + xOf.get(n), 0) / nb.length : xOf.get(e.id)); }
        r.sort((a, b) => bary.get(a.id) - bary.get(b.id));
        const widest = Math.max(...rows.map((x) => x.length));
        const off = (widest - r.length) / 2;
        r.forEach((e, i) => xOf.set(e.id, i + off));
      }
    }
    let y = 0;
    for (const r of rows) {
      const rh = Math.max(...r.map((e) => e._h));
      for (const e of r) place.set(e.id, { x: snap10(xOf.get(e.id) * cellW + (cellW - gapX - e._w) / 2), y });
      y += rh + gapY;
    }
  }

  // ---- draw
  const zk = d.kind('external', false);
  for (const z of zoneFrames) {
    zoneBox(d, 'domain_' + z.label, z.x, z.y, z.w, z.h, z.label, zk.fill, zoneLine(zk.strong || zk.stroke), { strokeWidth: 1 });
    d.soft.push({ x: z.x, y: z.y, w: Math.min(z.w, 200), h: 34, cost: 14 });
  }
  const part = (extra) => Object.assign({ fillColor: 'none', strokeColor: 'none', part: '1', whiteSpace: undefined, spacingLeft: 0, spacingRight: 0 }, extra);
  const cells = new Map();
  for (const e of ents) {
    const p = place.get(e.id);
    const k = d.kind(e._ek.kind, false), strong = k.strong || k.stroke;
    const stroke = e._lic ? e._lic.stroke : strong, headFill = e._lic ? e._lic.head : wash(strong), ruleC = e._lic ? '#c9c7c5' : k.stroke;
    const cell = d.node({ id: d.uid(e.id), x: p.x, y: p.y, w: e._w, h: e._h, value: '', style: Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: stroke, strokeWidth: LOOK.stroke, container: '1', collapsible: '0', recursiveResize: '0', sfdTbl: isClass ? 'class' : 'data', sfdRh: String(ROW_H) }, e._mod ? e._mod.style : {}), link: e.link, tooltip: e.description || e.tooltip });
    // header: soft wash of the kind with the icon beside the title
    d.node({ id: d.uid(e.id + '_head'), x: 1, y: 1, w: e._w - 2, h: e._hh - 1, value: '', parent: cell.id, connectable: '0', style: part({ rounded: '1', arcSize: LOOK.cardArc - 1, absoluteArcSize: '1', fillColor: headFill, sfdTint: '1', sfdTp: 'head' }) });
    const half = Math.round(e._hh / 2);
    d.node({ id: d.uid(e.id + '_head_sq'), x: 1, y: half, w: e._w - 2, h: e._hh - half, value: '', parent: cell.id, connectable: '0', style: part({ fillColor: headFill, sfdTint: '1', sfdTp: 'square' }) });
    d.node({ id: d.uid(e.id + '_rule'), x: 1, y: e._hh, w: e._w - 2, h: 1, value: '', parent: cell.id, connectable: '0', style: part({ fillColor: ruleC, sfdTp: 'rule' }) });
    const sub = e._stereo ? '«' + e._stereo + '»' : e._api;
    const tx = e._icon ? 10 + HEAD_ICON + 10 : 14;
    if (e._icon) d.icon(e._icon.key, 10, Math.round((e._hh - HEAD_ICON) / 2), HEAD_ICON, cell.id);
    d.node({ id: d.uid(e.id + '_title'), x: tx, y: 0, w: e._w - tx - 8, h: e._hh, value: tileValue({ label: e.label, sub: sub || '' }), parent: cell.id, connectable: '0', style: part({ fontFamily: SANS, fontSize: LOOK.title, fontColor: d.ink.text, align: 'left', verticalAlign: 'middle', sfdTp: 'title' }) });
    // field rows: mono (allowed exception: code identifiers), type in the secondary colour, key and required markers as tiny chips
    let ry = e._hh;
    const drawRows = (rows, sec) => {
      for (const [ri, r] of rows.entries()) {
        const own = (fld) => ({ sfdRow: sec + (ri + 1), sfdFld: fld }); // the HTML editor lists the rows by these marks
        let nx = 12;
        if (ri < rows.length - 1) d.node({ id: d.uid(e.id + '_line'), x: 1, y: ry, w: e._w - 2, h: ROW_H, value: '', parent: cell.id, connectable: '0', style: part({ shape: 'partialRectangle', top: '0', left: '0', right: '0', bottom: '1', strokeColor: SEP, strokeWidth: 0.8, ...own('line') }) });
        if (r.markType === 'key') d.node({ id: d.uid(e.id + '_key'), x: 10, y: ry + (ROW_H - 11) / 2, w: 11, h: 11, value: '<b>#</b>', parent: cell.id, connectable: '0', style: part({ rounded: '1', arcSize: 2, absoluteArcSize: '1', fillColor: k.fill, strokeColor: strong, strokeWidth: 0.8, fontFamily: SANS, fontSize: 9, fontColor: d.ink.text, align: 'center', verticalAlign: 'middle', ...own('mark') }) });
        else if (r.markType) d.node({ id: d.uid(e.id + '_mk'), x: 10, y: ry, w: 11, h: ROW_H, value: h(r.mark), parent: cell.id, connectable: '0', style: part({ fontFamily: SANS, fontSize: 9, fontColor: d.ink.sub, align: 'center', verticalAlign: 'middle', ...own('mark') }) });
        if (r.markType) nx = 26;
        const nw = Math.ceil(textWidth(r.name, MONO_SZ, !!r.bold, MONO)) + 4;
        d.node({ id: d.uid(e.id + '_f'), x: nx, y: ry, w: nw, h: ROW_H, value: r.bold ? `<b>${h(r.name)}</b>` : h(r.name), parent: cell.id, connectable: '0', style: part({ fontFamily: MONO, fontSize: MONO_SZ, fontColor: r.muted ? d.ink.sub : d.ink.text, align: 'left', verticalAlign: 'middle', ...own(r.muted ? 'more' : 'name') }) });
        if (r.type) { const tx2 = nx + nw + 6; d.node({ id: d.uid(e.id + '_t'), x: tx2, y: ry, w: Math.max(20, e._w - tx2 - (r.req ? 24 : 10)), h: ROW_H, value: small(h(r.type), d.ink.sub, TYPE_SZ), parent: cell.id, connectable: '0', style: part({ fontFamily: SANS, fontSize: TYPE_SZ, fontColor: d.ink.sub, align: 'left', verticalAlign: 'middle', ...own('type') }) }); }
        if (r.req) { const dk = d.kind('danger', false); d.node({ id: d.uid(e.id + '_req'), x: e._w - 22, y: ry + (ROW_H - 10) / 2, w: 12, h: 10, value: '<b>*</b>', parent: cell.id, connectable: '0', style: part({ rounded: '1', arcSize: 2, absoluteArcSize: '1', fillColor: dk.fill, strokeColor: dk.strong, strokeWidth: 0.8, fontFamily: SANS, fontSize: 9, fontColor: dk.strong, align: 'center', verticalAlign: 'middle', ...own('req') }) }); }
        ry += ROW_H;
      }
    };
    drawRows(e._rows, 'f');
    if (e._methods.length) {
      if (e._rows.length) { d.node({ id: d.uid(e.id + '_sep'), x: 1, y: ry, w: e._w - 2, h: 1, value: '', parent: cell.id, connectable: '0', style: part({ shape: 'partialRectangle', top: '1', left: '0', right: '0', bottom: '0', strokeColor: ruleC, strokeWidth: 1, sfdTp: 'sep' }) }); }
      drawRows(e._methods, 'm');
    }
    cells.set(e.id, cell);
  }
  const relSeen = new Map();
  const links = rels.map((r) => {
    relSeen.set(REL[r._t].label, REL[r._t].style);
    const st = Object.assign({ strokeColor: d.ink.line, strokeWidth: 1.2, startSize: 8, endSize: 8, fontSize: 9, fontColor: d.ink.sub, labelBackgroundColor: 'none' }, REL[r._t].style);
    return { from: cells.get(r.from).id, to: cells.get(r.to).id, label: r.label ? h(r.label) : '', style: st, tooltip: r.note };
  });
  if (links.length) {
    const made = d.routeEdges(links, [...cells.values()], { bendCost: 18, exact: true, slide: 80 });
    for (const ed of made) liftLabel(d, ed, cells);
  }
  for (const [label, kind] of kindsSeen) {
    const sw = typeof kind === 'object' ? { fillColor: kind.head, strokeColor: kind.stroke } : (() => { const k = d.palette.resolve(kind); return { fillColor: wash(k.strong || k.stroke), sfdTint: '1', strokeColor: k.strong || k.stroke }; })();
    d.legendExtra.push({ swatch: { style: Object.assign({ strokeWidth: 1.2 }, sw) }, label });
  }
  for (const [label, style] of modsSeen) d.legendExtra.push({ swatch: { style: Object.assign({ fillColor: '#ffffff', strokeColor: d.ink.text, strokeWidth: 1.2 }, style, style.strokeColor === 'none' ? { fillColor: '#e5e5e5' } : {}) }, label });
  for (const [label, style] of relSeen) d.legendExtra.push({ line: 'x', style: Object.assign({ startSize: 6, endSize: 6 }, style), label });
  if (!isClass && ents.some((e) => (e.fields || []).length)) {
    d.legendExtra.push({ swatch: { text: '#', style: { fillColor: '#ffffff', strokeColor: d.ink.border, fontColor: d.ink.text } }, label: 'Logical unique key / external ID' });
    d.legendExtra.push({ swatch: { text: '•', style: { fillColor: '#ffffff', strokeColor: d.ink.border, fontColor: d.ink.text } }, label: 'Other attribute' });
  }
  return [finishPage(d)];
}

// report.mjs: a local bug report for the maintainers. Nothing is sent. Names from the diagram are taken out of the
// messages unless the user asks for the spec to be included.
import { clean } from './lessons.mjs';

// values of the spec, and keys that are the user's own names (a column "Sales Rep"), not field names of the spec language
const strings = (v, out = new Set()) => {
  if (typeof v === 'string') { for (const s of [v, ...v.split('\n')]) if (s.trim()) out.add(s.trim()); } else if (Array.isArray(v)) v.forEach((x) => strings(x, out)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (/^[A-Z]|[^A-Za-z]/.test(k)) out.add(k); strings(x, out); }
  return out;
};
// the places where a message names something of the spec without quotes
const AFTER = /(not found(?: or invalid JSON)?|unknown (?:id|bar id|field|endpoint|entity|participant|screen)|left out): .+$/;
/** Takes everything that comes from the spec out of a message: quoted names, "a -> b" pairs, ids and any text of the spec.
 * A plain lower-case word ("user", "from") is only taken out where a message names an id, so the tool's own words stay. */
export function redactor(spec, keep = []) {
  const words = [...strings(spec)].filter((s) => !keep.includes(s) && !/^[a-z]+$/.test(s) && !/^\d{1,3}$/.test(s)).sort((a, b) => b.length - a.length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (msg) => {
    let t = String(msg).replace(/"([^"\n]*)"/g, (m, s) => (keep.includes(s) ? m : '"..."')).replace(AFTER, '$1: ...');
    t = t.replace(/^(the click path |no (?:straight line|clean route|route) for )?\S.*? -> .*?(?=: |;| runs through | starts at |$)/, (m, lead) => (lead || '') + '... -> ...');
    t = t.replace(/ runs through [^":]+(?=: )/, ' runs through ...').replace(/\(for example [^)]*\)/g, '(for example ...)').replace(/longest wait \(.*\);/, 'longest wait (...);').replace(/" on \S+: use /, '" on ...: use ');
    for (const w of words) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, 'gu'), '...');
    return t;
  };
}
export function reportText({ version, type, asked, issue, spec, includeSpec, stats, findings = [], notes = [], error, keep = [] }) {
  const hide = includeSpec || spec === undefined ? (s) => s : redactor(spec, keep);
  const line = (s) => clean(s).replace(/`/g, "'");
  const rows = findings.map((f) => `- ${f.level} ${f.code}: ${line(hide(f.message))}`).concat(notes.map((n) => `- NOTE ${line(hide(n))}`));
  const shown = [...new Set(rows)];
  const out = [
    '# Archistry bug report', '',
    `- Archistry: ${version}`, `- Node.js: ${process.versions.node}`, `- System: ${process.platform} ${process.arch}`,
    `- Diagram type: ${type || (asked ? `not known ("${includeSpec ? line(asked) : '...'}")` : 'not known')}`,
    ...(stats && stats.length ? [`- Size: ${stats.map((s, i) => `page ${i + 1}: ${s.nodes} boxes, ${s.edges} connectors, ${s.crossings} crossings`).join('; ')}`] : []), '',
    '## What is wrong', '', issue ? String(issue).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim() : '(describe what you expected and what you got)', '',
    '## What the tool found', '', ...(error ? [`- ERROR ${line(hide(error))}`] : []), ...(shown.length ? shown.slice(0, 40) : error ? [] : ['- nothing: the build is clean']), ...(shown.length > 40 ? [`- and ${shown.length - 40} more`] : []), '',
  ];
  if (includeSpec && spec !== undefined) { const text = JSON.stringify(spec, null, 2), fence = '`'.repeat(Math.max(3, ...(text.match(/`+/g) || []).map((m) => m.length + 1))); out.push('## Spec', '', fence + 'json', text, fence, ''); } else out.push('The spec is not in this report. Add --include-spec if its content may be shared.', '');
  return out.join('\n');
}

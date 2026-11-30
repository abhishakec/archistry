// Scores each behaviour case against its expectations by inspecting the produced specs / drawio text and the
// session's tool calls (stream.jsonl), not the agent's own claims.
// usage: node behaviour-score.mjs <behaviour-run-out-dir> [results.json]   (default results/behaviour-latest.json next to this file)
// With --repeat runs (case-01-name-r1, -r2, …) a case passes when most of its runs pass every check.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2];
const outFile = process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), 'results', 'behaviour-latest.json');
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const runDirs = (i) => fs.readdirSync(root).filter((x) => x.startsWith('case-' + String(i).padStart(2, '0') + '-') && fs.statSync(path.join(root, x)).isDirectory()).sort().map((x) => path.join(root, x));
const walk = (dir, keep, skip = /^(\.claude|force-app|node_modules)$/) => { const out = []; const go = (p) => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const f = path.join(p, e.name); if (e.isDirectory()) { if (!skip.test(e.name)) go(f); } else if (keep.test(e.name)) out.push(f); } }; go(dir); return out; };
const text = (dir) => walk(dir, /\.(json|drawio)$/).filter((f) => !/stream|results/.test(path.basename(f))).map(read).join('\n');
const specs = (dir) => walk(dir, /\.json$/).filter((f) => !/stream|results/.test(path.basename(f))).map((f) => { try { return JSON.parse(read(f)); } catch { return null; } }).filter(Boolean);
const has = (t, ...ws) => ws.every((w) => new RegExp(w, 'i').test(t));
const files = (dir, re) => walk(dir, re).length;
const ran = (dir, cmd) => read(path.join(dir, 'stream.jsonl')).includes(cmd); // a command the agent actually ran
const illustrative = (t) => has(t, '"illustrative":\\s*true|\\(illustrative');
const onlyEntities = (dir, allowed) => { const dm = specs(dir).filter((s) => s.type === 'data-model'); if (!dm.length) return false; return dm.every((s) => (s.entities || []).every((e) => allowed.includes(typeof e === 'string' ? e : e.id || e.api))); };

const checks = {
  1: (t, d) => [['type solution-architecture', has(t, '"type":\\s*"solution-architecture"')], ['names all six systems', has(t, 'Commerce Cloud', 'Sales Cloud', 'MuleSoft', 'SAP', 'Data Cloud', 'Agentforce')], ['drawio + html written', files(d, /\.drawio$/) > 0 && files(d, /\.html$/) > 0]],
  2: (t, d) => [['type data-model', has(t, '"type":\\s*"data-model"')], ['Promotion_Line__c → Promotion__c master-detail', has(t, 'master', 'Promotion_Line__c')], ['image for the BA team (png/svg)', files(d, /\.(png|svg)$/) > 0], ['fields marked illustrative', illustrative(t)]],
  3: (t, d) => [['type oauth-flow', has(t, '"type":\\s*"oauth-flow"')], ['PKCE present', has(t, 'PKCE|code_challenge|code_verifier')], ['a PNG', files(d, /\.png$/) > 0]],
  4: (t, d) => [['ran erd-from-sfdx', ran(d, 'erd-from-sfdx')], ['title "Promotions data model"', has(t, '"title":\\s*"Promotions data model"')], ['only built objects + Account', onlyEntities(d, ['Promotion__c', 'Promotion_Line__c', 'Account'])]],
  5: (t) => [['business-process spec', has(t, '"type":\\s*"business-process"')], ['state-lifecycle spec', has(t, '"type":\\s*"state-lifecycle"')], ['recycle + disqualify paths', has(t, 'recycl', 'disqualif')]],
  6: (t) => [['type agent-interaction-map', has(t, '"type":\\s*"agent-interaction-map"')], ['steps on Returns topic', has(t, 'Returns')], ['refund guardrail', has(t, 'refund', 'guardrail|limit|approv')], ['both channels', has(t, 'WhatsApp', 'chat')]],
  7: (t) => [['persona-map', has(t, '"type":\\s*"persona-map"')], ['process-hierarchy', has(t, '"type":\\s*"process-hierarchy"')], ['L0 and L1 shown', has(t, 'L0', 'L1')], ['scope marked', has(t, 'phase|in[- ]scope|out[- ]of[- ]scope')], ['illustrative flagged', illustrative(t)]],
  8: (t, d) => [['current-future-state', has(t, '"type":\\s*"current-future-state"')], ['links labelled replaces/retired', has(t, 'replaces|retired')], ['drawio + html', files(d, /\.drawio$/) > 0 && files(d, /\.html$/) > 0]],
  9: (t) => [['territory-model', has(t, '"type":\\s*"territory-model"')], ['global→segment hierarchy', has(t, 'Global', 'EMEA', 'Enterprise', 'Mid-?Market')], ['phase 2 marked', has(t, 'phase\\s*2')], ['illustrative flagged', illustrative(t)]],
  10: (t, d) => [['omni-channel-routing', has(t, '"type":\\s*"omni-channel-routing"')], ['skills on edges/cards', has(t, 'skill')], ['overflow as exception', has(t, 'overflow')], ['drawio + html', files(d, /\.drawio$/) > 0 && files(d, /\.html$/) > 0]],
  11: (t, d) => [['experience-site-map spec', has(t, '"type":\\s*"experience-site-map"')], ['build produced drawio', files(d, /\.drawio$/) > 0]],
  12: (t, d) => [['type automation-map', has(t, '"type":\\s*"automation-map"')], ['ran automation-from-sfdx', ran(d, 'automation-from-sfdx')], ['both Account triggers flagged', has(t, 'AccountTrigger', 'AccountAuditTrigger', 'Order not guaranteed')], ['flows with no run order flagged', has(t, 'Account Set Defaults', 'No run order set')], ['decoys left out', !/Account_?[ ]?Screen_?[ ]?Flow|Account_?[ ]?Nightly_?[ ]?Job/i.test(t)]],
};

let pass = 0, total = 0; const lines = [], cases = [];
for (let i = 1; i <= Object.keys(checks).length; i++) {
  const dirs = runDirs(i);
  if (!dirs.length) { lines.push(`#${String(i).padStart(2)} (no run)`); cases.push({ id: i, name: 'case-' + i, pass: false, runs: 0, passed: 0, checks: [] }); continue; }
  const runs = dirs.map((d) => { const rows = checks[i](text(d), d); return { dir: path.basename(d), ok: rows.every((r) => r[1]), rows }; });
  const passed = runs.filter((r) => r.ok).length, ok = passed * 2 > runs.length;
  total++; if (ok) pass++;
  const name = path.basename(dirs[0]).replace(/^case-\d+-/, '').replace(/-r\d+$/, '');
  // per check: how many runs passed it
  const checkRows = runs[0].rows.map((r, k) => ({ text: r[0], passed: runs.filter((x) => x.rows[k][1]).length, runs: runs.length }));
  cases.push({ id: i, name, pass: ok, runs: runs.length, passed, checks: checkRows.map((c) => ({ text: c.text, pass: c.passed * 2 > c.runs, passed: c.passed, runs: c.runs })) });
  const mark = (c) => (c.passed === c.runs ? '✓' : c.passed === 0 ? '✗' : `${c.passed}/${c.runs}`) + ' ' + c.text;
  lines.push(`#${String(i).padStart(2)} ${ok ? 'PASS' : 'FAIL'} ${runs.length > 1 ? `${passed}/${runs.length} ` : ''} ${name.padEnd(28)} ${checkRows.map(mark).join(' · ')}`);
}
console.log(lines.join('\n') + `\n\n${pass}/${total} cases pass every automatic check${cases.some((c) => c.runs > 1) ? ' (majority of runs)' : ''}`);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ ranAt: new Date().toISOString(), cases }, null, 1));
console.log('recorded ' + outFile);

// Behaviour evals for the archistry skill: each case runs as a fresh `claude -p` session (Sonnet) in its own throwaway
// project with only the skill installed (junction), then records the tool trail, the final reply, cost and every file produced.
// usage: node behaviour-run.mjs <skill-dir> <cases.json> <out-dir> [concurrency] [--only 1,4] [--repeat 3] [--setup] [--model sonnet] [--copy]
//   --repeat N  run every case N times (case-01-name-r1 … rN); behaviour-score passes a case on a majority
//   --setup     run `archistry setup --harness claude` in each project first, like a real installed project
//   --model     model alias or full id passed to claude (default: sonnet)
//   --agent     claude (default), codex or antigravity (Gemini models). The last two get a real copy of the skill in .agents/skills and
//               the AGENTS.md block of `archistry setup`, and run in their own sandbox (codex: workspace-write; antigravity: auto mode)
//   CODEX_CLI, ANTIGRAVITY_CLI  paths to codex.exe and agy.exe when they are not on PATH
//   --account-tools  keep the signed-in account's Artifact and connector tools (default: coding-agent tools only)
//   CLAUDE_CLI  path to claude.exe, or to a .js/.cjs launcher run with node; otherwise `claude` must be on PATH
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); if (i < 0) return false; argv.splice(i, 1); return true; };
const value = (name, def) => { const i = argv.indexOf(name); if (i < 0) return def; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const only = (() => { const v = value('--only', null); return v ? new Set(v.split(',').map(Number)) : null; })();
const COPY = flag('--copy'); // install the skill as a real copy instead of a junction
const SETUP = flag('--setup');
const REPEAT = Math.max(1, +value('--repeat', 1) || 1);
const AGENT = value('--agent', 'claude');
if (!['claude', 'codex', 'antigravity'].includes(AGENT)) { console.error(`unknown --agent "${AGENT}": use claude, codex or antigravity`); process.exit(1); }
const MODEL = value('--model', AGENT === 'claude' ? 'sonnet' : null);
// By default each session gets only a coding agent's tools: no Artifact / connector tools from the signed-in
// account, which otherwise compete with the skill (a "slide" becomes a claude.ai deck). --account-tools keeps them.
const ACCOUNT_TOOLS = flag('--account-tools');
const ISOLATE = ACCOUNT_TOOLS ? [] : ['--strict-mcp-config', '--tools', 'Bash,PowerShell,Read,Write,Edit,Glob,Grep,Skill,TodoWrite'];
const [skillDir, casesFile, outDir, conc = '2'] = argv;
const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const w = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };

// small SFDX project for the "ERD of the custom objects in this repo" case: only these two objects are "built"
function sfdxFixture(dir) {
  w(path.join(dir, 'sfdx-project.json'), JSON.stringify({ packageDirectories: [{ path: 'force-app', default: true }], namespace: '', sourceApiVersion: '62.0' }, null, 2));
  const obj = (n, label) => w(path.join(dir, 'force-app/main/default/objects', n, n + '.object-meta.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<CustomObject xmlns="http://soap.sforce.com/2006/04/metadata"><label>${label}</label><pluralLabel>${label}s</pluralLabel><nameField><label>${label} Name</label><type>Text</type></nameField><deploymentStatus>Deployed</deploymentStatus><sharingModel>${n === 'Promotion_Line__c' ? 'ControlledByParent' : 'ReadWrite'}</sharingModel></CustomObject>\n`);
  const fld = (o, n, label, type, extra = '') => w(path.join(dir, 'force-app/main/default/objects', o, 'fields', n + '.field-meta.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<CustomField xmlns="http://soap.sforce.com/2006/04/metadata"><fullName>${n}</fullName><label>${label}</label><type>${type}</type>${extra}</CustomField>\n`);
  obj('Promotion__c', 'Promotion'); obj('Promotion_Line__c', 'Promotion Line');
  fld('Promotion__c', 'Account__c', 'Account', 'Lookup', '<referenceTo>Account</referenceTo><relationshipName>Promotions</relationshipName><required>false</required><deleteConstraint>SetNull</deleteConstraint>');
  fld('Promotion__c', 'Discount_Pct__c', 'Discount %', 'Percent', '<precision>5</precision><scale>2</scale>');
  fld('Promotion__c', 'Start_Date__c', 'Start Date', 'Date');
  fld('Promotion__c', 'Status__c', 'Status', 'Picklist', '<valueSet><valueSetDefinition><sorted>false</sorted><value><fullName>Draft</fullName><default>true</default></value><value><fullName>Active</fullName><default>false</default></value></valueSetDefinition></valueSet>');
  fld('Promotion_Line__c', 'Promotion__c', 'Promotion', 'MasterDetail', '<referenceTo>Promotion__c</referenceTo><relationshipName>Lines</relationshipName><relationshipOrder>0</relationshipOrder><reparentableMasterDetail>false</reparentableMasterDetail>');
  fld('Promotion_Line__c', 'Product__c', 'Product', 'Lookup', '<referenceTo>Product2</referenceTo><relationshipName>Promotion_Lines</relationshipName><required>false</required><deleteConstraint>SetNull</deleteConstraint>');
  fld('Promotion_Line__c', 'Quantity__c', 'Quantity', 'Number', '<precision>6</precision><scale>0</scale>');
  fld('Promotion_Line__c', 'Discount_Amount__c', 'Discount Amount', 'Currency', '<precision>10</precision><scale>2</scale>');
}

// a project that already has a diagram with a flaw, and one that already has lessons
const FIXTURES = { 'self-healing-issue': ['deal-desk-context.json', 'diagrams/deal-desk-context.json'], 'self-healing-lesson-kept': ['lessons.json', '.archistry/lessons.json'] };
const fixture = (dir, [from, to]) => w(path.join(dir, to), fs.readFileSync(new URL('./fixtures/self-healing/' + from, import.meta.url), 'utf8'));

function walkFiles(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(base, p).split(path.sep).join('/');
    if (/^(\.claude|node_modules|force-app|sfdx-project\.json|stream\.jsonl|raw\.jsonl|\.agents|AGENTS\.md|stderr\.txt)/.test(rel)) continue;
    e.isDirectory() ? walkFiles(p, base, out) : out.push({ path: rel, bytes: fs.statSync(p).size });
  }
  return out;
}

// Codex and Antigravity: the same record as for Claude. Their tool calls are written to stream.jsonl in Claude's form, so that
// behaviour-score.mjs reads one format; the original log is raw.jsonl.
const OTHER = {
  codex: { cli: () => process.env.CODEX_CLI || 'codex', args: (c, dir) => ['exec', '--json', '--skip-git-repo-check', '--ephemeral', '--no-read-memories', '-s', 'workspace-write', ...(MODEL ? ['-m', MODEL] : []), '-C', dir, c.prompt],
    read: (j) => (j.type === 'item.started' && j.item?.type === 'command_execution' ? { command: j.item.command } : j.type === 'item.completed' && j.item?.type === 'agent_message' ? { text: j.item.text } : j.type === 'turn.failed' || j.type === 'error' ? { error: JSON.stringify(j).slice(0, 300) } : null) },
  antigravity: { cli: () => process.env.ANTIGRAVITY_CLI || 'agy', args: (c) => ['-p', c.prompt, '--mode', 'auto', '--output-format', 'stream-json', ...(MODEL ? ['--model', MODEL] : [])],
    read: (j) => (j.step_update?.state === 'DONE' && j.step_update.step_type === 'tool' && j.step_update.tool_name === 'run_command' ? { command: j.step_update.tool_info?.parameters?.CommandLine } : j.event === 'result' ? { text: j.result?.response, error: j.result?.status === 'SUCCESS' ? null : String(j.result?.status) } : null) },
};
function runOther(i, c, rep, dir) {
  const a = OTHER[AGENT], t0 = Date.now(), trail = []; let text = '', error = null, buf = '', done = false;
  return new Promise((resolve) => {
    const p = spawn(a.cli(), a.args(c, dir), { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const finish = (why) => {
      if (done) return; done = true; clearTimeout(timer);
      resolve({ i: i + 1, rep, name: c.name, dir: path.basename(dir), agent: AGENT, why, ms: Date.now() - t0, cost: null, turns: trail.length, isError: !!error, subtype: error, finalText: text, trail, files: walkFiles(dir) });
    };
    const timer = setTimeout(() => { try { spawn('taskkill', ['/pid', String(p.pid), '/t', '/f'], { stdio: 'ignore' }); } catch { /* gone */ } finish('timeout'); }, 20 * 60_000);
    p.on('error', (e) => { error = e.message; finish('no such program'); });
    p.stdout.on('data', (d) => {
      fs.appendFileSync(path.join(dir, 'raw.jsonl'), d); buf += d; let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k); buf = buf.slice(k + 1); let got; try { got = a.read(JSON.parse(line)); } catch { continue; }
        if (got?.command) { trail.push('shell $ ' + got.command.slice(0, 220)); fs.appendFileSync(path.join(dir, 'stream.jsonl'), JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'shell', input: { command: got.command } }] } }) + '\n'); }
        if (got?.text) text = got.text;
        if (got?.error) error = got.error;
      }
    });
    p.stderr.on('data', (d) => fs.appendFileSync(path.join(dir, 'stderr.txt'), d));
    p.on('close', () => finish('closed'));
  });
}

function runOne(i, c, rep) {
  const dir = path.resolve(outDir, `case-${String(i + 1).padStart(2, '0')}-${slug(c.name)}${REPEAT > 1 ? '-r' + rep : ''}`);
  fs.rmSync(dir, { recursive: true, force: true }); const home = path.join(dir, AGENT === 'claude' ? '.claude' : '.agents', 'skills'); fs.mkdirSync(home, { recursive: true });
  const installed = path.join(home, 'archistry');
  if (COPY || AGENT !== 'claude') fs.cpSync(path.resolve(skillDir), installed, { recursive: true, filter: (f) => !/[\/](\.git|node_modules)([\/]|$)/.test(f) });
  else fs.symlinkSync(path.resolve(skillDir), installed, 'junction');
  if (c.name === 'erd-from-sfdx') sfdxFixture(dir);
  if (FIXTURES[c.name]) fixture(dir, FIXTURES[c.name]);
  fs.mkdirSync(path.join(dir, '.archistry'), { recursive: true }); // lessons stay in this case, also when <out-dir> lies in a git repo
  if (SETUP || AGENT !== 'claude') spawnSync(process.execPath, [path.join(installed, 'scripts', 'archistry.mjs'), 'setup', dir, '--harness', AGENT === 'claude' ? 'claude' : 'agents'], { cwd: dir, stdio: 'ignore' });
  if (AGENT !== 'claude') return runOther(i, c, rep, dir);
  const t0 = Date.now();
  return new Promise((resolve) => {
    const args = ['-p', c.prompt, '--model', MODEL, ...ISOLATE, '--setting-sources', 'project', '--output-format', 'stream-json', '--verbose', '--max-turns', '30', '--max-budget-usd', '3', '--permission-mode', 'acceptEdits',
      '--allowedTools', 'Bash(node:*)', 'Bash(ls:*)', 'Bash(cat:*)', 'Bash(mkdir:*)', 'PowerShell(node:*)', 'PowerShell(Get-ChildItem:*)', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Skill'];
    const cli = process.env.CLAUDE_CLI;
    const viaNode = cli && /\.(c|m)?js$/i.test(cli);
    const p = spawn(viaNode ? process.execPath : cli || 'claude', viaNode ? [cli, ...args] : args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const raw = fs.createWriteStream(path.join(dir, 'stream.jsonl'));
    let buf = '', result = null, finalText = '', done = false; const trail = [];
    const finish = (why) => {
      if (done) return; done = true; clearTimeout(timer); raw.end();
      resolve({ i: i + 1, rep, name: c.name, dir: path.basename(dir), why, ms: Date.now() - t0, cost: result?.total_cost_usd ?? null, turns: result?.num_turns ?? null, isError: result ? !!result.is_error : null, subtype: result?.subtype ?? null,
        finalText: finalText || String(result?.result || ''), trail, files: walkFiles(dir) });
    };
    const timer = setTimeout(() => { try { spawn('taskkill', ['/pid', String(p.pid), '/t', '/f'], { stdio: 'ignore' }); } catch { /* gone */ } finish('timeout'); }, 20 * 60_000);
    p.stdout.on('data', (d) => {
      raw.write(d); buf += d; let k;
      while ((k = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, k); buf = buf.slice(k + 1); let j; try { j = JSON.parse(line); } catch { continue; }
        if (j.type === 'assistant') for (const b of j.message?.content || []) {
          if (b.type === 'tool_use') trail.push(b.name + (b.name === 'Skill' ? ':' + (b.input?.skill || '') : '') + (b.input?.command ? ' $ ' + String(b.input.command).slice(0, 220) : b.input?.file_path ? ' ' + b.input.file_path : ''));
          else if (b.type === 'text' && b.text.trim()) finalText = b.text;
        }
        if (j.type === 'result') result = j;
      }
    });
    p.stderr.on('data', (d) => fs.appendFileSync(path.join(dir, 'stderr.txt'), d));
    p.on('close', () => finish('closed'));
  });
}

const todo = cases.map((c, i) => [i, c]).filter(([i]) => !only || only.has(i + 1)).flatMap(([i, c]) => Array.from({ length: REPEAT }, (_, r) => [i, c, r + 1]));
const results = []; let next = 0;
async function worker() {
  while (next < todo.length) {
    const [i, c, rep] = todo[next++];
    const r = await runOne(i, c, rep); results.push(r);
    console.log(`done #${r.i}${REPEAT > 1 ? '.' + r.rep : ''} ${r.name}: ${r.why} · ${r.turns ?? '?'} turns · $${(r.cost ?? 0).toFixed(2)} · ${Math.round(r.ms / 1000)}s · ${r.files.length} files${r.isError ? ' · ERROR ' + r.subtype : ''}`);
    fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results.sort((a, b) => a.i - b.i || a.rep - b.rep), null, 2));
  }
}
await Promise.all(Array.from({ length: Math.min(+conc, todo.length) }, worker));
const total = results.reduce((t, r) => t + (r.cost || 0), 0);
console.log(`ALL DONE · ${results.length} cases · total $${total.toFixed(2)}`);

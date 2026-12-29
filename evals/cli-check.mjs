// Checks of the command line that need no agent and no browser: lessons, reports, setup blocks, odd files and folders,
// exit codes. Everything happens in a temporary folder outside the skill.
// usage: node evals/cli-check.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(skill, 'scripts', 'archistry.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archistry-cli-'));
let passed = 0; const failed = [];
const ok = (name, cond, more) => { if (cond) passed++; else { failed.push(name); console.log(`FAILED  ${name}${more === undefined ? '' : `\n        ${String(more).trim().slice(0, 400)}`}`); } };
const folder = (name, git = true) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); if (git) fs.mkdirSync(path.join(d, '.git'), { recursive: true }); return d; };
const run = (cwd, args, input, bin = cli) => { const r = spawnSync(process.execPath, [bin, ...args], { cwd, input, encoding: 'utf8' }); return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr }; };
const put = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); return f; };
const get = (f) => fs.readFileSync(f, 'utf8');
const store = (p) => JSON.parse(get(path.join(p, '.archistry', 'lessons.json')));

const clean = { type: 'raci', title: 'Release roles', subtitle: 'Who does what in the release.', illustrative: false, columns: ['Lead', 'Admin'], rows: [{ label: 'Plan', cells: ['A', 'R'] }] };
const flawed = { type: 'system-context', title: 'Zebra Portal', subtitle: 'What is around the portal.', illustrative: false, zones: [{ id: 'z', label: 'Zone' }], cards: [{ id: 'one', zone: 'z', col: 0, row: 0, label: 'Zebra Billing', icon: 'generic/database' }, { id: 'two', zone: 'z', col: 1, row: 0, label: 'Two', icon: 'generic/database' }], links: [{ from: 'one', to: 'two', label: 'Feed' }, { from: 'one', to: 'zebra_id' }] };

/* ---- lessons */
{
  const p = folder('lessons'), sub = path.join(p, 'docs', 'deep'); fs.mkdirSync(sub, { recursive: true });
  put(path.join(p, 'raci.json'), JSON.stringify(clean)); put(path.join(p, 'ctx.json'), JSON.stringify(flawed));
  const before = run(p, ['build', 'raci.json']), initBefore = run(p, ['init', 'raci']);
  ok('no lessons file: build prints no LESSON or NEXT', before.code === 0 && !/LESSON|NEXT/.test(before.all), before.all);
  ok('no lessons file: init has an empty error stream', initBefore.err === '', initBefore.err);
  ok('no lessons file: --json has no lessons and no next', (() => { const j = JSON.parse(run(p, ['build', 'raci.json', '--json']).out); return !('lessons' in j) && !('next' in j); })());
  ok('nothing is created without learn', !fs.existsSync(path.join(p, '.archistry')));

  const a = run(sub, ['learn', 'Keep it to\nthree\u0007 columns', '--type', 'responsibility-matrix', '--issue', 'Too wide', '--by', 'user']);
  ok('learn writes to the git root, from a subfolder', a.code === 0 && fs.existsSync(path.join(p, '.archistry', 'lessons.json')) && !fs.existsSync(path.join(sub, '.archistry')), a.all);
  const l = store(p).lessons[0];
  ok('learn: one clean line, canonical type, who and why', l.text === 'Keep it to three columns' && l.type === 'raci' && l.by === 'user' && l.issue === 'Too wide', JSON.stringify(l));
  run(p, ['learn', 'KEEP it to three columns', '--type', 'raci']);
  ok('learn: a duplicate is counted', store(p).lessons.length === 1 && store(p).lessons[0].count === 2);
  run(p, ['learn', 'Write Partner, not Reseller', '--all-types']);
  ok('learn: all types', store(p).lessons[1].type === null);
  const bad = run(p, ['learn', 'x', '--type', 'racy']);
  ok('learn: unknown type is an error with close matches', bad.code !== 0 && /unknown type "racy"/.test(bad.err) && /raci/.test(bad.err), bad.err);
  ok('learn: 300 characters fit, 301 do not', run(p, ['learn', 'é'.repeat(300), '--type', 'roadmap']).code === 0 && run(p, ['learn', 'é'.repeat(301), '--type', 'roadmap']).code !== 0);
  ok('learn: empty text, wrong --by, --type with --all-types', [['learn'], ['learn', '  '], ['learn', 'x', '--by', 'me'], ['learn', 'x', '--type', 'raci', '--all-types']].every((x) => run(p, x).code !== 0));
  const left = fs.readdirSync(path.join(p, '.archistry'));
  ok('learn leaves only lessons.json', left.length === 1, left);

  const init = run(p, ['init', 'raci']);
  ok('init: lessons on the error stream, pure JSON on stdout', init.out === initBefore.out && /LESSON {2}Keep it to three columns/.test(init.err) && /Partner/.test(init.err), init.err);
  const b = run(p, ['build', 'raci.json']), lines = b.out.split('\n');
  ok('build: same result line and exit code, lessons after it, no NEXT', b.code === before.code && lines[0] === before.out.split('\n')[0] && /^LESSON {2}/.test(lines[1]) && !/NEXT/.test(b.all), b.out);
  ok('build: without the lesson lines the output is as before', lines.filter((x) => !/^LESSON/.test(x)).join('\n') === before.out);
  ok('build --json: a lessons list', JSON.parse(run(p, ['build', 'raci.json', '--json']).out).lessons.length === 2);
  for (let i = 0; i < 6; i++) run(p, ['learn', 'rule ' + i, '--type', 'raci']);
  ok('build prints at most five lessons', run(p, ['build', 'raci.json']).out.match(/^LESSON/gm).length === 5);
  const f = run(p, ['build', 'ctx.json']);
  ok('a build with a flaw ends with NEXT', f.code === 0 && /\nNEXT {2}fix the spec and rebuild; when it is solved run: archistry learn "<what to do next time>" --type system-context\s*$/.test(f.out), f.all);
  ok('a build with a flaw: next in --json', /archistry learn/.test(JSON.parse(run(p, ['build', 'ctx.json', '--json']).out).next));

  const list = run(p, ['lessons', '--type', 'raci', '--json']);
  ok('lessons --json', JSON.parse(list.out).every((x) => !x.type || x.type === 'raci'), list.out);
  ok('lessons --remove', run(p, ['lessons', '--remove', 'L1']).code === 0 && !store(p).lessons.some((x) => x.id === 'L1') && run(p, ['lessons', '--remove', 'L1']).code !== 0);
  run(p, ['learn', 'after a removal', '--type', 'raci']);
  ok('an id is never used twice', new Set(store(p).lessons.map((x) => x.id)).size === store(p).lessons.length && !store(p).lessons.some((x) => x.id === 'L1'));
}
{
  const p = folder('corrupt'), file = put(path.join(p, '.archistry', 'lessons.json'), '{ "lessons": [ oops'); put(path.join(p, 'raci.json'), JSON.stringify(clean));
  const b = run(p, ['build', 'raci.json']), l = run(p, ['learn', 'x', '--type', 'raci']), s = run(p, ['lessons']);
  ok('a broken lessons file never stops a build', b.code === 0 && /^OK/.test(b.out) && /lessons\.json cannot be used/.test(b.err), b.all);
  ok('a broken lessons file is an error for learn and lessons, and stays as it is', l.code !== 0 && s.code !== 0 && get(file) === '{ "lessons": [ oops' && !/\n\s+at /.test(l.err), l.err);
}
{
  const p = folder('no-git', false); run(p, ['learn', 'x y', '--type', 'raci']);
  ok('without git the file is in the current folder', fs.existsSync(path.join(p, '.archistry', 'lessons.json')));
  const r = run(path.join(skill, 'evals'), ['learn', 'x', '--type', 'raci']);
  ok('learn refuses inside the skill', r.code !== 0 && /skill folder/.test(r.err) && !fs.existsSync(path.join(skill, '.archistry')) && !fs.existsSync(path.join(skill, 'evals', '.archistry')), r.all);
}
{
  const p = folder('parallel');
  await Promise.all([1, 2, 3, 4].map((n) => new Promise((done) => spawn(process.execPath, [cli, 'learn', 'from agent ' + n, '--type', 'raci'], { cwd: p }).on('close', done))));
  ok('four agents learn at once', store(p).lessons.length === 4 && new Set(store(p).lessons.map((x) => x.id)).size === 4, JSON.stringify(store(p)));
}

/* ---- report */
{
  const p = folder('report'); put(path.join(p, 'ctx.json'), JSON.stringify(flawed));
  const r = run(p, ['report', 'ctx.json', '--issue', 'A line is missing', '-o', 'out/r.md']), t = fs.existsSync(path.join(p, 'out/r.md')) ? get(path.join(p, 'out/r.md')) : '';
  ok('report: version, Node, system, type, findings, issue', r.code === 0 && ['Archistry: ', process.versions.node, process.platform, 'system-context', 'unknown id', 'A line is missing'].every((x) => t.includes(x)), r.all + t);
  ok('report: nothing of the spec and no path', !/zebra/i.test(t) && !t.includes(p) && !t.includes(os.homedir()), t);
  run(p, ['report', 'ctx.json', '--include-spec']);
  ok('report --include-spec', /Zebra Billing/.test(get(path.join(p, 'archistry-report.md'))));
  put(path.join(p, 'odd.json'), JSON.stringify({ type: 'raci', title: 'A', columns: ['user', 'the', 'or', 'from'], rows: [{ label: 'every', cells: ['R', 'A', 'C', 'I'] }] })); run(p, ['report', 'odd.json']);
  ok('report keeps the ordinary words of the messages', !/\.\.\./.test(get(path.join(p, 'archistry-report.md'))), get(path.join(p, 'archistry-report.md')));
  put(path.join(p, 'broken.json'), '{ "type": "raci", "title": "Zebra" "x"'); const b = run(p, ['report', 'broken.json']);
  ok('report of a file that is not JSON', b.code === 0 && /not valid JSON/.test(get(path.join(p, 'archistry-report.md'))) && !/Zebra/.test(get(path.join(p, 'archistry-report.md'))), b.all);
}

/* ---- setup */
{
  const keep = { 'one line break': '# Rules\n', 'no last line break': '# Rules', 'many line breaks': '# Rules\n\n\n\n', 'Windows line ends': '# Rules\r\n\r\nText\r\n', 'byte order mark': '\ufeff# Rules\n', 'odd spaces': '  # Rules  \n\t\n' };
  for (const [name, text] of Object.entries(keep)) {
    const p = folder('setup ' + name), f = put(path.join(p, 'AGENTS.md'), text);
    run(p, ['setup', '.', '--harness', 'agents']); const once = get(f); run(p, ['setup', '.', '--harness', 'agents']);
    ok(`setup twice is the same, ${name}`, get(f) === once && once.startsWith(text) && once.split('archistry:start').length === 2);
    fs.appendFileSync(f, 'Mine\n'); run(p, ['setup', '.', '--harness', 'agents']); run(p, ['setup', '.', '--harness', 'agents', '--remove']);
    const want = text + (/\n$/.test(text) ? '' : '\n') + 'Mine\n'; ok(`text after the block stays, ${name}`, get(f) === want, JSON.stringify(get(f)));
    fs.writeFileSync(f, text); run(p, ['setup', '.', '--harness', 'agents']); run(p, ['setup', '.', '--harness', 'agents', '--remove']);
    ok(`setup --remove gives the file back, ${name}`, get(f) === text, JSON.stringify(get(f)));
  }
  const p = folder('setup all'), r = run(p, ['setup', '.', '--harness', 'all']);
  const made = ['CLAUDE.md', '.github/copilot-instructions.md', 'AGENTS.md', 'GEMINI.md', '.cursor/rules/archistry.mdc', '.windsurf/rules/archistry.md'];
  ok('setup --harness all writes six files', r.code === 0 && made.every((f) => fs.existsSync(path.join(p, f))), r.all);
  ok('the block has the learn step and no removed names', made.every((f) => /learn "<what to do next time>"/.test(get(path.join(p, f))) && !/automation-map|automation-from-sfdx/.test(get(path.join(p, f)))));
  ok('learn has no setup tip once the project is set up', !/TIP/.test(run(p, ['learn', 'x one', '--type', 'raci']).out));
  run(p, ['setup', '.', '--harness', 'all', '--remove']);
  ok('learn gives the setup tip without a block', /TIP .*archistry setup/.test(run(p, ['learn', 'x two', '--type', 'raci']).out));
  ok('setup --remove takes out files it made', made.every((f) => !fs.existsSync(path.join(p, f))));
  const q = folder('setup agents only'); put(path.join(q, 'AGENTS.md'), '# A\n'); run(q, ['setup', '.', '--harness', 'claude']);
  ok('a project on AGENTS.md gets no CLAUDE.md, which would switch AGENTS.md off', !fs.existsSync(path.join(q, 'CLAUDE.md')) && fs.existsSync(path.join(q, '.claude/rules/archistry.md')));
  put(path.join(q, 'CLAUDE.md'), '# C\n'); run(q, ['setup', '.', '--harness', 'claude']);
  ok('the block stays in one place', !/archistry/.test(get(path.join(q, 'CLAUDE.md')))); run(q, ['setup', '.', '--harness', 'claude', '--remove']);
  ok('and is removed there', !fs.existsSync(path.join(q, '.claude/rules/archistry.md')) && get(path.join(q, 'CLAUDE.md')) === '# C\n');
  const u = folder('setup utf16'), uf = path.join(u, 'AGENTS.md'), bytes = Buffer.from('\ufeff# Rules\n', 'utf16le'); fs.writeFileSync(uf, bytes); const ur = run(u, ['setup', '.', '--harness', 'agents,gemini']);
  ok('a UTF-16 instruction file is refused and nothing is written', ur.code !== 0 && /UTF-8/.test(ur.err) && fs.readFileSync(uf).equals(bytes) && !fs.existsSync(path.join(u, 'GEMINI.md')), ur.all);
  ok('an unknown harness is an error', run(u, ['setup', '.', '--harness', 'nope']).code !== 0 && run(u, ['setup', '.', '--harness', 'constructor']).code !== 0);
}

/* ---- files, folders and exit codes */
{
  const p = folder('files é ü'), text = JSON.stringify(clean); put(path.join(p, 'raci.json'), text);
  const only = run(p, ['build', 'raci.json']);
  ok('build writes only the HTML by default', only.code === 0 && fs.existsSync(path.join(p, 'raci.html')) && !['drawio', 'png', 'jpg', 'svg'].some((x) => fs.existsSync(path.join(p, 'raci.' + x))) && !/older/.test(only.out), only.all);
  run(p, ['build', 'raci.json', '--format', 'both']); const base = get(path.join(p, 'raci.drawio'));
  ok('build names a file of an earlier build', /older .*raci\.drawio/.test(run(p, ['build', 'raci.json']).out) && JSON.parse(run(p, ['build', 'raci.json', '--json']).out).older.length === 1 && get(path.join(p, 'raci.drawio')) === base);
  run(p, ['convert', 'raci.html', '-o', 'later.drawio']); ok('the HTML gives the same draw.io file later', get(path.join(p, 'later.drawio')) === base);
  for (const [n, buf] of [['bom', Buffer.from('\ufeff' + text)], ['utf16', Buffer.from('\ufeff' + text, 'utf16le')]]) { fs.writeFileSync(path.join(p, n + '.json'), buf); const r = run(p, ['build', n + '.json', '--format', 'both']); ok(`a spec saved as ${n}`, r.code === 0 && get(path.join(p, n + '.drawio')) === base, r.all); }
  const pipe = run(p, ['build', '-', '-o', 'piped', '--format', 'both'], text);
  ok('a spec from stdin', pipe.code === 0 && get(path.join(p, 'piped.drawio')) === base, pipe.all);
  ok('validate from stdin', run(p, ['validate', '-'], text).code === 0);
  const link = path.join(tmp, 'linked-skill'); fs.symlinkSync(skill, link, 'junction');
  const j = run(p, ['build', 'raci.json', '-o', 'linked', '--format', 'both'], undefined, path.join(link, 'scripts', 'archistry.mjs'));
  ok('through a symlink or junction', j.code === 0 && get(path.join(p, 'linked.drawio')) === base, j.all);
  const wrong = { 'no such file': [1, ['build', 'none.json']], 'a folder': [1, ['build', '.']], 'not JSON': [1, ['build', '-'], '{ "type": '], 'empty input': [1, ['build', '-'], ''], 'unknown type': [2, ['build', '-'], '{"type":"racy","title":"x"}'], 'retired type': [2, ['build', '-'], '{"type":"automation-map","title":"x"}'], 'a list': [2, ['build', '-'], '[]'], 'unknown format': [1, ['build', 'raci.json', '--format', 'pdf']], 'unknown command': [1, ['biuld']], 'removed command': [1, ['automation-from-sfdx', '.']], 'init without a type': [1, ['init']] };
  for (const [n, [code, args, input]] of Object.entries(wrong)) { const r = run(p, args, input); ok(`exit code and message: ${n}`, r.code === code && /^error: |\nerror: /.test(r.err) && !/\n\s+at |TypeError|undefined/.test(r.err), `${r.code} ${r.err}`); }
  ok('a failure with --json is JSON on stdout', (() => { const r = run(p, ['build', 'none.json', '--json']); const x = JSON.parse(r.out); return x.ok === false && /no such file/.test(x.error); })());
  ok('retired type names its replacement', /flow-logic/.test(run(p, wrong['retired type'][1], wrong['retired type'][2]).err));
  ok('unknown header value gives a note', /unknown header "banner"/.test(run(p, ['build', '-', '-o', 'h'], JSON.stringify({ ...clean, header: 'banner' })).out));
  ok('no arguments and -h print the help', run(p, []).out.includes('archistry learn') && run(p, ['build', '-h']).out.includes('archistry learn'));
  const said = run(p, []).out + run(p, ['types']).out + run(p, ['doctor']).out; ok('no long dashes in help, types and doctor', !/[\u2013\u2014]/.test(said));
}

/* ---- the number of types, in total and per stage, is the same everywhere */
{
  const { TYPES, STAGES } = await import('../scripts/lib/types.mjs');
  const readme = get(path.join(skill, 'README.md')), guide = get(path.join(skill, 'SKILL.md')), pkg = JSON.parse(get(path.join(skill, 'package.json')));
  for (const s of STAGES) {
    const n = TYPES.filter((t) => t.stage === s).length;
    ok(`README counts ${n} types for ${s}`, +(readme.match(new RegExp(`\\| [^|]*\\[${s}\\]\\([^)]*\\)\\s*\\|\\s*(\\d+)\\s*\\|`)) || [])[1] === n);
    ok(`SKILL.md lists ${n} types for ${s}`, (guide.match(new RegExp(`^\\| ${s} +\\| \x60`, 'gm')) || []).length === n);
  }
  const totals = [...readme.matchAll(/\b(\d+) (?:diagram )?types\b/g)].map((m) => +m[1]);
  ok(`README says ${TYPES.length} types everywhere`, totals.length > 0 && totals.every((x) => x === TYPES.length), totals.join(' '));
  ok('SKILL.md names every type', TYPES.every((t) => guide.includes('`' + t.name + '`')));
  ok('SKILL.md, CHANGELOG and package.json have one version', guide.includes(`version: '${pkg.version.split('.').slice(0, 2).join('.')}'`) && get(path.join(skill, 'CHANGELOG.md')).includes(`## [${pkg.version}]`));
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed.length ? `FAILED  ${failed.length} of ${passed + failed.length} command line checks` : `OK  ${passed} command line checks`);
process.exitCode = failed.length ? 1 : 0;

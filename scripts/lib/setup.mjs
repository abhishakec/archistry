// setup.mjs — writes a short, managed "use Archistry for diagrams" block into a project's agent
// instruction files (CLAUDE.md, .github/copilot-instructions.md, AGENTS.md, GEMINI.md, Cursor and
// Windsurf rules), so the harness picks the skill for every diagram request in that project.
// The block sits between markers: re-running replaces it, --remove deletes it, and every other byte of the file stays.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const START = '<!-- archistry:start -->';
const END = '<!-- archistry:end -->';

// Each harness: the file it reads, how to spot it in a project, and whether the file is wholly ours.
export const HARNESSES = {
  claude: { label: 'Claude Code', file: 'CLAUDE.md', detect: ['CLAUDE.md', '.claude'] },
  copilot: { label: 'GitHub Copilot', file: '.github/copilot-instructions.md', detect: ['.github/copilot-instructions.md', '.github/skills', '.vscode'] },
  agents: { label: 'AGENTS.md (Codex, Cursor, Copilot agent, others)', file: 'AGENTS.md', detect: ['AGENTS.md', '.codex', '.agents'] },
  gemini: { label: 'Gemini CLI', file: 'GEMINI.md', detect: ['GEMINI.md', '.gemini'] },
  cursor: { label: 'Cursor', file: '.cursor/rules/archistry.mdc', own: true, detect: ['.cursor'] },
  windsurf: { label: 'Windsurf', file: '.windsurf/rules/archistry.md', own: true, detect: ['.windsurf', '.windsurfrules', '.devin'] },
};

/** Harnesses whose marker files or folders exist in the project. */
export function detectHarnesses(projectDir) {
  return Object.keys(HARNESSES).filter((k) => HARNESSES[k].detect.some((p) => fs.existsSync(path.join(projectDir, p))));
}

/** Where the block of a harness goes: { file, own }. Claude Code reads AGENTS.md only while the project has no CLAUDE.md,
 * so a project that lives on AGENTS.md gets a rule file of its own instead of a CLAUDE.md that would switch it off. */
const CLAUDE_RULE = '.claude/rules/archistry.md';
function placeOf(h, projectDir) {
  const def = HARNESSES[h], has = (p) => fs.existsSync(path.join(projectDir, p));
  if (h === 'claude') { // where the block is already, there it stays
    const at = ['CLAUDE.md', '.claude/CLAUDE.md', CLAUDE_RULE].find((p) => has(p) && fs.readFileSync(path.join(projectDir, p), 'utf8').includes(START));
    if (at) return { file: at, own: at === CLAUDE_RULE };
  }
  if (h !== 'claude' || has('CLAUDE.md')) return { file: def.file, own: !!def.own };
  if (has('.claude/CLAUDE.md')) return { file: '.claude/CLAUDE.md', own: false };
  if (has(CLAUDE_RULE) || (has('AGENTS.md') && !has('CLAUDE.local.md'))) return { file: CLAUDE_RULE, own: true };
  return { file: def.file, own: false };
}

/** True when an agent instruction file of the project already has the block, so plain requests reach the skill. */
export function isSetUp(projectDir) {
  const has = (p) => { try { return fs.readFileSync(path.join(projectDir, p), 'utf8').includes(START); } catch { return false; } };
  return [...Object.values(HARNESSES).map((h) => h.file), '.claude/CLAUDE.md', CLAUDE_RULE].some(has);
}

/** Path of the skill as the project should reference it: relative when the skill lives inside the project. */
// Instruction files get committed, so never write a user's home folder into them: a global install
// under the home folder becomes "~/...". Any other outside path is machine-specific (flagged).
export function skillRef(projectDir, skillDir) {
  const slash = (p) => p.split(path.sep).join('/');
  const rel = path.relative(projectDir, skillDir);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return { ref: slash(rel), portable: true };
  const home = os.homedir();
  const fromHome = path.relative(home, skillDir);
  if (home && fromHome && !fromHome.startsWith('..') && !path.isAbsolute(fromHome)) return { ref: '~/' + slash(fromHome), portable: true };
  return { ref: slash(skillDir), portable: false };
}

export function blockText(harness, skill) {
  const cli = `node ${skill}/scripts/archistry.mjs`;
  const lines = [
    START,
    '## Diagrams: always use the Archistry skill',
    '',
    'For any request to create, draw, diagram, map, chart or visualise something on',
    'this Salesforce project (architecture, data model / ERD, integration or OAuth',
    'sequence, process, journey, capability map, roadmap, gantt, cutover plan,',
    'fit-gap, RACI, Agentforce maps and the other Archistry types), use the',
    'Archistry skill. Do not write Mermaid, ASCII art or hand-made HTML / SVG.',
    '',
    harness === 'claude'
      ? '- Invoke the `archistry` skill first (or read `' + skill + '/SKILL.md`) and follow its workflow.'
      : `- Read \`${skill}/SKILL.md\` first and follow its workflow.`,
    `- Build every diagram from a JSON spec: \`${cli} build diagrams/<name>.json\``,
    '  (writes `.html` only; add `--format html,drawio,png` only when the user asks for those files).',
    '- Every diagram carries the Salesforce header card: a `title` and a',
    '  `subtitle` that states purpose, scope and message.',
    '- Keep specs and outputs in `diagrams/`.',
    '- When something is wrong with a diagram, fix the spec, rebuild, then record it:',
    `  \`${cli} learn "<what to do next time>" --type <type>\`.`,
    `- When you delegate diagram work, tell each subagent to read \`${skill}/SKILL.md\` first.`,
    END,
  ];
  return lines.join('\n');
}

function ownFile(harness, block) {
  if (harness === 'cursor') return `---\ndescription: Use the Archistry skill for every Salesforce diagram request\nalwaysApply: true\n---\n\n${block}\n`;
  if (harness === 'windsurf') return `---\ntrigger: always_on\n---\n\n${block}\n`;
  return block + '\n';
}

const blockRe = new RegExp(`${START}[\\s\\S]*?${END}`);
/** Finds the block with the one line break before and after it that setup added. */
function findBlock(text) {
  const m = blockRe.exec(text);
  if (!m) return null;
  let from = m.index, to = from + m[0].length;
  const inner = [from, to];
  const eol = (at) => (text.startsWith('\r\n', at) ? 2 : text[at] === '\n' ? 1 : 0);
  if (text[from - 1] === '\n') from -= text[from - 2] === '\r' ? 2 : 1;
  to += eol(to);
  return { from, to, inner };
}
const BOM = '\ufeff';

/** Plans (and unless dryRun, applies) the change for each harness. Returns [{harness, file, action}]. */
export function setupProject(projectDir, skillDir, { harnesses, remove = false, dryRun = false } = {}) {
  const { ref: skill, portable } = skillRef(projectDir, skillDir);
  const out = [];
  out.portable = portable;
  out.skill = skill;
  const odd = harnesses.find((h) => !Object.hasOwn(HARNESSES, h));
  if (odd !== undefined || !harnesses.length) throw new Error(`unknown harness "${odd || ''}": use ${Object.keys(HARNESSES).join(', ')}`);
  // plan every file first: a file that cannot be used stops the run before anything is written
  const plan = [...new Set(harnesses)].map((h) => {
    let { file: name, own } = placeOf(h, projectDir);
    const file = path.join(projectDir, name);
    const exists = fs.existsSync(file);
    const bytes = exists ? fs.readFileSync(file) : Buffer.alloc(0);
    const current = bytes.toString('utf8');
    if (exists && (current.includes('\0') || !Buffer.from(current, 'utf8').equals(bytes))) throw new Error(`${name} is not saved as UTF-8: save it as UTF-8 and run setup again`);
    const eol = /\r\n/.test(current) ? '\r\n' : '\n';
    const block = blockText(h, skill).replace(/\n/g, eol);
    const at = findBlock(current);
    let next, action;
    if (remove) {
      if (!at) return { harness: h, file, action: 'nothing to remove' };
      const left = own ? '' : current.slice(0, at.from) + (at.from > 0 && !current.slice(0, at.from).endsWith('\n') && at.to < current.length ? eol : '') + current.slice(at.to);
      return { harness: h, file, next: left, action: left === '' || left === BOM ? 'deleted' : 'block removed' };
    }
    if (own) { next = ownFile(h, block); action = !exists ? 'created' : current.replace(/\r\n/g, '\n') === next.replace(/\r\n/g, '\n') ? 'up to date' : 'updated'; }
    else if (at) { next = current.slice(0, at.inner[0]) + block + current.slice(at.inner[1]); action = next === current ? 'up to date' : 'updated'; }
    else { next = (current && current !== BOM ? current + eol : current) + block + eol; action = exists ? 'block added' : 'created'; }
    return { harness: h, file, next, action };
  });
  for (const p of plan) {
    if (!dryRun && p.next !== undefined && p.action !== 'up to date') {
      if (p.action === 'deleted') fs.unlinkSync(p.file);
      else { fs.mkdirSync(path.dirname(p.file), { recursive: true }); fs.writeFileSync(p.file, p.next); }
    }
    out.push({ harness: p.harness, file: p.file, action: p.action });
  }
  return out;
}

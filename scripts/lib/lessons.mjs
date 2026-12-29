// lessons.mjs: what a project learned about its diagrams. A flagged problem (by the user, the agent or the tool) is fixed in
// the spec, then recorded here; the next init or build of that type shows it. The file is .archistry/lessons.json in the
// user's project, never in the skill. Lessons are advice on drawing, shown as text and never run.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SKILL_ROOT } from './dsl.mjs';
import { readText } from './read-text.mjs';
import { resolveType } from './types.mjs';

export const MAX_LESSON = 300;
export const BY = ['user', 'agent', 'tool'];
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const within = (p, root) => { const r = path.relative(root, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };

/** One line, no control characters, no marks that hide or reorder text. */
export const clean = (s) => String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/ {2,}/g, ' ').trim();
const cut = (s, n) => { const a = [...clean(s)]; return a.length > n ? a.slice(0, n - 3).join('') + '...' : a.join(''); };

/** The user's project for a folder: the nearest folder with .archistry (looked for up to the git root), else the git root,
 * else the folder itself. Without a git root the home folder and the drive root do not count as a project.
 * null inside the skill: lessons belong to the project, not to the skill. */
export function projectRoot(cwd = process.cwd()) {
  const skill = real(SKILL_ROOT), home = real(os.homedir());
  if (within(real(cwd), skill)) return null;
  let git = null, own = null;
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    const top = path.dirname(d) === d;
    if (d !== path.resolve(cwd) && (top || real(d) === home) && !fs.existsSync(path.join(d, '.git'))) break;
    if (!own && fs.existsSync(path.join(d, '.archistry'))) own = d;
    if (fs.existsSync(path.join(d, '.git'))) { git = d; break; }
    if (top) break;
  }
  return own || git || path.resolve(cwd);
}
export const lessonsFile = (root) => path.join(root, '.archistry', 'lessons.json');

/** { file, lessons, next, problem }: problem is set when the file exists but cannot be used; it is never overwritten then. */
export function readLessons(cwd) {
  const root = projectRoot(cwd);
  if (!root) return { file: null, lessons: [], next: 1, problem: null };
  const file = lessonsFile(root);
  if (!fs.existsSync(file)) return { file, lessons: [], next: 1, problem: null };
  try {
    const j = JSON.parse(readText(file));
    if (!j || !Array.isArray(j.lessons)) throw new Error('no "lessons" list in it');
    // the file may be edited by hand: keep the entries that read as lessons and clean them again
    const lessons = j.lessons.filter((l) => l && typeof l === 'object' && typeof l.text === 'string' && clean(l.text)).map((l, i) => Object.assign({}, l, { id: String(l.id === undefined ? 'x' + (i + 1) : l.id), text: cut(l.text, MAX_LESSON), type: l.type ? String(l.type) : null }));
    if (lessons.length !== j.lessons.length) throw new Error('an entry without "text"');
    const top = Math.max(0, ...lessons.map((l) => +(/^L(\d+)$/.exec(l.id) || [0, 0])[1]));
    return { file, lessons, next: Math.max(top + 1, +j.next || 1), problem: null };
  } catch (e) {
    return { file, lessons: [], next: 1, problem: `${file} cannot be used (${clean(e.message).slice(0, 120)}). It was left as it is: correct the JSON, or rename the file to start again` };
  }
}

const nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// Read, change and write under a lock folder (several agents may learn at once); the write is a rename, so a reader
// sees the old file or the new one, never half of it.
function change(cwd, fn) {
  const root = projectRoot(cwd);
  if (!root) throw new Error('this is the skill folder: run the command from your project folder, so the lesson is kept with the project');
  const file = lessonsFile(root), lock = file + '.lock';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 10000) fs.rmdirSync(lock); } catch { /* gone already */ }
      if (i > 100) throw new Error(`could not get hold of ${file}: remove ${lock} if no other archistry command is running`);
      nap(50);
    }
  }
  try {
    const store = readLessons(cwd);
    if (store.problem) throw new Error(store.problem);
    const res = fn(store);
    const tmp = `${file}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, next: store.next, lessons: store.lessons }, null, 2) + '\n');
      for (let i = 0; ; i++) { try { fs.renameSync(tmp, file); break; } catch (e) { if (i > 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; nap(50); } } // Windows: another program reads the file
    } finally { fs.rmSync(tmp, { force: true }); }
    return Object.assign({ file }, res);
  } finally { try { fs.rmdirSync(lock); } catch { /* gone already */ } }
}

/** Adds a lesson; the same text for the same type is counted instead. type null = every type. */
export function addLesson({ text, type = null, issue, by = 'agent' }, cwd) {
  const t = clean(text), size = [...t].length;
  if (!t) throw new Error('the lesson is empty: say what to do next time');
  if (size > MAX_LESSON) throw new Error(`the lesson has ${size} characters, the limit is ${MAX_LESSON}: keep to one instruction`);
  if (!BY.includes(by)) throw new Error(`--by must be ${BY.join(', ')}`);
  const why = cut(issue, MAX_LESSON);
  return change(cwd, (store) => {
    const now = new Date().toISOString().slice(0, 10);
    const old = store.lessons.find((l) => (l.type || null) === type && l.text.toLowerCase() === t.toLowerCase());
    if (old) { old.count = (+old.count || 1) + 1; old.updated = now; if (why) old.issue = why; return { lesson: old, added: false }; }
    const lesson = Object.assign({ id: 'L' + store.next++, type, text: t }, why ? { issue: why } : {}, { by, count: 1, created: now, updated: now });
    store.lessons.push(lesson);
    return { lesson, added: true };
  });
}
export function removeLesson(id, cwd) {
  const want = String(id).trim().toLowerCase(), has = readLessons(cwd);
  if (has.problem) throw new Error(has.problem);
  const none = () => { throw new Error(`no lesson with the id "${clean(id)}": run "archistry lessons" for the list`); };
  if (!has.lessons.some((l) => l.id.toLowerCase() === want)) none();
  return change(cwd, (store) => { const at = store.lessons.findIndex((l) => l.id.toLowerCase() === want); if (at < 0) none(); return { lesson: store.lessons.splice(at, 1)[0] }; });
}
/** The lessons for a type, its own first, then the ones for every type; the most repeated and the newest lead. */
export function lessonsFor(type, cwd) {
  const s = readLessons(cwd);
  const own = (l) => { if (!l.type) return false; const t = resolveType(l.type); return (t ? t.name : l.type) === type; };
  const rank = (a, b) => own(b) - own(a) || (+b.count || 1) - (+a.count || 1) || String(b.updated || '').localeCompare(String(a.updated || ''), 'en');
  return { lessons: s.lessons.filter((l) => !l.type || own(l)).sort(rank), problem: s.problem };
}

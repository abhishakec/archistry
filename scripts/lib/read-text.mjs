// read-text.mjs: reads a text file the way people and agents save them. PowerShell writes UTF-16 and UTF-8 with a byte
// order mark, which JSON.parse refuses, so the encoding is taken from the first bytes.
import fs from 'node:fs';

export function decodeText(buf) {
  const [a, b, c] = buf;
  if (a === 0xef && b === 0xbb && c === 0xbf) return buf.subarray(3).toString('utf8');
  if (a === 0xff && b === 0xfe) return buf.subarray(2).toString('utf16le');
  const swap = (u) => { const s = Buffer.from(u.subarray(0, u.length - (u.length % 2))); s.swap16(); return s.toString('utf16le'); };
  if (a === 0xfe && b === 0xff) return swap(buf.subarray(2));
  if (buf.length >= 2 && a !== 0 && b === 0) return buf.toString('utf16le'); // no mark: plain first letter and a zero byte
  if (buf.length >= 2 && a === 0 && b !== 0) return swap(buf);
  return buf.toString('utf8');
}
/** Text of a file, or of stdin for "-". */
export const readText = (file) => decodeText(fs.readFileSync(file === '-' ? 0 : file));

/** JSON.parse with the line and column in the message; the text itself is not repeated there. */
export function parseJson(text) {
  try { return JSON.parse(text); } catch (e) {
    if (!text.trim()) throw new Error('the file is empty');
    const m = /position (\d+)/.exec(e.message);
    // newer Node versions leave the position out when the text ends too early
    const at = m ? +m[1] : /end of JSON/i.test(e.message) ? text.length : -1;
    const before = at >= 0 ? text.slice(0, at).split('\n') : null;
    const where = before ? ` at line ${before.length}, column ${before[before.length - 1].length + 1}` : '';
    const err = new Error(`not valid JSON${where} (look for a missing or extra comma, quote or bracket; comments are not allowed)`);
    err.badJson = true;
    throw err;
  }
}

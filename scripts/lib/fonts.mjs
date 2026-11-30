// fonts.mjs — @font-face CSS for the premium skin: Inter (names) and JetBrains Mono (labels), both SIL OFL,
// shipped in docs/brand/fonts. Embedded as data URIs so SVG, PNG and HTML stay single, offline files.
// Importing this module registers it with the renderer (see setFontCssProvider in mx.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_ROOT } from './dsl.mjs';
import { setFontCssProvider } from './mx.mjs';

const DIR = path.join(SKILL_ROOT, 'docs', 'brand', 'fonts');
// [family, css weight(s), file]. Inter 600 also serves bold (700); the mono face has one weight (500) for 400-600.
const FACES = [
  ['Inter', '400', 'inter-latin-400-normal.woff'],
  ['Inter', '500', 'inter-latin-500-normal.woff'],
  ['Inter', '600 700', 'inter-latin-600-normal.woff'],
  ['JetBrains Mono', '400 600', 'jetbrains-mono-latin-500-normal.woff'],
  ['Geist', '400', 'geist-latin-400-normal.woff'],
  ['Geist', '500', 'geist-latin-500-normal.woff'],
  ['Geist', '600 700', 'geist-latin-600-normal.woff'],
  ['Geist Mono', '400', 'geist-mono-latin-400-normal.woff'],
  ['Geist Mono', '500 700', 'geist-mono-latin-500-normal.woff'],
];
const CACHE = new Map();
// a family counts as used only where a font-family is declared (never in label text such as "Interest")
const usesFamily = (text, name) => {
  const fam = name.replace(' ', '\\s');
  const tail = name === 'Geist' ? '(?!\\sMono)' : '';
  return new RegExp('font-?family[^;">]*?[\\s,\'"=:]' + fam + '(?![\\w])' + tail).test(text) || new RegExp('font-?family[=:]\\s*\'?"?' + fam + '(?![\\w])' + tail).test(text);
};

// CSS for the families that `text` (an SVG or draw.io XML) names; all of them when no text is given.
export function premiumFontCss(text) {
  const names = text === undefined ? FACES.map((f) => f[0]) : [...new Set(FACES.map((f) => f[0]))].filter((n) => usesFamily(String(text), n));
  const key = names.sort().join('|');
  if (CACHE.has(key)) return CACHE.get(key);
  const css = FACES.filter((f) => names.includes(f[0])).map(([family, weight, file]) => {
    try { const b64 = fs.readFileSync(path.join(DIR, file)).toString('base64'); return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/woff;base64,${b64}) format('woff')}`; } catch { return ''; }
  }).join('');
  CACHE.set(key, css);
  return css;
}
export const usesPremiumFonts = (text) => /fontFamily=(?:Inter|JetBrains|Geist)|font-family:\s*(?:Inter|JetBrains|Geist)/.test(String(text));

setFontCssProvider(premiumFontCss);

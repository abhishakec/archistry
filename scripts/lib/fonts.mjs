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
];
let CACHE = null;

export function premiumFontCss() {
  if (CACHE !== null) return CACHE;
  CACHE = FACES.map(([family, weight, file]) => {
    try { const b64 = fs.readFileSync(path.join(DIR, file)).toString('base64'); return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};src:url(data:font/woff;base64,${b64}) format('woff')}`; } catch { return ''; }
  }).join('');
  return CACHE;
}
export const usesPremiumFonts = (text) => /fontFamily=(?:Inter|JetBrains)|font-family:\s*(?:Inter|JetBrains)/.test(String(text));

setFontCssProvider(premiumFontCss);

// layers.mjs — the layered "agentic enterprise" picture (layout "layers"): powers system-landscape.
// One band per layer, all on one column grid, so every box lines up from the top band to the trust layer:
//   solid name block | main panel: product header, then cards of one size, five per row, and a strip of small tiles, ten per row |
//   side panel: the other vendors that plug in, as named logo plates, four per row, level with the card rows.
// Spec:
//   { layout: "layers",
//     layers: [{ id, system, about?, kind?, title, sub?, icon?, items?: [text | { label, sub?, icon?, kind? }], tiles?: [[{ label, icon? }]],
//                side?: { title, sub?, icons?: [key | { label, icon?, sub?, span? }] } }],
//     trust: { label, about?, title?, sub?, icon?, items?: [as above], side?: as above, models?: [{ label, icon? | logo?, logoHeight? }] },
//     icons?: { name: "catalog/key" } }  (an icon value may be a name from this map or a catalogue key)
import { Diagram, finishPage, h, resolveIcon as resolveKey, productIcon, styleImage, measure, textWidth, tile, tileH, wash, solid, mixHex, LOOK } from '../dsl.mjs';

const NAME_W = 150, GAP = 10, PAD = 14, HEAD = 30, BAND_GAP = 16;
const COLS = 5, CARD_W = 192, MAIN_W = COLS * CARD_W + (COLS - 1) * GAP + 2 * PAD;
const SIDE_COLS = 4, PLATE_W = 88, SIDE_W = SIDE_COLS * PLATE_W + (SIDE_COLS - 1) * GAP + 2 * PAD;
const BAND_W = NAME_W + 3 * PAD + MAIN_W + SIDE_W;
const HUES = ['integration', 'ai', 'salesforce', 'data']; // a layer without a kind takes the next colour
const PINK = '#e3066a'; // Service Cloud, as in every other diagram
const spanW = (n, unit) => n * unit + (n - 1) * GAP;
const sum = (a) => a.reduce((x, y) => x + y, 0);

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  d.ownLook = true; // colours are set here, liftBoxes leaves them
  const sans = d.skin.sans, ink = d.ink.text;
  const layers = Array.isArray(spec.layers) ? spec.layers : [];
  if (!layers.length) throw new Error('layout "layers" needs "layers": [{ id, system, title, items | tiles, side }]');
  const names = spec.icons && typeof spec.icons === 'object' ? spec.icons : {}; // icons: { name: 'catalog/key' } lets the spec name icons once
  const iconOf = (k) => {
    if (!k) return null;
    const r = resolveKey(names[k] || k);
    if (!r && !d.warnings.includes(`icon not found: ${k}`)) d.warnings.push(`icon not found: ${k}`);
    return r;
  };
  const strong = (kind) => { const k = d.kind(kind, false); return k.strong || k.stroke; };
  const obj = (t) => (typeof t === 'string' ? { label: t } : t);
  const card = (t) => { const o = obj(t), r = iconOf(o.icon); return { ...o, icon: r ? r.key : undefined }; };
  // a picture inside a box: fits size (a wordmark may be wider), keeps its own proportions
  const picture = (r, cx, cy, size, parent, part = true, wide = 0) => {
    const ew = +r.entry.w || 1, eh = +r.entry.h || 1, s = Math.min(size / eh, (wide || size) / ew), w = Math.round(ew * s), hh = Math.round(eh * s);
    return d.node({ id: d.uid('ico'), x: Math.round(cx - w / 2), y: Math.round(cy - hh / 2), w, h: hh, value: '', parent, connectable: '0', style: Object.assign({ shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: styleImage(r.entry.uri), part: '1' }, part ? { pointerEvents: '0' } : {}) });
  };
  const box = (id, x, y, w, hh, value, parent, style) => d.node({ id: d.uid(id), x, y, w, h: hh, value, parent, style: Object.assign({ rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: '#c3cede', strokeWidth: 1, fontFamily: sans, fontSize: LOOK.detail, fontColor: ink, align: 'center', verticalAlign: 'middle', whiteSpace: 'wrap', container: '1', collapsible: '0', recursiveResize: '0' }, style) });
  const small = (t, col) => `<font style="font-size:${LOOK.detail}px" color="${col}">${h(t)}</font>`;

  // small captions: a size at which the longest word fits, and the height of the wrapped text
  const fit = (t, w) => { let f = LOOK.detail; while (f > 8 && Math.max(0, ...String(t || '').split(/\s+/).map((q) => textWidth(q, f, false, sans))) > w - 8) f -= 0.5; return f; };
  const lines = (t, w) => measure(h(t || ''), { fontFamily: sans, fontSize: fit(t, w), whiteSpace: 'wrap', spacing: 0 }, w - 4).h;

  // ---- measure: the rows of a band, main panel and side panel together
  const bands = layers.map((L, i) => ({ L, hue: strong(L.kind || HUES[i % HUES.length]), name: `System of<br><font style="font-size:16px"><b>${h(cap(L.system || L.id))}</b></font>` }));
  const T = spec.trust;
  if (T) bands.push({ L: T, hue: strong(T.kind || 'user'), name: `<font style="font-size:16px"><b>${h(T.label || 'Trust layer')}</b></font>`, trust: true });
  let cardH = 60; // one height for every card on the page
  for (const b of bands) {
    b.cards = (b.L.items || []).map(card);
    b.strips = (Array.isArray(b.L.tiles) ? b.L.tiles : []).filter((r) => Array.isArray(r) && r.length).map((r) => r.map(card));
    const s = b.L.side;
    b.plates = []; // rows of plates; a plate with a span is a card
    let used = SIDE_COLS;
    for (const p of ((s && s.icons) || []).map((q) => (typeof q === 'string' ? { icon: q } : q))) {
      const span = Math.max(1, Math.min(SIDE_COLS, p.span || 1));
      if (used + span > SIDE_COLS) { b.plates.push([]); used = 0; }
      b.plates[b.plates.length - 1].push({ ...p, span, at: used });
      used += span;
    }
    for (const r of b.plates) for (const p of r) if (p.span === 1 && p.label && p.icon) cardH = Math.max(cardH, 8 + 26 + 4 + Math.ceil(lines(p.label, PLATE_W)) + 8);
    for (const c of b.cards) cardH = Math.max(cardH, tileH(d, c, CARD_W));
    for (const r of b.plates) for (const p of r) if (p.span > 1) cardH = Math.max(cardH, tileH(d, p, spanW(p.span, PLATE_W)));
  }
  const stripW = (r) => { const n = Math.max(2 * COLS, r.length); return (MAIN_W - 2 * PAD - (n - 1) * GAP) / n; };
  for (const b of bands) for (const r of b.strips) cardH = Math.max(cardH, 2 * Math.ceil((Math.max(...r.map((t) => lines(t.label, stripW(r)))) + 46) / 2));
  const heads = (b) => (b.L.title || (b.L.side && b.L.side.title) ? HEAD : 0);
  for (const b of bands) {
    b.rows = [];
    for (let i = 0; i < Math.ceil(b.cards.length / COLS); i++) b.rows.push({ cards: b.cards.slice(i * COLS, (i + 1) * COLS), h: cardH });
    for (const r of b.strips) b.rows.push({ strip: r, w: stripW(r), h: cardH });
    while (b.rows.length < b.plates.length) b.rows.push({ h: cardH });
    const inner = sum(b.rows.map((r) => r.h)) + Math.max(0, b.rows.length - 1) * GAP;
    b.bare = !b.rows.length && !b.L.title && !b.L.side; // a trust layer with nothing but models
    b.panelH = b.bare ? 0 : PAD + heads(b) + inner + PAD;
    b.models = b.trust && Array.isArray(b.L.models) ? b.L.models.map(obj) : [];
    b.h = b.panelH + 2 * PAD + (b.models.length ? 58 + (b.bare ? 0 : GAP) : 0);
  }

  // ---- draw
  let y = 0;
  for (const b of bands) {
    const { L, hue } = b;
    const band = d.node({ id: d.uid('band_' + (L.id || (b.trust ? 'trust' : L.title))), x: 0, y, w: BAND_W, h: b.h, value: '', connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: mixHex(hue, 0.07), sfdTint: '2', strokeColor: mixHex(hue, 0.35), strokeWidth: 1, container: '1', collapsible: '0', recursiveResize: '0' } });
    d.node({ id: d.uid('name_' + (L.id || (b.trust ? 'trust' : L.title))), x: 0, y: 0, w: NAME_W, h: b.h, value: b.name + (L.about ? '<br>' + small(L.about, '#ffffff') : ''), parent: band.id, connectable: '0', style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: solid(hue), strokeColor: 'none', fontFamily: sans, fontSize: 13, fontColor: '#ffffff', align: 'center', verticalAlign: 'middle', spacingLeft: 10, spacingRight: 10, whiteSpace: 'wrap' } });
    const top = PAD + heads(b), panel = (id, x, w) => box(id, x, PAD, w, b.panelH, '', band.id, { strokeColor: mixHex(hue, 0.3), connectable: '0' });
    const header = (x, w, L2, parent, r) => {
      if (!L2.title) return;
      if (r) picture(r, x + PAD + 11, PAD + 9, 22, parent);
      const tx = x + PAD + (r ? 30 : 0);
      d.node({ id: d.uid('head'), x: tx, y: PAD - 3, w: x + w - PAD - tx, h: 24, value: `<b>${h(L2.title)}</b>` + (L2.sub ? '&nbsp;&nbsp; ' + small(L2.sub, LOOK.sub) : ''), parent, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', fontFamily: sans, fontSize: 14, fontColor: ink, align: 'left', verticalAlign: 'middle', spacing: 0, whiteSpace: 'wrap', part: '1' } });
    };
    const main = b.bare ? null : panel('panel_' + (L.id || 'trust'), NAME_W + PAD, MAIN_W + (L.side ? 0 : PAD + SIDE_W));
    // the panel is a product (Slack, Data 360), so its icon says which one
    const own = L.icon === undefined ? productIcon(L.title, true) : L.icon;
    if (main && L.title && own === undefined && !b.trust) d.warnings.push(`panel "${L.title}" has no icon: give it the icon of its product (icon: false if it is not a product)`);
    if (main) header(0, main.geo.w, L, main.id, iconOf(own));
    let ry = top;
    for (const row of b.rows) {
      (row.cards || []).forEach((c, i) => {
        const col = c.kind ? strong(c.kind) : /^service cloud$/i.test(c.label || '') ? PINK : hue;
        tile(d, c, { x: PAD + i * (CARD_W + GAP), y: ry, w: CARD_W, h: cardH }, main.id, wash(col), mixHex(col, 0.75)).style.sfdTint = '1';
      });
      (row.strip || []).forEach((t, i) => {
        const x = Math.round(PAD + i * (row.w + GAP)), w = Math.round(PAD + i * (row.w + GAP) + row.w) - x, r = t.icon ? resolveKey(t.icon) : null, col = t.kind ? strong(t.kind) : /^industry\//.test(t.icon || '') ? strong('purple') : hue;
        const c = box('chip', x, ry, w, row.h, h(t.label || ''), main.id, { fillColor: wash(col), sfdTint: '1', strokeColor: mixHex(col, 0.45), verticalAlign: r ? 'top' : 'middle', spacingTop: r ? 36 : 0, spacing: 0, spacingLeft: 2, spacingRight: 2, fontSize: fit(t.label, row.w) });
        if (r) picture(r, w / 2, 22, 26, c.id);
      });
      ry += row.h + GAP;
    }
    if (L.side) {
      const side = panel('side_' + (L.id || 'trust'), NAME_W + 2 * PAD + MAIN_W, SIDE_W);
      header(0, SIDE_W, L.side, side.id);
      let sy = top;
      b.plates.forEach((row, ri) => {
        const hh = b.rows[ri].h;
        for (const p of row) {
          const x = PAD + p.at * (PLATE_W + GAP), w = spanW(p.span, PLATE_W), r = iconOf(p.icon);
          if (p.span > 1) { tile(d, { ...p, icon: r ? r.key : undefined }, { x, y: sy, w, h: hh }, side.id, '#f7f9fc', '#8a97ab').style.sfdTint = '1'; continue; }
          // sfdPlate: stays white with dark text in the dark theme, so black logos stay visible
          const c = box('plate', x, sy, w, hh, h(p.label || ''), side.id, { sfdPlate: '1', verticalAlign: r ? 'bottom' : 'middle', spacingBottom: r ? 6 : 0, spacing: 0, spacingLeft: 2, spacingRight: 2, fontSize: fit(p.label, PLATE_W) });
          if (r) picture(r, w / 2, p.label ? Math.round((hh - lines(p.label, PLATE_W) - 4) / 2) : hh / 2, 26, c.id, true, 48);
        }
        sy += hh + GAP;
      });
    }
    if (b.models.length) {
      const n = b.models.length, W = 2 * PAD + MAIN_W + SIDE_W - PAD, w = (W - (n - 1) * GAP) / n;
      b.models.forEach((m, i) => {
        const x = Math.round(NAME_W + PAD + i * (w + GAP)), cw = Math.round(NAME_W + PAD + i * (w + GAP) + w) - x, lg = m.logo ? iconOf(m.logo) : null, ic = lg ? null : iconOf(m.icon);
        const tw = Math.ceil(textWidth(m.label || '', 13, true, sans) * 1.04), left = ic ? Math.max(12, Math.round((cw - 32 - tw) / 2)) : 0;
        const c = box('model', x, b.panelH + PAD + (b.bare ? 0 : GAP), cw, 58, lg ? '' : `<b>${h(m.label || '')}</b>`, band.id, Object.assign({ sfdPlate: '1', strokeColor: mixHex(hue, 0.3), fontSize: 13 }, ic ? { align: 'left', spacingLeft: left + 32 } : {}));
        // a wordmark stands on its own, at a fixed height and its own proportions
        if (lg) { const lh = Math.min(36, +m.logoHeight || 26); picture(lg, cw / 2, 29, lh, c.id, false, cw - 24); c.tooltip = m.label || undefined; }
        else if (ic) picture(ic, left + 12, 29, 24, c.id);
      });
    }
    y += b.h + BAND_GAP;
  }

  d.spec = Object.assign({}, d.spec, { legend: false }); // the bands name themselves, each in its own colour: no key
  return [finishPage(d)];
}
function cap(s) { const t = String(s || ''); return t.charAt(0).toUpperCase() + t.slice(1); }

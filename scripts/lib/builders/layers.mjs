// layers.mjs — the layered "agentic enterprise" picture (layout "layers"): powers system-landscape.
// Stacked horizontal bands, one per layer. Each band holds a white panel (product header plus a line of capabilities or a grid
// of app tiles) and, on the band tint, a narrower "any vendor" panel. A label with a dot-ended pointer sits left of each band
// ("System of engagement"), and an optional trust layer (a rule, its label and a row of model logos) closes the picture.
// Spec:
//   { layout: "layers",
//     layers: [{ id, system, title, icon?, kind?, items?: [text], tiles?: [[{ label, icon? }]], side?: { title, sub?, icons?: [key | { icon, label }], cols? } }],
//     trust: { label, models: [{ label, icon? }] },
//     icons?: { name: "catalog/key" } }  (an icon value may be a name from this map or a catalogue key)
// Icons that do not resolve are left out and the layout keeps their space.
import { Diagram, finishPage, h, resolveIcon as resolveKey, styleImage, mixHex, textWidth, LOOK } from '../dsl.mjs';

const LABEL_W = 120, LABEL_GAP = 80, BAND_PAD = 16, PANEL_W = 780, SIDE_W = 230, BAND_GAP = 16, PANEL_INSET = 12;
const ICON = 22, TILE_ICON = 28, TILE_CAP_H = 28, SIDE_ICON = 28, SIDE_GAP = 14;

export function build(spec, ctx) {
  const d = new Diagram(spec, ctx);
  const sans = d.skin.sans, ink = d.ink;
  const layers = Array.isArray(spec.layers) ? spec.layers : [];
  if (!layers.length) throw new Error('layout "layers" needs "layers": [{ id, system, title, items | tiles, side }]');
  const iconMap = spec.icons && typeof spec.icons === 'object' ? spec.icons : {}; // icons: { name: 'catalog/key' } lets the spec name icons once
  const resolveIcon = (k) => (k ? resolveKey(iconMap[k] || k) : null);
  const tw = (t, size, bold) => textWidth(String(t), size, !!bold, sans);

  // ---- small helpers: text parts and icon parts (an icon that is not in the catalogue is skipped, not reported)
  const label = (x, y, w, hh, html, st, parent) => d.node({ id: d.uid('t'), x, y, w, h: hh, value: html, parent, connectable: '0',
    style: Object.assign({ fillColor: 'none', strokeColor: 'none', fontFamily: sans, fontSize: 12, fontColor: ink.text, align: 'center', verticalAlign: 'middle', spacing: 0, whiteSpace: undefined, part: '1' }, st) });
  const icon = (key, x, y, size, parent) => {
    const r = key ? resolveIcon(key) : null;
    if (!r) return null;
    return d.node({ id: d.uid('ico'), x, y, w: size, h: size, value: '', parent, connectable: '0', style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: styleImage(r.entry.uri), part: '1', pointerEvents: '0' } });
  };
  const group = (x, y, w, hh, parent) => d.node({ id: d.uid('grp'), x, y, w, h: hh, value: '', parent, connectable: '0', style: { fillColor: 'none', strokeColor: 'none', container: '1', collapsible: '0', recursiveResize: '0' } });
  const wrapWords = (text, maxW, size) => { // greedy wrap on spaces
    const lines = [];
    let cur = '';
    for (const w of String(text).split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + w : w; if (cur && tw(t, size) > maxW) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    return lines;
  };
  const packItems = (items, maxW, size) => { // pack whole items onto lines, separated by " | "
    const lines = [];
    let cur = [];
    for (const it of items) { const t = [...cur, it].join(' | '); if (cur.length && tw(t, size) > maxW) { lines.push(cur); cur = [it]; } else cur.push(it); }
    if (cur.length) lines.push(cur);
    return lines;
  };
  const SEP = ` <font color="${ink.border}">|</font> `;

  // ---- measure every layer
  const innerW = PANEL_W - 2 * 12;
  for (const L of layers) {
    L._kind = d.kind(L.kind || 'salesforce', false);
    const items = (L.items || []).map(String);
    L._lines = items.length ? packItems(items, PANEL_W - 40, 11) : [];
    const rows = Array.isArray(L.tiles) ? L.tiles.filter((r) => Array.isArray(r) && r.length) : [];
    L._rows = rows;
    L._cols = Math.max(0, ...rows.map((r) => r.length));
    const head = 24;
    if (rows.length) L._panelH = 12 + head + 8 + rows.length * (TILE_ICON + 4 + TILE_CAP_H) + (rows.length - 1) * 14 + 12;
    else L._panelH = 12 + head + (L._lines.length ? 6 + 16 * L._lines.length : 0) + 12;
    const s = L.side;
    if (s) {
      s._icons = (s.icons || []).map((i) => (typeof i === 'string' ? { icon: i } : i));
      s._cols = Math.max(1, s.cols || Math.min(s._icons.length || 1, 4));
      s._titleLines = wrapWords(s.title || '', SIDE_W - 28, 13);
      s._subLines = s.sub ? wrapWords(s.sub, SIDE_W - 28, 11) : [];
      const iconRows = Math.ceil(s._icons.length / s._cols);
      s._h = s._titleLines.length * 17 + (s._subLines.length ? 4 + s._subLines.length * 15 : 0) + (iconRows ? 10 + iconRows * SIDE_ICON + (iconRows - 1) * SIDE_GAP : 0);
    }
    L._h = Math.max(L._panelH, s ? s._h : 0) + 2 * PANEL_INSET;
  }
  const flatH = Math.max(96, ...layers.filter((L) => !L._rows.length).map((L) => L._h));
  for (const L of layers) if (!L._rows.length) L._h = flatH;

  const bandX = LABEL_W + LABEL_GAP, bandW = BAND_PAD + PANEL_W + BAND_PAD + SIDE_W + BAND_PAD;
  const sideX = BAND_PAD + PANEL_W + BAND_PAD;

  const ptrX = Math.ceil(Math.max(...layers.map((L) => Math.max(tw('System of', 13), tw(String(L.system || L.id || ''), 13, true))))) + 12; // every pointer starts at the same x

  // ---- draw the bands
  let y = 0;
  for (const L of layers) {
    const k = L._kind, strong = k.strong || k.stroke;
    const band = d.node({ id: d.uid('band_' + (L.id || L.title)), x: bandX, y, w: bandW, h: L._h, value: '', connectable: '0',
      style: { rounded: '1', arcSize: LOOK.zoneArc, absoluteArcSize: '1', fillColor: k.fill, strokeColor: strong, strokeWidth: LOOK.stroke, container: '1', collapsible: '0', recursiveResize: '0' } });
    const panelH = L._h - 2 * PANEL_INSET;
    const panel = d.node({ id: d.uid('panel_' + (L.id || L.title)), x: BAND_PAD, y: PANEL_INSET, w: PANEL_W, h: panelH, value: '', parent: band.id, connectable: '0',
      style: { rounded: '1', arcSize: LOOK.cardArc, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: mixHex(strong, 0.35), strokeWidth: LOOK.stroke, container: '1', collapsible: '0', recursiveResize: '0' } });
    // header: icon + bold name, centred
    const ico = L.icon ? resolveIcon(L.icon) : null;
    const nameW = Math.ceil(tw(L.title, LOOK.title, true) * 1.04) + 4;
    const rowW = (ico ? ICON + 8 : 0) + nameW;
    const contentH = 24 + (L._rows.length ? 8 + L._rows.length * (TILE_ICON + 4 + TILE_CAP_H) + (L._rows.length - 1) * 14 : L._lines.length ? 6 + 16 * L._lines.length : 0);
    const top = Math.round((panelH - contentH) / 2);
    const x0 = Math.round((PANEL_W - rowW) / 2);
    if (ico) icon(L.icon, x0, top + 1, ICON, panel.id);
    label(x0 + (ico ? ICON + 8 : 0), top, nameW, 24, `<b>${h(L.title)}</b>`, { fontSize: LOOK.title, align: 'left' }, panel.id);
    if (L._lines.length) {
      L._lines.forEach((ln, i) => label(12, top + 30 + i * 16, PANEL_W - 24, 16, ln.map(h).join(SEP), { fontSize: LOOK.detail, fontColor: LOOK.sub }, panel.id));
    }
    if (L._rows.length) {
      const tileW = innerW / L._cols;
      let ty = top + 32;
      L._rows.forEach((row, ri) => {
        if (ri) { d.node({ id: d.uid('rule'), x: 12, y: ty - 8, w: innerW, h: 1, value: '', parent: panel.id, connectable: '0', style: { fillColor: mixHex(strong, 0.18), strokeColor: 'none', part: '1' } }); }
        row.forEach((t, ci) => {
          const tile = typeof t === 'string' ? { label: t } : t;
          const tx = 12 + ci * tileW;
          const g = group(tx, ty, tileW, TILE_ICON + 4 + TILE_CAP_H, panel.id);
          if (tile.icon) icon(tile.icon, Math.round((tileW - TILE_ICON) / 2), 0, TILE_ICON, g.id);
          const lines = wrapWords(tile.label || '', tileW - 6, 11).slice(0, 2);
          label(0, TILE_ICON + 4, tileW, TILE_CAP_H, lines.map(h).join('<br>'), { fontSize: 11, verticalAlign: 'top', fontColor: ink.text }, g.id);
        });
        ty += TILE_ICON + 4 + TILE_CAP_H + 14;
      });
    }
    // side panel on the band tint: bold caption, optional sub-caption, icon grid
    const s = L.side;
    if (s) {
      const sg = group(sideX, PANEL_INSET, SIDE_W, panelH, band.id);
      let sy = Math.round((panelH - s._h) / 2);
      s._titleLines.forEach((ln, i) => label(8, sy + i * 17, SIDE_W - 16, 17, `<b>${h(ln)}</b>`, { fontSize: 13 }, sg.id));
      sy += s._titleLines.length * 17;
      if (s._subLines.length) { sy += 4; s._subLines.forEach((ln, i) => label(8, sy + i * 15, SIDE_W - 16, 15, h(ln), { fontSize: LOOK.detail, fontColor: LOOK.sub }, sg.id)); sy += s._subLines.length * 15; }
      if (s._icons.length) {
        sy += 10;
        const cols = s._cols, step = SIDE_ICON + 18;
        s._icons.forEach((it, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          const inRow = Math.min(cols, s._icons.length - r * cols);
          const rowX = Math.round((SIDE_W - (inRow * SIDE_ICON + (inRow - 1) * 18)) / 2);
          const cell = icon(it.icon, rowX + c * step, sy + r * (SIDE_ICON + SIDE_GAP), SIDE_ICON, sg.id);
          if (cell && it.label) cell.tooltip = it.label;
        });
      }
    }
    // left label and its pointer (a free edge with a dot at the band)
    const cy = y + Math.round(L._h / 2);
    const sys = String(L.system || L.id || '');
    label(0, cy - 20, LABEL_W, 40, `System of<br><b>${h(sys)}</b>`, { fontSize: 13, align: 'left', verticalAlign: 'middle' }, '1');
    d.edge({ id: d.uid('ptr_' + (L.id || sys)), sourcePoint: { x: ptrX, y: cy }, targetPoint: { x: bandX - 1, y: cy }, style: { strokeColor: strong, strokeWidth: 1.2, endArrow: 'oval', endFill: '1', endSize: 6, startArrow: 'none', edgeStyle: 'none', jumpStyle: 'none' } });
    y += L._h + BAND_GAP;
  }

  // ---- trust layer: rule - label - rule, then a white row of model logos
  const trust = spec.trust;
  if (trust && Array.isArray(trust.models) && trust.models.length) {
    const ty = y + 8, lw = Math.ceil(tw(trust.label || 'Trust layer', 13, true)) + 28;
    const rowY = ty + 30, rowH = 56, mid = ty + 10;
    const lineStyle = { strokeColor: ink.border, strokeWidth: 1, endArrow: 'none', startArrow: 'none', edgeStyle: 'none', jumpStyle: 'none' };
    const cxm = bandX + Math.round(bandW / 2);
    d.edge({ id: d.uid('trust_l'), sourcePoint: { x: bandX, y: mid }, targetPoint: { x: cxm - lw / 2, y: mid }, style: lineStyle });
    d.edge({ id: d.uid('trust_r'), sourcePoint: { x: cxm + lw / 2, y: mid }, targetPoint: { x: bandX + bandW, y: mid }, style: lineStyle });
    label(cxm - lw / 2, mid - 12, lw, 24, `<b>${h(trust.label || 'Trust layer')}</b>`, { fontSize: 13 }, '1');
    const row = d.node({ id: d.uid('trust_row'), x: bandX, y: rowY, w: bandW, h: rowH, value: '', connectable: '0',
      style: { rounded: '1', arcSize: 14, absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: mixHex(d.kind('salesforce', false).strong, 0.2), strokeWidth: 1, container: '1', collapsible: '0', recursiveResize: '0' } });
    const n = trust.models.length, cw = bandW / n;
    trust.models.forEach((m, i) => {
      const mm = typeof m === 'string' ? { label: m } : m;
      // a brand wordmark (logo) stands on its own, at a fixed height and its own proportions, with no text beside it
      const lg = mm.logo ? resolveIcon(mm.logo) : null;
      if (lg) {
        const lh = Math.min(rowH - 22, +mm.logoHeight || 26), ew = +lg.entry.w || 0, eh = +lg.entry.h || 0;
        const lw = Math.round(eh ? lh * ew / eh : lh);
        d.node({ id: d.uid('logo'), x: Math.round(i * cw + (cw - lw) / 2), y: Math.round((rowH - lh) / 2), w: lw, h: lh, value: '', parent: row.id, connectable: '0', tooltip: mm.label || undefined,
          style: { shape: 'image', html: '1', whiteSpace: undefined, aspect: 'fixed', imageAspect: '1', image: styleImage(lg.entry.uri), part: '1' } });
        if (i) d.node({ id: d.uid('div'), x: Math.round(i * cw), y: 14, w: 1, h: rowH - 28, value: '', parent: row.id, connectable: '0', style: { fillColor: mixHex(d.kind('salesforce', false).strong, 0.18), strokeColor: 'none', part: '1' } });
        return;
      }
      const ico = mm.icon ? resolveIcon(mm.icon) : null;
      const textW = Math.ceil(tw(mm.label || '', 13, true) * 1.04) + 4;
      const rw = (ico ? ICON + 8 : 0) + textW, x0 = Math.round(i * cw + (cw - rw) / 2);
      if (ico) icon(mm.icon, x0, Math.round((rowH - ICON) / 2), ICON, row.id);
      label(x0 + (ico ? ICON + 8 : 0), Math.round((rowH - 24) / 2), textW, 24, `<b>${h(mm.label || '')}</b>`, { fontSize: 13, align: 'left' }, row.id);
      if (i) d.node({ id: d.uid('div'), x: Math.round(i * cw), y: 14, w: 1, h: rowH - 28, value: '', parent: row.id, connectable: '0', style: { fillColor: mixHex(d.kind('salesforce', false).strong, 0.18), strokeColor: 'none', part: '1' } });
    });
  }

  d.spec = Object.assign({}, d.spec, { legend: false }); // the layers name themselves: no key
  return [finishPage(d)];
}

/* archistry — standalone HTML viewer + editor.
   The diagram model is the draw.io XML embedded in <script id="sfd-model">; everything here reads and writes that
   model through the shared SFDMX core, so "Download .drawio" always round-trips to draw.io. */
(function () {
  'use strict';
  var MX = window.SFDMX;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var modelEl = $('#sfd-model'), PICS = [];
  // pictures used more than once are stored once (sfd-images); the model names them @img<n>@
  try { var pel = document.getElementById('sfd-images'); if (pel) PICS = JSON.parse(pel.textContent); } catch (e) { PICS = []; }
  // the faces for personas, on offer in the icon picker (only in files that show one)
  var AVA = {};
  try { var ael = document.getElementById('sfd-avatars'); if (ael) { var avs = JSON.parse(ael.textContent); Object.keys(avs).forEach(function (n) { AVA['data:image/svg+xml,' + btoa(avs[n])] = n.replace(/_/g, ' '); }); } } catch (e) { AVA = {}; }
  function picsIn(t) { return PICS.length ? t.replace(/@img(\d+)@/g, function (m, i) { return PICS[+i] || m; }) : t; }
  function picsOut(t) { PICS.forEach(function (u, i) { t = t.split(u).join('@img' + i + '@'); }); return t; }
  var app = $('#app');
  var file;
  try { file = MX.parseMxfile(picsIn(modelEl.textContent)); } catch (e) { app.textContent = 'Could not read the embedded diagram: ' + e.message; return; }
  var ORIG = null; try { ORIG = MX.parseMxfile(picsIn(modelEl.textContent)); } catch (e) { ORIG = null; }
  // the build-time animate default is skipped for people who asked their system for reduced motion; the button still works
  function reducedMotion() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  var S = { page: 0, sel: new Set(), editing: false, tool: 'select', view: { x: 0, y: 0, k: 1 }, theme: document.documentElement.getAttribute('data-theme') || 'light', live: document.documentElement.getAttribute('data-animate') === 'on' && !reducedMotion(), highlight: document.documentElement.getAttribute('data-highlight') === 'on', dirty: false, undo: [], redo: [], last: null, focus: null, hover: null, query: '', matches: [], matchAt: 0, connectFrom: null };
  var KINDS = [['#eaf5fe', '#0176d3', 'Salesforce'], ['#f6f2fb', '#5a1ba9', 'Data Cloud'], ['#eef1ff', '#3a49da', 'AI / Agentforce'], ['#def9f3', '#0b827c', 'Integration'], ['#ffece3', '#dd5a1b', 'Engagement'], ['#ebf7e6', '#2e844a', 'Success'], ['#fbf3e0', '#ca8501', 'Warning'], ['#fef1ee', '#ba0517', 'Danger'], ['#f3f3f3', '#747474', 'External'], ['#ffffff', '#969492', 'Neutral'], ['#ffffff', '#032d60', 'People'], ['#fdf0f7', '#b60554', 'Security'], ['#e7f8fb', '#0b6d8a', 'Analytics'], ['#fff8dc', '#ca8501', 'Note']];

  /* ------------------------------------------------------------ shell -- */
  // toolbar icons (Lucide, ISC licence), needed before the shell is built; the panel icons are further down
  var TBI = {
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    focus: '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/>',
    flow: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    present: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>',
    pencil: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    addBox: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>',
    connect: '<circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M5 17A12 12 0 0 1 17 5"/>',
    header: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    pages: '<rect x="8" y="3" width="12" height="15" rx="2"/><path d="M16 21H6a2 2 0 0 1-2-2V7"/>',
    band: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 10h18"/><path d="M3 6.5h18"/><path d="M7 17h10"/>',
    plain: '<path d="M4 6h16"/><path d="M4 11h10"/><path d="M4 18h16" stroke-dasharray="2 3"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
    vector: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    drawio: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
    html: '<path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M15 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v4"/><path d="m17 17-2 2 2 2"/><path d="m21 21 2-2-2-2"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>'
  };
  function tic(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (TBI[n] || '') + '</svg>'; }
  function tb(id, icon, label, title, cls) { return '<button class="btn tb' + (cls ? ' ' + cls : '') + '" id="' + id + '" title="' + title + '" aria-label="' + label + '">' + tic(icon) + '<span class="tl">' + label + '</span></button>'; }
  function mi(x, icon, label, hint) { return '<button data-x="' + x + '">' + tic(icon) + '<span class="mi-t">' + label + '</span>' + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</button>'; }
  app.innerHTML =
    '<div id="bar">' +
    '<div class="bar-l"><span class="title" id="title"></span><span id="tabs"></span></div>' +
    '<div class="bar-r">' +
    '<label class="find" title="Find a box ( / )">' + tic('search') + '<input id="search" type="search" placeholder="Find a box" aria-label="Find a box"><kbd>/</kbd></label>' +
    '<span class="group zoom"><button class="btn icon" id="zout" title="Zoom out (\u2212)" aria-label="Zoom out">' + tic('minus') + '</button><button class="btn zl" id="zlabel" title="Actual size (1)">100%</button><button class="btn icon" id="zin" title="Zoom in (+)" aria-label="Zoom in">' + tic('plus') + '</button><button class="btn icon" id="fit" title="Fit to window (0)" aria-label="Fit to window">' + tic('fit') + '</button></span>' +
    '<span class="group view-only">' + tb('hl', 'focus', 'Highlight', 'Fade everything except the box you hover or click and its connections (H)') + tb('live', 'flow', 'Animate', 'Animate the connectors to show the direction of flow (L)') + tb('theme', 'moon', 'Dark', 'Light or dark (T)') + tb('present', 'present', 'Present', 'Full-screen presentation (P)') + '</span>' +
    '<span class="sep"></span>' +
    '<span class="group edit-only"><button class="btn icon" id="undo" title="Undo (Ctrl+Z)" aria-label="Undo">' + tic('undo') + '</button><button class="btn icon" id="redo" title="Redo (Ctrl+Y)" aria-label="Redo">' + tic('redo') + '</button></span>' +
    '<div class="menu edit-only" id="addmenu"><button class="btn tb" data-menu title="Add a shape or an icon" aria-label="Add">' + tic('addBox') + '<span class="tl">Add</span>' + tic('chevron') + '</button><div class="pop">' +
    '<button data-add="card">Card (rounded box)</button><button data-add="box">Rectangle</button><button data-add="ellipse">Ellipse</button><button data-add="diamond">Decision diamond</button><button data-add="pill">Pill / state</button><button data-add="data">Data store</button><button data-add="note">Note</button><button data-add="text">Text</button><button data-add="zone">Zone (container)</button><button data-add="lane">Swimlane</button><hr><div id="iconlist"></div></div></div>' +
    tb('connect', 'connect', 'Connect', 'Click a source box, then a target box (C)', 'edit-only') +
    '<div class="menu edit-only" id="hdrmenu"><button class="btn tb" data-menu title="Header style" aria-label="Header style" aria-haspopup="menu">' + tic('header') + '<span class="tl" id="hdrlabel">Header card</span>' + tic('chevron') + '</button><div class="pop" role="menu">' +
    '<div class="pop-h">Header style</div>' +
    '<button data-hdr="card" role="menuitemradio">' + tic('header') + '<span class="mi-t">Header card<span class="mi-s">Title and key together in one card</span></span>' + tic('check') + '</button>' +
    '<button data-hdr="band" role="menuitemradio">' + tic('band') + '<span class="mi-t">Title band<span class="mi-s">Title on a tinted band, key at the bottom</span></span>' + tic('check') + '</button>' +
    '<button data-hdr="plain" role="menuitemradio">' + tic('plain') + '<span class="mi-t">Plain title<span class="mi-s">Title only, key at the bottom</span></span>' + tic('check') + '</button></div></div>' +
    '<span class="sep edit-only"></span>' +
    tb('edit', 'pencil', 'Edit', 'Switch between exploring and editing (E)', 'editbtn') +
    '<div class="menu" id="exportmenu"><button class="btn primary tb" data-menu aria-label="Export">' + tic('download') + '<span class="tl">Export</span>' + tic('chevron') + '</button><div class="pop">' +
    '<div class="pop-h">Picture</div>' + mi('png', 'image', 'PNG image', '2\u00d7 sharp') + mi('jpg', 'image', 'JPG image', 'white background') + mi('svg', 'vector', 'SVG vector', 'scales forever') + mi('copy', 'clip', 'Copy PNG', 'to clipboard') + '<hr>' +
    '<div class="pop-h">Keep editing</div>' + mi('drawio', 'drawio', 'Download .drawio', 'edit in draw.io') + mi('html', 'html', 'Save HTML', 'keeps your edits') + '<hr>' + mi('print', 'printer', 'Print or save as PDF') + '</div></div>' +
    '<button class="btn icon" id="helpbtn" title="Shortcuts (?)" aria-label="Shortcuts">' + tic('help') + '</button>' +
    '</div></div><div id="stage"></div><aside id="inspector"></aside>' +
    '<div id="status"><span id="st-mode"></span><span id="st-count"></span><span id="st-zoom"></span><span class="grow" style="flex:1"></span><span id="st-dirty"></span><span>archistry</span></div>' +
    '<div id="help" role="dialog" aria-modal="true" aria-labelledby="help-t"><div class="card"><header class="h-head"><div><h2 id="help-t">Explore, edit, export</h2><p class="h-sub">What you can do in this file</p></div><button class="btn icon" id="helpx" aria-label="Close" title="Close (Esc)">×</button></header><nav class="h-tabs" role="tablist"><button type="button" class="h-tab on" role="tab" data-htab="explore" aria-selected="true"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><span>Explore</span></button><button type="button" class="h-tab" role="tab" data-htab="shapes" aria-selected="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect width="8" height="8" x="3" y="3" rx="2"/><rect width="8" height="8" x="13" y="13" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/></svg><span>Shapes</span></button><button type="button" class="h-tab" role="tab" data-htab="text" aria-selected="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg><span>Content</span></button><button type="button" class="h-tab" role="tab" data-htab="connectors" aria-selected="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M5 17A12 12 0 0 1 17 5"/></svg><span>Connectors</span></button><button type="button" class="h-tab" role="tab" data-htab="save" aria-selected="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg><span>Save</span></button></nav><div class="h-body"><section class="h-pane on" data-hpane="explore" role="tabpanel"><div class="hk"><div class="hk-k"><span class="mouse">Drag</span></div><div class="hk-d">Pan around the diagram</div></div><div class="hk"><div class="hk-k"><kbd>Ctrl</kbd><span class="plus">+</span><span class="mouse">wheel</span></div><div class="hk-d">Zoom in and out (or <kbd>+</kbd> <kbd>−</kbd>)</div></div><div class="hk"><div class="hk-k"><kbd>0</kbd></div><div class="hk-d">Fit the diagram to the window</div></div><div class="hk"><div class="hk-k"><kbd>/</kbd></div><div class="hk-d">Find a box by its text</div></div><div class="hk"><div class="hk-k"><span class="mouse">Click a box</span></div><div class="hk-d">See what comes into it and what it feeds</div></div><div class="hk"><div class="hk-k"><kbd>H</kbd></div><div class="hk-d">Highlight: fade all but the box and its connections</div></div><div class="hk"><div class="hk-k"><kbd>L</kbd></div><div class="hk-d">Animate the connectors in the direction of flow</div></div><div class="hk"><div class="hk-k"><kbd>T</kbd></div><div class="hk-d">Switch between light and dark</div></div><div class="hk"><div class="hk-k"><kbd>P</kbd></div><div class="hk-d">Present full screen</div></div></section><section class="h-pane" data-hpane="shapes" role="tabpanel"><div class="hk"><div class="hk-k"><kbd>E</kbd></div><div class="hk-d">Turn edit mode on or off</div></div><div class="hk"><div class="hk-k"><span class="mouse">Drag</span></div><div class="hk-d">Move a box</div></div><div class="hk"><div class="hk-k"><span class="mouse">Handles</span></div><div class="hk-d">Resize from a corner or from the middle of a side</div></div><div class="hk"><div class="hk-k"><kbd>Shift</kbd><span class="plus">+</span><span class="mouse">click</span></div><div class="hk-d">Select several boxes (or Shift and drag a frame)</div></div><div class="hk"><div class="hk-k"><span class="pnl">Align</span></div><div class="hk-d">With several selected: align, distribute, same size</div></div><div class="hk"><div class="hk-k"><kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd></div><div class="hk-d">Nudge the selection</div></div><div class="hk"><div class="hk-k"><kbd>Ctrl</kbd><span class="plus">+</span><kbd>D</kbd></div><div class="hk-d">Duplicate</div></div><div class="hk"><div class="hk-k"><kbd>Del</kbd></div><div class="hk-d">Delete</div></div><div class="hk"><div class="hk-k"><kbd>Ctrl</kbd><span class="plus">+</span><kbd>Z</kbd> <kbd>Ctrl</kbd><span class="plus">+</span><kbd>Y</kbd></div><div class="hk-d">Undo and redo</div></div></section><section class="h-pane" data-hpane="text" role="tabpanel"><div class="hk"><div class="hk-k"><span class="mouse">Double-click</span></div><div class="hk-d">Edit the text of a box in the side panel: Title and Body (Eyebrow and Subtitle in the header)</div></div><div class="hk"><div class="hk-k"><span class="pnl">Toolbar</span></div><div class="hk-d">Bold, italic, underline, code font, colour and size</div></div><div class="hk"><div class="hk-k"><span class="pnl">Lists</span></div><div class="hk-d">Bullets or numbers; Enter adds an item, Enter twice ends the list</div></div><div class="hk"><div class="hk-k"><span class="pnl">Align</span></div><div class="hk-d">Left, centre or right and top, middle or bottom, for the whole box</div></div><div class="hk"><div class="hk-k"><span class="pnl">Space</span></div><div class="hk-d">Room above or below the lines you pick</div></div><div class="hk"><div class="hk-k"><span class="pnl">Icon</span></div><div class="hk-d">Put the icon left, right, above or below the title, or hide it</div></div><div class="hk"><div class="hk-k"><span class="pnl">Zone header</span></div><div class="hk-d">Select a zone to give it an icon, eyebrow, title and subtitle; the boxes inside move down to make room</div></div><div class="hk"><div class="hk-k"><span class="pnl">Swimlane</span></div><div class="hk-d">Add menu: a new lane goes under the selected one. Lanes stay back to back and format like zones</div></div><div class="hk"><div class="hk-k"><span class="pnl">Badge</span></div><div class="hk-d">Edit, move, remove or add the number tag of a card</div></div><div class="hk"><div class="hk-k"><span class="pnl">Systems</span></div><div class="hk-d">Show with coloured dots which system delivers a card: add, recolour, rename or move the dots</div></div><div class="hk"><div class="hk-k"><span class="pnl">Link</span></div><div class="hk-d">Add, change or remove the link of any box (Content tab); a link tag also has its text, colours and place</div></div><div class="hk"><div class="hk-k"><span class="pnl">Key</span></div><div class="hk-d">Select the key to rename, recolour, add or remove items</div></div></section><section class="h-pane" data-hpane="connectors" role="tabpanel"><div class="hk"><div class="hk-k"><kbd>C</kbd></div><div class="hk-d">Connect two boxes: click the start, then the end</div></div><div class="hk"><div class="hk-k"><span class="mouse">Squares</span></div><div class="hk-d">Drag to move a straight part of the line</div></div><div class="hk"><div class="hk-k"><span class="mouse">Dots</span></div><div class="hk-d">Drag to move a bend; double-click the line to add one</div></div><div class="hk"><div class="hk-k"><span class="mouse">Ends</span></div><div class="hk-d">Slide along the box, or drop onto another box</div></div><div class="hk"><div class="hk-k"><span class="mouse">Crossing dot</span></div><div class="hk-d">Choose which of two lines hops over the other</div></div><div class="hk"><div class="hk-k"><span class="pnl">Colour, dash, arrows</span></div><div class="hk-d">A styled line gets its own row in the key; select the key to rename it. Plain arrows need none</div></div><div class="hk"><div class="hk-k"><span class="pnl">Label position</span></div><div class="hk-d">Above, on or below the line, with a distance slider; at its start, centre or end</div></div><div class="hk"><div class="hk-k"><span class="pnl">Route</span></div><div class="hk-d">Straighten, reverse, crossing style</div></div></section><section class="h-pane" data-hpane="save" role="tabpanel"><div class="hk"><div class="hk-k"><kbd>Ctrl</kbd><span class="plus">+</span><kbd>S</kbd></div><div class="hk-d">Save HTML: a new copy of this file with your edits</div></div><div class="hk"><div class="hk-k"><span class="pnl">Export</span></div><div class="hk-d">Download .drawio for draw.io, diagrams.net or VS Code</div></div><div class="hk"><div class="hk-k"><span class="pnl">Export</span></div><div class="hk-d">PNG, JPG or SVG for documents and slides; print to PDF</div></div><div class="hk"><div class="hk-k"><span class="mouse">Page tabs</span></div><div class="hk-d">Switch pages; a box with a link opens its drill-down page</div></div><div class="hk"><div class="hk-k"><kbd>Ctrl</kbd><span class="plus">+</span><span class="mouse">click</span></div><div class="hk-d">Follow a link while editing</div></div></section></div><footer class="h-foot"><span>Press <kbd>?</kbd> any time to open this again</span><button class="btn primary" id="helpclose">Got it</button></footer></div></div><div id="toast"></div>';
  var stage = $('#stage'), inspector = $('#inspector'), svg = null;

  /* ------------------------------------------------------------ model -- */
  function page() { return file.pages[S.page]; }
  function cellById(id) { var cs = page().cells; for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i]; return null; }
  // A part (part=1) is normally a piece of its parent: a text line, an icon, a badge, a rule. A part that is itself a
  // visible panel (a real fill or border, big enough to read as a box) is a unit of its own, so it can be picked and edited.
  // Header pieces, key swatches and the coloured band at the top of a class box (full width of its parent) stay parts.
  function isPanelPart(k) {
    if (!k || !k.vertex || k.style.part !== '1' || !k.geo || k.geo.relative) return false;
    var st = k.style, real = function (v) { return !!v && v !== 'none'; };
    if (!real(st.fillColor) && !real(st.strokeColor)) return false;
    if (st.shape === 'image' || 'text' in st || 'ellipse' in st || k.geo.w < 60 || k.geo.h < 28 || isBadge(k)) return false;
    if (inHeader(k) || insideKey(k, null)) return false;
    var p = cellById(k.parent);
    if (!p || !p.vertex || !p.geo) return false;
    if (k.geo.w > p.geo.w - 8) return false; // a band across the whole parent (class head) belongs to it
    return true;
  }
  // the small arrow pill on a mapping: in the editor it is a shape of its own, that moves within its table
  function isPill(c) { return !!(c && c.vertex && c.style.sfdPill === '1'); }
  function resolveUnit(id) {
    var c = cellById(id), guard = 0, kb = c && cellById(c.parent);
    if (c && c.style.sfdLabelOf && cellById(c.style.sfdLabelOf)) return cellById(c.style.sfdLabelOf); // the words of a connector stand for the connector
    if (c && c.edge && c.style.sfdOf && cellById(c.style.sfdOf)) return cellById(c.style.sfdOf); // a drawn line (column line, marker, mood line) is part of its shape, not a connector
    if (kb && kb.style.sfdHeader === 'key') return kb; // the key under the diagram has no fill to click on: any of its parts stands for it
    while (c && c.vertex && c.style.part === '1' && !isPanelPart(c) && !(S.editing && (isPill(c) || (c.style.shape === 'image' && isMock(c)))) && guard++ < 10) { var p = cellById(c.parent); if (p && p.edge) return p; if (!p || !p.vertex) break; c = p; } // a number on a connector stands for the connector
    return c;
  }
  function descendants(id, out) { out = out || []; page().cells.forEach(function (c) { if (c.parent === id) { out.push(c); descendants(c.id, out); } }); return out; }
  function plain(v) { var d = document.createElement('div'); d.innerHTML = String(v || '').replace(/<br\s*\/?>/gi, ' '); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function isUnit(c, kids) {
    if (!c.vertex || (c.style.part === '1' && !isPanelPart(c))) return false;
    var ks = kids.get(c.id) || [];
    for (var i = 0; i < ks.length; i++) if (ks[i].vertex && ((ks[i].style.part !== '1' && ks[i].connectable !== '0') || isPanelPart(ks[i]))) return false;
    return true;
  }
  var uidN = 0;
  function newId(prefix) { var id; do { id = (prefix || 'u') + '_' + Date.now().toString(36) + (uidN++).toString(36); } while (cellById(id)); return id; }
  function pushUndo() { S.undo.push(MX.serializeMxfile(file)); if (S.undo.length > 80) S.undo.shift(); S.redo = []; S.dirty = true; }
  function restore(xml) { TBL_W = {}; var was = file; file = MX.parseMxfile(xml); file.pages.forEach(function (p) { was.pages.forEach(function (q) { if (q.id === p.id) p.shown = q.shown; }); }); if (S.page >= file.pages.length) S.page = 0; S.sel.clear(); render(); }
  function undo() { if (!S.undo.length) return; S.redo.push(MX.serializeMxfile(file)); restore(S.undo.pop()); S.dirty = true; }
  function redo() { if (!S.redo.length) return; S.undo.push(MX.serializeMxfile(file)); restore(S.redo.pop()); S.dirty = true; }

  /* ----------------------------------------------------------- render -- */
  function render() {
    dotSync();
    var r = MX.renderSvg(page(), { theme: S.theme, background: 'transparent', padding: 0 });
    S.last = r;
    stage.innerHTML = r.svg;
    svg = stage.firstElementChild;
    svg.removeAttribute('width'); svg.removeAttribute('height');
    var idx = MX.indexPage(page());
    page().cells.forEach(function (c) { if (isUnit(c, idx.kids)) { var g = svg.querySelector('[data-id="' + cssEsc(c.id) + '"]'); if (g) g.classList.add('sfd-leaf'); } });
    if (S.live) svg.classList.add('live');
    var ov = document.createElementNS('http://www.w3.org/2000/svg', 'g'); ov.setAttribute('id', 'ov'); svg.appendChild(ov);
    applyView(); drawOverlay(); applyHighlight(); updateChrome();
  }
  function cssEsc(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function applyView() {
    if (!svg) return;
    var w = stage.clientWidth || 800, h = stage.clientHeight || 600;
    svg.setAttribute('viewBox', S.view.x + ' ' + S.view.y + ' ' + w / S.view.k + ' ' + h / S.view.k);
    $('#zlabel').textContent = Math.round(S.view.k * 100) + '%';
    $('#st-zoom').textContent = 'Zoom ' + Math.round(S.view.k * 100) + '%';
  }
  function fit() {
    var vb = S.last.viewBox, mk = document.body.classList.contains('present') && mockFrame(), mb = mk && S.last.bounds.get(mk.id); // presenting a mockup: the page alone, as large as it fits
    if (mb) vb = [mb.x, mb.y, mb.w, mb.h];
    var w = stage.clientWidth || 800, h = stage.clientHeight || 600;
    var k = Math.min((w - (mb ? 16 : 60)) / vb[2], (h - (mb ? 16 : 60)) / vb[3], 1.6);
    if (!(k > 0)) k = 1;
    S.view.k = k; S.view.x = vb[0] - (w / k - vb[2]) / 2; S.view.y = vb[1] - (h / k - vb[3]) / 2;
    applyView(); drawOverlay();
  }
  function zoomAt(f, cx, cy) {
    var rect = stage.getBoundingClientRect();
    if (cx === undefined) { cx = rect.left + rect.width / 2; cy = rect.top + rect.height / 2; }
    var px = S.view.x + (cx - rect.left) / S.view.k, py = S.view.y + (cy - rect.top) / S.view.k;
    var k = Math.max(0.08, Math.min(6, S.view.k * f));
    S.view.x = px - (cx - rect.left) / k; S.view.y = py - (cy - rect.top) / k; S.view.k = k;
    applyView(); drawOverlay();
  }
  function centerOn(id) {
    var b = S.last.bounds.get(id); if (!b) return;
    var w = stage.clientWidth, h = stage.clientHeight;
    S.view.x = b.x + b.w / 2 - w / S.view.k / 2; S.view.y = b.y + b.h / 2 - h / S.view.k / 2; applyView(); drawOverlay();
  }
  function toDiagram(e) { var rect = stage.getBoundingClientRect(); return { x: S.view.x + (e.clientX - rect.left) / S.view.k, y: S.view.y + (e.clientY - rect.top) / S.view.k }; }
  function drawOverlay() {
    var ov = svg && svg.querySelector('#ov'); if (!ov) return;
    var s = '';
    if (S.editing) {
      S.sel.forEach(function (id) {
        var c = cellById(id); if (!c) return;
        if (c.vertex) { var b = S.last.bounds.get(id); if (b) s += '<rect class="sel-box" x="' + (b.x - 3) + '" y="' + (b.y - 3) + '" width="' + (b.w + 6) + '" height="' + (b.h + 6) + '" rx="3"/>'; }
        else if (c.style.curved === '1') { var cv = svg.querySelector('[data-id="' + cssEsc(id) + '"] .sfd-edge'); if (cv) s += '<path class="sel-edge" d="' + cv.getAttribute('d') + '"/>'; }
        else { var pts = S.last.edges.get(id); if (pts) s += '<polyline class="sel-edge" points="' + pts.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"/>'; }
      });
      if (S.sel.size === 1) {
        var only = cellById(Array.from(S.sel)[0]);
        if (only && only.edge) s += edgeHandles(only);
        if (only && only.vertex) { var bb = S.last.bounds.get(only.id), hs = (bb && Math.min(bb.w, bb.h) * S.view.k < 40 ? 7 : 9) / S.view.k; if (bb) [['nw', bb.x, bb.y], ['n', bb.x + bb.w / 2, bb.y], ['ne', bb.x + bb.w, bb.y], ['e', bb.x + bb.w, bb.y + bb.h / 2], ['se', bb.x + bb.w, bb.y + bb.h], ['s', bb.x + bb.w / 2, bb.y + bb.h], ['sw', bb.x, bb.y + bb.h], ['w', bb.x, bb.y + bb.h / 2]].filter(function (hd) { var n = hd[0]; if (isPill(only)) return n === 'e' || n === 'w'; return n.length > 1 || (n === 'n' || n === 's' ? bb.w : bb.h) * S.view.k >= 40; }).forEach(function (hd) { s += '<rect class="handle" data-handle="' + hd[0] + '" x="' + (hd[1] - hs / 2) + '" y="' + (hd[2] - hs / 2) + '" width="' + hs + '" height="' + hs + '" style="cursor:' + hd[0] + '-resize"/>'; }); }
      }
      if (S.connectFrom) { var cb = S.last.bounds.get(S.connectFrom); if (cb) s += '<rect class="sel-box" style="stroke-dasharray:none;stroke-width:3" x="' + (cb.x - 5) + '" y="' + (cb.y - 5) + '" width="' + (cb.w + 10) + '" height="' + (cb.h + 10) + '" rx="5"/>'; }
    }
    if (drag && drag.type === 'marquee' && drag.rect) s += '<rect class="marquee" x="' + drag.rect.x + '" y="' + drag.rect.y + '" width="' + drag.rect.w + '" height="' + drag.rect.h + '"/>';
    ov.innerHTML = s;
  }
  /* ------------------------------------------------ connector handles -- */
  // Like draw.io: a square on each segment moves that segment sideways (the line keeps its right angles), a dot on each
  // bend moves the bend, and the two end handles slide the connector along the edge of its box (drop on another box to
  // reconnect). Double-click a selected connector to add a bend. "Straighten / re-route" clears all of it.
  function edgeHandles(c) {
    var pts = S.last.edges.get(c.id); if (!pts || pts.length < 2) return '';
    var r = 5 / S.view.k, q = 8 / S.view.k, o = '', bow = c.style.curved === '1'; // a curve shapes itself: only its ends move
    for (var k = 0; !bow && k < pts.length - 1; k++) {
      var a = pts[k], b = pts[k + 1], len = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      if (len < 24 / S.view.k) continue;
      var hz = Math.abs(a.y - b.y) < 0.5, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      o += '<rect class="handle ehandle" data-eh="seg:' + k + '" x="' + (mx - q / 2) + '" y="' + (my - q / 2) + '" width="' + q + '" height="' + q + '" style="cursor:' + (hz ? 'ns' : 'ew') + '-resize"/>';
    }
    for (var i = 1; !bow && i < pts.length - 1; i++) o += '<circle class="handle ehandle" data-eh="bend:' + i + '" cx="' + pts[i].x + '" cy="' + pts[i].y + '" r="' + r + '" style="cursor:move"/>';
    if (c.source) o += '<circle class="handle ehandle eend" data-eh="end:0" cx="' + pts[0].x + '" cy="' + pts[0].y + '" r="' + (r * 1.2) + '" style="cursor:crosshair"/>';
    crossingsOf(c).forEach(function (x) { var mine = hopsOver(c, x.other); o += '<circle class="handle xmark' + (mine ? ' on' : '') + '" data-eh="x:' + esc(x.other.id) + '" cx="' + x.x + '" cy="' + x.y + '" r="' + (r * 1.3) + '" style="cursor:pointer"><title>' + (mine ? 'This line hops here: click to let the other line hop' : 'The other line hops here: click to make this line hop') + '</title></circle>'; });
    if (c.target) o += '<circle class="handle ehandle eend" data-eh="end:1" cx="' + pts[pts.length - 1].x + '" cy="' + pts[pts.length - 1].y + '" r="' + (r * 1.2) + '" style="cursor:crosshair"/>';
    return o;
  }
  function idList(v) { return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function setList(c, k, arr) { if (arr.length) c.style[k] = arr.join(','); else delete c.style[k]; }
  function orderOf(c) { return page().cells.indexOf(c); }
  // does connector a hop over connector b where they cross (same rule as the renderer)
  function hopsOver(a, b) {
    if (!a.style.jumpStyle || a.style.jumpStyle === 'none') return false;
    if (idList(a.style.jumpSkip).indexOf(b.id) >= 0) return false;
    if (idList(a.style.jumpOver).indexOf(b.id) >= 0) return true;
    return orderOf(a) > orderOf(b);
  }
  function makeHop(x, y) { // x hops over y at their crossing(s)
    if (!x.style.jumpStyle || x.style.jumpStyle === 'none') x.style.jumpStyle = 'arc';
    setList(x, 'jumpOver', idList(x.style.jumpOver).filter(function (i) { return i !== y.id; }).concat([y.id]));
    setList(x, 'jumpSkip', idList(x.style.jumpSkip).filter(function (i) { return i !== y.id; }));
    setList(y, 'jumpSkip', idList(y.style.jumpSkip).filter(function (i) { return i !== x.id; }).concat([x.id]));
    setList(y, 'jumpOver', idList(y.style.jumpOver).filter(function (i) { return i !== x.id; }));
  }
  // draw.io decides hops by drawing order only (the later line hops). After a crossing is chosen, reorder the connectors
  // so that order gives every chosen hop; then the .drawio file shows the same. Returns false when the choices form a
  // loop (A hops B, B hops C, C hops A), which no order can express.
  function applyHopOrder() {
    var cells = page().cells;
    var slots = [], edges = [];
    cells.forEach(function (c, i) { if (c.edge && (c.source || c.target)) { slots.push(i); edges.push(c); } });
    var pos = {}; edges.forEach(function (e, i) { pos[e.id] = i; });
    var after = {}, indeg = {}; edges.forEach(function (e) { after[e.id] = []; indeg[e.id] = 0; });
    var need = function (first, second) { if (pos[first] === undefined || pos[second] === undefined || first === second) return; if (after[first].indexOf(second) < 0) { after[first].push(second); indeg[second]++; } };
    edges.forEach(function (e) { idList(e.style.jumpOver).forEach(function (y) { need(y, e.id); }); idList(e.style.jumpSkip).forEach(function (y) { need(e.id, y); }); });
    var ready = edges.filter(function (e) { return !indeg[e.id]; }), out = [];
    while (ready.length) {
      ready.sort(function (a, b) { return pos[a.id] - pos[b.id]; });
      var e = ready.shift(); out.push(e);
      after[e.id].forEach(function (id) { if (--indeg[id] === 0) ready.push(edges[pos[id]]); });
    }
    var ok = out.length === edges.length;
    if (!ok) edges.forEach(function (e) { if (out.indexOf(e) < 0) out.push(e); });
    slots.forEach(function (sl, i) { cells[sl] = out[i]; });
    return ok;
  }
  function crossingsOf(c) {
    var A = S.last.edges.get(c.id), out = []; if (!A || c.style.curved === '1') return out;
    S.last.edges.forEach(function (B, id) {
      if (id === c.id) return; var o = cellById(id); if (!o || !o.edge || o.style.curved === '1') return;
      for (var i = 1; i < A.length; i++) for (var j = 1; j < B.length; j++) {
        var a0 = A[i - 1], a1 = A[i], b0 = B[j - 1], b1 = B[j];
        var ah = Math.abs(a0.y - a1.y) < 0.5, bh = Math.abs(b0.y - b1.y) < 0.5, av = Math.abs(a0.x - a1.x) < 0.5, bv = Math.abs(b0.x - b1.x) < 0.5;
        var p = null;
        if (ah && bv) p = { x: b0.x, y: a0.y, ok: b0.x > Math.min(a0.x, a1.x) + 2 && b0.x < Math.max(a0.x, a1.x) - 2 && a0.y > Math.min(b0.y, b1.y) + 2 && a0.y < Math.max(b0.y, b1.y) - 2 };
        else if (av && bh) p = { x: a0.x, y: b0.y, ok: a0.x > Math.min(b0.x, b1.x) + 2 && a0.x < Math.max(b0.x, b1.x) - 2 && b0.y > Math.min(a0.y, a1.y) + 2 && b0.y < Math.max(a0.y, a1.y) - 2 };
        if (p && p.ok) out.push({ x: p.x, y: p.y, other: o });
      }
    });
    return out;
  }
  function parentOff(c) { var p = cellById(c.parent); var b = p && p.vertex ? S.last.bounds.get(p.id) : null; return b ? { x: b.x, y: b.y } : { x: 0, y: 0 }; }
  // a point on (or near) a box edge -> the fixed port draw.io stores (side + fraction), snapped to the side centre when close
  function portFor(b, p) {
    var dl = Math.abs(p.x - b.x), dr = Math.abs(p.x - (b.x + b.w)), dt = Math.abs(p.y - b.y), db = Math.abs(p.y - (b.y + b.h));
    var m = Math.min(dl, dr, dt, db), snapC = 6;
    var fy = Math.max(0, Math.min(1, (p.y - b.y) / b.h)), fx = Math.max(0, Math.min(1, (p.x - b.x) / b.w));
    if (Math.abs(p.y - (b.y + b.h / 2)) < snapC) fy = 0.5;
    if (Math.abs(p.x - (b.x + b.w / 2)) < snapC) fx = 0.5;
    var r4 = function (v) { return Math.round(v * 1000) / 1000; };
    if (m === dl) return { x: 0, y: r4(fy) };
    if (m === dr) return { x: 1, y: r4(fy) };
    if (m === dt) return { x: r4(fx), y: 0 };
    return { x: r4(fx), y: 1 };
  }
  function setPort(c, end, pt) { var k = end === 0 ? 'exit' : 'entry'; c.style[k + 'X'] = String(pt.x); c.style[k + 'Y'] = String(pt.y); c.style[k + 'Dx'] = '0'; c.style[k + 'Dy'] = '0'; if (!c.style.edgeStyle || c.style.edgeStyle === 'none') c.style.edgeStyle = 'orthogonalEdgeStyle'; }
  // pin the drawn route: ports from the drawn ends, bends from the drawn corners
  function pinRoute(c, P) {
    var sb = c.source && S.last.bounds.get(c.source), tb = c.target && S.last.bounds.get(c.target);
    if (sb) setPort(c, 0, portFor(sb, P[0]));
    if (tb) setPort(c, 1, portFor(tb, P[P.length - 1]));
    var po = parentOff(c);
    c.geo.points = P.slice(1, -1).map(function (p) { return { x: Math.round(p.x - po.x), y: Math.round(p.y - po.y) }; });
  }
  function startEdgeDrag(c, eh, pt) {
    var pts = S.last.edges.get(c.id); if (!pts) return null;
    var parts = eh.split(':');
    return { type: 'edge', kind: parts[0], k: +parts[1], cell: c, P: pts.map(function (p) { return { x: p.x, y: p.y }; }), start: pt, moved: false, lsnap: labelSnap() };
  }
  function moveEdgeDrag(d, pt, e) {
    if (!d.moved) { d.moved = true; pushUndo(); }
    var c = d.cell, P = d.P.map(function (p) { return { x: p.x, y: p.y }; }), n = P.length;
    var sn = e.altKey ? 1 : 5, rnd = function (v) { return Math.round(v / sn) * sn; };
    var dx = rnd(pt.x - d.start.x), dy = rnd(pt.y - d.start.y);
    var sb = c.source && S.last.bounds.get(c.source), tb = c.target && S.last.bounds.get(c.target);
    var clampTo = function (b, p, hz) { if (!b) return p; return hz ? { x: p.x, y: Math.max(b.y + 4, Math.min(b.y + b.h - 4, p.y)) } : { x: Math.max(b.x + 4, Math.min(b.x + b.w - 4, p.x)), y: p.y }; };
    if (d.kind === 'seg') {
      var a = P[d.k], b = P[d.k + 1], hz = Math.abs(a.y - b.y) < 0.5;
      var mv = function (i) { if (hz) P[i].y += dy; else P[i].x += dx; };
      mv(d.k); mv(d.k + 1);
      if (d.k === 0) P[0] = clampTo(sb, P[0], hz);
      if (d.k + 1 === n - 1) P[n - 1] = clampTo(tb, P[n - 1], hz);
      if (d.k === 0 && hz) P[1].y = P[0].y; else if (d.k === 0) P[1].x = P[0].x;
      if (d.k + 1 === n - 1 && hz) P[n - 2].y = P[n - 1].y; else if (d.k + 1 === n - 1) P[n - 2].x = P[n - 1].x;
      pinRoute(c, P);
    } else if (d.kind === 'bend') {
      P[d.k] = { x: rnd(pt.x), y: rnd(pt.y) };
      pinRoute(c, P);
    } else if (d.kind === 'end') {
      var end = d.k, over = d.over;
      var box = over ? S.last.bounds.get(over) : (end === 0 ? sb : tb);
      if (!box) return;
      if (over) { if (end === 0) c.source = over; else c.target = over; }
      var oc = cellById(end === 0 ? c.source : c.target), at = isRow(oc) || (oc && oc.style.sfdPill === '1'); // a line joins a field at the middle of its side
      setPort(c, end, at ? { x: end === 0 ? 1 : 0, y: 0.5 } : portFor(box, pt));
    }
    frame();
  }

  function neighbours(id) {
    var ids = new Set([id]);
    var family = new Set([id]); descendants(id).forEach(function (c) { family.add(c.id); ids.add(c.id); });
    page().cells.forEach(function (c) { if (c.edge && (family.has(c.source) || family.has(c.target))) { ids.add(c.id); if (c.source) ids.add(c.source); if (c.target) ids.add(c.target); } });
    page().cells.forEach(function (p) { // a line that runs through a pill: trace it to the far end
      if (p.style.sfdPill !== '1' || !ids.has(p.id)) return;
      descendants(p.id).forEach(function (k) { ids.add(k.id); });
      page().cells.forEach(function (e) { if (e.edge && (e.source === p.id || (e.target === p.id && family.has(p.id)))) { ids.add(e.id); ids.add(e.source); ids.add(e.target); } });
    });
    return ids;
  }
  // real contents of a box: descendants other than decorative parts (the icon inside a card)
  function contentsOf(id) { return descendants(id).filter(function (c) { return c.style.part !== '1' || isPanelPart(c); }); }
  function hasConnectors(id) {
    var family = new Set([id]); descendants(id).forEach(function (c) { family.add(c.id); });
    return page().cells.some(function (c) { return c.edge && (family.has(c.source) || family.has(c.target)); });
  }
  // nothing to trace (a lone widget with no connectors and no contents) means no fading at all
  function traceSet(id) { return hasConnectors(id) || contentsOf(id).length ? neighbours(id) : null; }
  // A page mockup has no connectors to trace: Highlight is a spotlight on the part of the page under the pointer.
  function blockAt(pt) {
    var id = null;
    svg.querySelectorAll('.sfd-cell').forEach(function (o) {
      var c = cellById(o.getAttribute('data-id')), b = c && c.style.sfdBlock && S.last.bounds.get(c.id);
      if (b && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) id = c.id;
    });
    return id;
  }
  function spotlight() {
    var old = svg.querySelector('#spot'), f = mockFrame(); if (old) old.remove();
    if (!f) return false;
    var ids = S.query ? S.matches : S.highlight && S.hover ? [S.hover] : [], F = S.last.bounds.get(f.id);
    ids = ids.filter(function (id) { return S.last.bounds.has(id); });
    if (!ids.length || !F) return true;
    var rr = function (b, r) { r = Math.min(r, b.w / 2, b.h / 2); return 'M' + (b.x + r) + ' ' + b.y + 'h' + (b.w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (b.h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + r + 'h' + (2 * r - b.w) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + -r + 'v' + (2 * r - b.h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + -r + 'z'; };
    var holes = ids.map(function (id) { var b = S.last.bounds.get(id), c = cellById(id), pad = S.query ? 2 : c.style.fillColor === 'none' ? 4 : 0; return rr({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }, S.query ? 6 : c.style.rounded === '1' ? (parseFloat(c.style.arcSize) || 16) / 2 : 8); });
    // each hole is cut from the shade with a mask, so holes may overlap
    var g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('id', 'spot');
    g.innerHTML = '<mask id="spot-m" maskUnits="userSpaceOnUse" x="' + F.x + '" y="' + F.y + '" width="' + F.w + '" height="' + F.h + '"><path fill="#fff" d="' + rr(F, 12) + '"/><path fill="#000" d="' + holes.join('') + '"/></mask>' +
      '<path class="spot-shade" mask="url(#spot-m)" d="' + rr(F, 12) + '"/><path class="spot-ring" d="' + holes.join('') + '"/>';
    svg.insertBefore(g, svg.querySelector('#ov'));
    return true;
  }
  function applyHighlight() {
    if (!svg) return;
    if (spotlight()) { svg.classList.remove('dim'); return; }
    svg.querySelectorAll('.hl').forEach(function (g) { g.classList.remove('hl'); });
    var ids = null;
    if (S.query && S.matches.length) ids = new Set(S.matches);
    else if (S.highlight && !S.editing && (S.focus || S.hover)) ids = traceSet(S.focus || S.hover);
    svg.classList.toggle('dim', !!ids);
    if (ids) ids.forEach(function (id) { var g = svg.querySelector('[data-id="' + cssEsc(id) + '"]'); if (g) g.classList.add('hl'); });
  }
  function updateChrome() {
    var p = page();
    $('#title').textContent = document.title;
    var tabs = $('#tabs');
    // view mode: a row of tabs; edit mode (busy bar): one Pages menu listing them top to bottom
    var np = file.pages.length, pmOpen = tabs.querySelector('.menu.open');
    tabs.innerHTML = np > 1 ? '<span class="pg-tabs">' + file.pages.map(function (pg, i) { return '<button class="btn' + (i === S.page ? ' on' : '') + '" data-page="' + i + '">' + esc(pg.name) + '</button>'; }).join('') + '</span>' +
      '<div class="menu pg-menu"><button class="btn tb" data-menu aria-haspopup="menu" title="Page: ' + esc(file.pages[S.page].name) + '" aria-label="Pages, ' + esc(file.pages[S.page].name) + '">' + tic('pages') + '<span class="pg-n">' + (S.page + 1) + ' / ' + np + '</span>' + tic('chevron') + '</button><div class="pop" role="menu"><div class="pop-h">Pages</div>' +
      file.pages.map(function (pg, i) { return '<button data-page="' + i + '" role="menuitemradio" aria-checked="' + (i === S.page) + '"' + (i === S.page ? ' class="cur"' : '') + '>' + tic('pages') + '<span class="mi-t">' + esc(pg.name) + '</span>' + tic('check') + '</button>'; }).join('') + '</div></div>' : '';
    if (pmOpen) closeMenus();
    var idx = MX.indexPage(p), nodes = 0, edges = 0;
    p.cells.forEach(function (c) { if (c.edge && (c.source || c.target)) edges++; else if (c.connectable !== '0' && isUnit(c, idx.kids) && !('text' in c.style)) nodes++; });
    // table-style types are made of cells, not boxes a connector can attach to: no "0 boxes · 0 connectors"
    $('#st-count').textContent = mockFrame() ? '' : [nodes || edges ? nodes + ' boxes · ' + edges + ' connectors' : '', file.pages.length > 1 ? 'page ' + (S.page + 1) + ' of ' + file.pages.length : ''].filter(Boolean).join(' · ');
    $('#st-mode').textContent = S.editing ? (S.tool === 'connect' ? 'Connect: click the source box, then the target' : 'Editing: drag to move, double-click to edit text' + (mockFrame() ? ', Ctrl + click a tab or button to use it' : '')) : idleText();
    $('#st-dirty').textContent = S.dirty ? 'Unsaved edits: Export, then Save HTML or Download .drawio' : '';
    $('#st-dirty').className = S.dirty ? 'dirty' : '';
    var setTb = function (id, icon, label) { var b = $('#' + id); b.innerHTML = tic(icon) + '<span class="tl">' + label + '</span>'; b.setAttribute('aria-label', label); };
    $('#edit').classList.toggle('on', S.editing); setTb('edit', S.editing ? 'check' : 'pencil', S.editing ? 'Done' : 'Edit');
    $('#live').classList.toggle('on', S.live); $('#live').setAttribute('aria-pressed', S.live ? 'true' : 'false');
    $('#hl').classList.toggle('on', S.highlight); $('#hl').setAttribute('aria-pressed', S.highlight ? 'true' : 'false');
    setTb('theme', S.theme === 'dark' ? 'sun' : 'moon', S.theme === 'dark' ? 'Light' : 'Dark');
    $('#connect').classList.toggle('on', S.tool === 'connect');
    try { hdrSync(); } catch (e) { /* header variants not read yet */ }
    $('#undo').disabled = !S.undo.length; $('#redo').disabled = !S.redo.length;
    document.body.classList.toggle('editing', S.editing);
    renderInspector();
  }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toggleLive() { S.live = !S.live; render(); if (S.live && !page().cells.some(MX.isConnector)) toast('No connectors to animate on this page'); }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2400); }

  /* -------------------------------------------------------- inspector -- */
  function hex(v, d) { var c = MX.normColor(v); return c || d; }
  /* ------------------------------------------------------------ icons -- */
  // 24px line icons from Lucide (ISC licence, see THIRD-PARTY-NOTICES), drawn with currentColor
  var ICONS = {
    bold: '<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>',
    italic: '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>',
    underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/>',
    list: '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
    listOrdered: '<path d="M10 12h11"/><path d="M10 18h11"/><path d="M10 6h11"/><path d="M4 10h2"/><path d="M4 6h1v4"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    letter: '<path d="m6 17 6-13 6 13"/><path d="M8.3 12h7.4"/>',
    size: '<path d="M21 14h-5"/><path d="M16 16v-3.5a2.5 2.5 0 0 1 5 0V16"/><path d="M4.5 13h6"/><path d="m3 16 4.5-9 4.5 9"/>',
    eraser: '<path d="M4 7V4h16v3"/><path d="M5 20h6"/><path d="M13 4 8 20"/><path d="m15 15 5 5"/><path d="m20 15-5 5"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    square: '<rect width="18" height="14" x="3" y="5" rx="3"/>',
    swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    copyAll: '<path d="M20 6 9 17l-5-5"/>',
    in: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    icoDefault: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9.5v5"/><path d="M5.5 12h5"/>',
    icoLeft: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="6" y="10" width="4" height="4" rx="1" fill="currentColor"/>',
    icoTL: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="6" y="7" width="4" height="4" rx="1" fill="currentColor"/>',
    icoTR: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="14" y="7" width="4" height="4" rx="1" fill="currentColor"/>',
    icoRight: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="14" y="10" width="4" height="4" rx="1" fill="currentColor"/>',
    icoAbove: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="10" y="6.5" width="4" height="4" rx="1" fill="currentColor"/><path d="M8 15h8"/>',
    icoBelow: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h8"/><rect x="10" y="13.5" width="4" height="4" rx="1" fill="currentColor"/>',
    icoHide: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m4 5 16 14"/>',
    lblAbove: '<path d="M3 16h18"/><path d="M7 9h10"/><path d="M9 6h6"/>',
    lblOn: '<path d="M3 12h4"/><path d="M17 12h4"/><rect x="8" y="9" width="8" height="6" rx="1.5"/>',
    lblBelow: '<path d="M3 8h18"/><path d="M7 15h10"/><path d="M9 18h6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    tabText: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a1 1 0 0 1 3 3l-9 9a2 2 0 0 1-.9.5l-2.9.8a.5.5 0 0 1-.6-.6l.8-2.9a2 2 0 0 1 .5-.9z"/>',
    tabStyle: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r="1" fill="currentColor"/><circle cx="17.5" cy="10.5" r="1" fill="currentColor"/><circle cx="6.5" cy="12.5" r="1" fill="currentColor"/><circle cx="8.5" cy="7.5" r="1" fill="currentColor"/>',
    flipTB: '<rect x="8" y="3" width="8" height="5" rx="1.5"/><rect x="2" y="16" width="8" height="5" rx="1.5"/><rect x="14" y="16" width="8" height="5" rx="1.5"/><path d="M12 8v4M6 16v-4h12v4"/>',
    flipLR: '<rect x="2" y="9" width="7" height="6" rx="1.5"/><rect x="15" y="3" width="7" height="6" rx="1.5"/><rect x="15" y="15" width="7" height="6" rx="1.5"/><path d="M9 12h3M15 6h-3v12h3"/>',
    tabLayout: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    bTL: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="5.5" y="6.5" width="6" height="4" rx="1" fill="currentColor"/>',
    bTR: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="12.5" y="6.5" width="6" height="4" rx="1" fill="currentColor"/>',
    bBL: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="5.5" y="13.5" width="6" height="4" rx="1" fill="currentColor"/>',
    bTC: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="9" y="6.5" width="6" height="4" rx="1" fill="currentColor"/>',
    bBC: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="9" y="13.5" width="6" height="4" rx="1" fill="currentColor"/>',
    bBR: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="12.5" y="13.5" width="6" height="4" rx="1" fill="currentColor"/>',
    eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c4.8 0 8.9 3 10 7a10.6 10.6 0 0 1-1.65 3.06"/><path d="M6.6 6.6A10.4 10.4 0 0 0 2 12c1.1 4 5.2 7 10 7 1.9 0 3.7-.5 5.3-1.4"/><path d="M14.1 14.1a3 3 0 0 1-4.2-4.2"/><path d="m2 2 20 20"/>',
    alStart: '<path d="M3 16h18"/><rect x="3" y="7" width="8" height="5" rx="1.5"/>',
    alCentre: '<path d="M3 16h18"/><rect x="8" y="7" width="8" height="5" rx="1.5"/>',
    alEnd: '<path d="M3 16h18"/><rect x="13" y="7" width="8" height="5" rx="1.5"/>',
    vTop: '<path d="M4 3h16"/><path d="m8 11 4-4 4 4"/><path d="M12 7v14"/>',
    vMiddle: '<path d="M4 12h16"/><path d="m8 5 4 4 4-4"/><path d="M12 2v7"/><path d="m8 19 4-4 4 4"/><path d="M12 22v-7"/>',
    vBottom: '<path d="M4 21h16"/><path d="m8 13 4 4 4-4"/><path d="M12 3v14"/>',
    arL: '<path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="8" height="4" rx="1"/>',
    arCH: '<path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="7" y="14" width="10" height="4" rx="1"/>',
    arR: '<path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="9" y="14" width="8" height="4" rx="1"/>',
    arT: '<path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="8" rx="1"/>',
    arCV: '<path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="7" width="4" height="10" rx="1"/>',
    arB: '<path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="9" width="4" height="8" rx="1"/>',
    arDH: '<path d="M4 3v18"/><path d="M20 3v18"/><rect x="9" y="7" width="6" height="10" rx="1"/>',
    arDV: '<path d="M3 4h18"/><path d="M3 20h18"/><rect x="7" y="9" width="10" height="6" rx="1"/>',
    arSW: '<path d="M3 12h18"/><path d="m6 9-3 3 3 3"/><path d="m18 9 3 3-3 3"/>',
    arSH: '<path d="M12 3v18"/><path d="m9 6 3-3 3 3"/><path d="m9 18 3 3 3-3"/>',
    noColour: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
    bRect: '<rect x="4" y="8" width="16" height="9" rx="2.5"/>',
    bCircle: '<circle cx="12" cy="12" r="7"/>',
    bIn: '<rect x="3" y="4" width="18" height="16" rx="3"/><rect x="13" y="7" width="5" height="4" rx="1" fill="currentColor"/>',
    bEdge: '<rect x="3" y="7" width="15" height="13" rx="3"/><circle cx="18" cy="7" r="3.5" fill="currentColor"/>',
    rAll: '<path d="M4 10V7a3 3 0 0 1 3-3h3"/><path d="M14 4h3a3 3 0 0 1 3 3v3"/><path d="M20 14v3a3 3 0 0 1-3 3h-3"/><path d="M10 20H7a3 3 0 0 1-3-3v-3"/>',
    rEach: '<path d="M4 10V7a3 3 0 0 1 3-3h3"/><path d="M14 4h6v6"/><path d="M20 14v3a3 3 0 0 1-3 3h-3"/><path d="M10 20H4v-6"/>',
    alignLeft: '<path d="M15 12H3"/><path d="M17 18H3"/><path d="M21 6H3"/>',
    alignCenter: '<path d="M17 12H7"/><path d="M19 18H5"/><path d="M21 6H3"/>',
    alignRight: '<path d="M21 12H9"/><path d="M21 18H7"/><path d="M21 6H3"/>',
    spacing: '<path d="M4 3h16"/><path d="M4 21h16"/><path d="m9 8 3-3 3 3"/><path d="m9 16 3 3 3-3"/><path d="M12 5v14"/>',
    up: '<path d="M3 17h4c2 0 2.5-6 5-6s3 6 5 6h4"/>',
    down: '<path d="M3 12h18"/><path d="M12 3v18"/>',
    front: '<rect x="8" y="8" width="8" height="8" rx="2"/><path d="M4 10a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2"/><path d="M14 20a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2"/>',
    back: '<rect x="14" y="14" width="8" height="8" rx="2"/><rect x="2" y="2" width="8" height="8" rx="2"/><path d="M7 14v1a2 2 0 0 0 2 2h1"/><path d="M14 7h1a2 2 0 0 1 2 2v1"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>'
  };
  function ic(name) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || TBI[name] || '') + '</svg>'; }
  function vbtn(v, icon, title) { return '<button type="button" class="rt-btn" data-valign="' + v + '" title="' + esc(title) + '" aria-label="' + esc(title) + '" aria-pressed="false">' + ic(icon) + '</button>'; }
  // Vertical place of the text. A box with its own text: draw.io's verticalAlign. A card whose text sits in inner text
  // boxes: the text group (and an icon beside it) moves to the top, the middle or the bottom of the card.
  // The text of a shape is its own label, or the text boxes that are parts of it (title, detail lines). Shapes that only sit
  // inside it (the cards in a zone) have their own controls, so they are not listed with it.
  function isTextPart(k) { return !!(k && k.vertex && !k.edge && (k.style.part === '1' || 'text' in k.style || k.connectable === '0') && !(k.style.shape === 'image' && k.style.image) && !isBadge(k) && !isDot(k) && !isPanelPart(k)); }
  function ownTexts(c) { return page().cells.filter(function (k) { return k.parent === c.id && isTextPart(k) && !isLinkTag(k) && plain(k.value) && !keyOf(k) && !insideKey(k, c); }); }
  function holdsShapes(c) { return page().cells.some(function (k) { return k.parent === c.id && k.vertex && !isTextPart(k) && !(k.style.shape === 'image' && k.style.image) && !isBadge(k) && !isDot(k) && !k.style.sfdLabelOf; }); }
  function vGroup(card) {
    var kids = page().cells.filter(function (k) { return k.vertex && k.parent === card.id && k.geo && !k.geo.relative && !isBadge(k) && !isDot(k) && ((plain(k.value) && isTextPart(k)) || (k.style.shape === 'image' && k.style.image && k.style.opacity !== '0')); });
    if (!kids.length) return null;
    var y0 = Math.min.apply(null, kids.map(function (k) { return k.geo.y; })), y1 = Math.max.apply(null, kids.map(function (k) { return k.geo.y + k.geo.h; }));
    return { kids: kids, y0: y0, y1: y1 };
  }
  function vNow(cards, targets) {
    if (cards) { var G = vGroup(cards); if (!G) return 'middle'; var h = cards.geo.h, top = G.y0, bot = h - G.y1; return Math.abs(top - bot) <= 4 ? 'middle' : top < bot ? 'top' : 'bottom'; }
    var c = targets && targets[0]; return (c && c.style.verticalAlign) || 'middle';
  }
  function setV(card, targets, v) {
    if (card) {
      var G = vGroup(card); if (!G) return;
      var pad = 8, gh = G.y1 - G.y0, b = badgeOf(card), topPad = b && b.style.opacity !== '0' && !/^b/.test(badgePos(b)) ? Math.max(pad, b.geo.y + b.geo.h + 2) : pad;
      var ny = v === 'top' ? topPad : v === 'bottom' ? card.geo.h - gh - pad : (card.geo.h - gh) / 2;
      var dy = Math.round(ny - G.y0); G.kids.forEach(function (k) { k.geo.y += dy; });
      return;
    }
    targets.forEach(function (c) {
      if (v === 'middle') delete c.style.verticalAlign; else c.style.verticalAlign = v;
      // an icon beside the text (not in a corner, not hidden) follows it up or down
      var ico = iconOf(c), p = iconPos(c);
      if (ico && plain(c.value) && (p === 'left' || p === 'right' || p === 'above' || p === 'below')) placeIcon(c, p);
      else if (ico && (p === 'default' || p === 'left' || p === 'right')) {
        var st = c.style; if (!st.sfdIcoBase) st.sfdIcoBase = [ico.geo.x, ico.geo.y, st.spacingLeft === undefined ? '' : st.spacingLeft, st.spacingRight === undefined ? '' : st.spacingRight, st.spacingTop === undefined ? '' : st.spacingTop, st.spacingBottom === undefined ? '' : st.spacingBottom, ico.geo.w].join(',');
        var pt = 2 + (parseFloat(st.spacingTop) || 0), pb = 2 + (parseFloat(st.spacingBottom) || 0), sh = ico.geo.h, H = c.geo.h;
        ico.geo.y = Math.round(v === 'top' ? Math.max(6, pt) : v === 'bottom' ? H - sh - Math.max(6, pb) : (H - bandOf(c) - sh) / 2);
      }
    });
  }
  function abtn(v, icon, title) { return '<button type="button" class="rt-btn" data-align="' + v + '" title="' + esc(title) + ' (applies to the whole text box)" aria-label="' + esc(title) + '" aria-pressed="false">' + ic(icon) + '</button>'; }
  // alignment belongs to the text box (draw.io's align style), so it lights from the box being edited
  function alignOf(i) { var t = RT_TARGETS[i] || RT_TARGETS[0] || []; var c = t[0]; return (c && c.style.align) || 'center'; }
  function alignState(i) { var a = alignOf(i); inspector.querySelectorAll('[data-align]').forEach(function (b) { var on = b.getAttribute('data-align') === a; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
  function tbtn(k, icon, title) { return '<button type="button" class="rt-btn" data-rt="' + k + '" title="' + esc(title) + '" aria-label="' + esc(title) + '" aria-pressed="false">' + ic(icon) + '</button>'; }
  function ibtn(id, icon, label, title, extra) { return '<button type="button" class="ibtn' + (extra ? ' ' + extra : '') + '" id="' + id + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + ic(icon) + '<span>' + esc(label) + '</span></button>'; }
  // A card's text, piece by piece (its own text, or the inner text boxes: eyebrow, title, detail lines), with each
  // piece's look, so the side panel can show the card the way it reads on the canvas instead of one run-on line.
  function cardParts(c) {
    var out = [];
    (plain(c.value) ? [c] : ownTexts(c)).forEach(function (k) {
      tmParseCell(k).segs.forEach(function (ln) { var o = tmLook(ln, k.style); if (!o.blank) out.push({ cell: k, text: o.text, html: cleanRich(ln), size: o.size, bold: o.bold, mono: o.mono, spaced: o.spaced }); });
    });
    // the number of a note stands in a circle of its own, the name of the card is what follows
    if (c.style.sfdSec && out.length > 1 && out[0].cell.style.sfdSp === undefined && /^\d+$/.test(out[0].text) && out.some(function (p) { return p.cell.style.sfdSp === 'name'; })) out.shift();
    return out;
  }
  function cardTitle(c) {
    var ps = cardParts(c), hd = !ps.length && c.style.sfdLife === '1' && cellById(c.parent); if (hd) return { title: cardTitle(hd).title, eyebrow: '', rest: [] }; // a lifeline goes by the name of its box
    if (!ps.length) return { title: plain(c.tooltip) || (c.style.shape === 'image' ? 'Icon' : c.id), eyebrow: '', rest: [] };
    var M = tmBuild(c), E = tmEntries(M), nb = function (a, z) { return E.slice(a, z).filter(function (e) { return !e.look.blank; }); };
    var tb = M.boxes.filter(function (k) { return k.kind === 'title'; })[0], eb = M.boxes.filter(function (k) { return k.kind === 'eyebrow'; })[0];
    var ti = nb(0, tb.a).length, tn = nb(tb.a, tb.a + tb.n).length || 1;
    return { title: ps.slice(ti, ti + tn).map(function (p) { return p.text; }).join(' ') || c.id, eyebrow: eb && eb.n ? nb(eb.a, eb.a + eb.n).map(function (e) { return e.look.text; }).join(' · ') : '', rest: ps.slice(ti + tn), label: (M.boxes.filter(function (k) { return k.kind === 'body'; })[0] || { label: 'Body' }).label, all: ps, ti: ti };
  }
  function unitName(c) { if (isPill(c)) return unitName(cellById(c.parent)); var t = plain(c.value); if (!t && c.vertex) { var D = descendants(c.id), k = (c.style.sfdSec && D.filter(function (x) { return x.style.sfdSp === 'name' && plain(x.value); })[0]) || D.filter(function (x) { return plain(x.value); })[0]; t = k ? plain(k.value) : ''; } return t || plain(c.tooltip) || c.id; }
  // a box as one end of a connector: its title alone, as the view mode panel names it
  function endName(c) { if (isPill(c)) return endName(cellById(c.parent)); var t = cardTitle(c).title; return t && t !== c.id ? t : unitName(c); }
  // light the toolbar buttons for the formatting at the cursor
  // Lists are plain line prefixes ("\u2022 " and "1. "), exactly what draw.io and every export show, so the editor
  // edits those prefixes directly instead of building HTML lists that look different from the saved text.
  var RT_BUL = /^\s*\u2022\s*/, RT_NUM = /^\s*(\d+)[.)]\s+/;
  function rtLines(bx) {
    var lines = [], cur = null;
    var open = function () { cur = { texts: [] }; lines.push(cur); };
    var walk = function (n) {
      Array.prototype.forEach.call(n.childNodes, function (ch) {
        if (ch.nodeType === 3) { cur.texts.push(ch); return; }
        if (ch.nodeType !== 1) return;
        if (ch.tagName === 'BR') { open(); return; }
        if (/^(DIV|P|LI|UL|OL)$/.test(ch.tagName)) { if (cur.texts.length) open(); walk(ch); if (cur.texts.length) open(); return; }
        walk(ch);
      });
    };
    open(); walk(bx);
    return lines.filter(function (l) { return l.texts.some(function (t) { return /\S/.test(t.nodeValue); }); }).map(function (l) {
      var first = l.texts.filter(function (t) { return /\S/.test(t.nodeValue); })[0];
      var text = l.texts.map(function (t) { return t.nodeValue; }).join('');
      return { texts: l.texts, first: first, text: text, bul: RT_BUL.test(text), num: RT_NUM.test(text) };
    });
  }
  function rtLinesInSel(bx, lines) {
    var sel = window.getSelection(); if (!sel.rangeCount) return [];
    var r = sel.getRangeAt(0); if (!bx.contains(r.startContainer)) return [];
    var hit = lines.filter(function (l) { return l.texts.some(function (t) { try { return r.intersectsNode(t) && !(r.collapsed === false && r.endContainer === t && r.endOffset === 0 && t !== r.startContainer); } catch (e) { return false; } }); });
    if (hit.length) return r.collapsed ? hit.slice(0, 1) : hit;
    // the caret sits between nodes: the first line that ends after it
    for (var i = 0; i < lines.length; i++) { var lt = lines[i].texts[lines[i].texts.length - 1]; try { if (r.comparePoint(lt, lt.nodeValue.length) >= 0) return [lines[i]]; } catch (e) { /* not comparable */ } }
    return lines.length ? [lines[lines.length - 1]] : [];
  }
  function rtStrip(l) { var t = l.first; if (t) t.nodeValue = t.nodeValue.replace(/^\s*(\u2022\s*|\d+[.)]\s+)/, ''); }
  function rtMark(l, m) { var t = l.first; if (t) t.nodeValue = m + t.nodeValue.replace(/^\s+/, ''); }
  // every unbroken run of numbered lines counts 1, 2, 3 ...
  function rtRenumber(bx) {
    var n = 0, sel = window.getSelection(), an = sel.rangeCount ? sel.anchorNode : null, ao = sel.rangeCount ? sel.anchorOffset : 0, moved = false;
    rtLines(bx).forEach(function (l) {
      if (l.num && l.first) {
        n++;
        var old = l.first.nodeValue, neu = old.replace(/^(\s*)\d+([.)])/, '$1' + n + '$2');
        if (neu !== old) { l.first.nodeValue = neu; if (l.first === an) { ao = Math.max(0, Math.min(neu.length, ao + neu.length - old.length)); moved = true; } }
      } else n = 0;
    });
    // changing a text node's value drops the caret to its start: put it back where it was
    if (moved) { try { var r = document.createRange(); r.setStart(an, ao); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); } catch (e) { /* node gone */ } }
  }
  function rtList(bx, kind) {
    var lines = rtLines(bx), pick = rtLinesInSel(bx, lines); if (!pick.length) return false;
    var allOn = pick.every(function (l) { return kind === 'ul' ? l.bul : l.num; });
    pick.forEach(function (l) { rtStrip(l); if (!allOn) rtMark(l, kind === 'ul' ? '\u2022 ' : '1. '); });
    rtRenumber(bx);
    rtHang(bx);
    // changing the text of a line drops the selection off it: select the same lines again, so the next click reaches them all
    var ft = pick[0].texts.filter(function (t) { return bx.contains(t); }), lt = pick[pick.length - 1].texts.filter(function (t) { return bx.contains(t); });
    if (ft.length && lt.length) { try { var r = document.createRange(), e = lt[lt.length - 1]; r.setStart(ft[0], 0); r.setEnd(e, e.nodeValue.length); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch (x) { /* nodes gone */ } }
    return true;
  }
  // Hanging indent in the text box: each list line sits in a block with padding-left and a negative text-indent equal to
  // its marker's width, so wrapped lines start under the text (like Word and Google Docs). Other lines lose it again.
  var RT_MEASURE = null;
  function rtMarkW(text, el) { try { RT_MEASURE = RT_MEASURE || document.createElement('canvas').getContext('2d'); RT_MEASURE.font = getComputedStyle(el).font; return Math.ceil(RT_MEASURE.measureText(text).width); } catch (e) { return 10; } }
  function rtHang(bx) {
    var isBr = function (n) { return n && n.nodeType === 1 && n.tagName === 'BR'; };
    var isBlk = function (n) { return n && n.nodeType === 1 && /^(DIV|P)$/.test(n.tagName); };
    rtLines(bx).forEach(function (l) {
      if (!l.first) return;
      var mk = l.text.match(/^\s*(\u2022\s*|\d+[.)]\s+)/);
      // the block that holds just this line, if any
      var top = l.texts[0]; while (top.parentNode && top.parentNode !== bx && !isBlk(top.parentNode)) top = top.parentNode;
      var par = top.parentNode, blk = par && par !== bx && rtLines(par).length <= 1 ? par : null;
      if (!mk) { if (blk && blk.classList.contains('rt-li')) { blk.classList.remove('rt-li'); blk.style.paddingLeft = ''; blk.style.textIndent = ''; } return; }
      if (!blk) {
        // wrap the line: from the node after the previous <br> to the node before the next <br>
        var a = top, z = top;
        while (a.previousSibling && !isBr(a.previousSibling) && !isBlk(a.previousSibling)) a = a.previousSibling;
        while (z.nextSibling && !isBr(z.nextSibling) && !isBlk(z.nextSibling)) z = z.nextSibling;
        blk = document.createElement('div'); a.parentNode.insertBefore(blk, a);
        var n = a; while (n) { var nx = n.nextSibling; blk.appendChild(n); if (n === z) break; n = nx; }
        if (isBr(blk.nextSibling)) blk.parentNode.removeChild(blk.nextSibling);
        if (isBr(blk.previousSibling)) blk.parentNode.removeChild(blk.previousSibling);
      }
      var w = rtMarkW(mk[0], l.first.parentNode || bx);
      blk.classList.add('rt-li'); blk.style.paddingLeft = w + 'px'; blk.style.textIndent = (-w) + 'px';
    });
  }
  function rtLineKind(bx) { var a = rtLinesInSel(bx, rtLines(bx))[0]; return a ? (a.bul ? 'ul' : a.num ? 'ol' : '') : ''; }
  function rtBoxBase(bx) { var t = (RT_TARGETS[+(bx && bx.getAttribute('data-rt-i')) || 0] || [])[0]; return t ? (parseFloat(t.style.fontSize) || 12) : 12; }
  function rtSizeAt() {
    var bx = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('rt-box') ? document.activeElement : inspector.querySelector('.rt-box');
    if (!bx) return 12;
    var sel = window.getSelection(), n = sel.rangeCount ? sel.anchorNode : null;
    if (!n || !bx.contains(n)) {
      // nothing in the box picked yet: the size most of its text is in (by length), counting the box's own size for plain text
      var base = rtBoxBase(bx), tally = {}, tw = document.createTreeWalker(bx, NodeFilter.SHOW_TEXT), t;
      while ((t = tw.nextNode())) {
        var len = t.nodeValue.replace(/\s+/g, '').length; if (!len) continue;
        var e2 = t.parentNode, sz = base; while (e2 && e2 !== bx) { if (e2.style && e2.style.fontSize) { sz = Math.round(parseFloat(e2.style.fontSize)); break; } e2 = e2.parentNode; }
        tally[sz] = (tally[sz] || 0) + len;
      }
      var best = base, bn = -1; Object.keys(tally).forEach(function (k) { if (tally[k] > bn) { bn = tally[k]; best = +k; } });
      return best;
    }
    var el = n.nodeType === 3 ? n.parentNode : n;
    while (el && el !== bx) { if (el.style && el.style.fontSize) return Math.round(parseFloat(el.style.fontSize)); el = el.parentNode; }
    return rtBoxBase(bx);
  }
  function rtSizeShow() { var v = document.getElementById('rt-sizeval'); if (v) v.textContent = rtSizeAt(); }
  function rtState() {
    rtSizeShow();
    var a = document.activeElement; if (!a || !a.classList || !a.classList.contains('rt-box')) return;
    var map = { bold: 'bold', italic: 'italic', underline: 'underline' }, lk = rtLineKind(a);
    inspector.querySelectorAll('.rt-btn[data-rt]').forEach(function (b) {
      var k = b.getAttribute('data-rt'), on = false;
      try { if (k === 'ul' || k === 'ol') on = lk === k; else if (map[k]) on = document.queryCommandState(map[k]); else if (k === 'mono') on = /mono/i.test(String(document.queryCommandValue('fontName'))); } catch (e) { on = false; }
      b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  document.addEventListener('selectionchange', rtState);

  /* -------------------------------------------------- icon placement -- */
  // The icon is the box's picture child. Moving it also moves the text out of its way (the box's own text through its
  // left / right / top spacing, inner text boxes by sliding them), and every first position is kept so "As drawn" restores it.
  /* --------------------------------------------------------- link tags -- */
  // A small tag in a card that opens a link (the drill-down "Instruction diagram" tag): a part with its own link.
  function isLinkTag(k) { return !!(k && k.vertex && k.link && k.style.part === '1' && k.style.shape !== 'image'); }
  function linkTagOf(c) { return c && c.vertex ? page().cells.filter(function (k) { return k.parent === c.id && isLinkTag(k); })[0] || null : null; }
  function linkPos(card, t) { var mid = t.geo.x + t.geo.w / 2 - card.geo.w / 2; return Math.abs(mid) < 3 ? 'c' : mid < 0 ? 'l' : 'r'; }
  function placeLink(card, t, pos) { var W = card.geo.w, w = t.geo.w; t.geo.x = Math.round(pos === 'l' ? 12 : pos === 'c' ? (W - w) / 2 : W - w - 12); }
  function addLinkTag(card) {
    var t = { id: newId(card.id + '_link'), vertex: true, parent: card.id, connectable: '0', value: '', link: card.link || 'https://', style: { html: '1', rounded: '1', arcSize: '18', absoluteArcSize: '1', fillColor: '#0176d3', strokeColor: 'none', fontFamily: 'Inter', fontColor: '#ffffff', fontSize: '9', fontStyle: '1', part: '1' }, geo: { x: 0, y: Math.max(4, card.geo.h - 26), w: 80, h: 18, relative: false } };
    if (!card.link) card.link = t.link;
    card.geo.h += 24; card.style.sfdLinkGrow = '24'; makeRoom(card, 24); t.geo.y = card.geo.h - 26 - bandOf(card); // room for the tag under the text
    var cs = page().cells, at = cs.indexOf(card); cs.forEach(function (k, i) { if (k.parent === card.id) at = Math.max(at, i); }); cs.splice(at + 1, 0, t);
    t.geo.x = card.geo.w; setLinkText(card, t, 'Open link \u25b8'); placeLink(card, t, 'r');
    return t;
  }
  function setLinkText(card, t, text) {
    var pos = linkPos(card, t), m = null, st = t.style;
    t.value = esc(text);
    try { m = MX.measureLabel(t.value, { html: '1', fontFamily: st.fontFamily, fontSize: st.fontSize || '8' }, 0); } catch (e) { m = null; }
    t.geo.w = Math.min(card.geo.w - 24, Math.max(40, Math.ceil((m ? m.w : text.length * 5) + 16)));
    placeLink(card, t, pos);
  }

  /* ------------------------------------------------------------ badges -- */
  // The small numbered tag in a card's corner (step 1, 2, 3...). It is a child box whose id ends in _badge.
  function isBadge(k) { return !!(k && k.vertex && (/_badge$/.test(k.id) || k.style.sfdBadge === '1')); }
  function levelOf(c) { return c && c.vertex ? page().cells.filter(function (k) { return k.parent === c.id && k.style.sfdLevel; })[0] || null : null; } // the chip L0, L1, L2 on a process
  function badgeOf(c) { if (!c || !c.vertex) return null; return page().cells.filter(function (k) { return k.parent === c.id && isBadge(k); })[0] || null; }
  // the card's line colour, unless it is too pale to read on white: then its text colour
  function lum(hex) { var n = parseInt(String(hex).slice(1), 16); if (isNaN(n)) return 1; var r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
  function badgeColour(card) { var c = MX.normColor(card.style.strokeColor); if (c && lum(c) < 0.6) return c; var t = MX.normColor(card.style.fontColor); return t && lum(t) < 0.6 ? t : '#0176d3'; }
  function badgeHtml(text, col) { return '<font style="font-family:JetBrains Mono;font-size:8px" color="' + col + '">' + esc(text) + '</font>'; }
  function badgeW(text) { var m = null; try { m = MX.measureLabel(badgeHtml(text, '#000000'), { html: '1', fontFamily: 'JetBrains Mono', fontSize: '8' }, 0); } catch (e) { m = null; } return Math.max(20, Math.ceil((m ? m.w : String(text).length * 5) + 10)); }
  function badgePos(b) { return (b && b.style.sfdBadgePos) || 'tr'; }
  function badgeOnEdge(b) { return !!(b && b.style.sfdBadgeEdge === '1'); }
  function badgeCircle(b) { return !!(b && 'ellipse' in b.style); }
  // a badge sits inside a corner (a small margin in), or on the edge, centred on the corner point
  function placeBadge(card, b, pos) {
    var g = card.geo, w = b.geo.w, h = b.geo.h, m = 6, t = 5, edge = badgeOnEdge(b);
    var right = !(pos === 'tl' || pos === 'bl'), bottom = pos === 'bl' || pos === 'br';
    if (edge) { b.geo.x = Math.round((right ? g.w : 0) - w / 2); b.geo.y = Math.round((bottom ? g.h : 0) - h / 2); }
    else { b.geo.x = Math.round(right ? g.w - w - m : m); b.geo.y = Math.round(bottom ? g.h - h - t : t); }
    if (pos === 'tr') delete b.style.sfdBadgePos; else b.style.sfdBadgePos = pos;
    badgeRoom(card);
  }
  // size from the text: a rounded tag, or a circle as wide as it is tall
  function sizeBadge(b) {
    if (!/JetBrains/.test(b.value)) { // drawn by the engine: a circle as large as its words, or the tag it was
      var st = b.style, q = (st.sfdBadgeBox || '').split(',');
      if (badgeCircle(b)) { if (!st.sfdBadgeBox) st.sfdBadgeBox = b.geo.w + ',' + b.geo.h; b.geo.w = b.geo.h = Math.max(b.geo.w, b.geo.h); } else if (q[1]) { b.geo.w = +q[0]; b.geo.h = +q[1]; delete st.sfdBadgeBox; }
      return;
    }
    var w = badgeW(plain(b.value) || '1');
    if (badgeCircle(b)) { var d = Math.max(18, w - 2); b.geo.w = d; b.geo.h = d; } else { b.geo.w = w; b.geo.h = 14; }
  }
  function setBadgeText(card, b, text) {
    if (!/JetBrains/.test(b.value)) { // a badge the engine drew keeps its letters and its place: only the width follows the text
      var mw = function () { try { return MX.measureLabel(b.value, Object.assign({}, b.style, { html: '1' }), 0).w; } catch (e) { return 0; } }, w0 = mw(), pad = Math.max(8, b.geo.w - w0), right = b.geo.x + b.geo.w / 2 > card.geo.w / 2, bold = /<b>/i.test(b.value), cap = b.value.match(/^<font[^>]*>/i);
      b.value = (cap ? cap[0] : '') + (bold ? '<b>' : '') + esc(text) + (bold ? '</b>' : '') + (cap ? '</font>' : '');
      var w1 = Math.max(b.geo.h, Math.ceil(mw() + pad)); if (right) b.geo.x += b.geo.w - w1; b.geo.w = w1; badgeRoom(card); return;
    }
    var col = MX.normColor(b.style.fontColor) || badgeColour(card), pos = badgePos(b);
    b.value = badgeHtml(text, col); b.style.html = '1';
    sizeBadge(b); placeBadge(card, b, pos);
  }
  function setBadgeShape(card, b, circle) {
    var st = b.style;
    if (circle) { st.ellipse = ''; delete st.rounded; delete st.arcSize; delete st.absoluteArcSize; }
    else { delete st.ellipse; st.rounded = '1'; st.arcSize = /JetBrains/.test(b.value) ? '4' : '8'; st.absoluteArcSize = '1'; }
    sizeBadge(b); placeBadge(card, b, badgePos(b));
  }
  // The card's own text keeps clear of a badge inside its top right corner only; anywhere else the text gets the room back.
  function badgeRoom(card) {
    if (isTbl(card)) { fitTbl(card); return; }
    var st = card.style; if (!plain(card.value)) return;
    var b = badgeOf(card), needs = b && !badgeOnEdge(b) && badgePos(b) === 'tr';
    var R = parseFloat(st.spacingRight);
    if (needs) {
      if (st.sfdBadgeR) { st.spacingRight = st.sfdBadgeR; delete st.sfdBadgeR; }
      else if (!isFinite(R) || R < b.geo.w + 10) st.spacingRight = String(b.geo.w + 14);
    } else if (!st.sfdBadgeR && isFinite(R) && R >= 24) { st.sfdBadgeR = String(R); st.spacingRight = '10'; }
  }
  // Removing a badge gives its room back to the card's text; adding one takes it again.
  function removeBadge(card) {
    var b = badgeOf(card); if (!b) return;
    var cs = page().cells, i = cs.indexOf(b), g = b.geo; if (i >= 0) cs.splice(i, 1);
    badgeRoom(card);
    if (badgeOnEdge(b)) return;
    if (g.x < card.geo.w / 3) { closeGap(g, card.id, null); return; }
    cs.forEach(function (k) { // words that ended before the badge may use its room
      if (k.parent === card.id && k.vertex && k.style.align !== 'center' && isTextPart(k) && k.geo.y < g.y + g.h && k.geo.y + k.geo.h > g.y && k.geo.x < g.x && Math.abs(g.x - k.geo.x - k.geo.w) < 20) k.geo.w = g.x + g.w - k.geo.x;
    });
  }
  function addBadge(card) {
    var n = page().cells.filter(isBadge).length + 1, col = badgeColour(card), text = String(n);
    var b = { id: newId(card.id + '_badge'), vertex: true, edge: false, parent: card.id, connectable: '0', value: badgeHtml(text, col),
      style: { html: '1', fontFamily: 'JetBrains Mono', rounded: '1', arcSize: '4', absoluteArcSize: '1', fillColor: '#ffffff', strokeColor: col, strokeWidth: '1', fontSize: '8', fontColor: col, part: '1', sfdBadge: '1' },
      geo: { x: 0, y: 5, w: badgeW(text), h: 14, relative: false } };
    var cs = page().cells, at = cs.indexOf(card), after = at; cs.forEach(function (k, i) { if (k.parent === card.id) after = Math.max(after, i); });
    cs.splice(after + 1, 0, b);
    placeBadge(card, b, 'tr');
    return b;
  }
  /* ----------------------------------------------------------- systems -- */
  // The products or systems that deliver a card: a row of icons under a divider, named in the key. Every icon and its key
  // item carry the same sfdDot id, so a system has one icon and one name everywhere. (Files saved earlier have round coloured
  // dots in place of the icons; they keep their own controls.)
  function isDot(k) { return !!(k && k.vertex && k.style.sfdDot); }
  function isSysIcon(k) { return isDot(k) && k.style.shape === 'image'; }
  function iconMode() { return page().cells.some(isSysIcon); }
  function bandOf(card) { return +card.style.sfdBand || 0; }
  function ruleOf(card) { return page().cells.filter(function (k) { return k.parent === card.id && k.style.sfdSysRule; })[0] || null; }
  function imgSrc(u) { return /^data:image\/[a-z+.-]+,/.test(u) ? u.replace(',', ';base64,') : u; }
  function sysThumb(s) { return s.img ? '<img src="' + esc(imgSrc(s.img)) + '" alt="">' : '<span class="kchip dot" style="background:' + s.col + ';border-color:' + s.col + '"></span>'; }
  function isKeyDot(k) { return isDot(k) && /^key_/.test(k.id); }
  function dotsOf(card) { return page().cells.filter(function (k) { return k.parent === card.id && isDot(k) && !isKeyDot(k); }); }
  function pageKey() { return page().cells.filter(keyOf)[0] || null; }
  function keepSys(sys) {
    var key = pageKey(); if (!key || !sys.length) return;
    var i, L = keyParts(key).items, has = {};
    for (i = L.length - 1; i >= 0; i--) if (isDot(L[i].mark)) {
      var s = sys.filter(function (x) { return x.id === L[i].mark.style.sfdDot; })[0], cs = page().cells;
      if (!s) { cs.splice(cs.indexOf(L[i].mark), 1); if (L[i].text) cs.splice(cs.indexOf(L[i].text), 1); continue; }
      has[s.id] = 1; if (s.img) L[i].mark.style.image = s.img; else L[i].mark.style.fillColor = L[i].mark.style.strokeColor = s.col; if (L[i].text) L[i].text.value = esc(s.label);
    }
    sys.forEach(function (s) { if (!has[s.id]) addKeyItem(key, null, s.label, dotStyle(s.id, s.col, s.img)); });
    relayoutKey(key);
  }
  function sysList() {
    var out = [], seen = {}, key = pageKey(), wide = {};
    page().cells.forEach(function (k) { if (isSysIcon(k) && !isKeyDot(k)) wide[k.style.sfdDot] = k.geo.w; });
    if (key) keyParts(key).items.forEach(function (it) { if (isDot(it.mark)) { seen[it.mark.style.sfdDot] = 1; out.push({ id: it.mark.style.sfdDot, label: it.text ? plain(it.text.value) : '', col: keyColourOf(it), img: it.mark.style.image, w: wide[it.mark.style.sfdDot] || 20, item: it }); } });
    page().cells.forEach(function (k) { if (isDot(k) && !isKeyDot(k) && !seen[k.style.sfdDot]) { seen[k.style.sfdDot] = 1; out.push({ id: k.style.sfdDot, label: k.tooltip || k.style.sfdDot, col: MX.normColor(k.style.fillColor) || '#0176d3', img: k.style.image, w: k.geo.w, item: null }); } });
    return out;
  }
  function dotStyle(id, col, img) { return img ? { html: '1', shape: 'image', aspect: 'fixed', imageAspect: '1', image: img, sfdDot: id, part: '1' } : { html: '1', ellipse: '', fillColor: col, strokeColor: col, strokeWidth: '1', sfdDot: id, part: '1' }; }
  function dotPos(card) { return card.style.sfdDotPos || 'br'; }
  function dotInside(card) { return card.style.sfdDotIn === '1'; }
  // in the order of the key, side by side, on the border line or just inside it
  function placeDots(card) {
    var ds = dotsOf(card), order = sysList().map(function (s) { return s.id; });
    if (ds.length ? isSysIcon(ds[0]) : ruleOf(card)) { placeSys(card, ds, order); return; }
    if (!ds.length) return;
    var g = card.geo, z = 16, step = 22, pos = dotPos(card), inn = dotInside(card);
    ds.sort(function (a, b) { return order.indexOf(a.style.sfdDot) - order.indexOf(b.style.sfdDot); });
    var w = z + (ds.length - 1) * step, x0 = pos.charAt(1) === 'l' ? 16 : pos.charAt(1) === 'c' ? (g.w - w) / 2 : g.w - 16 - w;
    var y = pos.charAt(0) === 't' ? (inn ? 5 : -z / 2) : g.h - (inn ? z + 5 : z / 2);
    ds.forEach(function (k, i) { k.geo.x = x0 + i * step; k.geo.y = y; k.geo.w = z; k.geo.h = z; });
  }
  // the divider and the icons under it, from the left; the divider goes with the last icon and comes back with the first
  function placeSys(card, ds, order) {
    var r = ruleOf(card), cs = page().cells, g = card.geo, x = 12;
    if (!ds.length) { if (r) cs.splice(cs.indexOf(r), 1); return; }
    var cap = isCap(card), side = cap ? 1 : 12;
    if (!bandOf(card) && cap) { fitTbl(card, function () { card.style.sfdBand = '38'; }); return; } // comes back here through capGrow
    if (!bandOf(card)) { card.style.sfdBand = '38'; card.style.spacingBottom = String((parseFloat(card.style.spacingBottom) || 0) + 38); g.h += 38; makeRoom(card, 38); }
    var top = g.h - bandOf(card), c = MX.normColor(card.style.strokeColor) || '#969492';
    if (!r) { r = { id: newId(card.id + '_rule'), vertex: true, parent: card.id, connectable: '0', value: '', style: { html: '1', shape: 'line', strokeColor: lighter(c, 0.4), strokeWidth: '1', sfdSysRule: '1', part: '1' }, geo: { x: 0, y: 0, w: 0, h: 1, relative: false } }; cs.splice(cs.indexOf(ds[0]), 0, r); }
    r.geo.x = side; r.geo.y = top; r.geo.w = g.w - 2 * side; r.geo.h = 1;
    ds.sort(function (a, b) { return order.indexOf(a.style.sfdDot) - order.indexOf(b.style.sfdDot); });
    var gap = ds.length > 1 ? Math.min(10, (g.w - 24 - ds.reduce(function (a, k) { return a + k.geo.w; }, 0)) / (ds.length - 1)) : 0; // many icons move closer together
    ds.forEach(function (k) { k.geo.x = x; k.geo.h = 20; k.geo.y = top + (bandOf(card) - 20) / 2; x += k.geo.w + gap; });
  }
  function lighter(hex, t) { var n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return ('0' + Math.round(255 - (255 - v) * t).toString(16)).slice(-2); }).join(''); }
  // a card that changed size takes its dots along
  var DOT_WH = {};
  // the rings of a pill sit on its two ends and take its colour
  // a lifeline starts under its card, in the middle; when the card changes size the messages keep their height
  function lifeSync() {
    page().cells.forEach(function (k) {
      var p = isLife(k) && cellById(k.parent); if (!p || !p.geo) return;
      var dy = p.geo.h - k.geo.y, dx = (p.geo.w - k.geo.w) / 2 - k.geo.x, h0 = k.geo.h; if (Math.abs(dy) < 0.6 && Math.abs(dx) < 0.6) return;
      page().cells.forEach(function (o) {
        if (o.vertex && o.parent === p.id && o !== k && o.style.part === '1' && Math.abs(o.geo.x - k.geo.x) < 0.6 && o.geo.w === k.geo.w) o.geo.x += dx;
        if (o.edge) [['source', 'exitY'], ['target', 'entryY']].forEach(function (q) { if (o[q[0]] === k.id && o.style[q[1]] !== undefined) o.style[q[1]] = String(+((o.style[q[1]] * h0 - dy) / (h0 - dy)).toFixed(5)); });
      });
      k.geo.x += dx; k.geo.y += dy; k.geo.h -= dy;
    });
  }
  function pillSync() {
    lifeSync();
    page().cells.forEach(function (k) {
      var p = k.vertex && 'ellipse' in k.style && k.style.part === '1' && cellById(k.parent); if (!isPill(p)) return;
      k.geo.x = (k.geo.x + k.geo.w / 2 > p.geo.w / 3 ? p.geo.w : 0) - k.geo.w / 2; k.geo.y = (p.geo.h - k.geo.h) / 2; k.style.strokeColor = p.style.strokeColor;
    });
  }
  // text in a pill: it widens away from its field, so the arrow into the field keeps its length
  function fitPill(c) {
    var t = plain(c.value), words = /[^\s\u2190-\u21ff]/.test(t);
    if (words && c.style.fontSize === '11') c.style.fontSize = '9'; else if (!words && c.style.fontSize === '9') c.style.fontSize = '11';
    var w = words ? Math.max(40, Math.ceil(MX.textWidth(t, parseFloat(c.style.fontSize) || 9, /<b>/i.test(c.value) || c.style.fontStyle === '1', 'Inter')) + 22) : 40;
    c.geo.x += c.geo.w - w; c.geo.w = w;
  }
  // Cells with the same sfdSame key show one text in several places of a page mockup (a tab open and closed, a path step,
  // a case number): a text change in one goes to the others, line by line. It runs before every drawing, inside the
  // undo step of the edit. A line that is empty for the moment is left alone, so that retyping it still finds its twins.
  function sameSync() {
    var p = page(), cs = p.cells.filter(function (c) { return c.style.sfdSame; }), was = p.same, now = {};
    if (!cs.length) return;
    var lines = function (v) { return String(v).split(/<br\s*\/?>/i).map(plain); };
    if (was) cs.forEach(function (s) {
      var o0 = was[s.id]; if (o0 === undefined || o0 === s.value) return;
      var a = lines(o0), b = lines(s.value);
      if (a.length !== b.length) return;
      a.forEach(function (from, i) {
        var to = b[i]; if (!from || from === to) return;
        if (!to) { now[s.id] = o0; return; }
        cs.forEach(function (o) {
          if (o === s || o.style.sfdSame !== s.style.sfdSame) return;
          if (o.tooltip === from) o.tooltip = to;
          if (plain(o.value).indexOf(from) < 0) return;
          var d = document.createElement('div'), w, n, hit = false; d.innerHTML = o.value;
          w = document.createTreeWalker(d, 4);
          while ((n = w.nextNode())) if (n.nodeValue.trim() === from) { n.nodeValue = to; hit = true; }
          if (hit) { if (RT_V0[o.id] === undefined) RT_V0[o.id] = o.value; o.value = d.innerHTML; was[o.id] = o.value; if (!(o.geo.x === s.geo.x && o.geo.w === s.geo.w && Math.abs(o.geo.y - s.geo.y) < 3 && o.geo.h < 60)) fitText(o); } // one that lies on the edited cell already has its size
        });
        if (s.tooltip === from) s.tooltip = to;
      });
    });
    p.same = {}; cs.forEach(function (c) { p.same[c.id] = now[c.id] === undefined ? c.value : now[c.id]; });
  }
  function dotSync() {
    pillSync(); sameSync(); tblSync(); secSync();
    var byId = {}, done = {}; page().cells.forEach(function (c) { byId[c.id] = c; });
    page().cells.forEach(function (k) {
      if (!isDot(k) || isKeyDot(k) || done[k.parent]) return; done[k.parent] = 1;
      var c = byId[k.parent]; if (!c || !c.geo) return;
      var id = S.page + '/' + c.id, wh = c.geo.w + 'x' + c.geo.h; if (DOT_WH[id] !== undefined && DOT_WH[id] !== wh) placeDots(c); DOT_WH[id] = wh;
    });
  }
  function toggleDot(card, sys) {
    var cs = page().cells, have = dotsOf(card).filter(function (k) { return k.style.sfdDot === sys.id; })[0];
    if (have) cs.splice(cs.indexOf(have), 1);
    else {
      var at = cs.indexOf(card); cs.forEach(function (k, i) { if (k.parent === card.id) at = Math.max(at, i); });
      cs.splice(at + 1, 0, { id: newId(card.id + '_dot'), vertex: true, parent: card.id, connectable: '0', value: '', tooltip: sys.label, style: dotStyle(sys.id, sys.col, sys.img), geo: { x: 0, y: 0, w: sys.img ? sys.w || 20 : 16, h: sys.img ? 20 : 16, relative: false } });
    }
    placeDots(card);
  }
  function setSysColour(id, col) { page().cells.forEach(function (k) { if (isDot(k) && k.style.sfdDot === id) { k.style.fillColor = col; k.style.strokeColor = col; } }); }
  // one icon for the system everywhere; a wide logo gets a wider place
  function setSysImg(id, uri) {
    var put = function (w) {
      page().cells.forEach(function (k) { if (isDot(k) && k.style.sfdDot === id) { k.style.image = uri; if (w && !isKeyDot(k)) k.geo.w = w; } });
      page().cells.filter(function (c) { return c.vertex && !keyOf(c) && dotsOf(c).some(function (k) { return k.style.sfdDot === id; }); }).forEach(placeDots);
    };
    put(20);
    var im = new Image(); im.onload = function () { var w = Math.round(20 * Math.max(1, Math.min(1.6, im.naturalWidth / (im.naturalHeight || 1)))); if (w !== 20) { put(w); render(); } }; im.src = imgSrc(uri);
  }
  function setSysName(id, name) { page().cells.forEach(function (k) { if (isDot(k) && !isKeyDot(k) && k.style.sfdDot === id) k.tooltip = name; }); }
  function dropSys(id) { var p = page(); p.cells = p.cells.filter(function (k) { return !(isDot(k) && !isKeyDot(k) && k.style.sfdDot === id); }); }
  function addSys(name) {
    var used = sysList(), cols = ['#8b5e3c', '#3ba755', '#5867e8', '#ca8501', '#0b827c', '#7f2b82', '#b0adab'], n = 1, key = pageKey();
    while (used.some(function (s) { return s.id === 'system_' + n; })) n++;
    var col = cols.filter(function (c) { return !used.some(function (s) { return s.col === c; }); })[0] || cols[n % cols.length];
    // a new system starts with a plain server tile in a colour of its own
    var img = iconMode() ? 'data:image/svg+xml,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="15" fill="' + cols[(n - 1) % cols.length] + '"/><g transform="translate(20 20) scale(2.5)" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01M6 18h.01"/></g></svg>') : undefined;
    if (key) addKeyItem(key, null, name, dotStyle('system_' + n, col, img));
    return { id: 'system_' + n, label: name, col: col, img: img, w: 20 };
  }
  function canDots(cells) { var c = cells[0]; return cells.length === 1 && c.vertex && !isBadge(c) && !isDot(c) && !keyOf(c) && !inHeader(c) && !isZone(c) && c.geo && c.geo.w >= 80 && c.geo.h >= 36 && sysList().length > 0; }
  // the choice of icons for one system, open under its row
  var SYS_PICK = null;
  function sysPicker(id) {
    if (SYS_PICK !== id) return '';
    return '<div class="syspick"><div class="ipicks">' + iconUris().slice(0, 60).map(function (u, i) { return '<button type="button" class="ipick" data-sysico="' + i + '" title="Use this icon"><img src="' + esc(imgSrc(u)) + '" alt=""></button>'; }).join('') + '</div>' +
      '<label class="ibtn" title="Use your own SVG, PNG or JPG">' + ic('plus') + '<span>Upload an icon</span><input type="file" id="s-icoup" accept="image/svg+xml,image/png,image/jpeg" hidden></label></div>';
  }
  function sysIcoBtn(s) { return '<button type="button" class="ksw' + (SYS_PICK === s.id ? ' on' : '') + '" data-sico="' + esc(s.id) + '" aria-expanded="' + (SYS_PICK === s.id) + '" title="Change the icon of this system, on every card and in the key" aria-label="Icon of ' + esc(s.label) + '">' + sysThumb(s) + '</button>'; }
  function bindSysPicker() {
    inspector.querySelectorAll('[data-sico]').forEach(function (b) { b.onclick = function () { var id = b.getAttribute('data-sico'); SYS_PICK = SYS_PICK === id ? null : id; renderInspector(); }; });
    var use = function (u) { if (!u || !SYS_PICK) return; pushUndo(); setSysImg(SYS_PICK, u); SYS_PICK = null; render(); };
    inspector.querySelectorAll('[data-sysico]').forEach(function (b) { b.onclick = function () { use(iconUris()[+b.getAttribute('data-sysico')]); }; });
    var up = $('#s-icoup');
    if (up) up.addEventListener('change', function () { var fl = up.files && up.files[0]; if (!fl) return; if (fl.size > 400 * 1024) { toast('That file is over 400 KB: use a smaller one'); return; } var rd = new FileReader(); rd.onload = function () { use(String(rd.result).replace(/^(data:image\/[a-z+.-]+);base64,/, '$1,')); }; rd.readAsDataURL(fl); });
  }
  function sysSection(card) {
    var on = {}; dotsOf(card).forEach(function (k) { on[k.style.sfdDot] = 1; });
    if (iconMode()) return '<section class="ip-sec"><h4>Systems</h4><span class="fl">Icons on this card</span><div class="klist">' + sysList().map(function (s, i) {
      return '<div class="krow srow">' + sysIcoBtn(s) + '<input type="text" class="ktext" data-stext="' + i + '" value="' + esc(s.label) + '" aria-label="Name of system ' + (i + 1) + '">' +
        '<button type="button" class="sdot' + (on[s.id] ? ' on' : '') + '" data-stog="' + i + '" role="switch" aria-checked="' + (on[s.id] ? 'true' : 'false') + '" title="' + (on[s.id] ? 'Take this icon off the card' : 'Put this icon on the card') + '" aria-label="' + esc(s.label) + ' on this card">' + ic(on[s.id] ? 'check' : 'plus') + '</button>' + sysPicker(s.id) + '</div>';
    }).join('') + '</div>' + (pageKey() ? '<div class="stack">' + ibtn('s-add', 'plus', 'Add a system', 'Add a new system to the key and put its icon on this card') + '</div>' : '') +
      '<p class="ip-hint ip-info">' + ic('info') + '<span>Click an icon to change it. An icon or name changes on every card and in the key.</span></p></section>';
    var rows = sysList().map(function (s, i) {
      return '<div class="krow srow"><label class="ksw" title="Colour of this system, on every card and in the key"><span class="kchip dot" style="background:' + s.col + ';border-color:' + s.col + '"></span><input type="color" data-scol="' + i + '" value="' + s.col + '" aria-label="Colour of ' + esc(s.label) + '"></label>' +
        '<input type="text" class="ktext" data-stext="' + i + '" value="' + esc(s.label) + '" aria-label="Name of system ' + (i + 1) + '">' +
        '<button type="button" class="sdot' + (on[s.id] ? ' on' : '') + '" data-stog="' + i + '" role="switch" aria-checked="' + (on[s.id] ? 'true' : 'false') + '" title="' + (on[s.id] ? 'Take this dot off the card' : 'Put this dot on the card') + '" aria-label="' + esc(s.label) + ' on this card">' + ic(on[s.id] ? 'check' : 'plus') + '</button></div>';
    }).join('');
    return '<section class="ip-sec"><h4>Systems</h4><span class="fl">Dots on this card</span><div class="klist">' + rows + '</div>' +
      (pageKey() ? '<div class="stack">' + ibtn('s-add', 'plus', 'Add a system', 'Add a new system to the key and put its dot on this card') + '</div>' : '') +
      (dotsOf(card).length ? '<span class="fl">Position</span>' + segBtns('data-spos', [['tl', 'bTL', 'Top left'], ['tc', 'bTC', 'Top centre'], ['tr', 'bTR', 'Top right'], ['bl', 'bBL', 'Bottom left'], ['bc', 'bBC', 'Bottom centre'], ['br', 'bBR', 'Bottom right']], dotPos(card)) +
        segBtns('data-sin', [['edge', 'bEdge', 'On edge', 'Centred on the border line'], ['in', 'bIn', 'Inside', 'Just inside the border']], dotInside(card) ? 'in' : 'edge') +
        '<div class="stack">' + ibtn('s-all', 'copyAll', 'Use this position on all cards', 'Place the dots of every card like this') + '</div>' : '') +
      '<p class="ip-hint ip-info">' + ic('info') + '<span>A colour or name changes on every card and in the key.</span></p></section>';
  }
  function bindSystems(card) {
    bindSysPicker();
    var once = false, undo = function () { if (!once) { pushUndo(); once = true; } }, L = sysList();
    var each = function (a, fn) { inspector.querySelectorAll('[' + a + ']').forEach(function (x) { fn(x, x.getAttribute(a)); }); };
    each('data-scol', function (x, i) {
      x.addEventListener('input', function () { undo(); setSysColour(L[i].id, x.value); var ch = x.parentNode.querySelector('.kchip'); ch.style.background = ch.style.borderColor = x.value; softRender(); });
      x.addEventListener('change', function () { once = false; render(); });
    });
    each('data-stext', function (x, i) {
      x.addEventListener('input', function () {
        undo(); setSysName(L[i].id, x.value);
        var key = pageKey(), it = key && keyParts(key).items.filter(function (t) { return isDot(t.mark) && t.mark.style.sfdDot === L[i].id; })[0];
        if (it && it.text) { it.text.value = esc(x.value); it.text.style.html = '1'; relayoutKey(key); }
        softRender();
      });
      x.addEventListener('change', function () { once = false; });
    });
    each('data-stog', function (x, i) { x.onclick = function () { pushUndo(); toggleDot(card, sysList()[i]); render(); }; });
    each('data-spos', function (x, v) { x.onclick = function () { pushUndo(); if (v === 'br') delete card.style.sfdDotPos; else card.style.sfdDotPos = v; placeDots(card); render(); }; });
    each('data-sin', function (x, v) { x.onclick = function () { pushUndo(); if (v === 'in') card.style.sfdDotIn = '1'; else delete card.style.sfdDotIn; placeDots(card); render(); }; });
    var press = function (id, fn) { var b = $('#' + id); if (b) b.onclick = fn; };
    press('s-add', function () { pushUndo(); toggleDot(card, addSys('New system')); render(); var t = inspector.querySelectorAll('[data-stext]'), l = t[t.length - 1]; if (l) { l.focus(); l.select(); } });
    press('s-all', function () {
      pushUndo(); var pos = dotPos(card), inn = dotInside(card);
      page().cells.filter(function (c) { return c.vertex && dotsOf(c).length && !keyOf(c); }).forEach(function (c) { if (pos === 'br') delete c.style.sfdDotPos; else c.style.sfdDotPos = pos; if (inn) c.style.sfdDotIn = '1'; else delete c.style.sfdDotIn; placeDots(c); });
      render(); toast('Position applied to all cards');
    });
  }
  /* --------------------------------------------------------------- key -- */
  // The key is a box holding a title and items: a small swatch (or a short line) with a label beside it, in a grid.
  // a text that belongs to a key inside this box (the key is edited on its own, by selecting it)
  function insideKey(k, stop) { var p = cellById(k.parent), g = 0; while (p && p !== stop && g++ < 8) { if (keyOf(p)) return true; p = cellById(p.parent); } return false; }
  function inHeader(c) { var g = 0; while (c && g++ < 8) { if (c.style && c.style.sfdHeader !== undefined) return true; c = cellById(c.parent); } return false; }
  function keyOf(c) { if (!c || !c.vertex) return null; return page().cells.some(function (k) { return k.parent === c.id && /^key_(sw|line)/.test(k.id); }) ? c : null; }
  function keyParts(key) {
    var kids = page().cells.filter(function (k) { return k.parent === key.id; }), tall = kids.some(isSysIcon) ? 2 : 0;
    var marks = kids.filter(function (k) { return /^key_(sw|line)/.test(k.id); }).map(function (k) {
      var line = !!k.edge, sp = line ? (k.geo.sourcePoint || { x: 0, y: 0 }) : null;
      return { mark: k, line: line, x: line ? sp.x : k.geo.x, y: line ? sp.y - 9 - tall : isSysIcon(k) ? k.geo.y - 3 : Math.floor(k.geo.y - 3.5 - tall) };
    });
    var texts = kids.filter(function (k) { return k.vertex && !/^key_/.test(k.id) && k.geo && plain(k.value) !== undefined; });
    var used = {};
    marks.forEach(function (m) {
      var best = null, bd = Infinity;
      texts.forEach(function (t) { if (used[t.id]) return; var dy = Math.abs(t.geo.y - m.y), dx = t.geo.x - m.x; if (dy < 8 && dx > 0 && dx < 60 && dx + dy < bd) { bd = dx + dy; best = t; } });
      if (best) { used[best.id] = 1; m.text = best; }
    });
    marks.sort(function (a, b) { return Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x; });
    var top = marks.length ? Math.min.apply(null, marks.map(function (m) { return m.y; })) : 34;
    var title = texts.filter(function (t) { return !used[t.id] && plain(t.value) && t.geo.y < top - 2; }).sort(function (a, b) { return a.geo.y - b.geo.y; })[0] || null;
    // under the diagram the title stands on the first row, and the items start to the right of it
    var left = Math.min.apply(null, marks.map(function (m) { return m.x - (tall && !m.line && !isSysIcon(m.mark) ? 6 : 0); })), inline = !title && texts.filter(function (t) { return !used[t.id] && plain(t.value) && Math.abs(t.geo.y - top) < 6 && t.geo.x < left; })[0];
    return { items: marks, title: title || inline || null, left: inline ? left : null, top: top };
  }
  function keyColourOf(it) { var st = it.mark.style; return MX.normColor(st.strokeColor) || '#0176d3'; }
  function tint(hex) { var n = parseInt(hex.slice(1), 16), mix = function (v) { return Math.round(v + (255 - v) * 0.94); }; return '#' + [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return ('0' + mix(v).toString(16)).slice(-2); }).join(''); }
  // lay the items out again in even rows: as many columns as fit, every column as wide as its widest item
  function relayoutKey(key) {
    var P = keyParts(key), items = P.items; if (!items.length) return;
    var img = items.some(function (it) { return isSysIcon(it.mark); }), SW = img || items.some(function (it) { return !it.line && it.mark.geo.w > 14; }) ? 22 : 11, LN = 26, ROW = img ? 22 : 18, padX = P.left !== null ? P.left : P.title ? P.title.geo.x : 16, y0 = P.top;
    var up10 = function (v) { return Math.ceil(v / 10) * 10; };
    var widths = items.map(function (it) { var m = { w: 60 }; try { m = MX.measureLabel(it.text ? it.text.value : '', it.text ? it.text.style : { fontSize: '9' }, 0); } catch (e) { /* keep */ } return (it.line ? LN : SW) + 6 + up10(m.w + 12); });
    var avail = key.geo.w - padX - Math.min(padX, 16), cols = 1, colWs = [], dot = items.map(function (it) { return isDot(it.mark); }), mixed = dot.indexOf(true) >= 0 && dot.indexOf(false) >= 0;
    if (mixed) { items = items.filter(function (_, i) { return !dot[i]; }).concat(items.filter(function (_, i) { return dot[i]; })); widths = widths.filter(function (_, i) { return !dot[i]; }).concat(widths.filter(function (_, i) { return dot[i]; })); }
    var n0 = dot.filter(function (d) { return !d; }).length, slot = function (i, c) { return mixed && i >= n0 ? Math.ceil(n0 / c) * c + i - n0 : i; };
    for (var c = Math.min(items.length, 6); c >= 1; c--) {
      var rows = Math.ceil(items.length / c), cc = mixed ? c : Math.ceil(items.length / rows), ws = [];
      for (var ci = 0; ci < cc; ci++) ws.push(Math.max.apply(null, [0].concat(widths.filter(function (_, i) { return slot(i, cc) % cc === ci; }))) + 18);
      if (ws.reduce(function (a, b) { return a + b; }, 0) - 18 <= avail || c === 1) { cols = cc; colWs = ws; break; }
    }
    var colX = colWs.map(function (_, i) { return colWs.slice(0, i).reduce(function (a, b) { return a + b; }, 0); });
    items.forEach(function (it, n) {
      var i = slot(n, cols), ci = i % cols, cx = padX + colX[ci], cy = y0 + Math.floor(i / cols) * ROW, iw = it.line ? LN : SW, sys = isSysIcon(it.mark);
      if (it.line) { it.mark.geo.sourcePoint = { x: cx, y: cy + ROW / 2 }; it.mark.geo.targetPoint = { x: cx + iw, y: cy + ROW / 2 }; it.mark.geo.points = []; }
      else if (sys) { it.mark.geo.x = cx; it.mark.geo.y = cy + 3; it.mark.geo.w = 22; it.mark.geo.h = 16; }
      else { it.mark.geo.x = cx + Math.round((SW - it.mark.geo.w) / 2); it.mark.geo.y = cy + (ROW - it.mark.geo.h) / 2; }
      if (it.text) { it.text.geo.x = cx + iw + 6; it.text.geo.y = cy + (ROW - 18) / 2; it.text.geo.w = Math.max(40, colWs[ci] - 18 - iw - 6); it.text.geo.h = 18; it.text.style.verticalAlign = 'middle'; }
    });
    // the key grows or shrinks to its rows (never below where it began); its header box follows
    var rowsN = Math.floor(slot(items.length - 1, cols) / cols) + 1, need = y0 + rowsN * ROW + 12;
    if (key.style.sfdKeyH === undefined) key.style.sfdKeyH = String(key.geo.h);
    var newH = Math.max(+key.style.sfdKeyH, need), dy = newH - key.geo.h;
    if (Math.abs(dy) < 1) return;
    key.geo.h = newH;
    var p = cellById(key.parent);
    if (p && p.vertex && p.geo) {
      if (p.style.sfdKeyH === undefined) p.style.sfdKeyH = String(p.geo.h);
      // keep the gap the header had under the key
      var gapUnder = +p.style.sfdKeyH - (key.geo.y + +key.style.sfdKeyH), room = Math.max(+p.style.sfdKeyH, key.geo.y + key.geo.h + gapUnder), pd = room - p.geo.h;
      if (Math.abs(pd) >= 1) { p.geo.h = room; makeRoom(p, pd); }
    } else makeRoom(key, dy);
  }
  // a colour swatch, or (lineSt) a key line drawn in a connector's look
  function addKeyItem(key, lineSt, label, dotSt) {
    var P = keyParts(key), col = '#0176d3', sw;
    if (lineSt) {
      var ls = { html: '1', strokeColor: '#514f4d', strokeWidth: '1.2', endArrow: 'block', endFill: '1', endSize: '5' };
      ['strokeColor', 'strokeWidth', 'dashed', 'dashPattern', 'startArrow', 'startFill', 'startSize', 'endArrow', 'endFill'].forEach(function (k) { if (lineSt[k] !== undefined) ls[k] = lineSt[k]; });
      sw = { id: newId('key_line'), edge: true, parent: key.id, value: '', style: ls, geo: { x: 0, y: 0, w: 0, h: 0, relative: true, points: [] } };
    } else sw = { id: newId('key_sw'), vertex: true, parent: key.id, connectable: '0', value: '', style: { html: '1', whiteSpace: 'wrap', fontFamily: 'Inter', rounded: '1', arcSize: '6', absoluteArcSize: '1', fillColor: tint(col), strokeColor: col, strokeWidth: '1.2' }, geo: { x: 0, y: 0, w: 11, h: 11, relative: false } };
    if (dotSt) sw.style = dotSt;
    var ref = P.items.filter(function (it) { return it.text; })[0], tst = ref ? JSON.parse(JSON.stringify(ref.text.style)) : { html: '1', fontFamily: 'Inter', text: '', strokeColor: 'none', fillColor: 'none', align: 'left', verticalAlign: 'middle', fontColor: '#5c5c5c', fontSize: '9' };
    var tx = { id: newId('keyt'), vertex: true, parent: key.id, value: esc(label || 'New item'), style: tst, geo: { x: 0, y: 0, w: 80, h: 18, relative: false } };
    // start it one row under the last item, so it sorts last and pairs with its own label
    var lastY = P.items.length ? Math.max.apply(null, P.items.map(function (it) { return it.y; })) : P.top - 18;
    var x0 = P.left !== null ? P.left : 16; // right of the word Key when that stands on the first row
    if (lineSt) { sw.geo.sourcePoint = { x: x0, y: lastY + 18 + 9 }; sw.geo.targetPoint = { x: x0 + 26, y: lastY + 18 + 9 }; tx.geo.x = x0 + 32; }
    else { sw.geo.x = x0 + (!isSysIcon(sw) && P.items.some(function (it) { return isSysIcon(it.mark); }) ? 6 : 0); sw.geo.y = lastY + 18 + 4; tx.geo.x = x0 + 28; }
    tx.geo.y = lastY + 18;
    var cs = page().cells, last = -1; cs.forEach(function (k, i) { if (k.parent === key.id) last = i; });
    cs.splice(last + 1, 0, sw, tx);
    relayoutKey(key);
  }
  // The key follows the connectors (same rule as the engine): every look but the plain dark arrow has a key line.
  var DARK = ['#5c5c5c', '#514f4d', '#032d60', '#000000', '#444444', '#3e3e3c'];
  function lineLook(st) {
    var p = [], col = String(st.strokeColor || '').toLowerCase(), ea = st.endArrow || 'block';
    if (col && col !== 'none' && DARK.indexOf(col) < 0) p.push('c' + col);
    if (st.dashed === '1') p.push('d' + (st.dashPattern || '3 3'));
    if (st.startArrow && st.startArrow !== 'none') p.push('s' + st.startArrow + (st.startFill === '0' ? 'o' : ''));
    if (ea === 'none') p.push('n'); else if ((ea !== 'block' && ea !== 'classic') || st.endFill === '0') p.push('e' + ea + (st.endFill === '0' ? 'o' : ''));
    if (+st.strokeWidth >= 2) p.push('w' + st.strokeWidth);
    return p.join(',');
  }
  // a starting label the author can rename in the key: "Red dashed two-way line"
  function lookName(st) {
    var col = MX.normColor(st.strokeColor), w = [];
    if (col && DARK.indexOf(col.toLowerCase()) < 0) {
      var n = parseInt(col.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), hh = 0;
      if (mx - mn < 30) w.push('Grey'); else {
        hh = mx === r ? (g - b) / (mx - mn) * 60 : mx === g ? (b - r) / (mx - mn) * 60 + 120 : (r - g) / (mx - mn) * 60 + 240; hh = (hh + 360) % 360;
        w.push(hh < 15 || hh >= 340 ? 'Red' : hh < 45 ? 'Orange' : hh < 70 ? 'Yellow' : hh < 165 ? 'Green' : hh < 200 ? 'Teal' : hh < 255 ? 'Blue' : hh < 300 ? 'Purple' : 'Pink');
      }
    }
    if (st.dashed === '1') w.push(w.length ? 'dashed' : 'Dashed');
    if (st.startArrow && st.startArrow !== 'none') w.push(w.length ? 'two-way' : 'Two-way');
    return (w.length ? w.join(' ') : 'Styled') + ' line';
  }
  var KEY_MEMO = {}; // label of a key line taken out this session, by look: it comes back with its own words
  function syncKeyLines() {
    var cs = page().cells, key = cs.filter(keyOf)[0]; if (!key) return;
    var all = {}, add = {}, have = {};
    cs.forEach(function (c) { if (!c.edge || /^key_/.test(c.id)) return; var l = lineLook(c.style); all[l] = 1; if (l && l !== 'n' && c.source && c.target && !add[l]) add[l] = c; });
    var items = keyParts(key).items;
    for (var i = items.length - 1; i >= 0; i--) if (items[i].line) { var l = lineLook(items[i].mark.style); if (all[l]) have[l] = 1; else { if (items[i].text) KEY_MEMO[l] = plain(items[i].text.value); removeKeyItem(key, i); } }
    Object.keys(add).forEach(function (l) { if (!have[l]) addKeyItem(key, add[l].style, KEY_MEMO[l] || lookName(add[l].style)); });
  }
  function removeKeyItem(key, i) {
    var it = keyParts(key).items[i]; if (!it) return;
    var cs = page().cells;
    if (isDot(it.mark)) { var was = page().cells.filter(function (c) { return c.vertex && c !== key && dotsOf(c).some(function (k) { return k.style.sfdDot === it.mark.style.sfdDot; }); }); dropSys(it.mark.style.sfdDot); was.forEach(placeDots); } // a system taken out of the key leaves the cards too
    cs = page().cells;
    [it.mark, it.text].forEach(function (k) { if (!k) return; var j = cs.indexOf(k); if (j >= 0) cs.splice(j, 1); });
    relayoutKey(key);
  }
  // View mode: what a box holds, under the same labels as in edit mode (Subtitle or Body, Fields, Methods, Key items, Badge).
  function keyChip(it) {
    if (isSysIcon(it.mark)) return sysThumb({ img: it.mark.style.image });
    var st = it.mark.style, dk = S.theme === 'dark', at = function (v, kind, d) { return (dk ? MX.themeColor(v, 'dark', kind) : MX.normColor(v)) || d; }, col = at(st.strokeColor, 'stroke', '#0176d3'); // as on the canvas
    return it.line ? '<span class="kline" style="border-top-color:' + col + (st.dashed === '1' ? ';border-top-style:dashed' : '') + '"></span>' : '<span class="kchip' + (isDot(it.mark) ? ' dot' : '') + '" style="background:' + at(st.fillColor, 'fill', '#ffffff') + ';border-color:' + col + (st.fontColor ? ';color:' + at(st.fontColor, 'font', 'inherit') : '') + '">' + esc(plain(it.mark.value)) + '</span>';
  }
  function detailsHtml(c, ct) {
    var h = '', lab = function (t) { return '<div class="rt-lab">' + t + '</div>'; }, bd = badgeOf(c), key = keyOf(c);
    if (key) return '<section class="ip-sec"><h4>Key items</h4><div class="vw-key">' + keyParts(key).items.map(function (it) { return '<span class="vw-k">' + keyChip(it) + '</span><span>' + esc(it.text ? plain(it.text.value) : '') + '</span>'; }).join('') + '</div></section>';
    var text = isTbl(c) ? ct.rest.filter(function (p) { return p.cell.style.sfdTp === 'title'; }) : ct.rest;
    if (isSec(c)) { // the same labels as in the editor: the subtitle, then each section under its own title
      var bs = tmBuild(c).boxes, put = function (t, b) { if (!tmBlank(b.cur)) h += lab(esc(t)) + '<div class="vw-body"><div class="vw-p">' + b.cur + '</div></div>'; };
      put('Subtitle', bs[1]); for (var i = 2; i < bs.length; i += 2) put(plain(bs[i].cur) || 'Section', bs[i + 1]);
    } else if (text.length) h += lab(ct.label) + '<div class="vw-body">' + text.map(function (p) {
      return '<div class="vw-p' + (p.mono ? ' mono' : '') + (p.bold ? ' bold' : '') + (p.size >= 12.5 ? ' big' : '') + (p.size <= 9 ? ' small' : '') + '">' + p.html + '</div>';
    }).join('') + '</div>';
    var list = function (t, rows, marks) {
      if (rows.length) h += lab(t) + '<div class="vw-f' + (marks ? ' m' : '') + (isCap(c) || isFlow(c) ? ' words' : isStep(c) ? ' words one' : '') + '">' + rows.map(function (v) {
        var m = marks && marks.filter(function (x) { return x[0] === v.mark; })[0];
        return v.more ? '<span class="more">' + esc(v.more) + '</span>' : (marks ? '<i' + (m && m[0] ? ' title="' + m[1] + '"' : '') + '>' + esc(v.mark) + '</i>' : '') + '<b>' + esc(v.name) + '</b><span>' + esc(v.type) + '</span>';
      }).join('') + '</div>';
    };
    if (isTbl(c)) [['f', isCap(c) ? 'Capabilities' : isStep(c) ? 'What happens' : isFlow(c) ? 'Settings' : 'Fields'], ['m', 'Methods']].forEach(function (x) {
      list(x[1], tblRows(c).filter(function (r) { return r.sec === x[0]; }).map(function (r) { return r.more ? { more: tblText(r.more) } : tblData(c, r); }), isFlow(c) || isStep(c) ? null : TBL_MARKS[c.style.sfdTbl] || TBL_MARKS.data);
    });
    else list('Fields', fieldRows(c).map(function (r) { return rowParts(r.value); }));
    var num = numOf(c), pg = !c.edge && progOf(c), one = function (t, v) { h += lab(t) + '<div class="vw-body"><div class="vw-p">' + esc(v) + '</div></div>'; };
    if (axisOf(c)) h += lab('Columns') + '<div class="vw-f words">' + axisOf(c).map(function (q) { return '<b>' + esc(q.top ? plain(q.top.value) : q.kids.map(function (k) { return plain(k.value); }).join(', ')) + '</b><span>' + (q.top ? esc(q.kids.map(function (k) { return plain(k.value); }).join(', ')) : '') + '</span>'; }).join('') + '</div>';
    if (num && plain(num.value)) one('Number', plain(num.value)); if (pg) one('Progress, %', progNow(c, pg));
    if (h) h = '<section class="ip-sec"><h4>Details</h4>' + h + '</section>';
    if (levelOf(c)) h += '<section class="ip-sec"><h4>Level</h4><div class="vw-body"><div class="vw-p">' + esc(plain(levelOf(c).value)) + '</div></div></section>';
    if (bd) h += '<section class="ip-sec"><h4>Badge</h4><span class="vw-badge" style="background:' + (MX.normColor(bd.style.fillColor) || 'transparent') + ';border-color:' + (MX.normColor(bd.style.strokeColor) || 'transparent') + ';color:' + (MX.normColor(bd.style.fontColor) || 'inherit') + '">' + esc(plain(bd.value)) + '</span></section>';
    return h;
  }
  function keySection(key) {
    var P = keyParts(key);
    var rows = P.items.map(function (it, i) {
      var col = keyColourOf(it), chip = keyChip(it);
      var sid = isSysIcon(it.mark) ? it.mark.style.sfdDot : null;
      return '<div class="krow">' + (sid ? sysIcoBtn({ id: sid, label: it.text ? plain(it.text.value) : '', img: it.mark.style.image }) : '<label class="ksw" title="Colour of this item">' + chip + '<input type="color" data-kcol="' + i + '" value="' + col + '" aria-label="Colour of item ' + (i + 1) + '"></label>') +
        '<input type="text" class="ktext" data-ktext="' + i + '" value="' + esc(it.text ? plain(it.text.value) : '') + '" aria-label="Label of item ' + (i + 1) + '">' +
        '<button type="button" class="rt-x" data-kdel="' + i + '" title="Remove this item" aria-label="Remove item ' + (i + 1) + '">' + ic('x') + '</button>' + (sid ? sysPicker(sid) : '') + '</div>';
    }).join('');
    return '<section class="ip-sec"><h4>Key items</h4>' +
      (P.title ? '<span class="fl">Title</span><input type="text" id="k-title" value="' + esc(plain(P.title.value)) + '">' : '') +
      '<span class="fl">Items <span class="fl-n">' + P.items.length + '</span></span><div class="klist">' + rows + '</div>' +
      '<div class="stack">' + ibtn('k-add', 'plus', 'Add item', 'Add an item to the key') + '</div>' +
      '<p class="ip-hint ip-info">' + ic('info') + '<span>Click a swatch to change its colour' + (iconMode() ? ', or an icon to change it' : '') + '. The key lays itself out again as you edit.</span></p></section>';
  }
  // The icon of a row stands on the row, at its left end, but is not a part of it.
  function laneIcon(c) {
    if (!isLane(c)) return null; var g = c.geo;
    return page().cells.filter(function (k) { return k.vertex && k.parent === c.parent && k.style.shape === 'image' && k.style.image && !isDot(k) && !isPic(k) && k.geo.x >= g.x && k.geo.x < g.x + 40 && k.geo.y >= g.y && k.geo.y + k.geo.h <= g.y + g.h + 1; })[0] || null;
  }
  function iconOf(c) { if (!c || !c.vertex) return null; var l = iconsOf(c); return l.length > 2 && !plain(c.value) ? null : l[0] || null; } // a screen or a bar with many icons has none of its own
  function iconsOf(c) { return page().cells.filter(function (k) { return k.vertex && k.parent === c.id && k.style.shape === 'image' && k.style.image && !isDot(k) && k.geo && !k.geo.relative; }); }
  var REMOVED_ICONS = [], ICO_OPEN = '';
  // a click on the icon of a card means that icon: its section opens and comes into view
  function showIcon(id) {
    var k = cellById(id), c = cellById(Array.from(S.sel)[0]); if (!k || S.sel.size !== 1 || k.style.shape !== 'image' || isDot(k) || inHeader(k)) return;
    if (k !== c) { if (iconOf(c) !== k) return; ICO_OPEN = c.id; renderInspector(); }
    var el = inspector.querySelector('.ico-now'); if (el) el.closest('.ip-sec').scrollIntoView({ block: 'nearest' });
  }
  function iconUris() {
    var seen = []; REMOVED_ICONS.forEach(function (u) { u = tileShape(u, false); if (seen.indexOf(u) < 0) seen.push(u); });
    file.pages.forEach(function (p) { p.cells.forEach(function (c) { if (c.vertex && c.style.shape === 'image' && c.style.image && (c.style.sfdMood === undefined || c.style.sfdMood === 'own')) { var u = tileShape(c.style.image, false); if (seen.indexOf(u) < 0) seen.push(u); } }); });
    return seen.filter(function (u) { return !AVA[u]; }).concat(Object.keys(AVA));
  }
  // An icon comes back where the old one was (the text makes room again); a card that never had one gets it at the left.
  // Zones (boxes that hold other shapes) take a header of their own: icon tile, eyebrow, title, subtitle.
  // The shapes inside keep their gap under that header, so they move down or up as it grows or shrinks.
  function isZone(c) { return !!(c && c.vertex && !c.edge && c.geo && !c.geo.relative && !keyOf(c) && !inHeader(c) && (isLane(c) || holdsShapes(c))); }
  var ZGAP = {};
  function zoneHeadBottom(z) {
    var st = Object.assign({}, z.style, { html: '1' }), sp = parseFloat(st.spacing), b = 0; if (!isFinite(sp)) sp = 2;
    var pl = sp + (parseFloat(st.spacingLeft) || 0), pr = sp + (parseFloat(st.spacingRight) || 0), pt = sp + (parseFloat(st.spacingTop) || 0);
    if (plain(z.value)) { try { b = pt + MX.layoutLabel(z.value, st, Math.max(8, z.geo.w - pl - pr)).h; } catch (e) { b = 0; } }
    var ico = iconOf(z); if (ico) b = Math.max(b, ico.geo.y + ico.geo.h);
    return b;
  }
  function zoneKids(z) { return page().cells.filter(function (k) { return k.parent === z.id && k.vertex && k.geo && !k.geo.relative && !(k.style.shape === 'image' && k.style.image) && !isBadge(k) && !isDot(k) && !isTextPart(k); }); }
  function zoneMark(z) { if (!isZone(z) || ZGAP[z.id] !== undefined) return; var ks = zoneKids(z); if (ks.length) ZGAP[z.id] = Math.min.apply(null, ks.map(function (k) { return k.geo.y; })) - zoneHeadBottom(z); }
  function zoneFit(z) {
    if (!isZone(z) || ZGAP[z.id] === undefined || z.style.verticalAlign !== 'top') return;
    var ks = zoneKids(z), top = Math.min.apply(null, ks.map(function (k) { return k.geo.y; })), d = Math.round(zoneHeadBottom(z) + ZGAP[z.id] - top);
    if (!d) return;
    ks.forEach(function (k) { k.geo.y += d; }); z.geo.h += d; makeRoom(z, d);
  }
  // A start or end pill (both ends fully round) carries its icon as a circle, 24px, 8px from the left end; any other box gets the square tile.
  // drawn as a pill or a start / end shape (isPill, above, is the arrow label of a mapping)
  function isImgCell(c) { return c.style.shape === 'image' && !c.value; }
  function isOval(c) { if (!c || !c.geo || !cornerable(c) || isZone(c) || c.style.rounded !== '1' || c.geo.w <= c.geo.h) return false; var m = c.geo.h / 2 - 1; return radiiOf(c).every(function (r) { return r >= m; }); }
  function tileShape(uri, round) {
    var m = /^(data:image\/svg\+xml(?:;base64)?,)([A-Za-z0-9+/=]+)$/.exec(uri || ''); if (!m) return uri;
    try { var a = '<rect width="100" height="100" rx="', s = atob(m[2]), t = s.replace(a + (round ? '15"' : '50"'), a + (round ? '50"' : '15"')); return t === s ? uri : m[1] + btoa(t); } catch (e) { return uri; }
  }
  // the text of a pill starts as far from its icon as the text of a card does
  function pillGap(c) {
    var ico = iconOf(c), st = c.style; if (!ico || !isOval(c) || iconPos(c) !== 'default' || !plain(c.value) || ico.geo.x > c.geo.w / 2) return;
    var need = ico.geo.x + ico.geo.w + 10; if ((parseFloat(st.spacingLeft) || 0) >= need) return;
    st.spacingLeft = String(need); if (st.spacingRight === undefined) st.spacingRight = '14';
    if (st.sfdIcoBase) { var b = st.sfdIcoBase.split(','); b[2] = st.spacingLeft; b[3] = st.spacingRight; st.sfdIcoBase = b.join(','); }
  }
  // What stood beside a removed icon or badge moves into its room; words under an icon move up to the middle.
  // The owner remembers what moved (sfdGap), so an icon that is added again finds its old place.
  function closeGap(r, parent, owner) {
    var R = r.x + r.w, own = owner && owner.id !== parent && isLane(owner), mv = [], how = '', d = 0;
    var ks = page().cells.filter(function (k) { return k.vertex && k.parent === parent && k !== owner && k.geo && !k.geo.relative && k.style.shape !== 'image' && !isLane(k); }), bare = function (k) { return ('text' in k.style || !k.style.fillColor || k.style.fillColor === 'none') && plain(k.value); };
    var level = function (k) { return k.geo.y < r.y + r.h && k.geo.y + k.geo.h > r.y; };
    var by = ks.filter(function (k) { return (bare(k) || k.style.part === '1' && plain(k.value) && k.geo.h < 34) && level(k) && k.style.align !== 'center' && k.geo.x > R - 7 && k.geo.x < R + 32; });
    var box = cellById(parent); // a picture inside a field with words of its own
    if (box && box.geo && plain(box.value) && box.style.align === 'left' && (parseFloat(box.style.spacingLeft) || 0) > R - 7) box.style.spacingLeft = String(Math.round(r.x));
    if (own && plain(owner.value)) { var L = parseFloat(owner.style.spacingLeft) || 0; if (owner.geo.x + L > R - 7 && owner.geo.x + L < R + 40) { how = 's'; d = L; owner.style.spacingLeft = String(Math.max(4, Math.round(r.x - owner.geo.x))); } }
    if (!how && by.length) {
      var x0 = Math.min.apply(null, by.map(function (k) { return k.geo.x; })); d = Math.round(x0 - r.x); how = 'x';
      mv = ks.filter(function (k) { return Math.abs(k.geo.x - x0) < 4 && (by.indexOf(k) >= 0 || (owner && owner.id === parent && (bare(k) || k.style.part === '1') && k.geo.y >= r.y)); });
      mv.forEach(function (k) { k.geo.x -= d; if (bare(k) || k.style.sfdSp === 'rule') k.geo.w += d; });
    } else if (!how) {
      mv = ks.filter(function (k) { return bare(k) && k.style.align === 'center' && Math.abs(k.geo.x + k.geo.w / 2 - r.x - r.w / 2) < 14 && k.geo.y > r.y + r.h - 8 && k.geo.y < r.y + r.h + 20; });
      if (mv.length) { how = 'y'; d = Math.round((mv[0].geo.y - r.y) / 2); mv.forEach(function (k) { k.geo.y -= d; }); }
    }
    if (how && owner) owner.style.sfdGap = [r.x, r.y, r.w, r.h, how, d, owner.id === parent ? 1 : 0].concat(mv.map(function (k) { return k.id; })).join('/');
    if (owner && isSec(owner)) fitSec(owner, secSpare(owner));
    return how;
  }
  function openGap(card, uri) {
    var g = (card.style.sfdGap || '').split('/'); delete card.style.sfdGap; if (g.length < 7) return null;
    var d = +g[5], ids = g.slice(7), cs = page().cells, par = g[6] === '1' ? card.id : card.parent;
    if (g[4] === 's') card.style.spacingLeft = String(d);
    cs.forEach(function (k) { if (ids.indexOf(k.id) < 0) return; if (g[4] === 'y') { k.geo.y += d; return; } k.geo.x += d; if (k.style.sfdSp === 'rule' || !k.style.fillColor || k.style.fillColor === 'none') k.geo.w = Math.max(20, k.geo.w - d); });
    var ico = { id: newId(card.id + '_ico'), vertex: true, parent: par, connectable: '0', value: '', style: { html: '1', shape: 'image', aspect: 'fixed', imageAspect: '1', image: uri, part: '1' }, geo: { x: +g[0], y: +g[1], w: +g[2], h: +g[3], relative: false } }, at = cs.indexOf(card);
    cs.forEach(function (k, i) { if (k.parent === card.id) at = Math.max(at, i); }); cs.splice(at + 1, 0, ico);
    if (isSec(card)) fitSec(card, secSpare(card));
    return ico;
  }
  function addIcon(card, uri) {
    if (card.style.sfdGap) { var again = openGap(card, tileShape(uri, isOval(card))); if (again) return again; }
    var st = card.style, pill = isOval(card), sec = isSec(card), sz = sec ? 44 : (st.sfdIcoBase && +st.sfdIcoBase.split(',')[6]) || (pill ? 24 : isTbl(card) ? 32 : st.sfdMini ? 14 : 22), at0 = st.sfdMini ? 0 : 8; uri = tileShape(uri, pill);
    if (isZone(card)) { // a 38px tile in the top left corner; the header text starts beside it
      zoneMark(card);
      var zi = { id: newId(card.id + '_ico'), vertex: true, parent: card.id, connectable: '0', value: '', style: { html: '1', shape: 'image', aspect: 'fixed', imageAspect: '1', image: uri, part: '1' }, geo: { x: 16, y: 16, w: 38, h: 38, relative: false } };
      var zc = page().cells, zl = zc.indexOf(card); zc.forEach(function (k, i) { if (k.parent === card.id) zl = Math.max(zl, i); }); zc.splice(zl + 1, 0, zi);
      if (st.sfdZoneL === undefined) st.sfdZoneL = st.spacingLeft || '0';
      st.spacingLeft = '66'; zoneFit(card);
      return zi;
    }
    var ico = { id: newId(card.id + '_ico'), vertex: true, parent: card.id, connectable: '0', value: '', style: { html: '1', shape: 'image', aspect: 'fixed', imageAspect: '1', image: uri, part: '1' }, geo: { x: sec ? 14 : at0, y: Math.round((card.geo.h - bandOf(card) - sz) / 2), w: sz, h: sz, relative: false } };
    var cs = page().cells, at = cs.indexOf(card), after = at; cs.forEach(function (k, i) { if (k.parent === card.id) after = Math.max(after, i); });
    var spare = isTbl(card) ? tblSpare(card) : 0; cs.splice(after + 1, 0, ico); if (sec) return ico;
    if (isTbl(card)) { delete st.sfdIco; fitTbl(card, null, spare); return ico; }
    if (st.sfdIcoBase) { placeIcon(card, 'default'); pillGap(card); return ico; }
    if (pill && plain(card.value)) pillGap(card);
    else if (plain(card.value)) { var L = parseFloat(st.spacingLeft) || 0; var nl = st.sfdMini ? sz + 2 : 8 + sz + 8; if (L < nl) st.spacingLeft = String(nl); }
    else { // inner text boxes beside the left edge slide right to make room
      page().cells.forEach(function (k) { if (k.parent === card.id && k !== ico && isTextPart(k) && k.geo && k.geo.x < 8 + sz + 6 && k.geo.y < ico.geo.y + sz && k.geo.y + k.geo.h > ico.geo.y) { var d = 8 + sz + 8 - k.geo.x; k.geo.x += d; k.geo.w = Math.max(20, k.geo.w - d); } });
    }
    return ico;
  }
  // the picker on an icon swaps its picture in place (a round tile stays round); on a box it adds an icon
  function setIcon(c, uri) {
    var had = c.style.shape !== 'image' && (iconOf(c) || laneIcon(c)); if (had) c = had;
    if (c.style.shape !== 'image') { addIcon(c, uri); fitText(c); return; }
    c.style.image = tileShape(uri, tileShape(c.style.image, false) !== c.style.image); if (AVA[uri]) c.style.sfdAva = '1'; else delete c.style.sfdAva; if (c.style.sfdMood !== undefined) c.style.sfdMood = 'own'; // still a point of the feeling line: the faces stay on offer
  }
  // the icon in use: its picture, and a button that takes it away
  function iconNow(ico, tip) {
    return '<div class="ico-now"><span class="ico-pic"><img src="' + esc(imgSrc(ico.style.image)) + '" alt="The icon in use"></span><span class="ico-txt"><b>' + (ico.style.opacity === '0' ? 'Hidden icon' : 'Selected icon') + '</b><span>Pick another one to replace it</span></span>' +
      '<button type="button" class="ibtn danger" id="i-icodel" title="' + tip + '">' + ic('trash') + '<span>Remove</span></button></div>';
  }
  function iconPicker(now) {
    var uris = iconUris(), cur = now && tileShape(now.style.image, false);
    var pick = function (faces) { return uris.slice(0, 120).map(function (u, i) { if (!!AVA[u] !== faces) return ''; var src = u.replace(/^(data:image\/[a-z+.-]+),/, '$1;base64,'); if (/;base64;base64,/.test(src)) src = src.replace(';base64;base64,', ';base64,'); var on = uris[i] === cur, n = AVA[u] ? ' (' + AVA[u] + ')' : ''; return '<button type="button" class="ipick' + (faces ? ' face' : '') + (on ? ' on' : '') + '" data-addico="' + i + '" title="' + (on ? 'The icon in use' : faces ? 'Use this face' : 'Use this icon') + n + '" aria-pressed="' + on + '"><img src="' + src + '" alt=""></button>'; }).join(''); };
    var faces = pick(true), rest = pick(false); faces = faces && '<span class="fl">Pick a face</span><div class="ipicks">' + faces + '</div>'; rest = rest && '<span class="fl">Pick an icon</span><div class="ipicks">' + rest + '</div>';
    return (now && AVA[cur] ? faces + rest : rest + faces || '<p class="ip-hint">This diagram has no icons yet.</p>') +
      '<div class="stack"><label class="ibtn" title="Use your own SVG, PNG or JPG">' + ic('plus') + '<span>Upload an icon</span><input type="file" id="i-icoup" accept="image/svg+xml,image/png,image/jpeg" hidden></label></div>';
  }
  function iconPos(c) { return (c && c.style.sfdIco) || 'default'; }
  function tmTitleRect(M, E, tb, frame) {
    var st = Object.assign({}, frame.style, { html: '1' }), g = frame.geo, own = frame === M.c;
    var sp = parseFloat(st.spacing); if (!isFinite(sp)) sp = 2;
    var padL = sp + (parseFloat(st.spacingLeft) || 0), padR = sp + (parseFloat(st.spacingRight) || 0), padT = sp + (parseFloat(st.spacingTop) || 0), padB = sp + (parseFloat(st.spacingBottom) || 0);
    var avail = Math.max(8, g.w - padL - padR), P = tmParseCell(frame);
    var inF = E.slice(tb.a, tb.a + tb.n).filter(function (e) { return e.cell === frame; });
    if (!inF.length) return null;
    var i0 = inF[0].i, i1 = inF[inF.length - 1].i;
    var lay = function (h) { try { return h ? MX.layoutLabel(h, st, avail) : { h: 0, w: 0, lines: [] }; } catch (e) { return { h: 0, w: 0, lines: [] }; } };
    var H = lay(tmJoin(P.segs, P.seps)).h, preH = lay(tmJoin(P.segs.slice(0, i0), P.seps.slice(0, Math.max(0, i0 - 1)))).h, T = lay(tmJoin(P.segs.slice(i0, i1 + 1), P.seps.slice(i0, i1)));
    if (!T.lines.length) return null;
    var va = st.verticalAlign || 'middle', ty0 = va === 'top' ? padT : va === 'bottom' ? g.h - padB - H : padT + (g.h - padT - padB - H) / 2;
    var A = lay(tmJoin(P.segs, P.seps)), ax = function (w) { return al === 'left' ? padL : al === 'right' ? g.w - padR - w : padL + (avail - w) / 2; };
    var pt0 = T.lines[0].pt || 0, pbN = T.lines[T.lines.length - 1].pb || 0, al = st.align || 'center';
    var x = al === 'left' ? padL : al === 'right' ? g.w - padR - T.w : padL + (avail - T.w) / 2;
    var ox = own ? 0 : g.x, oy = own ? 0 : g.y;
    return { x: x + ox, y: ty0 + preH + pt0 + oy, w: T.w, h: Math.max(8, T.h - pt0 - pbN), top: ty0 + oy, bottom: ty0 + H + oy, bx: ax(A.w) + ox, bw: A.w };
  }
  function icoKids(card) { return page().cells.filter(function (k) { return k.vertex && k.parent === card.id && k.geo && !k.geo.relative && isTextPart(k); }); }
  function solidKid(k) { return !!k.style.fillColor && k.style.fillColor !== 'none' && k.style.sfdSp !== 'rule' && k.geo.h > 3; } // a pill, a number in a circle, a box
  // which places make sense for the icon of this shape: none in a container of a mockup or on an upright bar, only beside the words in a small field or a head
  function icoPlaces(c) {
    var all = ['default', 'left', 'right', 'above', 'below', 'hidden'], ks = page().cells.filter(function (k) { return k.vertex && k.parent === c.id && k.geo && !k.geo.relative && k.style.shape !== 'image'; });
    if (c.style.sfdHub) return all.slice(1); // its icon is drawn above the title
    if (c.style.horizontal === '0' || (isMock(c) && !plain(c.value))) return ['default', 'hidden'];
    if (isTbl(c)) return ['default', 'right', 'hidden'];
    if (isMock(c) || c.style.sfdMini || c.connectable === '0' && c.geo.h <= 24 || 'swimlane' in c.style || ks.some(function (k) { return (plain(c.value) && 'text' in k.style && plain(k.value)) || (solidKid(k) && !isBadge(k) && !k.style.sfdLevel && k.geo.w >= c.geo.w / 3); }) || ks.filter(function (k) { return solidKid(k) && !isBadge(k) && !k.style.sfdLevel; }).length > 1) return ['default', 'left', 'right', 'hidden'];
    return all;
  }
  // free room at the right of a card at this height: a badge, a level chip or a number there keeps its place
  function rightEnd(card, ico, y, h) {
    var end = card.geo.w;
    page().cells.forEach(function (k) { if (k !== ico && k.vertex && k.parent === card.id && k.geo && !k.geo.relative && k.style.opacity !== '0' && k.geo.w < card.geo.w / 2 && (isBadge(k) || k.style.sfdLevel || !isTextPart(k) || solidKid(k)) && k.geo.x + k.geo.w / 2 > card.geo.w / 2 && k.geo.y < y + h + 2 && k.geo.y + k.geo.h > y - 2) end = Math.min(end, k.geo.x); });
    return end;
  }
  // is there room for the icon beside the longest word?
  function sideRoom(c) {
    var ico = iconOf(c), w = 0; if (!ico || !plain(c.value) || isTbl(c) || isMock(c) || c.style.sfdMini || /^(left|right)$/.test(iconPos(c))) return true;
    tmParseCell(c).segs.forEach(function (ln) { var o = tmLook(ln, c.style); String(o.text || '').split(/\s+/).forEach(function (x) { if (x) try { w = Math.max(w, MX.measureLabel(o.bold ? '<b>' + esc(x) + '</b>' : esc(x), Object.assign({}, c.style, { fontSize: o.size || c.style.fontSize }), 0).w); } catch (e) { /* not measured */ } }); });
    return ico.geo.w + 24 + w <= c.geo.w;
  }
  // `fresh`: the place was just chosen, so words under or over an icon are centred with it; later their own alignment counts
  // The page before an icon was moved: with nothing else changed since, the next place starts from there, so "As drawn" gives back exactly what was drawn.
  var ICO_BACK = null;
  function icoState(set) {
    var cs = page().cells; if (!set) return JSON.stringify(cs.map(function (c) { return [c.id, c.value, c.style, c.geo]; }));
    var m = {}; JSON.parse(set).forEach(function (q) { m[q[0]] = q; }); cs.forEach(function (c) { var q = m[c.id]; if (q) { c.style = q[2]; c.geo = q[3]; } });
  }
  function placeIcon(card, pos, fresh) {
    var ico = iconOf(card); if (!ico) return;
    if (isTbl(card)) { fitTbl(card, function () { delete card.style.sfdIco; delete ico.style.opacity; if (pos !== 'default' && pos !== 'left') card.style.sfdIco = pos; if (pos === 'hidden') ico.style.opacity = '0'; }); return; }
    if (card.style.sfdHub && pos === 'default') pos = 'above'; // a tall block is drawn with its icon on top
    var st = card.style, g = card.geo, s = ico.geo.w, sh = ico.geo.h, own = !!plain(card.value), kids = own ? [] : icoKids(card), under = st.sfdHub && pos === 'above' ? 14 : 6;
    var spv = parseFloat(st.spacing); if (!isFinite(spv)) spv = 2;
    var getSp = function (k) { return st[k] === undefined ? '' : st[k]; };
    if (!st.sfdIcoBase || (!st.sfdIco && pos !== 'default')) {
    kids.forEach(function (k) { if (k.style.sfdIcoX !== undefined) { k.geo.x = +k.style.sfdIcoX; delete k.style.sfdIcoX; } });
    st.sfdIcoBase = [ico.geo.x, ico.geo.y, getSp('spacingLeft'), getSp('spacingRight'), getSp('spacingTop'), getSp('spacingBottom'), s].join(',');
    if (!own) st.sfdIcoG = [Math.round(g.h)].concat(kids.map(function (k) { return [k.id, k.geo.x, k.geo.y, k.geo.w, k.geo.h].join(','); })).join('~');
    }
    var b = st.sfdIcoBase.split(','), ix = +b[0], iy = +b[1], num = function (v) { return v === '' || v === undefined ? null : +v; };
    var L = num(b[2]), R = num(b[3]), T = num(b[4]), B = b.length > 5 ? num(b[5]) : num(getSp('spacingBottom'));
    var setSp = function (k, v) { if (v === null || v === undefined) delete st[k]; else st[k] = String(Math.round(v)); };
    setSp('spacingLeft', L); setSp('spacingRight', R); setSp('spacingTop', T); setSp('spacingBottom', B);
    if (st.sfdIcoV) { st.verticalAlign = st.sfdIcoV; delete st.sfdIcoV; }
    var stack = pos === 'above' || pos === 'below', edge = own && !isOval(card) && !isMock(card) && !st.sfdMini;
    var over = own && (st.align || 'center') === 'center' && Math.abs(ix + s / 2 - g.w / 2) < 8 && (st.verticalAlign === 'bottom' ? iy + sh / 2 < g.h / 2 : (T || 0) > iy + sh / 2); // drawn as a picture with words under it
    if (st.sfdIcoA && (fresh || !stack)) { if (st.sfdIcoA === 'center') delete st.align; else st.align = st.sfdIcoA; delete st.sfdIcoA; }
    kids.forEach(function (k) { if (k.style.sfdIcoA) { if (k.style.sfdIcoA === 'center') delete k.style.align; else k.style.align = k.style.sfdIcoA; delete k.style.sfdIcoA; } });
    if (own && stack && fresh && (st.align || 'center') !== 'center') { st.sfdIcoA = st.align; st.align = 'center'; }
    delete ico.style.opacity; delete st.sfdIco;
    ico.geo.x = ix; ico.geo.y = iy;
    if (!own && st.sfdIcoG) {
    var tk = st.sfdIcoG.split('~'), h0 = +tk[0];
    tk.slice(1).forEach(function (t) { var p = t.split(','), k = kids.filter(function (x) { return x.id === p[0]; })[0]; if (k) { k.geo.x = +p[1]; k.geo.y = +p[2]; k.geo.w = +p[3]; k.geo.h = +p[4]; } });
    var low = 0; kids.forEach(function (k) { low = Math.max(low, k.geo.y + k.geo.h); });
    var want = Math.max(h0, Math.ceil(low + 8)), dh = want - g.h;
    if (dh) { g.h = want; makeRoom(card, dh); }
    }
    if (pos === 'default') return;
    st.sfdIco = pos;
    if (over && pos === 'above') return;
    if (over && pos !== 'hidden' && !isMock(card)) { st.sfdIcoV = st.verticalAlign || 'middle'; st.verticalAlign = 'middle'; T = B = null; setSp('spacingTop', 0); setSp('spacingBottom', bandOf(card)); }
    var M = tmBuild(card, false), E = tmEntries(M), tb = M.boxes.filter(function (x) { return x.kind === 'title'; })[0];
    var frame = tb && tb.n ? E[tb.a].cell : null, rect;
    var leftBase = ix + s / 2 <= g.w / 2, F0 = leftBase ? R : L, bare = 'text' in st || ((!st.fillColor || st.fillColor === 'none') && (!st.strokeColor || st.strokeColor === 'none')), F = bare ? F0 : Math.max(F0 || 0, 8 - spv), lr = pos === 'left' || pos === 'right';
    var clampX = function (x) { return Math.round(Math.max(6, Math.min(g.w - s - 6, x))); };
    if (pos === 'hidden') {
    if (own) {
      if (over) { st.sfdIcoV = st.verticalAlign || 'middle'; st.verticalAlign = 'middle'; setSp('spacingTop', 0); setSp('spacingBottom', 0); } // words under a picture move to the middle
      else if (leftBase && st.align === 'left') setSp('spacingLeft', Math.min(ix, F === null ? ix : F)); // a badge or a chip on the right keeps its own room
      else { setSp('spacingLeft', F); setSp('spacingRight', F); }
    }
    else {
    var beside = kids.filter(function (k) { var kcy = k.geo.y + k.geo.h / 2; return k.geo.x >= ix + s - 2 && kcy >= iy - 4 && kcy <= iy + sh + 4; });
    if (beside.length) {
    var kx0 = Math.min.apply(null, beside.map(function (k) { return k.geo.x; })), kx1 = Math.max.apply(null, beside.map(function (k) { return k.geo.x + k.geo.w; }));
    // an icon and title centred together move half the icon's room; a title set at the left of a wide box lines up with the other lines and widens
    var others = kids.filter(function (k) { return beside.indexOf(k) < 0; }), lx = others.length ? Math.min.apply(null, others.map(function (k) { return k.geo.x; })) : ix;
    var vr = Math.max.apply(null, beside.map(function (k) { var w = k.geo.w; if (k.style.align === 'left') { try { w = Math.min(w, MX.measureLabel(k.value, Object.assign({ html: '1' }, k.style), 0).w); } catch (e) { /* box width */ } } return k.geo.x + w; }));
    var gap = Math.max(4, kx0 - (ix + s)), centred = Math.abs((ix + vr) / 2 - g.w / 2) < 8, dx = centred ? -(s + gap) / 2 : Math.min(0, lx - kx0);
    beside.forEach(function (k) { k.geo.x = Math.round(k.geo.x + dx); if (!centred) k.geo.w = Math.round(k.geo.w - dx); });
    }
    }
    ico.style.opacity = '0'; return;
    }
    if (edge && !stack && (st.align || 'center') !== 'center') {
    // beside words that start at one side: the icon stands at the end of the card, at the margin and the height it was drawn with
    var mg = Math.max(8, Math.min(16, leftBase ? ix : g.w - ix - s)), y0 = iy, tx = Math.max(0, mg - spv);
    if (T !== null && T > iy + sh / 2) { setSp('spacingTop', null); y0 = (g.h - bandOf(card) - sh) / 2; }
    if (pos === 'left' && leftBase && (L || 0) + spv >= ix + s) return;
    if (pos === 'left') { ico.geo.x = mg; setSp('spacingLeft', mg + s + 10 - spv); setSp('spacingRight', Math.max(leftBase ? R || 0 : 0, tx)); }
    else { var end = rightEnd(card, ico, y0, sh); ico.geo.x = Math.round(end - (end < g.w ? 8 : mg) - s); setSp('spacingRight', Math.max(R || 0, g.w - ico.geo.x + 8 - spv)); setSp('spacingLeft', leftBase ? tx : Math.max(L || 0, tx)); }
    page().cells.forEach(function (k) { if (pos === 'left' && k !== ico && k.vertex && k.parent === card.id && k.geo && solidKid(k) && k.geo.x < ico.geo.x + s + 2 && k.geo.x + k.geo.w > ico.geo.x && k.geo.y < y0 + sh && k.geo.y + k.geo.h > y0) y0 = Math.max(8, k.geo.y - 6 - sh); });
    ico.geo.y = Math.round(y0 * 2) / 2; return;
    }
    if (own) {
    // the text makes room through its own padding, then the icon sits off the laid-out title
    var need = s + 16 - spv, vg = 10 + s - spv;
    setSp('spacingLeft', pos === 'left' ? Math.max(F || 0, need) : F); setSp('spacingRight', pos === 'right' ? Math.max(F || 0, need) : F);
    if (stack && !isMock(card)) { // the same margin over and under the two, and at both sides
      var mv = isOval(card) ? 6 : 8, far = bandOf(card); vg = mv + sh + under - spv;
      setSp('spacingTop', pos === 'above' ? vg : mv - spv); setSp('spacingBottom', far + (pos === 'below' ? vg : mv - spv));
      if (!isOval(card)) { var mx = Math.max(6, Math.min(F || 0, 14)); setSp('spacingLeft', mx); setSp('spacingRight', mx); }
    } else {
    if (pos === 'above') setSp('spacingTop', Math.max(T || 0, vg));
    if (pos === 'below') setSp('spacingBottom', bandOf(card) + Math.max((B || 0) - bandOf(card), vg));
    }
    rect = frame && tb.n ? tmTitleRect(M, tmEntries(M), tb, frame) : null;
    if (!rect) rect = { x: pos === 'left' ? 16 + s : pos === 'right' ? g.w - s - 16 : g.w / 2, y: iy + sh / 2, w: 0, h: 0, top: 10 + s, bottom: g.h - s - 10 };
    if (!isMock(card) && rect.bw) { rect = { x: rect.bx, w: rect.bw, y: rect.top, h: rect.bottom - rect.top, top: rect.top - 2, bottom: rect.bottom + 2 }; if (stack && st.align === 'left') rect.w = s; else if (stack && st.align === 'right') { rect.x += rect.w - s; rect.w = s; var e2 = rightEnd(card, ico, pos === 'above' ? 8 : g.h - bandOf(card) - 8 - sh, sh); if (e2 < g.w) rect.x = Math.min(rect.x, e2 - 8 - s); } }
    } else {
    // child boxes: move the title (or the boxes around it) aside, growing the card when needed
    if (!frame) return;
    var side = kids.filter(function (k) { return k.geo.y < iy + sh && k.geo.y + k.geo.h > iy; });
    if (stack && !isMock(card)) kids.forEach(function (k) { if ((k.style.align || 'center') === 'center' && Math.abs(k.geo.x + k.geo.w / 2 - g.w / 2) < 3) return; k.style.sfdIcoA = k.style.align || 'center'; k.style.align = 'center'; k.geo.x = 8; k.geo.w = g.w - 16; });
    else if (pos === 'right' && leftBase && !isMock(card) && side.length && frame.style.align === 'left' && Math.min.apply(null, side.map(function (k) { return k.geo.x; })) >= ix + s - 2) {
      var e1 = rightEnd(card, ico, iy, sh), kx = Math.min.apply(null, side.map(function (k) { return k.geo.x; }));
      ico.geo.x = Math.round(e1 - (e1 < g.w ? 8 : Math.max(8, Math.min(16, ix))) - s);
      kids.forEach(function (k) { if (Math.abs(k.geo.x - kx) > 4 && side.indexOf(k) < 0) return; k.geo.x -= kx - ix; k.geo.w = Math.max(20, Math.min(k.geo.w + kx - ix, (side.indexOf(k) >= 0 ? ico.geo.x - 8 : g.w - 8) - k.geo.x)); });
      return;
    } else if (pos === 'left' && leftBase && !isMock(card) && side.length) return;
    rect = tmTitleRect(M, E, tb, frame);
    var low = function (v) { kids.forEach(function (k) { v = Math.max(v, k.geo.y + k.geo.h); }); return v; };
    var grow = function (v) { var dh = Math.max(0, Math.ceil(v + 8 - g.h)); if (dh > 0) { g.h += dh; makeRoom(card, dh); } };
    if (pos === 'left' && rect.x - 8 - s < 6) { var dl = 6 - (rect.x - 8 - s); frame.geo.x = Math.round(frame.geo.x + dl); frame.geo.w = Math.max(20, Math.round(frame.geo.w - dl)); rect = tmTitleRect(M, E, tb, frame); }
    else if (pos === 'right' && rect.x + rect.w + 8 + s > g.w - 6) { frame.geo.x = Math.round(Math.max(2, frame.geo.x - (rect.x + rect.w + 14 + s - g.w))); rect = tmTitleRect(M, E, tb, frame); }
    else if (pos === 'above') {
    var top = rect.y; kids.forEach(function (k) { if (k !== frame && k.geo.y + k.geo.h <= frame.geo.y + 1) top = Math.min(top, k.geo.y); });
    var dy = Math.max(0, 6 + s + 4 - top);
    if (dy) { kids.forEach(function (k) { k.geo.y = Math.round(k.geo.y + dy); }); grow(low(0)); rect = tmTitleRect(M, E, tb, frame); top += dy; }
    rect.top = top;
    } else if (pos === 'below') {
    var tb0 = rect.y + rect.h, fb = frame.geo.y + frame.geo.h, under = kids.filter(function (k) { return k !== frame && k.geo.y >= fb - 1; });
    if (under.length) { var dyb = Math.max(0, Math.ceil(tb0 + 4 + s + 6 - Math.min.apply(null, under.map(function (k) { return k.geo.y; })))); under.forEach(function (k) { k.geo.y = Math.round(k.geo.y + dyb); }); }
    grow(low(tb0 + 4 + s));
    rect.bottom = tb0;
    }
    }
    ico.geo.x = clampX(lr ? (pos === 'left' ? rect.x - 8 - s : rect.x + rect.w + 8) : rect.x + rect.w / 2 - s / 2);
    ico.geo.y = Math.round(lr ? rect.y + rect.h / 2 - sh / 2 : pos === 'above' ? rect.top + 2 - under - sh : rect.bottom + 4);
  }
  // a tall block (sfdHub): icon, title and detail stay together in its middle when its text or its size changes
  function hubFit(c) { if (c && c.style && c.style.sfdHub && iconPos(c) === 'above' && plain(c.value) && iconOf(c)) placeIcon(c, 'above'); }
  /* ------------------------------------------------ connector label place -- */
  function labelCellOf(e) { return page().cells.filter(function (v) { return v.vertex && v.style && v.style.sfdLabelOf === e.id; })[0] || null; }
  function pointAt(P, t) {
    var L = segLens(P), T = L.reduce(function (a, b) { return a + b; }, 0), d = Math.max(0, Math.min(1, t)) * T, k = 0;
    while (k < L.length - 1 && d > L[k]) { d -= L[k]; k++; }
    var u = L[k] ? d / L[k] : 0, a = P[k], b = P[k + 1];
    return { p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, k: k };
  }
  // How far the label sits from its line (px, negative = above, or left of an up-down line). A distance set with the slider is
  // kept in sfdLabelD; the Above / On line / Below presets work it out from the size of the label.
  function labelD(e, w, h, hz, where) {
    if (e.style.sfdLabelD !== undefined && isFinite(+e.style.sfdLabelD)) return +e.style.sfdLabelD;
    var m = hz ? h / 2 + 3 : w / 2 + 5;
    return where === 'above' ? -m : where === 'below' ? m : 0;
  }
  function labelBgOn(e, lv, on) {
    var canvasBg = '#ffffff';
    if (lv) { if (on) { lv.style.fillColor = canvasBg; var cs = page().cells, li = cs.indexOf(lv); if (li >= 0) { cs.splice(li, 1); cs.push(lv); } } else if (lv.style.fillColor === canvasBg) lv.style.fillColor = 'none'; }
    else if (e.value) { if (on) e.style.labelBackgroundColor = canvasBg; else if (e.style.labelBackgroundColor === canvasBg) delete e.style.labelBackgroundColor; }
  }
  function labelDistInfo(e) {
    var P = S.last && S.last.edges.get(e.id); if (!P || P.length < 2) return null;
    var lv = labelCellOf(e), C, A, k;
    if (lv) { var bb = S.last.bounds.get(lv.id); if (!bb) return null; C = { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 }; var nr = nearestOn(P, C); A = nr.p; k = nr.k; }
    else if (e.value) { var pa = pointAt(P, ((+e.geo.x || 0) + 1) / 2), off = e.geo.offset || { x: 0, y: 0 }; A = pa.p; k = pa.k; C = { x: A.x + off.x, y: A.y + off.y }; }
    else return null;
    var hz = Math.abs(P[k + 1].y - P[k].y) < Math.abs(P[k + 1].x - P[k].x), sz = labelSize(e);
    return { A: A, hz: hz, d: Math.round(hz ? C.y - A.y : C.x - A.x), w: sz.w, h: sz.h, lv: lv };
  }
  function labelDRange(e, info) { var m = Math.max(info.hz ? info.h / 2 + 3 : info.w / 2 + 5, Math.abs(info.d)); return Math.max(40, Math.ceil(m / 10) * 10 + 10); }
  function setLabelD(e, d, info) {
    if (!info) return;
    d = Math.round(d);
    var where = Math.abs(d) < 2 ? 'on' : d < 0 ? 'above' : 'below';
    if (info.lv) {
      var lv = info.lv, cx = info.A.x + (info.hz ? 0 : d), cy = info.A.y + (info.hz ? d : 0), po = parentOff(lv);
      lv.geo.x = Math.round(cx - lv.geo.w / 2 - po.x); lv.geo.y = Math.round(cy - lv.geo.h / 2 - po.y);
    } else { e.geo.offset = info.hz ? { x: 0, y: d } : { x: d, y: 0 }; e.geo.y = 0; }
    labelBgOn(e, info.lv, where === 'on');
    e.style.sfdLabelPos = where; e.style.sfdLabelD = String(d);
  }
  function labelDistUi(e) {
    var info = labelDistInfo(e); if (!info) return '';
    var R = labelDRange(e, info);
    return '<span class="fl">Distance from line <span class="fl-h">above is negative</span></span><div class="along"><input type="range" id="i-dist" min="' + (-R) + '" max="' + R + '" step="1" value="' + info.d + '" aria-label="Distance of the label from the line, in pixels"><output id="i-dist-v">' + info.d + ' px</output></div>';
  }
  function labelPos(e) {
    if (e.style.sfdLabelPos) return e.style.sfdLabelPos;
    var i = labelDistInfo(e); return !i ? 'above' : Math.abs(i.d) < 2 ? 'on' : i.d < 0 ? 'above' : 'below';
  }
  function placeLabel(e, where) {
    var P = S.last && S.last.edges.get(e.id); if (!P || P.length < 2) return;
    var lv = labelCellOf(e), gap = 3, canvasBg = '#ffffff';
    if (lv) {
      var bb = S.last.bounds.get(lv.id); if (!bb) return;
      var nr = nearestOn(P, { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 }), A = nr.p, a = P[nr.k], b = P[nr.k + 1];
      var hz = Math.abs(b.y - a.y) < Math.abs(b.x - a.x), cx = A.x, cy = A.y, dd = labelD(e, lv.geo.w, lv.geo.h, hz, where);
      if (hz) cy += dd; else cx += dd;
      var po = parentOff(lv);
      lv.geo.x = Math.round(cx - lv.geo.w / 2 - po.x); lv.geo.y = Math.round(cy - lv.geo.h / 2 - po.y);
      if (where === 'on') { lv.style.fillColor = canvasBg; var cs = page().cells, li = cs.indexOf(lv); if (li >= 0) { cs.splice(li, 1); cs.push(lv); } } else if (lv.style.fillColor === canvasBg) lv.style.fillColor = 'none';
    } else if (e.value) {
      var pa = pointAt(P, ((+e.geo.x || 0) + 1) / 2), q = P[pa.k], r = P[pa.k + 1];
      var hz2 = Math.abs(r.y - q.y) < Math.abs(r.x - q.x);
      var lst = Object.assign({ fontSize: '11' }, e.style, { whiteSpace: undefined, spacing: '0' }), m = MX.measureLabel(e.value, lst, 0);
      var d2 = labelD(e, m.w, m.h, hz2, where);
      e.geo.offset = hz2 ? { x: 0, y: d2 } : { x: d2, y: 0 };
      e.geo.y = 0;
      if (where === 'on') e.style.labelBackgroundColor = canvasBg; else if (e.style.labelBackgroundColor === canvasBg) delete e.style.labelBackgroundColor;
    }
    e.style.sfdLabelPos = where;
  }
  function pathLen(P) { return segLens(P).reduce(function (a, b) { return a + b; }, 0); }
  function labelSize(e) {
    var lv = labelCellOf(e); if (lv) return { w: lv.geo.w, h: lv.geo.h };
    var lst = Object.assign({ fontSize: '11' }, e.style, { whiteSpace: undefined, spacing: '0' }), m = MX.measureLabel(e.value || '', lst, 0);
    return { w: m.w, h: m.h };
  }
  function labelT(e) {
    var P = S.last && S.last.edges.get(e.id); if (!P || P.length < 2) return 0.5;
    var lv = labelCellOf(e);
    if (!lv) return Math.max(0, Math.min(1, ((+e.geo.x || 0) + 1) / 2));
    var bb = S.last.bounds.get(lv.id); if (!bb) return 0.5;
    var nr = nearestOn(P, { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 }), L = segLens(P), d = 0;
    for (var i = 0; i < nr.k; i++) d += L[i];
    d += nr.u * L[nr.k];
    var T = pathLen(P); return T ? d / T : 0.5;
  }
  // start / end keep the label clear of the boxes; centre is the middle of the whole line
  function alongT(e, where) {
    var P = S.last && S.last.edges.get(e.id); if (!P || P.length < 2) return 0.5;
    var T = pathLen(P), sz = labelSize(e), a = pointAt(P, 0.5), hz = Math.abs(P[a.k + 1].y - P[a.k].y) < Math.abs(P[a.k + 1].x - P[a.k].x);
    var clear = (hz ? sz.w / 2 : sz.h / 2) + 14;
    if (where === 'start') return Math.min(0.5, clear / T);
    if (where === 'end') return Math.max(0.5, 1 - clear / T);
    return 0.5;
  }
  function setLabelT(e, t) {
    var P = S.last && S.last.edges.get(e.id); if (!P || P.length < 2) return;
    t = Math.max(0, Math.min(1, t));
    var pos = labelPos(e), lv = labelCellOf(e);
    if (lv) {
      var pa = pointAt(P, t), q = P[pa.k], r = P[pa.k + 1], hz = Math.abs(r.y - q.y) < Math.abs(r.x - q.x), gap = 3;
      var cx = pa.p.x, cy = pa.p.y, dd = labelD(e, lv.geo.w, lv.geo.h, hz, pos); void gap;
      if (hz) cy += dd; else cx += dd;
      var po = parentOff(lv);
      lv.geo.x = Math.round(cx - lv.geo.w / 2 - po.x); lv.geo.y = Math.round(cy - lv.geo.h / 2 - po.y);
    } else {
      e.geo.relative = true; e.geo.x = Math.round((2 * t - 1) * 1000) / 1000;
      placeLabel(e, pos); // the offset follows the segment the label now sits on
    }
    e.style.sfdLabelT = String(Math.round(t * 1000) / 1000);
  }
  function alongNow(e) { var t = labelT(e); return Math.abs(t - alongT(e, 'start')) < 0.02 ? 'start' : Math.abs(t - 0.5) < 0.02 ? 'centre' : Math.abs(t - alongT(e, 'end')) < 0.02 ? 'end' : ''; }
  /* ------------------------------------------------- arrange several shapes -- */
  function selShapes() {
    var vs = Array.from(S.sel).map(cellById).filter(function (c) { return c && c.vertex && c.geo && !c.geo.relative && S.last && S.last.bounds.get(c.id); });
    var ids = {}; vs.forEach(function (c) { ids[c.id] = 1; });
    // a shape inside another selected shape moves with it, so it is left out
    return vs.filter(function (c) { var p = cellById(c.parent), g = 0; while (p && g++ < 10) { if (ids[p.id]) return false; p = cellById(p.parent); } return true; });
  }
  function arrangeShapes(kind) {
    var vs = selShapes(); if (vs.length < 2) return false;
    var B = vs.map(function (c) { return { c: c, b: S.last.bounds.get(c.id) }; });
    var L = Math.min.apply(null, B.map(function (x) { return x.b.x; })), R = Math.max.apply(null, B.map(function (x) { return x.b.x + x.b.w; }));
    var T = Math.min.apply(null, B.map(function (x) { return x.b.y; })), D = Math.max.apply(null, B.map(function (x) { return x.b.y + x.b.h; }));
    var mv = function (x, dx, dy) { x.c.geo.x = Math.round(x.c.geo.x + dx); x.c.geo.y = Math.round(x.c.geo.y + dy); };
    if (kind === 'left') B.forEach(function (x) { mv(x, L - x.b.x, 0); });
    else if (kind === 'right') B.forEach(function (x) { mv(x, R - (x.b.x + x.b.w), 0); });
    else if (kind === 'hcentre') { var cx = (L + R) / 2; B.forEach(function (x) { mv(x, cx - (x.b.x + x.b.w / 2), 0); }); }
    else if (kind === 'top') B.forEach(function (x) { mv(x, 0, T - x.b.y); });
    else if (kind === 'bottom') B.forEach(function (x) { mv(x, 0, D - (x.b.y + x.b.h)); });
    else if (kind === 'vcentre') { var cy = (T + D) / 2; B.forEach(function (x) { mv(x, 0, cy - (x.b.y + x.b.h / 2)); }); }
    else if (kind === 'across' || kind === 'down') {
      if (B.length < 3) return false;
      var hz = kind === 'across', pos = hz ? 'x' : 'y', len = hz ? 'w' : 'h';
      B.sort(function (a, b) { return (a.b[pos] + a.b[len] / 2) - (b.b[pos] + b.b[len] / 2); });
      var span = (B[B.length - 1].b[pos] + B[B.length - 1].b[len]) - B[0].b[pos], used = B.reduce(function (a, x) { return a + x.b[len]; }, 0), gap = (span - used) / (B.length - 1), at = B[0].b[pos];
      B.forEach(function (x) { var d = at - x.b[pos]; if (hz) mv(x, d, 0); else mv(x, 0, d); at += x.b[len] + gap; });
    }
    else if (kind === 'samew') { var W = Math.max.apply(null, B.map(function (x) { return x.c.geo.w; })); B.forEach(function (x) { x.c.geo.w = W; }); }
    else if (kind === 'sameh') { var H = Math.max.apply(null, B.map(function (x) { return x.c.geo.h; })); B.forEach(function (x) { x.c.geo.h = H; }); }
    return true;
  }
  function arrangeSection(n) {
    var btn = function (k, icon, label, title, off) { return '<button type="button" class="seg-b" data-arr="' + k + '" title="' + esc(title) + '"' + (off ? ' disabled' : '') + '>' + ic(icon) + '<span>' + esc(label) + '</span></button>'; };
    return '<section class="ip-sec ip-multi" data-tab="layout" role="tabpanel"><h4>Align and distribute</h4><p class="ip-hint" style="margin:-4px 0 6px">' + n + ' shapes selected</p>' +
      '<span class="fl">Align</span><div class="seg">' + btn('left', 'arL', 'Left', 'Line up the left edges') + btn('hcentre', 'arCH', 'Centre', 'Line up the centres, one above the other') + btn('right', 'arR', 'Right', 'Line up the right edges') +
      btn('top', 'arT', 'Top', 'Line up the top edges') + btn('vcentre', 'arCV', 'Middle', 'Line up the middles, side by side') + btn('bottom', 'arB', 'Bottom', 'Line up the bottom edges') + '</div>' +
      '<span class="fl">Distribute</span><div class="seg two">' + btn('across', 'arDH', 'Horizontally', 'Equal gaps from left to right (3 or more shapes)', n < 3) + btn('down', 'arDV', 'Vertically', 'Equal gaps from top to bottom (3 or more shapes)', n < 3) + '</div>' +
      '<span class="fl">Match size</span><div class="seg two">' + btn('samew', 'arSW', 'Same width', 'Make every shape as wide as the widest') + btn('sameh', 'arSH', 'Same height', 'Make every shape as tall as the tallest') + '</div></section>';
  }
  function bRow(id, b, key, name, dflt, canNone) {
    var raw = b.style[key], none = raw === 'none', v = MX.normColor(raw) || dflt;
    return '<div class="crow"><span class="cname">' + name + '</span>' +
      '<label class="cswatch' + (none ? ' none' : '') + '" title="Pick a ' + name.toLowerCase() + ' colour"><span class="chip" style="background:' + (none ? 'transparent' : v) + '"></span><input type="color" id="' + id + '" data-bkey="' + key + '" value="' + v + '" aria-label="' + name + ' colour"></label>' +
      '<input type="text" class="chex" data-hex="' + id + '" value="' + (none ? '' : v) + '" placeholder="' + (none ? 'none' : '#rrggbb') + '" maxlength="7" spellcheck="false" aria-label="' + name + ' colour as hex">' +
      (canNone ? '<button type="button" class="cnone' + (none ? ' on' : '') + '" data-bnone="' + key + '" title="No ' + name.toLowerCase() + '" aria-pressed="' + none + '">' + ic('noColour') + '</button>' : '<span></span>') + '</div>';
  }
  // corner radii (px) of a box: four values, top left, top right, bottom right, bottom left
  function cornerable(c) { var st = c.style; return c.vertex && !c.edge && !st.shape && !('ellipse' in st) && !('rhombus' in st) && !('text' in st) && !st.image && !('swimlane' in st) && !isBadge(c); }
  function radiiOf(c) {
    var st = c.style; if (st.sfdRadii) return String(st.sfdRadii).split(',').map(function (v) { return Math.round(+v || 0); });
    if (st.rounded !== '1') return [0, 0, 0, 0];
    var a = parseFloat(st.arcSize); if (!isFinite(a)) a = 15;
    var r = st.absoluteArcSize === '1' ? a / 2 : Math.min(c.geo.w, c.geo.h) * Math.min(50, a) / 100;
    r = Math.round(Math.min(r, c.geo.w / 2, c.geo.h / 2)); return [r, r, r, r];
  }
  function setRadii(c, rs) {
    var st = c.style, mx = Math.max.apply(null, rs), same = rs.every(function (v) { return v === rs[0]; });
    if (!mx) { delete st.rounded; delete st.arcSize; delete st.absoluteArcSize; delete st.sfdRadii; return; }
    st.rounded = '1'; st.absoluteArcSize = '1'; st.arcSize = String(mx * 2); // draw.io: one radius, the largest
    if (same) delete st.sfdRadii; else st.sfdRadii = rs.join(',');
  }
  function segBtns(attr, items, cur) { return '<div class="seg" role="group">' + items.map(function (it) { var on = it[0] === cur; return '<button type="button" class="seg-b' + (on ? ' on' : '') + '" ' + attr + '="' + it[0] + '" title="' + esc(it[3] || it[2]) + '" aria-pressed="' + on + '">' + ic(it[1]) + '<span>' + esc(it[2]) + '</span></button>'; }).join('') + '</div>'; }
  /* ------------------------------------------------- collapsible sections -- */
  // Every section of the side panel opens by default; clicking its heading folds it. The choice is kept by section name
  // (and in this browser for next time), so it holds while moving between shapes and tabs.
  var FOLDED = {};
  try { FOLDED = JSON.parse(localStorage.getItem('archistry.folded') || '{}') || {}; } catch (e) { FOLDED = {}; }
  function foldKey(h4) { return (h4.textContent || '').replace(/\d+/g, 'N').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function makeFoldable() {
    inspector.querySelectorAll('.ip-sec > h4').forEach(function (h4) {
      var sec = h4.parentNode, key = foldKey(h4);
      if (!h4.querySelector('.fold-ic')) h4.insertAdjacentHTML('afterbegin', '<svg class="ic fold-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
      h4.setAttribute('role', 'button'); h4.setAttribute('tabindex', '0');
      var set = function (folded) { sec.classList.toggle('folded', folded); h4.setAttribute('aria-expanded', folded ? 'false' : 'true'); };
      set(!!FOLDED[key]);
      var toggle = function () {
        var folded = !sec.classList.contains('folded'); set(folded);
        if (folded) FOLDED[key] = 1; else delete FOLDED[key];
        try { localStorage.setItem('archistry.folded', JSON.stringify(FOLDED)); } catch (e) { /* storage blocked: still works for this visit */ }
      };
      h4.addEventListener('click', toggle);
      h4.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
  }
  // Words that are white on their shape would vanish on the white panel (and dark ones on the dark panel): the panel shows
  // them in its own ink. Only the look of the field changes; the words keep their colour on the diagram.
  function panelInk() {
    var rgb = function (v) { var m = /rgba?\(([\d.]+), ?([\d.]+), ?([\d.]+)/.exec(v); return m && [1, 2, 3].map(function (i) { var x = m[i] / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); };
    var lm = function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    inspector.querySelectorAll('.rt-box, .vw-body').forEach(function (bx) {
      bx.classList.remove('ink');
      var bg = rgb(getComputedStyle(bx).backgroundColor), hard = false; if (!bg || /, 0\)$/.test(getComputedStyle(bx).backgroundColor)) bg = rgb(getComputedStyle(inspector).backgroundColor); if (!bg) return;
      bx.querySelectorAll('font[color], [style*="color"]').forEach(function (e) { var c = rgb(getComputedStyle(e).color); if (c && e.textContent.trim()) { var a = lm(c), b = lm(bg); if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 3) hard = true; } });
      if (hard) bx.classList.add('ink');
    });
  }
  var inkT = 0;
  new MutationObserver(function () { if (!inkT) inkT = requestAnimationFrame(function () { inkT = 0; panelInk(); }); }).observe(inspector, { childList: true, subtree: true, attributes: true, attributeFilter: ['color', 'style'] });
  function renderInspector() {
    var h = '';
    if (S.editing && S.sel.size) {
      var cells = Array.from(S.sel).map(cellById).filter(Boolean);
      var c = cells[0]; if (!c) { inspector.classList.remove('open'); return; }
      var st = c.style, isEdge = !!c.edge;
      var titleTxt = cells.length > 1 ? cells.length + ' items' : (isLine(c) ? 'Line' : isEdge ? 'Connector' : isPill(c) ? 'Mapping arrow' : c.style.shape === 'image' ? 'Icon' : 'Shape');
      var subTxt = '';
      if (cells.length === 1 && isEdge && !isLine(c)) { var sc = c.source && cellById(c.source), tc = c.target && cellById(c.target); subTxt = (sc ? endName(sc) : 'free end') + ' \u2192 ' + (tc ? endName(tc) : 'free end'); }
      else if (cells.length === 1 && isPill(c)) subTxt = page().cells.filter(function (e) { return e.edge && e.target === c.id && cellById(e.source); }).map(function (e) { return endName(cellById(e.source)); }).join(', ') + ' \u2192 ' + endName(c);
      else if (cells.length === 1) { var ct = cardTitle(c); var pc = cellById(c.parent); subTxt = isPic(c) ? plain(wordOf(c).value) || 'No word yet' : isImgCell(c) ? (pc && pc.vertex ? unitName(pc) : 'Pick another picture below') : ct.title || unitName(c); }
      else subTxt = 'Changes apply to every selected item';
      h += '<div class="ip-head"><span class="ip-kind">' + ic(isEdge ? 'route' : 'square') + '</span><div class="ip-names"><div class="ip-title">' + esc(titleTxt) + '</div><div class="ip-sub" title="' + esc(subTxt) + '">' + esc(subTxt) + '</div></div></div>';
      // text
      var keyBox = cells.length === 1 ? keyOf(c) : null;
      var isImg = cells.length === 1 && c.vertex && c.style.shape === 'image';
      if (keyBox) h += keySection(keyBox);
      else if (isImg && !isPic(c)) h += '<section class="ip-sec"><h4>Icon</h4>' + (c.style.image ? iconNow(c, 'Remove this icon') : '') + iconPicker(c) + '</section>';
      else h += '<section class="ip-sec"><h4>Text</h4>' + (cells.length === 1 ? '<button type="button" class="h4-act" id="rt-reset" title="Put the text back as it was when this file was opened">' + ic('reset') + '<span>Reset</span></button>' : '') + '<div class="rt-tool" role="toolbar" aria-label="Text formatting">' +
        tbtn('bold', 'bold', 'Bold (Ctrl+B)') + tbtn('italic', 'italic', 'Italic (Ctrl+I)') + tbtn('underline', 'underline', 'Underline (Ctrl+U)') +
        tbtn('ul', 'list', 'Bulleted list (click again to remove)') + tbtn('ol', 'listOrdered', 'Numbered list (click again to remove)') +
        tbtn('mono', 'code', 'Code font, for API and field names') +
        '<label class="rt-btn rt-colour" title="Colour of the selected words">' + ic('letter') + '<span class="rt-swatch" style="background:#032d60"></span><input type="color" id="rt-color" value="#032d60" aria-label="Text colour"></label>' +
        tbtn('clear', 'eraser', 'Clear formatting') +
        abtn('left', 'alignLeft', 'Align left') + abtn('center', 'alignCenter', 'Centre') + abtn('right', 'alignRight', 'Align right') +
        (cells.length === 1 && (isTbl(c) || isSec(c) || isPic(c)) ? '' : vbtn('top', 'vTop', 'Top of the box') + vbtn('middle', 'vMiddle', 'Middle of the box') + vbtn('bottom', 'vBottom', 'Bottom of the box')) +
        '<button type="button" class="rt-btn" id="rt-space" title="Space before and after the lines you are in" aria-label="Line spacing" aria-expanded="false">' + ic('spacing') + '</button>' +
        '<div class="rt-size" id="rt-sizewrap"><button type="button" class="rt-sizebtn" id="rt-sizebtn" title="Text size: of the selected words, or of the whole box when nothing is selected" aria-haspopup="listbox" aria-expanded="false"><span id="rt-sizeval">12</span>' + ic('chevron') + '</button>' +
          '<div class="rt-sizepop" id="rt-sizepop" role="listbox" aria-label="Text size" hidden><label class="rt-sizecustom"><span>Size</span><input type="number" id="rt-sizein" min="4" max="200" step="1" aria-label="Custom size in pixels"><i>px</i></label>' +
          [8,9,10,11,12,13,14,16,18,20,24,30,36,48].map(function (n) { return '<button type="button" class="rt-sizeopt" role="option" data-size="' + n + '">' + n + '<span>px</span>' + ic('check') + '</button>'; }).join('') + '</div></div>' +
        '<div class="rt-space" id="rt-spacerow" hidden><span class="rs-t">' + ic('spacing') + 'Space</span>' +
          '<label class="rs-f"><span>Before</span><input type="number" id="rt-sb" min="0" max="60" step="2" value="0" aria-label="Space before, in pixels"><i>px</i></label>' +
          '<label class="rs-f"><span>After</span><input type="number" id="rt-sa" min="0" max="60" step="2" value="0" aria-label="Space after, in pixels"><i>px</i></label></div>' +
        '</div>' + richBoxes(cells) + '<p class="ip-hint ip-info">' + ic('info') + '<span>Select words, then format them. Alignment applies to the whole shape.</span></p></section>' + (isPic(c) && cells.length === 1 ? '<section class="ip-sec"><h4>Icon</h4>' + iconNow(c, 'Remove this face and its word') + moodHtml(c) + iconPicker() + '</section>' : '');
      // colour
      h += '<section class="ip-sec"><h4>Colour</h4>';
      if (!isEdge) h += '<span class="fl">Salesforce palette</span><div class="swatches" role="group" aria-label="Salesforce palette">' + KINDS.map(function (k, i) { return '<button type="button" class="sw" data-kind="' + i + '" title="' + k[2] + '" aria-label="' + k[2] + '" style="background:' + k[0] + ';border-color:' + k[1] + '"></button>'; }).join('') + '</div>';
      // any colour, not only the palette: a picker, a hex box to type or paste into, and "none" for fill and border
      var crow = function (id, key, name, dflt, canNone) {
        var raw = st[key], none = raw === 'none', v = hex(raw, dflt);
        return '<div class="crow"><span class="cname">' + name + '</span>' +
          '<label class="cswatch' + (none ? ' none' : '') + '" title="Pick a ' + name.toLowerCase() + ' colour"><span class="chip" style="background:' + (none ? 'transparent' : v) + '"></span><input type="color" id="' + id + '" value="' + v + '" aria-label="' + name + ' colour"></label>' +
          '<input type="text" class="chex" data-hex="' + id + '" value="' + (none ? '' : v) + '" placeholder="' + (none ? 'none' : '#rrggbb') + '" maxlength="7" spellcheck="false" aria-label="' + name + ' colour as hex">' +
          (canNone ? '<button type="button" class="cnone' + (none ? ' on' : '') + '" data-none="' + key + '" title="No ' + name.toLowerCase() + '" aria-pressed="' + none + '">' + ic('noColour') + '</button>' : '<span></span>') + '</div>';
      };
      h += '<span class="fl">Custom</span><div class="cgrid">' + (isEdge ? '' : crow('i-fill', 'fillColor', 'Fill', '#ffffff', true)) + crow('i-stroke', 'strokeColor', isEdge ? 'Line' : 'Border', '#000000', !isEdge) + crow('i-font', 'fontColor', 'Text', '#000000', false) + '</div></section>';
      // line
      h += '<section class="ip-sec"><h4>' + (isEdge ? 'Line' : 'Border') + '</h4><div class="grid2"><div><span class="fl">Width</span><input type="number" id="i-sw" min="0" max="12" step="0.5" value="' + (parseFloat(st.strokeWidth) || 1) + '"></div>';
      h += '<div><span class="fl">Style</span><select id="i-dash"><option value="">Solid</option><option value="6 4"' + (st.dashed === '1' && st.dashPattern !== '1 3' ? ' selected' : '') + '>Dashed</option><option value="1 3"' + (st.dashed === '1' && st.dashPattern === '1 3' ? ' selected' : '') + '>Dotted</option></select></div></div>';
      if (!isEdge && cornerable(c)) {
        var rr = radiiOf(c), each = !!c.style.sfdRadii, cin = function (k, i, lab) { return '<label class="rcorner rc-' + k + '" title="' + lab + '"><span class="rc-ic"></span><input type="number" min="0" max="200" step="1" data-rad="' + i + '" value="' + rr[i] + '" aria-label="' + lab + ' radius"></label>'; };
        h += '<span class="fl">Corners</span>' + segBtns('data-radmode', [['all', 'rAll', 'All corners'], ['each', 'rEach', 'Each corner']], each ? 'each' : 'all') +
          (each ? '<div class="rgrid">' + cin('tl', 0, 'Top left') + cin('tr', 1, 'Top right') + cin('bl', 3, 'Bottom left') + cin('br', 2, 'Bottom right') + '</div>'
                : '<div class="rall"><span class="fl">Radius</span><input type="number" min="0" max="200" step="1" id="i-rad" value="' + Math.max.apply(null, rr) + '"><i>px</i></div>');
      }
      if (isEdge) {
        var arrows = ['none', 'block', 'open', 'classic', 'diamond', 'oval', 'ERzeroToMany', 'ERzeroToOne', 'ERmandOne', 'ERmany', 'ERone'];
        var opt = function (v) { return arrows.map(function (a) { return '<option' + (a === v ? ' selected' : '') + '>' + a + '</option>'; }).join(''); };
        h += '<div class="grid2"><div><span class="fl">Start</span><select id="i-sa">' + opt(st.startArrow || 'none') + '</select></div><div><span class="fl">End</span><select id="i-ea">' + opt(st.endArrow === undefined ? 'classic' : st.endArrow) + '</select></div></div>';
        h += '</section><section class="ip-sec"><h4>Route</h4><div class="grid2">' + ibtn('i-reroute', 'route', 'Straighten', 'Clear the bends and let the line route itself') + ibtn('i-flip', 'swap', 'Reverse', 'Swap the start and the end') + '</div></section>';
        if (cells.length === 1 && (c.value || labelCellOf(c))) h += '<section class="ip-sec"><h4>Label position</h4>' + segBtns('data-lp', [['above', 'lblAbove', 'Above', 'Above the line (left of an up-down line)'], ['on', 'lblOn', 'On line', 'On the line, with a background'], ['below', 'lblBelow', 'Below', 'Below the line (right of an up-down line)']], labelPos(c)) +
          '<span class="fl">Along the line</span>' + segBtns('data-along', [['start', 'alStart', 'Start', 'Near where the connector starts'], ['centre', 'alCentre', 'Centre', 'The middle of the connector'], ['end', 'alEnd', 'End', 'Near where the connector ends']], alongNow(c)) +
          '<div class="along"><input type="range" id="i-along" min="0" max="100" step="1" value="' + Math.round(labelT(c) * 100) + '" aria-label="Label position along the connector"><output id="i-along-v">' + Math.round(labelT(c) * 100) + '%</output></div>' + labelDistUi(c) + '</section>';
        var js = st.jumpStyle || 'none', jz = String(parseFloat(st.jumpSize) || 8);
        var jopt = function (v, t) { return '<option value="' + v + '"' + (js === v ? ' selected' : '') + '>' + t + '</option>'; };
        var zopt = function (v, t) { return '<option value="' + v + '"' + (jz === v ? ' selected' : '') + '>' + t + '</option>'; };
        h += '<section class="ip-sec"><h4>Crossings</h4><div class="grid2"><div><span class="fl">Style</span><select id="i-jump">' + jopt('arc', 'Hop over') + jopt('gap', 'Cut through') + jopt('sharp', 'Kink') + jopt('none', 'Plain') + '</select></div><div><span class="fl">Size</span><select id="i-jsize">' + zopt('6', 'Small') + zopt('8', 'Medium') + zopt('12', 'Large') + '</select></div></div>';
        h += '<div class="stack">' + ibtn('i-jall', 'copyAll', 'Apply to all connectors', 'Use this style on every connector') + '</div>';
        h += '<span class="fl">Who hops</span><div class="grid2">' + ibtn('i-hopme', 'up', 'This line', 'This line hops over the lines it crosses') + ibtn('i-hopthem', 'down', 'The others', 'The lines that cross this one hop over it') + '</div><p class="ip-hint">Or click a dot on a crossing to choose just that one.</p></section>';
      } else {
        h += '</section>';
        if (c.geo) h += '<section class="ip-sec"><h4>Size</h4><div class="grid2"><div><span class="fl">Width</span><input type="number" id="i-w" step="10" value="' + Math.round(c.geo.w) + '"></div><div><span class="fl">Height</span><input type="number" id="i-h" step="10" value="' + Math.round(c.geo.h) + '"></div></div></section>';
        if (cells.length === 1 && c.vertex && !isPill(c) && !isBadge(c) && !keyOf(c) && !inHeader(c) && (badgeOf(c) || !holdsShapes(c)) && (badgeOf(c) || (c.geo && c.geo.w >= 80 && c.geo.h >= 36))) {
          var bdg = badgeOf(c);
          if (bdg) {
            h += '<section class="ip-sec"><h4>Badge</h4><button type="button" class="h4-act danger" id="i-bdel" title="Remove the badge; the text gets its room back">' + ic('trash') + '<span>Remove</span></button>' +
              '<span class="fl">Text</span><input type="text" id="i-btext" maxlength="24" value="' + esc(plain(bdg.value)) + '" placeholder="1">' +
              '<div class="grid2 bgrid"><div><span class="fl">Shape</span>' + segBtns('data-bshape', [['rect', 'bRect', 'Tag'], ['circle', 'bCircle', 'Circle']], badgeCircle(bdg) ? 'circle' : 'rect') + '</div>' +
              '<div><span class="fl">Position</span>' + segBtns('data-bedge', [['in', 'bIn', 'Inside'], ['edge', 'bEdge', 'On edge', 'Centred on the corner, half outside the card']], badgeOnEdge(bdg) ? 'edge' : 'in') + '</div></div>' +
              '<span class="fl">Corner</span>' + segBtns('data-bpos', [['tl', 'bTL', 'Top left'], ['tr', 'bTR', 'Top right'], ['bl', 'bBL', 'Bottom left'], ['br', 'bBR', 'Bottom right']], badgePos(bdg)) +
              '<span class="fl">Colours</span><div class="cgrid">' + bRow('b-fill', bdg, 'fillColor', 'Fill', '#ffffff', true) + bRow('b-stroke', bdg, 'strokeColor', 'Border', '#0176d3', true) + bRow('b-font', bdg, 'fontColor', 'Text', '#0176d3', false) + '</div></section>';
          } else h += '<section class="ip-sec"><h4>Badge</h4><div class="stack">' + ibtn('i-badd', 'plus', 'Add a badge', 'Add a small numbered tag in the top right corner') + '</div></section>';
        }
        if (cells.length === 1 && levelOf(c)) h += '<section class="ip-sec"><h4>Level</h4><input type="text" id="i-level" maxlength="6" value="' + esc(plain(levelOf(c).value)) + '" aria-label="Level"></section>';
        if (canDots(cells)) h += sysSection(c);
        var lt = cells.length === 1 && linkTagOf(c);
        if (isPill(c)) { /* a pill has no link tag */ } else if (cells.length === 1 && c.vertex && !c.link && !lt) h += '<section class="ip-sec"><h4>Link</h4><div class="stack">' + ibtn('i-ladd', 'plus', 'Add a link', 'Add a link tag to this shape; clicking the shape or the tag opens it') + '</div></section>';
        else if (cells.length === 1 && c.vertex) h += '<section class="ip-sec"><h4>Link</h4><button type="button" class="h4-act danger" id="i-ldel" title="Remove the link and its tag">' + ic('trash') + '<span>Remove</span></button>' +
          '<span class="fl">URL or page</span><input type="text" id="i-link" value="' + esc(c.link || (lt && lt.link) || '') + '" placeholder="https:// or data:page/id,\u2026">' +
          (lt ? '<span class="fl">Label</span><input type="text" id="i-ltext" maxlength="40" value="' + esc(plain(lt.value)) + '">' +
          '<span class="fl">Position</span>' + segBtns('data-lpos', [['l', 'bBL', 'Bottom left'], ['c', 'bBC', 'Bottom centre'], ['r', 'bBR', 'Bottom right']], linkPos(c, lt)) +
          '<span class="fl">Colours</span><div class="cgrid" data-lk>' + bRow('l-fill', lt, 'fillColor', 'Fill', '#ffffff', true) + bRow('l-stroke', lt, 'strokeColor', 'Border', '#0176d3', true) + bRow('l-font', lt, 'fontColor', 'Text', '#0176d3', false) + '</div>' : '<div class="stack">' + ibtn('i-ladd', 'plus', 'Show a link tag', 'Add a tag on the shape for this link') + '</div>') + '<p class="ip-hint">A web address, or data:page/id, then a page id to open another page of this file.</p></section>';
        if (cells.length === 1 && laneIcon(c) && !iconOf(c)) h += '<section class="ip-sec"><h4>Icon</h4>' + iconNow(laneIcon(c), 'Remove the icon of this row') + '<details class="ico-more"><summary>Change the icon</summary><div></div></details></section>';
        else if (cells.length === 1 && !isImg && !iconOf(c) && c.vertex && !isBadge(c) && !keyOf(c) && !inHeader(c) && (!holdsShapes(c) || isZone(c)) && c.geo && (c.style.sfdMini || (c.geo.w >= 80 && c.geo.h >= 36))) h += '<section class="ip-sec"><h4>Icon</h4>' + iconPicker() + '</section>';
        if (cells.length === 1 && iconOf(c)) h += '<section class="ip-sec"><h4>Icon</h4>' + iconNow(iconOf(c), 'Remove the icon; the text gets its room back') + (isZone(c) || isSec(c) ? '' : segBtns('data-ico', [['default', 'icoDefault', 'As drawn', 'Put the icon back where it was drawn'], ['left', 'icoLeft', 'Left of title', 'Beside the title, on its left'], ['right', 'icoRight', 'Right of title', 'Beside the title, on its right'], ['above', 'icoAbove', 'Above title', 'Centred above the title'], ['below', 'icoBelow', 'Below title', 'Centred below the title'], ['hidden', 'icoHide', 'Hide', 'Keep the icon but do not show it']].filter(function (b) { return icoPlaces(c).indexOf(b[0]) >= 0; }), iconPos(c))) + '<details class="ico-more"><summary>Change the icon</summary><div></div></details></section>';
      }
      if (cells.length === 1 && !isEdge) h += linesHtml(c);
      if (MX.treeDir(page().cells)) h += '<section class="ip-sec"><h4>Diagram direction</h4>' + segBtns('data-flip', [['TB', 'flipTB', 'Vertical', 'The whole tree from top to bottom'], ['LR', 'flipLR', 'Horizontal', 'The whole tree from left to right']], MX.treeDir(page().cells)) + '<p class="ip-hint">Turns the whole diagram. Your texts, colours and sizes stay, and every card gets a tidy place.</p></section>';
      h += '<section class="ip-sec"><h4>Arrange</h4><div class="grid2">' + ibtn('i-front', 'front', 'Bring to front', 'Draw it above the shapes it overlaps') + ibtn('i-back', 'back', 'Send to back', 'Draw it behind the shapes it overlaps') + '</div></section>' +
        '<section class="ip-sec"><h4>Actions</h4><div class="grid2">' + ibtn('i-dup', 'copy', 'Duplicate', 'Ctrl+D') + ibtn('i-del', 'trash', 'Delete', 'Del', 'danger') + '</div></section>';
      var TABOF = { 'Text': 'text', 'Label position': 'text', 'Icon': 'text', 'Badge': 'text', 'Level': 'text', 'Systems': 'text', 'Link': 'text', 'Key items': 'text', 'Colour': 'style', 'Line': 'style', 'Lines': 'style', 'Border': 'style', 'Route': 'layout', 'Crossings': 'layout', 'Size': 'layout', 'Diagram direction': 'layout', 'Arrange': 'layout', 'Actions': 'layout' };
      h = h.replace(/<section class="ip-sec"><h4>([^<]+)<\/h4>/g, function (m, t) { return '<section class="ip-sec" data-tab="' + (TABOF[t] || 'style') + '" role="tabpanel"><h4>' + t + '</h4>'; });
      var nShapes = selShapes().length, multi = nShapes >= 2 ? arrangeSection(nShapes) : '';
      // picking a second shape opens the Layout tab, where the arrange controls live (once per new group)
      var multiKey = nShapes >= 2 ? Array.from(S.sel).sort().join('|') : '';
      if (multiKey && !S.multiKey) S.ipTab = 'layout';
      S.multiKey = multiKey;
      var TABS = [['text', 'Content', 'tabText'], ['style', 'Style', 'tabStyle'], ['layout', isEdge ? 'Route' : 'Layout', isEdge ? 'route' : 'tabLayout']];
      var curTab = S.ipTab || 'text';
      var bar = '<div class="ip-tabs" role="tablist" aria-label="Panel sections">' + TABS.map(function (t) { var on = t[0] === curTab; return '<button type="button" class="ip-tab' + (on ? ' on' : '') + '" role="tab" data-iptab="' + t[0] + '" aria-selected="' + on + '">' + ic(t[2]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</div>';
      var at = h.indexOf('<section class="ip-sec"'); if (at >= 0) h = h.slice(0, at) + bar + multi + h.slice(at);
      inspector.innerHTML = h; inspector.classList.add('open');
      inspector.setAttribute('data-tab', curTab);
      var head = inspector.querySelector('.ip-head'), tb = inspector.querySelector('.ip-tabs'); if (head && tb) tb.style.top = head.offsetHeight + 'px';
      inspector.querySelectorAll('[data-iptab]').forEach(function (b) {
        b.onclick = function () {
          S.ipTab = b.getAttribute('data-iptab'); inspector.setAttribute('data-tab', S.ipTab); inspector.scrollTop = 0;
          inspector.querySelectorAll('[data-iptab]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
        };
      });
      bindInspector(cells);
      makeFoldable();
      return;
    }
    if (!S.editing && S.focus) {
      var f = cellById(S.focus);
      if (f) {
        var ins = [], outs = [];
        var family = new Set([f.id]); descendants(f.id).forEach(function (x) { family.add(x.id); });
        page().cells.forEach(function (e) {
          if (!e.edge) return;
          if (family.has(e.source) && family.has(e.target)) return; // a mapping pill to its own field
          if (family.has(e.source) && e.target) { var pl = cellById(e.target), pr = pl && pl.style.sfdPill === '1'; outs.push([pr ? pl.parent : e.target, plain(e.value) || (pr && /\w/.test(pl.value) ? plain(pl.value) : '')]); }
          else if (family.has(e.target) && e.source) ins.push([e.source, plain(e.value)]);
        });
        var item = function (x) { var o = cellById(x[0]); var on = o ? cardTitle(o).title : x[0]; return '<li data-go="' + esc(x[0]) + '" tabindex="0"><span class="nb-n">' + esc(on) + '</span>' + (x[1] ? '<span class="nb-l">' + esc(x[1]) + '</span>' : '') + '</li>'; };
        var ct = cardTitle(f);
        var stF = f.style || {}, dk = S.theme === 'dark', accent = (dk ? MX.themeColor(stF.strokeColor, 'dark', 'stroke') : MX.normColor(stF.strokeColor)) || 'var(--accent)', tint = (dk ? MX.themeColor(stF.fillColor, 'dark', 'fill') : MX.normColor(stF.fillColor)) || 'var(--hover)';
        h += '<div class="vw-head" style="--k:' + accent + ';--t:' + tint + '">' +
          (ct.eyebrow ? '<div class="vw-eb">' + esc(ct.eyebrow) + '</div>' : '') +
          '<div class="vw-title">' + esc(ct.title) + '</div>' +
          '<div class="vw-stats"><span class="vw-chip" title="Connectors coming in">' + ic('in') + '<b>' + ins.length + '</b> in</span><span class="vw-chip" title="Connectors going out">' + ic('out') + '<b>' + outs.length + '</b> out</span></div></div>';
        h += detailsHtml(f, ct);
        var fd = dotsOf(f); if (fd.length) h += '<section class="ip-sec"><h4>Systems</h4><ul class="nb sysl">' + fd.map(function (k) { return '<li>' + sysThumb({ img: k.style.image, col: MX.normColor(k.style.fillColor) || '#706e6b' }) + '<span class="nb-n">' + esc(k.tooltip || k.style.sfdDot) + '</span></li>'; }).join('') + '</ul></section>';
        if (f.tooltip || f.link) h += '<section class="ip-sec">' + (f.link ? '<h4>Link</h4>' : '') + (f.tooltip ? '<p class="info">' + esc(f.tooltip) + '</p>' : '') + (f.link ? '<button class="ibtn" id="i-open">' + ic('route') + '<span>' + (/^data:page/.test(f.link) ? 'Open drill-down page' : 'Open link') + '</span></button>' : '') + '</section>';
        if (ins.length) h += '<section class="ip-sec"><h4>Comes from</h4><ul class="nb">' + ins.map(item).join('') + '</ul></section>';
        if (outs.length) h += '<section class="ip-sec"><h4>Goes to</h4><ul class="nb">' + outs.map(item).join('') + '</ul></section>';
        if (!ins.length && !outs.length) h += '<section class="ip-sec"><h4>Connections</h4><p class="vw-empty">' + ic('route') + '<span>Nothing connects to this box.</span></p></section>';
        h += '<section class="ip-sec"><p class="ip-hint">Click the canvas to clear. Press <kbd>E</kbd> to edit this diagram.</p></section>';
        inspector.innerHTML = h; inspector.classList.add('open');
        makeFoldable();
        inspector.querySelectorAll('[data-go]').forEach(function (li) { li.onclick = function () { var u = resolveUnit(li.getAttribute('data-go')); if (u) { S.focus = u.id; centerOn(u.id); applyHighlight(); renderInspector(); } }; });
        var ob = $('#i-open'); if (ob) ob.onclick = function () { openLink(f.link); };
        return;
      }
    }
    S.multiKey = '';
    inspector.classList.remove('open'); inspector.innerHTML = '';
  }
  function bindInspector(cells) {
    var once = false;
    var change = function (fn) { return function (ev) { if (!once) { pushUndo(); once = true; } cells.forEach(function (c) { fn(c, ev.target.value, ev); }); if (cells.some(function (c) { return c.edge && !/^key_/.test(c.id); })) syncKeyLines(); softRender(); }; };
    var on = function (id, evn, fn) { var el = $('#' + id); if (el) el.addEventListener(evn, fn); };
    bindRich(); bindFields(cells[0]);
    on('i-fill', 'input', change(function (c, v) { if (c.vertex) c.style.fillColor = v; }));
    on('i-stroke', 'input', change(function (c, v) { c.style.strokeColor = v; }));
    on('i-font', 'input', change(setInk));
    inspector.querySelectorAll('[data-hex]').forEach(function (t) {
      var apply = function () {
        var v = t.value.trim(); if (v && v.charAt(0) !== '#') v = '#' + v;
        if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + v.slice(1).split('').map(function (x) { return x + x; }).join('');
        if (!/^#[0-9a-f]{6}$/i.test(v)) { t.classList.add('bad'); return; }
        t.classList.remove('bad'); t.value = v.toLowerCase();
        var pk = $('#' + t.getAttribute('data-hex')); pk.value = v.toLowerCase(); pk.dispatchEvent(new Event('input', { bubbles: true }));
      };
      t.addEventListener('change', apply); t.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    });
    inspector.querySelectorAll('[data-none]').forEach(function (b) {
      b.onclick = function () { var k = b.getAttribute('data-none'); pushUndo(); cells.forEach(function (c) { if (k === 'fillColor' && !c.vertex) return; c.style[k] = 'none'; }); render(); };
    });
    if (cells.length === 1) bindLines(cells[0]);
    inspector.querySelectorAll('[data-flip]').forEach(function (b) { b.onclick = function () { flipTree(b.getAttribute('data-flip')); }; });
    on('i-sw', 'input', change(function (c, v) { c.style.strokeWidth = String(+v); }));
    on('i-dash', 'change', change(function (c, v) { if (v) { c.style.dashed = '1'; c.style.dashPattern = v; } else { delete c.style.dashed; delete c.style.dashPattern; } }));
    on('i-sa', 'change', change(function (c, v) { if (c.edge) { c.style.startArrow = v; c.style.startFill = /^ER/.test(v) ? '0' : '1'; if (/^ER/.test(v)) c.style.startSize = '10'; } }));
    on('i-ea', 'change', change(function (c, v) { if (c.edge) { c.style.endArrow = v; c.style.endFill = /^ER/.test(v) ? '0' : '1'; if (/^ER/.test(v)) c.style.endSize = '10'; } }));
    on('i-w', 'change', change(function (c, v) { if (c.vertex && +v >= 10) { c.geo.w = +v; hubFit(c); } }));
    on('i-h', 'change', change(function (c, v) { if (c.vertex && +v >= 10) { var ls = labelSnap(); if (isSec(c)) { secGrow(c, Math.max(+v, secPlace(c, true))); return; } var d = +v - c.geo.h; c.geo.h = +v; if (c.style.sfdHeader === undefined) makeRoom(c, d); hubFit(c); labelFix(ls); } }));
    on('i-link', 'change', change(function (c, v) { var t = linkTagOf(c); if (v) { c.link = v; if (t) t.link = v; } else delete c.link; }));
    inspector.querySelectorAll('.sw').forEach(function (sw) { sw.onclick = function () { var k = KINDS[+sw.getAttribute('data-kind')]; pushUndo(); cells.forEach(function (c) { if (!c.vertex) return; if (isLane(c)) softLane(c, k[1]); else if (isTbl(c)) tblTone(c, k[0], k[1]); else { c.style.fillColor = k[0]; c.style.strokeColor = k[1]; } }); render(); }; });
    on('i-reroute', 'click', function () { pushUndo(); cells.forEach(function (c) { if (c.edge && c.style.curved === '1') { c.geo.points = []; return; } if (c.edge) { c.geo.points = []; ['exitX', 'exitY', 'exitDx', 'exitDy', 'entryX', 'entryY', 'entryDx', 'entryDy'].forEach(function (k) { delete c.style[k]; }); if (!c.style.edgeStyle || c.style.edgeStyle === 'none') c.style.edgeStyle = 'orthogonalEdgeStyle'; } }); render(); });
    on('i-flip', 'click', function () { pushUndo(); cells.forEach(function (c) { if (c.edge) { var t = c.source; c.source = c.target; c.target = t; c.geo.points = (c.geo.points || []).slice().reverse(); var s = c.style, ex = [s.exitX, s.exitY], en = [s.entryX, s.entryY]; if (en[0] !== undefined) { s.exitX = en[0]; s.exitY = en[1]; } else { delete s.exitX; delete s.exitY; } if (ex[0] !== undefined) { s.entryX = ex[0]; s.entryY = ex[1]; } else { delete s.entryX; delete s.entryY; } } }); render(); });
    on('i-jump', 'change', change(function (c, v) { if (c.edge) c.style.jumpStyle = v; }));
    on('i-jsize', 'change', change(function (c, v) { if (c.edge) c.style.jumpSize = v; }));
    // a connector hops over the connectors drawn before it (draw.io does the same), so choosing who hops reorders it
    var hopOrder = function (front) {
      pushUndo();
      var cells = page().cells;
      cells.filter(function (c) { return c.edge; }).filter(function (c) { return S.sel.has(c.id); }).forEach(function (c) {
        delete c.style.jumpOver; delete c.style.jumpSkip;
        cells.forEach(function (o) { if (o.edge && o !== c) { setList(o, 'jumpOver', idList(o.style.jumpOver).filter(function (x) { return x !== c.id; })); setList(o, 'jumpSkip', idList(o.style.jumpSkip).filter(function (x) { return x !== c.id; })); } });
        var i = cells.indexOf(c); if (i < 0) return;
        cells.splice(i, 1);
        var idx = []; cells.forEach(function (x, k) { if (x.edge && x.parent === c.parent && (x.source || x.target)) idx.push(k); });
        cells.splice(idx.length ? (front ? idx[idx.length - 1] + 1 : idx[0]) : i, 0, c);
      });
      render(); toast(front ? 'This connector now hops over the lines it crosses' : 'Lines that cross this connector now hop over it');
    };
    on('i-hopme', 'click', function () { hopOrder(true); });
    on('i-hopthem', 'click', function () { hopOrder(false); });
    on('i-jall', 'click', function () { var v = $('#i-jump').value, z = $('#i-jsize').value; pushUndo(); file.pages.forEach(function (pg) { pg.cells.forEach(function (c) { if (c.edge && (c.source || c.target)) { c.style.jumpStyle = v; c.style.jumpSize = z; } }); }); render(); toast('Crossing style applied to every connector'); });
    inspector.querySelectorAll('[data-radmode]').forEach(function (b) {
      b.onclick = function () {
        var each = b.getAttribute('data-radmode') === 'each'; pushUndo();
        cells.forEach(function (c) { if (!cornerable(c)) return; var rs = radiiOf(c); if (each) { c.style.sfdRadii = rs.join(','); c.style.rounded = '1'; c.style.absoluteArcSize = '1'; c.style.arcSize = String(Math.max.apply(null, rs) * 2); } else setRadii(c, [rs[0], rs[0], rs[0], rs[0]].map(function () { return Math.max.apply(null, rs); })); });
        render();
      };
    });
    var radOnce = false;
    var rad = $('#i-rad'); if (rad) { rad.addEventListener('input', function () { var v = Math.max(0, Math.round(+rad.value || 0)); if (!radOnce) { pushUndo(); radOnce = true; } cells.forEach(function (c) { if (cornerable(c)) setRadii(c, [v, v, v, v]); }); softRender(); }); rad.addEventListener('change', function () { radOnce = false; }); }
    inspector.querySelectorAll('[data-rad]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var i = +inp.getAttribute('data-rad'), v = Math.max(0, Math.round(+inp.value || 0)); if (!radOnce) { pushUndo(); radOnce = true; }
        cells.forEach(function (c) { if (!cornerable(c)) return; var rs = radiiOf(c); rs[i] = v; c.style.sfdRadii = rs.join(','); c.style.rounded = '1'; c.style.absoluteArcSize = '1'; c.style.arcSize = String(Math.max.apply(null, rs) * 2); });
        softRender();
      });
      inp.addEventListener('change', function () { radOnce = false; });
    });
    var bindPicker = function () {
    inspector.querySelectorAll('[data-addico]').forEach(function (b) { b.onclick = function () { var u = iconUris()[+b.getAttribute('data-addico')]; if (!u) return; pushUndo(); var ls = labelSnap(); setIcon(cells[0], u); labelFix(ls); render(); }; });
    var up = $('#i-icoup');
    if (up) up.addEventListener('change', function () {
      var fl = up.files && up.files[0]; if (!fl) return;
      if (fl.size > 400 * 1024) { toast('That image is over 400 KB; pick a smaller one'); return; }
      var rd = new FileReader();
      rd.onload = function () {
        // draw.io keeps images in the style, where ";" separates keys, so the data URI is written without ";base64"
        var uri = String(rd.result).replace(/^(data:image\/[a-z+.-]+);base64,/, '$1,');
        pushUndo(); var ls = labelSnap(); setIcon(cells[0], uri); labelFix(ls); render(); toast('Icon added');
      };
      rd.readAsDataURL(fl);
    });
    };
    bindPicker();
    var im = inspector.querySelector('.ico-more'); if (im) { var openPick = function () { var b = im.querySelector('div'); ICO_OPEN = im.open ? cells[0].id : ''; if (im.open && !b.firstChild) { b.innerHTML = iconPicker(iconOf(cells[0]) || laneIcon(cells[0])); bindPicker(); } }; im.addEventListener('toggle', openPick); if (ICO_OPEN === cells[0].id) { im.open = true; openPick(); } } // drawn when asked for, and open until another shape is picked
    inspector.querySelectorAll('[data-mood]').forEach(function (b) { b.onclick = function () { pushUndo(); setMood(cells[0], +b.getAttribute('data-mood')); render(); }; });
    on('i-icodel', 'click', function () {
      var card = cells[0], own = card.style.shape === 'image', ico = own ? card : iconOf(card) || laneIcon(card); if (!ico) return;
      if (ico.style.image && REMOVED_ICONS.indexOf(ico.style.image) < 0) REMOVED_ICONS.unshift(ico.style.image);
      var room0 = copyOf(ico.geo);
      if (own) { var row = page().cells.filter(function (l) { return laneIcon(l) === ico; })[0]; removeSelected(row); toast('Icon removed'); return; }
      if (ico.parent !== card.id) { pushUndo(); page().cells.splice(page().cells.indexOf(ico), 1); closeGap(ico.geo, ico.parent, card); render(); toast('Icon removed'); return; }
      pushUndo(); var ls = labelSnap(), zn = isZone(card);
      if (zn) zoneMark(card); else if (!isSec(card)) placeIcon(card, 'hidden'); // the text moves into the room the icon had
      var cs = page().cells, i = cs.indexOf(ico); if (i >= 0) cs.splice(i, 1);
      if (zn) { card.style.spacingLeft = card.style.sfdZoneL !== undefined ? card.style.sfdZoneL : '14'; delete card.style.sfdZoneL; zoneFit(card); }
      delete card.style.sfdIco; if ((zn || isSec(card)) && !plain(card.value)) closeGap(room0, card.id, card);
      labelFix(ls); render(); toast('Icon removed');
    });
    if (cells.length === 1 && inspector.querySelector('[data-ico]') && !sideRoom(cells[0])) inspector.querySelectorAll('[data-ico="left"],[data-ico="right"]').forEach(function (b) { b.disabled = true; b.title = 'No room beside the words: make the shape wider first'; });
    inspector.querySelectorAll('[data-ico]').forEach(function (b) { b.onclick = function () { pushUndo(); var ls = labelSnap(), card = cells[0], pos = b.getAttribute('data-ico'), first = iconPos(card) === 'default', st0 = icoState(); if (ICO_BACK && ICO_BACK.id === card.id && ICO_BACK.now === st0) { icoState(ICO_BACK.was); first = true; st0 = ICO_BACK.was; render(); if (pos === 'default') { ICO_BACK = null; return; } ls = labelSnap(); card = cellById(card.id); } wantH(card); placeIcon(card, pos, true); if (plain(card.value)) { fitText(card); placeIcon(card, pos); } labelFix(ls); ICO_BACK = first ? { id: card.id, was: st0, now: icoState() } : null; render(); }; });
    var kb = cells.length === 1 ? keyOf(cells[0]) : null;
    if (kb) {
      var kOnce = false, kUndo = function () { if (!kOnce) { pushUndo(); kOnce = true; } };
      var kt = $('#k-title'); if (kt) kt.addEventListener('input', function () { var P = keyParts(kb); if (!P.title) return; kUndo(); P.title.value = esc(kt.value); P.title.style.html = '1'; softRender(); });
      inspector.querySelectorAll('[data-ktext]').forEach(function (inp) {
        inp.addEventListener('input', function () { var it = keyParts(kb).items[+inp.getAttribute('data-ktext')]; if (!it || !it.text) return; kUndo(); it.text.value = esc(inp.value); it.text.style.html = '1'; if (isDot(it.mark)) setSysName(it.mark.style.sfdDot, inp.value); relayoutKey(kb); softRender(); });
        inp.addEventListener('change', function () { kOnce = false; render(); });
      });
      inspector.querySelectorAll('[data-kcol]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var it = keyParts(kb).items[+inp.getAttribute('data-kcol')]; if (!it) return; kUndo();
          var col = inp.value, st = it.mark.style;
          st.strokeColor = col;
          if (isDot(it.mark)) setSysColour(st.sfdDot, col);
          else if (!it.line) { var f = MX.normColor(st.fillColor); if (f && f !== '#ffffff') st.fillColor = tint(col); }
          var ch = inp.parentNode.querySelector('.kchip, .kline'); if (ch) { if (it.line) ch.style.borderTopColor = col; else { ch.style.borderColor = col; ch.style.background = MX.normColor(st.fillColor) || '#ffffff'; } }
          softRender();
        });
        inp.addEventListener('change', function () { kOnce = false; });
      });
      bindSysPicker();
      inspector.querySelectorAll('[data-kdel]').forEach(function (b) { b.onclick = function () { pushUndo(); removeKeyItem(kb, +b.getAttribute('data-kdel')); render(); }; });
      on('k-add', 'click', function () { pushUndo(); addKeyItem(kb); render(); var ins = inspector.querySelectorAll('[data-ktext]'); var l = ins[ins.length - 1]; if (l) { l.focus(); l.select(); } });
    }
    if (canDots(cells)) bindSystems(cells[0]);
    on('i-level', 'change', change(function (c, v) { var k = levelOf(c); if (k && v.trim()) k.value = '<b>' + esc(v.trim()) + '</b>'; }));
    var bt = $('#i-btext');
    if (bt) {
      var bOnce = false;
      bt.addEventListener('input', function () { var card = cells[0], b = badgeOf(card); if (!b) return; if (!bOnce) { pushUndo(); bOnce = true; } setBadgeText(card, b, bt.value.trim() || '1'); softRender(); });
      bt.addEventListener('change', function () { bOnce = false; render(); });
    }
    on('i-bdel', 'click', function () { var card = cells[0]; if (!badgeOf(card)) return; pushUndo(); removeBadge(card); render(); toast('Badge removed'); });
    inspector.querySelectorAll('[data-bpos]').forEach(function (x) { x.onclick = function () { var card = cells[0], b = badgeOf(card); if (!b) return; pushUndo(); placeBadge(card, b, x.getAttribute('data-bpos')); render(); }; });
    inspector.querySelectorAll('[data-bshape]').forEach(function (x) { x.onclick = function () { var card = cells[0], b = badgeOf(card); if (!b) return; pushUndo(); setBadgeShape(card, b, x.getAttribute('data-bshape') === 'circle'); render(); }; });
    inspector.querySelectorAll('[data-bedge]').forEach(function (x) { x.onclick = function () { var card = cells[0], b = badgeOf(card); if (!b) return; pushUndo(); if (x.getAttribute('data-bedge') === 'edge') b.style.sfdBadgeEdge = '1'; else delete b.style.sfdBadgeEdge; placeBadge(card, b, badgePos(b)); render(); }; });
    var bcOnce = false;
    inspector.querySelectorAll('[data-bkey]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var card = cells[0], lk = inp.closest('[data-lk]'), b = lk ? linkTagOf(card) : badgeOf(card); if (!b) return; if (!bcOnce) { pushUndo(); bcOnce = true; }
        var k = inp.getAttribute('data-bkey'); b.style[k] = inp.value;
        if (k === 'fontColor' && !lk && /JetBrains/.test(b.value)) setBadgeText(card, b, plain(b.value) || '1'); // the number's colour is written into the badge text
        softRender();
      });
      inp.addEventListener('change', function () { bcOnce = false; });
    });
    inspector.querySelectorAll('[data-bnone]').forEach(function (x) { x.onclick = function () { var card = cells[0], b = x.closest('[data-lk]') ? linkTagOf(card) : badgeOf(card); if (!b) return; pushUndo(); b.style[x.getAttribute('data-bnone')] = 'none'; render(); }; });
    var ltx = $('#i-ltext');
    if (ltx) {
      var lOnce = false;
      ltx.addEventListener('input', function () { var card = cells[0], t = linkTagOf(card); if (!t) return; if (!lOnce) { pushUndo(); lOnce = true; } setLinkText(card, t, ltx.value.trim() || 'Open'); softRender(); });
      ltx.addEventListener('change', function () { lOnce = false; render(); });
    }
    inspector.querySelectorAll('[data-lpos]').forEach(function (x) { x.onclick = function () { var card = cells[0], t = linkTagOf(card); if (!t) return; pushUndo(); placeLink(card, t, x.getAttribute('data-lpos')); render(); }; });
    on('i-ldel', 'click', function () { var card = cells[0], t = linkTagOf(card); pushUndo(); delete card.link; if (t) page().cells.splice(page().cells.indexOf(t), 1); var gr = +card.style.sfdLinkGrow || 0; if (gr) { card.geo.h -= gr; makeRoom(card, -gr); delete card.style.sfdLinkGrow; } render(); toast('Link removed'); });
    on('i-ladd', 'click', function () { pushUndo(); addLinkTag(cells[0]); render(); var u = $('#i-link'); if (u) { u.focus(); u.select(); } });
    on('i-badd', 'click', function () { pushUndo(); addBadge(cells[0]); render(); var t = $('#i-btext'); if (t) { t.focus(); t.select(); } });
    inspector.querySelectorAll('[data-along]').forEach(function (b) { b.onclick = function () { pushUndo(); setLabelT(cells[0], alongT(cells[0], b.getAttribute('data-along'))); render(); }; });
    var al = $('#i-along');
    if (al) {
      var alOnce = false;
      al.addEventListener('input', function () {
        if (!alOnce) { pushUndo(); alOnce = true; }
        setLabelT(cells[0], +al.value / 100);
        var o = $('#i-along-v'); if (o) o.textContent = al.value + '%';
        softRender();
        inspector.querySelectorAll('[data-along]').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
      });
      al.addEventListener('change', function () { alOnce = false; render(); });
    }
    var di = $('#i-dist');
    if (di) {
      var dOnce = false, dInfo = null;
      di.addEventListener('input', function () {
        if (!dOnce) { pushUndo(); dOnce = true; dInfo = labelDistInfo(cells[0]); }
        setLabelD(cells[0], +di.value, dInfo);
        var o = $('#i-dist-v'); if (o) o.textContent = di.value + ' px';
        softRender();
        inspector.querySelectorAll('[data-lp]').forEach(function (x) { var on = x.getAttribute('data-lp') === cells[0].style.sfdLabelPos; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      });
      di.addEventListener('change', function () { dOnce = false; dInfo = null; render(); });
    }
    inspector.querySelectorAll('[data-lp]').forEach(function (b) { b.onclick = function () { pushUndo(); delete cells[0].style.sfdLabelD; placeLabel(cells[0], b.getAttribute('data-lp')); render(); }; });
    inspector.querySelectorAll('[data-arr]').forEach(function (b) { b.onclick = function () { if (b.disabled) return; var snap = MX.serializeMxfile(file), ls = labelSnap(); if (arrangeShapes(b.getAttribute('data-arr'))) { S.undo.push(snap); if (S.undo.length > 80) S.undo.shift(); S.redo = []; S.dirty = true; labelFix(ls); render(); } }; });
    on('i-front', 'click', function () { arrange(true); });
    on('i-back', 'click', function () { arrange(false); });
    on('i-dup', 'click', duplicate);
    on('i-del', 'click', removeSelected);
  }
  /* ------------------------------------------------------ rich text -- */
  // Labels are stored as draw.io HTML (b, i, u, br, font with style/color). The editor shows them formatted and
  // writes back only that small set of tags, so nobody has to type markup.
  var RT_CSS = /^(font-size|font-family|color|font-weight|font-style|text-decoration|letter-spacing)$/;
  function cleanRich(html) {
    var doc = new DOMParser().parseFromString('<div>' + String(html || '') + '</div>', 'text/html');
    var out = '';
    var css = function (el) {
      var keep = [];
      String(el.getAttribute('style') || '').split(';').forEach(function (d) { var k = d.indexOf(':'); if (k < 0) return; var p = d.slice(0, k).trim().toLowerCase(), v = d.slice(k + 1).trim(); if (RT_CSS.test(p) && !/[<>"]/.test(v)) keep.push(p + ':' + v.replace(/'/g, '')); });
      var face = el.getAttribute('face'); if (face) keep.push('font-family:' + face.replace(/["'<>]/g, ''));
      return keep.join(';');
    };
    // Lists are stored as text lines that start with "\u2022 " or "1. " (draw.io and every export show them the same way).
    // Listing lines that already carry that marker removes it again (the buttons toggle); the other kind converts.
    var BUL = /^\s*\u2022\s*/, NUM = /^\s*\d+[.)]\s+/;
    var textOf = function (h) { return h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '); };
    var stripLead = function (h, re) { return h.replace(/^((?:<[^>]+>)*)([^<]*)/, function (m, tags, txt) { return tags + txt.replace(re, ''); }); };
    var walk = function (n) {
      var out = '';
      var nl = function () { if (out && !/(<br>|<\/div>)$/.test(out)) out += '<br>'; };
      Array.prototype.forEach.call(n.childNodes, function (ch) {
        if (ch.nodeType === 3) { out += esc(ch.nodeValue.replace(/\u00a0/g, ' ')); return; }
        if (ch.nodeType !== 1) return;
        var t = ch.tagName.toLowerCase();
        if (t === 'br') { out += '<br>'; return; }
        if (t === 'ul' || t === 'ol') {
          var items = Array.prototype.filter.call(ch.childNodes, function (x) { return x.nodeType === 1 && x.tagName.toLowerCase() === 'li'; }).map(function (li) { return walk(li).replace(/(<br>)+$/, ''); });
          var re = t === 'ul' ? BUL : NUM;
          var off = items.length > 0 && items.every(function (h) { return re.test(textOf(h)); });
          nl();
          out += items.map(function (h, i) { h = stripLead(stripLead(h, BUL), NUM); return off ? h : (t === 'ul' ? '\u2022 ' : (i + 1) + '. ') + h; }).join('<br>') + '<br>';
          return;
        }
        if (t === 'div' || t === 'p') {
          var mt = parseFloat(ch.style && ch.style.marginTop) || 0, mb = parseFloat(ch.style && ch.style.marginBottom) || 0;
          if (mt || mb) { nl(); var inner = walk(ch).replace(/(<br>)+$/, ''); if (inner) out += '<div style="' + (mt ? 'margin-top:' + Math.round(mt) + 'px;' : '') + (mb ? 'margin-bottom:' + Math.round(mb) + 'px;' : '') + '">' + inner + '</div>'; return; }
        }
        if (t === 'div' || t === 'p' || t === 'li') { nl(); out += walk(ch); nl(); return; }
        var map = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u' };
        if (map[t]) { out += '<' + map[t] + '>' + walk(ch) + '</' + map[t] + '>'; return; }
        if (t === 'font' || t === 'span') {
          var st = css(ch), col = ch.getAttribute('color');
          var a = (st ? ' style="' + st + '"' : '') + (col && /^#?[0-9a-z]+$/i.test(col) ? ' color="' + col + '"' : '');
          out += a ? '<font' + a + '>' + walk(ch) + '</font>' : walk(ch);
          return;
        }
        if (t === 'script' || t === 'style') return;
        out += walk(ch);
      });
      return out;
    };
    return walk(doc.body.firstChild).replace(/<\/div><br>/g, '</div>').replace(/(<br>)+$/, '').replace(/^(<br>)+/, '');
  }
  // What the text boxes edit: the selected cells' own text, or, for a card whose text sits in inner text boxes
  // (title, detail lines), one box per inner text.
  var RT_TARGETS = [], RT_CARD = null, RT_M = null;
  function kidsIn(pg, id) { var out = [], ids = {}; ids[id] = 1; var grew = true; while (grew) { grew = false; pg.cells.forEach(function (k) { if (!ids[k.id] && k.parent && ids[k.parent]) { ids[k.id] = 1; out.push(k); grew = true; } }); } return out; }
  // A card grew (dy > 0) or shrank (dy < 0) at its bottom edge. Everything directly below it moves by the same amount,
  // a zone drawn around it resizes, and whatever sits below that zone moves too, so nothing overlaps and gaps stay even.
  // The same for a page mockup: columns, backgrounds and panels that ended level with the part that grew stay level with it,
  // and a part that had room to spare keeps its height.
  var MOCK_H = {};
  function mockRoom(p, sibs, oldBottom, dy, moved) {
    var cells = page().cells, need = 0, level = function (o, d) {
      if (moved[o.id]) return; moved[o.id] = 1;
      var end = o.geo.h, B = MOCK_H[o.id]; if (!B || B.last !== end) B = MOCK_H[o.id] = { h: end };
      o.geo.h += d; B.last = o.geo.h;
      cells.forEach(function (k) { if (k.parent === o.id && k.vertex && k.geo && !k.geo.relative && k.geo.y <= 1 && Math.abs(k.geo.y + k.geo.h - end) < 2) level(k, d); });
    };
    if (cellById(p.id).style.sfdMock === '1' || p.parent === mockFrame().id) sibs.forEach(function (o) {
      if (moved[o.id] || o.geo.y >= oldBottom - 2) return;
      var gap = oldBottom - o.geo.y - o.geo.h;
      if (Math.abs(gap) < 2) level(o, dy); else if (o.hidden && gap > 0 && gap <= 8) { moved[o.id] = 1; o.geo.y += dy; }
    });
    // the space kept below the last part; a pane as tall as its card needs none
    var pad = p.style.sfdMock === '1' ? 3 : p.parent === mockFrame().id || p.style.fillColor !== 'none' ? 12 : 0;
    cells.forEach(function (k) { if (k.parent === p.id && k.vertex && k.geo && !k.geo.relative) need = Math.max(need, k.geo.y + k.geo.h + (k.geo.y <= 1 && pad === 12 ? 0 : pad)); });
    var B = MOCK_H[p.id]; if (!B || B.last !== p.geo.h) B = MOCK_H[p.id] = { h: p.geo.h };
    var h = Math.max(B.h, Math.ceil(need)), d = h - p.geo.h;
    p.geo.h = B.last = h;
    if (d) makeRoom(p, d, moved);
  }
  // A box above a level row of boxes it is joined to (the top of a tree): the row, and all that its lines lead to, moves as one.
  function ledTo(cell, sibs, bottom) {
    var pg = page(), at = {}, out = {}, list = [cell], first = null;
    sibs.concat([cell]).forEach(function (o) { at[o.id] = o; kidsIn(pg, o.id).forEach(function (k) { at[k.id] = o; }); });
    var next = function (o) { return pg.cells.filter(function (e) { return e.edge && at[e.source] === o && at[e.target] && at[e.target] !== o && at[e.target].geo.y >= bottom - 2; }).map(function (e) { return at[e.target]; }); };
    first = next(cell); if (first.length < 2 || first.some(function (o) { return Math.abs(o.geo.y - first[0].geo.y) > 2; })) return out;
    while (list.length) {
      var o = list.pop(), g = o.geo;
      next(o).concat(o === cell ? [] : sibs.filter(function (k) { return k.geo.y >= g.y + g.h - 2 && k.geo.x < g.x + g.w - 1 && g.x < k.geo.x + k.geo.w - 1; })).forEach(function (k) { if (!out[k.id] && k !== cell) { out[k.id] = 1; list.push(k); } });
    }
    return out;
  }
  var ROOM_H = {}; // the height a container had before a card in it grew
  function makeRoom(cell, dy, moved) {
    moved = moved || {};
    moved[cell.id] = 1;
    if (!dy) return;
    var cells = page().cells, g = cell.geo;
    var oldBottom = g.y + g.h - dy;
    // inside a card of a page mockup, everything below moves (an avatar beside its text too); columns move on their own
    var inCard = isMock(cell) && cellById(cell.parent) && cellById(cell.parent).parent !== mockFrame().id && cell.parent !== mockFrame().id;
    var overlapX = function (o) { return inCard || o.geo.x < g.x + g.w - 1 && g.x < o.geo.x + o.geo.w - 1; };
    var sibs = cells.filter(function (o) { return o !== cell && o.vertex && o.parent === cell.parent && o.geo && !o.geo.relative && !moved[o.id] && o.style.sfdHeader !== 'top'; });
    // a zone drawn as a separate box around the card (same parent): it grows or shrinks with the card
    var around = isMock(cell) ? [] : sibs.filter(function (o) { return o.geo.x <= g.x + 1 && o.geo.x + o.geo.w >= g.x + g.w - 1 && o.geo.y <= g.y + 1 && o.geo.y + o.geo.h >= oldBottom - 1; });
    // what sits below the card: moves with it
    var now = [], led = isMock(cell) ? {} : ledTo(cell, sibs, oldBottom);
    sibs.forEach(function (o) {
      if (around.indexOf(o) >= 0) return;
      if (o.style.sfdAxis && o.geo.h > o.geo.w && o.geo.y < oldBottom && o.geo.y + o.geo.h >= oldBottom) { o.geo.h += dy; moved[o.id] = 1; return; } // the arrow beside the levels
      if (o.geo.y >= oldBottom - 2 && (led[o.id] || overlapX(o))) { o.geo.y += dy; moved[o.id] = 1; now.push(o); shiftEdgesOf(o, dy); }
    });
    // connectors with one end on a box that just moved: their bends below the old edge move too (labels follow)
    if (now.length) {
      var fam = {}; now.forEach(function (o) { fam[o.id] = o.id; kidsIn(page(), o.id).forEach(function (k) { fam[k.id] = o.id; }); });
      cells.forEach(function (e) {
        if (!e.edge || !e.geo || !e.geo.points || !e.geo.points.length || moved['e:' + e.id]) return;
        if (!fam[e.source] && !fam[e.target]) return;
        var both = fam[e.source] && fam[e.target]; if (both && fam[e.source] === fam[e.target]) return; // inside one box: moved with it
        e.geo.points.forEach(function (q) { if (both || q.y >= oldBottom - 2) q.y += dy; });
        moved['e:' + e.id] = 1;
      });
    }
    around.forEach(function (z) { z.geo.h += dy; makeRoom(z, dy, moved); });
    // a real container parent: keep it around its children
    var p = cellById(cell.parent);
    if (isMock(cell)) { if (p && p.vertex && p.geo && !moved[p.id]) mockRoom(p, sibs, oldBottom, dy, moved); return; }
    if (p && p.vertex && p.geo && !moved[p.id]) {
      var need = 0; cells.forEach(function (k) { if (k.parent === p.id && k.vertex && k.geo && !k.geo.relative) need = Math.max(need, k.geo.y + k.geo.h); });
      var pad = 16, nh = Math.max(need + pad, 20);
      var was = ROOM_H[p.id]; if (was && was.last !== p.geo.h) was = null;
      if (dy > 0 && nh > p.geo.h) { var d1 = nh - p.geo.h; ROOM_H[p.id] = { h: was ? was.h : p.geo.h, last: nh }; p.geo.h = nh; makeRoom(p, d1, moved); }
      else if (dy < 0 && was) { var bh = need + 4 <= was.h ? was.h : Math.min(p.geo.h, nh), d2 = bh - p.geo.h; p.geo.h = was.last = bh; makeRoom(p, d2, moved); }
      else if (dy > 0) { if (!was) ROOM_H[p.id] = { h: p.geo.h, last: p.geo.h }; }
      else if (dy < 0 && p.geo.h + dy >= need + pad - 0.5) { p.geo.h += dy; makeRoom(p, dy, moved); }
    }
    page().attrs = page().attrs || {};
  }
  // bends of a connector whose both ends moved go with them
  function shiftEdgesOf(o, dy) {
    var fam = {}; fam[o.id] = 1; kidsIn(page(), o.id).forEach(function (k) { fam[k.id] = 1; });
    page().cells.forEach(function (e) { if (e.edge && e.geo && e.geo.points && e.geo.points.length && fam[e.source] && fam[e.target]) e.geo.points.forEach(function (q) { q.y += dy; }); });
  }
  /* --------------------------------------------- connector labels stay put -- */
  // A label sits at a fraction of the way along its connector. When the connector changes length, that fraction lands
  // elsewhere and the label drifts. So: note the segment and the spot on it before an edit, and restore them after.
  function labelSnap() {
    var m = {};
    if (!S.last) return m;
    page().cells.forEach(function (c) {
      if (!c.edge || !c.value || !c.geo || !c.geo.relative) return;
      var p = S.last.edges.get(c.id); if (!p || p.length < 2) return;
      m[c.id] = { pts: p.map(function (q) { return { x: q.x, y: q.y }; }), t: ((+c.geo.x || 0) + 1) / 2 };
    });
    // labels drawn as their own text boxes (sfdLabelOf = the connector): remember the segment, the spot and the offset
    page().cells.forEach(function (v) {
      var eid = v.vertex && v.style && v.style.sfdLabelOf; if (!eid) return;
      var p = S.last.edges.get(eid), b = S.last.bounds.get(v.id); if (!p || p.length < 2 || !b) return;
      var C = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, nr = nearestOn(p, C);
      m['L:' + v.id] = { label: v, eid: eid, pts: p.map(function (q) { return { x: q.x, y: q.y }; }), k: nr.k, u: nr.u, A: nr.p, off: { x: C.x - nr.p.x, y: C.y - nr.p.y } };
    });
    return m;
  }
  function nearestOn(P, C) {
    var best = { d: Infinity, k: 0, u: 0, p: P[0] };
    for (var j = 0; j < P.length - 1; j++) {
      var a = P[j], b = P[j + 1], L2 = Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2);
      var w = L2 ? Math.max(0, Math.min(1, ((C.x - a.x) * (b.x - a.x) + (C.y - a.y) * (b.y - a.y)) / L2)) : 0;
      var q = { x: a.x + w * (b.x - a.x), y: a.y + w * (b.y - a.y) }, d = Math.hypot(q.x - C.x, q.y - C.y);
      if (d < best.d) best = { d: d, k: j, u: w, p: q };
    }
    return best;
  }
  function segLens(P) { var a = []; for (var i = 1; i < P.length; i++) a.push(Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y)); return a; }
  function remapT(old, t, neu) {
    var lo = segLens(old), ln = segLens(neu);
    var Lo = lo.reduce(function (a, b) { return a + b; }, 0), Ln = ln.reduce(function (a, b) { return a + b; }, 0);
    if (!Lo || !Ln) return null;
    var d = Math.max(0, Math.min(1, t)) * Lo, k = 0;
    while (k < lo.length - 1 && d > lo[k]) { d -= lo[k]; k++; }
    var u = lo[k] ? Math.min(1, d / lo[k]) : 0;
    var A = { x: old[k].x + (old[k + 1].x - old[k].x) * u, y: old[k].y + (old[k + 1].y - old[k].y) * u };
    var acc = 0;
    if (old.length === neu.length) { // same shape: same segment, same spot on it
      for (var i = 0; i < k; i++) acc += ln[i];
      return (acc + u * ln[k]) / Ln;
    }
    // the shape changed: the nearest point of the new route to where the label was anchored
    var best = Infinity, bt = null;
    for (var j = 0; j < ln.length; j++) {
      var a = neu[j], b = neu[j + 1], L2 = ln[j] * ln[j];
      var w = L2 ? Math.max(0, Math.min(1, ((A.x - a.x) * (b.x - a.x) + (A.y - a.y) * (b.y - a.y)) / L2)) : 0;
      var dd = Math.hypot(a.x + w * (b.x - a.x) - A.x, a.y + w * (b.y - a.y) - A.y);
      if (dd < best) { best = dd; bt = (acc + w * ln[j]) / Ln; }
      acc += ln[j];
    }
    return bt;
  }
  function labelFix(snap) {
    if (!snap) return;
    var r = MX.renderSvg(page(), { theme: S.theme, background: 'transparent', padding: 0 });
    page().cells.forEach(function (c) {
      var sn = snap[c.id]; if (!sn) return;
      var np = r.edges.get(c.id); if (!np || np.length < 2) return;
      var t2 = remapT(sn.pts, sn.t, np);
      if (t2 !== null && isFinite(t2)) c.geo.x = Math.round((2 * t2 - 1) * 1000) / 1000;
    });
    Object.keys(snap).forEach(function (key) {
      if (key.indexOf('L:') !== 0) return;
      var sn = snap[key], v = sn.label;
      if (S.sel.has(v.id)) return; // a label the user is moving goes where they put it
      var np = r.edges.get(sn.eid); if (!np || np.length < 2) return;
      var A;
      if (np.length === sn.pts.length) { var a = np[sn.k], b = np[sn.k + 1]; A = { x: a.x + sn.u * (b.x - a.x), y: a.y + sn.u * (b.y - a.y) }; }
      else A = nearestOn(np, sn.A).p;
      var po = parentOff(v);
      v.geo.x = Math.round(A.x + sn.off.x - v.geo.w / 2 - po.x);
      v.geo.y = Math.round(A.y + sn.off.y - v.geo.h / 2 - po.y);
    });
  }

  function resetText(c) {
    var op = ORIG && ORIG.pages[S.page]; if (!op) return;
    var oc = op.cells.filter(function (x) { return x.id === c.id; })[0];
    if (!oc) { toast('This item was added after the file was opened, so there is no original text'); return; }
    pushUndo();
    var lsnap = labelSnap();
    var copy = function (o) { return JSON.parse(JSON.stringify(o)); };
    c.value = oc.value; ['html', 'fontSize', 'fontColor', 'fontStyle', 'fontFamily'].forEach(function (k) { if (oc.style[k] === undefined) delete c.style[k]; else c.style[k] = oc.style[k]; });
    if (isPill(c)) c.geo = copy(oc.geo); else if ((isMock(c) || c.style.sfdHug) && RT_CARD !== c) fitText(c);
    if (fieldRows(c).length) resetRows(c, op, oc);
    axisCells(c).forEach(function (k) { var o = op.cells.filter(function (x) { return x.id === k.id; })[0]; if (o) { k.value = o.value; k.style = copy(o.style); } });
    if (isTbl(c)) tblReset(c, op, oc);
    else if (isSec(c) || isPic(c)) {
      var pic = isPic(c), cl = page().cells, mine = {}; kidsIn(page(), c.id).forEach(function (k) { mine[k.id] = 1; });
      page().cells = cl = cl.filter(function (k) { return !mine[k.id]; });
      Array.prototype.splice.apply(cl, [cl.indexOf(c) + 1, 0].concat(kidsIn(op, c.id).map(copy)));
      if (pic) { c.style.image = oc.style.image; if (oc.style.sfdMood !== undefined) c.style.sfdMood = oc.style.sfdMood; }
      else { c.geo.w = oc.geo.w; fitSec(c, 0); }
    }
    else if (RT_CARD === c) {
      var cells = page().cells, cur = kidsIn(page(), c.id), at = cells.indexOf(c) + 1;
      cur.forEach(function (k) { var i = cells.indexOf(k); if (i >= 0) cells.splice(i, 1); });
      Array.prototype.splice.apply(cells, [at, 0].concat(kidsIn(op, c.id).map(copy)));
      var hb = c.geo.h; c.geo.w = oc.geo.w; c.geo.h = oc.geo.h;
      makeRoom(c, c.geo.h - hb);
    }
    else zoneFit(c);
    labelFix(lsnap);
    render(); toast('Text restored');
  }
  /* ----------------------------------------------- fields of an object table -- */
  // An object table (data mapping) keeps its fields as rows: parts of the table that connectors attach to. A pill beside
  // a target field (sfdPill) is a part of that row, so it goes where the row goes.
  var ROW_H = 24;
  function isRow(k) { return !!(k && k.vertex && k.style.part === '1' && 'text' in k.style && k.style.portConstraint === 'eastwest'); }
  function fieldRows(c) { return c && c.vertex && 'swimlane' in c.style ? page().cells.filter(function (k) { return k.parent === c.id && isRow(k); }).sort(function (a, b) { return a.geo.y - b.geo.y; }) : []; }
  function rowAt(id) { var c = cellById(id), n = 0; while (c && !isRow(c) && n++ < 5) c = cellById(c.parent); return isRow(c) ? c : null; }
  function pillOf(row) { return page().cells.filter(function (k) { return k.parent === row.id && k.style.sfdPill === '1'; })[0] || null; }
  // the tables drawn on a stage (a box behind them, not their parent)
  function tablesIn(z) {
    if (!z || !z.vertex || !z.geo || 'swimlane' in z.style) return [];
    return page().cells.filter(function (t) { return t !== z && t.vertex && 'swimlane' in t.style && t.parent === z.parent && t.geo.x >= z.geo.x && t.geo.x + t.geo.w <= z.geo.x + z.geo.w && t.geo.y >= z.geo.y && t.geo.y < z.geo.y + z.geo.h; });
  }
  function rowParts(v) { // a row holds its name (bold for a key) and, after it, its type in small grey text
    var m = /^([\s\S]*?)\s*<font face="[^"]*" style="font-size:10px"[^>]*>([\s\S]*?)<\/font>\s*$/.exec(v || '');
    return { name: plain(m ? m[1] : v), type: m ? plain(m[2]) : '', key: /<b>/i.test(m ? m[1] : v || '') };
  }
  function setRow(k, name, type) {
    var p = rowParts(k.value), n = esc(name);
    k.value = (p.key ? '<b>' + n + '</b>' : n) + (type ? '  <font face="Inter" style="font-size:10px" color="#5c5c5c">' + esc(type) + '</font>' : '');
    k.style.html = '1'; k.style.whiteSpace = 'wrap'; // a long name wraps inside the table
  }
  // Runs a change to the rows of a table, then closes the rows up, fits the table and what lies below it, and keeps the
  // stages, which all have the height of the tallest, equal.
  // plain lines from a field to a field (no pill), with their tables
  function rowLines() {
    return page().cells.map(function (e) {
      var a = e.edge && e.geo && cellById(e.source), b = a && cellById(e.target);
      return isRow(a) && isRow(b) ? { e: e, a: a, b: b, ta: cellById(a.parent), tb: cellById(b.parent) } : null;
    }).filter(function (l) { return l && l.ta && l.tb && l.ta !== l.tb && l.e.style.curved !== '1'; });
  }
  // Tables that faced each other before a change (pairs) face each other again: the one left behind follows, or, where the
  // table above it is in the way, the other one comes back down.
  function faceTables(pairs, cols) {
    var gap = 20, top = function (t, was) { var col = cols.filter(function (ts) { return ts.indexOf(t) >= 0; })[0] || [t], up = col.filter(function (o) { return o !== t && o.y0 < t.y0; }); return up.length ? Math.max.apply(null, up.map(function (o) { return was ? o.y0 + o.h0 : o.t.geo.y + o.t.geo.h; })) + gap : -Infinity; };
    for (var n = 0; n < 4; n++) pairs.forEach(function (q) {
      var tight = Math.max(top(q[0]), top(q[1]));
      // a pair that sat right under the tables above it still does, so space left by a removed field is used again
      if (q[0].y0 - Math.max(top(q[0], 1), top(q[1], 1)) < 1) { q[0].t.geo.y = q[1].t.geo.y = tight; return; }
      if (Math.abs(q[0].t.geo.y - q[1].t.geo.y) < 1) return;
      var led = Math.abs(q[0].t.geo.y - q[0].y0) >= Math.abs(q[1].t.geo.y - q[1].y0) ? q[0] : q[1], y = Math.max(led.t.geo.y, tight);
      q.forEach(function (o) { var d = y - o.t.geo.y; if (!d) return; o.t.geo.y = y; if (d > 0) cols.forEach(function (ts) { if (ts.indexOf(o) >= 0) ts.forEach(function (u) { if (u.y0 > o.y0 && u.t.geo.y < o.t.geo.y + o.t.geo.h + gap) u.t.geo.y = o.t.geo.y + o.t.geo.h + gap; }); }); });
    });
  }
  // Lines that still bend each get a lane of their own between the stages, so their upright parts never run together;
  // a line whose route was set by hand keeps it.
  function laneRows(mates) {
    var sets = {}, mid = function (t, k) { return t.geo.y + k.geo.y + k.geo.h / 2; };
    rowLines().forEach(function (l) {
      var e = l.e, pts = e.geo.points || [], ys = mid(l.ta, l.a), yt = mid(l.tb, l.b), auto = !pts.length || e.style.sfdAuto === '1';
      if (auto && Math.abs(ys - yt) < 1) { delete e.style.sfdAuto; if (pts.length) delete e.geo.points; return; }
      if (!auto) { if (pts.length === 2 && Math.abs(pts[0].x - pts[1].x) < 1) { pts[0].y = ys; pts[1].y = yt; } return; }
      if (e.parent !== l.ta.parent || l.ta.parent !== l.tb.parent) return;
      var k = l.ta.geo.x + ':' + l.tb.geo.x; (sets[k] = sets[k] || []).push({ e: e, ta: l.ta, tb: l.tb, s: ys, t: yt });
    });
    Object.keys(sets).forEach(function (k) {
      var ls = sets[k], ltr = ls[0].ta.geo.x < ls[0].tb.geo.x, L = ltr ? ls[0].ta : ls[0].tb, R = ltr ? ls[0].tb : ls[0].ta;
      var box = function (t) { return mates.filter(function (z) { return z.geo.x <= t.geo.x && z.geo.x + z.geo.w >= t.geo.x + t.geo.w; })[0] || t; }, lo = box(L).geo.x + box(L).geo.w + 14, hi = box(R).geo.x - 14;
      if (hi - lo < 20) return;
      var down = ls.filter(function (l) { return l.t > l.s; }).sort(function (p, q) { return q.s - p.s; }), up = ls.filter(function (l) { return l.t <= l.s; }).sort(function (p, q) { return p.s - q.s; }), all = down.concat(up);
      all.forEach(function (l, i) {
        var f = (i + 1) / (all.length + 1), x = Math.round(ltr ? lo + f * (hi - lo) : hi - f * (hi - lo));
        l.e.geo.points = [{ x: x, y: l.s }, { x: x, y: l.t }]; l.e.style.sfdAuto = '1';
      });
    });
  }
  function fitRows(c, fn) {
    var z = page().cells.filter(function (k) { return tablesIn(k).indexOf(c) >= 0; }).sort(function (a, b) { return a.geo.w * a.geo.h - b.geo.w * b.geo.h; })[0];
    var mates = z ? page().cells.filter(function (k) { return k.vertex && k.parent === z.parent && k.geo && tablesIn(k).length && Math.abs(k.geo.y - z.geo.y) < 2 && Math.abs(k.geo.h - z.geo.h) < 2; }) : [];
    var held = mates.map(tablesIn), low = function () { return Math.max.apply(null, held.map(function (ts) { return Math.max.apply(null, ts.map(function (t) { return t.geo.y + t.geo.h; })); })); };
    var pad = z ? z.geo.y + z.geo.h - low() : 0, cols = held.map(function (ts) { return ts.map(function (t) { return { t: t, y0: t.geo.y, h0: t.geo.h }; }); }), of = function (t) { return [].concat.apply([], cols).filter(function (o) { return o.t === t; })[0]; }, pairs = [], last = fieldRows(c).pop(), foot = last ? c.geo.h - last.geo.y - last.geo.h : 12;
    rowLines().forEach(function (l) { var a = of(l.ta), b = of(l.tb); if (a && b && Math.abs(a.y0 - b.y0) < 1 && !pairs.some(function (q) { return q[0] === a && q[1] === b; })) pairs.push([a, b]); });
    fn();
    var y = parseFloat(c.style.startSize) || 23;
    fieldRows(c).forEach(function (r, i, all) {
      var hh = r.style.whiteSpace === 'wrap' ? Math.max(ROW_H, Math.ceil(tmNeed(r)) + 4) : r.geo.h, d = (hh - r.geo.h) / 2;
      if (d) { page().cells.forEach(function (k) { if (k.parent === r.id && k.vertex) k.geo.y += d; }); r.geo.h = hh; }
      if (r.style.shape === 'partialRectangle') r.style.bottom = i < all.length - 1 ? '1' : '0'; // no line under the last one
      r.geo.y = y; y += hh;
    });
    var dy = y + foot - c.geo.h; c.geo.h += dy; makeRoom(c, dy);
    faceTables(pairs, cols); laneRows(mates);
    if (z) { var hz = low() + pad - z.geo.y; mates.forEach(function (k) { k.geo.h = hz; }); }
  }
  // takes cells out with everything in them, their connectors, and any pill that no field feeds any more
  function dropCells(ids) {
    var p = page(), gone = {}, n = -1, has = function (id) { return !!(id && gone[id]); };
    ids.forEach(function (id) { gone[id] = 1; });
    while (n !== Object.keys(gone).length) {
      n = Object.keys(gone).length;
      var fed = {}; p.cells.forEach(function (c) { if (c.edge && !gone[c.id] && c.target) fed[c.target] = 1; });
      p.cells.forEach(function (c) { if (has(c.parent) || (c.edge && (has(c.source) || has(c.target))) || (c.style.sfdPill === '1' && !fed[c.id])) gone[c.id] = 1; });
    }
    p.cells = p.cells.filter(function (c) { return !gone[c.id]; });
  }
  function copyOf(o) { return JSON.parse(JSON.stringify(o)); }
  function addRow(c) {
    var rows = fieldRows(c), src = rows[rows.length - 1], cs = page().cells, neu = copyOf(src), kids = cs.filter(function (k) { return k.parent === src.id && 'ellipse' in k.style; }).map(copyOf);
    neu.id = newId(c.id + '_f'); neu.value = 'New field'; neu.style.fontColor = '#747474'; neu.geo.y = src.geo.y + src.geo.h; delete neu.tooltip; // grey: not mapped yet
    kids.forEach(function (k, i) { k.id = newId(neu.id + '_p' + i); k.parent = neu.id; });
    var own = kidsIn(page(), c.id), at = cs.indexOf(c); own.forEach(function (k) { at = Math.max(at, cs.indexOf(k)); });
    fitRows(c, function () { Array.prototype.splice.apply(cs, [at + 1, 0, neu].concat(kids)); });
    return neu;
  }
  // Connecting two fields: where the fields of this table are fed through pills, the new line gets one too.
  function connectRows(a, b) {
    var cs = page().cells, tb = cellById(b.parent), pill = pillOf(b), curve = cs.filter(function (e) { var t = e.edge && e.target && cellById(e.target); return t && t.style.sfdPill === '1'; })[0];
    var model = curve && fieldRows(tb).map(pillOf).filter(Boolean)[0], ta = cellById(a.parent);
    pushUndo();
    [a, b].forEach(function (r) { r.style.fontColor = tb.style.fontColor || '#032d60'; });
    var line = function (st, s, t) { var e = { id: newId('map'), value: '', style: Object.assign(st, { exitX: '1', exitY: '0.5', entryX: '0', entryY: '0.5' }), edge: true, parent: '1', source: s, target: t, geo: { x: 0, y: 0, w: 0, h: 0, relative: true } }; cs.push(e); return e; };
    var plainLook = function (e) { var st = copyOf(e.style); st.strokeColor = '#514f4d'; delete st.dashed; delete st.dashPattern; return st; };
    var e, ltr = ta.geo.x < tb.geo.x;
    if (model && ltr && curve.source && Math.abs(cellById(cellById(curve.source).parent).geo.x - ta.geo.x) < 2) {
      if (!pill) {
        var into = cs.filter(function (k) { return k.edge && k.source === model.id; })[0];
        pill = copyOf(model); pill.id = newId('pill'); pill.parent = b.id; pill.value = '\u2192'; delete pill.tooltip; pill.style.strokeColor = pill.style.fontColor = '#514f4d'; pill.style.fontSize = '11'; pill.geo.x += pill.geo.w - 40; pill.geo.w = 40; pill.geo.y = (b.geo.h - pill.geo.h) / 2;
        var rings = cs.filter(function (k) { return k.parent === model.id; }).map(copyOf); rings.forEach(function (k, i) { k.id = newId('port' + i); k.parent = pill.id; k.style.strokeColor = '#514f4d'; k.geo.x = (i ? 40 : 0) - k.geo.w / 2; });
        Array.prototype.splice.apply(cs, [cs.indexOf(b) + 1, 0, pill].concat(rings));
        if (into) line(plainLook(into), pill.id, b.id);
      }
      e = line(plainLook(curve), a.id, pill.id);
    } else { e = line({ html: '1', edgeStyle: 'orthogonalEdgeStyle', rounded: '1', arcSize: '16', strokeColor: '#514f4d', strokeWidth: '1.2', endArrow: 'block', endFill: '1', endSize: '5', fontSize: '9' }, a.id, b.id); if (!ltr) { e.style.exitX = '0'; e.style.entryX = '1'; } }
    S.sel = new Set([e.id]); render();
  }
  function fieldsHtml(c) {
    if (isTbl(c)) return tblHtml(c);
    var rows = fieldRows(c); if (!rows.length) return '';
    return '<div class="rt-lab">Fields</div><div class="fx">' + rows.map(function (r) {
      var p = rowParts(r.value);
      return '<div class="fx-r" data-fx="' + esc(r.id) + '"><input type="text" value="' + esc(p.name) + '" placeholder="Field name" aria-label="Field name" spellcheck="false"><input type="text" class="fx-t" value="' + esc(p.type) + '" placeholder="Type" aria-label="Field type" spellcheck="false"><button type="button" class="rt-x" title="Remove this field and its connectors" aria-label="Remove ' + esc(p.name) + '"' + (rows.length < 2 ? ' disabled' : '') + '>' + ic('trash') + '</button></div>';
    }).join('') + '</div><div class="stack">' + ibtn('fx-add', 'plus', 'Add a field', 'Add a field at the end of this table') + '</div>';
  }
  function fieldFocus(id) { var i = inspector.querySelector('[data-fx="' + cssEsc(id) + '"] input'); if (i) { i.focus(); i.select(); } }
  function bindFields(c) {
    if (isTbl(c)) { bindTbl(c); return; }
    if (isSec(c)) { bindSec(c); return; }
    bindPart(c); bindAxis();
    var add = $('#fx-add'); if (!add) return;
    var once = false, more = function () { pushUndo(); var r = addRow(c); render(); fieldFocus(r.id); };
    add.onclick = more;
    inspector.querySelectorAll('.fx-r').forEach(function (el) {
      var id = el.getAttribute('data-fx'), ins = el.querySelectorAll('input');
      ins.forEach(function (i) {
        i.addEventListener('input', function () { var k = cellById(id); if (!k) return; if (!once) { pushUndo(); once = true; } fitRows(c, function () { setRow(k, ins[0].value, ins[1].value.trim()); }); softRender(); });
        i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); more(); } });
      });
      el.querySelector('.rt-x').onclick = function () { pushUndo(); fitRows(c, function () { dropCells([id]); }); render(); };
    });
  }
  // puts the fields, pills and connectors of a table back as they were when the file was opened
  function resetRows(c, op, oc) {
    fitRows(c, function () {
      var cur = {}; kidsIn(page(), c.id).forEach(function (k) { cur[k.id] = 1; });
      var cs = page().cells = page().cells.filter(function (k) { return !cur[k.id]; }), first = kidsIn(op, c.id);
      Array.prototype.splice.apply(cs, [cs.indexOf(c) + 1, 0].concat(first.map(copyOf)));
      // a pill in another table goes with its last source: bring it back with the fields that feed it
      op.cells.forEach(function (k) { if (k.style.sfdPill === '1' && !cellById(k.id) && cellById(k.parent) && op.cells.some(function (e) { return e.edge && e.target === k.id && cellById(e.source); })) Array.prototype.splice.apply(cs, [cs.indexOf(cellById(k.parent)) + 1, 0, copyOf(k)].concat(kidsIn(op, k.id).map(copyOf))); });
      op.cells.forEach(function (e) { if (e.edge && e.source && e.target && !cellById(e.id) && cellById(e.source) && cellById(e.target)) cs.push(copyOf(e)); });
      dropCells([]); page().cells = page().cells.filter(function (e) { return !e.edge || !((e.source && !cellById(e.source)) || (e.target && !cellById(e.target))); });
    });
    c.geo.w = oc.geo.w;
  }
  /* ------------------------------------ fields of a class or an object box -- */
  // A box of a class diagram or a data model (sfdTbl) draws each field as loose parts: a mark, a name, a type and a required
  // star that share one sfdRow (f1, f2 ... for fields, m1, m2 ... for methods). Everything is laid out again after a change.
  // The numbers are those of scripts/lib/builders/tables.mjs.
  var CAP_ROW = 18, TBL_ROW = 15, TBL_MARKS = { 'class': [['+', 'Public'], ['-', 'Private'], ['#', 'Protected'], ['~', 'Package'], ['', 'No mark']], data: [['\u2022', 'Field'], ['#', 'Key field'], ['\u2022*', 'Required field'], ['#*', 'Required key field']], cap: [['\u2022', '']], flow: [['', '']], step: [['', '']] };
  function isCap(c) { return !!(c && c.style.sfdTbl === 'cap'); } // a card of a capability map: a bullet and a name in each row, then the systems
  function isFlow(c) { return !!(c && c.style.sfdTbl === 'flow'); } // the Start card of a flow: a setting and its value in each row (flowbuilder.mjs)
  function isStep(c) { return !!(c && c.style.sfdTbl === 'step'); } // an element of a flow: one or more short lines on what happens there
  function isTbl(c) { return !!(c && c.vertex && c.style.sfdTbl && tblPart(c, 'title')); }
  // Boxes built since 2026-12-28 carry their row height (sfdRh 24, as in a mapping table) and have a thin divider after every
  // field but the last (sfdFld line); older ones keep their rows of 15 without dividers.
  function tblRh(c) { return +c.style.sfdRh || (isFlow(c) ? CAP_ROW : TBL_ROW); }
  function tblLines(c, n) { return c.style.sfdRh ? tblRh(c) + 13 * (n - 1) : tblRh(c) * n; }
  function tblPart(c, tp) { return page().cells.filter(function (k) { return k.parent === c.id && k.style.sfdTp === tp; })[0] || null; }
  function tblK(c) { var hd = tblPart(c, 'head'); return hd && hd.geo.x > 0.5 && hd.geo.x < 3 ? hd.geo.x : 1; } // a diagram stretched to the width of its header has its parts spread by this factor
  function tblText(k) { return k ? plain(String(k.value || '').replace(/<br\s*\/?>/gi, '')) : ''; }
  function tblRows(c) {
    var by = {}, out = [];
    page().cells.forEach(function (k) {
      var id = k.parent === c.id && k.style.sfdRow; if (!id) return;
      if (!by[id]) out.push(by[id] = { id: id, sec: id.charAt(0), y: Infinity });
      by[id][k.style.sfdFld] = k; if (/^(name|more)$/.test(k.style.sfdFld)) by[id].y = k.geo.y;
    });
    // fields before methods, "+3 more" after the fields it stands for
    return out.sort(function (a, b) { return a.sec < b.sec ? -1 : a.sec > b.sec ? 1 : (a.more ? 1 : 0) - (b.more ? 1 : 0) || a.y - b.y; });
  }
  function tblData(c, r) { return { mark: tblText(r.mark) + (r.req && c.style.sfdTbl === 'data' ? '*' : ''), name: tblText(r.name), type: tblText(r.type) }; }
  function tblWide(k) { try { return Math.ceil(MX.measureLabel(k.value, Object.assign({}, k.style, { whiteSpace: '' }), 0).w) + 4; } catch (e) { return 0; } }
  // Words too long for the box go on over more lines, after an underscore, a dot, a bracket or a space where there is one.
  function tblCut(text, room, size) {
    var n = Math.max(6, Math.floor((room - 4) / (size * 0.6))), out = [], t = text, m;
    while (t.length > n) { m = /^[\s\S]*[_.,( ]/.exec(t.slice(0, n)); var at = m && m[0].length > n / 3 ? m[0].length : n; out.push(t.slice(0, at)); t = t.slice(at); }
    out.push(t); return out;
  }
  // a long capability goes on over more lines, between words where it can
  function capCut(text, room) {
    var wide = function (t) { return MX.textWidth(t, 11, false, 'Inter') > room; }, out = [], cur = '';
    String(text).split(/\s+/).forEach(function (w) {
      if (cur && wide(cur + ' ' + w)) { out.push(cur + ' '); cur = ''; } // the space stays, so the lines read back as one text
      cur += (cur ? ' ' : '') + w;
      while (cur.length > 1 && wide(cur)) { var n = cur.length - 1; while (n > 1 && wide(cur.slice(0, n))) n--; out.push(cur.slice(0, n)); cur = cur.slice(n); }
    });
    out.push(cur); return out;
  }
  function tblSet(c, r, v) {
    var cs = page().cells, data = isCap(c) || c.style.sfdTbl === 'data', mark = v.mark.replace('*', '') || (data ? '\u2022' : ''), key = data && mark === '#', req = data && /\*/.test(v.mark);
    var make = function (fld, st) {
      var k = { id: newId(c.id + '_' + fld), vertex: true, connectable: '0', parent: c.id, value: '', geo: { x: 0, y: 0, w: 11, h: tblRh(c), relative: false }, style: Object.assign({ html: '1', fontFamily: 'JetBrains Mono', fillColor: 'none', strokeColor: 'none', part: '1', spacingLeft: '0', spacingRight: '0', align: 'left', verticalAlign: 'middle' }, st, { sfdRow: r.id, sfdFld: fld }) };
      if (isCap(c) || isFlow(c) || isStep(c)) { k.geo.h = CAP_ROW; k.style.fontFamily = 'Inter'; k.style.fontSize = '11'; }
      var at = cs.indexOf(c); cs.forEach(function (o, i) { if (o.parent === c.id) at = Math.max(at, i); });
      cs.splice(at + 1, 0, k); return r[fld] = k;
    };
    var drop = function (fld) { var i = cs.indexOf(r[fld]); if (i >= 0) cs.splice(i, 1); r[fld] = null; };
    var chip = { fontFamily: 'Inter', fontSize: '9', align: 'center' };
    if (!!r.mark !== !!mark || (r.mark && tblText(r.mark) !== mark)) {
      drop('mark');
      if (mark) { make('mark', Object.assign({}, isCap(c) ? { align: 'center' } : chip, key ? { rounded: '1', arcSize: '2', absoluteArcSize: '1', fillColor: (tblPart(c, 'head') || c).style.fillColor, sfdTint: '1', strokeColor: c.style.strokeColor, strokeWidth: '0.8', fontColor: '#032d60' } : { fontColor: '#5c5c5c' })); r.mark.value = key ? '<b>#</b>' : esc(mark); }
    }
    if (!!r.req !== req) { drop('req'); if (req) { make('req', Object.assign({}, chip, { rounded: '1', arcSize: '2', absoluteArcSize: '1', fillColor: '#fef1ee', strokeColor: '#ba0517', strokeWidth: '0.8', fontColor: '#ba0517' })); r.req.value = '<b>*</b>'; } }
    var flow = isFlow(c), big = !!c.style.sfdRh;
    if (!r.name) make('name', { fontSize: isCap(c) || flow || isStep(c) ? '11' : big ? '10' : '9.5', fontColor: flow ? '#5c5c5c' : '#032d60' });
    if (isCap(c) || isStep(c)) {
      var S0 = tblK(c), x0 = isStep(c) ? 14 : 26, full = c.geo.w - (x0 + (isStep(c) ? 12 : 10)) * S0, parts = capCut(v.name, full); r.name.value = parts.map(esc).join('<br>');
      Object.assign(r.name.geo, { x: x0 * S0, w: full, h: CAP_ROW + 14 * (parts.length - 1) }); return;
    }
    if (v.type && !r.type) make('type', flow ? { fontColor: '#032d60' } : big ? { fontFamily: 'Inter', fontSize: '10', fontColor: '#5c5c5c' } : { fontSize: '9', fontColor: '#5c5c5c' });
    if (!v.type && r.type) drop('type');
    // the name, then the type beside it, or under it where the two do not fit on one line
    var K = tblK(c), x = (r.mark ? 26 : flow ? 14 : 12) * K, room = c.geo.w - x - (r.req ? 24 : 10) * K, wrap = function (a, pre, post) { return a.map(function (t) { return pre + esc(t) + post; }).join('<br>'); };
    var B = key ? ['<b>', '</b>'] : ['', ''], T = flow ? ['<b>', '</b>'] : ['<font style="font-size:' + (big ? 10 : 9) + 'px" color="#5c5c5c">', '</font>'];
    r.name.value = wrap([v.name], B[0], B[1]); var nw = tblWide(r.name) * K, cut = [v.name];
    if (nw > room) { cut = tblCut(v.name, room, key || flow || big ? 10 : 9.5); r.name.value = wrap(cut, B[0], B[1]); nw = room; }
    r.name.geo.x = x; r.name.geo.w = Math.max(20, nw); r.name.geo.h = tblLines(c, cut.length);
    if (r.type) {
      var one = [v.type]; r.type.value = wrap(one, T[0], T[1]); var tw = tblWide(r.type), under = cut.length > 1 || nw + 6 * K + tw > room;
      if (under && tw > room) { one = tblCut(v.type, room, flow ? 11 : big ? 10 : 9); r.type.value = wrap(one, T[0], T[1]); }
      r.type.geo.x = under ? x : x + nw + 6 * K; r.type.geo.w = under ? room : Math.max(20, room - nw - 6 * K); r.type.geo.h = tblLines(c, one.length); if (under && big) { r.name.geo.h -= 5; r.type.geo.h -= 5; } // the two stand close together
      r.type.style.sfdUnder = under ? '1' : undefined; if (!under) delete r.type.style.sfdUnder;
    }
  }
  function tblRowH(r) { return Math.max(TBL_ROW, (r.name || r.more).geo.h + (r.type && r.type.style.sfdUnder ? r.type.geo.h : 0)); }
  // a colour of the palette: the border, the lines and the head take it, the list stays white
  function tblTone(c, fill, line) {
    c.style.strokeColor = line;
    page().cells.forEach(function (k) {
      if (k.parent !== c.id) return; var t = k.style.sfdTp;
      if (t === 'head' || t === 'square') k.style.fillColor = fill; else if (t === 'sep' && k.style.shape) k.style.strokeColor = lighter(line, 0.4); else if (t === 'rule' || t === 'sep') k.style.fillColor = lighter(line, 0.4);
      else if (k.style.sfdSysRule) k.style.strokeColor = lighter(line, 0.4); else if (k.style.sfdFld === 'mark' && k.style.rounded === '1') { k.style.strokeColor = line; k.style.fillColor = fill; }
    });
  }
  // header, rows and rule in their places; gives the height the box needs
  function tblPlace(c, dry) {
    var W = c.geo.w, K = tblK(c), t = tblPart(c, 'title'), ico = page().cells.filter(function (k) { return k.parent === c.id && k.style.shape === 'image' && !k.style.sfdRow && !isDot(k); })[0], side = ico ? c.style.sfdIco : 'hidden', set = function (k, g) { if (k && !dry) Object.assign(k.geo, g); };
    if (!dry) { t.geo.x = (side ? 14 : 20 + ico.geo.w) * K; t.geo.w = Math.max(40, W - t.geo.x - (side === 'right' ? 20 + ico.geo.w : 8) * K); delete t.style.whiteSpace;
      var bd = badgeOf(c), end = bd && bd.geo.y < 20 && bd.geo.x > W / 2 ? bd.geo.x - 4 : 0, one = tmSplit(t.value).segs.filter(function (s) { return !tmBlank(s); })[0]; // a title that would run under the badge wraps before it
      if (end && one && t.geo.x + MX.measureLabel(one, Object.assign({}, t.style, { whiteSpace: '' }), 0).w > end) { t.geo.w = Math.max(40, end - t.geo.x); t.style.whiteSpace = 'wrap'; }
      else if (tblWide(t) - 4 > t.geo.w) t.style.whiteSpace = 'wrap'; }
    var lines = tmSplit(t.value).segs.filter(function (s) { return !tmBlank(s); }).length, hh = Math.max(lines > 1 || isCap(c) || isFlow(c) || isStep(c) ? 56 : 48, Math.ceil(tmNeed(t)) + (t.style.whiteSpace === 'wrap' ? 16 : 0));
    set(t, { h: hh }); set(tblPart(c, 'head'), { w: W - 2 * K, h: hh - 1 }); set(tblPart(c, 'square'), { y: Math.round(hh / 2), w: W - 2 * K, h: hh - Math.round(hh / 2) }); set(tblPart(c, 'rule'), { y: hh, w: W - 2 * K });
    set(ico, { x: side === 'right' ? W - 10 - (ico && ico.geo.w) : 10, y: Math.round((hh - (ico ? ico.geo.h : 0)) / 2) });
    var rows = tblRows(c), y = hh, sep = tblPart(c, 'sep'), F = rows.filter(function (r) { return r.sec === 'f'; }), M = rows.filter(function (r) { return r.sec === 'm'; });
    var big = +c.style.sfdRh || 0;
    [F, M].forEach(function (list) {
      if (!list.length) return; if (!big) y += 6;
      list.forEach(function (r, i) {
        var n = r.name || r.more; set(n, { y: y }); if (big && !dry) tblLine(c, r, i < list.length - 1, y, K);
        if (r.mark) set(r.mark, { x: 10, y: y + (r.mark.style.rounded === '1' ? big ? (big - 11) / 2 : 2 : 0) - (big && r.type && r.type.style.sfdUnder ? 2.5 : 0) });
        if (r.mark && r.mark.style.rounded === '1') set(r.mark, { h: 11 });
        if (r.req) set(r.req, { x: W - 22 * K, y: y + (big ? (big - 10) / 2 : 3), w: 12, h: 10 });
        if (r.type) set(r.type, { y: y + (r.type.style.sfdUnder ? n.geo.h : 0) });
        y += tblRowH(r);
      });
      if (big) { if (list === M || !M.length) y += 12; }
      else if (list === M || !M.length) y += 6; // the gap between fields and methods is 6 in all, as the engine draws it
    });
    if (!dry) {
      var cs = page().cells;
      if (F.length && M.length) {
        if (!sep) { sep = copyOf(tblPart(c, 'rule')); sep.id = newId(c.id + '_sep'); sep.style.sfdTp = 'sep'; if (big) Object.assign(sep.style, { shape: 'partialRectangle', top: '1', left: '0', right: '0', bottom: '0', strokeColor: sep.style.fillColor, strokeWidth: '1', fillColor: 'none' }); cs.splice(cs.indexOf(tblPart(c, 'rule')) + 1, 0, sep); }
        set(sep, { y: Math.min.apply(null, M.map(function (r) { return (r.name || r.more).geo.y; })) - (big ? 0 : 3), w: W - 2 * K });
      } else if (sep) cs.splice(cs.indexOf(sep), 1);
    }
    if (isCap(c)) return (rows.length ? y : bandOf(c) ? hh : hh + 16) + bandOf(c);
    return !rows.length ? hh + 6 : F.length && M.length && !big ? y + 6 : y;
  }
  // the divider under a row, as wide as the box; the last row of a list has none
  function tblLine(c, r, on, y, K) {
    var cs = page().cells, k = r.line;
    if (!on) { if (k) { cs.splice(cs.indexOf(k), 1); r.line = null; } return; }
    if (!k) {
      k = r.line = { id: newId(c.id + '_line'), vertex: true, connectable: '0', parent: c.id, value: '', geo: { x: 0, y: 0, w: 0, h: 0, relative: false }, style: { html: '1', shape: 'partialRectangle', top: '0', left: '0', right: '0', bottom: '1', fillColor: 'none', strokeColor: '#e6e4e1', strokeWidth: '0.8', part: '1', sfdRow: r.id, sfdFld: 'line' } };
      cs.splice(cs.indexOf(r.name || r.more), 0, k);
    }
    Object.assign(k.geo, { x: K, y: y, w: c.geo.w - 2 * K, h: tblRowH(r) });
  }
  // The connectors on the left and the right side of a box, each with its distance from the top.
  function tblPorts(c, cells) {
    var out = [];
    cells.forEach(function (e) {
      if (!e.edge || !e.geo) return;
      [['source', 'exit'], ['target', 'entry']].forEach(function (s) { var x = +e.style[s[1] + 'X'], y = +e.style[s[1] + 'Y']; if (e[s[0]] === c.id && (x === 0 || x === 1) && y > 0 && y < 1) out.push({ id: e.id, end: s[1], x: x, off: y * c.geo.h }); });
    });
    return out;
  }
  // The box gets its new height. Its connectors stay where they are, so a straight one stays straight; what stands below the
  // row of boxes moves by what the row as a whole grew or shrank, so boxes side by side stay side by side.
  function tblGrow(c, nh, ports) {
    var cs = page().cells, h0 = c.geo.h, g = c.geo;
    ports = ports || tblPorts(c, cs);
    var sibs = cs.filter(function (o) { return o.vertex && o.parent === c.parent && o.geo && !o.geo.relative && o.style.sfdHeader === undefined && !keyOf(o); }), keys = cs.filter(function (o) { return o.vertex && o.parent === c.parent && o.style.sfdHeader === 'key'; }), all0 = Math.max.apply(null, sibs.map(function (o) { return o.geo.y + o.geo.h; }));
    var row = sibs.filter(function (o) { return o.style.sfdTbl && Math.abs(o.geo.y - g.y) < 2; }), low = function () { return Math.max.apply(null, row.map(function (o) { return o.geo.y + o.geo.h; })); };
    var holds = function (z) { return !z.style.sfdTbl && z.geo.x <= g.x + 1 && z.geo.x + z.geo.w >= g.x + g.w - 1 && z.geo.y <= g.y + 1; }, inZ = function (z) { return sibs.filter(function (o) { return o.style.sfdTbl && o.geo.x >= z.geo.x - 1 && o.geo.x + o.geo.w <= z.geo.x + z.geo.w + 1 && o.geo.y >= z.geo.y - 1 && o.geo.y + o.geo.h <= z.geo.y + z.geo.h + 1; }); };
    var foot = function (l) { return Math.max.apply(null, l.map(function (o) { return o.geo.y + o.geo.h; })); };
    var frames = sibs.filter(function (z) { return !z.style.sfdTbl; }).map(function (z) { var l = inZ(z); return l.length ? { z: z, l: l, pad: z.geo.y + z.geo.h - foot(l) } : null; }).filter(Boolean);
    var B0 = low(), off = sibs.some(function (o) { return o !== c && !holds(o) && o.geo.x < g.x + g.w - 1 && g.x < o.geo.x + o.geo.w - 1 && o.geo.y >= g.y + h0 - 2 && o.geo.y < B0 - 2; });
    g.h = nh;
    if (off) makeRoom(c, nh - h0); // boxes moved by hand, not in rows any more
    else {
      var d = low() - B0;
      if (d) {
        sibs.forEach(function (o) { if (row.indexOf(o) < 0 && o.geo.y >= B0 - 2) o.geo.y += d; });
        cs.forEach(function (e) { if (e.edge && e.geo && e.parent === c.parent) (e.geo.points || []).forEach(function (q) { if (q.y >= B0 - 2) q.y += d; }); });
      }
      frames.forEach(function (f) { f.z.geo.h = foot(f.l) + f.pad - f.z.geo.y; });
    }
    // the key under the diagram keeps its distance from the lowest box
    keys.forEach(function (o) { o.geo.y += Math.max.apply(null, sibs.map(function (b) { return b.geo.y + b.geo.h; })) - all0; });
    [0, 1].forEach(function (x) {
      var side = ports.filter(function (p) { return p.x === x; }).sort(function (a, b) { return a.off - b.off; }), spread = side.some(function (p) { return p.off > nh - 8; });
      side.forEach(function (p, i) {
        var e = cellById(p.id); if (!e) return;
        var to = spread ? nh * (i + 1) / (side.length + 1) : p.off, was = +e.style[p.end + 'Y'] * h0, y0 = g.y + was, y1 = g.y + to;
        e.style[p.end + 'Y'] = String(Math.round(to / nh * 1e5) / 1e5);
        if (Math.abs(y1 - y0) < 0.5) return;
        var pts = e.geo.points || [], q = p.end === 'exit' ? pts[0] : pts[pts.length - 1];
        if (q) { if (Math.abs(q.y - y0) < 1) q.y = y1; return; }
        var o = cellById(p.end === 'exit' ? e.target : e.source), k = (p.end === 'exit' ? 'entry' : 'exit') + 'Y', oy = o && o.geo.y + o.geo.h * +e.style[k]; // a straight line: the other end follows
        if (o && o.parent === c.parent && Math.abs(oy - y0) < 1 && y1 > o.geo.y + 8 && y1 < o.geo.y + o.geo.h - 8) e.style[k] = String(Math.round((y1 - o.geo.y) / o.geo.h * 1e5) / 1e5);
      });
    });
  }
  // Capability cards: the cards of a row share one height, the one their longest list needs, and never less than the cards of
  // the other rows have. The zone around them grows with them, and what stands below moves.
  function capAll() { return page().cells.filter(function (o) { return o.vertex && isCap(o) && isTbl(o); }); }
  function capRow(c) { return capAll().filter(function (o) { return o.parent === c.parent && Math.abs(o.geo.y - c.geo.y) < 2; }); }
  function capNeed(c) { return Math.max.apply(null, capRow(c).map(function (o) { return tblPlace(o, true); })); }
  function capFloor(c) { var row = capRow(c), l = capAll().filter(function (o) { return row.indexOf(o) < 0; }); return l.length ? Math.min.apply(null, l.map(function (o) { return o.geo.h; })) : 0; }
  function capGrow(c, nh) {
    var cs = page().cells, row = capRow(c), h0 = c.geo.h, y0 = c.geo.y, z = cellById(c.parent), d = nh - h0;
    row.forEach(function (o) { o.geo.h = nh; placeDots(o); });
    if (Math.abs(d) < 0.01) return;
    var abs = function (o) { var y = o.geo.y, p = o; while ((p = cellById(p.parent)) && p.geo) y += p.geo.y; return y; };
    var bends = function (from, dy) { cs.forEach(function (e) { if (e.edge && e.geo) (e.geo.points || []).forEach(function (q) { if (q.y >= from - 2) q.y += dy; }); }); };
    var under = function (o, list, bottom, dy) { cs.forEach(function (k) { if (k.vertex && k.parent === o.parent && k.geo && !k.geo.relative && list.indexOf(k) < 0 && k.style.sfdHeader !== 'top' && k.geo.y >= bottom - 2) k.geo.y += dy; }); };
    if (!z || !z.vertex || !z.geo) { bends(abs(c) + h0, d); under(c, row, y0 + h0, d); return; }
    // zones side by side keep one height too
    var zs = cs.filter(function (o) { return o === z || o.vertex && o.parent === z.parent && o.geo && isZone(o) && Math.abs(o.geo.y - z.geo.y) < 2 && Math.abs(o.geo.h - z.geo.h) < 2; });
    var foot = function (o) { return Math.max.apply(null, cs.filter(function (k) { return k.parent === o.id && k.vertex && k.geo && !k.geo.relative; }).map(function (k) { return k.geo.y + k.geo.h; }).concat(0)); }, feet = function () { return Math.max.apply(null, zs.map(foot)); };
    row.forEach(function (o) { o.geo.h = h0; }); var pad = z.geo.h - feet(); row.forEach(function (o) { o.geo.h = nh; });
    under(c, row, y0 + h0, d);
    var zh = z.geo.h, dz = feet() + pad - zh;
    if (dz) { bends(abs(z) + zh, dz); zs.forEach(function (o) { o.geo.h += dz; }); under(z, zs, z.geo.y + zh, dz); }
  }
  // A new width (dragged, typed, or set by a tool): the head, the lines and the words are laid out again in it.
  var TBL_W = {};
  function tblSync() {
    page().cells.forEach(function (c) {
      if (!c.vertex || !c.style.sfdTbl) return;
      var id = S.page + '/' + c.id, was = TBL_W[id], w = was && was.w, own = was && Math.abs(was.h - c.geo.h) > 0.01; // own: the height is being set by hand too
      if (!was || Math.abs(w - c.geo.w) < 0.01 || !isTbl(c)) { if (own && isCap(c)) placeDots(c); TBL_W[id] = { w: c.geo.w, h: c.geo.h }; return; }
      var spare = tblSpare(c);
      var bd = badgeOf(c); if (bd && bd.geo.x + bd.geo.w / 2 > w / 2) bd.geo.x += c.geo.w - w; // a badge stays in its corner
      tblRows(c).forEach(function (r) { if (r.name) tblSet(c, r, tblData(c, r)); });
      if (own) c.geo.h = Math.max(c.geo.h, tblPlace(c)); else fitTbl(c, null, spare); // its row, its zone and what stands below follow
      if (isCap(c)) placeDots(c);
      TBL_W[id] = { w: c.geo.w, h: c.geo.h };
    });
  }
  // for a capability card this is the height it keeps, when it was made taller by hand
  function tblSpare(c) { if (isCap(c)) return c.geo.h > capNeed(c) + 0.5 && c.geo.h > capFloor(c) + 0.5 ? c.geo.h : 0; return Math.max(0, c.geo.h - tblPlace(c, true)); } // a box made taller by hand stays that much taller
  function fitTbl(c, fn, spare) {
    var ls = labelSnap(); if (spare === undefined) spare = tblSpare(c);
    if (fn) fn();
    if (isCap(c)) { tblPlace(c); capGrow(c, Math.max(capNeed(c), spare || Math.min(capFloor(c), c.geo.h))); }
    else tblGrow(c, tblPlace(c) + spare);
    labelFix(ls);
  }
  function tblAdd(c, sec) {
    var rows = tblRows(c), same = rows.filter(function (r) { return r.sec === sec && !r.more; }), last = same[same.length - 1], n = 1, data = c.style.sfdTbl === 'data';
    rows.forEach(function (r) { n = Math.max(n, 1 + (+r.id.slice(1) || 0)); });
    var r = { id: sec + n, sec: sec }, mark = data ? '\u2022' : isFlow(c) || isStep(c) || last && !last.mark ? '' : '+';
    fitTbl(c, function () { tblSet(c, r, { mark: isCap(c) ? '\u2022' : mark, name: isStep(c) ? 'What happens here' : isFlow(c) ? 'Setting:' : isCap(c) ? 'New capability' : data ? 'New_Field__c' : sec === 'm' ? 'newMethod()' : 'newField', type: isFlow(c) ? 'Value' : isCap(c) || isStep(c) ? '' : data ? 'Text' : sec === 'm' ? 'void' : 'String' }); r.name.geo.y = last ? last.y + 1 : 0; });
    return r.id;
  }
  function tblReset(c, op, oc) {
    var keep = function (k) { return !isCap(c) || !isDot(k) && !k.style.sfdSysRule; }; // the systems of a card are not text
    var cs = page().cells, mine = {}; kidsIn(page(), c.id).forEach(function (k) { if (keep(k)) mine[k.id] = 1; });
    var ls = labelSnap(), at; page().cells = cs = cs.filter(function (k) { return !mine[k.id]; }); at = cs.indexOf(c) + 1;
    Array.prototype.splice.apply(cs, [at, 0].concat(kidsIn(op, c.id).filter(keep).map(copyOf)));
    c.geo.w = oc.geo.w; delete TBL_W[S.page + '/' + c.id];
    if (isCap(c)) { fitTbl(c, null, 0); return; }
    tblGrow(c, oc.geo.h, tblPorts(oc, op.cells));
    op.cells.forEach(function (oe) { // places that differ from the original by rounding only become exactly the original ones
      var e = oe.edge && (oe.source === c.id || oe.target === c.id) && cellById(oe.id); if (!e) return;
      ['exitY', 'entryY'].forEach(function (k) { if (Math.abs(e.style[k] - oe.style[k]) < 0.005) e.style[k] = oe.style[k]; });
      (e.geo.points || []).forEach(function (q, i) { var o = (oe.geo.points || [])[i]; if (o && Math.abs(q.y - o.y) < 0.5) q.y = o.y; });
    });
    labelFix(ls);
  }
  function tblHtml(c) {
    var kind = c.style.sfdTbl, rows = tblRows(c), marks = TBL_MARKS[kind] || TBL_MARKS.data;
    var list = function (sec, head, one) {
      return '<div class="rt-lab">' + head + '</div><div class="fx">' + rows.filter(function (r) { return r.sec === sec && !r.more; }).map(function (r) {
        var v = tblData(c, r), opt = marks.some(function (m) { return m[0] === v.mark; }) ? marks : marks.concat([[v.mark, v.mark]]);
        return '<div class="fx-r fx-c' + (kind === 'flow' ? ' fx-2' : '') + '" data-fx="' + esc(c.id + '|' + r.id) + '" data-row="' + esc(r.id) + '">' + (kind === 'flow' ? '' : '<label class="fx-m" title="' + (kind === 'data' ? 'Kind of field' : 'Visibility') + '"><span>' + esc(v.mark || '\u2013') + '</span><select aria-label="' + (kind === 'data' ? 'Kind of field' : 'Visibility') + '">' + opt.map(function (m) { return '<option value="' + esc(m[0]) + '"' + (m[0] === v.mark ? ' selected' : '') + '>' + esc((m[0] ? m[0] + '  ' : '') + (m[1] === m[0] ? '' : m[1])) + '</option>'; }).join('') + '</select></label>') +
          '<input type="text" value="' + esc(v.name) + '" title="' + esc(v.name) + '" placeholder="' + one + ' name" aria-label="' + one + ' name" spellcheck="false"><input type="text" class="fx-t" value="' + esc(v.type) + '" title="' + esc(v.type) + '" placeholder="' + (kind === 'flow' ? 'Value' : sec === 'm' ? 'Returns' : 'Type') + '" aria-label="' + (kind === 'flow' ? 'Value' : sec === 'm' ? 'Return type' : 'Field type') + '" spellcheck="false"><button type="button" class="rt-x" title="Remove this ' + one.toLowerCase() + '" aria-label="Remove ' + esc(v.name) + '">' + ic('trash') + '</button></div>';
      }).join('') + '</div><div class="stack">' + ibtn('fx-add-' + sec, 'plus', 'Add a ' + one.toLowerCase(), 'Add a ' + one.toLowerCase() + ' at the end of this list') + '</div>';
    };
    if (kind === 'cap') return '<div class="rt-lab">Capabilities</div><div class="fx">' + rows.map(function (r) {
      var v = tblText(r.name); return '<div class="fx-r fx-c fx-1" data-fx="' + esc(c.id + '|' + r.id) + '" data-row="' + esc(r.id) + '"><span class="fx-b" aria-hidden="true">\u2022</span><input type="text" value="' + esc(v) + '" title="' + esc(v) + '" placeholder="Capability" aria-label="Capability" spellcheck="true"><button type="button" class="rt-x" title="Remove this capability" aria-label="Remove ' + esc(v) + '">' + ic('trash') + '</button></div>';
    }).join('') + '</div><div class="stack">' + ibtn('fx-add-f', 'plus', 'Add a capability', 'Add a capability at the end of this list') + '</div>';
    if (kind === 'step') return '<div class="rt-lab">What happens</div><div class="fx">' + rows.map(function (r) {
      var v = tblText(r.name); return '<div class="fx-r fx-c fx-s" data-fx="' + esc(c.id + '|' + r.id) + '" data-row="' + esc(r.id) + '"><textarea rows="3" placeholder="What happens here, in a few words" aria-label="What happens" spellcheck="true">' + esc(v) + '</textarea><button type="button" class="rt-x" title="Remove this text" aria-label="Remove this text">' + ic('trash') + '</button></div>';
    }).join('') + '</div><div class="stack">' + ibtn('fx-add-f', 'plus', 'Add a line', 'Add a line of text to this block') + '</div>';
    return (kind === 'flow' ? list('f', 'Settings', 'Setting') : list('f', 'Fields', 'Field')) + (kind === 'class' ? list('m', 'Methods', 'Method') : '');
  }
  function bindTbl(c) {
    var once = false, begin = function () { if (!once) { pushUndo(); once = true; } };
    var more = function (sec) { pushUndo(); var id = tblAdd(c, sec); render(); fieldFocus(c.id + '|' + id); };
    ['f', 'm'].forEach(function (sec) { var b = $('#fx-add-' + sec); if (b) b.onclick = function () { more(sec); }; });
    inspector.querySelectorAll('.fx-c').forEach(function (el) {
      var id = el.getAttribute('data-row'), ins = el.querySelectorAll('input,textarea'), sel = el.querySelector('select');
      var save = function () {
        var r = tblRows(c).filter(function (x) { return x.id === id; })[0]; if (!r) return;
        begin(); fitTbl(c, function () { tblSet(c, r, { mark: sel ? sel.value : isCap(c) ? '\u2022' : '', name: ins[0].value.trim(), type: ins[1] ? ins[1].value.trim() : '' }); });
        if (sel) el.querySelector('.fx-m span').textContent = sel.value || '\u2013'; ins.forEach(function (i) { i.title = i.value; }); softRender();
      };
      ins.forEach(function (i) { i.addEventListener('input', save); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); more(id.charAt(0)); } }); });
      if (sel) sel.addEventListener('change', save);
      el.querySelector('.rt-x').onclick = function () { pushUndo(); fitTbl(c, function () { page().cells = page().cells.filter(function (k) { return !(k.parent === c.id && k.style.sfdRow === id); }); }); render(); };
    });
  }
  /* ------------------------------------------- person card: title, subtitle, sections -- */
  // The card of a customer journey: a name, then sections side by side, each a title and a text in one cell with a thin rule before it.
  var SEC_CAP = ['<font style="font-size:10px" color="#5c5c5c"><b>', '</b></font>'], SEC_GAP = '<div style="margin-top:4px">';
  function secPart(c, k) { return page().cells.filter(function (o) { return o.parent === c.id && o.style.sfdSp === k; }); }
  function isSec(c) { return !!(c && c.vertex && c.style.sfdSec === '1' && secPart(c, 'name').length); }
  // a picture with a word of its own (a face on the feeling line)
  function wordOf(c) { return secPart(c, 'word')[0] || null; }
  function isPic(c) { return !!(c && c.vertex && isImgCell(c) && wordOf(c)); }
  function secName(E) { var n = 0; while (n < E.length && (E[n].look.bold || E[n].look.size > 13)) n++; return [{ kind: 'title', a: 0, n: n }, { kind: 'body', a: n, n: E.length - n }]; }
  function secBoxes(M, E) {
    M.srcs.slice(1).forEach(function (k) {
      var at = -1, l = E.filter(function (e, i) { if (e.cell === k && at < 0) at = i; return e.cell === k; }), n = 0;
      while (n < l.length && !/^<div/i.test(l[n].html)) n++;
      if (n === l.length && n > 1) n = 1;
      if (at < 0) at = E.length;
      M.boxes.push({ kind: 'title', sec: true, cell: k, hint: k, a: at, n: n }, { kind: 'body', sec: true, cell: k, hint: k, a: at + n, n: l.length - n });
    });
  }
  // lays the card out in its own width and gives back the height its words need; dry: only the height
  function secPlace(c, dry) {
    var cells = secPart(c, 'sec'), rules = secPart(c, 'rule'), nm = secPart(c, 'name')[0], lay = function (k, w) { return MX.layoutLabel(k.value || '', Object.assign({}, k.style, { html: '1' }), Math.max(8, w)); };
    if (c.style.sfdCol === '1') {
      var chip = secPart(c, 'chip')[0], cw = Math.max(40, c.geo.w - nm.geo.x - 12), top = lay(nm, cw).h, R = MX.secStack(c.geo.w, nm.geo.x, top, cells.length, function (i, w) { return lay(cells[i], w).h; }, chip ? 28 : 0), nd = Math.ceil(Math.max(64, R.h) / 10) * 10; if (dry) return nd;
      Object.assign(nm.geo, { y: 11, w: cw, h: top }); R.cells.forEach(function (q, i) { Object.assign(cells[i].geo, q.text); if (rules[i]) Object.assign(rules[i].geo, q.rule); });
      if (chip && !/^t/.test(chip.style.sfdBadgePos || '')) chip.geo.y = c.geo.h - 30; return nd;
    }
    var n = cells.length, nw = n ? Math.max(160, Math.min(320, Math.ceil((lay(nm, 9999).w * 1.05 + 10) / 10) * 10)) : Math.max(60, c.geo.w - nm.geo.x - 28);
    var L = function (H) { return MX.secLayout(c.geo.w, H, nm.geo.x, nw, n, function (i, w) { return lay(cells[i], w).h; }); };
    var need = Math.ceil(Math.max(64, lay(nm, nw).h + 24, L(0).h) / 10) * 10; if (dry) return need;
    var hh = c.geo.h, ico = iconOf(c);
    nm.geo.y = 0; nm.geo.w = nw; nm.geo.h = hh; if (ico) ico.geo.y = Math.round((hh - ico.geo.h) / 2);
    L(hh).cells.forEach(function (q, i) { cells[i].style.verticalAlign = 'top'; Object.assign(cells[i].geo, q.text); if (rules[i]) Object.assign(rules[i].geo, q.rule); });
    return need;
  }
  function secSpare(c) { return Math.max(0, c.geo.h - secPlace(c, true)); } // a card made taller by hand stays that much taller
  // everything below the card keeps its distance: boxes, the free ends and bends of lines, the key under the diagram
  // cards of the same kind that stand side by side keep one height: the tallest one sets it
  function secGrow(c, nh) {
    var row = c.style.sfdCol !== '1' ? [] : page().cells.filter(function (o) { return o !== c && o.parent === c.parent && o.style.sfdCol === '1' && isSec(o) && Math.abs(o.geo.y - c.geo.y) < 1 && Math.abs(o.geo.h - c.geo.h) < 1; });
    row.forEach(function (o) { nh = Math.max(nh, secPlace(o, true)); });
    var d = nh - c.geo.h, low = c.geo.y + c.geo.h - 2; c.geo.h = nh; if (!d) return;
    row.forEach(function (o) { o.geo.h = nh; secPlace(o); TBL_W[S.page + '/' + o.id] = { w: o.geo.w, h: nh, spare: secSpare(o) }; });
    page().cells.forEach(function (o) {
      if (o === c || row.indexOf(o) >= 0 || o.parent !== c.parent || !o.geo) return;
      if (o.edge) { [o.geo.sourcePoint, o.geo.targetPoint].concat(o.geo.points || []).forEach(function (q) { if (q && q.y >= low) q.y += d; }); return; }
      if (!o.geo.relative && o.style.sfdHeader !== 'top' && o.geo.y >= low) o.geo.y += d;
    });
  }
  function fitSec(c, spare) {
    var ls = labelSnap(); secGrow(c, secPlace(c, true) + (spare || 0)); secPlace(c); TBL_W[S.page + '/' + c.id] = { w: c.geo.w, h: c.geo.h, spare: spare || 0 }; labelFix(ls);
  }
  function secSync() { // a new width or height, dragged or typed
    page().cells.forEach(function (c) {
      if (c.style.sfdSec !== '1' || !isSec(c)) return;
      var id = S.page + '/' + c.id, was = TBL_W[id];
      if (was && Math.abs(was.h - c.geo.h) > 0.01) { c.geo.h = Math.max(c.geo.h, secPlace(c, true)); secPlace(c); }
      else if (was && Math.abs(was.w - c.geo.w) > 0.01) { fitSec(c, was.spare); return; }
      TBL_W[id] = { w: c.geo.w, h: c.geo.h, spare: secSpare(c) };
    });
  }
  function secAdd(c) {
    var cs = page().cells, spare = secSpare(c), nm = secPart(c, 'name')[0], at = cs.indexOf(c), id = newId(c.id + '_sec');
    cs.forEach(function (k, i) { if (k.parent === c.id) at = Math.max(at, i); });
    var part = function (i, v, st) { return { id: i, vertex: true, parent: c.id, connectable: '0', value: v, style: Object.assign({ html: '1', part: '1', strokeColor: 'none' }, st), geo: { x: 0, y: 0, w: 1, h: 20, relative: false } }; };
    cs.splice(at + 1, 0, part(id + '_rule', '', { fillColor: '#d5dbe6', sfdSp: 'rule' }), part(id, SEC_CAP[0] + 'New section' + SEC_CAP[1] + '<br>' + SEC_GAP + 'Describe it here</div>', { whiteSpace: 'wrap', fontFamily: nm.style.fontFamily || 'Inter', fillColor: 'none', fontSize: '12', fontColor: nm.style.fontColor || '#032d60', align: 'left', verticalAlign: 'top', sfdSp: 'sec' }));
    fitSec(c, spare); return id;
  }
  function secDrop(c, id) {
    var spare = secSpare(c), i = secPart(c, 'sec').map(function (k) { return k.id; }).indexOf(id), rule = secPart(c, 'rule')[i]; if (i < 0) return;
    page().cells = page().cells.filter(function (k) { return k.id !== id && k !== rule; }); fitSec(c, spare);
  }
  function selectAll(el) { if (!el) return; el.focus(); var r = document.createRange(); r.selectNodeContents(el); var q = window.getSelection(); q.removeAllRanges(); q.addRange(r); }
  function bindSec(c) {
    var add = $('#sec-add'); if (add) add.onclick = function () { pushUndo(); var id = secAdd(c); render(); selectAll(inspector.querySelector('[data-sec="' + cssEsc(id) + '"] .rt-box')); };
    inspector.querySelectorAll('.sec-b').forEach(function (el) {
      var bx = el.querySelectorAll('.rt-box');
      bx[0].addEventListener('keydown', function (e) { if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); selectAll(bx[1]); } }, true); // a title is one line
      el.querySelector('.rt-x').onclick = function () { pushUndo(); secDrop(c, el.getAttribute('data-sec')); render(); };
    });
  }
  /* ------------------------------------------- lines that are drawn as part of a shape -- */
  function isLine(e) { return !!(e.edge && !e.source && !e.target && e.style.endArrow === 'none' && (e.style.startArrow || 'none') === 'none'); }
  function linesOf(c) { return page().cells.filter(function (e) { return e.edge && e.style.sfdOf === c.id; }); }
  function lineSets(c) { // one entry per kind of line, first in the drawing first
    var out = [], NAMES = { emo_line: 'Mood line', emo_mid: 'Middle line' };
    linesOf(c).forEach(function (e) { var k = e.id.replace(/(_\d+)+$/, ''), o = out.filter(function (x) { return x.k === k; })[0]; if (!o) out.push(o = { k: k, l: [], name: NAMES[k] || (isLane(c) ? 'Column lines' : 'Line') }); o.l.push(e); });
    return out;
  }
  function linesHtml(c) {
    var L = lineSets(c); if (!L.length) return '';
    return '<section class="ip-sec"><h4>Lines</h4>' + L.map(function (o, i) {
      var st = o.l[0].style, v = MX.normColor(st.strokeColor) || '#000000', d = st.dashed === '1' ? (st.dashPattern === '1 3' ? 2 : 1) : 0;
      return '<span class="fl">' + o.name + '</span><div class="ln-g"><label class="cswatch" title="Colour"><span class="chip" style="background:' + v + '"></span><input type="color" data-ln="' + i + '" data-k="c" value="' + v + '" aria-label="' + o.name + ' colour"></label><input type="number" data-ln="' + i + '" data-k="w" min="0" max="12" step="0.5" value="' + (parseFloat(st.strokeWidth) || 1) + '" aria-label="' + o.name + ' width"><select data-ln="' + i + '" data-k="d" aria-label="' + o.name + ' style">' + ['Solid', 'Dashed', 'Dotted'].map(function (t, n) { return '<option value="' + n + '"' + (n === d ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>';
    }).join('') + '</section>';
  }
  function bindLines(c) {
    var once = false;
    inspector.querySelectorAll('[data-ln]').forEach(function (i) {
      i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', function () {
        if (!once) { pushUndo(); once = true; } var k = i.getAttribute('data-k'), v = i.value;
        lineSets(c)[+i.getAttribute('data-ln')].l.forEach(function (e) { var s = e.style; if (k === 'c') s.strokeColor = v; else if (k === 'w') s.strokeWidth = String(+v); else if (v === '0') { delete s.dashed; delete s.dashPattern; } else { s.dashed = '1'; s.dashPattern = v === '1' ? '5 4' : '1 3'; } });
        if (k === 'c') i.previousElementSibling.style.background = v; softRender();
      });
    });
  }
  // The line of a tag goes with it: an upright line moves sideways and stretches to the tag, a level one moves up and down.
  function ownLines(held) {
    return page().cells.filter(function (e) { var o = e.edge && e.style.sfdOf && cellById(e.style.sfdOf); return o && held[o.id] && !isLane(o) && e.geo.sourcePoint && e.geo.targetPoint; }).map(function (e) {
      var g = cellById(e.style.sfdOf).geo, s = Object.assign({}, e.geo.sourcePoint), t = Object.assign({}, e.geo.targetPoint), up = Math.abs(s.x - t.x) < Math.abs(s.y - t.y), at = function (q) { return q.y >= g.y - 12 && q.y <= g.y + g.h + 12; };
      return { e: e, s: s, t: t, up: up, sy: !up || at(s), ty: !up || at(t) };
    });
  }
  function moveLines(l, dx, dy) { (l || []).forEach(function (o) { o.e.geo.sourcePoint = { x: o.s.x + (o.up ? dx : 0), y: o.s.y + (o.sy ? dy : 0) }; o.e.geo.targetPoint = { x: o.t.x + (o.up ? dx : 0), y: o.t.y + (o.ty ? dy : 0) }; }); }
  /* ------------------------------------------- the calendar of a timeline: days, months, sprints, hours -- */
  // Its words stand on the strip as cells of their own (hd, hd_2 ...). Gives the columns, group by group: [{ top: Friday, kids: [18:00, 20:00] }].
  function axisOf(c) {
    if (!isLane(c)) return null;
    var g = c.geo, l = page().cells.filter(function (k) { return k.vertex && /^hd(_\d+)?$/.test(k.id) && k.parent === c.parent && k.geo.y >= g.y - 1 && k.geo.y + k.geo.h <= g.y + g.h + 1; }); if (!l.length) return null;
    var y0 = Math.min.apply(null, l.map(function (k) { return k.geo.y; })), top = l.filter(function (k) { return k.geo.y < y0 + 2; }), rest = l.filter(function (k) { return top.indexOf(k) < 0; }), byX = function (a, b) { return a.geo.y - b.geo.y || a.geo.x - b.geo.x; };
    if (!rest.length) return [{ kids: top.sort(byX) }];
    return top.sort(byX).map(function (t) { return { top: t, kids: rest.filter(function (k) { var m = k.geo.x + k.geo.w / 2; return m >= t.geo.x && m < t.geo.x + t.geo.w; }).sort(byX) }; });
  }
  function axisCells(c) { return [].concat.apply([], (axisOf(c) || []).map(function (q) { return (q.top ? [q.top] : []).concat(q.kids); })); }
  // a longer word gets smaller, then two lines, so it stays in its column
  function axisFit(k) {
    var t = plain(k.value), room = k.geo.w - 6, w = MX.textWidth(t, 11, /<b>/i.test(k.value), 'Inter'), z = Math.max(8, Math.min(11, Math.floor(22 * room / Math.max(1, w)) / 2));
    k.style.fontSize = String(z); if (w * z / 11 > room) k.style.whiteSpace = 'wrap'; else delete k.style.whiteSpace;
  }
  function axisHtml(c) {
    var inp = function (k, cls) { return '<input type="text" class="' + cls + '" data-axis="' + esc(k.id) + '" value="' + esc(plain(k.value)) + '" aria-label="Column" spellcheck="false">'; };
    return '<div class="rt-lab">Columns</div>' + axisOf(c).map(function (q) { return '<div class="sec-b">' + (q.top ? inp(q.top, 'ax-t') : '') + '<div class="ax-g">' + q.kids.map(function (k) { return inp(k, ''); }).join('') + '</div></div>'; }).join('');
  }
  function bindAxis() {
    var once = false, all = Array.from(inspector.querySelectorAll('[data-axis]'));
    all.forEach(function (i, n) {
      i.addEventListener('input', function () { var k = cellById(i.getAttribute('data-axis')); if (!k) return; if (!once) { pushUndo(); once = true; } var v = esc(i.value.trim()), q = page().cells.filter(function (o) { return o.vertex && isLane(o) && axisCells(o).indexOf(k) >= 0; })[0], a = q && axisOf(q); k.value = a && a.some(function (o) { return o.top === k; }) ? '<b>' + v + '</b>' : v; k.style.html = '1'; axisFit(k); softRender(); });
      i.addEventListener('keydown', function (e) { if (e.key === 'Enter' && all[n + 1]) { e.preventDefault(); all[n + 1].focus(); all[n + 1].select(); } });
    });
  }
  // small parts that have a field of their own: the number on a connector, the progress of a bar
  function numOf(e) { return e.edge ? page().cells.filter(function (k) { return k.parent === e.id && k.vertex && k.style.part === '1' && 'ellipse' in k.style; })[0] : null; }
  function progOf(c) { var l = page().cells.filter(function (k) { return k.parent === c.id && k.style.sfdProg; }), a = l.filter(function (k) { return k.style.sfdProg === 'all'; })[0], b = l.filter(function (k) { return k.style.sfdProg === 'done'; })[0]; return a && b ? [a, b] : null; }
  function progNow(c, p) { var t = /\u00b7 (\d+)%/.exec(plain(c.value)); return t ? +t[1] : p[1].style.opacity === '0' ? 0 : Math.round(p[1].geo.w / p[0].geo.w * 100); }
  function partHtml(c) {
    var n = numOf(c), p = !c.edge && progOf(c), v = p && progNow(c, p);
    return n ? '<div class="rt-lab">Number</div><input type="text" id="i-num" maxlength="4" value="' + esc(plain(n.value)) + '" aria-label="Number on the connector">' : p ? '<div class="rt-lab">Progress, %</div><input type="number" id="i-prog" min="0" max="100" step="5" value="' + v + '" aria-label="Progress in percent">' : '';
  }
  function bindPart(c) {
    var once = false, on = function (id, fn) { var i = $('#' + id); if (i) i.addEventListener('input', function () { if (!once) { pushUndo(); once = true; } fn(i.value); softRender(); }); };
    on('i-num', function (v) { var n = numOf(c); if (n) { n.value = '<b>' + esc(v.trim()) + '</b>'; n.style.html = '1'; } });
    on('i-prog', function (v) {
      var p = progOf(c), x = Math.max(0, Math.min(100, Math.round(+v || 0))); if (!p) return;
      p[1].geo.w = Math.max(4, p[0].geo.w * x / 100); p[1].style.opacity = x ? '100' : '0'; c.value = String(c.value).replace(/(\u00b7 )\d+%/, '$1' + x + '%');
      var b = inspector.querySelectorAll('.rt-box'); if (RT_M && RT_M.c === c) { RT_M = tmBuild(c); RT_M.boxes.forEach(function (o, i) { if (b[i]) b[i].innerHTML = o.cur; }); tmTargets(RT_M); }
    });
  }
  function moodHtml(c) {
    if (c.style.sfdMood === undefined) return '';
    return '<span class="fl">Mood</span><div class="ipicks">' + MX.MOODS.map(function (m) { return '<button type="button" class="ipick" data-mood="' + m[0] + '" title="' + m[1] + '" aria-label="' + m[1] + '"><img src="data:image/svg+xml;base64,' + btoa(MX.moodFace(m[0])) + '" alt=""></button>'; }).join('') + '</div>';
  }
  function setMood(c, s) { // the face, and the colour of its word and its tag
    var m = MX.moodOf(s), w = wordOf(c); c.style.image = 'data:image/svg+xml,' + btoa(MX.moodFace(s)); c.style.sfdMood = String(s);
    if (w) w.style.fontColor = m[3];
    page().cells.forEach(function (k) { if (k.parent === c.id && k !== w && k.style.fillColor && k.style.fillColor !== 'none') k.style.fillColor = m[3]; });
  }
  /* ----------------------------------------- text model: Eyebrow, Title, Body -- */
  var TM_SP12 = '<font style="font-size:12px"> </font>', TM_SP4 = '<font style="font-size:4px"> </font>';
  function tmSplit(html) {
    var s = String(html || ''), segs = [], seps = [], at = 0, m, stack = [];
    var re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g;
    while ((m = re.exec(s))) {
    var close = m[1] === '/', tag = m[2].toLowerCase();
    if (tag === 'br') { if (!stack.length) { segs.push(s.slice(at, m.index)); seps.push(m[0]); at = m.index + m[0].length; } continue; }
    if (close) {
    var k = stack.lastIndexOf(tag); if (k >= 0) stack.length = k;
    if (k >= 0 && !stack.length && (tag === 'div' || tag === 'p')) {
    var end = m.index + m[0].length, nb = /^<br\s*\/?>/i.exec(s.slice(end));
    segs.push(s.slice(at, end));
    if (nb) { seps.push(nb[0]); at = end + nb[0].length; re.lastIndex = at; } else { seps.push(''); at = end; }
    }
    continue;
    }
    if (m[3] !== '/' && !/^(img|hr|input|wbr)$/.test(tag)) stack.push(tag);
    }
    if (at >= s.length && segs.length && seps[seps.length - 1] === '') { seps.pop(); } else segs.push(s.slice(at));
    return { segs: segs, seps: seps };
  }
  function tmParseCell(k) {
    var v = String(k.value === undefined || k.value === null ? '' : k.value);
    if (!v) return { segs: [], seps: [] };
    if (k.style.html === '1') return tmSplit(v);
    var segs = v.split('\n').map(esc); return { segs: segs, seps: segs.slice(1).map(function () { return '<br>'; }) };
  }
  function tmJoin(segs, seps) { return segs.map(function (s, i) { return s + (i < seps.length ? seps[i] : ''); }).join(''); }
  function tmSetCell(k, segs, seps) { k.value = tmJoin(segs, seps); k.style.html = '1'; }
  function tmBlank(h) { return !plain(h) && !/<img/i.test(String(h || '')); }
  function tmLook(seg, st) {
    var d = document.createElement('div'); d.innerHTML = seg;
    var text = (d.textContent || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    var fst = +st.fontStyle || 0, size = 0, boldLen = 0, color = '';
    var o = { text: text, blank: !text, bold: !!(fst & 1), mono: /mono|courier|consol/i.test(st.fontFamily || ''), spaced: parseFloat(st.letterSpacing) > 0 };
    d.querySelectorAll('[style],[face],[color]').forEach(function (el) {
    var css = (el.getAttribute('style') || '') + ';font-family:' + (el.getAttribute('face') || '');
    var m = css.match(/font-size\s*:\s*([0-9.]+)/i); if (m) size = Math.max(size, +m[1]);
    if (/font-family\s*:[^;]*mono/i.test(css)) o.mono = true;
    if (/letter-spacing\s*:\s*[1-9]/i.test(css)) o.spaced = true;
    if (/font-weight\s*:\s*(bold|[6-9]00)/i.test(css)) boldLen += (el.textContent || '').trim().length;
    if (!color) color = el.getAttribute('color') || ((css.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i) || [])[1] || '');
    });
    d.querySelectorAll('b,strong').forEach(function (el) { boldLen += (el.textContent || '').trim().length; });
    o.size = size || parseFloat(st.fontSize) || 12;
    if (text && boldLen >= text.length * 0.8) o.bold = true;
    o.key = [o.size, o.bold ? 1 : 0, o.mono ? 1 : 0, o.spaced ? 1 : 0, String(color).toLowerCase()].join('|');
    return o;
  }
  function tmEntries(M) {
    var E = [];
    M.srcs.forEach(function (k) {
    var P = tmParseCell(k);
    P.segs.forEach(function (s, i) { E.push({ cell: k, i: i, html: s, sepAfter: i < P.seps.length ? P.seps[i] : '<br>', look: tmLook(s, k.style) }); });
    });
    return E;
  }
  function tmRaw(E, a, n) { var out = ''; for (var i = a; i < a + n; i++) out += E[i].html + (i < a + n - 1 ? E[i].sepAfter : ''); return out; }
  var tmProm = function (g) { return g.look.size * (g.look.bold ? 1.12 : 1); };
  function tmClassify(E, hdr) {
    var groups = [];
    E.forEach(function (e, i) {
    if (e.look.blank) return;
    var g = groups[groups.length - 1];
    if (g && g.z === i && g.cell === e.cell && g.look.key === e.look.key) g.z = i + 1; else groups.push({ a: i, z: i + 1, cell: e.cell, look: e.look });
    });
    var boxes = [];
    if (!groups.length) boxes = [{ kind: 'eyebrow', a: 0, n: 0 }, { kind: 'title', a: E.length, n: 0 }, { kind: 'body', a: E.length, n: 0 }];
    else {
    var ti = 0; groups.forEach(function (g, i) { if (tmProm(g) > tmProm(groups[ti]) + 0.01) ti = i; });
    var eb = function (g) { return g.look.mono || g.look.spaced; }, ttl = function (g) { return g.look.bold || g.look.size >= 12; };
    if (ti !== 0 && eb(groups[0]) && !ttl(groups[1])) ti = 0;
    var T = groups[ti], last = groups[groups.length - 1];
    boxes = [
    ti > 0 ? { kind: 'eyebrow', a: groups[0].a, n: groups[ti - 1].z - groups[0].a } : { kind: 'eyebrow', a: T.a, n: 0 },
    { kind: 'title', a: T.a, n: T.z - T.a },
    ti < groups.length - 1 ? { kind: 'body', a: groups[ti + 1].a, n: last.z - groups[ti + 1].a } : { kind: 'body', a: T.z, n: 0 }
    ];
    }
    return boxes.filter(function (b) { return b.kind !== 'eyebrow' || b.n > 0 || hdr; });
  }
  function tmBuild(c, noBody) {
    var tbl = isTbl(c), sec = isSec(c), pic = isPic(c), kids = tbl ? [tblPart(c, 'title')] : sec ? secPart(c, 'name').concat(secPart(c, 'sec')) : pic ? [wordOf(c)] : c.vertex && !plain(c.value) ? ownTexts(c) : []; // a class or object box: its fields have a list of their own
    var M = { c: c, srcs: kids.length ? kids : [c], hdr: c.style.sfdHeader === 'top', axis: !!axisOf(c), zone: !kids.length && isZone(c) && !axisOf(c), tbl: tbl, sec: sec, pic: pic, noBody: !!noBody || isPill(c) || pic || !!axisOf(c), h0: {}, need0: {} };
    if (M.zone) zoneMark(c);
    if (tbl) M.spare = tblSpare(c);
    M.multi = M.srcs.length > 1; M.part = M.srcs[0] !== c;
    var E = tmEntries(M);
    M.boxes = sec ? secName(E.filter(function (e) { return e.cell === M.srcs[0]; })) : tmClassify(E, M.hdr || M.zone);
    if (sec) { M.spare = secSpare(c); secBoxes(M, E); }
    if (M.noBody) M.boxes = M.boxes.filter(function (b) { return b.kind !== 'body' || b.n > 0; });
    var st0 = M.srcs[0].style, fsz = parseFloat(st0.fontSize) || 12;
    M.boxes.forEach(function (b) {
    b.label = { eyebrow: 'Eyebrow', title: 'Title', body: M.hdr || M.zone || M.tbl || M.sec || fieldRows(c).length || tablesIn(c).length ? 'Subtitle' : 'Body' }[b.kind]; if (b.sec) b.label = b.kind === 'title' ? 'Title' : 'Body'; if (pic && c.style.sfdMood !== undefined) b.label = 'Feeling'; b.ph = 'Add ' + b.label.toLowerCase();
    var raw = tmRaw(E, b.a, b.n); b.cur = cleanRich(raw);
    if (M.tbl) b.defWrap = b.kind === 'title' ? ['<b>', '</b>'] : ['<font style="font-size:11px" color="#5c5c5c">', '</font>'];
    else if (pic) { b.defWrap = ['<b>', '</b>']; if (!b.n) b.hint = M.srcs[0]; }
    else if (M.sec) b.defWrap = b.sec ? (b.kind === 'title' ? SEC_CAP : ['', '']) : b.kind === 'title' ? ['<b>', '</b>'] : ['<font style="font-size:12px" color="#36425c">', '</font>'];
    else if (b.n === 0 && (!M.part || M.hdr)) {
    if (M.zone) b.defWrap = b.kind === 'title' ? ['<b>', '</b>'] : b.kind === 'eyebrow' ? ['<font style="font-size:10px" color="#5c5c5c">', '</font>'] : ['<font style="font-size:11px" color="' + (MX.normColor(st0.fontColor) || '#032d60') + '">', '</font>'];
    else if (M.hdr && b.kind === 'eyebrow') b.defWrap = ['<font style="font-family:JetBrains Mono;font-size:11px" color="#5c5c5c">', '</font>'];
    else if (M.hdr && b.kind === 'body') b.defWrap = ['<font style="font-size:15px" color="' + (MX.normColor(st0.fontColor) || '#032d60') + '">', '</font>'];
    else if (b.kind === 'body') b.defWrap = ['<font style="font-size:' + Math.max(8, Math.round(fsz * 0.85)) + 'px">', '</font>'];
    }
    });
    if (M.part) { M.srcs.forEach(function (k) { M.h0[k.id] = k.geo.h; M.need0[k.id] = tmNeed(k); }); M.card0H = c.geo.h; M.bottom0 = tmBottom(M); }
    return M;
  }
  function tmNeed(k) {
    if (!k.value) return 0;
    var st = k.style, sp = parseFloat(st.spacing); if (!isFinite(sp)) sp = 2;
    var pl = sp + (parseFloat(st.spacingLeft) || 0), pr = sp + (parseFloat(st.spacingRight) || 0), pt = sp + (parseFloat(st.spacingTop) || 0), pb = sp + (parseFloat(st.spacingBottom) || 0);
    var lay; try { lay = MX.layoutLabel(k.value, Object.assign({}, st, { html: '1' }), Math.max(8, k.geo.w - pl - pr)); } catch (e) { return 0; }
    return lay.h + pt + pb;
  }
  function tmBottom(M) { var b = 0; M.srcs.forEach(function (k) { if (k.geo && k.value) b = Math.max(b, k.geo.y + k.geo.h); }); return b; }
  function tmTargets(M) {
    var E = tmEntries(M);
    RT_TARGETS = M.boxes.map(function (b) {
    var cs = []; E.slice(b.a, b.a + b.n).forEach(function (e) { if (cs.indexOf(e.cell) < 0) cs.push(e.cell); });
    if (!cs.length) cs = [b.hint && page().cells.indexOf(b.hint) >= 0 ? b.hint : (M.multi && E.length ? E[Math.max(0, Math.min(E.length - 1, b.a - 1))].cell : M.srcs[0])];
    return cs;
    });
  }
  function tmReplace(k, i0, i1, neu) {
    var P = tmParseCell(k), segs, seps;
    if (neu.segs.length) { segs = P.segs.slice(0, i0).concat(neu.segs, P.segs.slice(i1 + 1)); seps = P.seps.slice(0, i0).concat(neu.seps, P.seps.slice(i1)); }
    else {
    segs = P.segs.slice(0, i0).concat(P.segs.slice(i1 + 1));
    seps = i0 > 0 ? P.seps.slice(0, i0 - 1).concat(P.seps.slice(i1)) : P.seps.slice(i1 + 1);
    if (segs.length && seps.length > segs.length - 1) seps.length = segs.length - 1;
    }
    tmSetCell(k, segs, seps);
  }
  function tmInsertAt(k, idx, neu) {
    var P = tmParseCell(k), L = P.segs.length, seps = [];
    var segs = P.segs.slice(0, idx).concat(neu.segs, P.segs.slice(idx));
    if (idx > 0) { seps = seps.concat(P.seps.slice(0, idx - 1)); seps.push(idx - 1 < P.seps.length ? P.seps[idx - 1] : '<br>'); }
    seps = seps.concat(neu.seps);
    if (idx < L) { seps.push('<br>'); seps = seps.concat(P.seps.slice(idx)); }
    tmSetCell(k, segs, seps);
  }
  function tmAddPart(M, ref, neu) {
    var card = M.c, rs = ref.style, g = ref.geo, wide = g.w >= card.geo.w * 0.6;
    var st = { html: '1', whiteSpace: 'wrap', fontFamily: /mono/i.test(rs.fontFamily || '') ? 'Inter' : (rs.fontFamily || 'Inter'), fillColor: 'none', strokeColor: 'none', fontSize: String(Math.max(8, Math.round((parseFloat(rs.fontSize) || 12) * 0.85))), fontColor: rs.fontColor || '#032d60', align: wide ? (rs.align || 'center') : 'center', verticalAlign: 'top', spacingLeft: '0', spacingRight: '0', part: '1' };
    var nx = wide ? g.x : 6, nw = wide ? g.w : card.geo.w - 12;
    var cell = { id: newId(card.id + '_body'), vertex: true, parent: card.id, connectable: '0', value: tmJoin(neu.segs, neu.seps), style: st, geo: { x: nx, y: g.y + g.h + 4, w: nw, h: 14, relative: false } };
    cell.geo.h = Math.max(14, Math.ceil(tmNeed(cell)));
    var cs = page().cells, at = cs.indexOf(ref), after = at; cs.forEach(function (k, i) { if (k.parent === card.id) after = Math.max(after, i); });
    cs.splice(after + 1, 0, cell);
    M.srcs.splice(M.srcs.indexOf(ref) + 1, 0, cell);
    M.h0[cell.id] = cell.geo.h; M.need0[cell.id] = tmNeed(cell);
    return cell;
  }
  function tmDropPart(M, k) {
    var cs = page().cells, i = cs.indexOf(k); if (i >= 0) cs.splice(i, 1);
    var j = M.srcs.indexOf(k); if (j >= 0) M.srcs.splice(j, 1);
  }
  function tmFitParts(M) {
    var card = M.c; if (!M.part || page().cells.indexOf(card) < 0 || (M.hdr && card.style.sfdMode !== 'plain')) return; // a header card keeps its size: its text is limited instead (hdrFits)
    var ls = labelSnap(), ks = M.srcs.filter(function (k) { return k.geo && page().cells.indexOf(k) >= 0; }).sort(function (a, b) { return a.geo.y - b.geo.y; });
    ks.forEach(function (k) {
    var need = tmNeed(k), prev = M.need0[k.id] === undefined ? need : M.need0[k.id], h0 = M.h0[k.id] === undefined ? k.geo.h : M.h0[k.id];
    var slack = prev > 0 ? h0 - prev : 0, nh = Math.max(h0, Math.ceil(need + slack)), d = nh - k.geo.h;
    if (need && d !== 0) { var yb = k.geo.y + k.geo.h; k.geo.h = nh; ks.forEach(function (o) { if (o !== k && o.geo.y >= yb - 1) o.geo.y += d; }); }
    });
    var want = Math.max(M.card0H, M.card0H + Math.max(0, tmBottom(M) - M.bottom0)), dh = want - card.geo.h;
    if (dh) { card.geo.h = want; makeRoom(card, dh); }
    labelFix(ls);
  }
  // The text of a header stays inside it: a subtitle of two lines at most, no taller than the panel, and no word wider than a line.
  function hdrState(M) {
    var k = M.srcs[0], st = Object.assign({}, k.style, { html: '1' }), av = Math.max(8, k.geo.w - 4 - (parseFloat(st.spacingLeft) || 0) - (parseFloat(st.spacingRight) || 0)), w = 0, n = 0;
    try { w = MX.layoutLabel(k.value, st, av).w; } catch (e) { w = 0; }
    M.boxes.forEach(function (b) { if (b.kind === 'body' && !tmBlank(b.cur)) try { n = MX.layoutLabel(b.cur, st, av).lines.length; } catch (e) { n = 0; } });
    return { n: Math.max(0, n - 2), h: Math.max(0, tmNeed(k) - (M.c.style.sfdMode === 'plain' ? 170 : k.geo.h - 16)), w: Math.max(0, w - av) };
  }
  // Writes a header box. Text that does not fit is taken out again where it was typed or pasted; anything else goes back to how it was.
  function hdrWrite(M, bi, bx) {
    var old = M.boxes[bi].cur, was = hdrState(M);
    var put = function (html) { tmWrite(M, bi, html); };
    var fits = function () { var s = hdrState(M); return s.n <= was.n && s.h <= was.h + 0.5 && s.w <= was.w + 0.5; };
    put(cleanRich(bx.innerHTML)); if (fits()) return;
    var tmp = document.createElement('div'); tmp.innerHTML = old;
    var sel = window.getSelection(), all = bx.textContent, p = all.length, ins = all.length - tmp.textContent.length;
    if (sel.rangeCount && bx.contains(sel.focusNode)) { var r = document.createRange(); r.selectNodeContents(bx); r.setEnd(sel.focusNode, sel.focusOffset); p = r.toString().length; }
    var at = function (root, n) { var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t, last = null; while ((t = w.nextNode())) { last = t; if (n <= t.length) return [t, n]; n -= t.length; } return last ? [last, last.length] : [root, 0]; };
    var less = function (n) { var c = bx.cloneNode(true), q = document.createRange(), a = at(c, p - n), b = at(c, p); q.setStart(a[0], a[1]); q.setEnd(b[0], b[1]); q.deleteContents(); return c.innerHTML; };
    var html = old, keep = Math.max(0, p - Math.max(0, ins));
    if (ins > 1 && ins <= p) {
      var lo = 1, hi = ins; // the least to take out
      while (lo < hi) { var mid = (lo + hi) >> 1; put(cleanRich(less(mid))); if (fits()) hi = mid; else lo = mid + 1; }
      var kept = all.slice(p - ins, p - lo), sp = kept.search(/\s\S*$/); if (sp > 0 && lo < ins) lo += kept.length - sp; // whole words
      html = less(lo); put(cleanRich(html)); if (fits()) keep = p - lo; else { html = old; keep = p - ins; }
    }
    if (html === old) put(old);
    bx.innerHTML = html;
    var c = at(bx, Math.max(0, keep)), z = document.createRange(); z.setStart(c[0], c[1]); z.collapse(true); sel.removeAllRanges(); sel.addRange(z);
    toast('The header is full: shorten the text to add more');
  }
  function tmFit(M) { if (M.tbl) fitTbl(M.c, null, M.spare); else if (M.sec) fitSec(M.c, M.spare); else if (M.pic) M.srcs[0].geo.h = Math.max(M.h0[M.srcs[0].id], Math.ceil(tmNeed(M.srcs[0]))); else if (M.part) tmFitParts(M); else if (/^hd(_\d+)?$/.test(M.c.id)) axisFit(M.c); else { fitText(M.c); if (M.zone) zoneFit(M.c); } }
  function tmWrite(M, bi, html) {
    var box = M.boxes[bi];
    var blank = tmBlank(html);
    // a box that is emptied keeps its look for the next words
    if (blank && !box.back && !box.defWrap && !M.hdr) { var tg = /^(?:<div[^>]*>)?((?:<(?:b|font)\b[^>]*>)+)/i.exec(box.cur || ''); if (tg) box.back = [tg[1], tg[1].match(/<(b|font)\b/gi).reverse().map(function (t) { return '</' + t.slice(1) + '>'; }).join('')]; }
    if (!blank && box.back && !/<(b|font)\b/i.test(html)) { var gd = /^(<div style="margin-top:[^"]*">)([\s\S]*)(<\/div>)$/i.exec(html) || ['', '', html, '']; html = gd[1] + box.back[0] + gd[2] + box.back[1] + gd[3]; }
    if (!blank && box.n === 0) box.bare = true; // typed into an empty box: no formatting of its own yet
    if (!blank && box.defWrap && !/<font/i.test(html) && (!(M.tbl || M.sec || M.pic) || (box.bare && !/<b>/i.test(html)))) html = box.defWrap[0] + html + box.defWrap[1];
    var neu = blank ? { segs: [], seps: [] } : tmSplit(html), E = tmEntries(M), R = E.slice(box.a, box.a + box.n), after = function (delta) { M.boxes.forEach(function (b, j) { if (j > bi) b.a += delta; }); };
    if (box.n > 0) {
    var cellsIn = []; R.forEach(function (e) { if (cellsIn.indexOf(e.cell) < 0) cellsIn.push(e.cell); });
    var gapDiv = /^<div style="margin-top:[^"]*">/i.exec(R[0].html); // the space above the body stays when its words change
    if (gapDiv && !blank && !/^<div/i.test(html)) neu = { segs: [gapDiv[0] + tmJoin(neu.segs, neu.seps) + '</div>'], seps: [] };
    if (cellsIn.length === 1) { tmReplace(R[0].cell, R[0].i, R[R.length - 1].i, neu); if (blank) box.hint = R[0].cell; }
    else if (neu.segs.length === R.length) R.forEach(function (e, j) { tmReplace(e.cell, e.i, e.i, { segs: [neu.segs[j]], seps: [] }); });
    else {
    var first = cellsIn[0], inFirst = R.filter(function (e) { return e.cell === first; });
    tmReplace(first, inFirst[0].i, inFirst[inFirst.length - 1].i, neu); if (blank) box.hint = first;
    cellsIn.slice(1).forEach(function (k) { var rs = R.filter(function (e) { return e.cell === k; }); tmReplace(k, rs[0].i, rs[rs.length - 1].i, { segs: [], seps: [] }); if (!k.value) tmDropPart(M, k); });
    }
    after(neu.segs.length - R.length); box.n = neu.segs.length;
    } else if (!blank) {
    var segs = neu.segs.slice(), seps = neu.seps.slice(), lead = 0, k;
    if (box.sec) { // a section keeps its title and its text in one cell: the title first, the text in a block under it
    k = box.cell; if (box.kind === 'body') { segs = [SEC_GAP + tmJoin(segs, seps) + '</div>']; seps = []; }
    tmInsertAt(k, box.kind === 'title' ? 0 : tmParseCell(k).segs.length, { segs: segs, seps: seps });
    after(segs.length); box.n = segs.length;
    } else if (!M.part || M.hdr || M.tbl || M.sec) {
    k = M.srcs[0];
    if (M.hdr && box.kind === 'eyebrow' && !(E[box.a] && E[box.a].look.blank)) { segs.push(TM_SP12); seps.push('<br>'); }
    if (M.hdr && box.kind === 'body' && !(box.a > 0 && E[box.a - 1] && E[box.a - 1].look.blank)) { segs.unshift(TM_SP4); seps.unshift('<br>'); lead = 1; }
    else if (!M.hdr && !M.sec && box.kind === 'body' && box.a > 0 && !/^<div style="margin-top/i.test(segs[0])) { segs = ['<div style="margin-top:6px">' + tmJoin(segs, seps) + '</div>']; seps = []; } // clear space under the title
    tmInsertAt(k, Math.min(box.a, tmParseCell(k).segs.length), { segs: segs, seps: seps });
    box.a += lead; after(segs.length); box.n = neu.segs.length;
    } else if (box.kind === 'body' || box.kind === 'title') {
    var ref = E.length ? E[Math.max(0, Math.min(E.length - 1, box.a - 1))].cell : M.srcs[0];
    if (box.hint && page().cells.indexOf(box.hint) >= 0 && !box.hint.value) { k = box.hint; tmSetCell(k, neu.segs, neu.seps); if (M.srcs.indexOf(k) < 0) M.srcs.splice(M.srcs.indexOf(ref) + 1, 0, k); }
    else k = tmAddPart(M, ref, neu);
    after(neu.segs.length); box.n = neu.segs.length;
    } else { k = M.srcs[0]; tmInsertAt(k, 0, neu); after(neu.segs.length); box.n = neu.segs.length; }
    }
    box.cur = cleanRich(html);
    tmFit(M);
    tmTargets(M);
  }
  function richBoxes(cells) {
    RT_M = null;
    var labelEdge = false;
    if (cells.length === 1 && cells[0].edge) { var lv = labelCellOf(cells[0]); if (lv) cells = [lv]; labelEdge = true; }
    var c = cells[0];
    if (cells.length > 1) {
    RT_TARGETS = [cells]; RT_CARD = null;
    RT_TARGETS.forEach(function (t) { t.forEach(function (x) { if (RT_V0[x.id] === undefined) RT_V0[x.id] = x.value; }); });
    return '<div class="rt-box" data-rt-i="0" contenteditable="true" spellcheck="true" style="text-align:' + ((c.style.align) || 'center') + '">' + richFrom(c) + '</div>';
    }
    var M = RT_M = tmBuild(c, labelEdge || !!c.edge);
    RT_CARD = M.part ? c : null;
    tmTargets(M);
    RT_TARGETS.forEach(function (t) { t.forEach(function (x) { if (RT_V0[x.id] === undefined) RT_V0[x.id] = x.value; }); });
    var out = M.boxes.map(function (b, j) {
    var al = (RT_TARGETS[j][0].style.align) || 'center';
    return (b.sec && b.kind === 'title' ? '<div class="sec-b" data-sec="' + esc(b.cell.id) + '">' : '') + '<div class="rt-lab">' + esc(b.label) + (b.sec && b.kind === 'title' ? '<button type="button" class="rt-x" title="Delete this section" aria-label="Delete section ' + esc(plain(b.cur)) + '">' + ic('trash') + '</button>' : '') + '</div><div class="rt-box" data-rt-i="' + j + '" data-rt-kind="' + b.kind + '" data-ph="' + esc(b.ph) + '" contenteditable="true" spellcheck="true" style="text-align:' + al + '">' + b.cur + '</div>' + (b.sec && b.kind === 'body' ? '</div>' : '');
    });
    if (M.sec) return out.slice(0, 2).join('') + '<div class="rt-lab">Sections</div>' + out.slice(2).join('') + '<div class="stack">' + ibtn('sec-add', 'plus', 'Add a section', 'Add a section with a title and a text') + '</div>';
    return out.join('') + fieldsHtml(c) + partHtml(c) + (axisOf(c) ? axisHtml(c) : '');
  }
  var AUTO_H = {}, RT_V0 = {};
  // The height a box began with, plus what rows beside it added to it (kept per height, so undo finds the right one).
  function baseH(c) { var A = AUTO_H[c.id]; return A ? A.h + (A.over && A.over[c.geo.h] || 0) : c.geo.h; }
  function setOver(c, h, d) { var A = AUTO_H[c.id]; if (A) (A.over = A.over || {})[h] = d; }
  // The height a box needs for its text: at least the height it had, plus whatever its text grew by since.
  function wantH(c) {
    var st = c.style, sp = parseFloat(st.spacing); if (!isFinite(sp)) sp = 2;
    var pl = sp + (parseFloat(st.spacingLeft) || 0), pr = sp + (parseFloat(st.spacingRight) || 0), pt = sp + (parseFloat(st.spacingTop) || 0), pb = sp + (parseFloat(st.spacingBottom) || 0);
    var ww = Math.max(8, c.geo.w - pl - pr), m = null;
    if (c.value) { try { m = MX.measureLabel(c.value, st, ww); } catch (e) { m = null; } }
    // the first time: the height the box had, and how much room its text took then (some boxes were drawn snug)
    if (!AUTO_H[c.id]) { var m0 = null; try { m0 = c.value ? MX.measureLabel(RT_V0[c.id] !== undefined ? RT_V0[c.id] : c.value, st, ww) : null; } catch (e) { m0 = null; } AUTO_H[c.id] = { h: c.geo.h, extra: Math.min(0, c.geo.h - pt - pb - (m0 ? m0.h : 0)) }; }
    var A = AUTO_H[c.id], h0 = baseH(c);
    if (!m || !isFinite(m.h)) return h0;
    if (isMock(c) && m.h <= h0) return h0;
    // a box drawn snug (its text a little taller than the room) keeps that; otherwise the text plus its padding must fit
    return Math.max(h0, Math.ceil(m.h + pt + pb + (/^(above|below)$/.test(iconPos(c)) && !isMock(c) ? 0 : A.extra)));
  }
  // Boxes in one row (same parent, same top, same height, side by side) keep one height, so the row stays even.
  function rowMates(c) {
    var g = c.geo;
    return page().cells.filter(function (o) {
      if (o === c) return true;
      if (!o.vertex || o.parent !== c.parent || !o.geo || o.geo.relative || o.style.part === '1' || o.style.sfdHeader !== undefined || o.style.sfdLabelOf || ('text' in o.style) || o.style.shape === 'image' || 'ellipse' in o.style) return false;
      var base = baseH(o), cb = baseH(c);
      if (Math.abs(o.geo.y - g.y) > 3 || Math.abs(base - cb) > 3) return false;
      return o.geo.x >= g.x + g.w - 1 || o.geo.x + o.geo.w <= g.x + 1;
    });
  }
  // In a page mockup a label, pill, badge, tab or button is as wide as its text. When the text changes the box follows,
  // what stands to its right in the same row moves along, and the other states of the same row stay lined up with it.
  var AUTO_W = {};
  function rowRight(c, cells) {
    var g = c.geo, right = g.x + g.w, chain = [], end = right;
    var row = cells.filter(function (o) { return o !== c && o.vertex && o.parent === c.parent && o.geo && !o.geo.relative && !o.hidden && Math.abs(o.geo.y - g.y) < 2 && Math.abs(o.geo.h - g.h) < 2; });
    row.filter(function (o) { return o.geo.x >= right - 2; }).sort(function (a, b) { return a.geo.x - b.geo.x; }).forEach(function (o) { if (o.geo.x - end <= 16) { chain.push(o); end = Math.max(end, o.geo.x + o.geo.w); } });
    return { row: row, chain: chain, end: end };
  }
  function fitWide(c) {
    var g = c.geo, st = c.style, sp = parseFloat(st.spacing); if (!isFinite(sp)) sp = 2;
    var pads = 2 * sp + (parseFloat(st.spacingLeft) || 0) + (parseFloat(st.spacingRight) || 0), par = cellById(c.parent);
    var one = function (v) { try { return Math.ceil(MX.measureLabel(v, st, 4000).w); } catch (e) { return 0; } };
    var A = AUTO_W[c.id];
    if (!A || A.last !== g.w) { // the first time, or resized by hand since
      var v0 = RT_V0[c.id] === undefined ? c.value : RT_V0[c.id], t0 = one(v0);
      A = AUTO_W[c.id] = { w: g.w, last: g.w, slack: g.w - pads - t0, para: false };
      A.para = A.slack < -2 || !par || !par.vertex; // text that ran over several lines keeps its width and grows down
      A.snug = A.slack < 48 && st.fillColor !== 'none';
    }
    if (A.para) return;
    var need = one(c.value) + pads, disc = Math.abs(A.w - g.h) < 2, w = A.snug && !disc ? need + Math.max(A.slack, 2) : Math.max(A.w, need + 3);
    w = Math.round(Math.max(w, 20));
    var dw = w - g.w; if (!dw) return;
    var cells = page().cells, right = g.x + g.w;
    // an open tab stands alone above the row of closed tabs: the row counts
    var same = function (o, k, x, wd) { return k !== o && k.style.sfdSame === o.style.sfdSame && k.geo && k.geo.x === x && k.geo.w === wd && Math.abs(k.geo.y - o.geo.y) < 3; };
    var src = c, look = function (c) { return rowRight(c, cells); };
    if (st.sfdSame) cells.forEach(function (k) { if (same(c, k, g.x, g.w) && look(k).chain.length > look(src).chain.length) src = k; });
    if (src !== c) { c = src; g = c.geo; st = c.style; par = cellById(c.parent); }
    var R = look(c), row = R.row, chain = R.chain, end = R.end;
    var bar = par.geo && par.style.rounded === '1' && Math.abs(par.geo.h - g.h) < 2 && Math.abs(par.geo.w - end) < 3;
    var ch = [], put = function (o, x, wd) { ch.push([o, o.geo.x, o.geo.w, x, wd]); };
    if (bar) { put(c, g.x, w); chain.forEach(function (o) { put(o, o.geo.x + dw, o.geo.w); }); par.geo.x -= dw; par.geo.w += dw; }
    else if (chain.length) { if (end + dw > par.geo.w) return; put(c, g.x, w); chain.forEach(function (o) { put(o, o.geo.x + dw, o.geo.w); }); }
    else if (st.align === 'right' || par.geo.w - right <= 30) {
      var x = Math.max(4, g.x - dw), lf = row.filter(function (o) { return o.geo.x < g.x && g.x - (o.geo.x + o.geo.w) >= -1 && g.x - (o.geo.x + o.geo.w) <= 16; })[0];
      put(c, x, right - x); if (lf && lf.geo.w - dw > 80) put(lf, lf.geo.x, lf.geo.w - dw);
    } else { var rx = disc ? g.x - Math.round(dw / 2) : g.x; put(c, rx, Math.min(w, par.geo.w - rx - 4)); }
    var done = {}, set = function (o, q) {
      if (done[o.id]) return; done[o.id] = 1;
      var y0 = o.geo.y, y1 = y0 + o.geo.h;
      // what lies on it as a separate cell (an underline, a cross) goes with it
      cells.forEach(function (k) {
        if (k === o || done[k.id] || !k.vertex || k.parent !== o.parent || !k.geo || k.geo.h >= o.geo.h || k.geo.y < y0 - 1 || k.geo.y + k.geo.h > y1 + 4 || k.geo.x < q[1] - 1 || k.geo.x + k.geo.w > q[1] + q[2] + 1) return;
        done[k.id] = 1;
        if (k.geo.w === q[2]) { k.geo.x = q[3]; k.geo.w = q[4]; } else k.geo.x += (k.geo.x - q[1] > q[2] / 2 ? q[3] + q[4] - q[1] - q[2] : q[3] - q[1]);
      });
      cells.forEach(function (k) { if (k.parent === o.id && k.geo && k.geo.h <= 3 && k.geo.w === q[2]) k.geo.w = q[4]; });
      o.geo.x = q[3]; o.geo.w = q[4];
    };
    ch.forEach(function (q) {
      var o = q[0];
      if (o.style.sfdSame) cells.forEach(function (k) { if (same(o, k, q[1], q[2])) { if (o === c) AUTO_W[k.id] = Object.assign({}, A, { last: q[4] }); set(k, q); } });
      set(o, q);
    });
    A.last = g.w; if (src === c) AUTO_W[c.id] = A;
  }
  // A box whose text no longer fits (more lines, bigger text, space added) grows at the bottom and makes room below,
  // and the boxes beside it in its row grow with it; when the text gets shorter they all go back, never below where they began.
  // A box became d taller: what stood in its middle stays in the middle, what stood at its foot stays at the foot.
  function keepPlace(o, d) {
    if (isTbl(o) || isSec(o) || !plain(o.value) || o.style.verticalAlign === 'top') return;
    var h0 = o.geo.h - d - bandOf(o), ico = iconOf(o), go = function (y, h) { return Math.abs(y + h / 2 - h0 / 2) < 5 ? y + d / 2 : y + h / 2 > h0 / 2 ? y + d : y; };
    page().cells.forEach(function (k) { if (k !== ico && k.vertex && k.parent === o.id && k.geo && !k.geo.relative && !isTextPart(k)) k.geo.y = go(k.geo.y, k.geo.h); });
    if (!ico) return;
    if (o.style.sfdIcoBase) { var b = o.style.sfdIcoBase.split(','); b[1] = go(+b[1], ico.geo.h); o.style.sfdIcoBase = b.join(','); }
    var p = iconPos(o); if (p === 'default' || p === 'hidden') ico.geo.y = go(ico.geo.y, ico.geo.h); else placeIcon(o, p);
  }
  // A row became dy taller: the page opens by dy at the foot of that row, all the way across. What is below moves down, zones, side bars
  // and boxes that span the row grow, what stood on its middle stays on it, and the bends of connectors follow, so rows stay level and straight
  // lines stay straight. Not for a page whose boxes do not line up at that height (false: only what is under the row moves, see makeRoom).
  function topOf(c) { var y = 0; while (c && c.vertex && c.geo) { y += c.geo.y; c = cellById(c.parent); } return y; }
  function treePage() { return page().cells.some(function (c) { return c.style && c.style.sfdTree; }); }
  // cards at the same height in other zones: they keep one height with the row
  function farMates(c, row) {
    if (isMock(c) || treePage()) return [];
    var y = topOf(c), base = baseH;
    return page().cells.filter(function (o) {
      return o.vertex && o.parent !== c.parent && row.indexOf(o) < 0 && o.geo && !o.geo.relative && plain(o.value) && Math.abs(base(o) - base(c)) <= 3 && Math.abs(o.geo.h - c.geo.h) <= 3 && !isTextPart(o) && !isBadge(o) && !isTbl(o) && !isSec(o) && !isZone(o) && !inHeader(o) && !keyOf(o) &&
        !o.style.sfdLabelOf && o.style.sfdHeader === undefined && o.style.shape !== 'image' && !('ellipse' in o.style) && !('rhombus' in o.style) && Math.abs(topOf(o) - y) <= 3;
    });
  }
  function openRow(row, dy) {
    var cells = page().cells;
    if (isMock(row[0]) || treePage()) return false;
    var top = topOf(row[0]), Y = top + row[0].geo.h, mid = (top + Y) / 2, own = {}, up = {}, todo = [], ok = true;
    row.forEach(function (o) { own[o.id] = 1; for (var p = cellById(o.parent); p && p.vertex; p = cellById(p.parent)) up[p.id] = 1; });
    var by = {}; cells.forEach(function (c) { (by[c.parent] = by[c.parent] || []).push(c); });
    var walk = function (id, off) {
      (by[id] || []).forEach(function (c) {
        var g = c.geo; if (!c.vertex && !c.edge) { walk(c.id, off); return; } if (!g) return;
        if (c.edge) { (g.points || []).concat(g.sourcePoint || [], g.targetPoint || []).forEach(function (q) { var a = off + q.y, d = a >= Y - 2 ? dy : Math.abs(a - mid) <= 3 ? dy / 2 : 0; if (d) todo.push(function () { q.y += d; }); }); return; }
        if (g.relative || own[c.id]) return;
        var t = off + g.y, b = t + g.h, move = function (d) { todo.push(function () { g.y += d; }); };
        if (t >= Y - 2) move(dy);
        else if (b <= top + 2) return;
        else if (up[c.id] || t <= top + 3 && b >= Y - 2 && c.style.shape !== 'image' && !('ellipse' in c.style)) { var z = up[c.id] || isZone(c); todo.push(function () { if (!z && plain(c.value)) { wantH(c); setOver(c, g.h + dy, baseH(c) - AUTO_H[c.id].h + dy); } g.h += dy; if (!z) keepPlace(c, dy); }); if (z) walk(c.id, t); }
        else if (Math.abs((t + b) / 2 - mid) <= 4) move(dy / 2);
        else if (b > Y + 2 && !c.style.sfdLabelOf) ok = false;
      });
    };
    cells.forEach(function (c) { if (!c.parent || !cellById(c.parent)) by.top = (by.top || []).concat(c); }); walk('top', 0);
    if (!ok) return false;
    todo.forEach(function (f) { f(); });
    return true;
  }
  // The End of a flow is as wide as its text, up to the width of a step (sfdHug), and stays centred under its connector.
  function fitHug(c) {
    var g = c.geo, st = c.style, t = 0; wantH(c);
    try { t = MX.measureLabel(c.value, st, 4000).w; } catch (e) { return; }
    var w = Math.min(+st.sfdHug, Math.ceil((t + (parseFloat(st.spacingLeft) || 0) + 16) / 20) * 20);
    g.x += (g.w - w) / 2; g.w = w;
  }
  function fitText(c) { growText(c); hubFit(c); }
  function growText(c) {
    if (isPill(c)) { fitPill(c); return; }
    if (!c || !c.vertex || !c.geo || c.geo.relative || !c.value || c.style.sfdHeader !== undefined || c.style.part === '1' || isZone(c)) return; // a zone's height follows its contents (zoneFit)
    if (isMock(c)) fitWide(c); else if (+c.style.sfdHug) fitHug(c);
    var near = isMock(c) ? [c] : rowMates(c), row = near.concat(farMates(c, near)), H, open = false, ls = null, moved = {}, high = function (o) { H = Math.max(H, wantH(o)); };
    var even = function () { return row.every(function (o) { return Math.abs(H - o.geo.h) < 1; }); };
    H = 0; row.forEach(high); if (even()) return;
    ls = labelSnap(); var d0 = H - row[0].geo.h;
    open = row.every(function (o) { return Math.abs(H - o.geo.h - d0) < 1; }) && openRow(row, d0);
    if (!open && row.length > near.length) { row = near; H = 0; row.forEach(high); if (even()) return; d0 = H - row[0].geo.h; open = row.every(function (o) { return Math.abs(H - o.geo.h - d0) < 1; }) && openRow(row, d0); }
    var grow = row.map(function (o) { var d = H - o.geo.h, A = AUTO_H[o.id]; if (A && A.over) setOver(o, H, baseH(o) - A.h); o.geo.h = H; if (d && !isMock(o)) keepPlace(o, d); return [o, d]; });
    grow.forEach(function (x) { moved[x[0].id] = 1; });
    if (!open) grow.forEach(function (x) { if (Math.abs(x[1]) >= 1) { delete moved[x[0].id]; makeRoom(x[0], x[1], moved); } });
    labelFix(ls);
  }
  function richFrom(c) { return c.style.html === '1' ? cleanRich(c.value) : esc(c.value || '').replace(/\n/g, '<br>'); }
  var rtRange = null;
  function bindRich() {
    var boxes = inspector.querySelectorAll('.rt-box'); if (!boxes.length) return;
    var once = false, box = boxes[0];
    if (RT_M) { var ti0 = RT_M.boxes.map(function (b) { return b.kind; }).indexOf('title'); if (ti0 > 0) box = boxes[ti0]; }
    var saveBox = function (bx) {
      var j = +bx.getAttribute('data-rt-i'), v = cleanRich(bx.innerHTML);
      if (RT_M && RT_M.boxes[j]) { if (v === RT_M.boxes[j].cur) return; if (!once) { pushUndo(); once = true; } if (RT_M.hdr) hdrWrite(RT_M, j, bx); else tmWrite(RT_M, j, v); softRender(); return; }
      var t = RT_TARGETS[j] || []; if (!once) { pushUndo(); once = true; } t.forEach(function (c) { c.value = v; c.style.html = '1'; fitText(c); }); softRender();
    };
    var save = function () { saveBox(box); };
    var keep = function () { var sel = window.getSelection(); if (sel.rangeCount && box.contains(sel.anchorNode)) rtRange = sel.getRangeAt(0).cloneRange(); };
    var restore = function () { box.focus(); if (rtRange && box.contains(rtRange.startContainer)) { var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rtRange); } };
    var exec = function (cmd, val) { try { document.execCommand('styleWithCSS', false, false); } catch (e) { /* older engines */ } document.execCommand(cmd, false, val); };
    // a font tag from execCommand('fontSize') uses the 1-7 scale: turn it into a pixel size
    var fixSize = function (px) { box.querySelectorAll('font[size="7"]').forEach(function (el) { el.removeAttribute('size'); el.style.fontSize = px + 'px'; }); };
    Array.prototype.forEach.call(boxes, function (bx) { if ((RT_TARGETS[+bx.getAttribute('data-rt-i')] || [])[0] && ((RT_TARGETS[+bx.getAttribute('data-rt-i')][0].style.align) || 'center') === 'left') rtHang(bx); });
    Array.prototype.forEach.call(boxes, function (bx) {
      var use = function () { if (box !== bx) { box = bx; rtRange = null; } };
      bx.addEventListener('focus', use);
      bx.addEventListener('input', function () { use(); saveBox(bx); });
      bx.addEventListener('keyup', function () { use(); keep(); }); bx.addEventListener('mouseup', function () { use(); keep(); }); bx.addEventListener('blur', keep);
      bx.addEventListener('keydown', function (e) {
        use();
        if (e.key === 'Enter') {
          e.preventDefault();
          var ln = rtLinesInSel(bx, rtLines(bx))[0], mk = ln && (ln.bul ? '\u2022 ' : ln.num ? '1. ' : '');
          if (mk && !ln.text.replace(/^\s*(\u2022\s*|\d+[.)]\s+)/, '').trim()) { rtStrip(ln); rtRenumber(bx); saveBox(bx); rtState(); return; } // empty item: the list ends here
          if (!document.execCommand('insertLineBreak')) exec('insertHTML', '<br><br>');
          if (mk) { document.execCommand('insertText', false, mk); rtRenumber(bx); }
          saveBox(bx); rtState();
        }
        var mod = e.ctrlKey || e.metaKey;
        if (mod && /^[biu]$/i.test(e.key)) { e.preventDefault(); exec({ b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()]); saveBox(bx); }
      });
      bx.addEventListener('paste', function (e) { e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text/plain'); exec('insertText', t); });
    });
    inspector.querySelectorAll('[data-rt]').forEach(function (b) {
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        restore();
        var k = b.getAttribute('data-rt');
        if (k === 'mono') exec('fontName', 'JetBrains Mono');
        else if (k === 'clear') exec('removeFormat');
        else if (k === 'ul' || k === 'ol') rtList(box, k);
        else exec(k);
        keep(); save(); rtState();
      });
    });
    inspector.querySelectorAll('[data-align]').forEach(function (b) {
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        var i = +box.getAttribute('data-rt-i'), v = b.getAttribute('data-align'), t = RT_TARGETS[i] || [];
        // alignment applies to the whole shape: every text box in it
        var all = RT_TARGETS.reduce(function (a, x) { return a.concat(x); }, []); void t;
        pushUndo();
        all.forEach(function (c) {
          if (v === 'center') delete c.style.align; else c.style.align = v;
          // in a pill, an icon set beside, above or below the text follows it, and the text keeps clear of an icon at the end
          var p = iconPos(c); if (iconOf(c) && plain(c.value) && /^(left|right|above|below)$/.test(p)) placeIcon(c, p); else pillGap(c);
        });
        inspector.querySelectorAll('.rt-box').forEach(function (bx) { var tt = RT_TARGETS[+bx.getAttribute('data-rt-i')] || []; if (tt[0]) bx.style.textAlign = tt[0].style.align || 'center'; });
        alignState(i); softRender();
      });
    });
    alignState(0);
    var vState = function () { var i = +box.getAttribute('data-rt-i') || 0, cur = vNow(RT_CARD, RT_TARGETS[i]); inspector.querySelectorAll('[data-valign]').forEach(function (b) { var on = b.getAttribute('data-valign') === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); };
    vState();
    inspector.querySelectorAll('[data-valign]').forEach(function (b) {
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        var i = +box.getAttribute('data-rt-i') || 0, v = b.getAttribute('data-valign');
        pushUndo();
        if (RT_CARD) setV(RT_CARD, null, v);
        else setV(null, RT_TARGETS.reduce(function (a, x) { return a.concat(x); }, []), v);
        vState(); softRender();
      });
    });
    // Space before / after. The lines the caret or selection is on are found ONCE (when the caret moves or the row
    // opens) and remembered, so every later change (typing, the arrows, Before then After) goes to those same lines.
    // They are wrapped in one block that carries margin-top / margin-bottom; 0 and 0 unwraps them again.
    var isBr = function (n) { return n && n.nodeType === 1 && n.tagName === 'BR'; };
    var isBlock = function (n) { return n && n.nodeType === 1 && /^(DIV|P|UL|OL)$/.test(n.tagName); };
    var spaceT = null; // { box, el } an existing block, or { box, a, z } the first and last node of the lines
    var findLines = function () {
      var sel = window.getSelection(); if (!sel.rangeCount) return null;
      var bx = null; Array.prototype.forEach.call(boxes, function (b) { if (b.contains(sel.anchorNode)) bx = b; }); if (!bx) return null;
      var top = function (n) { while (n && n.parentNode !== bx) n = n.parentNode; return n; };
      var r = sel.getRangeAt(0);
      var at = function (c, o, end) { if (c === bx) return bx.childNodes[end ? o - 1 : o] || (end ? bx.firstChild : bx.lastChild); return top(c); };
      var a = at(r.startContainer, r.startOffset, false), z = r.collapsed ? a : at(r.endContainer, r.endOffset, true);
      if (!a) return null; if (!z) z = a;
      // a selection that runs to the very start of the next line (a triple-click) stops at the end of this one
      if (!r.collapsed && z !== a && r.endOffset === 0 && r.endContainer !== bx) {
        var zz = z, first = true, n = r.endContainer; while (n && n !== zz) { if (n.previousSibling) { first = false; break; } n = n.parentNode; }
        if (first && (isBr(zz.previousSibling) || isBlock(zz.previousSibling))) z = isBr(zz.previousSibling) ? zz.previousSibling : zz.previousSibling;
      }
      if (isBr(z) && z !== a) z = z.previousSibling;
      if (isBr(a) && a !== z) a = a.nextSibling;
      // already a spaced block: use it as it is
      if (isBlock(a) && (a === z || a.contains(z))) return { box: bx, el: a };
      if (isBlock(z) && z !== a) z = z.previousSibling || a;
      while (a.previousSibling && !isBr(a.previousSibling) && !isBlock(a.previousSibling)) a = a.previousSibling;
      while (z.nextSibling && !isBr(z.nextSibling) && !isBlock(z.nextSibling)) z = z.nextSibling;
      return { box: bx, a: a, z: z };
    };
    var wrapLines = function (t) {
      if (t.el && t.box.contains(t.el)) return t.el;
      if (!t.a || !t.box.contains(t.a) || !t.box.contains(t.z)) return null;
      var d = document.createElement('div'); t.box.insertBefore(d, t.a);
      var n = t.a; while (n) { var nx = n.nextSibling; d.appendChild(n); if (n === t.z) break; n = nx; }
      if (isBr(d.nextSibling)) d.parentNode.removeChild(d.nextSibling);
      t.el = d; return d;
    };
    var unwrap = function (t) {
      var d = t.el; if (!d || !d.parentNode) return;
      var first = d.firstChild, last = d.lastChild, after = d.nextSibling;
      while (d.firstChild) d.parentNode.insertBefore(d.firstChild, d);
      if (after && !isBlock(after)) d.parentNode.insertBefore(document.createElement('br'), d);
      d.parentNode.removeChild(d);
      t.el = null; t.a = first; t.z = last;
    };
    var spaceRow = $('#rt-spacerow'), spaceBtn = $('#rt-space'), sb = $('#rt-sb'), sa = $('#rt-sa');
    var spaceShow = function () {
      spaceT = findLines();
      var d = spaceT && spaceT.el;
      sb.value = d ? Math.round(parseFloat(d.style.marginTop) || 0) : 0;
      sa.value = d ? Math.round(parseFloat(d.style.marginBottom) || 0) : 0;
      var lab = inspector.querySelector('.rs-on'); if (lab) lab.textContent = spaceT ? (spaceT.el ? 'Spaced lines' : 'This line') : 'Click a line first';
    };
    if (spaceBtn) {
      spaceBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      spaceBtn.addEventListener('click', function () { var open = spaceRow.hidden; spaceRow.hidden = !open; spaceBtn.classList.toggle('on', open); spaceBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) { restore(); spaceShow(); } });
      var apply = function () {
        if (!spaceT) { toast('Click into a line of text first, then set the space'); return; }
        var b4 = Math.max(0, Math.round(+sb.value || 0)), af = Math.max(0, Math.round(+sa.value || 0));
        if (!b4 && !af) { unwrap(spaceT); }
        else {
          var d = wrapLines(spaceT); if (!d) { toast('Click into a line of text first, then set the space'); return; }
          d.style.marginTop = b4 ? b4 + 'px' : ''; d.style.marginBottom = af ? af + 'px' : '';
        }
        box = spaceT.box; saveBox(spaceT.box);
      };
      [sb, sa].forEach(function (inp) { inp.addEventListener('input', apply); inp.addEventListener('change', apply); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); apply(); } }); });
      Array.prototype.forEach.call(boxes, function (bx) { ['keyup', 'mouseup'].forEach(function (ev) { bx.addEventListener(ev, function () { if (!spaceRow.hidden) spaceShow(); }); }); });
    }
    Array.prototype.forEach.call(boxes, function (bx) { bx.addEventListener('focus', function () { alignState(+bx.getAttribute('data-rt-i')); }); });
    var rst = $('#rt-reset'); if (rst) rst.onclick = function () { var cs = Array.from(S.sel).map(cellById).filter(Boolean); if (cs.length === 1) resetText(RT_CARD ? cs[0] : RT_TARGETS[0][0]); };
    var applySize = function (px) {
      if (!(px > 0)) return;
      restore();
      var sel = window.getSelection(), none = !sel.rangeCount || sel.getRangeAt(0).collapsed || !box.contains(sel.anchorNode);
      if (none) {
        // nothing selected: the whole box takes the size (its own size, and any sizes set inside it)
        if (!once) { pushUndo(); once = true; }
        // the focused box only. When its lines share one text cell with the other boxes, the size is written around the lines, not on the cell
        var shared = RT_M && RT_M.srcs.length === 1 && RT_M.boxes.length > 1;
        if (!shared) (RT_TARGETS[+box.getAttribute('data-rt-i')] || []).forEach(function (c) { c.style.fontSize = String(px); });
        box.querySelectorAll('[style*="font-size"]').forEach(function (el) { el.style.fontSize = ''; }); box.querySelectorAll('font[size]').forEach(function (el) { el.removeAttribute('size'); });
        if (shared) box.innerHTML = '<font style="font-size:' + px + 'px">' + box.innerHTML + '</font>';
        saveBox(box);
        softRender(); rtSizeShow(); return;
      }
      exec('fontSize', '7'); fixSize(px); keep(); save(); rtSizeShow();
    };
    var sbtn = $('#rt-sizebtn'), spop = $('#rt-sizepop'), sin = $('#rt-sizein');
    if (sbtn) {
      var sClose = function () { spop.hidden = true; sbtn.setAttribute('aria-expanded', 'false'); };
      // the menu keeps the text selection: nothing in it takes focus on mousedown except the custom box
      sbtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      sbtn.addEventListener('click', function () {
        var open = spop.hidden; if (!open) { sClose(); return; }
        keep(); var cur = rtSizeAt(); sin.value = cur || '';
        spop.querySelectorAll('[data-size]').forEach(function (o) { var on = +o.getAttribute('data-size') === cur; o.classList.toggle('on', on); o.setAttribute('aria-selected', on ? 'true' : 'false'); });
        spop.hidden = false; sbtn.setAttribute('aria-expanded', 'true');
        var on = spop.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
      });
      spop.querySelectorAll('[data-size]').forEach(function (o) {
        o.addEventListener('mousedown', function (e) { e.preventDefault(); });
        o.addEventListener('click', function () { sClose(); applySize(+o.getAttribute('data-size')); });
      });
      sin.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var v = Math.round(+sin.value); sClose(); applySize(v); } if (e.key === 'Escape') sClose(); });
      document.addEventListener('mousedown', function (e) { if (!spop.hidden && !e.target.closest('#rt-sizewrap')) sClose(); }, true);
      spop.addEventListener('keydown', function (e) { if (e.key === 'Escape') { sClose(); sbtn.focus(); } });
    }
    rtSizeShow();
    var col = $('#rt-color'); if (col) col.addEventListener('input', function () { var sw = inspector.querySelector('.rt-swatch'); if (sw) sw.style.background = col.value; restore(); exec('foreColor', col.value); keep(); save(); });
    inspector.querySelectorAll('.cswatch input').forEach(function (inp) { inp.addEventListener('input', function () {
      var row = inp.closest('.crow'); if (!row) return;
      var ch = row.querySelector('.chip'); if (ch) ch.style.background = inp.value;
      inp.parentNode.classList.remove('none');
      var hx = row.querySelector('.chex'); if (hx) { hx.value = inp.value; hx.placeholder = '#rrggbb'; hx.classList.remove('bad'); }
      var nb = row.querySelector('.cnone'); if (nb) { nb.classList.remove('on'); nb.setAttribute('aria-pressed', 'false'); }
    }); });
    inspector.querySelectorAll('.cp input').forEach(function (inp) { inp.addEventListener('input', function () { var ch = inp.parentNode.querySelector('.chip'); if (ch) ch.style.background = inp.value; inp.parentNode.title = inp.parentNode.textContent.trim() + ' ' + inp.value; }); });
    Array.prototype.forEach.call(boxes, function (bx) { bx.addEventListener('keyup', rtState); bx.addEventListener('mouseup', rtState); bx.addEventListener('focus', rtState); });
  }

  var softT = null;
  // draws the page again and leaves the panel alone, so that typing in it goes on
  function redraw() { dotSync(); var r = MX.renderSvg(page(), { theme: S.theme, background: 'transparent', padding: 0 }); S.last = r; stage.innerHTML = r.svg; svg = stage.firstElementChild; svg.removeAttribute('width'); svg.removeAttribute('height'); var ov = document.createElementNS('http://www.w3.org/2000/svg', 'g'); ov.setAttribute('id', 'ov'); svg.appendChild(ov); applyView(); drawOverlay(); applyHighlight(); }
  function softRender() { clearTimeout(softT); softT = setTimeout(function () { redraw(); $('#st-dirty').textContent = 'Unsaved edits: Export, then Save HTML or Download .drawio'; $('#st-dirty').className = 'dirty'; $('#undo').disabled = false; }, 60); }

  /* ---------------------------------------------------------- editing -- */
  function topSelected() {
    var ids = Array.from(S.sel);
    return ids.filter(function (id) { var c = cellById(id), guard = 0; while (c && c.parent && guard++ < 30) { if (S.sel.has(c.parent)) return false; c = cellById(c.parent); } return true; }).map(cellById).filter(Boolean);
  }
  // The Text colour covers every line of a box: inline colours (a grey body line) give way to it.
  function setInk(c, v) {
    [c].concat(page().cells.filter(function (k) { return k.parent === c.id && k.vertex && !isBadge(k) && isTextPart(k) && (!k.style.fillColor || k.style.fillColor === 'none'); })).forEach(function (k) {
      k.style.fontColor = v;
      if (k.value) k.value = String(k.value).replace(/(<font\b[^>]*?)\scolor=("[^"]*"|'[^']*'|[^\s>]+)/gi, '$1').replace(/([";]\s*)color\s*:[^;"]*;?/gi, '$1');
    });
  }
  /* --------------------------------------------------------- swimlanes -- */
  // Boxes marked sfdLane that sit back to back; only the outer corners of a stack are round.
  function isLane(c) { return !!(c && c.vertex && c.geo && c.style.sfdLane === '1'); }
  function near(a, b) { return Math.abs(a - b) < 1.5; }
  function laneSides(l) {
    var g = l.geo, s = {};
    page().cells.forEach(function (o) {
      if (o === l || !isLane(o) || o.parent !== l.parent) return;
      var q = o.geo;
      if (near(q.x, g.x) && near(q.w, g.w)) { if (near(q.y + q.h, g.y)) s.t = o; if (near(g.y + g.h, q.y)) s.b = o; }
      if (near(q.y, g.y) && near(q.h, g.h)) { if (near(q.x + q.w, g.x)) s.l = o; if (near(g.x + g.w, q.x)) s.r = o; }
    });
    return s;
  }
  function relane() {
    page().cells.filter(isLane).forEach(function (l) {
      var s = laneSides(l), rs = [!(s.t || s.l), !(s.t || s.r), !(s.b || s.r), !(s.b || s.l)].map(function (on) { return on ? 10 : 0; }).join(',');
      if (rs === '0,0,0,0') delete l.style.sfdRadii; else l.style.sfdRadii = rs;
      l.style.rounded = '0'; delete l.style.arcSize; delete l.style.absoluteArcSize;
    });
  }
  // what is drawn on a lane without being its child (journey cells): it moves and goes with the lane
  function inLane(l) {
    var g = l.geo, has = function (x, y) { return x >= g.x - 1 && y >= g.y - 1 && x <= g.x + g.w + 1 && y <= g.y + g.h + 1; };
    return page().cells.filter(function (o) {
      var q = o.geo;
      if (o === l || !q || isLane(o) || o.parent !== l.parent) return false;
      if (o.vertex) return !q.relative && has(q.x, q.y) && has(q.x + q.w, q.y + q.h);
      return !!(o.edge && !o.source && !o.target && q.sourcePoint && q.targetPoint && has(q.sourcePoint.x, q.sourcePoint.y) && has(q.targetPoint.x, q.targetPoint.y));
    });
  }
  function shiftBelow(parent, x, w, y, dy, skip) {
    page().cells.forEach(function (o) {
      var g = o.geo;
      if (o === skip || !g || o.style.sfdHeader === 'top') return;
      if (o.edge) [].concat(g.points || [], g.sourcePoint || [], g.targetPoint || []).forEach(function (q) { if (q.y >= y - 1) q.y += dy; });
      else if (o.vertex && o.parent === parent && !g.relative && g.y >= y - 1 && g.x < x + w - 1 && x < g.x + g.w - 1) g.y += dy;
    });
  }
  function laneResized(l, g0) {
    var g = l.geo, up = g.y - g0.y, down = g.y + g.h - g0.y - g0.h;
    page().cells.forEach(function (o) {
      if (o === l || !isLane(o) || o.parent !== l.parent || !near(o.geo.x, g0.x) || !near(o.geo.w, g0.w)) return;
      if (up && near(o.geo.y + o.geo.h, g0.y)) o.geo.h += up; // the lane above follows the top edge
      o.geo.x = g.x; o.geo.w = g.w;
    });
    if (down) shiftBelow(l.parent, g.x, g.w, g0.y + g0.h, down, l);
    relane();
  }
  // A new lane goes under the selected lane (else under the last one); lanes set side by side get it on the right.
  // a lane is background: a faint tint and a light 1px border of the colour (as the builder draws it)
  function softLane(c, hue) {
    var mix = function (t) { return '#' + [1, 3, 5].map(function (i) { return ('0' + Math.round(255 - (255 - parseInt(hue.substr(i, 2), 16)) * t).toString(16)).slice(-2); }).join(''); };
    c.style.fillColor = mix(0.025); c.style.strokeColor = mix(0.3); c.style.strokeWidth = '1';
  }
  function addLane() {
    pushUndo();
    var p = page(), sel = S.sel.size === 1 ? cellById(Array.from(S.sel)[0]) : null;
    var ref = isLane(sel) ? sel : p.cells.filter(isLane).sort(function (a, b) { return b.geo.y + b.geo.h - a.geo.y - a.geo.h || b.geo.x - a.geo.x; })[0];
    var c = { id: newId('lane'), value: '<b>New lane</b>', vertex: true, parent: '1', connectable: '0' };
    if (ref) {
      var g = ref.geo, s = laneSides(ref), across = !!(s.l || s.r) && !(s.t || s.b), hh = across ? g.h : Math.min(g.h, 160);
      c.parent = ref.parent; c.style = Object.assign({}, ref.style);
      if (iconOf(ref)) c.style.spacingLeft = '14';
      if (!across) shiftBelow(ref.parent, g.x, g.w, g.y + g.h, hh);
      c.geo = across ? { x: g.x + g.w, y: g.y, w: g.w, h: g.h, relative: false } : { x: g.x, y: g.y + g.h, w: g.w, h: hh, relative: false };
      p.cells.splice(p.cells.indexOf(ref) + 1, 0, c);
    } else {
      var cx = Math.round((S.view.x + stage.clientWidth / S.view.k / 2) / 10) * 10, cy = Math.round((S.view.y + stage.clientHeight / S.view.k / 2) / 10) * 10;
      c.style = { html: '1', whiteSpace: 'wrap', fontFamily: 'Inter', fontColor: '#032d60', fontSize: '13', strokeWidth: '1', fillColor: '#f9fcfe', strokeColor: '#b3d6f2', align: 'left', verticalAlign: 'top', spacingLeft: '14', spacingTop: '9', container: '1', collapsible: '0', sfdLane: '1' };
      c.geo = { x: cx - 360, y: cy - 70, w: 720, h: 140, relative: false };
      var at = 0; for (var i = 0; i < p.cells.length; i++) if (!p.cells[i].vertex && !p.cells[i].edge) at = i + 1;
      p.cells.splice(at, 0, c);
    }
    relane(); S.sel = new Set([c.id]); render();
  }
  function removeSelected(row) {
    if (!S.sel.size) return;
    pushUndo();
    var only = S.sel.size === 1 && cellById(Array.from(S.sel)[0]), hole = only && isImgCell(only) && !isPic(only) && only.geo ? { r: copyOf(only.geo), p: only.parent } : null, tile = hole && only.style.part !== '1' && cellById(only.parent);
    if (tile && tile.geo && !plain(tile.value) && !isLane(tile) && tile.geo.w <= hole.r.w * 2.2 && tile.geo.h <= hole.r.h * 2.2 && descendants(tile.id).length === 1) { hole = { r: copyOf(tile.geo), p: tile.parent }; S.sel.add(tile.id); } // the coloured tile goes with its picture
    if (hole && !(row && row.style)) row = page().cells.filter(function (l) { return laneIcon(l) === only; })[0];
    var gone = new Set();
    S.sel.forEach(function (id) { gone.add(id); descendants(id).forEach(function (c) { gone.add(c.id); }); });
    var p = page(), lanes = topSelected().filter(isLane).sort(function (a, b) { return b.geo.y - a.geo.y; });
    var closing = lanes.filter(function (l) { var s = laneSides(l); return s.t || s.b; });
    lanes.forEach(function (l) { inLane(l).forEach(function (o) { gone.add(o.id); descendants(o.id).forEach(function (c) { gone.add(c.id); }); }); });
    p.cells.forEach(function (c) { if (c.edge && ((c.source && gone.has(c.source)) || (c.target && gone.has(c.target)))) { gone.add(c.id); descendants(c.id).forEach(function (k) { gone.add(k.id); }); } });
    p.cells = p.cells.filter(function (c) { return !gone.has(c.id) && !(c.edge && gone.has(c.style.sfdOf)); }); dropCells([]); if (hole) closeGap(hole.r, hole.p, row);
    closing.forEach(function (l) { var g = l.geo; shiftBelow(l.parent, g.x, g.w, g.y + g.h, -g.h); });
    if (lanes.length) relane();
    S.sel.clear(); render();
  }
  function duplicate() {
    var tops = topSelected().filter(function (c) { return !isPill(c); }).filter(function (c) { return c.vertex || (c.edge && !c.source && !c.target); });
    if (!tops.length) return;
    pushUndo();
    var p = page(), fresh = [];
    tops.forEach(function (c) {
      var map = new Map(), group = [c].concat(descendants(c.id));
      group.forEach(function (g) { map.set(g.id, newId('dup')); });
      group.forEach(function (g) {
        var n = JSON.parse(JSON.stringify(g)); n.id = map.get(g.id);
        if (map.has(n.parent)) n.parent = map.get(n.parent);
        if (g === c && isLane(c)) { shiftBelow(c.parent, c.geo.x, c.geo.w, c.geo.y + c.geo.h, c.geo.h); n.geo.y += c.geo.h; }
        else if (g === c && n.geo) { n.geo.x += 20; n.geo.y += 20; if (n.geo.points) n.geo.points.forEach(function (q) { q.x += 20; q.y += 20; }); if (n.geo.sourcePoint) { n.geo.sourcePoint.x += 20; n.geo.sourcePoint.y += 20; } if (n.geo.targetPoint) { n.geo.targetPoint.x += 20; n.geo.targetPoint.y += 20; } }
        p.cells.push(n);
      });
      fresh.push(map.get(c.id));
    });
    if (tops.some(isLane)) relane();
    S.sel = new Set(fresh); render();
  }
  function arrange(front) {
    var tops = topSelected(); if (!tops.length) return;
    pushUndo();
    var p = page();
    tops.forEach(function (c) {
      var group = [c].concat(descendants(c.id)), ids = new Set(group.map(function (g) { return g.id; }));
      var rest = p.cells.filter(function (x) { return !ids.has(x.id); });
      if (front) p.cells = rest.concat(group);
      else { var at = 0; for (var i = 0; i < rest.length; i++) { if (rest[i].id === c.parent || (!rest[i].vertex && !rest[i].edge)) at = i + 1; } p.cells = rest.slice(0, at).concat(group, rest.slice(at)); }
    });
    render();
  }
  function addShape(kind, iconUri) {
    if (kind === 'lane') return addLane();
    pushUndo();
    var w = stage.clientWidth, h = stage.clientHeight;
    var cx = Math.round((S.view.x + w / S.view.k / 2) / 10) * 10, cy = Math.round((S.view.y + h / S.view.k / 2) / 10) * 10;
    var base = { html: '1', whiteSpace: 'wrap', fontFamily: 'Inter', fontColor: '#032d60', fontSize: '13', strokeWidth: '1.5' }; // the house look
    var defs = {
      card: [200, 60, '<b>New card</b>', { rounded: '1', arcSize: '16', absoluteArcSize: '1', fillColor: '#eaf5fe', strokeColor: '#0176d3', align: 'left', verticalAlign: 'middle', spacingLeft: '14', spacingRight: '8' }],
      box: [160, 60, 'Text', { fillColor: '#ffffff', strokeColor: '#969492' }],
      ellipse: [120, 80, 'Text', { ellipse: '', fillColor: '#ffffff', strokeColor: '#032d60' }],
      diamond: [140, 80, 'Decision?', { rhombus: '', fillColor: '#fbf3e0', strokeColor: '#ca8501', fontSize: '12' }],
      pill: [140, 40, '<b>State</b>', { rounded: '1', arcSize: '100', absoluteArcSize: '1', fillColor: '#eaf5fe', strokeColor: '#0176d3' }],
      data: [120, 80, 'Data', { shape: 'cylinder3', size: '12', boundedLbl: '1', fillColor: '#f6f2fb', strokeColor: '#5a1ba9', spacingTop: '14' }],
      note: [180, 80, 'Note', { shape: 'note', size: '14', fillColor: '#fff8dc', strokeColor: '#ca8501', fontSize: '11', align: 'left', spacingLeft: '8' }],
      text: [160, 30, 'Text', { text: '', fillColor: 'none', strokeColor: 'none', align: 'left' }],
      zone: [320, 220, '<b>Zone</b>', { rounded: '1', arcSize: '20', absoluteArcSize: '1', fillColor: '#eaf5fe', strokeColor: '#80bbe9', strokeWidth: '1', align: 'left', verticalAlign: 'top', spacingLeft: '14', spacingTop: '9', container: '1', collapsible: '0' }],
      icon: [48, 48, '', { shape: 'image', html: '1', aspect: 'fixed', imageAspect: '1', image: iconUri }],
    };
    var d = defs[kind] || defs.box;
    var st = kind === 'icon' ? d[3] : Object.assign({}, base, d[3]);
    var c = { id: newId(kind), value: d[2], style: st, vertex: true, parent: '1', geo: { x: cx - d[0] / 2, y: cy - d[1] / 2, w: d[0], h: d[1] } };
    var p = page();
    if (kind === 'zone') { var at = 0; for (var i = 0; i < p.cells.length; i++) if (!p.cells[i].vertex && !p.cells[i].edge) at = i + 1; p.cells.splice(at, 0, c); } else p.cells.push(c);
    // on a swimlane a shape is white, so it stands out from the lane
    if (kind !== 'zone' && st.fillColor && st.fillColor !== 'none' && p.cells.some(function (l) { return isLane(l) && l.parent === '1' && cx > l.geo.x && cx < l.geo.x + l.geo.w && cy > l.geo.y && cy < l.geo.y + l.geo.h; })) st.fillColor = '#ffffff';
    S.sel = new Set([c.id]); render();
  }
  function connect(a, b) {
    if (a === b) return;
    var ra = cellById(a), rb = cellById(b); if (isRow(ra) && isRow(rb)) { if (ra.parent !== rb.parent) connectRows(ra, rb); return; }
    pushUndo();
    var c = { id: newId('edge'), value: '', style: { html: '1', edgeStyle: 'orthogonalEdgeStyle', rounded: '1', arcSize: '16', strokeColor: '#514f4d', strokeWidth: '1.5', endArrow: 'block', endFill: '1', endSize: '6', fontSize: '11', fontColor: '#032d60', labelBackgroundColor: '#ffffff' }, edge: true, parent: '1', source: a, target: b, geo: { x: 0, y: 0, w: 0, h: 0, relative: true } };
    page().cells.push(c);
    S.sel = new Set([c.id]); render();
  }
  function iconChoices() {
    var seen = new Map();
    file.pages.forEach(function (p) { p.cells.forEach(function (c) { if (c.vertex && c.style.image && !seen.has(c.style.image)) seen.set(c.style.image, c.style.image); }); });
    var list = $('#iconlist');
    if (!seen.size) { list.innerHTML = ''; return; }
    var i = 0, h = '<div style="padding:6px 10px 2px;font-size:11px;color:var(--sub)">ICONS USED IN THIS DIAGRAM</div><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:4px 8px 8px">';
    seen.forEach(function (uri) { if (i++ > 35) return; var src = uri.replace(/^(data:image\/[a-z+.-]+),/, '$1;base64,'); h += '<img data-icon="' + (i - 1) + '" src="' + src + '" style="width:28px;height:28px;object-fit:contain;cursor:pointer;border-radius:4px" title="Add icon">'; });
    list.innerHTML = h + '</div>';
    var uris = Array.from(seen.keys());
    list.querySelectorAll('img').forEach(function (img) { img.onclick = function () { addShape('icon', uris[+img.getAttribute('data-icon')]); closeMenus(); }; });
  }
  // The nearest link at or above the pressed cell, within one box: a label or an icon on a button counts as the button.
  function linkAt(id) { for (var c = cellById(id), g = 0; c && g++ < 20; c = cellById(c.parent)) { if (c.link) return c.link; if (c.connectable !== '0' && c.style.part !== '1') return null; } return null; }
  function mockFrame() { return page().cells.find(function (c) { return c.style.sfdMock === '1'; }); }
  function idleText() { return mockFrame() ? 'Mockup: click the tabs, rows and buttons to try the page' : 'Exploring: click a box to see its connections'; }
  function isMock(c) { for (var g = 0; c && g++ < 20; c = cellById(c.parent)) if (c.style.sfdMock === '1') return true; return false; }
  // draw.io custom actions (show, hide, toggle, wait, open a page). They change what this viewer shows, never the file.
  function runActions(steps, i) {
    var p = page(), sh = p.shown = p.shown || {};
    for (; i < steps.length; i++) {
      var s = steps[i] || {};
      if (s.wait) { setTimeout(function (n) { if (page().id === p.id) runActions(steps, n); }, Math.min(+s.wait || 0, 10000), i + 1); break; }
      ['show', 'hide', 'toggle'].forEach(function (k) { var q = s[k] || {}, tags = q.tags || [], ids = q.cells || []; if (s[k]) p.cells.forEach(function (c) {
          var own = c.data && c.data.tags ? c.data.tags.split(' ') : [], has = function (t) { return own.indexOf(t) >= 0; }, id = c.id;
          if (ids.indexOf(id) >= 0 || (tags.length && (q.tagsMatch === 'or' ? tags.some(has) : tags.every(has)))) sh[id] = k === 'toggle' ? !(sh[id] === undefined ? !c.hidden : sh[id]) : k === 'show';
        });
      });
      if (/^data:page/.test(s.open || '')) openLink(s.open);
    }
    if (S.editing && inspector.contains(document.activeElement)) { redraw(); return; } // a message that closes itself must not end the typing
    render();
    S.sel.forEach(function (id) { if (!S.last.bounds.has(id)) S.sel.delete(id); }); drawOverlay();
  }
  function openLink(link) {
    var act = /^data:action\/json,(.+)$/.exec(link || '');
    if (act) { var js = null; try { js = JSON.parse(act[1]); } catch (err) { /* not valid: nothing to run */ } if (js && Array.isArray(js.actions)) runActions(js.actions, 0); return; }
    var m = /^data:page\/id,(.+)$/.exec(link || '');
    if (m) { var i = file.pages.findIndex(function (p) { return p.id === m[1]; }); if (i >= 0) { gotoPage(i); return; } toast('Linked page not found'); return; }
    // a diagram in the same folder (a sub-process), by plain file name only
    if (/^https?:/i.test(link) || /^[\w-]+\.html$/i.test(link)) window.open(link, '_blank', 'noopener');
  }
  function gotoPage(i) { S.page = i; S.sel.clear(); S.focus = null; S.query = ''; $('#search').value = ''; S.matches = []; render(); fit(); }

  /* ---------------------------------------------------------- pointer -- */
  var drag = null;
  // Text and pictures of a page mockup let the pointer through to the box behind them. When editing, find the
  // topmost one under the pointer that is drawn above that box, so every label, badge and icon can be picked.
  function mockHit(g, pt) {
    var c = cellById(g.getAttribute('data-id'));
    if (!isMock(c)) return c && c.id;
    var best = g.getAttribute('data-id');
    svg.querySelectorAll('.sfd-cell').forEach(function (o) {
      if (o === g || !(g.compareDocumentPosition(o) & 4)) return;
      var id = o.getAttribute('data-id'), b = S.last.bounds.get(id), k = b && cellById(id);
      if (!k || !k.vertex || !(k.style.shape === 'image' || plain(k.value))) return;
      if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) best = id;
    });
    return best;
  }
  function hitCell(e) {
    var g = e.target.closest ? e.target.closest('.sfd-cell') : null;
    if (!g) return null;
    if (S.editing && mockFrame()) return resolveUnit(mockHit(g, toDiagram(e)));
    return resolveUnit(g.getAttribute('data-id'));
  }
  // Reading a diagram: a click between the letters of a heading means the heading, not the row behind it, and a click on an
  // icon that stands by itself means the words under it or beside it (or the row it stands on).
  function viewCell(c, p) {
    if (!c && p && !mockFrame()) { page().cells.forEach(function (k) { var q = S.last.bounds.get(k.id); if (!c && q && k.vertex && 'text' in k.style && plain(k.value) && !inHeader(k) && resolveUnit(k.id) === k && p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h) c = k; }); return c; }
    if (!c || !c.vertex || isMock(c) || c.style.sfdHeader || inHeader(c)) return c;
    var B = S.last.bounds, b = B.get(c.id), pic = c.style.shape === 'image' && !plain(c.value); if (!b) return c;
    var best = null, low = Infinity, take = function (k, v) { if (v < low) { low = v; best = k; } }, hit = function (k, x, y) { return x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h; };
    var words = page().cells.filter(function (k) { return k !== c && k.vertex && k.style.shape !== 'image' && B.get(k.id) && resolveUnit(k.id) === k && plain(k.value) && !inHeader(k) && !insideKey(k, null); });
    var bare = function (k) { return 'text' in k.style || !k.style.fillColor || k.style.fillColor === 'none'; };
    words.forEach(function (k) { var q = B.get(k.id); if (bare(k) && (k.parent === c.parent || k.parent === c.id) && q.w * q.h < b.w * b.h && hit(q, p.x, p.y)) take(k, q.w * q.h); });
    if (best || !pic) return best || c;
    var mx = b.x + b.w / 2, my = b.y + b.h / 2;
    words.forEach(function (k) {
      var q = B.get(k.id), under = q.y - b.y - b.h, right = q.x - b.x - b.w; if (!bare(k)) return;
      if (under > -6 && under < 18 && Math.abs(q.x + q.w / 2 - mx) < 24) take(k, Math.abs(under)); else if (right > -6 && right < 24 && my > q.y && my < q.y + q.h) take(k, Math.abs(right));
    });
    if (!best) words.forEach(function (k) { var q = B.get(k.id); if (hit(q, mx, my)) take(k, q.w * q.h); });
    return best || c;
  }
  var lastAt = null, press = null; // the first press of a possible double-click, and the cell under it
  stage.addEventListener('pointerdown', function (e) {
    if (e.button === 2) return; lastAt = { clientX: e.clientX, clientY: e.clientY };
    // (in a mockup that is being tried out every press is a click of its own)
    var tried = !S.editing && mockFrame(), went = tried && press && e.timeStamp - press.t < 600 && (press.went || !!linkAt(press.id));
    if (!press || tried || e.timeStamp - press.t > 600 || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) { var pg = e.target.closest('.sfd-cell'); press = { t: e.timeStamp, x: e.clientX, y: e.clientY, id: pg && pg.getAttribute('data-id'), pt: toDiagram(e), label: !!e.target.closest('.sfd-elabel') || !!(pg && (cellById(pg.getAttribute('data-id')) || { style: {} }).style.sfdLabelOf) }; press.hit = pg && mockFrame() ? mockHit(pg, press.pt) : press.id; press.went = went; }
    closeMenus();
    var pt = toDiagram(e);
    // the second press of a double-click on a box means its text, whatever handle has come under the pointer; moving on makes it a drag
    if (S.editing && S.tool !== 'connect' && e.timeStamp > press.t && !e.shiftKey && !e.ctrlKey && !e.metaKey && secondClick(e)) { var pc = resolveUnit(press.hit); if (pc && pc.vertex) { try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } drag = { type: 'again', start: pt, sx: e.clientX, sy: e.clientY, moved: false, cell: pc }; return; } }
    var handle = e.target.getAttribute && e.target.getAttribute('data-handle');
    var eh = e.target.getAttribute && e.target.getAttribute('data-eh');
    if (S.editing && eh && eh.indexOf('x:') === 0 && S.sel.size === 1) { var xc = cellById(Array.from(S.sel)[0]), xo = cellById(eh.slice(2)); if (xc && xo) { pushUndo(); if (hopsOver(xc, xo)) makeHop(xo, xc); else makeHop(xc, xo); var okOrder = applyHopOrder(); render(); if (!okOrder) toast('These crossing choices form a loop: the HTML and images show them, but draw.io can only follow drawing order'); } return; }
    if (S.editing && eh && S.sel.size === 1) { var ec = cellById(Array.from(S.sel)[0]); if (ec && ec.edge) { try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } drag = startEdgeDrag(ec, eh, pt); if (drag) return; } }
    var c = hitCell(e);
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or already captured */ }
    if (S.editing && handle && S.sel.size === 1) { var hc = cellById(Array.from(S.sel)[0]); drag = { type: 'resize', handle: handle, cell: hc, g0: Object.assign({}, hc.geo), start: pt, moved: false, lsnap: labelSnap() }; return; }
    if (S.editing && e.button === 0 && c && S.tool === 'connect') { var g0 = e.target.closest('.sfd-cell'); drag = { type: 'click', cell: rowAt(g0.getAttribute('data-id')) || c, sx: e.clientX, sy: e.clientY }; return; }
    if (S.editing && e.button === 0 && c) {
      if (e.shiftKey) { if (S.sel.has(c.id)) S.sel.delete(c.id); else S.sel.add(c.id); }
      else if (!S.sel.has(c.id)) S.sel = new Set([c.id]);
      drawOverlay(); renderInspector(); showIcon(press.id);
      drag = { type: 'move', start: pt, sx: e.clientX, sy: e.clientY, moved: false, cell: c, ctrl: e.ctrlKey || e.metaKey };
      return;
    }
    if (S.editing && e.button === 0 && e.shiftKey) { drag = { type: 'marquee', start: pt, rect: null }; return; }
    drag = { type: 'pan', pt: pt, sx: e.clientX, sy: e.clientY, vx: S.view.x, vy: S.view.y, moved: false, cell: c };
    stage.classList.add('panning');
  });
  stage.addEventListener('pointermove', function (e) {
    if (!drag) {
      if (S.highlight && !S.query && mockFrame()) { var sp = blockAt(toDiagram(e)); if (sp !== S.hover) { S.hover = sp; applyHighlight(); } return; }
      if (S.highlight && !S.editing && !S.focus && !S.query) { var hc = hitCell(e); var id = hc && !contentsOf(hc.id).length ? hc.id : null; if (id !== S.hover) { S.hover = id; applyHighlight(); } }
      return;
    }
    var pt = toDiagram(e);
    if (drag.type === 'again') { if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 4) return; drag.type = 'move'; }
    if (drag.type === 'pan') {
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      S.view.x = drag.vx - dx / S.view.k; S.view.y = drag.vy - dy / S.view.k; applyView();
    } else if (drag.type === 'move') {
      if (!drag.moved) { if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 4) return; drag.moved = true; beginMove(); }
      var snap = e.altKey ? 1 : 10;
      var ddx = Math.round((pt.x - drag.start.x) / snap) * snap, ddy = Math.round((pt.y - drag.start.y) / snap) * snap;
      if (drag.msg) slideMsg(drag.msg, ddy);
      if (drag.flat) ddy = 0;
      drag.items.forEach(function (it) { it.c.geo.x = it.x + ddx; it.c.geo.y = it.y + ddy; }); moveLines(drag.lines, ddx, ddy);
      drag.edges.forEach(function (it) { var g = it.c.geo; if (it.pts) g.points = it.pts.map(function (q) { return { x: q.x + ddx, y: q.y + ddy }; }); if (it.sp) g.sourcePoint = { x: it.sp.x + ddx, y: it.sp.y + ddy }; if (it.tp) g.targetPoint = { x: it.tp.x + ddx, y: it.tp.y + ddy }; });
      labelFix(drag.lsnap);
      frame();
    } else if (drag.type === 'resize') {
      if (!drag.moved) { drag.moved = true; pushUndo(); }
      var g0 = drag.g0, g = drag.cell.geo, sn = e.altKey ? 1 : 10;
      var mx = Math.round((pt.x - drag.start.x) / sn) * sn, my = Math.round((pt.y - drag.start.y) / sn) * sn;
      var hnd = drag.handle;
      if (hnd.indexOf('e') >= 0) g.w = Math.max(20, g0.w + mx);
      if (hnd.indexOf('s') >= 0) g.h = Math.max(20, g0.h + my);
      if (hnd.indexOf('w') >= 0) { var nw = Math.max(20, g0.w - mx); g.x = g0.x + (g0.w - nw); g.w = nw; }
      if (hnd.indexOf('n') >= 0) { var nh = Math.max(20, g0.h - my); g.y = g0.y + (g0.h - nh); g.h = nh; }
      frame();
    } else if (drag.type === 'edge') {
      if (drag.kind === 'end') { // dropping an end on another box reconnects it
        var under = document.elementsFromPoint(e.clientX, e.clientY).map(function (el) { return el.closest && el.closest('.sfd-cell'); }).filter(Boolean)[0];
        var u = under ? rowAt(under.getAttribute('data-id')) || resolveUnit(under.getAttribute('data-id')) : null;
        if (isRow(u) && drag.k === 1 && drag.cell.style.curved === '1') u = pillOf(u) || u;
        var other = drag.k === 0 ? drag.cell.target : drag.cell.source;
        drag.over = u && u.vertex && u.id !== other && u.id !== (drag.k === 0 ? drag.cell.source : drag.cell.target) ? u.id : null;
      }
      moveEdgeDrag(drag, pt, e);
    } else if (drag.type === 'marquee') {
      drag.rect = { x: Math.min(pt.x, drag.start.x), y: Math.min(pt.y, drag.start.y), w: Math.abs(pt.x - drag.start.x), h: Math.abs(pt.y - drag.start.y) };
      drawOverlay();
    }
  });
  // a card dropped in another branch of a tree belongs to that branch from then on
  function reBox() {
    var cs = page().cells, boxes = cs.filter(function (b) { return b.style.sfdBox && b.parent === '1'; }); if (!boxes.length) return;
    topSelected().forEach(function (c) {
      if (!c.vertex || c.style.sfdTree && c.parent === '1' || c.style.sfdHeader || inHeader(c) || c.style.part === '1' || c.style.shape === 'image') return;
      var old = c.parent === '1' ? null : cellById(c.parent); if (old && boxes.indexOf(old) < 0) return;
      var x = c.geo.x + (old ? old.geo.x : 0), y = c.geo.y + (old ? old.geo.y : 0), mx = x + c.geo.w / 2, my = y + c.geo.h / 2;
      var to = boxes.filter(function (b) { return b !== c && mx > b.geo.x && mx < b.geo.x + b.geo.w && my > b.geo.y && my < b.geo.y + b.geo.h; })[0]; if (!to || to === old) return;
      var mine = [c].concat(descendants(c.id)), last;
      cs = page().cells = cs.filter(function (k) { return mine.indexOf(k) < 0; });
      last = Math.max.apply(null, descendants(to.id).concat(to).map(function (k) { return cs.indexOf(k); }));
      Array.prototype.splice.apply(cs, [last + 1, 0].concat(mine));
      c.parent = to.id; c.geo.x = x - to.geo.x; c.geo.y = y - to.geo.y;
    });
  }
  function endDrag(e) {
    if (!drag) return;
    var d = drag; drag = null;
    stage.classList.remove('panning');
    try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    if (d.type === 'again') { startText(); return; }
    if (d.type === 'pan' && !d.moved) {
      if (S.editing) { if (S.tool === 'connect') { S.connectFrom = null; } S.sel.clear(); drawOverlay(); updateChrome(); return; }
      var c = viewCell(d.cell, d.pt), lk = c && ((press && linkAt(press.id)) || c.link);
      if (lk) { openLink(lk); return; }
      if (isMock(c)) return; // a page mockup has no connections to trace
      S.focus = c && isFocusable(c) ? c.id : null; applyHighlight(); renderInspector();
    } else if (d.type === 'click') {
      if (!S.connectFrom) { S.connectFrom = d.cell.id; drawOverlay(); toast('Now click the target box'); }
      else { var from = S.connectFrom; S.connectFrom = null; S.tool = 'select'; connect(from, d.cell.id); }
    } else if (d.type === 'move') {
      if (!d.moved) { var ml = d.ctrl && ((press && linkAt(press.id)) || d.cell.link); if (ml) openLink(ml); return; }
      if (d.lane) relane(); else reBox();
      labelFix(d.lsnap); render();
    } else if (d.type === 'resize') { if (d.moved) { if (isLane(d.cell)) laneResized(d.cell, d.g0); hubFit(d.cell); labelFix(d.lsnap); } render(); }
    else if (d.type === 'edge') { if (d.moved) labelFix(d.lsnap); render(); }
    else if (d.type === 'marquee') {
      if (d.rect) { var r = d.rect, idx = MX.indexPage(page()); page().cells.forEach(function (c) { if (!c.vertex || !(isUnit(c, idx.kids) || isPill(c))) return; var b = S.last.bounds.get(c.id); if (b && b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h) S.sel.add(c.id); }); }
      drawOverlay(); renderInspector();
    }
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  function isFocusable(c) { return c.vertex; }
  var raf = 0;
  function frame() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; pillSync(); tblSync(); var r = MX.renderSvg(page(), { theme: S.theme, background: 'transparent', padding: 0 }); S.last = r; stage.innerHTML = r.svg; svg = stage.firstElementChild; svg.removeAttribute('width'); svg.removeAttribute('height'); var ov = document.createElementNS('http://www.w3.org/2000/svg', 'g'); ov.setAttribute('id', 'ov'); svg.appendChild(ov); if (S.live) svg.classList.add('live'); applyView(); drawOverlay(); if (mockFrame()) applyHighlight(); }); }
  // a mapping line is a curve, and stays one however it is edited (files saved earlier may hold a plain or elbow line)
  function asCurve(e) { if (e.style.curved === '1') return; e.style.edgeStyle = 'entityRelationEdgeStyle'; e.style.curved = '1'; e.style.segment = '70'; delete e.style.rounded; delete e.style.arcSize; }
  // A message of a sequence diagram slides up and down its two lifelines; an activation bar that starts or ends there follows.
  function isLife(c) { return !!(c && c.vertex && c.style.sfdLife === '1'); }
  function msgOf(e) {
    var a = e && e.edge && cellById(e.source), b = e && e.edge && cellById(e.target); if (!isLife(a) || !isLife(b)) return null;
    var at = function (k, c) { return (parseFloat(e.style[k]) || 0) * c.geo.h; }, y0 = at('exitY', a), y1 = at('entryY', b), bars = [];
    page().cells.forEach(function (k) {
      if (!k.vertex || isLife(k) || k.style.part !== '1' || k.style.shape === 'image' || (k.parent !== a.parent && k.parent !== b.parent)) return;
      var life = k.parent === a.parent ? a : b, top = k.geo.y - life.geo.y, end = top + k.geo.h, hit = function (y) { return Math.abs(y - y0) < 1.5 || Math.abs(y - y1) < 1.5; };
      if (hit(top) || hit(end)) bars.push({ c: k, y: k.geo.y, h: k.geo.h, top: hit(top), end: hit(end) });
    });
    return { e: e, a: a, b: b, y0: y0, y1: y1, pts: (e.geo.points || []).map(function (q) { return { x: q.x, y: q.y }; }), bars: bars };
  }
  function slideMsg(m, dy) {
    dy = Math.max(6 - Math.min(m.y0, m.y1), Math.min(Math.min(m.a.geo.h, m.b.geo.h) - 6 - Math.max(m.y0, m.y1), dy));
    m.bars.forEach(function (k) { if (k.top && !k.end) dy = Math.min(dy, k.h - 10); if (k.end && !k.top) dy = Math.max(dy, 10 - k.h); });
    m.e.style.exitY = String(+((m.y0 + dy) / m.a.geo.h).toFixed(5)); m.e.style.entryY = String(+((m.y1 + dy) / m.b.geo.h).toFixed(5));
    m.e.geo.points = m.pts.map(function (q) { return { x: q.x, y: q.y + dy }; });
    m.bars.forEach(function (k) { if (k.top) k.c.geo.y = k.y + dy; k.c.geo.h = k.h + (k.end ? dy : 0) - (k.top ? dy : 0); });
  }
  function beginMove() {
    pushUndo();
    if (drag) drag.lsnap = labelSnap();
    var tops = topSelected(), carry = [];
    tops.filter(isLane).forEach(function (l) { carry = carry.concat(inLane(l)); });
    carry.forEach(function (o) { if (o.vertex && tops.indexOf(o) < 0) tops.push(o); });
    var held = {}; tops.forEach(function (c) { held[c.id] = 1; descendants(c.id).forEach(function (k) { held[k.id] = 1; }); });
    page().cells.forEach(function (o) { if (o.vertex && held[o.style.sfdOf] && !held[o.id]) tops.push(o); }); // the title of a branch goes with its panel
    drag.lines = ownLines(held);
    // one participant of a sequence moves sideways only, so its messages stay level
    var lives = page().cells.filter(isLife); drag.flat = lives.some(function (k) { return held[k.id]; }) && !lives.every(function (k) { return held[k.id]; });
    drag.msg = S.sel.size === 1 ? msgOf(cellById(Array.from(S.sel)[0])) : null;
    drag.lane = tops.some(isLane);
    var moved = new Set();
    tops.forEach(function (c) { if (c.vertex) { moved.add(c.id); descendants(c.id).forEach(function (k) { moved.add(k.id); }); } });
    drag.items = tops.filter(function (c) { return c.vertex && c.geo && !c.geo.relative; }).map(function (c) { return { c: c, x: c.geo.x, y: c.geo.y }; });
    drag.edges = [];
    var topLevelMove = tops.some(function (c) { return c.vertex; });
    page().cells.forEach(function (e) {
      if (!e.edge || !e.geo) return;
      var sIn = e.source ? moved.has(e.source) : false, tIn = e.target ? moved.has(e.target) : false;
      var selfSel = S.sel.has(e.id) || carry.indexOf(e) >= 0;
      var both = (sIn || !e.source) && (tIn || !e.target) && (sIn || tIn || selfSel);
      if (both) drag.edges.push({ c: e, pts: (e.geo.points || []).map(function (q) { return { x: q.x, y: q.y }; }), sp: !e.source && e.geo.sourcePoint ? Object.assign({}, e.geo.sourcePoint) : null, tp: !e.target && e.geo.targetPoint ? Object.assign({}, e.geo.targetPoint) : null });
      else if ((sIn || tIn) && topLevelMove) {
        // one end moves: let the line re-route itself
        var ortho = /orthogonal|elbow|entityRelation/.test(e.style.edgeStyle || '');
        if (e.style.curved === '1' || isPill(cellById(e.source)) || isPill(cellById(e.target))) { e.geo.points = []; asCurve(e); } // keeps its ends and stays a curve
        else if (ortho && e.style.sfdKeep === '1') e.geo.points = []; // a path of a flow leaves and enters where Flow Builder draws it
        else if (ortho) { e.geo.points = []; ['exitX', 'exitY', 'exitDx', 'exitDy', 'entryX', 'entryY', 'entryDx', 'entryDy'].forEach(function (k) { delete e.style[k]; }); delete e.geo.x; e.geo.x = 0; }
      }
    });
  }
  function startText() {
    if (!press || press.done) return;
    if (!S.editing && mockFrame() && (document.body.classList.contains('present') || press.went || linkAt(press.id))) return; // two quick clicks on a button are two clicks
    press.done = true;
    // the first press counts: it captured the pointer, and the panel it opened may have moved the drawing
    var hit = press && press.hit;
    var c = hit ? resolveUnit(hit) : null;
    if (!c) return;
    if (S.editing && c.edge && c.style.curved !== '1' && !press.label) {
      var pts = S.last.edges.get(c.id), pt = press.pt;
      if (pts && pts.length > 1) {
        var best = 0, bd = Infinity;
        for (var k = 0; k < pts.length - 1; k++) { var a = pts[k], b = pts[k + 1]; var t = Math.max(0, Math.min(1, ((pt.x - a.x) * (b.x - a.x) + (pt.y - a.y) * (b.y - a.y)) / (Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2) || 1))); var d2 = Math.hypot(a.x + t * (b.x - a.x) - pt.x, a.y + t * (b.y - a.y) - pt.y); if (d2 < bd) { bd = d2; best = k; } }
        S.sel = new Set([c.id]); pushUndo();
        var P = pts.map(function (p) { return { x: p.x, y: p.y }; });
        P.splice(best + 1, 0, { x: Math.round(pt.x / 5) * 5, y: Math.round(pt.y / 5) * 5 });
        pinRoute(c, P); render(); toast('Bend added: drag the dot to shape the connector');
        return;
      }
    }
    if (!S.editing) { setEditing(true); }
    S.ipTab = 'text';
    S.sel = new Set([c.id]); drawOverlay(); renderInspector();
    var tb = isTbl(c) && S.last.bounds.get(c.id), tr = tb && press.pt && tblRows(c).filter(function (r) { var y = press.pt.y - tb.y - r.y; return r.name && y >= 0 && y < tblRowH(r); })[0];
    if (tr) { fieldFocus(c.id + '|' + tr.id); return; } // a field of a class or object box
    var rw = rowAt(hit);
    if (rw && rw.parent === c.id) { fieldFocus(rw.id); return; } // a field: straight to its name
    var ta = Array.from(inspector.querySelectorAll('.rt-box')).filter(function (x) { return x.textContent.trim(); })[0] || inspector.querySelector('.rt-box'); if (ta) { ta.focus(); var r = document.createRange(); r.selectNodeContents(ta); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r); }
  }
  stage.addEventListener('dblclick', startText);
  // The panel that the first click opens can slide under the pointer: the second click still belongs to the box, not to a button there.
  function secondClick(e) { return !!press && press.hit && e.timeStamp - press.t < 600 && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= 6; }
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'].forEach(function (k) {
    inspector.addEventListener(k, function (e) { if (!secondClick(e)) return; e.preventDefault(); e.stopPropagation(); if (k === 'dblclick') startText(); }, true);
  });
  stage.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY);
    else { S.view.x += e.deltaX / S.view.k; S.view.y += e.deltaY / S.view.k; applyView(); }
  }, { passive: false });

  /* --------------------------------------------------------- commands -- */
  function setEditing(on) { S.editing = on; S.focus = null; S.hover = null; S.tool = 'select'; S.connectFrom = null; if (!on) S.sel.clear(); render(); if (on) iconChoices(); }
  function setHighlight(on) { S.highlight = on; S.hover = null; applyHighlight(); updateChrome(); toast(!on ? 'Highlight off' : mockFrame() ? 'Highlight on: point at a part of the page' : S.editing ? 'Highlight on: press Done, then hover or click a box' : 'Highlight on: hover or click a box'); }
  function setTheme(t) { S.theme = t; document.documentElement.setAttribute('data-theme', t); render(); }
  // a menu opens under its button, right edges lined up, and is pushed back inside the window when it would spill
  function placeMenu(m) {
    var pop = m.querySelector('.pop'); if (!pop) return;
    pop.style.left = ''; pop.style.right = '0px'; pop.style.maxHeight = '';
    var r = pop.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    if (r.left < 8) { pop.style.right = 'auto'; pop.style.left = (8 - m.getBoundingClientRect().left) + 'px'; }
    r = pop.getBoundingClientRect();
    if (r.right > W - 8) { pop.style.right = 'auto'; pop.style.left = (W - 8 - r.width - m.getBoundingClientRect().left) + 'px'; }
    if (r.bottom > H - 8) pop.style.maxHeight = Math.max(160, H - 8 - r.top) + 'px';
  }
  function closeMenus() { document.querySelectorAll('.menu.open').forEach(function (m) { m.classList.remove('open'); }); }
  function runSearch(q) {
    S.query = q.trim().toLowerCase(); S.matches = []; S.matchAt = 0;
    if (S.query) { var idx = MX.indexPage(page()); page().cells.forEach(function (c) { if (c.vertex && S.last.bounds.has(c.id) && (isUnit(c, idx.kids) || isMock(c)) && plain(c.value).toLowerCase().indexOf(S.query) >= 0) S.matches.push(c.id); }); }
    applyHighlight();
    $('#st-mode').textContent = S.query ? S.matches.length + ' match' + (S.matches.length === 1 ? '' : 'es') + '. Enter jumps to the next one' : (S.editing ? 'Editing' : idleText());
  }
  function baseName() { return (document.title || 'diagram').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'diagram'; }
  function download(name, data, type) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: type });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function exportSvg() { return MX.renderSvg(page(), { theme: S.theme, padding: 24 }); }
  function raster(mime, cb) {
    var r = exportSvg(), img = new Image(), scale = Math.min(3, Math.max(1, Math.min(2, 12000 / Math.max(r.width, r.height))));
    img.onload = function () { var c = document.createElement('canvas'); c.width = Math.round(r.width * scale); c.height = Math.round(r.height * scale); var x = c.getContext('2d'); if (mime === 'image/jpeg') { x.fillStyle = S.theme === 'dark' ? '#0b1526' : '#ffffff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height); c.toBlob(function (b) { cb(b); }, mime, 0.93); };
    img.onerror = function () { toast('Export failed in this browser'); };
    img.src = URL.createObjectURL(new Blob([r.svg], { type: 'image/svg+xml;charset=utf-8' }));
  }
  function currentXml() { return MX.serializeMxfile(file); }
  function selfHtml() {
    var doc = document.documentElement.cloneNode(true);
    doc.querySelector('#sfd-model').textContent = picsOut(currentXml());
    doc.querySelector('#app').innerHTML = '';
    doc.querySelector('body').removeAttribute('class');
    doc.setAttribute('data-theme', S.theme);
    if (S.highlight) doc.setAttribute('data-highlight', 'on'); else doc.removeAttribute('data-highlight');
    if (S.live) doc.setAttribute('data-animate', 'on'); else doc.removeAttribute('data-animate');
    return '<!doctype html>\n' + doc.outerHTML;
  }
  function doExport(kind) {
    var pg = file.pages.length > 1 ? '-' + (S.page + 1) : '';
    if (kind === 'png') raster('image/png', function (b) { download(baseName() + pg + '.png', b); });
    else if (kind === 'jpg') raster('image/jpeg', function (b) { download(baseName() + pg + '.jpg', b); });
    else if (kind === 'svg') download(baseName() + pg + '.svg', exportSvg().svg, 'image/svg+xml');
    else if (kind === 'copy') raster('image/png', function (b) { try { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(function () { toast('PNG copied. Paste it into your document'); }, function () { toast('Clipboard blocked: use PNG download instead'); }); } catch (err) { toast('Clipboard not available: use PNG download instead'); } });
    else if (kind === 'drawio') { download(baseName() + '.drawio', currentXml(), 'application/xml'); S.dirty = false; updateChrome(); }
    else if (kind === 'html') { download(baseName() + '.html', selfHtml(), 'text/html'); S.dirty = false; updateChrome(); toast('Saved a copy with your edits'); }
    else if (kind === 'print') window.print();
  }

  /* ----------------------------------------------------------- wiring -- */
  /* ------------------------------------------------- header style switch -- */
  // The build embeds the header cells for each style (card + key, title band + key below, plain title + key below).
  // Switching swaps only the header and key; the diagram body moves up or down but keeps every edit.
  var HV = null;
  try { var hvEl = document.getElementById('sfd-headers'); if (hvEl) HV = JSON.parse(picsIn(hvEl.textContent)); } catch (e) { HV = null; }
  function hdrIds(pg) {
    var ids = {}, n = 0;
    pg.cells.forEach(function (c) { if (c.style && c.style.sfdHeader) { ids[c.id] = 1; n++; } });
    var grew = n > 0;
    while (grew) { grew = false; pg.cells.forEach(function (c) { if (!ids[c.id] && c.parent && ids[c.parent]) { ids[c.id] = 1; grew = true; } }); }
    return ids;
  }
  function bodyBox(pg, ids) {
    var t = Infinity, b = -Infinity;
    pg.cells.forEach(function (c) {
      if (c.style && c.style.sfdLife) { var lc = cellById(c.parent); if (lc) b = Math.max(b, lc.geo.y + c.geo.y + c.geo.h); } // a lifeline hangs below its card
      if (c.parent !== '1' || ids[c.id] || !c.geo) return;
      if (c.vertex) { t = Math.min(t, c.geo.y || 0); b = Math.max(b, (c.geo.y || 0) + (c.geo.h || 0)); }
      if (c.edge) [].concat(c.geo.points || [], [c.geo.sourcePoint, c.geo.targetPoint]).forEach(function (p) { if (p) { t = Math.min(t, p.y); b = Math.max(b, p.y); } });
    });
    return { t: t, b: b };
  }
  function currentHeaderMode() {
    var pg = file.pages[0], m = 'card';
    if (pg) pg.cells.forEach(function (c) { if (c.style && c.style.sfdHeader === 'top') m = c.style.sfdMode || 'card'; });
    return m;
  }
  // What was changed in the header and the key goes along to the next style: `o` holds the cells now, `b` those of the build.
  var HDR_FULL = {}; // a text that had to be shortened for a card comes back whole where there is room
  function hdrHold(cells) {
    var top = cells.filter(function (c) { return c.style && c.style.sfdHeader === 'top'; })[0], m = cells.filter(function (c) { return /^key_(sw|line)/.test(c.id); })[0];
    return { top: top, t: top && cells.filter(function (c) { return c.parent === top.id && c.value; })[0], key: m && cells.filter(function (c) { return c.id === m.parent; })[0], cells: cells };
  }
  function keyHold(o) { // read while its cells are the page
    if (!o.key) return null;
    var P = keyParts(o.key);
    return { items: P.items, title: P.title && P.title.value, sig: JSON.stringify([P.title && plain(P.title.value), P.items.map(function (it) { var s = it.mark.style; return [it.text && plain(it.text.value), s.strokeColor, s.fillColor, s.image, s.dashed, plain(it.mark.value)]; })]) };
  }
  function hdrCarry(pg, i, o, b, n) {
    if (o.t && b.t && n.t && o.t.value !== b.t.value) {
      var f = HDR_FULL[i]; n.t.value = f && f.cut === o.t.value ? f.full : o.t.value;
      var full = n.t.value, M = tmBuild(n.top), over = function () { var s = hdrState(M); return s.n > 0 || s.h > 0.5; };
      ['body', 'title'].forEach(function (kind) {
        var bi = M.boxes.findIndex(function (x) { return x.kind === kind; }); if (bi < 0 || !M.boxes[bi].n || !over()) return;
        var d = document.createElement('div'); d.innerHTML = M.boxes[bi].cur;
        for (var g = 0; g < 400 && over(); g++) { // one word less at a time
          var w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), x, last = null; while ((x = w.nextNode())) if (x.nodeValue.trim()) last = x;
          var t = last && last.nodeValue.replace(/\.\.\.$/, '').replace(/[\s.,;:]*\S+\s*$/, ''); if (!t || !t.trim()) break;
          last.nodeValue = t + '...'; tmWrite(M, bi, cleanRich(d.innerHTML));
        }
      });
      if (n.t.value !== full) { HDR_FULL[i] = { cut: n.t.value, full: full }; toast('The header text was shortened to fit this style'); }
    }
    [['top', ['fillColor', 'strokeColor']], ['t', ['fontColor', 'fillColor', 'align']]].forEach(function (x) { if (o[x[0]] && b[x[0]] && n[x[0]]) x[1].forEach(function (k) { if (o[x[0]].style[k] !== b[x[0]].style[k]) n[x[0]].style[k] = o[x[0]].style[k]; }); });
    if (!o.k || !b.k || !n.key || o.k.sig === b.k.sig) return;
    var P = keyParts(n.key), x0 = P.left !== null ? P.left : 16, tall = o.k.items.some(function (it) { return isSysIcon(it.mark); }), row = tall ? 22 : 18;
    if (P.title && o.k.title) P.title.value = o.k.title;
    var out = []; P.items.forEach(function (it) { out.push(it.mark, it.text); });
    pg.cells = pg.cells.filter(function (c) { return out.indexOf(c) < 0; });
    var at = pg.cells.indexOf(n.key) + 1; pg.cells.forEach(function (c, k) { if (c.parent === n.key.id) at = k + 1; });
    o.k.items.forEach(function (it, j) { // one under the other, in their order; relayoutKey makes the rows
      var y = P.top + j * row, m = it.mark, sys = isSysIcon(m);
      if (it.line) { m.geo.sourcePoint = { x: x0, y: y + row / 2 }; m.geo.targetPoint = { x: x0 + 26, y: y + row / 2 }; } else { m.geo.x = x0 + (tall && !sys ? 6 : 0); m.geo.y = y + (sys ? 3 : (row - 11) / 2); }
      if (it.text) { it.text.geo.x = x0 + (it.line ? 32 : 28); it.text.geo.y = y + (row - 18) / 2; }
      [m, it.text].forEach(function (c) { if (!c) return; if (cellById(c.id)) c.id = newId(/^key_/.test(c.id) ? c.id.replace(/_\d+$/, '') : 'keyt'); c.parent = n.key.id; pg.cells.splice(at++, 0, c); });
    });
    relayoutKey(n.key);
  }
  function hvOf(i, dir) { return (HV && ((dir && dir !== HV.dir && HV.other) || HV.pages) || [])[i]; } // a tree has a set for each direction
  function setHeaderMode(mode) {
    if (!HV || !HV.pages) return;
    pushUndo();
    var shown = S.page, sys = sysList(); // of the page in view
    swapHeader(mode, null);
    S.page = shown; S.sel.clear();
    keepSys(sys);
    render();
    fit();
  }
  // was: the direction the tree had, when it is flipped on the page in view
  function swapHeader(mode, was) {
    var from = currentHeaderMode(), now = S.page;
    file.pages.forEach(function (pg, i) {
      if (was && i !== now) return;
      var dir = MX.treeDir(pg.cells), v = (hvOf(i, dir) || {})[mode];
      if (!v) return;
      var ids = hdrIds(pg), bb = bodyBox(pg, ids);
      if (!isFinite(bb.t)) return;
      S.page = i; // the helpers below read the page in view
      var o = hdrHold(pg.cells), b = { t: null }, v0 = (hvOf(i, was || dir) || {})[from], own = pg.cells; o.k = keyHold(o);
      if (v0) { b = hdrHold(MX.parseMxfile(v0.xml).pages[0].cells); pg.cells = b.cells; b.k = keyHold(b); pg.cells = own; }
      pg.cells = pg.cells.filter(function (c) { return !ids[c.id]; });
      var dy = v.bodyTop - bb.t;
      pg.cells.forEach(function (c) {
        if (c.parent !== '1' || !c.geo) return;
        if (c.vertex) c.geo.y = (c.geo.y || 0) + dy;
        if (c.edge) [].concat(c.geo.points || [], [c.geo.sourcePoint, c.geo.targetPoint]).forEach(function (p) { if (p) p.y += dy; });
      });
      var add = MX.parseMxfile(v.xml).pages[0].cells.filter(function (c) { return c.id !== '0' && c.id !== '1'; });
      var key = add.filter(function (c) { return c.style && c.style.sfdHeader === 'key'; })[0];
      var bottom = bb.b + dy;
      var at = 0; pg.cells.forEach(function (c, k) { if (c.id === '1') at = k + 1; });
      Array.prototype.splice.apply(pg.cells, [at, 0].concat(add));
      hdrCarry(pg, i, o, b, hdrHold(add));
      bottom = bodyBox(pg, hdrIds(pg)).b; // a key with more rows may have made the header taller
      if (key && v.keyGap !== null) key.geo.y = bottom + v.keyGap;
      pg.attrs = pg.attrs || {};
      pg.attrs.pageHeight = String(Math.ceil(((key ? key.geo.y + key.geo.h : bottom) + 40) / 10) * 10);
      if (v.pageW) pg.attrs.pageWidth = v.pageW;
      if (dir) hdrWide(pg);
    });
  }
  // a tree with cards of the user's own may be wider than the header that was built for it
  function hdrWide(pg) {
    var ids = hdrIds(pg), x0 = Infinity, x1 = -Infinity, H = pg.cells.filter(function (c) { return c.style.sfdHeader; }), top = H.filter(function (c) { return c.style.sfdHeader === 'top'; })[0];
    pg.cells.forEach(function (c) { if (c.vertex && c.parent === '1' && !ids[c.id]) { x0 = Math.min(x0, c.geo.x); x1 = Math.max(x1, c.geo.x + c.geo.w); } });
    if (!top || !isFinite(x0)) return;
    var d = Math.round(x1 - x0 - top.geo.w), base = top.geo.w, kt = pg.cells.filter(function (c) { return c.parent === top.id && c.id === 'hdr_key'; })[0], tt = pg.cells.filter(function (c) { return c.parent === top.id && c.id === 'hdr_title'; })[0];
    if (d < 0 && kt && tt) d = Math.min(0, Math.max(d, Math.ceil(tt.geo.x + (parseFloat(tt.style.spacingLeft) || 0) + MX.layoutLabel(tt.value, Object.assign({}, tt.style, { html: '1' }), tt.geo.w - (parseFloat(tt.style.spacingLeft) || 0)).w + 24 - kt.geo.x))); // the key never covers the title
    if (Math.abs(d) < 2 || base + d < (top.style.sfdMode === 'plain' ? 480 : 640)) return;
    H.forEach(function (c) { c.geo.w = base + d; });
    pg.cells.forEach(function (c) { if (c.parent === top.id && /^hdr_key/.test(c.id)) c.geo.x += d; else if (/^hdrkey_rule/.test(c.id)) c.geo.w += d; else if (c.parent === top.id && /^hdr_title/.test(c.id) && c.geo.x + c.geo.w > base - 8) c.geo.w += d; });
    pg.attrs.pageWidth = String(Math.ceil((x1 + 40) / 10) * 10);
  }
  // Flips a tree between vertical and horizontal, or tidies it when it already runs that way. Words, colours and sizes stay.
  function flipTree(dir) {
    var pg = page(), was = MX.treeDir(pg.cells); if (!was) return;
    pushUndo();
    var ids = hdrIds(pg), ls = labelSnap(), mine = function (c) { return c.style.sfdTree || c.style.sfdBand || c.style.sfdAxis; };
    var b = MX.treeFlip(pg.cells, dir, true);
    // shapes that are not part of the tree move below it and keep their arrangement
    var loose = pg.cells.filter(function (c) { return c.parent === '1' && !ids[c.id] && c.geo && !mine(c) && (c.vertex || (c.edge && !c.source && !c.target)); }), pts = [];
    loose.forEach(function (c) { if (c.vertex) pts.push(c.geo); else [].concat(c.geo.points || [], [c.geo.sourcePoint, c.geo.targetPoint]).forEach(function (p) { if (p) pts.push(p); }); });
    if (b && pts.length) {
      var dx = b.x - Math.min.apply(null, pts.map(function (p) { return p.x; })), dy = b.y + b.h + 40 - Math.min.apply(null, pts.map(function (p) { return p.y; }));
      pts.forEach(function (p) { p.x += dx; p.y += dy; });
    }
    if (HV) swapHeader(currentHeaderMode(), was); else hdrWide(pg);
    labelFix(ls); render(); fit(); renderInspector();
    toast(dir === was ? 'The tree is tidied up' : dir === 'TB' ? 'The tree now runs top to bottom' : 'The tree now runs left to right');
  }
  // the header picker shows the current style and ticks it in its menu (kept in step after undo and redo too)
  var HDR_NAMES = { card: 'Header card', band: 'Title band', plain: 'Plain title' };
  function hdrSync() {
    var m = $('#hdrmenu'); if (!m) return;
    if (!HV) { m.style.setProperty('display', 'none', 'important'); return; }
    m.style.removeProperty('display');
    var cur = currentHeaderMode();
    $('#hdrlabel').textContent = HDR_NAMES[cur] || 'Header';
    m.querySelectorAll('[data-hdr]').forEach(function (b) { var on = b.getAttribute('data-hdr') === cur; b.classList.toggle('cur', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  hdrSync();

  $('#bar').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.closest && t.closest('[data-menu]')) t = t.closest('[data-menu]');
    if (t.hasAttribute('data-menu')) { var m = t.parentNode, was = m.classList.contains('open'); closeMenus(); if (!was) { m.classList.add('open'); placeMenu(m); } return; }
    if (t.hasAttribute('data-page')) { gotoPage(+t.getAttribute('data-page')); return; }
    if (t.hasAttribute('data-add')) { addShape(t.getAttribute('data-add')); closeMenus(); return; }
    if (t.hasAttribute('data-x')) { doExport(t.getAttribute('data-x')); closeMenus(); return; }
    if (t.hasAttribute('data-hdr')) { closeMenus(); if (t.getAttribute('data-hdr') !== currentHeaderMode()) setHeaderMode(t.getAttribute('data-hdr')); hdrSync(); return; }
    switch (t.id) {
      case 'zin': zoomAt(1.25); break;
      case 'zout': zoomAt(0.8); break;
      case 'zlabel': zoomAt(1 / S.view.k); break;
      case 'fit': fit(); break;
      case 'live': toggleLive(); break;
      case 'hl': setHighlight(!S.highlight); break;
      case 'theme': setTheme(S.theme === 'dark' ? 'light' : 'dark'); break;
      case 'present': present(); break;
      case 'edit': setEditing(!S.editing); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'connect': S.tool = S.tool === 'connect' ? 'select' : 'connect'; S.connectFrom = null; updateChrome(); drawOverlay(); break;
      case 'helpbtn': $('#help').classList.add('open'); break;
    }
  });
  $('#help').querySelectorAll('[data-htab]').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-htab');
      $('#help').querySelectorAll('[data-htab]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
      $('#help').querySelectorAll('[data-hpane]').forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-hpane') === k); });
    });
  });
  $('#help').addEventListener('click', function (e) { if (e.target.id === 'help' || e.target.closest('#helpclose, #helpx')) $('#help').classList.remove('open'); });
  $('#search').addEventListener('input', function (e) { runSearch(e.target.value); });
  $('#search').addEventListener('keydown', function (e) { if (e.key === 'Enter' && S.matches.length) { centerOn(S.matches[S.matchAt % S.matches.length]); S.matchAt++; } if (e.key === 'Escape') { e.target.value = ''; runSearch(''); e.target.blur(); } });
  function present() { var on = !document.body.classList.contains('present'); document.body.classList.toggle('present', on); try { if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen(); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (err) { /* fullscreen optional */ } setTimeout(fit, 250); if (on) toast('Press Esc or P to leave presentation'); }
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && document.body.classList.contains('present')) { document.body.classList.remove('present'); setTimeout(fit, 100); } });
  var typedIn = false; inspector.addEventListener('focusin', function () { typedIn = false; }); inspector.addEventListener('input', function () { typedIn = true; });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || !!(e.target.isContentEditable);
    var mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); doExport('html'); return; }
    // in a field of the panel: Esc leaves the field, and Ctrl+Z before anything is typed there takes back the last change on the diagram
    if (typing && S.editing && inspector.contains(e.target) && !e.defaultPrevented) { if (e.key === 'Escape') { e.target.blur(); return; } if (mod && !typedIn && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); e.target.blur(); undo(); return; } }
    if (typing) return;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); if (S.editing) duplicate(); return; }
    if (mod && e.key.toLowerCase() === 'a') { if (S.editing) { e.preventDefault(); var idx = MX.indexPage(page()); S.sel = new Set(page().cells.filter(function (c) { return S.last.bounds.has(c.id) ? c.vertex && isUnit(c, idx.kids) : c.edge; }).map(function (c) { return c.id; })); drawOverlay(); renderInspector(); } return; }
    if (mod) return;
    switch (e.key) {
      case 'Escape': $('#help').classList.remove('open'); closeMenus(); if (document.body.classList.contains('present')) present(); S.sel.clear(); S.focus = null; S.connectFrom = null; S.tool = 'select'; applyHighlight(); drawOverlay(); updateChrome(); break;
      case 'Delete': case 'Backspace': if (S.editing) { e.preventDefault(); removeSelected(); } break;
      case '+': case '=': zoomAt(1.25); break;
      case '-': case '_': zoomAt(0.8); break;
      case '0': fit(); break;
      case '1': zoomAt(1 / S.view.k); break;
      case '/': e.preventDefault(); $('#search').focus(); break;
      case '?': $('#help').classList.toggle('open'); break;
      case 'e': case 'E': setEditing(!S.editing); break;
      case 'l': case 'L': toggleLive(); break;
      case 'h': case 'H': setHighlight(!S.highlight); break;
      case 't': case 'T': setTheme(S.theme === 'dark' ? 'light' : 'dark'); break;
      case 'p': case 'P': present(); break;
      case 'c': case 'C': if (S.editing) { S.tool = S.tool === 'connect' ? 'select' : 'connect'; S.connectFrom = null; updateChrome(); drawOverlay(); } break;
      case 'ArrowLeft': case 'ArrowRight': case 'ArrowUp': case 'ArrowDown':
        if (S.editing && S.sel.size) {
          e.preventDefault(); pushUndo();
          var st = e.shiftKey ? 1 : 10, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
          drag = { items: [], edges: [] }; beginMoveNoUndo(); if (drag.msg) slideMsg(drag.msg, dy); if (drag.flat) dy = 0; moveLines(drag.lines, dx, dy); drag.items.forEach(function (it) { it.c.geo.x = it.x + dx; it.c.geo.y = it.y + dy; }); drag.edges.forEach(function (it) { var g = it.c.geo; if (it.pts) g.points = it.pts.map(function (q) { return { x: q.x + dx, y: q.y + dy }; }); if (it.sp) g.sourcePoint = { x: it.sp.x + dx, y: it.sp.y + dy }; if (it.tp) g.targetPoint = { x: it.tp.x + dx, y: it.tp.y + dy }; }); drag = null; render();
        } else { var s2 = 60 / S.view.k; S.view.x += e.key === 'ArrowLeft' ? -s2 : e.key === 'ArrowRight' ? s2 : 0; S.view.y += e.key === 'ArrowUp' ? -s2 : e.key === 'ArrowDown' ? s2 : 0; applyView(); }
        break;
    }
  });
  function beginMoveNoUndo() { var u = S.undo.length; beginMove(); S.undo.length = u; }
  window.addEventListener('resize', function () { applyView(); drawOverlay(); });
  // The panel opens and closes beside the drawing: the drawing becomes smaller to stay in view, and goes back to the size it had.
  // The zoom follows, so a click or a drag lands where the pointer is.
  var room = { w: 0, h: 0 }, before = null;
  function follow() {
    var w = stage.clientWidth, h = stage.clientHeight, v = S.view, w0 = room.w, h0 = room.h; if (!w || !h || (w === w0 && h === h0)) return;
    room = { w: w, h: h }; if (!w0 || !svg || h !== h0) { applyView(); drawOverlay(); return; }
    if (w > w0 && before && before.w === w && v.k === before.to.k && v.x === before.to.x && v.y === before.to.y) { v.x = before.x; v.y = before.y; v.k = before.k; before = null; }
    else if (w < w0) {
      var k = v.k * w / w0, was = before && v.k === before.to.k && v.x === before.to.x && v.y === before.to.y ? before : { w: w0, x: v.x, y: v.y, k: v.k };
      v.y -= (h / k - h / v.k) / 2; v.k = k; was.to = { x: v.x, y: v.y, k: k }; before = was;
    }
    applyView(); drawOverlay();
    if (drag && !drag.moved && lastAt) { drag.start = toDiagram(lastAt); drag.vx = v.x; drag.vy = v.y; }
  }
  if (window.ResizeObserver) new ResizeObserver(follow).observe(stage);
  window.addEventListener('beforeunload', function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('click', function (e) { if (!e.target.closest('.menu')) closeMenus(); });

  render();
  fit();
  if (/[?&#]edit\b/.test(location.search + location.hash)) setEditing(true);
  // small scripting surface for automation and tests
  window.SFD = { state: S, xml: currentXml, syncKey: syncKeyLines, doc: function () { return file; }, html: selfHtml, svg: function (o) { return MX.renderSvg(page(), Object.assign({ theme: S.theme, padding: 24 }, o || {})).svg; }, setEditing: setEditing, select: function (ids) { S.sel = new Set([].concat(ids)); drawOverlay(); renderInspector(); }, addShape: addShape, connect: connect, remove: removeSelected, undo: undo, redo: redo, gotoPage: gotoPage, fit: fit, setTheme: setTheme, move: function (dx, dy) { drag = { items: [], edges: [] }; beginMove(); drag.items.forEach(function (it) { it.c.geo.x = it.x + dx; it.c.geo.y = it.y + dy; }); drag.edges.forEach(function (it) { var g = it.c.geo; if (it.pts) g.points = it.pts.map(function (q) { return { x: q.x + dx, y: q.y + dy }; }); }); if (drag.lane) relane(); drag = null; render(); } };
})();

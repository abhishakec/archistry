# Layers layout: the agentic enterprise picture

Used by `system-landscape` (`"layout": "layers"`). Start from `archistry init system-landscape`
(`examples/system-landscape.json`). Stacked horizontal bands, one per layer, with a left label
("System of engagement") and a dot-ended pointer into each band. The page is transparent, bands use a
light kind tint, panels are white. There is no key.

```json
{
  "type": "system-landscape",
  "title": "Agentic Enterprise Architecture",
  "subtitle": "One or two sentences on purpose and message.",
  "layout": "layers",
  "icons": { "slack": "standard/slack" },
  "layers": [
    { "id": "engagement", "system": "engagement", "title": "Slack", "icon": "slack",
      "items": ["Slackbot", "Canvas"],
      "side": { "title": "Any workspace", "icons": ["teams", "openai"] } },
    { "id": "work", "system": "work", "title": "Customer 360",
      "tiles": [[{ "label": "Sales", "icon": "sales" }], [{ "label": "Fin Serv", "icon": "fin_serv" }]],
      "side": { "title": "Any app", "cols": 3, "icons": ["oracle", "sap"] } }
  ],
  "trust": { "label": "Trust layer", "models": [{ "label": "OpenAI", "icon": "openai" }, { "label": "Open source" }] }
}
```

- `layers[]`: `system` is the word after "System of"; `title` is the bold panel header (with optional `icon`).
  Give either `items` (one centred line separated by `|`, wrapped by whole item) or `tiles` (rows of
  `{ label, icon? }`; each row is spaced evenly, rows are split by a thin divider, captions wrap to two lines).
  `kind` picks the band tint (default `salesforce`).
- `side` (right panel on the band tint, no white): `title` (bold), optional `sub` caption, `icons`
  (key, name from `icons`, or `{ icon, label }`) in a grid of `cols` columns (default up to 4).
- `trust` (optional): `label` sits on a rule across the bands; `models` is a white row with thin dividers;
  an entry without `icon` is text only.
- `icons`: one map from a short name to a catalogue key. Icon values anywhere in the spec may be a name from
  this map or a key directly. A key that does not resolve is left out silently and its space is kept, so swap
  keys in this one map.
- Keep captions short (two lines at most); `illustrative` as for every diagram. Fonts are Inter only.

# Layers layout: the agentic enterprise picture

Used by `system-landscape` (`"layout": "layers"`). Start from
`archistry init system-landscape` (`examples/system-landscape.json`). One band
per layer, all on one column grid, so boxes line up from the top band to the
trust layer: a solid name block, a main panel (product header and cards of one
size, five per row) and a side panel with the other vendors that plug in. Each
band has its own colour, so there is no key.

```json
{
  "type": "system-landscape",
  "title": "Agentic Enterprise Architecture",
  "subtitle": "One short sentence on purpose and message.",
  "layout": "layers",
  "layers": [
    {
      "id": "engagement",
      "system": "engagement",
      "about": "Where people work",
      "kind": "integration",
      "title": "Slack",
      "sub": "One place to talk, search and act",
      "icon": "product/slack",
      "items": [
        {
          "label": "Slackbot",
          "sub": "Personal AI assistant",
          "icon": "tile/bot:teal"
        },
        "Canvas"
      ],
      "side": {
        "title": "Any workspace",
        "icons": [{ "label": "Teams", "icon": "brand/microsoft_teams" }]
      }
    },
    {
      "id": "work",
      "system": "work",
      "title": "Customer 360",
      "items": [
        {
          "label": "Sales Cloud",
          "sub": "Leads to closed deals",
          "icon": "product/sales_cloud"
        }
      ],
      "tiles": [[{ "label": "Public Sector", "icon": "industry/government" }]],
      "side": {
        "title": "Any app",
        "icons": [
          { "label": "SAP", "icon": "brand/sap_logo" },
          {
            "label": "Any other app",
            "sub": "Through APIs or events",
            "icon": "tile/webhook:navy",
            "span": 4
          }
        ]
      }
    }
  ],
  "trust": {
    "label": "Trust layer",
    "about": "Protects AI calls",
    "title": "Einstein Trust Layer",
    "items": [
      {
        "label": "Zero data retention",
        "sub": "Models keep nothing",
        "icon": "tile/archive:navy"
      }
    ],
    "side": {
      "title": "Any model",
      "icons": [
        { "label": "Your own model", "icon": "tile/cpu:navy", "span": 4 }
      ]
    },
    "models": [
      { "label": "OpenAI", "logo": "brand/openai_wordmark", "logoHeight": 24 }
    ]
  }
}
```

- `layers[]`: `system` is the word after "System of", `about` a few words under
  it. `kind` is the band colour; without it the bands take teal, indigo, blue
  and purple in turn.
- `icon`: always give the main panel its product icon. The panel says which
  product the layer runs on, so the icon matters here. Left out, a known name
  (Slack, Agentforce, Data 360) gets its own; another name gives a NOTE.
- `items`: cards, five per row. A plain text or `{ label, sub?, icon?, kind? }`.
  Fill the rows: use 5 or 10. A card named "Service Cloud" is pink, as in every
  diagram.
- `tiles`: rows of up to ten small tiles (an icon over a name) under the cards,
  for example the industries.
- `side.icons`: logo plates on a grid of four per row, level with the card rows.
  Give every logo a `label`. A `span` of 2 to 4 makes a card with a `sub`; use
  it to fill a row.
- `trust` (optional): built like a layer, plus `models`, a row of plates across
  the band. A model has a `logo` (a wordmark, no text), an `icon` with its name,
  or only a name. With `models` alone, only that row is drawn.
- `icons` (optional): one map from a short name to a catalogue key, for use
  anywhere in the spec. A key that does not resolve gives a NOTE.
- Titles of 1 to 3 words, `sub` of 2 to 4 words. Name what a product does today,
  and check the current name.

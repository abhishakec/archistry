# blocks: zones of cards on a grid

Types: `capability-map`, `sharing-model`. (The linked architecture types use the
canvas engine, see canvas.md.)

Top-level `children` are **zones**: a soft wash of the zone's kind, a JetBrains
Mono UPPERCASE title top left, an optional grey `sub`, and golden cards inside.
Zones do not nest. The top level is a `row`, a `column` or a `grid` (`layout`,
`columns`).

```json
{
  "type": "capability-map",
  "title": "Case Management",
  "subtitle": "What service can do today and where the gaps are",
  "illustrative": true,
  "layout": "column",
  "legendLabels": {
    "success": "Live",
    "salesforce": "In scope",
    "danger": "Gap"
  },
  "children": [
    {
      "zone": "Resolve",
      "kind": "salesforce",
      "columns": 5,
      "children": [
        {
          "label": "Case management",
          "icon": "standard/case",
          "status": "live"
        },
        {
          "label": "AI agent deflection",
          "icon": "product/agentforce",
          "status": "in scope"
        },
        {
          "label": "Returns and refunds",
          "icon": "generic/refresh_cw",
          "status": "gap"
        }
      ]
    }
  ]
}
```

| Field                                                     | On                     | Meaning                                                                                                                                                                |
| --------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layout`                                                  | spec, zone             | `row`, `column` or `grid`. Spec default: a grid of about square shape. Zone default: a row up to 4 cards, else a grid of two rows                                      |
| `columns`                                                 | spec, zone with `grid` | Zones per row (spec) or cards per row (zone)                                                                                                                           |
| `zone` (or `label`), `sub`, `kind`, `icon`                | zone                   | Title, grey second line, wash colour, icon beside the title: only for a zone that is a product or system, filled in for a known name; none on a zone that groups cards |
| `id`                                                      | zone, card             | Needed only for `links`                                                                                                                                                |
| `label`, `sub`/`lines`, `icon`, `kind`, `status`, `badge` | card                   | Golden card. Cards without a kind take the zone's. All cards share one width                                                                                           |
| `card`                                                    | spec                   | Card size limits `{ minW, maxW, minH }`                                                                                                                                |
| `gap`                                                     | spec                   | Space between zones in px                                                                                                                                              |
| `links`                                                   | spec                   | Connectors between cards or zones: `{ from, to, label, note, style, step }`. `step` only turns the line terracotta (main journey)                                      |

`status` sets the card kind: `live` / `existing` / `done` green; `in scope` /
`mvp` / `phase 1` / `new` blue; `planned` / `phase 2` / `enhance` amber;
`phase 3` purple; `future` / `out of scope` grey; `gap` / `retire` / `replace`
red. The key names the statuses you wrote (override with `legendLabels`). A card
of kind `warning` with a `badge` is a conflict: terracotta line and badge.

## capability-map

Domains as zones, capabilities as cards with `status` and an icon, five to a
row. No links. Name what the business does ("Credit management"), not how or
with which tool.

**The card.** Each card has a tinted head with `icon`, `label` and a short `sub`
(about 26 characters: what the capability is for, `"Plan, run and measure"`),
then a white list of `capabilities`, then a divider and the icons of its
`systems`.

**Capabilities.** Give each card one to three in `capabilities`, each a short
name (`"capabilities": ["Lead capture", "Lead conversion"]`; `lines` means the
same). Name each capability once on the map: a sub-capability does not repeat
another card. All cards of a map have one width and one height. In the HTML
editor, select a card and use **Content > Capabilities** to add, change or
remove them; the row, its zone and what stands below grow and shrink with the
list.

**Which system delivers it.** List the products and systems in `systems` on the
spec, and name one or more on each card. The card shows their icons under a
divider, below its list, and the key shows each icon with its name. Works on any
card of a `blocks` diagram.

```json
{
  "systems": [
    "Sales Cloud",
    { "id": "erp", "label": "SAP S/4HANA" },
    { "label": "Billing system", "icon": "tile/receipt:red" }
  ],
  "children": [
    {
      "zone": "Sell",
      "children": [
        {
          "label": "Opportunity management",
          "sub": "Move deals to close",
          "status": "live",
          "capabilities": ["Pipeline management"],
          "systems": ["Sales Cloud"]
        },
        {
          "label": "Price management",
          "status": "in scope",
          "systems": ["Sales Cloud", "erp"]
        }
      ]
    }
  ]
}
```

The order in `systems` is the order in the key. Salesforce products and known
brands get their own logo; another system gets a tile that fits its name
(billing, warehouse, payment and so on). `icon` sets it by hand. A name that is
not in the list prints a NOTE. Up to about nine systems stay easy to tell apart.
In the HTML editor, select a card and use **Content > Systems** to add or remove
its icons, change the icon or name of a system everywhere, and add a system.

## sharing-model

One zone per access layer in a `column`, most restrictive first, each with a
`sub` line, and one `link` per layer boundary saying what the next layer opens
up. Use `"legend": false`.

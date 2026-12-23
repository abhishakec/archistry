# blocks — zones of cards on a grid

Types: `capability-map`, `sharing-model`. (The linked architecture types use the canvas engine, see canvas.md.)

Top-level `children` are **zones**: a soft wash of the zone's kind, a JetBrains
Mono UPPERCASE title top left, an optional grey `sub`, and golden cards inside.
Zones do not nest. The top level is a `row`, a `column` or a `grid` (`layout`,
`columns`).

```json
{
  "type": "capability-map",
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

| Field                                                     | On                     | Meaning                                                                                                                           |
| --------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `layout`                                                  | spec, zone             | `row`, `column` or `grid`. Spec default: a grid of about square shape. Zone default: a row up to 4 cards, else a grid of two rows |
| `columns`                                                 | spec, zone with `grid` | Zones per row (spec) or cards per row (zone)                                                                                      |
| `zone` (or `label`), `sub`, `kind`, `icon`                | zone                   | Title, grey second line, wash colour, icon beside the title                                                                       |
| `id`                                                      | zone, card             | Needed only for `links`                                                                                                           |
| `label`, `sub`/`lines`, `icon`, `kind`, `status`, `badge` | card                   | Golden card. Cards without a kind take the zone's. All cards share one width                                                      |
| `card`                                                    | spec                   | Card size limits `{ minW, maxW, minH }`                                                                                           |
| `gap`                                                     | spec                   | Space between zones in px                                                                                                         |
| `links`                                                   | spec                   | Connectors between cards or zones: `{ from, to, label, note, style, step }`. `step` only turns the line terracotta (main journey) |

`status` sets the card kind: `live` / `existing` / `done` green; `in scope` /
`mvp` / `phase 1` / `new` blue; `planned` / `phase 2` / `enhance` amber;
`phase 3` purple; `future` / `out of scope` grey; `gap` / `retire` / `replace`
red. The key names the statuses you wrote (override with `legendLabels`). A card
of kind `warning` with a `badge` is a conflict: terracotta line and badge.

## capability-map

Domains as zones, capabilities as cards with `status` and an icon, five to a
row. No links.

## sharing-model

One zone per access layer in a `column`, most restrictive first, each with a
`sub` line, and one `link` per layer boundary saying what the next layer opens
up. Use `"legend": false`.

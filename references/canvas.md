# Canvas layout (grid) — architecture diagrams with the Salesforce look

Use this for the architecture family: `solution-architecture`, `integration-architecture`,
`data-cloud-architecture`, `system-landscape`, `data-flow`, `system-context`. Set `"layout": "canvas"` and
`"skin": "salesforce"`. You place cards on a coarse grid; the engine sizes everything, routes every connector and checks
the result. Start from `archistry init <type>` (these types start as a grid).

```json
{ "type": "solution-architecture", "title": "...", "subtitle": "...", "illustrative": true,
  "skin": "salesforce", "layout": "canvas",
  "zones": [ { "id": "ch", "label": "Customer channels", "kind": "user" } ],
  "cards": [ { "id": "chat", "zone": "ch", "col": 0, "row": 1, "label": "Web chat", "icon": "utility/chat", "role": "channel" } ],
  "links": [ { "from": "chat", "to": "de", "label": "Messaging" } ] }
```

## What you write

| Field | Meaning |
| --- | --- |
| `zones[]` | `id`, `label`, `kind` (colour: `salesforce`, `data`, `ai`, `integration`, `engagement`, `security`, `analytics`, `external`, `user`). A zone is drawn around its cards. Optional `rows: [first, last]` stretches it over those rows. |
| `cards[]` | `id`, `zone`, `label`, `icon`, optional `lines` (detail lines under the title), `col`, `row`, `rows` (row span), `role`, `kind`. |
| `col` | Column, left to right, whole numbers. Same column = same x. |
| `row` | Row, top to bottom. Halves are allowed (`1.5`) to sit a card between two rows. |
| `rows` | How many rows a card spans (a hub that receives or sends several connectors spans 2–4). |
| `role` | `card` (white), `focal` (hub, tinted and heavier), `store` (data store), `external` (outside system), `channel` (person or channel). |
| `links[]` | `from`, `to`, `label` (sentence case, no step numbers), `role`: `data` (default grey), `main` (the numbered journey, orange), `api` (blue), `dashed` (write-back, async). |
| `lineLabels` | Renames the line entries in the key, e.g. `{ "main": "Main journey" }`. |

Optional per link: `exit` / `entry` (`E W N S`), `fromAt` / `toAt` (port position along the side), `mid` (position of
the middle segment). Leave them out; the engine chooses.

## How to place cards (this is what makes it look hand-drawn)

1. **Flow reads left to right.** One zone per column group; people and channels on the left, back-office on the right.
2. **Linked cards share a row.** A card that sends a connector to one neighbour goes on that neighbour's row, so the
   connector is a straight line. Check every link.
3. **A hub spans rows.** Give a card that receives or sends 2–4 connectors `rows: 2..4`, covering the rows of the
   cards it talks to. Mark the one or two real hubs `"role": "focal"`.
4. **Cards in different zones align on the same rows.** All zones start on row 0 when they can.
5. **Data and governance go under the main band**, on later rows (a gap of one or two rows) and in their own zone.
6. **Long returns** (write-back, SSO) take the outer lane automatically; do not route them through the middle.
7. **Icon on every card.** Search with `archistry icons search <word>`. Salesforce products have exact icons;
   third-party systems have a logo under `brand/` (SAP, Snowflake, WhatsApp, Okta, Stripe and about 60 more); anything else
   takes a `generic/` line icon (credit card, package, warehouse, key, globe ...). Never leave a card without an icon.
8. **Keep titles short.** A title wider than its card gives a warning. Detail goes in `lines` (at most 3).
9. 12 to 20 cards and 12 to 25 links is the sweet spot. Split the diagram when it needs more.

## What the engine does for you

- Connectors start at the centre of the card's left or right side. Where several connectors share a side they fan out
  at least 12px apart. Nothing leaves a card within 8px of a corner.
- Every bend is a right angle with rounded corners. Long returns use lanes outside the zones. Links never cross a zone
  they do not start or end in unless there is no alternative.
- Cards that face each other and sit nearly level are nudged onto one centre line.
- Labels sit above (or beside) their line on a free spot, never on a card, another label or another connector, and never
  on a zone title or border.
- The header card gets the diagram type as an eyebrow, the title, the description and a small key.

## The geometry gate

Every build checks the finished drawing and prints a NOTE for each breach: a diagonal segment, two connectors sharing a
stretch of line, ports closer than 12px or within 8px of a corner, a connector through a card, a label on a card,
another label or a connector, too many crossings. A link that cannot be routed tidily is still drawn (around the cards)
and flagged. Treat a NOTE as a defect: move one of the two cards onto a shared row or a neighbouring column, rebuild,
and repeat until none remain. Do not hand over a diagram with geometry NOTEs.

## Pixel mode (rarely needed)

Cards with `x`, `y`, `w`, `h` and links with `exit`, `entry`, `fromAt`, `toAt`, `mid` are drawn exactly as given. The
`design` skin reproduces the plain monochrome look. Prefer the grid.

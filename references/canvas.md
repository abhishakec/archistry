# Canvas layout (grid): the architecture family

Use this for `system-landscape`, `solution-architecture`, `integration-architecture`, `data-flow`, `data-cloud-architecture`,
`system-context`, `environment-strategy` and `current-future-state`. Set `"layout": "canvas"`. You place cards on a coarse
grid; the engine sizes everything, routes every connector and checks the result. Start from `archistry init <type>`: it
copies `examples/<type>.json`, a finished grid diagram of that type.

```json
{ "type": "solution-architecture", "title": "...", "subtitle": "...", "illustrative": true, "layout": "canvas",
  "zones": [ { "id": "ch", "label": "Customer channels", "kind": "user" } ],
  "cards": [ { "id": "chat", "zone": "ch", "col": 0, "row": 1, "label": "Web chat", "icon": "utility/chat", "role": "channel" } ],
  "links": [ { "from": "chat", "to": "de", "label": "Messaging" } ] }
```

## What you write

| Field | Meaning |
| --- | --- |
| `zones[]` | `id`, `label`, `kind` (colour: `salesforce`, `data`, `ai`, `integration`, `engagement`, `security`, `analytics`, `external`, `user`, `neutral`). A zone is drawn around its cards. Optional `rows: [first, last]` stretches it over those rows, `pad` / `padRight` widen it. |
| `cards[]` | `id`, `zone`, `label`, `icon`, optional `lines` (detail lines under the title, at most 3), `col`, `row`, `rows` (row span), `role`, `kind`, `status`, `badge`, `w`, `h`. |
| `col` | Column, left to right, whole numbers. Same column = same x. |
| `row` | Row, top to bottom. Fractions are allowed (`1.5`) to sit a card between two rows. |
| `rows` | How many rows a card spans (a hub that receives or sends several connectors spans 2 to 5). |
| `role` | `card` (white), `focal` (hub, soft tint, 1.6px line), `store` (data store), `external` (outside system), `channel` (person or channel). |
| `kind` | Colour of the card's line, from the same list as zones. A role has a default kind (store: data, external: external, channel: user, others: salesforce). |
| `status` | `new`, `keep`, `retire` or `gap`: colours the card (blue, green, red, amber) and puts a small badge on its top edge. Each status used gets an entry in the key. `statusLabels` renames them. For `current-future-state`. |
| `badge` | A free badge text on the card's top edge (coloured by `badgeKind`, default the card's kind). |
| `links[]` | `from`, `to`, `label` (sentence case, no step numbers), `role`: `data` (default grey), `main` (the one journey, terracotta), `api` (blue), `dashed` (write-back, async, return). |
| `lineLabels` | Renames the line entries in the key, e.g. `{ "main": "Main journey" }`. |
| `columnGaps` | Overrides the gap in px after a column: `{ "0": 96 }`. |

Optional per link: `exit` / `entry` (`E W N S`), `fromAt` / `toAt` (port position along the side), `mid` (position of the
middle segment). Leave them out; the engine chooses.

## How to place cards (this is what makes it look hand-drawn)

1. **Flow reads left to right.** One zone per column group; people and channels on the left, back-office on the right.
   Promotion paths (`environment-strategy`) run left to right too: one zone per stage, the release path in `main`.
2. **Linked cards share a row.** A card that sends a connector to one neighbour goes on that neighbour's row, so the
   connector is a straight line. Check every link.
3. **A hub spans rows.** Give a card that receives or sends 2 to 5 connectors `rows`, covering the rows of the
   cards it talks to. Mark the one or two real hubs `"role": "focal"`. A system in the middle (`system-context`) is a tall
   focal card with the actors in one column and the neighbours in another.
4. **Cards in different zones align on the same rows.** All zones start on row 0 when they can.
5. **Data and governance go under the main band**, on later rows (a gap of one or two rows) and in their own zone.
6. **Vertical flow** is a column of cards: put cards one above the other in one column and link them; the engine opens a gap
   for the connector.
7. **Long returns** (write-back, SSO) take the outer lane automatically; do not route them through the middle.
8. **Icon on every card.** Search with `archistry icons search <word>`. Salesforce products have exact icons;
   third-party systems have a logo under `brand/` (SAP, Snowflake, WhatsApp, Okta, Stripe and about 60 more); anything else
   takes a `generic/` line icon. Never leave a card without an icon.
9. **Keep titles short.** A title wider than its card gives a warning. Detail goes in `lines`.
10. 12 to 20 cards and 12 to 25 links is the sweet spot. Split the diagram when it needs more.

## What the engine does for you

- The header card carries the diagram type as an eyebrow, the title, the description and the key. Cards, zones and
  connectors use the shared golden drawing (`drawCard`): white card, hairline in the kind colour, icon beside the title.
- A connector alone on a side starts at that side's centre. Connectors of one kind that must bend to reach the same side
  meet at its centre (merge-at-centre); connectors that run straight to their own neighbours fan out at least 12px apart.
  Nothing leaves a card within 8px of a corner.
- Every bend is a right angle with rounded corners. Links never cross a zone they do not start or end in unless there is no
  alternative.
- Cards that face each other and sit nearly level are nudged onto one centre line.
- Labels sit above (or beside) their line on a free spot, never on a card, another label, another connector, a zone title
  or a zone border.

## The geometry gate

Every build checks the finished drawing and prints a NOTE for each breach: a diagonal segment, two connectors sharing a
stretch of line, ports closer than 12px or within 8px of a corner, a connector through a card, a label on a card,
another label or a connector, too many crossings. A link that cannot be routed tidily is still drawn (around the cards)
and flagged. Treat a NOTE as a defect: move one of the two cards onto a shared row or a neighbouring column, rebuild,
and repeat until none remain. Do not hand over a diagram with geometry NOTEs.

Two links between the same pair of cards (a call and its return) can crowd each other; prefer one link, or put the return
on a different card.

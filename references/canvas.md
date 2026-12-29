# Canvas layout (grid): the architecture family

Use this for `solution-architecture`, `integration-architecture`, `data-flow`,
`data-cloud-architecture` (older form), `system-context`,
`environment-strategy`, `current-future-state`, and the flow-like types
`state-lifecycle`, `defect-lifecycle` and
`omni-channel-routing` (see "Flows, lifecycles and routing" below). Set
`"layout": "canvas"`. You place cards on a coarse grid; the engine sizes
everything, routes every connector and checks the result. Start from
`archistry init <type>`: it copies `examples/<type>.json`, a finished grid
diagram of that type.

```json
{
  "type": "solution-architecture",
  "title": "...",
  "subtitle": "...",
  "illustrative": true,
  "layout": "canvas",
  "zones": [{ "id": "ch", "label": "Customer channels", "kind": "user" }],
  "cards": [
    {
      "id": "chat",
      "zone": "ch",
      "col": 0,
      "row": 1,
      "label": "Web chat",
      "icon": "utility/chat",
      "role": "channel"
    }
  ],
  "links": [{ "from": "chat", "to": "de", "label": "Messaging" }]
}
```

## What you write

| Field        | Meaning                                                                                                                                                                                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `zones[]`    | `id`, `label`, `kind` (colour: `salesforce`, `data`, `ai`, `integration`, `engagement`, `security`, `analytics`, `external`, `user`, `neutral`). A zone is drawn around its cards. Optional `rows: [first, last]` stretches it over those rows, `pad` / `padRight` widen it. `icon` only when the zone is a product or system (a zone named "Service Cloud" gets its own); a zone that groups cards has none. |
| `cards[]`    | `id`, `zone`, `label`, `icon`, optional `lines` (detail lines under the title, at most 3), `col`, `row`, `rows` (row span), `role`, `kind`, `status`, `badge`, `w`, `h`.                                                                                                     |
| `col`        | Column, left to right, whole numbers. Same column = same x.                                                                                                                                                                                                                  |
| `row`        | Row, top to bottom. Fractions are allowed (`1.5`) to sit a card between two rows.                                                                                                                                                                                            |
| `rows`       | How many rows a card spans (a hub that receives or sends several connectors spans 2 to 5).                                                                                                                                                                                   |
| `role`       | `card`, `focal` (hub, soft tint, 1.6px line), `store` (data store), `external` (outside system), `channel` (person or channel), `terminal` (start or end pill), `decision` (a question with branches).                                                                       |
| `kind`       | Colour of the card's line, from the same list as zones. A role has a default kind (store: data, external: external, channel: user, others: salesforce).                                                                                                                      |
| `status`     | `new`, `keep`, `retire` or `gap`: colours the card (blue, green, red, amber) and puts a small badge on its top edge. Each status used gets an entry in the key. `statusLabels` renames them. For `current-future-state`.                                                     |
| `badge`      | A free badge text on the card's top edge (coloured by `badgeKind`, default the card's kind).                                                                                                                                                                                 |
| `links[]`    | `from`, `to`, `label` (sentence case, no step numbers), `role`: `data` (default grey), `main` (the one journey, terracotta), `api` (blue), `dashed` (write-back, async, return, loop back, overflow, fault).                                                                 |
| `lineLabels` | Renames the line entries in the key, e.g. `{ "main": "Main journey" }`.                                                                                                                                                                                                      |
| `columnGaps` | Overrides the gap in px after a column: `{ "0": 96 }`.                                                                                                                                                                                                                       |

Optional per link: `exit` / `entry` (`E W N S`), `fromAt` / `toAt` (port
position along the side), `mid` (position of the middle segment). Leave them
out; the engine chooses.

## One size, level rows

Every type on this page follows the same rules; you do not set sizes for them.

- All boxes get one width, and boxes of one row get one height. The widest text
  sets it, so keep titles and detail lines short and give every box one detail
  line where you can.
- Zones that stand side by side share their top and bottom, and the gaps between
  zones are equal.
- A connector between two boxes on the same row runs straight. Put a supporting
  chain (quality checks, security, data, release tools) in one zone under the
  main band, one box per column, so its links to the band run straight up.
- A card over two rows or more is a tall block: large icon on top, title and
  lines centred under it (see Tall blocks).
  Keep the longest word of its title short.
- `lineLabels.focal: false` leaves the hub out of the key.
- Icons are in colour: product, `standard/` and `brand/` icons, and
  `tile/<name>:<colour>` for the rest, in the colour of the box where that fits.
  `cloud/analytics` is the Tableau mark; do not use it for CRM Analytics.
- A box named `Service Cloud` is pink, and the key says so.

## current-future-state

Read across, one row per system: today on the left, what replaces it beside it,
the hub, then the connected systems and the gaps.

- Put a system and its replacement on the **same row**. All boxes get one width
  and both ends of a connector stand at the same height, so it runs straight. A
  connector can only bend when its two boxes do not share a row.
- Give every card a `status` and leave out `kind` and `role`: the colour is the
  status (red retire, green keep, blue new, amber gap), and the key lists only
  that. A new box is white with a blue border, on a pale blue Salesforce zone; a
  hub named after a Salesforce cloud wears that product's colour (Service Cloud
  pink) as border and fill. Containers have a hairline border; every status box
  stands clear of its zone in light and dark mode, and its badge is solid with
  white text. The hub takes `"role": "focal"` and `rows` over all the rows it
  serves, and is drawn as a tall block.
- The gaps between the zones are all equal: the longest label on a connector
  between two zones sets them. Keep those labels to two or three words.
- Use colour icons: product and `standard/` icons for Salesforce, `brand/` for
  other vendors, `tile/<name>:<colour>` for the rest.
- Write `Sales Cloud` and `Service Cloud`. Check other product names against
  current Salesforce documentation: names change.

## How to place cards (this is what makes it look hand-drawn)

1. **Flow reads left to right.** One zone per column group; people and channels
   on the left, back-office on the right. Promotion paths
   (`environment-strategy`) run left to right too: one zone per stage, the
   release path in `main`.
2. **Linked cards share a row.** A card that sends a connector to one neighbour
   goes on that neighbour's row, so the connector is a straight line. Check
   every link.
3. **A hub spans rows.** Give a card that receives or sends 2 to 5 connectors
   `rows`, covering the rows of the cards it talks to. Mark the one or two real
   hubs `"role": "focal"`. A system in the middle (`system-context`) is a tall
   focal card with the actors in one column and the neighbours in another.
4. **Cards in different zones align on the same rows.** All zones start on row 0
   when they can.
5. **Data and governance go under the main band**, on later rows (a gap of one
   or two rows) and in their own zone.
6. **Vertical flow** is a column of cards: put cards one above the other in one
   column and link them; the engine opens a gap for the connector.
7. **Long returns** (write-back, SSO) take the outer lane automatically; do not
   route them through the middle.
8. **Icon on every card.** Search with `archistry icons search <word>`.
   Salesforce products have exact icons; third-party systems have a logo under
   `brand/` (SAP, Snowflake, WhatsApp, Okta, Stripe and about 60 more); anything
   else takes a coloured tile (`tile/database:navy`). Never leave a card without
   an icon.
9. **Keep titles short.** A title wider than its card gives a warning. Detail
   goes in `lines`.
10. 12 to 20 cards and 12 to 25 links is the sweet spot. Split the diagram when
    it needs more.

## Flows, lifecycles and routing

`state-lifecycle`, `defect-lifecycle` and `omni-channel-routing` use the same grid; only the vocabulary differs.

- **Terminal** (`"role": "terminal"`): the start or end of a flow, a small
  rounded pill (height 32, width from the label, no icon needed). Label it
  "Start" / "End" or with the trigger ("Case updated"). Its colour is neutral
  grey.
- **Decision** (`"role": "decision"`): a plain card with a warning-colour
  hairline and a branch icon (`tile/git_branch:orange`, or your own `icon`); the
  label is the question ("Premium SLA?"). Draw each branch as a link labelled
  `Yes` / `No` or the branch name.
- **Loops and returns**: a link to an earlier column (a reopen, a retry) takes
  `"role": "dashed"`. The engine runs it as a straight pair beside the forward
  link, or, when the cards leave the sides free, round the outside (a U that
  leaves and enters at the centre of the card's top or bottom). A link between
  the same two cards in both directions fans into two parallel lines 12px apart.
- **One-bend links** (a branch that leaves a card's bottom and enters the next
  card's left side) leave from the centre of that side.
- **Lanes** are zones: `omni-channel-routing` uses one zone per lane (Channels,
  Routing and queues, Agents) as columns, so every queue sits on the row of its
  channel and its agent group and the links run straight. Overflow goes in a
  later column of the routing zone on a free row.
- **Vertical decision chains**: decisions in one column, the
  outcome of each on its own row to the right, a hub card (`rows`) collecting
  them. Terminal pills may sit outside any zone. Use `rows: [first, last]` on
  zones that should share top and bottom.
- When a diagram has a terminal or a decision, a card with `rows` also covers
  the extra gap opened between linked cards in its span.
- Flow-style specs (`nodes` / `edges` / `lanes`) are converted
  automatically (start/end to terminals, gateways to decisions, lanes to zones, `kind: exception` edges to dashed
  links) and placed by the engine; hand-place `col`/`row` in a grid spec when
  the result needs tidying.

## What the engine does for you

- The header card carries the diagram type as an eyebrow, the title, the
  description and the key. Cards, zones and connectors use the shared golden
  drawing (`drawCard`): border in the kind colour, icon beside the title. The
  fill follows "Boxes and containers" in [spec-common.md](spec-common.md).
- A connector alone on a side starts or ends at that side's centre. Several
  connectors on one side never merge into one arrow: each keeps its own port and
  they fan out at least 12px apart. Nothing leaves a card within 8px of a
  corner.
- Stacked cards are evenly spaced and aligned (the hand-drawn look): give cards
  in one column consecutive rows, and line cards up across columns where they
  talk to each other. The engine also evens out the gaps in any run of three or
  more stacked cards that are not held level with a partner.
- Crossing connectors hop over each other (line jumps), so a crossing never
  reads as a junction.
- Every bend is a right angle with rounded corners (8px, the same in every type). Links never cross a zone
  they do not start or end in unless there is no alternative.
- Cards that face each other and sit nearly level are nudged onto one centre
  line.
- Labels sit above (or beside) their line on a free spot, never on a card,
  another label, another connector, a zone title or a zone border.

## The geometry gate

Every build checks the finished drawing and prints a NOTE for each breach: a
diagonal segment, two connectors sharing a stretch of line, ports closer than
12px or within 8px of a corner, a connector through a card, a label on a card,
another label or a connector, too many crossings. A link that cannot be routed
tidily is still drawn (around the cards) and flagged. Treat a NOTE as a defect:
move one of the two cards onto a shared row or a neighbouring column, rebuild,
and repeat until none remain. Do not hand over a diagram with geometry NOTEs.

Two links between the same pair of cards (a call and its return) can crowd each
other; prefer one link, or put the return on a different card.

## Tall blocks

A card with `rows` of 2 or more and an icon is drawn as a tall block, not as a
common card: a large icon on top, then the title and the detail lines, centred
in the block. Use it for the one system the others connect to. Keep its `lines`
short, three to six.

## Containers

Zone borders are 1px and lighter than the borders of the cards inside, so the
cards come first. Two zones may stand directly under each other in one column:
the gap between them is made for you.

## System context

- Only the system in scope, its people and the systems it connects to directly.
  No protocols or products behind them: someone outside IT should follow it.
- Group people and systems by who owns them (partner company, our company;
  Salesforce platform, other systems).
- People get a face (`avatar/<name>`), systems a product or tile icon, so the
  two are told apart at a glance.
- One arrow, one direction, one short phrase that says what happens
  (`Registers deals`, `Looks up prices`), never `Uses` or a single noun.
- Every card says in one line what the person or system does.

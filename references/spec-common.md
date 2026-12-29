# Spec fields shared by every diagram type

A spec is one JSON object. `type` selects the diagram; everything else is
content. This block shows the shared fields only; add the boxes and links of
your type (`archistry init <type>` prints a complete spec).

```json
{
  "type": "solution-architecture",
  "title": "Order Management",
  "subtitle": "One short sentence on purpose, scope and message",
  "illustrative": false,
  "meta": {
    "status": "Draft",
    "version": "0.3",
    "date": "2026-11-15",
    "author": "Solution Architecture",
    "client": "Acme"
  },
  "legend": true,
  "viewer": { "highlight": false, "animate": false }
}
```

| Field               | Values                                                                                                           | Notes                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`              | a name from `archistry types`                                                                                    | Aliases are accepted (`erd`, `swimlane`, `gantt`, `aim`, …)                                                                                                                                                                                                                                                                                                                |
| `title`, `subtitle` | text                                                                                                             | `title` names the subject, not the type. `subtitle` is one short sentence on purpose, scope and message, about 110 characters: the header holds two lines, longer text is cut with a NOTE (`description` is accepted as an alias). Without a title no header is drawn and the build prints a NOTE                                                                          |
| `illustrative`      | `true`, `false`                                                                                                  | `true` when any name, owner, number, field or step is a placeholder: the header of the business process types then ends with "(illustrative)"; other types do not show it. `false` when every fact came from the user or the org. Left out, the build prints a NOTE asking for it. Generators set `false`                                                                  |
| `header`            | `"card"` (default), `"band"`, `"plain"`, or `false` to leave it out                                              | `card`: title and subtitle on the left, the Key on the right, at least 10% of the diagram height. `band`: the title on a tinted band, the Key under the diagram. `plain`: the title as text, the Key under the diagram. Any other value (also the older `banner` and `title`) is drawn as `card`, with a NOTE                                                              |
| `meta`              | `status`, `version`, `date`, `author`, `client`, `logo` (icon key)                                               | Card: under the description, or in the key panel when there is no key; `logo` sits by the title                                                                                                                                                                                                                                                                            |
| `legend`            | omitted (automatic), `true`, `false`, or `[{ "kind": "data", "label": "…" }, { "line": "batch", "label": "…" }]` | Automatic: a key appears when two or more colours or line styles carry meaning. With the card header it sits in the header, otherwise under the diagram                                                                                                                                                                                                                    |
| `legendLabels`      | `{ "salesforce": "In scope", "sync": "Replaces" }`                                                               | Rename automatic key entries: colour kinds and line styles (`sync`, `async`, `batch`, `reference`, ...). `false` drops the entry of a colour or a line (on canvas types `data` is the colour: use `lineLabels.data` for that line). The automatic names are product families (`data` reads "Data Cloud / Data 360"), so rename every colour that means something else here |
| `viewer`            | `{ "highlight": bool, "animate": bool }`, both optional, default `false`                                         | HTML defaults only: `highlight` fades all but the hovered or clicked box and its connections, `animate` moves dashes along connectors. `animate` also adds `flowAnimation=1` to every connector in the .drawio. CLI `--highlight` / `--animate` override it                                                                                                                |
| `eyebrow`           | text                                                                                                             | Replaces the small line above the title (the diagram type). Rarely needed                                                                                                                                                                                                                                                                                                  |
| `crossings`         | `"arc"` (default), `"gap"`, `"sharp"`, `"none"`                                                                  | How a connector passes another one: hop over, cut through, angled kink, plain                                                                                                                                                                                                                                                                                              |
| `brand`             | path or object, `false` to ignore a `brand.json` beside the spec                                                 | See `assets/brand/brand.example.json`                                                                                                                                                                                                                                                                                                                                      |

A top-level field no diagram type reads (a typo such as `direcion`) is ignored,
and `build` and `validate` print a `NOTE` with a "did you mean" suggestion. The
note never fails a build.

## Kinds (the colour vocabulary)

Every `kind` is a light tint plus a solid stroke of the same hue. Colour is
classification: a kind you use shows up in the key, so do not use one for
decoration.

### Boxes and containers

The engine picks the fills, so a box never blends into the container behind it.
A page gets one of two looks:

| Look   | When                                                                               | Containers            | Boxes                                            |
| ------ | ---------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------ |
| White  | Swimlanes, agent maps, and pages where boxes share their container's `kind`        | Soft tint             | White with a crisp border in the kind colour     |
| Tinted | Box colours differ inside a container (status, product), and on plans and roadmaps | Neutral, almost white | Very light fill in the kind colour, crisp border |

- Text on a tint has a contrast of at least 7:1; badges are solid with white
  text and no border; the key repeats the fill the boxes wear.
- In a tree the last level stays white, so the levels above it lead. Table cells
  with a coloured value are tinted and their chip is white; the rest stay white.
- The tinted fills are fresh and very light (green `#f5fff8`, blue `#f0f8ff`,
  amber `#fff8eb`, red `#fff5f5`, other kinds equally light); the crisp border
  carries the contrast. `risk-matrix` cells keep a stronger tint, because white
  risk boxes lie on them.
- To get the white look, give the cards the same `kind` as their zone.

| `kind`        | Meaning                             | Aliases                           |
| ------------- | ----------------------------------- | --------------------------------- |
| `salesforce`  | Salesforce core clouds and platform | `sf`, `core`, `crm`               |
| `data`        | Data Cloud / Data 360               | `datacloud`, `data-cloud`         |
| `ai`          | Agentforce, Einstein, AI            | `agentforce`, `agent`, `einstein` |
| `integration` | MuleSoft, middleware, APIs          | `mulesoft`, `middleware`, `api`   |
| `engagement`  | Marketing, commerce, engagement     | `marketing`, `commerce`           |
| `service`     | Service teams (pink, Service Cloud) |                                   |
| `analytics`   | Analytics, reporting                |                                   |
| `security`    | Identity, security, trust           | `identity`                        |
| `external`    | Non-Salesforce and legacy systems   | `ext`, `legacy`, `third-party`    |
| `user`        | People and channels                 | `actor`, `person`, `channel`      |
| `success`     | Live, done, fit                     | `live`, `done`, `fit`             |
| `warning`     | At risk, planned, partial           | `risk`, `planned`, `partial`      |
| `danger`      | Blocked, gap, error                 | `gap`, `blocked`, `error`         |
| `muted`       | Out of scope, future                | `future`, `out-of-scope`          |
| `purple`      | Neutral emphasis / custom           | `custom`                          |
| `neutral`     | White card, grey border (default)   |                                   |

A kind may also be an object:
`"kind": { "fill": "#fff0f6", "stroke": "#c2255c" }`.

## Icons

`"icon": "<category>/<name>"`. About 450 icons ship with the skill and are
embedded in the output, so they render anywhere with nothing to install.

| Category    | Contents                                               | Examples                                                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `product/`  | Product icons from salesforce.com (SVG)                | `product/agentforce`, `product/data_360`, `product/slack`, `product/sales_cloud`, `product/service_cloud`, `product/supply_chain`, `product/revenue_mgmt`, `product/mulesoft`, `product/field_service`, `product/heroku`, `product/customer_360`, `product/net_zero`, `product/small_business` |
| `cloud/`    | Older names for the product icons, and a few more      | `cloud/loyalty`, `cloud/inbox`, `cloud/iot`                                                                                                                                                                                                                                                    |
| `standard/` | SLDS object icons                                      | `standard/account`, `standard/case`, `standard/flow`, `standard/apex`, `standard/prompt_builder`, `standard/knowledge` (prefer `product/` for Agentforce, Data 360, Slack)                                                                                                                     |
| `utility/`  | Monochrome glyphs                                      | `utility/user`, `utility/database`, `utility/integration`, `utility/lock`, `utility/event`, `utility/desktop`                                                                                                                                                                                  |
| `platform/` | Architecture kit: experience, intelligence, data       | `platform/web`, `platform/apps_mobile`, `platform/channel`, `platform/automation`, `platform/data`                                                                                                                                                                                             |
| `industry/` | Industry icons from salesforce.com (SVG)               | `industry/financial_services`, `industry/health`, `industry/life_sciences`, `industry/technology`, `industry/travel`, `industry/retail`                                                                                                                                                        |
| `doctype/`  | File types                                             | `doctype/csv`, `doctype/pdf`, `doctype/excel`                                                                                                                                                                                                                                                  |
| `avatar/`   | People for personas: 16 round faces, own artwork (MIT) | `avatar/long_dark`, `avatar/grey_beard`, `avatar/agent_headset`, `avatar/technician_cap`                                                                                                                                                                                                       |

Use an `avatar/` for a person only (`customer-journey`, `service-blueprint`,
`persona-map`, the people in a `system-context`), not for teams or departments.
Pick the face that suits the person described; ask or choose freely when nothing
is known. A diagram with an avatar offers all of them in the editor's icon
picker. To add one, put a round 100 x 100 SVG in `assets/icons/avatars/`: its
file name is its key.

```bash
archistry icons search knowledge      # find a key
archistry icons list product          # one category
archistry icons show standard/flow    # raw draw.io style, for hand-written XML
```

`tile/<name>:<colour>` draws a `generic/` line icon in white on a coloured tile,
to match the `standard/` icons where no object icon fits: `tile/truck:teal`,
`tile/receipt:purple`. Colours: blue (default), teal, green, orange, red, pink,
purple, indigo, navy.

Short names resolve too (`"icon": "flow"`, `"mulesoft"`, `"data-cloud"`,
`"agentforce"`). An unknown key produces an `icon not found` note and the card
is drawn without an icon.

## Cards

Most engines draw the same card. Fields accepted wherever a card appears:

| Field              | Meaning                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------- |
| `id`               | Unique, used by links. Keep ids short and meaningful (`sales`, `erp`, `t_order`)                              |
| `label`            | Title, 1 to 4 words                                                                                           |
| `sub`              | One grey line under the title (product edition, API name, owner)                                              |
| `items`            | Short bullet list inside the card                                                                             |
| `icon`, `kind`     | As above                                                                                                      |
| `badge`            | Small pill on the top-right corner (`"New"`, `"Phase 2"`)                                                     |
| `status`           | `live`, `in scope`, `planned`, `future`, `gap` … colours the card and adds a status key                       |
| `note` / `tooltip` | Hover text in HTML and draw.io                                                                                |
| `link`             | URL opened on click, `data:page/id,<pageId>` for a page in the same file, or `<name>.html` in the same folder |
| `dashed`           | `true` for a dashed border (proposed, optional)                                                               |

## Line styles (links)

| `style`           | Drawn as            | Use for                          |
| ----------------- | ------------------- | -------------------------------- |
| `sync` (default)  | solid arrow         | real-time request or API call    |
| `async` / `event` | dotted arrow        | events, pub/sub, fire-and-forget |
| `batch`           | dashed arrow        | scheduled or bulk transfer       |
| `bidirectional`   | arrows at both ends | two-way sync                     |
| `reference`       | dashed, open arrow  | dependency, grounding, lookup    |
| `manual`          | dash-dot            | manual or file-based hand-off    |
| `plain`           | no arrow            | association only                 |

Link fields: `from`, `to`, `label`, `style`, `step` (a number, or `true` to
auto-number: turns a static landscape into a walkthrough), `note` (second small
line), `color` (a kind), `fromSide` / `toSide` (`"E"`, `"W"`, `"N"`, `"S"` to
force a side; rarely needed).

## Writing for the layout engine

- Order matters: children are placed in the order written. Put things that talk
  to each other next to each other and most crossings disappear.
- Flow direction follows the data or the process: sources and people on the
  left, consumers on the right, or top to bottom for layered landscapes.
- Gaps grow automatically to fit link labels, so a long link label makes the
  whole diagram wider. Keep them short and move detail to `note`.
- All geometry is snapped to a 10px grid and every connector is routed around
  boxes with explicit waypoints, so draw.io, the HTML page and exported images
  show the same lines.

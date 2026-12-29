# matrix: tables, quadrants, heat grids and boards

One engine, three modes. The type sets the mode.

| Mode     | Types                                                                                                                   |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| table    | `raci`, `fit-gap-analysis`, `permission-matrix`, `traceability-matrix`, `test-strategy`, `persona-map`, `workshop-plan` |
| quadrant | `stakeholder-map`, `prioritization-matrix`, `risk-matrix` (5×5 heat grid)                                               |
| board    | `user-story-map` (aliases `moscow`, `board`, `swot`, `kanban`)                                                          |

## Table

```json
{
  "type": "raci",
  "title": "Service Cloud Rollout",
  "rowHeader": "Activity",
  "roles": ["Sponsor", "Product Owner", "Architect", "BA"],
  "rows": [
    { "section": "Design" },
    { "label": "Solution design", "values": ["I", "C", "A", "R"] }
  ]
}
```

| Field                           | Meaning                                                                                                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns` (or `roles`)          | Strings or `{ label, sub, width, kind, icon }`                                                                                                                                                       |
| `rows`                          | `{ label, sub, cells }` (`values` is an alias of `cells`), or `{ "section": "…" }` for a band. Row and band also take `icon`, a band `kind`. `REQ-001  Name` (two spaces) puts the id under the name |
| cell                            | A string, or `{ "text": "…", "kind": "warning" }` for a chip of its own colour; `sub` adds a line under it                                                                                           |
| `rowHeader`                     | Heading of the first column                                                                                                                                                                          |
| `valueKinds`                    | `{ "Must": "danger" }`: cell values drawn as solid chips, all of one size. Merged over the type's preset                                                                                             |
| `valueLabels`                   | `{ "R": "Responsible" }`: wording for the key; chips that are plain words get a key only with it                                                                                                     |
| `maxColWidth`, `rowHeaderWidth` | Column width limits in px                                                                                                                                                                            |

Presets:

| Type                  | Values that become chips                                                                                                                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `raci`                | `R`, `A`, `C`, `I`, `S` (solid letter badges, `A` in orange; the key spells them out)                                                                                                                                         |
| `fit-gap-analysis`    | `Fit` / `Standard` / `OOTB`, `Config`, `Custom`, `AppExchange`, `Partial`, `Gap`, `N/A`                                                                                                                                       |
| `traceability-matrix` | `Pass`, `Fail`, `Missing`, `Blocked`, `In progress`, `Not run`, `Planned`, `✓`, `—`                                                                                                                                           |
| `permission-matrix`   | `CRUD`, `CRU`, `R` and any other mix show as four squares C R U D, the granted ones solid (`valueKinds` recolours one mix); OWD values are chips (`Private`, `Public Read Only`, `Public Read/Write`, `Controlled by Parent`) |

The table is one panel: a tinted head, hairlines between the rows, tinted bands
for the sections. An empty cell, `-` or `None` is a quiet dash.

Icons come from the usual names: roles and personas (RACI, permission matrix,
persona map), objects (permission matrix), test levels, persona aspects and
sections. Set `icon` on a column, row or section to choose one (a line icon name
such as `truck`, `tile/truck:orange`, `standard/case`, `product/...`), or
`false` for none.

Any other cell is plain wrapped text, so a table can mix chips and prose.

What goes in each type:

- **raci**: `roles` as columns, activities as rows with a `section` per phase.
- **fit-gap-analysis**: a row per requirement; columns Priority, Fit and the
  approach in a few words. Colour the priorities with `valueKinds`
  (`{ "Must": "user", "Should": "analytics", "Could": "external" }`) and explain
  them with `valueLabels`.
- **permission-matrix**: objects as rows, personas or permission sets as
  columns, one CRUD mix per cell. Add a column for the organization-wide default
  when it helps.
- **traceability-matrix**: a row per requirement with its test ids and a status
  per test level.
- **test-strategy**: a row per test level (unit, SIT, UAT, regression,
  performance); columns for scope, owner, environment, tools and exit criteria.

Rules: one `A` per RACI row. Requirement ids in the row label
(`REQ-001  Route cases by skill`). Twelve rows and eight columns is a
comfortable page; split by section beyond that.

## Quadrant (2×2)

```json
{
  "type": "prioritization-matrix",
  "xAxis": { "label": "Delivery effort", "low": "Low", "high": "High" },
  "yAxis": { "label": "Business value", "low": "Low", "high": "High" },
  "quadrants": [
    {
      "label": "Quick wins",
      "sub": "Do first",
      "kind": "success",
      "badge": "Release 1"
    },
    { "label": "Strategic bets", "kind": "salesforce" },
    { "label": "Fill-ins", "kind": "muted" },
    { "label": "Reconsider", "kind": "warning" }
  ],
  "items": [
    { "label": "Case auto-routing", "x": 0.18, "y": 0.86 },
    { "label": "Data Cloud unification", "x": 0.82, "y": 0.88, "kind": "data" }
  ]
}
```

`quadrants` are listed top-left, top-right, bottom-left, bottom-right. Item `x`
and `y` run from 0 (low) to 1 (high). Every item is a white card of one size and
gets the free place nearest to its value inside its quadrant, so cards never
touch and always line up. The solid axis arrows carry the axis name with `low`
and `high`. Two to five items per quadrant look best.

| Field           | Meaning                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| quadrant        | `label`, `sub` (one line: what to do), `kind` (its colour), `icon` (leave it out: a quadrant only groups the cards; a NOTE says so), `badge` (a pill, not on a stakeholder map)  |
| item            | `label`, `x`, `y`, `sub`, `icon` (backlog items: chosen from the label, `false` = none; stakeholders: none), `kind` (own colour, explained in the key), `note` (tooltip), `link` |
| `rank` (item)   | The number on the card. A prioritization matrix sets it itself: quadrant by quadrant, best value for the effort first, when the x axis is effort, cost, complexity, time or risk |
| `stance` (item) | Pill with the stance today: Champion, Supporter, Neutral, Concerned, Critical                                                                                                    |
| `owner` (item)  | Who keeps the contact, one or two words                                                                                                                                          |

- **prioritization-matrix**: without a `sub` a card shows its scores from 1 to
  10, named after the last word of each axis label ("Value 9 · Effort 2").
- **stakeholder-map**: x = interest, y = influence; quadrants "Keep satisfied",
  "Manage closely", "Monitor", "Keep informed". Each quadrant has a solid rail
  with the strategy; `group` names the people in it ("Change makers") and `sub`
  says how you engage them. Give each stakeholder a `sub` (what they decide),
  `stance` and `owner`.

```json
{
  "label": "Security Officer",
  "sub": "Signs off access and data",
  "x": 0.2,
  "y": 0.65,
  "stance": "Concerned",
  "owner": "Architect"
}
```

## Heat grid (risk matrix)

```json
{
  "type": "risk-matrix",
  "grid": 5,
  "xAxis": {
    "label": "Likelihood",
    "labels": ["Rare", "Unlikely", "Possible", "Likely", "Almost certain"]
  },
  "yAxis": {
    "label": "Impact",
    "labels": ["Negligible", "Minor", "Moderate", "Major", "Severe"]
  },
  "items": [
    {
      "id": "R1",
      "label": "Poor migrated data",
      "x": 4,
      "y": 4,
      "note": "Duplicate accounts in the legacy CRM",
      "response": "Mitigate",
      "action": "Cleanse now, run two mock loads",
      "owner": "Data lead"
    }
  ]
}
```

Item `x` and `y` are cell numbers from 1. The score is likelihood x impact and
sets the colour (on a 5x5 grid): low 1 to 4, medium 5 to 9, high 10 to 12,
extreme 15 to 25. An empty cell shows its score, a risk sits in its cell with
its number and name; a crowded cell shows only the numbers. Keep names to two or
three words.

The register beside the map lists the risks, highest score first: `id` (or a
number at the start of the label, else R1, R2 and so on), `label`, `note` (the
cause), `response` (Avoid, Mitigate, Transfer, Accept), `action` (what is being
done) and `owner`. Without a `response` it shows the usual one of its level.

`heatLabels` (`{ "success", "warning", "danger", "extreme" }`) replaces the
words in the key, for example `"danger": "High: mitigate now"`. With `danger`
but no `extreme` the map has three levels. `"heat": true` makes a heat grid of a
2x2.

## Board

```json
{
  "type": "user-story-map",
  "columns": [
    { "label": "Plan the day", "sub": "Dispatcher", "kind": "salesforce" },
    { "label": "Do the job", "kind": "data" }
  ],
  "rows": [
    {
      "label": "MVP",
      "sub": "Paperless visits in one region",
      "cells": [
        [{ "label": "See today's appointments", "badge": "3" }],
        ["Capture work steps"]
      ]
    },
    {
      "label": "Later",
      "sub": "AI help on every visit",
      "cells": [[], [{ "label": "Agentforce troubleshooting", "kind": "ai" }]]
    }
  ]
}
```

| Field                      | Meaning                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `columns`                  | `{ label, sub, kind, icon, note, cards }`. Without `rows`, put `cards` on each column (MoSCoW, kanban)                              |
| `rows`                     | `{ label, sub, kind, icon, note, cells }` where `cells[i]` is the list of cards under column `i` (story map slices, SWOT rows)      |
| card                       | A string or `{ label, sub, badge, kind, icon, note }`. `badge` is a solid chip: a number reads as story points, text stays as it is |
| `cardWidth`, `cardsPerRow` | Card width (default 200, wider when few columns would leave the page narrow) and how many cards sit side by side in a cell          |
| `backbone`                 | `true` or `false`: draw the columns as arrows. Default: arrows when the rows have labels, plain heads for SWOT and MoSCoW           |
| `phaseLabel`               | The words left of the arrows, "Activity" by default                                                                                 |
| `totals`                   | `false` hides the sum of points under a row; it shows when every card of the row has points                                         |

Every card has the same size, set by the longest one: keep titles to two lines
(about 40 characters). A card of kind `ai` keeps the colour of its column and
wears the Agentforce mark, which the key explains (`legendLabels.ai` words it).
Usual column and row names get an icon by themselves when all of them have one;
name an `icon` to choose (`"calendar"`, `"product/field_service"`), or `false`
for none.

Story map: columns are the user's activities in order (the backbone), `sub` is
who does them; rows are release slices with their goal in `sub`. Give each
activity its own `kind` and leave the kind off the rows. MoSCoW: four columns,
no rows. SWOT: two columns (helpful, harmful) and two rows (internal, external).

## Discovery tables: persona-map and workshop-plan

Both use the table mode (aspects or sessions as rows) and the same fields as
above.

- **persona-map** (aliases `persona`, `personas`, `user-personas`): one column
  per persona (`label` = persona, `sub` = headcount or segment, `kind` for the
  colour of its card, `icon` for the face, such as `avatar/agent_headset`); rows
  are aspects: Goals, Pains, Key tasks, Channels and devices, "Salesforce must",
  Priority. Keep each cell to one short line; a priority row can use
  `{ "text": "Phase 1", "kind": "success" }` chips. Four to five personas fit a
  page. A cell in double quotes is set in italics (a row "In their words"). With
  `section` rows it is drawn as a plain table.
- **workshop-plan** (aliases `workshop-agenda`, `discovery-plan`): drawn as a
  calendar: a coloured arrow and column per `{ "section": "Day 1: Context" }`
  (its `kind` sets the colour) and a card per session with its time as a chip
  (`"view": "table"` keeps a plain table; `icon` on a row sets the picture of
  the session). Columns Time, Topic, Attendees, Output. Name the output artefact
  (for example "As-is swimlanes") so each session maps to a diagram.

```json
{
  "type": "persona-map",
  "rowHeader": "",
  "columns": [
    { "label": "Service Agent", "sub": "120 users", "kind": "salesforce" },
    { "label": "Field Technician", "kind": "data" }
  ],
  "rows": [
    {
      "label": "Goals",
      "bold": true,
      "cells": ["Resolve on first contact", "Fix in one visit"]
    },
    {
      "label": "Pains",
      "bold": true,
      "cells": ["Five screens per call", "No parts history"]
    }
  ]
}
```

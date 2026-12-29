# journey: customer journey maps and service blueprints

Types: `customer-journey` (aliases `journey-map`, `user-journey`) and
`service-blueprint`. Both are a grid of phases (columns) by rows.

```json
{
  "type": "customer-journey",
  "title": "Broadband Fault (As-Is)",
  "persona": {
    "name": "Priya, home-working customer",
    "role": "Residential broadband",
    "goal": "Get my connection back today",
    "scenario": "Internet drops before a client call"
  },
  "phases": ["Notice the problem", "Seek help", "Diagnose", "Resolution"],
  "rows": [
    {
      "label": "Doing",
      "cells": [
        "Restarts router",
        "Calls support",
        "Repeats details",
        "Engineer fixes line"
      ]
    },
    {
      "label": "Touchpoints",
      "style": "chips",
      "cells": [["Router app"], ["IVR", "Phone"], ["Phone"], ["Engineer"]]
    },
    { "emotion": true },
    {
      "label": "Pain points",
      "kind": "danger",
      "cells": ["No outage alert", "22 min wait", "No shared history", ""]
    },
    {
      "label": "Opportunities",
      "kind": "success",
      "cells": [
        "Proactive notification",
        "Agentforce self-service",
        "Single case timeline",
        "Automatic credit"
      ]
    }
  ],
  "emotion": [
    { "score": -1, "label": "Worried" },
    { "score": -2, "label": "Frustrated" },
    -2,
    1
  ]
}
```

| Field                                                                 | Meaning                                                                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `persona`                                                             | Optional banner: `name`, `role`, `goal`, `scenario`, `expects`, `sections`, `icon`                             |
| `phases`                                                              | Strings or `{ label, sub, kind }`. Four to seven                                                               |
| `rows`                                                                | In display order. Each row has one cell per phase                                                              |
| row `cells`                                                           | A string, or a list of strings (bullets; with `"style": "chips"` they become pills)                            |
| row `kind`                                                            | Tints the row: `danger` for pain points, `success` for opportunities, `salesforce` / `external` for stage rows |
| row `chipKind`                                                        | Colour of the chips                                                                                            |
| `{ "emotion": true }`                                                 | Where the emotion curve goes among the rows (at the end if omitted)                                            |
| `emotion`                                                             | One entry per phase: a number from -2 to 2, or `{ score, label }`                                              |
| `{ "divider": "Line of visibility" }`                                 | A dashed line on the border between two lanes (service blueprint)                                              |
| `phaseLabel`, `emotionLabel`, `lowLabel`, `labelWidth`, `columnWidth` | Wording ("Stage", the name of the feeling row, "Lowest point") and sizing                                      |

## Customer journey

One person and one scenario per map; as-is and to-be are two maps. The engine
draws each stage as a solid arrow in its own colour and repeats that colour down
the column. Write cells from the customer's side, in their words, two lines at
most.

| Row                   | How it is drawn                                                                      |
| --------------------- | ------------------------------------------------------------------------------------ |
| **Doing**             | White boxes with the stage colour as border. Leave out `kind`                        |
| **Thinking**          | A quote in italics on a light tint (automatic; `"style": "quote"` for other rows)    |
| **Touchpoints**       | `"style": "chips"`: pills in the stage colour                                        |
| `{ "emotion": true }` | A smooth line with a face per stage; the first lowest score is marked "Lowest point" |
| **Pain points**       | `"kind": "danger"`: red                                                              |
| **Opportunities**     | `"kind": "success"`: green, straight under the pain point each one answers           |
| **Owner**             | `"style": "chips"`: the team that takes each opportunity on                          |
| **Systems**           | `"style": "chips"`: one line per product with its icon, found by name                |

- A chip may be `{ "label": "Billing system", "icon": "tile/receipt:red" }` when
  the name has no icon of its own.
- An emotion entry may carry `"moment": "Moment of truth"` for a tag of its own.
  Scores may be halves (-1.5), so that a run of bad stages still shows its
  lowest.
- Usual row names get a line icon; `"icon"` on a row picks another.
- `persona.icon` is the face of the person, `"avatar/wavy_brown"`; list them
  with `archistry icons list avatar`. Without one a stand-in is drawn and a NOTE
  asks you to choose.
- `persona.expects` adds a third section beside the goal and the scenario;
  `persona.sections` adds any others:
  `[{ "title": "Devices", "text": "Phone and laptop" }]`. They stand side by
  side and wrap to a second row when there are many.
- In the HTML editor the banner has a title, a subtitle and a list of sections
  to add, edit or delete. A point on the feeling line has its word and its face;
  a new face does not move the point.

## Service blueprint

Same look as the journey map, plus the three lines of a blueprint and arrows
across them. Run `archistry init service-blueprint` for a full example.

```json
{
  "type": "service-blueprint",
  "phaseLabel": "Step",
  "persona": {
    "name": "Maya, appliance owner",
    "goal": "Get it fixed in one visit"
  },
  "phases": ["Report fault", "Diagnose", "Repair"],
  "rows": [
    {
      "label": "Evidence",
      "style": "chips",
      "cells": [["Mobile app"], ["Chat"], ["Service report"]]
    },
    { "label": "Customer actions", "cells": ["…", "…", "…"] },
    { "divider": "Line of interaction", "arrows": ["down", "both", "both"] },
    { "label": "Front stage", "sub": "Visible", "cells": ["…", "…", "…"] },
    { "divider": "Line of visibility", "arrows": "down" },
    { "label": "Back stage", "sub": "Not visible", "cells": ["…", "…", "…"] },
    { "divider": "Line of internal interaction", "arrows": "down" },
    { "label": "Support processes", "cells": ["…", "…", "…"] },
    {
      "label": "Systems",
      "style": "chips",
      "cells": [["Agentforce"], ["Service Cloud"], ["Field Service"]]
    },
    {
      "label": "Target time",
      "style": "chips",
      "summary": true,
      "cells": [["5 min"], ["10 min"], ["1 hour"]]
    },
    { "label": "Fail points", "kind": "danger", "cells": ["…", "…", "…"] }
  ]
}
```

- **Front stage** is what staff or an agent do in sight of the customer, **back
  stage** what staff do out of sight, **support processes** the automatic or
  internal steps behind them. Do not put automation in the back stage.
- Keep the three lines in that order, and customer actions straight above the
  line of interaction, so the arrows join the right rows.
- `arrows` on a line: `down` (default), `up`, `both` (the two sides must agree)
  or `none`, one for all steps or a list. `false` leaves them out. They join the
  boxes of the rows on either side; a row of chips takes none. The key explains
  them; `arrowLabels: { "one": "…", "both": "…" }` renames them.
- Everything below the line of visibility lies on a darker ground. A row with
  `"summary": true` starts a block of its own on the light ground: target time,
  fail points, metrics.
- Every customer action should have something under it; an empty column under a
  step is a finding worth pointing out.

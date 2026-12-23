# journey — customer journey maps and service blueprints

Types: `customer-journey` (aliases `journey-map`, `user-journey`) and
`service-blueprint`. Both are a grid of phases (columns) by rows.

```json
{
  "type": "customer-journey",
  "title": "Broadband Fault — Customer Journey (As-Is)",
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

| Field                                                     | Meaning                                                                                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `persona`                                                 | Optional banner: `name`, `role`, `goal`, `scenario`, `icon`                                                    |
| `phases`                                                  | Strings or `{ label, sub, kind }`. Four to seven                                                               |
| `rows`                                                    | In display order. Each row has one cell per phase                                                              |
| row `cells`                                               | A string, or a list of strings (bullets; with `"style": "chips"` they become pills)                            |
| row `kind`                                                | Tints the row: `danger` for pain points, `success` for opportunities, `salesforce` / `external` for stage rows |
| row `chipKind`                                            | Colour of the chips                                                                                            |
| `{ "emotion": true }`                                     | Where the emotion curve goes among the rows (at the end if omitted)                                            |
| `emotion`                                                 | One entry per phase: a number from -2 to 2, or `{ score, label }`                                              |
| `{ "divider": "Line of visibility" }`                     | A dashed line on the border between two lanes (service blueprint)                                              |
| `phaseLabel`, `emotionLabel`, `labelWidth`, `columnWidth` | Wording and sizing                                                                                             |

## Customer journey

One person and one scenario per map; as-is and to-be are two maps. The engine
draws each stage as a solid arrow in its own colour and repeats that colour down
the column. Write cells from the customer's side, in their words, two lines at
most.

| Row               | How it is drawn                                                                  |
| ----------------- | -------------------------------------------------------------------------------- |
| **Doing**         | White boxes with the stage colour as border. Leave out `kind`                    |
| **Thinking**      | A quote in italics on a light tint (automatic; `"style": "quote"` for other rows) |
| **Touchpoints**   | `"style": "chips"`: pills in the stage colour                                    |
| `{ "emotion": true }` | A smooth line with a face per stage; the first lowest score is marked "Lowest point" |
| **Pain points**   | `"kind": "danger"`: red                                                          |
| **Opportunities** | `"kind": "success"`: green, straight under the pain point each one answers       |
| **Owner**         | `"style": "chips"`: the team that takes each opportunity on                      |
| **Systems**       | `"style": "chips"`: one line per product with its icon, found by name            |

- A chip may be `{ "label": "Billing system", "icon": "tile/receipt:red" }` when
  the name has no icon of its own.
- An emotion entry may carry `"moment": "Moment of truth"` for a tag of its own.
  Scores may be halves (-1.5), so that a run of bad stages still shows its lowest.
- Usual row names get a line icon; `"icon"` on a row picks another.
- `persona.expects` adds a third fact beside the goal and the scenario.

## Service blueprint

```json
{
  "type": "service-blueprint",
  "phaseLabel": "Step",
  "phases": ["Report fault", "Diagnose", "Repair"],
  "rows": [
    { "label": "Customer actions", "kind": "user", "cells": ["…", "…", "…"] },
    {
      "label": "Evidence",
      "style": "chips",
      "cells": [["Mobile app"], ["Chat"], ["Service report"]]
    },
    { "divider": "Line of interaction" },
    {
      "label": "Front stage",
      "sub": "Visible to customer",
      "kind": "salesforce",
      "cells": ["…", "…", "…"]
    },
    { "divider": "Line of visibility" },
    {
      "label": "Back stage",
      "sub": "Not visible",
      "kind": "external",
      "cells": ["…", "…", "…"]
    },
    { "divider": "Line of internal interaction" },
    {
      "label": "Systems",
      "style": "chips",
      "chipKind": "data",
      "cells": [["Agentforce"], ["Service Cloud"], ["Field Service"]]
    }
  ]
}
```

Keep the three lines in that order. Every customer action should have something
under it; an empty column under a step is a finding worth pointing out.

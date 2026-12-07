# blocks — zones of cards on a grid

Types: `capability-map`, `sharing-model`, `automation-map`. (The linked
architecture types use the canvas engine, see canvas.md.)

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

## automation-map

Aliases `order-of-execution`, `automation-audit`, `trigger-map`,
`automation-inventory`, `trigger-order`. Answers: what fires when a record of
one object is saved, in what order, and where is the order not guaranteed? Use
it to audit an inherited org, to plan a trigger or flow consolidation, and to
explain a "why did this field change" problem. One object per diagram. It is not
the logic inside one flow (`flow-logic`) and not a status field
(`state-lifecycle`).

**Start from the repo.** With SFDX source, generate the spec and edit it:

```bash
archistry automation-from-sfdx ./ --object Account -o diagrams/account-automation.json
archistry automation-from-sfdx ./        # no --object: lists the objects with automation
```

It reads Apex triggers (`*.trigger` and the status in `*.trigger-meta.xml`),
record-triggered flows, Process Builder processes, validation, duplicate,
assignment, auto-response and escalation rules, workflow rules, roll-up summary
fields on parent objects and asynchronous flow paths. Inactive items are counted
but not drawn (`--include-inactive` draws them in grey). It reads only what is
in the repository: automation from installed managed packages, anything not yet
retrieved, and flows that run on a schedule or a platform event are not shown.
The single-file `.object` format is read for validation rules and roll-ups only.

**Shape.** A flowchart of the order of execution. The steps run down the left,
joined by arrows (the step number starts the `zone` title), and each step's
automations sit beside it. The save to the database (7) and the commit (19) are
stops on the way. When a workflow rule updates a field, a dashed box says that
only the update triggers run again. A zone with no number (delete handling)
starts a flow of its own. An arrow joins two flows only when both state a "run order". Only steps
that contain something are drawn. `"view": "grid"` gives the older grid.

```json
{
  "type": "automation-map",
  "title": "Account — Automation Map",
  "subtitle": "What runs, and in what order, when an Account record is saved",
  "illustrative": true,
  "layout": "grid",
  "columns": 2,
  "children": [
    {
      "zone": "3 · Before-save flows",
      "sub": "Record-triggered flows that run before the record is saved",
      "kind": "salesforce",
      "layout": "grid",
      "columns": 2,
      "children": [
        {
          "id": "f1",
          "label": "Account Set Defaults",
          "sub": "create",
          "kind": "warning",
          "badge": "No run order: by activation date"
        },
        {
          "id": "f2",
          "label": "Account Tier Rollout",
          "sub": "create & update · run order 100"
        }
      ]
    }
  ]
}
```

| Zone (step in the Apex Developer Guide) | Cards                                                        |
| --------------------------------------- | ------------------------------------------------------------ |
| 3 Before-save flows                     | Record-triggered flows, sorted into run order                |
| 4 Before triggers                       | Apex triggers with `before` events                           |
| 5 Validation rules, 6 Duplicate rules   | Active rules                                                 |
| 8 After triggers                        | Apex triggers with `after` events                            |
| 9-10 Assignment and auto-response rules | Lead and Case rule sets                                      |
| 11 Workflow rules, 13 Process Builder   | Legacy automation: grey, migrate to flows                    |
| 12 Escalation rules                     | Case escalation                                              |
| 14 After-save flows                     | Record-triggered flows, sorted into run order                |
| 16-17 Roll-up summaries                 | Parent roll-up fields that recalculate                       |
| 20 After commit                         | Asynchronous paths in flows                                  |
| On delete or undelete                   | A separate sequence: delete triggers and before-delete flows |

**What is flagged, and why.** Colours: flows blue, Apex triggers purple,
declarative rules teal, legacy and inactive grey, conflicts get the single
terracotta accent (line and badge) and are named in the key as "Order not guaranteed or not set".

- **Order not guaranteed on an event (Apex).** Two or more active triggers on the same
  object for the same event run in no guaranteed order.
  The badge names the shared events, for example "Order not guaranteed on update".
- **Order not guaranteed (Process Builder).** Two or more active processes on an
  object run in no guaranteed order.
- **No run order: by activation date (flows).** Before-save flows and after-save flows can have
  a run order from 1 to 2,000. Orders 1 to 1,000 run first in ascending order,
  flows without an order run next by activation date, and orders 1,001 to 2,000
  run last; equal values run alphabetically by API name. A flow without an order
  therefore has a known place relative to the ordered ones, and is flagged only
  when another flow without an order shares one of its events: those two follow
  activation dates, which are not in the source. Ordered flows are never
  flagged, and the cards are sorted into run order.
- **Field updates re-run triggers.** A workflow field update runs the before and
  after update triggers one more time; the workflow zone says so.

The step numbers come from the Apex Developer Guide page "Triggers and Order of
Execution" (checked 2026-12-07). Salesforce renumbers the steps between
releases, so check the page for the API version you target before you quote a
number.

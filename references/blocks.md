# blocks — zones, cards and connectors

Types: `system-landscape`, `solution-architecture`, `integration-architecture`,
`data-cloud-architecture`, `data-flow`, `system-context`, `capability-map`,
`sharing-model`, `environment-strategy`, `automation-map`.

Follows the Salesforce Diagramming Framework: cards are the only building block,
zones group them by boundary or domain, connectors carry the integration detail.

## Shape of the spec

```json
{
  "type": "solution-architecture",
  "title": "…",
  "layout": "row",
  "children": [
    {
      "zone": "Customer Channels",
      "kind": "user",
      "children": [
        {
          "id": "portal",
          "label": "Customer Portal",
          "sub": "Experience Cloud",
          "icon": "product/experience_cloud"
        }
      ]
    },
    {
      "zone": "Salesforce Platform",
      "kind": "salesforce",
      "layout": "grid",
      "columns": 2,
      "children": [
        {
          "id": "service",
          "label": "Service Cloud",
          "icon": "product/service_cloud"
        },
        {
          "id": "agent",
          "label": "Agentforce",
          "icon": "standard/agent_astro",
          "kind": "ai",
          "badge": "New"
        }
      ]
    }
  ],
  "links": [{ "from": "portal", "to": "service", "label": "HTTPS", "step": 1 }]
}
```

A child with `children` is a **zone**; anything else is a **card**. Zones nest
(zone → sub-zone → cards), three levels at most.

| Field               | On               | Meaning                                                                                                                    |
| ------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `layout`            | spec, zone       | `row`, `column` or `grid`. Default: top level `row`; a zone of cards `column`; a zone of zones `row`                       |
| `columns`           | zone with `grid` | Cards per row                                                                                                              |
| `zone` (or `label`) | zone             | Title, top-left                                                                                                            |
| `sub`               | zone             | Grey second line under the title                                                                                           |
| `kind`              | zone, card       | Zone: tinted background and border. Card: its own colour; cards without a kind take the zone's border on white             |
| `icon`              | zone, card       |                                                                                                                            |
| `gap`, `padding`    | spec, zone       | Override spacing in px (rarely needed; gaps already grow to fit link labels)                                               |
| `width`, `height`   | card, zone       | Minimum size in px                                                                                                         |
| `compact`           | spec             | Small cards, tight spacing. Default when there are no links (capability maps)                                              |
| `links`             | spec             | See line styles in spec-common.md. Link to cards. A link may target a zone only if no link targets a card inside that zone |

## Choosing the level

| Type                                    | Show                                                                                                                                                                          | Leave out                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `system-landscape`                      | Every system in scope, grouped by domain. Unlabelled or coarse connectors. `layout: "column"` with one band per layer reads well                                              | Protocols, objects                             |
| `solution-architecture`                 | The systems in ONE solution, with numbered and labelled connectors                                                                                                            | Systems not touched by this solution           |
| `integration-architecture`              | Each interface with pattern, protocol and timing: `label` = "Request-reply · REST", `note` = "Tax quote, < 2 s". Group MuleSoft APIs by layer (experience / process / system) | UI detail                                      |
| `data-flow` / `data-cloud-architecture` | Stages as zones in a row (connect → ingest → harmonise → analyse → act); links carry cadence                                                                                  | Field-level mapping (use `data-cloud-mapping`) |
| `system-context`                        | People on the left, the solution in the middle, dependencies on the right                                                                                                     | Internal components                            |
| `capability-map`                        | Domains as zones, capabilities as compact cards with `status`. No links                                                                                                       | Systems                                        |
| `sharing-model`                         | One zone per access layer in a `column`, most restrictive first. `"legend": false`                                                                                            |                                                |
| `environment-strategy`                  | One zone per stage (develop → integrate → verify → stage → run); links are promotions                                                                                         |                                                |

## Layout guidance

- **Zones on one axis.** Columns for flows that read left to right; stacked
  bands for layered landscapes.
- **Order children by who talks to whom.** The router avoids boxes but cannot
  fix a bad order.
- **Hub and spoke:** put the hub in its own zone between the spokes.
- **About 25 cards per page.** Past that, split landscape from solution views.
- **Walkthroughs:** add `"step": 1, 2, 3…` to links and narrate the steps in
  your document.
- **Detail on a link:** `label` for what a reader must see, `note` for the
  second line, `tooltip` for the rest.

## Capability map

```json
{
  "type": "capability-map",
  "layout": "column",
  "children": [
    {
      "zone": "Resolve",
      "kind": "salesforce",
      "layout": "grid",
      "columns": 5,
      "children": [
        { "label": "Case management", "status": "live" },
        { "label": "AI agent deflection", "status": "in scope" },
        { "label": "Returns and refunds", "status": "gap" }
      ]
    }
  ]
}
```

Statuses and colours: `live` / `existing` / `done` green; `in scope` / `mvp` /
`phase 1` / `new` blue; `planned` / `phase 2` / `enhance` amber; `phase 3`
purple; `future` / `out of scope` grey; `gap` / `retire` / `replace` red. The
key lists the statuses you used.

## Checklist

- Every card has an `id` if a link refers to it; ids are unique.
- Salesforce products use product icons or the `salesforce` kind; external
  systems use `external`.
- Every connector at solution or integration level has a label.
- Line styles mean what the key says (sync, async, batch).
- The diagram answers one question at one level.

## current-future-state

Aliases `as-is-to-be`, `current-vs-future`, `gap-overview`. Two zones in a row:
"Current state" (`kind: "external"`) on the left, "Future state"
(`kind: "salesforce"`) on the right, each a `column` of cards. Colour current
pain points `danger` or `warning`; use product icons on the future cards. Links
run left to right and carry the change: `replaces`, `retired`, `new`,
`integrated`, `migrated`. Order both columns so the links stay horizontal; one
link per current item. About 6 to 8 cards a side.

```json
{
  "type": "current-future-state",
  "children": [
    {
      "zone": "Current state",
      "kind": "external",
      "children": [
        { "id": "c1", "label": "Legacy CRM" },
        { "id": "c2", "label": "Shared mailbox", "kind": "danger" }
      ]
    },
    {
      "zone": "Future state",
      "kind": "salesforce",
      "children": [
        {
          "id": "f1",
          "label": "Service Cloud",
          "icon": "product/service_cloud"
        },
        { "id": "f2", "label": "Email-to-Case" }
      ]
    }
  ],
  "links": [
    { "from": "c1", "to": "f1", "label": "replaces" },
    { "from": "c2", "to": "f2", "label": "retired" }
  ]
}
```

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

**Shape.** The `blocks` engine with a two-column grid of zones, one zone per
phase of the order of execution, and the phase number in the zone title. Only
phases that contain something are drawn.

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
          "badge": "No run order set"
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
declarative rules teal, legacy and inactive grey, conflicts amber with a badge.

- **Order not guaranteed (Apex).** Two or more active triggers on the same
  object for the same event run in no guaranteed order.
- **Order not guaranteed (Process Builder).** Two or more active processes on an
  object run in no guaranteed order.
- **No run order set (flows).** Before-save flows and after-save flows can have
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
Execution" (checked 2026-11-30). Salesforce renumbers the steps between
releases, so check the page for the API version you target before you quote a
number.

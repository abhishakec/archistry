# flow: processes, pipelines and branches

Types on this engine: `business-process-overview` and `business-process-detail`
(BPMN-style swimlanes; `business-process` is an alias of the detail type),
`devops-pipeline`, `branching-strategy`. The Agent Instruction Diagram uses the
same engine with its own step kinds; see [aim.md](aim.md).

**Not here:** `flow-logic` is in [flowbuilder.md](flowbuilder.md);
`state-lifecycle`, `defect-lifecycle` and `omni-channel-routing` are grid
diagrams, see "Flows, lifecycles and routing" in [canvas.md](canvas.md).

**One box size:** steps share one width and height by default, start and end
pills share a size, and decisions share a size. A step with a `badge` (a
sub-process link, for example) may be wider. `"nodeWidth": 240` at the top of
the spec sets the step width by hand; a node's own `width` still wins. Give
steps coloured `tile/<name>:<colour>` icons that follow the lane or status
colour.

## Shape of the spec

```json
{
  "type": "business-process-detail",
  "title": "Quote to Order (To-Be)",
  "direction": "LR",
  "lanes": [
    { "id": "rep", "label": "Sales Rep", "kind": "user" },
    { "id": "sf", "label": "Salesforce", "kind": "salesforce" }
  ],
  "nodes": [
    {
      "id": "start",
      "kind": "start",
      "label": "Opportunity at Proposal",
      "lane": "rep"
    },
    {
      "id": "quote",
      "kind": "user",
      "label": "Build quote",
      "sub": "Products, discounts",
      "lane": "rep",
      "icon": "utility/user"
    },
    {
      "id": "check",
      "kind": "gateway",
      "label": "Discount > 15%?",
      "lane": "sf"
    },
    { "id": "end", "kind": "end", "label": "Closed Won", "lane": "rep" }
  ],
  "edges": [
    { "from": "start", "to": "quote" },
    { "from": "quote", "to": "check" },
    { "from": "check", "to": "end", "label": "No" }
  ]
}
```

| Field            | Meaning                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `direction`      | `LR` (default for processes, lifecycles, pipelines) or `TB`                                                                                        |
| `lanes`          | Swimlanes: `{ id, label, kind }`. With lanes, every node needs `lane`. Give process diagrams lanes                                                 |
| `nodes`          | `{ id, kind, label, sub, lane, icon, color, badge, link, tooltip }`. `rank` (0, 1, 2 ...) moves a step to a later column, `width` is rarely needed |
| `edges`          | `{ from, to, label, kind, main, meaning }`. `sameRank: true` lets both ends share a column                                                         |
| `nodeWidth`      | One width for all steps, in px                                                                                                                     |
| `gap`, `spacing` | Gap between columns, and between boxes in one column, in px. Leave them out unless labels collide                                                  |
| `wrap`           | Without lanes: continue on a new row after this many columns (long linear flows)                                                                   |

**Lane colours:** on a `business-process-overview` each team lane without a
colour of its own (kind `user` or `external`) gets a soft colour in turn; on a
`business-process-detail` those lanes are light grey, so lanes with a kind stand
out.

**Swimlane layout** (left to right): a step in another lane may share its
predecessor's column (one straight vertical run); a step in the same lane takes
the next column. The engine tries three column-sharing modes and keeps the page
nearest 1.9:1. Lanes sit back to back as in BPMN, sized to their content. Loops
(back-edges) run on an outer corridor above or below the lanes when the columns
are clear, so keep lanes ordered so that a loop's two ends sit in neighbouring
lanes. The Agent Instruction Diagram puts each kind of step (reasoning, actions,
prompt templates, handoff) in its own lane unless `wrap` or `lanes` is given.

Layout is automatic: a node sits one column after its latest predecessor; loops
back are detected and routed around. Ids `start` and `end` used in an edge
without a matching node are created as plain terminals.

## Node kinds

| `kind`                        | Shape                                                             | Use for                                                                                                                                                       |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`, `end`                | soft pill (green start, grey end; a small circle when unlabelled) | Trigger and outcome. Label them ("Order placed", "Case closed"); an `icon` with a coloured tile (`standard/*`, `tile/*`) is drawn as a circle at the left end |
| `task` (default)              | white card, blue border                                           | A step                                                                                                                                                        |
| `user`                        | card                                                              | Manual step by a person; add `"icon": "utility/user"`                                                                                                         |
| `system`, `service`, `script` | blue tinted card                                                  | Automated step; `sub` says what it is ("Automation", "Approval process"); name a tool only on a pipeline                                                      |
| `ai`                          | indigo card                                                       | Step done by an agent or model                                                                                                                                |
| `manual`                      | grey card                                                         | Offline or outside any system                                                                                                                                 |
| `subprocess`                  | card; add `badge`, `link` and an `icon`                           | A step detailed in another diagram                                                                                                                            |
| `gateway` / `decision`        | diamond                                                           | A question. Label ≤ 2 characters (`X`, `+`) draws a small BPMN gateway                                                                                        |
| `event`                       | double circle                                                     | Timer, message, wait                                                                                                                                          |
| `data`                        | cylinder                                                          | Data store                                                                                                                                                    |
| `document`                    | document shape                                                    | Document or report                                                                                                                                            |
| `state`                       | pill                                                              | Status in a lifecycle; `sub` for a qualifier                                                                                                                  |
| `note`                        | yellow note                                                       | Annotation; connect it with an edge of `"kind": "note"`                                                                                                       |

`color` takes any kind from spec-common.md and overrides the default colour of
the node.

## Edge kinds

| `kind`                | Drawn as                                            |
| --------------------- | --------------------------------------------------- |
| (default)             | solid arrow                                         |
| `exception` / `error` | red arrow: rejection, fault path                    |
| `message` / `async`   | dashed, open arrow: message between participants    |
| `optional`            | dashed arrow                                        |
| `api` / `integration` | link-blue arrow                                     |
| `main: true`          | terracotta arrow: the one main path (use sparingly) |
| `note`                | dotted line, no arrow                               |

The key explains every connector look except the plain solid arrow: each kind
above adds one key line ("Exception / failure path", "Message / event (async)",
"Optional / alternative path", "Integration / API call", "Main path", "Note /
comment"). Set `"meaning": "..."` on an edge to word its key line yourself. A
build warns when a styled connector is not explained by the key.

Label every edge that leaves a gateway ("Yes", "No", "> 15%"). Keep labels to a
few words; long labels wrap at about 150px.

Process diagrams (`business-process-overview`, `business-process-detail`,
`devops-pipeline`, `branching-strategy`) should always give `lanes`: one per
role, system or branch. Lanes touch, only the outer corners of the stack are
round, and each has a bold title at the top left. A lane is a faint background
with a 1px border; the shapes on it are white and sit in the vertical middle of
the lane. Steps are cards (icon beside the title, `sub` as the detail line);
decisions are white diamonds.

## Notation by type

**business-process-overview**: One end-to-end process on one page for sponsors
and first-time readers: 8 to 10 steps, one lane per team, no decisions, one
start and one end. `kind`/`color` says which system runs the step. A stage with
its own map is a `subprocess` with `"badge": "Details"` and
`"link": "<file>.html"` (a file in the same folder). The overview and its detail
maps must not repeat steps: a stage ends where the next one starts (Quote to
Order ends at the confirmed order; delivery and invoicing are later stages).

**business-process-detail**: One sub-process, step by step. Link its start back
to the overview. Give each step an icon for the action, not a person icon in
every card: the lane already says who. Lanes are roles or systems, not
departments' wish lists. One start, one or more ends. A step lives in the lane
of who or what performs it. Automation goes in a `Salesforce` lane as `system`
nodes. Keep the wording for the business: `sub` says "Automation" or "Approval
process", not the Flow type, API or middleware. Show only decisions that change
the path. As-is and to-be are two files.

**devops-pipeline**: lanes are Developer, CI, Approvals and Salesforce orgs.
Checks are `system` steps in the CI lane, quality gates are gateways with a
labelled exit each way (a failed check goes back to the developer as
`kind: "exception"`). Name the command or tool in `sub` ("Code Analyzer, PMD").
One `end`: live in production.

**branching-strategy**: one lane per branch (`feature/*`, `develop`,
`release/*`, `main`, `hotfix/*`), each with its own `kind`; nodes are `state`
pills for commits, merges and tags with the `color` of their lane, and `sub` for
where it deploys ("Deploys to UAT"); edge labels are the git action ("pull
request", "tag"). Merges back (hotfix to develop) are edges of
`"kind": "message"` or `"optional"`.

## Checklist

- Every node has a unique `id`; every edge refers to existing ids.
- Gateways have at least two labelled exits.
- Flow reads in one direction; loops back are the exception.
- No more than about 20 nodes; split long processes into sub-processes and link
  them.

## Lifecycle beside a process

When the process moves a record through statuses, write a `state-lifecycle` spec
beside it ([canvas.md](canvas.md)). The build of a `business-process-detail`
prints a NOTE while it is missing.

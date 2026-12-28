# flow — processes, Salesforce Flows, pipelines

Types on this engine: `business-process-overview` and `business-process-detail`
(BPMN-style swimlanes; `business-process` is an alias of the detail type),
`devops-pipeline`, `branching-strategy`. The Agent
Instruction Diagram uses the same engine with its own step kinds; see
[aim.md](aim.md).

**flow-logic** has its own layout, a vertical drawing like Flow Builder; see
"flow-logic" below.

**Moved to the grid engine:** `state-lifecycle`, `defect-lifecycle` and
`omni-channel-routing` are now drawn by the grid
(canvas) engine, like the architecture diagrams: zones, cards with `col` /
`row`, terminals, decisions and labelled links. Write them as grid specs; see
[canvas.md](canvas.md) ("Flows, lifecycles and routing"). A `nodes` / `edges`
spec for those types is still accepted and converted automatically. The rest of
this file applies to the types that stay on the flow engine.

**One box size:** steps share one width and height by default, start and end pills
share a size, and decisions share a size. A step with a `badge` (a sub-process
link, for example) may be wider. `"nodeWidth": 240` at the top of the spec sets
the step width by hand; a node's own `width` still wins. Give steps coloured `tile/<name>:<colour>` icons that
follow the lane or status colour.

## Shape of the spec

```json
{
  "type": "business-process-detail",
  "title": "Quote-to-Order — To-Be",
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

| Field       | Meaning                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| `direction` | `LR` (default for processes, lifecycles, pipelines) or `TB`                                            |
| `lanes`     | Swimlanes: `{ id, label, kind }`. With lanes, every node needs `lane`. Give process diagrams lanes     |
| `nodes`     | `{ id, kind, label, sub, lane, icon, color, note, link }`                                              |
| `edges`     | `{ from, to, label, kind, main }`                                                                      |
| `wrap`      | Without lanes: continue on a new row after this many columns (long linear flows)                       |

**Lane colours:** on a `business-process-overview` each team lane without a colour
of its own (kind `user` or `external`) gets a soft colour in turn; on a
`business-process-detail` those lanes are light grey, so lanes with a kind stand out.

**Swimlane layout** (left to right): a step in another lane may share its
predecessor's column (one straight vertical run); a step in the same lane takes
the next column. The engine tries three column-sharing modes and keeps the page
nearest 1.9:1. Lanes sit back to back as in BPMN, sized to their content. Loops (back-edges)
run on an outer corridor above or below the lanes when the columns are clear, so
keep lanes ordered so that a loop's two ends sit in neighbouring lanes. The
Agent Instruction Diagram puts each kind of step (reasoning, actions, prompt
templates, handoff) in its own lane unless `wrap` or `lanes` is given. | `gap`,
`spacing` | Override column gap and sibling spacing in px |

Layout is automatic: a node sits one column after its latest predecessor; loops
back are detected and routed around. Ids `start` and `end` used in an edge
without a matching node are created as plain terminals.

## Node kinds

| `kind`                        | Shape                                                             | Use for                                                                                    |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `start`, `end`                | soft pill (green start, grey end; a small circle when unlabelled) | Trigger and outcome. Label them ("Order placed", "Case closed"); an `icon` with a coloured tile (`standard/*`, `tile/*`) is drawn as a circle at the left end |
| `task` (default)              | white card, blue border                                           | A step                                                                                     |
| `user`                        | card                                                              | Manual step by a person; add `"icon": "utility/user"`                                      |
| `system`, `service`, `script` | blue tinted card                                                  | Automated step; `sub` names the automation ("Record-triggered Flow", "Apex: OrderService") |
| `ai`                          | indigo card                                                       | Step done by an agent or model                                                             |
| `manual`                      | grey card                                                         | Offline or outside any system                                                              |
| `subprocess`                  | card; add `badge`, `link` and an `icon`                           | A step detailed in another diagram                                                         |
| `gateway` / `decision`        | diamond                                                           | A question. Label ≤ 2 characters (`X`, `+`) draws a small BPMN gateway                     |
| `event`                       | double circle                                                     | Timer, message, wait                                                                       |
| `data`                        | cylinder                                                          | Data store                                                                                 |
| `document`                    | document shape                                                    | Document or report                                                                         |
| `state`                       | pill                                                              | Status in a lifecycle; `sub` for a qualifier                                               |
| `note`                        | yellow note                                                       | Annotation; connect it with an edge of `"kind": "note"`                                    |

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

Process diagrams (`business-process-overview`, `business-process-detail`, `devops-pipeline`,
`branching-strategy`) should always give `lanes`: one per role, system or branch.
Lanes touch, only the outer corners of the stack are round, and each has a bold
title at the top left. A lane is a faint background with a 1px border; the
shapes on it are white and sit in the vertical middle of the lane. Steps are cards (icon beside the title, `sub` as the
detail line); decisions are white diamonds.

## Notation by type

**business-process-overview** — One end-to-end process on one page for sponsors and
first-time readers: 8 to 10 steps, one lane per team, no decisions, one start and
one end. `kind`/`color` says which system runs the step. A stage with its own map is
a `subprocess` with `"badge": "Details"` and `"link": "<file>.html"` (a file in the
same folder). The overview and its detail maps must not repeat steps: a stage ends
where the next one starts (Quote to Order ends at the confirmed order; delivery and
invoicing are later stages).

**business-process-detail** — One sub-process, step by step. Link its start back to
the overview. Give each step an icon for the action, not a person icon in every card:
the lane already says who. Lanes are roles or systems, not departments' wish lists.
One start, one or more ends. A step lives in the lane of who or what performs
it. Automation goes in a `Salesforce` lane as `system` nodes. Keep the wording
for the business: `sub` says "Automation" or "Approval process", not the Flow type,
API or middleware. Show only decisions that change the path. As-is and to-be are two files.

**state-lifecycle / defect-lifecycle** — Nodes are `state`; edges are
transitions labelled with the trigger ("Agent accepts", "5 days, no reply").
Colour terminal and exception states (`success`, `danger`, `external`). Keep to
the statuses that exist in the picklist.

**flow-logic** — The goal is that the reader understands how the flow is built, or
has to be built. It borrows the look of Flow Builder (top to bottom, white cards
with the icon, name and type of each element) but need not copy it exactly.

1. **Take whatever input the user has.** No source is required or preferred for them;
   use what they give, combine sources, and ask only when none is clear.
   - *Local repo*: find the flow by name or by object (`**/*.flow-meta.xml`; the
     `label` and the start `object` are inside).
   - *An org*: when the user says the flow is in an org, search and retrieve it with the
     tools at hand (the Salesforce CLI or a connected Salesforce MCP server). Read only,
     from the org the user named; ask which one if it is not clear. With the CLI:
     `sf org list metadata -m Flow -o <org>` to find it, then
     `sf project retrieve start -m "Flow:<ApiName>" -o <org> --output-dir <new folder>`,
     a new folder so that no local change is overwritten. It needs an SFDX project.
   - *Text*: a description, requirements, a user story, a screenshot or notes. Write the
     spec from it, with what a builder needs: what starts the flow, its conditions, the
     outcomes, the object of every record step, and what happens on a fault. Steps you
     filled in yourself make it `"illustrative": true`; name them in the reply.
2. **Metadata in hand** (from the repo or an org): start with
   `archistry flow-from-metadata X.flow-meta.xml -o spec.json`. It reads screen,
   record-triggered (with async and scheduled paths), schedule, platform event,
   Data Cloud, segment, prompt template and autolaunched flows, orchestrations and
   flow approval processes. Then set `title` and `subtitle`, rewrite a `detail`
   that only repeats field names so that it says why the step is there, and trim.
   A `NOTE` names an element or trigger the generator does not know: look it up
   (step 3) and complete that block. If the user also wants a change, draw the flow as
   it has to become and start the `detail` of a new element with "New:".
3. **An uncommon kind of flow, or an element you are not sure of** (prompt template,
   Data Cloud, segment, activation, external system change, a new wait or split):
   do not guess. If you can search, read its page in Salesforce Help first
   (`help.salesforce.com`, Flow Builder reference; the Metadata API page of `Flow`
   for a tag): what its Start asks for, which elements it allows, what goes in and
   out. Search with product words only, never with names from the user's project.
   Pick an icon with `archistry icons search <text>` (it holds the SLDS icons) and
   set it as `icon`. If you cannot search, say which parts are not checked.

```json
{ "type": "flow-logic", "title": "Case Escalation", "subtitle": "One short sentence.",
  "nodes": [
    { "id": "start", "element": "start", "label": "Record-Triggered Flow", "sub": "Start",
      "settings": { "Object": "Case", "Trigger": "A record is updated", "Conditions": "2" } },
    { "id": "get", "element": "get", "label": "Get Entitlement", "sub": "Get Records: Entitlement",
      "detail": "Finds the active entitlement of the account on the case." },
    { "id": "log", "element": "create", "label": "Log Fault", "sub": "Create Records: Log__c" } ],
  "edges": [
    { "from": "start", "to": "get", "label": "Run Immediately" },
    { "from": "get", "to": "log", "label": "Fault", "kind": "fault" } ] }
```

- `element`: `start`, `screen`, `action`, `subflow`, `apex`, `error`, `stage`,
  `assignment`, `decision`, `loop`, `wait`, `prompt`, `filter`, `sort`, `transform`, `get`,
  `create`, `update`, `delete`, `rollback`, `end`. It sets the icon, the type line
  and the colour group in the Key. `sub` replaces the type line.
- `detail`: one short sentence (up to about 90 characters) on what happens in that block,
  in plain words. Give every element one: readers want the idea, not the configuration.
  The generator takes the description of the element, or reads its settings.
- `note` on an element: shown when it is selected. Good for the exact conditions.
- `settings` on the start: the lines of the Start card, in the words of Flow Builder.
- `edges[].label` becomes the pill on the path: outcome names, "Default Outcome",
  "For Each" and "After Last" on a loop. List the default outcome last.
- `kind: "fault"` draws the dashed red path to the right. A fault path that several
  elements share is drawn beside the first; the others get "Go to <element>", as do
  paths that jump back. Every path that stops gets its own End,
  a small block as wide as its text.
- An element that nothing leads to is left out, with a NOTE.
- `legendLabels` keys: `screen`, `interaction`, `stage`, `prompt`, `logic`, `data`.
- Works for every kind of flow. Name the kind in the label of the start, as Flow Builder does:
  Screen Flow, Record-Triggered Flow, Schedule-Triggered Flow, Platform Event-Triggered Flow,
  Data Cloud-Triggered Flow, Segment-Triggered Flow, Template-Triggered Prompt Flow,
  Autolaunched Flow (No Trigger),
  Record-Triggered Orchestration. Several paths can leave the start (Run Immediately,
  Run Asynchronously, a scheduled path). `sub` names the kind of wait (Wait for Conditions).
- A spec with `cards`, `lanes` or `"direction": "LR"` still uses the grid engine.

**devops-pipeline** — Lanes: Developer, CI, Salesforce orgs, Approvals. Quality
gates are gateways.

**branching-strategy** — Lanes are branches (`feature/*`, `develop`,
`release/*`, `main`, `hotfix/*`); nodes are `state` pills for commits, merges
and tags; edge labels are the git action.

## Checklist

- Every node has a unique `id`; every edge refers to existing ids.
- Gateways have at least two labelled exits.
- Flow reads in one direction; loops back are the exception.
- No more than about 20 nodes; split long processes into sub-processes and link
  them.

## value-stream-map

Has its own layout with computed times; see [valuestream.md](valuestream.md). A
spec with `nodes` and `edges` still builds on this engine.

## omni-channel-routing

Aliases `omni-channel`, `routing-model`, `queue-routing`. How work gets from a
channel to an agent. Use three lanes: channels (`start` nodes: web chat,
WhatsApp, email-to-case, phone), routing and queues (`system` nodes; put the
routing configuration and capacity in `sub`, e.g. "Routing: Least Active | max
3"), agents (`user` nodes; put the skill or presence status in `sub`). Label
edges with the skill or rule that decides ("Skill: Billing"). Always name the
skills, even when the user only describes queues: a group such as "billing
specialists" or "the VIP desk" is a skill requirement (`Skill: Billing`,
`Skill: VIP`) on the edge into that agent group. Draw overflow and fallback as
`kind: "exception"` edges to a `manual` node coloured `warning` and then an
`end` node ("Callback or Case"). Keep to one queue per work type; this is
routing, not decision logic (use a `flow-logic`) and not systems (use a
`solution-architecture`).

```json
{
  "type": "omni-channel-routing",
  "direction": "LR",
  "lanes": [
    { "id": "ch", "label": "Channels", "kind": "user" },
    { "id": "rt", "label": "Routing and queues", "kind": "salesforce" },
    { "id": "ag", "label": "Agents", "kind": "success" }
  ],
  "nodes": [
    { "id": "wa", "kind": "start", "label": "WhatsApp", "lane": "ch" },
    {
      "id": "q",
      "kind": "system",
      "label": "Messaging Queue",
      "sub": "Routing: Least Active | max 3",
      "lane": "rt"
    },
    {
      "id": "t1",
      "kind": "user",
      "label": "Tier 1 Agents",
      "sub": "Presence: Available - Chat",
      "lane": "ag"
    }
  ],
  "edges": [
    { "from": "wa", "to": "q" },
    { "from": "q", "to": "t1", "label": "No skill needed" }
  ]
}
```

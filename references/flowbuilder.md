# flowbuilder: one Salesforce Flow or trigger, element by element

Type: `flow-logic` (aliases `salesforce-flow`, `automation-logic`, `flowchart`,
`decision-tree`, `logic-flow`). Its own layout, a vertical drawing like Flow
Builder. Start from `archistry init flow-logic`, or from a Flow file with
`archistry flow-from-metadata`.

The goal is that the reader understands how the flow is built, or has to be
built. It borrows the look of Flow Builder (top to bottom, white cards with the
icon, name and type of each element) but need not copy it exactly.

1. **Take whatever input the user has.** No source is required or preferred for
   them; use what they give, combine sources, and ask only when none is clear.
   - _Local repo_: find the flow by name or by object (`**/*.flow-meta.xml`; the
     `label` and the start `object` are inside).
   - _An org_: when the user says the flow is in an org, search and retrieve it
     with the tools at hand (the Salesforce CLI or a connected Salesforce MCP
     server). Read only, from the org the user named; ask which one if it is not
     clear. With the CLI: `sf org list metadata -m Flow -o <org>` to find it,
     then
     `sf project retrieve start -m "Flow:<ApiName>" -o <org> --output-dir <new folder>`,
     a new folder so that no local change is overwritten. It needs an SFDX
     project.
   - _Text_: a description, requirements, a user story, a screenshot or notes.
     Write the spec from it, with what a builder needs: what starts the flow,
     its conditions, the outcomes, the object of every record step, and what
     happens on a fault. Steps you filled in yourself make it
     `"illustrative": true`; name them in the reply.
2. **Metadata in hand** (from the repo or an org): start with
   `archistry flow-from-metadata X.flow-meta.xml -o spec.json`. It reads screen,
   record-triggered (with async and scheduled paths), schedule, platform event,
   Data Cloud, segment, prompt template and autolaunched flows, orchestrations
   and flow approval processes. Then set `title` and `subtitle`, rewrite a
   `detail` that only repeats field names so that it says why the step is there,
   and trim. A `NOTE` names an element or trigger the generator does not know:
   look it up (step 3) and complete that block. If the user also wants a change,
   draw the flow as it has to become and start the `detail` of a new element
   with "New:".
3. **An uncommon kind of flow, or an element you are not sure of** (prompt
   template, Data Cloud, segment, activation, external system change, a new wait
   or split): do not guess. If you can search, read its page in Salesforce Help
   first (`help.salesforce.com`, Flow Builder reference; the Metadata API page
   of `Flow` for a tag): what its Start asks for, which elements it allows, what
   goes in and out. Search with product words only, never with names from the
   user's project. Pick an icon with `archistry icons search <text>` (it holds
   the SLDS icons) and set it as `icon`. If you cannot search, say which parts
   are not checked.

```json
{
  "type": "flow-logic",
  "title": "Case Escalation",
  "subtitle": "One short sentence.",
  "nodes": [
    {
      "id": "start",
      "element": "start",
      "label": "Record-Triggered Flow",
      "sub": "Start",
      "settings": {
        "Object": "Case",
        "Trigger": "A record is updated",
        "Conditions": "2"
      }
    },
    {
      "id": "get",
      "element": "get",
      "label": "Get Entitlement",
      "sub": "Get Records: Entitlement",
      "detail": "Finds the active entitlement of the account on the case."
    },
    {
      "id": "log",
      "element": "create",
      "label": "Log Fault",
      "sub": "Create Records: Log__c"
    }
  ],
  "edges": [
    { "from": "start", "to": "get", "label": "Run Immediately" },
    { "from": "get", "to": "log", "label": "Fault", "kind": "fault" }
  ]
}
```

- `element`: `start`, `screen`, `action`, `subflow`, `apex`, `error`, `stage`,
  `assignment`, `decision`, `loop`, `wait`, `prompt`, `filter`, `sort`,
  `transform`, `get`, `create`, `update`, `delete`, `rollback`, `end`. It sets
  the icon, the type line and the colour group in the Key. `sub` replaces the
  type line.
- `detail`: one short sentence (up to about 90 characters) on what happens in
  that block, in plain words. Give every element one: readers want the idea, not
  the configuration. The generator takes the description of the element, or
  reads its settings.
- `note` on an element: shown when it is selected. Good for the exact
  conditions.
- `settings` on the start: the lines of the Start card, in the words of Flow
  Builder.
- `edges[].label` becomes the pill on the path: outcome names, "Default
  Outcome", "For Each" and "After Last" on a loop. List the default outcome
  last.
- `kind: "fault"` draws the dashed red path to the right. A fault path that
  several elements share is drawn beside the first; the others get "Go to
  <element>", as do paths that jump back. Every path that stops gets its own
  End, a small block as wide as its text.
- An element that nothing leads to is left out, with a NOTE.
- `legendLabels` keys: `screen`, `interaction`, `stage`, `prompt`, `logic`,
  `data`.
- Works for every kind of flow. Name the kind in the label of the start, as Flow
  Builder does: Screen Flow, Record-Triggered Flow, Schedule-Triggered Flow,
  Platform Event-Triggered Flow, Data Cloud-Triggered Flow, Segment-Triggered
  Flow, Template-Triggered Prompt Flow, Autolaunched Flow (No Trigger),
  Record-Triggered Orchestration. Several paths can leave the start (Run
  Immediately, Run Asynchronously, a scheduled path). `sub` names the kind of
  wait (Wait for Conditions).
- A spec with `cards`, `lanes` or `"direction": "LR"` still uses the grid
  engine.

## Fields

| Field     | Meaning                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `nodes[]` | `{ id, element, label, sub, detail, note, icon, link, settings }`. `sub` is one line and a longer text is cut with a NOTE: put it in `detail`. `settings` is for the start only: a name and a value per line |
| `edges[]` | `{ from, to, label, kind }`. `kind` is `"fault"` for a fault path, otherwise leave it out                                                                                                                    |

## An Apex trigger or a decision tree

- **Apex trigger:** start element "Apex Trigger" with `settings` for the object
  and the events, then one `apex` element per handler step, `decision` for a
  check on the records, and the record elements (`get`, `update`) for queries
  and changes. The order of the classes and their dependencies are a
  `class-diagram`.
- **Decision tree** ("which tool do we use?"): `start` with the question at
  hand, a `decision` per question, an `action` for each answer. Label every
  path.
- A spec from the old `flowchart` type (`kind: "gateway"`, `"start"`, `"end"`)
  still builds: the kinds are read as elements.

## Checklist

- Every element has a `label` and a `detail` in plain words.
- Every decision has at least two labelled paths, the default outcome last.
- Record elements name their object in `sub`; those that can fail have a fault
  path when the real flow has one.
- About 20 elements or fewer. Move a part to a subflow and draw it by itself.

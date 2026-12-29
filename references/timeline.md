# timeline: roadmaps, gantt plans and cutover plans

Types: `roadmap`, `project-plan` (aliases `gantt`, `release-plan`,
`sprint-plan`), `cutover-plan`. Bars are drawn to scale; overlapping bars in a
lane stack onto extra rows.

The look: solid phase arrows on top, then one rounded panel with the calendar
and a lane per workstream or owner, with its icon. A `roadmap` draws cards that
state their dates and what they need; the other types draw bars joined by
arrows, with the critical path in a heavier line. `"cards": true` or `false`
overrides this.

## Date axis (roadmap, project plan)

```json
{
  "type": "roadmap",
  "title": "Customer 360 Programme",
  "start": "2027-01-04",
  "end": "2027-09-30",
  "today": "2027-03-10",
  "phases": [
    {
      "label": "Release 1 - Foundation",
      "start": "2027-02-15",
      "end": "2027-05-14",
      "kind": "salesforce"
    }
  ],
  "lanes": [
    {
      "label": "Sales Cloud",
      "kind": "salesforce",
      "bars": [
        {
          "id": "s1",
          "label": "Design",
          "start": "2027-01-11",
          "end": "2027-02-19",
          "status": "done"
        },
        {
          "id": "s2",
          "label": "Build",
          "start": "2027-02-22",
          "end": "2027-04-16",
          "status": "in progress",
          "progress": 0.45
        }
      ],
      "milestones": [{ "label": "Go-live R1", "date": "2027-05-14" }]
    }
  ],
  "milestones": [{ "label": "Budget review", "date": "2027-06-30" }],
  "dependencies": [{ "from": "s1", "to": "s2" }]
}
```

| Field                       | Meaning                                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| `start`, `end`              | `YYYY-MM-DD`. Optional; derived from the bars when omitted. The axis snaps to whole months               |
| `unit`                      | `month` (default), `quarter` (default beyond 15 months), `week`                                          |
| `sprints`                   | `{ start, lengthDays, count, prefix, first }` adds a sprint row under the months                         |
| `today`                     | Draws a "Today" line (`todayLabel` renames it)                                                           |
| `phases`                    | Solid arrows above the calendar: `{ label, start, end, kind }`                                           |
| `lanes`                     | Workstreams: `{ label, sub, icon, kind, bars, milestones }`                                              |
| bar                         | `{ id, label, start, end, status, kind, progress, note, row }`. `end` is inclusive. `progress` is 0 to 1 |
| lane milestone              | `{ id, label, date, kind }`: a diamond in the lane. A go-live is an orange badge with a rocket           |
| `milestones`                | Programme-level: a dashed vertical line across all lanes with a tag                                      |
| `dependencies`              | `{ from, to }` bar or milestone ids, drawn finish → start and routed around other bars                   |
| `laneWidth`, `pixelsPerDay` | Layout overrides                                                                                         |

More fields:

- `criticalPath`: a list of bar ids in order. The arrows between them are drawn
  heavy, and the key explains them. Missing dependencies are added.
- `sub` on a bar, lane or milestone: one short second line.
- `line: true` on a lane milestone: a dashed line from the diamond down through
  all lanes; `tag` names it under the chart. `side: "left"` moves its label.
- `icon` on a lane: any icon key, or `flag`, `undo`, `pause`; `false` for none.
  Usual lane names and Salesforce products get their icon by themselves.
- A lane milestone whose label says go-live ("Go-live", "Release 1 live") is a
  solid orange badge with a rocket, centred on its date. `"badge": true` or
  `false` sets it by hand, `icon` changes the rocket, `goLiveLabel` its name in
  the key.
- `phaseLabel`, `laneLabel`, `milestoneLabel`, `holdLabel` rename the captions.

Bar `status` colours: `done` / `complete` green, `in progress` / `active` blue,
`planned` white with a slate border, `at risk` amber, `blocked` / `late` red,
each with its mark. Without a status the bar takes its `kind`, the lane's, or
(step axis) the colour of its phase. Use one of these ways in a chart, not a
mix.

## Step axis (cutover plan, sprint boards)

```json
{
  "type": "cutover-plan",
  "axis": ["Fri 18:00", "Fri 22:00", "Sat 02:00", "Sat 08:00"],
  "axisGroups": [
    { "label": "Freeze & deploy", "span": 2 },
    { "label": "Migrate", "span": 2 }
  ],
  "lanes": [
    {
      "label": "Release manager",
      "bars": [
        { "id": "freeze", "label": "Change freeze", "start": 1, "end": 1 },
        { "id": "deploy", "label": "Deploy metadata", "start": 2, "end": 3 }
      ],
      "milestones": [{ "label": "Go / no-go", "at": 4 }]
    }
  ],
  "milestones": [{ "label": "Rollback decision", "at": 3.5, "kind": "danger" }]
}
```

`axisGroups` become the phase arrows. Labels such as `Fri 18:00` get a row of
days above the hours. `"hold": true` draws a dashed bar for something that is
switched off or read-only during that time (interfaces, automation, the old
system).

With `axis`, bars use column numbers (1-based, inclusive) or the axis label
itself for `start` and `end`; milestones use `at` (a half value such as `3.5`
sits on the boundary). `columnWidth` sets the column size.

## Rules

- **roadmap:** lanes are workstreams or products; bars are outcomes or phases,
  not tasks. Five to eight lanes; quarters or months.
- **project-plan:** lanes are disciplines (Design, Build, Data, Test, Release);
  bars are work packages with `status` and `progress`; show the critical
  dependencies only.
- **cutover-plan:** lanes are owners; every bar is a step somebody is named for;
  put checkpoints in a lane on top, with `line: true` on the go / no-go: it is
  also the last point to roll back. Usual order: freeze and back up, deploy,
  load with automation off, reconcile, smoke test, business verification, go /
  no-go, interfaces on, open to users, hypercare.
- Dates are facts. Ask for them; if you must make them up, set
  `"illustrative": true` and say so in your reply, not in the subtitle.
- Bar labels of one to three words; a bar too narrow for its label gets the
  label beside it.
- A month that changes inside a sprint or a week starts at the nearest column,
  so the lines of both rows meet. In the HTML editor, a click on the calendar
  row lists its columns (days, times, months, sprints) to rename; the column
  lines belong to that row and a marker line belongs to its tag (Style > Lines).

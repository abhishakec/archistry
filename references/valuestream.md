# valuestream: where the time goes

Type: `value-stream-map` (aliases `vsm`, `value-stream`). An older spec with
`nodes` and `edges` still builds as a plain flow; write `steps`. Follows one
record from request to result: how long people work on it, how long it waits,
how often the work is right the first time, and which Salesforce feature removes
the delay.

You give the times per step; the engine adds them up. Never write totals
yourself.

```json
{
  "type": "value-stream-map",
  "title": "Case to Resolution (As-Is)",
  "subtitle": "The case waits 96% of the time",
  "illustrative": true,
  "steps": [
    {
      "label": "Log case",
      "who": "Service rep",
      "icon": "generic/clipboard_list",
      "status": "New",
      "work": "5 m",
      "right": 80,
      "improve": {
        "label": "Agentforce",
        "sub": "Captures the details",
        "icon": "product/agentforce"
      },
      "to": { "work": "1 m" }
    },
    {
      "label": "Fix the issue",
      "who": "Specialist",
      "icon": "generic/wrench",
      "status": "Escalated",
      "wait": "1 d",
      "work": "45 m",
      "right": 95,
      "improve": {
        "label": "Milestones",
        "sub": "Warn before a breach",
        "icon": "generic/timer"
      },
      "to": { "wait": "4 h", "work": "45 m" }
    }
  ]
}
```

| Field on a step    | Meaning                                                                                              |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `label`, `icon`    | The step, in two or three words, and a `generic/...` icon                                            |
| `who`              | The role that does it                                                                                |
| `object`, `status` | The record and its status in this step ("Case", "Escalated"); `object` is Case unless you say so     |
| `work`             | Time someone works on it: `"20 m"`, `"4 h"`, `"1 d"`, `"1 h 30 m"`. A day is 24 hours                |
| `wait`             | Time the record waits **before** this step                                                           |
| `right`            | Percent that arrives right and complete, so the step needs no rework. 75 or less gets a Rework badge |
| `improve`          | The change that helps: `label` (the feature), `sub` (what it does), `icon`                           |
| `to`               | `wait` and `work` after the change; a `wait` left out means none                                     |
| `note`, `link`     | Hover text, a link                                                                                   |

What you get: the totals (lead time, work time, waiting, right first time,
target lead time), a bar in which each part is as wide as its share of the time,
the steps, a time ladder and one improvement card per step. The longest wait is
marked as the bottleneck.

- `barLabel`, `stepsLabel`, `ladderLabel`, `improveLabel` change the section
  titles; `legendLabels` takes `work`, `wait`, `bottleneck` and `improve`.
- Five to eight steps. More than that is two value streams.
- Use the median or the average of real records, all from the same period, and
  set `"illustrative": true` when the times are estimates.
- "Right first time" multiplies over the steps (80% then 75% is 60%).
- Texts can be edited in the HTML, but the totals are computed when the diagram
  is built: when a time changes, change the spec and build again.

Where Salesforce holds the times: Case History (status changes), case milestones
(elapsed time), Omni-Channel agent work (speed to answer, handle time), approval
requests (elapsed time) and Opportunity History (stage duration). There is no
standard field for "right first time": count reopened, reassigned or rejected
records, or ask the team.

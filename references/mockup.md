# mockup: Lightning page mockups that work

Type: `lightning-page-mockup` (aliases `mockup`, `service-console`,
`page-mockup`, `prototype`). For a grey draft with notes, before the design, use
`salesforce-wireframe` ([wireframe.md](wireframe.md)); its spec also builds here
once you change `type`. It draws the page as users will see it in
Salesforce, in the Cosmos look of SLDS 2, and it works: tabs, cases, the path,
buttons and panels respond to a click. Use it to show business users what they
will get before anything is built.

**You write the content, the engine works out the clicks.** Never write an
action or a link yourself.

Run `archistry init lightning-page-mockup` for a complete Service Console. Two
shapes of page:

- **Record page**: `tabs` (app navigation) and `rows`.
- **Service Console**: add any of `list` (split view), `records` (one workspace
  tab each) or `utility` (the bar at the bottom).

```json
{
  "type": "lightning-page-mockup",
  "title": "Tier 1 Support: Working a Case",
  "subtitle": "What tier 1 service reps will see and do. Click the cases, tabs and buttons to try it.",
  "illustrative": true,
  "app": "Service Console",
  "object": "Cases",
  "user": "Maya Collins",
  "list": {
    "label": "My Open Cases",
    "items": [
      {
        "id": "00012345",
        "title": "Broadband down since this morning",
        "date": "Today 9:12 AM",
        "priority": "High",
        "record": "broadband"
      }
    ]
  },
  "records": [
    {
      "id": "broadband",
      "label": "00012345",
      "rows": [
        {
          "columns": [
            {
              "components": [
                {
                  "type": "highlights",
                  "label": "Broadband down since this morning",
                  "fields": [
                    { "label": "Priority", "value": "High", "tone": "error" },
                    { "label": "Status" }
                  ],
                  "actions": ["Follow", "Edit"]
                },
                {
                  "type": "path",
                  "steps": ["New", "Working", "Closed"],
                  "current": 1
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  "utility": [
    { "label": "Notes", "icon": "note", "text": "Call back at 11 AM." }
  ]
}
```

| Field                              | Meaning                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`, `tabs`, `activeTab`, `page` | App name, navigation tabs and a breadcrumb line. `"chrome": false` hides the header and navigation                                                                       |
| `device`, `width`                  | `desktop` (default: 1200px, console 1440px) or `mobile` (380px, one column)                                                                                              |
| `user`, `object`                   | The signed-in user (initials in the avatar) and the console object, `Cases` by default                                                                                   |
| `rows[].columns[]`                 | `{ width, components }`. Widths are relative: `3` + `6` + `3` is the standard console layout                                                                             |
| `records[]`                        | `{ id, label, rows }`: one workspace tab per record. The first one is open                                                                                               |
| `list`                             | Split view: `{ label, meta, items: [{ id, title, date, status, priority, record }] }`. `record` is the id of the record it opens; its status then follows the path       |
| `utility[]`                        | `{ label, icon, items or text, state }`. Icons: `headset`, `phone`, `bolt`, `clock`, `note`. An item takes `sub`, `icon`, and `record` (opens it) or `toast` (a message) |
| `apps`, `notifications`            | Items of the App Launcher and the bell                                                                                                                                   |
| `agentforce`                       | `{ greeting, prompts: [{ label, answer }] }`: the Agentforce panel behind the sparkle icon                                                                               |

A **field** is a name (`"Priority"`) or `{ label, value, link, long, tone }`. A
name without a value shows a grey loading bar, so an early draft still works. A
field called `Status` always shows the current step of the path. `tone` is
`success`, `warning`, `error`, `info` or `neutral`.

| Component `type`           | Extra fields                                                              | What it does                                                                       |
| -------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `highlights`               | `label`, `object`, `icon`, `fields`, `actions`                            | Record header; each action shows a message (see below)                             |
| `path`                     | `steps`, `current`                                                        | Mark Status as Complete moves the status here, in the header, Details and the list |
| `tabs`                     | `tabs: [{ label, components }]`                                           | Tabs that switch                                                                   |
| `record-detail` / `fields` | `fields`, `columns`                                                       | Fields with values                                                                 |
| `form`                     | `fields`, `columns`                                                       | Input boxes                                                                        |
| `feed`                     | `publisher`, `items: [{ who, what, time, text, reply, color }]`           | Case feed with Post, Log a Call and Email                                          |
| `knowledge`                | `articles: [{ title, meta, text, match, draft }]`                         | Einstein article recommendations, each with a menu                                 |
| `related-list`, `list`     | `columns`, `rows` (arrays of values, or a number), `count`, `viewAll`     | Tiles in a narrow column, a table in a wide one                                    |
| `related-lists`            | `lists`                                                                   | Collapsed related lists                                                            |
| `milestones`               | `items: [{ label, value, percent, tone }]`                                | Entitlement milestones with progress                                               |
| `flow`                     | `screens: [{ text, options, selected, button, toast }]`, or `description` | A Screen Flow with Next and Previous                                               |
| `kpi`, `chart`             | `items: [{ label, value }]`                                               | Metrics, bar chart                                                                 |
| `activity`                 | `items` as in `feed`                                                      | Activity timeline                                                                  |
| `agent`, `lwc`, `custom`   | `description`, `tag`, `actions` (agent)                                   | A described component; custom work carries a tag                                   |
| `buttons`, `text`          | `actions`; `text` or `lines`                                              | Buttons, rich text                                                                 |
| `image`, `map`, `search`   |                                                                           | Placeholders, Knowledge search                                                     |

**Actions** (in `highlights`, `buttons` and `agent`) are a name (`"Edit"`) or
`{ "label": "Edit", "toast": "Case \"00012345\" was saved." }`. Give the main
actions the message that Salesforce would show.

**The feed** shows `items` in the order you write them: put the newest first.

**The drafted reply.** Give one article a `draft`
(`{ from, to, subject, body, sent, status }`): its menu gets **Draft Einstein
Email**, which opens the email composer with the draft. Send adds the email to
the feed (`sent` is the short text shown there) and moves the case to `status`,
which must be a step of the path.

**Notes:** a `note` on a component adds a numbered marker and a list to the
right of the page. Leave them out when the mockup is for business users.

How the clicks work: each hidden state is a group with `visible="0"`, and what
you click holds a draw.io custom action (`data:action/json,{"actions":[…]}`)
that shows and hides groups by tag. In the HTML file, click to try the page; in
Edit, Ctrl + click a tab to reach what is behind it. A click never changes the
file: it opens in its first state again. The actions are draw.io's own format,
so the `.drawio` file carries them too; the clicks are tested in the HTML file.

Editing: every label, pill, badge, button, tab and icon can be picked and
changed by itself. The box follows its text and its neighbours make room. Text
that stands in several places (a case number, the subject, a status, a tab)
changes everywhere at once. **Highlight** (<kbd>H</kbd>) is a spotlight on the
part of the page under the pointer, which helps when you present the page.

Rules:

- Tell one story from start to end (open the case, read it, act, see the status
  change). Two or three records are enough.
- Use the field, status and list names of the org. Mark invented content with
  `"illustrative": true`.
- Every record adds about 45 KB. Keep the second and third record short.
- Cosmos is not available in the Salesforce mobile app or Experience Cloud, so a
  `mobile` mockup shows the layout, not the exact look.

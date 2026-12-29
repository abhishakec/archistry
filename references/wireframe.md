# wireframe: Salesforce screens before the design

Type: `salesforce-wireframe` (aliases `wireframe`, `wireflow`,
`lightning-page-wireframe`, `screen-wireframe`, `page-layout`). It answers what
goes on each screen and where a click leads, so a team can agree on it before
anyone designs or builds. Screens are grey on purpose: real names for objects,
tabs, fields and buttons, grey bars for values. Blue is kept for the notes and
the click paths.

**Wireframe, then mockup.** The spec speaks the language of
[mockup.md](mockup.md): `rows`, `columns`, `components`, `fields`, `actions`.
When the wireframe is agreed, change `type` to `lightning-page-mockup` and the
same file draws the page in the Salesforce look, with working clicks. With
several `screens`, name the one to draw: `"screen": "case"` (else the first full
page is used). Then fill in the values. A modal window has no mockup of its own.

Run `archistry init salesforce-wireframe` for a complete example of three
screens. One page only: leave `screens` out and put `rows` at the top level; the
notes then stand beside the page.

```json
{
  "type": "salesforce-wireframe",
  "title": "Escalate a Case",
  "subtitle": "What a tier 1 rep sees and clicks to hand a case to tier 2.",
  "illustrative": true,
  "app": "Service Console",
  "utility": ["Omni-Channel", "Phone"],
  "screens": [
    {
      "id": "case",
      "label": "Case Record Page",
      "tab": "00012345",
      "template": "Header and Right Sidebar",
      "rows": [
        {
          "components": [
            {
              "type": "highlights",
              "object": "Case",
              "label": "Broadband down since this morning",
              "fields": ["Priority", "Status", "Case Owner"],
              "actions": [{ "label": "Escalate Case", "primary": false }],
              "note": {
                "title": "Highlights Panel",
                "text": "The three fields a rep checks first.",
                "type": "standard",
                "audience": "Escalate Case: tier 1 only"
              }
            }
          ]
        },
        {
          "columns": [
            { "components": [{ "type": "tabs", "tabs": ["Feed", "Details"] }] },
            { "components": [{ "type": "knowledge", "label": "Knowledge" }] }
          ]
        }
      ]
    },
    {
      "id": "escalate",
      "label": "Escalate Case",
      "device": "modal",
      "rows": [
        {
          "components": [
            {
              "type": "form",
              "fields": [{ "label": "Escalation Reason", "select": true }]
            }
          ]
        }
      ],
      "actions": ["Escalate"]
    }
  ],
  "links": [
    {
      "from": "case",
      "on": "Escalate Case",
      "to": "escalate",
      "label": "Escalate"
    }
  ]
}
```

| Field of a screen          | Meaning                                                                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `label`              | The id used in `links`; the name above the screen                                                                                                   |
| `device`                   | `desktop` (default), `modal` (a window over a dimmed page), `mobile`, `site` (Experience Cloud: logo, menu, no app bar)                             |
| `template`                 | The Lightning template, shown above the screen. It also sets the columns when they have no `width`: three regions 25 / 50 / 25, a sidebar one third |
| `heading`                  | A page heading above the components, or the title of a modal                                                                                        |
| `rows`                     | `{ components }` for full width, or `{ columns: [{ width, components }] }`                                                                          |
| `actions`                  | Modal only: the buttons at the bottom, the last one is the main one                                                                                 |
| `app`, `tabs`, `activeTab` | As in the mockup; set them once at the top level when all screens share them                                                                        |
| `tab`                      | Console: the name on the workspace tab of an open record, for example `"00012345"`                                                                  |
| `list`, `utility`          | Console: the split view on the left and the utility bar. `utility` can also be set once at the top level                                            |

**Console apps** (`app` with "Console" in its name) show the object menu and one
tab per open record, as Salesforce does, so `tabs` is not drawn there. Standard
apps show `tabs` as navigation items.

**Components:** all types of the mockup (`highlights`, `path`, `tabs`,
`record-detail`, `form`, `related-list`, `list`, `related-lists`, `feed`,
`activity`, `knowledge`, `milestones`, `flow`, `kpi`, `chart`, `agent`, `lwc`,
`custom`, `buttons`, `text`, `image`, `map`, `search`), plus `hero` and `tiles`
for site pages. An `lwc` or `custom` component has a dashed border. A `tabs`
component shows its open tab (`activeTab`, the first one by default).

**Notes** settle what a picture cannot show. Put `note` on a component: a text,
or `{ title, text, type, data, rule, audience }`. `type` is `standard`, `config`
(set up without code) or `custom` (a build), which is what the estimate depends
on. `data` names the objects, `rule` the filter or validation, `audience` who
sees it. In the editor each of these is a section with its own title and body,
to change, add or delete. Four to eight notes per diagram; skip the obvious.

**Click paths** (`links`): `on` is the exact name of a button, tab, tile, input,
article or the first value of a list row on the `from` screen. The control gets
a blue outline and the arrow starts there. Give each a label of one to four
words.

Rules:

- Two to four screens, only the key path. A modal is its own screen.
- Use the real object, field and button names of the org; leave values out.
- The Highlights Panel shows up to seven fields; put the ones that matter first.
- No colours, logos or finished icons: people should discuss the content, not
  the look.

# tree: hierarchies

Types: `org-chart` (aliases `team-structure`, `governance-model`) and
`experience-site-map` (the plain tree), and the four **branch trees**
`discovery-mind-map`, `process-hierarchy`, `role-hierarchy` and
`territory-model`. All take the same `root` with nested `children`; the branch
trees have their own layout, see "Branch trees" below.

```json
{
  "type": "org-chart",
  "title": "Support Organisation",
  "root": {
    "label": "Programme Sponsor",
    "sub": "Chief Customer Officer",
    "icon": "utility/user",
    "children": [
      {
        "id": "po",
        "label": "Product Owner",
        "sub": "Service Operations",
        "children": [
          { "label": "Business Analysts", "sub": "2 FTE" },
          { "label": "UAT Lead" }
        ]
      },
      { "id": "arch", "label": "Solution Architect", "kind": "ai" }
    ]
  },
  "links": [
    { "from": "arch", "to": "po", "label": "advises", "meaning": "Advises" }
  ]
}
```

| Field                    | Meaning                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `root` (or `roots`)      | The tree. Each node is a card (`label`, `sub`, `icon`, `kind`, `badge`, `id`) with optional `children`                                                 |
| `direction`              | `TB` (default) or `LR`                                                                                                                                 |
| `compactLeaves`          | Default `true`: four or more leaf children are stacked vertically under their parent, the usual org-chart convention. `false` spreads them in a row    |
| `stackAt`                | The threshold for stacking (default 4)                                                                                                                 |
| `nodeWidth`              | Fixed card width in px (default: every card as wide as the widest)                                                                                     |
| `arrows`                 | `true` to draw arrowheads (off by default: lines mean "reports to")                                                                                    |
| `dotted` (on a child)    | Dashed line to its parent: dotted-line reporting                                                                                                       |
| `edgeLabel` (on a child) | Text on the line to its parent                                                                                                                         |
| `links`                  | Extra dashed relationships between nodes with an `id`. `"arrow": false` for a two-way pairing; `meaning` adds it to the key                            |
| `group` (on a node)      | A labelled container behind that node and everything under it, for example one team. Put it on each entry of `roots` for two teams side by side        |
| `gapX`, `gapY`           | Space between siblings and between levels, in px. Leave them out unless a label needs room                                                             |
| `levels`                 | Optional labels for soft mono-caps level bands (`["L0 value chain", "L1 process"]`), drawn only when no leaf group is stacked (`compactLeaves: false`) |

The root is a focal card (soft blue tint) by default; other nodes are white
hairline cards unless you set `kind`, which tints a parent and colours the
border of a last-level card. A `sub` with `|` separators is shown as one detail
line per part. Cards on the same level share one size.

Rules:

- **org-chart:** `label` is the role, `sub` is the person or what they own. For
  a Salesforce project show both sides as two `roots`: `"group": "Client team"`
  (executive sponsor, product owner, project manager, process owners and SMEs,
  Salesforce admin, change and training, super users) and
  `"group": "Implementation partner"` (engagement director, project manager,
  solution and technical architect, business analysts, consultants and
  developers, QA). Give each group its own `kind`, name the colours with
  `legendLabels`, and link the counterparts (sponsor to director, project
  manager to project manager). `examples/org-chart.json` is the pattern. Give
  every box the icon of what it does, not a person: `tile/shield_check` for
  security, `tile/code` for developers, `tile/graduation_cap` for training, in
  one tile colour per group. Keep one icon style in the chart: a role that works
  with a product gets a tile too (`tile/bot` for an Agentforce specialist), not
  the product logo.
- About 30 nodes per page. Past that, cut the tree at a level and draw each
  branch on its own page.

## Branch trees

`discovery-mind-map`, `process-hierarchy`, `role-hierarchy` and
`territory-model` are drawn top-down. In the HTML editor, **Layout > Diagram
direction** flips the page between vertical and horizontal and back; texts,
colours and sizes stay, cards that were moved by hand line up again, and undo
works. Choosing the direction that is already on tidies the tree.

| Field                 | Meaning                                                                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `direction`           | `TB` (default, vertical) or `LR` (horizontal)                                                                                                                               |
| `boxes`               | `false` draws plain cards. By default `process-hierarchy` and `discovery-mind-map` put the last level inside a box per branch                                               |
| `levels`              | A name for each level, top first. `role-hierarchy` shows them as level bands, `process-hierarchy` beside L0, L1, L2 in the Key; `false` leaves the bands or level chips out |
| `axis`                | `role-hierarchy`, `territory-model`: the words on the arrow bar ("Record access rolls up"); `false` leaves it out                                                           |
| `nodeWidth`           | Fixed card width in px                                                                                                                                                      |
| `badge` + `badgeKind` | On a node: a badge ("Release 2") and the kind that colours it; a light tint in a process-hierarchy, solid in the others                                                     |
| `dotted`, `edgeLabel` | On a child: a dashed line, or words on the line, to its parent                                                                                                              |
| `links`, `arrows`     | As above                                                                                                                                                                    |

A child without a `kind` takes its parent's. A `generic/...` icon becomes a
white picture on a tile in the colour of its branch. Give the cards one, but not
a branch drawn as a box around its cards, unless that branch is a product. Name
the colours with `legendLabels`. A vertical tree wider than about 2,200 px gives
a warning: use `LR`, or split it.

- **process-hierarchy** (aliases `process-decomposition`, `l0-l1-process-map`,
  `value-chain`): root = L0 value chain, children = L1 processes with the owner
  in `sub`, grandchildren = L2 processes with a few words of detail in `sub`.
  Every card gets a filled **L0**, **L1** or **L2** chip from its depth, and the
  Key explains them, so do not number the processes or write "L1" in the text.
  Name a process verb first ("Handle Enquiries"). Show scope with `kind`
  (`success` in scope, `data` later release, `muted` out of scope) and a
  `badge`. Stop at L2; detail goes in a `business-process-detail`.
- **discovery-mind-map** (aliases `mind-map`, `workshop-map`, `scope-map`): root
  = the programme, first-level branches = objectives, stakeholders, current
  state, pain points, scope, constraints, open questions, each with its own
  `kind`; two or three short leaves per branch.
- **role-hierarchy** (alias `territory-hierarchy`): one node per role, named as
  in Setup, with the number of users in `sub`. Say in the subtitle what the
  organization-wide default is, because that is what makes the hierarchy matter:
  people above a role see the records of people below it. Roles are about record
  access and are not an org chart; object and field access belongs in a
  `permission-matrix`. Use kind `service` (pink) for the service branch.
- **territory-model** (aliases `territory-management`, `ett`,
  `sales-territories`): Sales Territories (Enterprise Territory Management).
  Root = the territory model with its state in `sub` (Planning, Active or
  Archived; one model is active at a time), then regions, countries and
  segments. Put the owner or the assignment rule and the account count in `sub`
  ("Rule: Country in UK, IE | 640 accts"). Show phase with `kind` and a `badge`.
  The full rule logic belongs in a document.

```json
{
  "type": "process-hierarchy",
  "root": {
    "label": "Serve the Customer",
    "sub": "Value chain",
    "icon": "generic/handshake",
    "kind": "salesforce",
    "children": [
      {
        "label": "Handle Enquiries",
        "sub": "Contact Centre Manager",
        "kind": "success",
        "children": [
          {
            "label": "Log case",
            "sub": "Type and priority",
            "icon": "generic/clipboard_list"
          }
        ]
      },
      {
        "label": "Bill and Collect",
        "sub": "Finance Operations",
        "kind": "muted",
        "children": [
          {
            "label": "Issue invoice",
            "sub": "Billed in the ERP",
            "icon": "generic/receipt",
            "badge": "Out of scope"
          }
        ]
      }
    ]
  }
}
```

## Site maps: experience-site-map

- **experience-site-map** (aliases `site-map`, `portal-map`,
  `community-site-map`): root = the Experience Cloud site, first level =
  audiences (guest, customer, partner) coloured by `kind`, leaves = pages with
  the key components or flows in `sub` ("Case List, Case Detail", "Screen Flow:
  Create Case"). Four or more pages under an audience stack in a column
  (`stackAt: 3` by default). Say who sees what with the first-level `sub`
  (profile or licence); use `legendLabels` to name the colours.

```json
{
  "type": "experience-site-map",
  "root": {
    "label": "Northwind Portal",
    "sub": "Experience Cloud site",
    "children": [
      {
        "label": "Public pages",
        "sub": "Guest user",
        "kind": "success",
        "children": [
          { "label": "Help Centre", "sub": "Knowledge, Article Detail" }
        ]
      },
      {
        "label": "Customer area",
        "sub": "Customer Community Plus",
        "kind": "salesforce",
        "children": [{ "label": "My Cases", "sub": "Case List, Case Detail" }]
      }
    ]
  }
}
```

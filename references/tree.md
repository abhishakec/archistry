# tree — hierarchies

Types: `org-chart` (aliases `team-structure`, `governance-model`) and
`role-hierarchy` (alias `territory-hierarchy`).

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
  "links": [{ "from": "arch", "to": "po", "label": "advises" }]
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
| `group` (on a node)      | A labelled container behind that node and everything under it, for example one team                                                                     |
| `levels`                 | Optional labels for soft mono-caps level bands (`["L0 value chain", "L1 process"]`), drawn only when no leaf group is stacked (`compactLeaves: false`) |

The root is a focal card (soft blue tint) by default; other nodes are white
hairline cards unless you set `kind`, which tints a parent and colours the border
of a last-level card. A `sub` with `|` separators is shown as
one detail line per part. Cards on the same level share one size.

Rules:

- **org-chart:** `label` is the role, `sub` is the person or what they own. For a
  Salesforce project show both sides as two `roots`: `"group": "Client team"`
  (executive sponsor, product owner, project manager, process owners and SMEs,
  Salesforce admin, change and training, super users) and
  `"group": "Implementation partner"` (engagement director, project manager,
  solution and technical architect, business analysts, consultants and
  developers, QA). Give each group its own `kind`, name the colours with
  `legendLabels`, and link the counterparts (sponsor to director, project
  manager to project manager). `examples/org-chart.json` is the pattern.
  Give every box the icon of what it does, not a person: `tile/shield_check` for
  security, `tile/code` for developers, `tile/graduation_cap` for training, in
  one tile colour per group.
- **role-hierarchy:** one node per role, named as in Setup. Say in the subtitle
  what the organization-wide default is, because that is what makes the
  hierarchy matter. Keep it to roles; permissions belong in a
  `permission-matrix`.
- About 30 nodes per page. Past that, cut the tree at a level and draw each
  branch on its own page.

## Discovery trees: process-hierarchy and discovery-mind-map

- **process-hierarchy** (aliases `process-decomposition`, `l0-l1-process-map`,
  `value-chain`): root = L0 value chain, children = L1 processes, grandchildren
  = L2 sub-processes; put the level in `sub` ("L1"). Show scope with `kind`
  (`success` in scope, `data` later phase, `muted` out of scope) and `badge`
  ("Phase 2", "Out of scope"); say what the colours mean in the subtitle. Four
  or more leaf children stack vertically. Stop at L2; detail goes in a
  `business-process-detail`.
- **discovery-mind-map** (aliases `mind-map`, `workshop-map`, `scope-map`):
  draws top-down, with each branch's leaves stacked in a column under it
  (`stackAt: 2`); set `"direction": "LR"` for a left-to-right map. Root = the
  programme, first-level branches = business context, objectives, stakeholders,
  current state, pain points, scope, constraints, open questions, each with its
  own `kind`; two or three short leaves per branch.

```json
{
  "type": "process-hierarchy",
  "root": {
    "label": "Serve the Customer",
    "sub": "L0",
    "children": [
      {
        "label": "Handle Enquiries",
        "sub": "L1",
        "kind": "success",
        "children": [{ "label": "Log case", "sub": "L2", "kind": "success" }]
      },
      {
        "label": "Bill and Collect",
        "sub": "L1",
        "kind": "muted",
        "badge": "Out of scope"
      }
    ]
  }
}
```

## Sales territories and site maps: territory-model and experience-site-map

- **territory-model** (aliases `territory-management`, `ett`,
  `sales-territories`; for a role-based view use `role-hierarchy`): Enterprise
  Territory Management. Root = the territory model (name the plan in `sub`),
  then regions, countries and segments. Put the owner or the assignment rule and
  the account count in `sub` ("Rule: Country in UK, IE | 640 accts"). Show phase
  with `kind` (`success` phase 1, `data` later phase) and `badge` ("Phase 2");
  use another `kind` for manually assigned named-account territories, and say
  what each colour means in the subtitle or `legendLabels`. Rules go in `sub`;
  the full rule logic belongs in a document.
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

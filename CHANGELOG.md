# Changelog

All notable changes to Archistry. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- **A build writes only the HTML page by default.** draw.io, PNG, JPG and SVG
  files are written when you ask for them (`--format html,drawio,png`), or later
  with Export in the page, `archistry export` or `archistry convert`. The agent
  no longer makes a picture to check its own work, which saves tokens. When a
  file from an earlier build is left behind, the build names it.

## [2.0.0] - 2026-12-29

All 50 diagram types were redrawn, the HTML page became a full editor, and the
skill now learns from the issues you flag.

### Added

**Diagram types**

- `business-process-overview`: an end-to-end process such as Lead to Cash, one
  level above the swimlanes.
- `salesforce-wireframe`: grey Salesforce screens with click paths and numbered
  notes, one step before a mockup.
- `lightning-page-mockup`: a Lightning page you can click through in the HTML
  file.

**Learning from mistakes**

- `archistry learn` writes a short lesson to `.archistry/lessons.json` in your
  project after an issue is fixed. The next `init` or `build` of that type shows
  it.
- `archistry lessons` lists them; `--remove <id>` takes one out.
- `learn` gives a tip when no agent file in the project points to the skill, so
  that short requests also use the lessons.
- After a build with a flaw, a `NEXT` line says what to do.
- `archistry report` writes a local bug report without the names in your
  diagram. Nothing is sent.
- `archistry check` proves that an engine change left all examples as they were.

**HTML editor**

- A side panel with Content, Style and Layout tabs, and a toolbar with icons.
- Rich text: bold, lists, spacing, alignment and text size.
- An icon picker with faces for people and an upload, and a choice of icon
  position.
- Badges you can add, edit, move and recolour.
- A key you can edit, and a menu for three header styles: header card, title
  band and plain title.
- Align, space evenly and match size for several shapes.
- Connector controls: route, label position, and how a line crosses another one.
- Trees flip between vertical and horizontal.
- Links on every shape, and a Pages menu.

**Icons**

- About 450 icons, up from about 200: official Salesforce product and industry
  icons, partner logos, general icons and 16 avatars for people.

**Guidance for agents**

- New references for design rules, self-healing, Flow diagrams and notes per
  agent (Claude Code, Codex, Gemini CLI, GitHub Copilot, Cursor).

### Changed

- **One look for all types:** equal boxes, level zones, straight and centred
  connectors with rounded corners, light fills and clear labels.
- **Architecture diagrams** are placed on a grid: a spec names the column and
  row of each card (`zones` and `cards`). The engine sizes, routes and checks
  the rest.
- `system-landscape` shows the layers of an agentic enterprise.
- `data-cloud-architecture` is drawn in layers, and `data-cloud-mapping` uses
  curves with pills.
- `flow-logic` looks like Flow Builder, says what each element does and reads
  more kinds of Flow.
- `value-stream-map` works out the total times for you.
- `process-hierarchy`, `role-hierarchy`, `territory-model` and
  `discovery-mind-map` are drawn top-down.
- `capability-map` lists the capabilities and systems on each card.
- Journeys, service blueprints, persona maps, roadmaps, project and cutover
  plans, tables, quadrants, story maps and sequences were redrawn.
- The header subtitle holds two lines, about 110 characters.
- "(illustrative)" appears only on the business process types.
- The dark theme is charcoal instead of navy.
- `SKILL.md` is shorter. The details moved to `references/`.
- HTML files are larger than in 1.3, because the editor, fonts and icons are
  inside the file.

### Fixed

- Diagrams look right in draw.io and its VS Code extension when the Inter font
  is not installed.
- Specs saved with a byte order mark or as UTF-16 are read, and a JSON mistake
  is reported with its line and column.
- Specs from 1.x that crashed the build now draw, or stop with a message that
  says what to change.
- Long texts wrap, grow the box or are shortened with a note in journeys, data
  models, mappings, flows, value streams and mockups.
- `archistry setup --remove` restores the instruction file exactly.
- Connector labels stay on their connector when a diagram changes.
- Animate moves connectors only, not table rules or dividers.

### Removed and renamed

| In 1.x                                                             | In 2.0                                          | What to do                                                                                                                                |
| ------------------------------------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `business-process`                                                 | `business-process-detail`                       | Nothing: the old name still builds. Use `business-process-overview` for the end-to-end view                                               |
| `flowchart`                                                        | `flow-logic`                                    | Nothing: the old name still builds as `flow-logic`                                                                                        |
| `lightning-page-wireframe`                                         | `salesforce-wireframe`                          | Nothing: the old name still builds. Use `lightning-page-mockup` for a page to click through                                               |
| `automation-map`                                                   | Removed                                         | Draw one `flow-logic` diagram per Flow or Apex trigger                                                                                    |
| `archistry automation-from-sfdx`                                   | Removed                                         | Run `archistry flow-from-metadata` on a Flow                                                                                              |
| `"header": "banner"`, `"title"`                                    | Drawn as the header card                        | Use `"band"` or `"plain"`                                                                                                                 |
| An unknown `--format`, or two entities or classes with the same id | Now an error that names the problem             | Correct the value or the id                                                                                                               |
| `children` in architecture specs                                   | Still builds, in a plainer look and with a note | For the new look write `zones` and `cards` (`layers` for `system-landscape` and `data-cloud-architecture`), as in `archistry init <type>` |

Diagrams you already built keep working: `.drawio` and `.html` files from 1.x do
not change until you build them again. A 1.x spec that is built again gets the
new look, except architecture specs with `children` (see the table).

## [1.3.0] - 2026-11-30

### Added

- `automation-map`: what runs when a record is saved, and in which order.
- `archistry automation-from-sfdx`: reads that from an SFDX project.

Both were removed in 2.0.0.

## [1.2.1] - 2026-11-30

### Added

- The spec field `illustrative`, which marks content that is made up. The build
  asks for it until it is set.
- Eval options to repeat cases, pick a model and run with `archistry setup`.

### Changed

- Agents pick the right set of diagrams more often: a process on a record with
  statuses also gets a state lifecycle, discovery marks the scope, and an ERD
  from a repository always uses `erd-from-sfdx`.

## [1.2.0] - 2026-11-27

### Added

- A header card on every diagram, after the Salesforce Architects kit of parts:
  title, description and key.
- Data model notation for licences, record types and virtual objects.
- `archistry setup`: makes Archistry the default for diagrams in a project's
  agent instructions.

### Fixed

- The command line works when the skill is installed through a symlink or a
  Windows junction.
- The skill description is within the limit of 1,024 characters, so it loads in
  all agents.
- Labels on timelines no longer run off the grid.

## [1.1.1] - 2026-11-20

### Changed

- `discovery-mind-map` is drawn top-down.
- `legendLabels` can rename line styles as well as colours.

### Fixed

- The build reports an icon key that does not exist.

## [1.1.0] - 2026-11-20

### Added

- Six discovery diagram types: `persona-map`, `process-hierarchy`,
  `value-stream-map`, `current-future-state`, `discovery-mind-map` and
  `workshop-plan`.
- Animate, which shows the direction of flow along connectors.

### Changed

- Highlight in the HTML page is a toggle and starts off.

### Fixed

- PNG and JPG export works where Edge on Windows returns too early.

## [1.0.0] - 2026-11-17

First release: 40 diagram types from discovery to go-live, editable draw.io and
HTML files, PNG, JPG and SVG export, and checks on every build.

[2.0.0]: https://github.com/abhishakec/archistry/compare/v1.3.0...v2.0.0
[1.3.0]: https://github.com/abhishakec/archistry/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/abhishakec/archistry/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/abhishakec/archistry/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/abhishakec/archistry/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/abhishakec/archistry/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/abhishakec/archistry/releases/tag/v1.0.0

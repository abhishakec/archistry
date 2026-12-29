# Design rules: what makes a diagram good

The engine takes care of sizes, spacing, contrast and lines. You decide what is
on the page and what the colours mean. The goal is a diagram that is clean,
modern, easy to read and has impact.

## Before you write

- **One message.** Decide the message and the audience first; include only what
  that message needs. Several focused diagrams beat one overloaded one.
- **Match the type to the scope.** Capability map: functions and business value.
  System landscape: products and how they connect. Solution architecture:
  products with integration detail. Roadmap: order over time. Process, sequence
  and flow: steps in time. Data model: entities and relationships.
- **Left to right, top to bottom.** Order lanes, steps, zones and `children` so
  that the main path flows that way.

## Header

- **Title:** the subject, never the type. The engine drops a repeated type and
  prints a NOTE when the title still repeats it.
- **Subtitle:** one short sentence on purpose, scope and message, about 110
  characters, two lines at most; longer text is cut with a NOTE. Not a list of
  object counts: rewrite the subtitle of a generator.
- **"(illustrative)":** the engine adds it on the business process types when
  `"illustrative"` is `true`, and takes it out of the header of every other
  type. Do not type it, and do not ask readers to check the content in the
  header.
- **Style:** `"header"` is one of the values below. Change it only when the user
  asks.

| `header`           | Name in the editor | Looks like                                                        |
| ------------------ | ------------------ | ----------------------------------------------------------------- |
| `"card"` (default) | Header card        | Title and subtitle on the left, the Key on the right, in one card |
| `"band"`           | Title band         | Title on a tinted band, the Key under the diagram                 |
| `"plain"`          | Plain title        | Title as text, the Key under the diagram                          |
| `false`            |                    | No header; only when the user asks                                |

- `meta` (`status`, `version`, `date`, `author`, `client`) shows under the
  subtitle, or in the Key panel when there is no Key. `meta.logo` adds an icon
  by the title.

## Key

- It is made from the kinds, statuses and line styles you use. Needed whenever a
  colour, line or icon means something that is not written on the diagram.
- Name every entry in the project's language with `legendLabels` (and
  `lineLabels` on grid diagrams): "In scope", not "Salesforce".
- A colour that means nothing should not be there. `"legend": false` only when
  all colours are explained by the labels themselves (a layered sharing model).

## Boxes and containers

- **Clear boxes.** Every box stands out from its container and its text is easy
  to read. The engine picks light fills and crisp borders; container borders are
  lighter than the borders of the boxes in them. See "Boxes and containers" in
  [spec-common.md](spec-common.md).
- **Few colours.** One `kind` per container. Let its boxes share it unless the
  box colour says something of its own (status, product). Stay near four.
- **Equal sizes.** Boxes of one kind have one width and height, and start and
  end have one size. The longest text sets the size of all, so shorten the one
  long label rather than setting a width.
- **Tall blocks.** One card that spans several rows (the system in scope, a hub)
  shows a large icon on top, then the title and its lines, centred. Three to six
  short lines.
- **Badges** are small and solid with white text; scope badges in a process
  hierarchy are light, so that they do not outshine the names. Use one word or
  two.

## Icons

- Colour icons: `product/` for Salesforce products, `standard/` for objects,
  `brand/` for other vendors, `tile/<name>:<colour>` for everything else.
- **Containers.** A Salesforce product, module, org or other system keeps its
  icon. The engine fills in the icon of a product it knows by name and prints a
  NOTE when one is missing. A container that only groups things (a quadrant, a
  branch, a stage, a theme) has none; a NOTE says so when it has one.
- **People** in a journey, blueprint, persona map or system context have a face
  from `avatar/`. Different people get different faces. Stakeholder cards have
  no icon: names and stance come first.
- Too many icons take the attention away from what matters. One per card.

## Connectors

- Elbow lines with rounded corners, straight where possible. The router does
  this.
- The line style says what kind of connection it is, the arrowhead the
  direction, the label what happens: "Looks up prices", not "Uses".
- Where two lines cross, the later one hops over (`"crossings": "arc"`, the
  default). `"gap"` cuts through, `"sharp"` is an angled kink, `"none"` is
  plain. In the editor a single crossing can be switched.
- Many crossings mean the order is wrong: move boxes that talk to each other
  next to each other, or split the diagram.

## Salesforce Architects standards

From the reference diagram guide (Introduction,
[Kit of Parts](https://architect.salesforce.com/docs/architect/reference-diagrams/guide/kit-of-parts),
[Data Model Notation](https://architect.salesforce.com/docs/architect/reference-diagrams/guide/data-model-notation)).
The engine draws the visual parts; you are responsible for the content.

- Every property (a system, a concept, an entity) is a card. Only its title is
  required; add `sub` or `items` for attributes and use zones to show grouping.
- Card colour and size tell card types apart. Number the steps of an interaction
  or a process.
- **Accessibility:** text contrast of at least 4.5:1, so keep the palette and
  never set light text on a light fill. Do not let colour be the only sign: add
  a badge, a label or a line style. Offer an image with alternative text when
  you share it.
- **Data model notation:** logical name plus API name on each entity, `#` for
  fields in the logical unique key and `•` for the others, crow's foot on the
  many side, a diamond on the master of a master-detail, `license` and `modeled`
  for licence and subtypes (see [tables.md](tables.md)).

## Look at the picture

Export a PNG, open it and go through this list:

- [ ] The message is clear in ten seconds, and the title and subtitle say it.
- [ ] No word is cut off, broken in the middle or on top of a line.
- [ ] No line runs through a box; labels sit beside their own line.
- [ ] Boxes of one kind have one size, rows and columns line up, and gaps are
      even.
- [ ] No large empty area and no crowded corner. The page is not much taller or
      wider than it needs to be.
- [ ] Every colour and line style is in the Key or obvious, in the project's
      words.
- [ ] The right icon on every product; none on containers that only group
      things.
- [ ] Names are correct: API names, products, people, spelling.

Fix the spec, rebuild and look again. What you had to correct is a lesson: see
[self-healing.md](self-healing.md).

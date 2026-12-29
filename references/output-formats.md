# Output formats: draw.io, HTML, images and the round trip

One model, several outputs. The model is uncompressed draw.io XML; the HTML page
embeds that XML; images are rendered from it. Nothing is uploaded anywhere.

```
spec.json ──build──▶ name.drawio  ◀──convert──▶  name.html
                          │                          │
                          └──────export──────▶ name.png / .jpg / .svg
```

## Commands

```bash
archistry build spec.json                                  # name.html only (the default)
archistry build spec.json --format html,drawio             # also the draw.io file, when asked for
archistry build spec.json --format html,png                # also an image, when asked for
archistry build spec.json --format all -o out/order-flow   # drawio + html + png + svg under another base name
archistry build spec.json --theme dark --scale 3           # dark HTML and images, 3x pixel density

archistry export name.drawio -o name.png                   # image from a (possibly hand-edited) file
archistry export name.html --format png,jpg,svg            # same, from the HTML
archistry export name.drawio -o page2.png --page 2         # one page of a multi-page file
archistry export name.drawio -o name.png --transparent     # PNG without a background

archistry convert name.drawio -o name.html                 # any draw.io file -> interactive HTML
archistry build spec.json --highlight --animate            # HTML opens with Highlight and Animate on (also adds flowAnimation to the .drawio)
archistry convert name.drawio -o name.html --animate      # same flags on convert
archistry convert name.html -o name.drawio                 # HTML saved from the browser -> draw.io
archistry validate name.drawio                             # lint: also accepts .html and spec .json
```

`build` exits 0 when the diagram passed, 2 when it failed, and 3 with `--strict`
when warnings remain. `--json` prints a machine-readable receipt (files, stats,
findings).

**Only the HTML is written unless you ask for more.** The page holds the whole
draw.io model, so nothing is lost: its Export menu, `archistry export` and
`archistry convert` make the other files at any time. When a `.drawio` or an
image from an earlier build lies beside the spec and this build did not write
it, the output names it on a line that starts with `older`: it still shows the
earlier diagram. Write it again only if the user still needs it, and not over a
`.drawio` they edited by hand.

## draw.io file

- Uncompressed XML: readable in a diff, reviewable in a pull request.
- Opens in draw.io desktop, app.diagrams.net, and VS Code with the draw.io
  Integration extension (`hediet.vscode-drawio`).
- Icons are embedded as data, so the file renders on any machine with no shape
  library installed.
- Connectors are attached to their boxes with fixed ports and explicit
  waypoints. Moving a box in draw.io keeps its connectors attached and
  orthogonal.
- Multi-page files (an Agent Interaction Map with instruction diagrams) use
  draw.io pages and page links.

## HTML file

A single offline file. No server, no network, no dependencies.

The page opens in view mode. Press `E`, or the Edit button, to change it.

| View                                                                       | Edit                                                     | Export                  |
| -------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------- |
| Drag to pan, Ctrl + wheel to zoom, `0` to fit                              | Drag to move (10px grid), handles to resize              | PNG (2×), JPG, SVG      |
| Click a box to see what it connects to; `H` turns on Highlight (see below) | Double-click to edit text                                | Copy PNG to clipboard   |
| `/` to find a box by name                                                  | Add cards, shapes, notes, zones, icons                   | Download .drawio        |
| `L` Animate: moving dashes show flow direction on every connector          | Connect two boxes (`C`), restyle or re-route a connector | Save HTML (keeps edits) |
| `T` light / dark, `P` presentation mode                                    | Undo / redo, duplicate, delete, arrange                  | Print / save as PDF     |
| Page tabs and drill-down links                                             | Ctrl + click follows a link; `?` opens the help          |                         |

### The editor

Everything on the page can be changed: titles, boxes, badges, icons, connectors,
the header and the key. Select something and the side panel shows its settings
in three tabs:

- **Content:** the words (bold, lists, spacing, alignment), the icon, the badge,
  and the link of a shape. Boxes that hold a list, such as fields, methods,
  capabilities or systems, show that list to edit.
- **Style:** fill, border and text colours (swatches, a picker or a hex value),
  line style, corners.
- **Layout:** size, position and stacking order. With two or more shapes
  selected: align, space evenly, match size. For a connector this tab is called
  **Route**: straighten, reverse, and how it passes another connector.

**Icons:** the picker offers the icons of the diagram, faces for people, and an
upload of your own SVG, PNG or JPG. **Icon position** puts it left, right, above
or below the words, or hides it; a position that does not suit the shape is left
out or greyed out. The words beside a removed icon move into the free space.

**Badges:** a badge on a card has its own section: change its words, shape,
place and colours, take it away, or add one to a card without.

**Header style:** the menu in the toolbar switches between Header card, Title
band and Plain title. The same choice in a spec is `"header"`: `card`, `band` or
`plain`.

**Key:** click it to rename, recolour, add or remove entries.

**Vertical or horizontal:** the branch trees (see [tree.md](tree.md)) have
"Diagram direction" in the Layout tab.

**Pages:** with more than one page, view mode shows tabs and edit mode a Pages
menu.

**Highlight** is a toolbar toggle (key `H`), off by default. When on, hovering
or clicking a box fades everything except that box, its contents and the
connectors attached to it. Boxes with no connectors and no contents (a lone
mockup widget) fade nothing, and hovering a container does not fade the page. On
a Lightning page mockup, which has no connectors, Highlight is a spotlight on
the card, row or panel under the pointer, in Edit as well.

With Highlight off, clicking a box still shows its details in the side panel,
and search still highlights matches.

**Animate** is a toolbar toggle (key `L`), off by default. It moves dashes along
each connector from source to target, like draw.io flow animation. Only
connectors move (a line attached to a box, or one with an arrowhead): column
dividers, table rules, the roll-back line and the samples in the Key stay still.
Reduced-motion settings are respected: a build-time default of "on" is skipped
for those users, who can still press the button.

Choose the defaults when generating:

- Spec: `"viewer": { "highlight": true, "animate": true }` (both optional,
  default `false`).
- CLI: `--highlight` and `--animate` on `build` and `convert` (they override the
  spec; `--animate=false` switches a spec default off).
- The choice is stored on the `<html>` element (`data-highlight="on"`,
  `data-animate="on"`) and Save HTML keeps the current state of both toggles.
- With animate on, every connector in the .drawio also gets `flowAnimation=1;`
  so draw.io animates it too. Without the option the .drawio file is unchanged.

Edits live in the page until the user chooses Export → **Save HTML** (a new copy
of the file with the edits inside) or **Download .drawio**. Both carry the same
model, so a diagram edited in the browser opens in draw.io and the other way
round.

## Images

- **SVG** is rendered by Node directly: no browser needed, scales without loss,
  text stays text.
- **PNG and JPG** are drawn by a locally installed Chromium-based browser in
  headless mode (Chrome, Edge, Chromium or Brave; found automatically, or set
  `ARCHISTRY_BROWSER` to the executable). Default scale is 2× for sharp slides
  and documents; `--scale 3` reads better when the image will be shrunk on a
  page. Where the browser launcher returns before the render finishes (Edge on
  Windows), the exporter falls back to a headless screenshot of each image and
  waits for the file. The result is the same size; JPG uses the browser's own
  JPEG encoder, and PNG stays transparent only with `--transparent`.
- The HTML page can also export PNG, JPG and SVG itself, which is the path for
  someone without Node.
- **When PNG export fails** although `doctor` found a browser: first try another
  browser with `ARCHISTRY_BROWSER`, then draw it from the SVG: export the SVG,
  put it in a small HTML page (`<img src="name.svg">`, no margin) and take a
  picture of that page:
  `msedge --headless=new --user-data-dir=<fresh temp folder> --window-size=W,H --screenshot=out.png file:///page.html`.
  On Windows the Edge launcher can return before the file is written, so wait
  for `out.png` to appear and look at it before you hand it over.
- For PowerPoint: insert the SVG, then right-click → Convert to Shape for native
  editable shapes. For Word, Confluence, Google Docs and READMEs use PNG or SVG.

## Limits to state honestly

- The HTML viewer and the image exporter draw the shapes this skill emits
  (cards, zones, swimlanes, ellipses, diamonds, cylinders, notes, documents,
  lifelines, images, ER and UML markers, orthogonal and curved connectors). A
  file hand-edited in draw.io with other stencils (AWS, BPMN 2.0 library,
  mockups) still opens and saves correctly in draw.io, but those stencils appear
  as plain rectangles in HTML and in `archistry export`. `archistry validate`
  and `archistry export` list them. With draw.io desktop installed,
  `archistry export` uses it automatically for such files.
- Connectors are routed around boxes when a spec is built. After a box is
  dragged by hand, in the browser or in draw.io, its connectors re-route with a
  simple elbow that does not avoid other boxes; nudge the box, or select the
  connector and use "Straighten / re-route". Rebuilding from the spec restores
  full routing but discards manual moves.
- Fonts: the HTML and the images carry Inter and JetBrains Mono inside them. A
  `.drawio` file cannot, so it names stand-ins (`Inter,Arial,sans-serif` and
  `JetBrains Mono,Consolas,Menlo,monospace`): without Inter installed, draw.io
  shows Arial and a line may wrap a little differently. Archistry takes the
  stand-ins off again when it reads the file.
- Compressed `.drawio` files are read and re-saved uncompressed by `convert`.
- Automated checks cover structure and geometry (overlaps, lines through boxes,
  clipped labels, contrast, crossings). They do not judge whether the diagram
  says the right thing.

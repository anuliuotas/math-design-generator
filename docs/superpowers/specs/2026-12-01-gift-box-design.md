# Gift box generator: design

Date: 2026-12-01. Status: draft for approval.

## Intent

A second generator next to the lampshade: a **gift box for jewellery and other small things**,
built from laser-cut plywood, with a **hinged lid and a latch** that are **3D printed**, and
decorated on the outside with **laser-cut veneer in the lampshade's style** (trees, ferns and
bushes in a field of Voronoi cells). The owner makes it as a present, by hand, from the files the
generator writes. The interior stays empty; the owner fits it out themselves.

Success: one set of files (laser DXF/SVG for plywood and veneer, STL for the printed parts) that
assembles into a box that closes squarely, latches, and looks like it belongs with the lampshade,
without measuring or fixing anything by hand beyond normal glue-up.

## Goals

- Rectangular box with a **tray lid** (a top panel and four short walls, 15-20 mm tall, default
  18), sized in millimetres (outside length, depth, height of the closed box).
- Plywood carcass (box: four walls and bottom; lid: four walls and top) with finger joints,
  kerf-compensated, laser cut.
- Two veneer layers on each decorated face: a **plain base veneer** (contrasting colour, chosen by
  the owner) glued to the plywood, and the **cut veneer** on top. The cutouts show the base veneer.
  The generator cuts both layers so they match exactly.
- Decoration: plants grow on the four walls from a band along the bottom, like the lampshade.
  The walls are treated as **one continuous strip around the box**, so a plant may continue across
  a corner (front onto side). The strip is the **full height of the closed box**, and is split at
  the lid line: the pattern continues from the box walls into the lid's rim, so a tree's crown
  carries on into the lid and the closed box reads as one picture (owner's decision). The **lid
  top gets cells only**, no plants.
- Hinges (two, on the back) and a latch (front) as **STL files made by the generator**, sized to
  the box: plywood thickness, veneer stack, box and lid dimensions. Printable on SLA or FDM.
- Same editing experience as the lampshade: plant list, drag plants along the walls, plant editor,
  undo/redo, autosave, project JSON save/open, SVG/DXF/PNG export, and a 3D preview.
- The same CLI pattern: `node tools/box-export.js key=value ... --project=box.json`.

## Non-goals

- Interior fittings (dividers, trays, ring slots, lining).
- Non-rectangular boxes, curved or domed lids, sliding lids, drawers.
- Plants on the lid, text or initials on the lid.
- Bought hardware (screws, metal hinges, magnets).
- PNG export from the CLI (same as the lampshade: Node has no canvas).

## Anti-goals (a failure even if it technically works)

- **The lampshade changes.** After the refactor the lampshade must cut exactly as before: same
  DXF/SVG for the same project and settings, same page behaviour.
- Parts that only fit after sanding or reprinting with fudged numbers. Every fit (finger joints,
  hinge clearance, latch engagement, slots for printed parts) comes from parameters the owner can
  calibrate once (kerf, measured plywood thickness, print clearance), with a test piece for each.
- The decoration fighting the hardware: veneer must never run under a hinge or latch.
- A page that needs a build server or install to use. Both pages stay single self-contained HTML
  files that can be published as claude.ai artifacts.

## Constraints

- **Materials.** Plywood nominally 3 mm (measured value is a parameter, default 3.0). Veneer about
  0.6 mm per layer (parameter), two layers. Grain of the cut veneer runs vertically on the walls
  (as on the lampshade: thin parts across the grain are weak). On the lid the grain runs along the
  box length (parameter; affects only the scored grain arrow and the warning text).
- **Laser.** Parts must fit the bed; the plywood and veneer sheets are parameters (default
  400 × 300 mm). **Veneer grain on the sheet** runs along the sheet's long side by default, with a
  setting `sheetGrain` [long|short] (my call; owner to correct if their sheets differ). Nesting
  rotates each veneer face so its required grain direction matches the sheet's. Never cut PVC (not used here, but the rule stays). Same output conventions as the
  lampshade: mm, red 0.1 mm hairlines for cuts, blue score lines, DXF R12 with layers CUT and SCORE.
- **Weeding workflow.** Same as the lampshade: cut veneer on cardboard, transfer tape, weed, glue,
  peel. Loose islands are fine because everything is glued.
- **Printing.** Owner has SLA and FDM printers. Print clearance is a parameter with presets
  (SLA 0.2 mm, FDM 0.35 mm gap between moving surfaces).
- **Libraries.** Only what the lampshade already uses: d3 7.8.5 (Voronoi), clipper-lib 6.4.2.
  No 3D library; STL meshes are built by hand (extrusions and cylinders) and written as binary STL.
- **Design rules carried over.** Wood between cells and twig width at least 2 mm, open area under
  about 60%, pipe-model branch widths, morphological clean-up, the plant types and their editors.

## Approaches considered

1. **Shared module plus a small build step (chosen).** Move the reusable code out of `index.html`
   into modules under `lib/`; both generators use them; `node tools/build.js` inlines the modules
   into each page so both stay single files. This is the cleaner structure CLAUDE.md already asks
   for, and plant/cell/export fixes reach both generators. Cost: the lampshade gets refactored
   first, and publishing needs one build command.
2. **Separate box page with a copy of the plant code.** Fastest start, lampshade untouched, but two
   copies that drift and every fix done twice.
3. **One page with a Lampshade/Box switch.** No sharing problem, but the page roughly doubles to
   about 3000 lines with two editors and two previews, and the HTML-slicing loader gets fragile.

The owner picked approach 1.

## Design

### Code structure

```
lib/          shared modules (plain scripts, no bundler)
  rng.js        mulberry
  geom.js       clipHalf, area, inset, roundPoly, pathOf, Clipper helpers (toC, fromC, boolOp, offsetC, rectC)
  plants.js     TREE/FERN/BUSH types, growTree, growFern, growBush, normPlant, plant shape/box
  pattern.js    the generalised strip pattern (see below): plants + cells + clean-up + joint strips
  export.js     writeDXF, SVG helpers, makeZip, PNG with pHYs
  stl.js        mesh helpers (extrude polygon, cylinder, transform) and binary STL writer   [new]
  box.js        box geometry: carcass parts, veneer faces, hinge and latch meshes           [new]
src/
  lampshade.html   the lampshade page with include markers instead of the shared code
  box.html         the box page
tools/
  build.js         inlines lib/*.js into src/*.html -> index.html, box.html (committed)
  export.js, coupon.js   lampshade CLI, now require lib/ directly
  box-export.js    box CLI
  box-coupon.js    box test pieces (finger joint, hinge, latch)
```

- Each `lib` module runs both as an inlined browser script and under Node `require`. Builder's call
  how (e.g. each file assigns to a shared namespace object and ends with
  `if (typeof module !== 'undefined') module.exports = ...`). In the browser, ClipperLib and d3 come
  from the CDN globals; in Node from `clipper-lib` and `d3-delaunay`, as `load-generator.js` does
  today.
- `index.html` and `box.html` at the repo root are **build outputs, committed**, so the files that
  get published and opened in a browser are always ready. `tools/build.js` marks them with a
  "generated, edit src/" comment at the top. The `function mulberry` / `lamp textures` slicing in
  `tools/load-generator.js` goes away.
- **Regression check for the refactor** (done before any box work): export the lampshade with the
  current code for a few settings (default, panels=3, glowlace, glow, a saved project), refactor,
  export again, and diff. Outputs must be byte-identical. Keep this as `tools/check-lampshade.js` or
  a documented command so later edits to `lib/` can be checked too.
- CLAUDE.md and README.md are updated for the new structure and the box generator.

### The generalised strip pattern

The lampshade pattern is one strip of width W and height H, with solid joint strips at equally
spaced panel boundaries. The box walls are the same thing: a strip of width = the box perimeter,
with corners where the lampshade has joints, except the boundaries are **not equally spaced**
(front and back are longer than the sides).

The box also needs one **horizontal** joint strip (the lid line): cells are generated separately
in the stretches above and below it, plants are not affected by it, and the strip is subtracted
like the vertical ones. The lampshade passes no horizontal strips.

So `generate()` is generalised to take a list of boundary positions instead of `panels`:
`boundaries = [x0, x1, ...]` along a strip of width W that wraps. The lampshade passes
`j*W/k` for j = 0..k-1 (exactly today's behaviour); the box passes the four corner positions.
Everything else (plant placement, sample grid, one Voronoi diagram per stretch between strips,
clean-up, strip subtraction) stays the same. Plants still wrap at W.

The cells-only lid top uses the same cell code on a rectangle with no plants.

### Box geometry

Parameters (the box's `P` object, all mm unless noted; defaults in brackets):
`length` [200], `depth` [140], `height` [90] outside dimensions of the plywood carcass;
`ply` [3.0] measured plywood thickness; `kerf` [0.1]; `veneer` [0.6] per layer;
`lidH` [18] outside height of the lid (15-20 recommended, warn outside that); `split` [2.5] solid
band on each side of the lid line; `finger` [~10] target finger width;
`clearance` [0.2 SLA / 0.35 FDM] print gap; `printer` [sla|fdm];
the pattern settings from the lampshade (`border`, `corner` strip width instead of `seam`, `style`,
`twig`, `near`, `bg`, `web`, `round`, `seed`, plant defaults); `sheetW`, `sheetH` [400, 300].

- **Carcass.** Two open trays with finger joints on all meeting edges, kerf-compensated (fingers
  grown by kerf/2 per side): the **box** (four walls, bottom inside the walls) and the **lid**
  (four walls, top panel inside the walls), mirror images of each other. Box wall height =
  `height - lidH`, lid wall height = `lidH`, so the closed box is `height` tall. Lid and box have
  the same plywood footprint, so with the same veneer on both, **the lid is flush with the box**
  on all sides (owner's decision) and the closed box reads as one block. The hinge axis, hinge
  leaves and the latch reach are measured from the veneered faces. Opening is by the latch (the
  hook doubles as the grip; no finger notch).
- **Locating corners** (builder change, replaces the plywood liner). A plywood liner glued inside
  the box walls would lie in exactly the plane of the lid's inner wall faces, so the lid would fit
  with zero clearance and stick. Instead four **printed L-shaped corner locators** (legs 10 mm,
  3 mm thick) glue into the box's inner corners and stand 4 mm above the rim; the part above the rim
  is set in by the print clearance, so the lid drops over them and stays square.
- **Hinge and latch mounting.** The two hinges span the lid line on the back (one leaf on the box's
  back wall, one on the lid's back wall), each about 1/5 of the length in from the ends; the latch
  spans the lid line at the centre of the front. Each printed part is glued to the
  plywood and located by **tabs that go into slots** laser-cut through the plywood (no screws). The
  veneer layers have a matching **window** at each mount, so printed parts sit directly on the
  plywood and the veneer stack around them hides their edges.
- **Veneer faces.** Nine decorated faces, each with a base and a cut veneer piece: four box walls,
  four lid walls, the lid top. At the corners, the front and back pieces run past the corner by the
  side veneer's thickness so they cover its edge (builder's call to choose the other way round if it
  lays out better; it must be consistent between layers). The lid top pieces cover the top edges of
  the lid-wall veneer. The bottom is not veneered; the bare plywood rims at the lid line are not
  veneered.
- **Wall pattern.** One strip, perimeter wide and `height` tall (the closed box), generated once,
  then split at the lid line into box-wall and lid-wall pieces. The perimeter starts at the
  back-left corner and runs front, right, back, left (or any fixed order; builder's call). A solid
  `corner` strip (default a few mm) is left at each corner so cells end in a straight edge, like the
  lampshade's joint strips, and a solid `split` band on each side of the lid line does the same
  there: in the generator the lid line is a horizontal joint strip, so cells are generated
  separately above and below it (no slivers), while **plants are generated once across it** and
  simply cut by the band. The `border` band is solid at the very top and bottom of the strip;
  plants grow from the bottom band and may reach up into the lid rim. Windows for hinge and latch
  are kept clear: no cells or plant cut within a margin of them.
- **Plants on corners.** Plants may run across a corner; the corner strip stays solid and cuts
  them, and the two halves are on different veneer pieces. No warning (a design choice, like ferns
  over a joint), except trees, which are flagged like the lampshade flags trees on a joint.

### Printed parts

- **Hinge.** Print-in-place knuckle hinge: two leaves with interleaved knuckles and an integral pin,
  separated by `clearance`, printed flat and opened after printing. One leaf glues to the box's back
  wall, the other to the lid's back wall; the knuckle axis sits at the lid line, just outside the
  veneered face, so the lid opens past 90° with a stop at about 100-110° (it stays open). Tabs on each leaf fit the
  laser-cut slots. Knuckle count and diameter scale with the box; minimum feature sizes respect the
  printer preset.
- **Latch.** Printed hook on the lid's front wall that snaps over a printed catch on the box's front wall
  (a flexing tongue sized for the printer preset: thicker and longer for FDM). Both parts tab into
  slots. The hook's visible face may carry a simple leaf outline to echo the veneer (builder's call;
  plain is acceptable).
- **STL.** Binary STL, mm, one file per part type (`hinge.stl`, `latch-hook.stl`, `latch-catch.stl`)
  plus a combined `box-parts.stl` laid out for one print. Parts are closed, correctly oriented
  meshes; overlapping shells inside one part are acceptable (slicers union them) but the two moving
  bodies of the hinge must never touch.

### Test pieces (`tools/box-coupon.js` and a page button)

Like the lampshade coupon: a small finger-joint corner (two plywood pieces, to check kerf and
`ply`), a slot strip for tab fit, and a short printed hinge and latch at the chosen clearance. The
owner cuts and prints these first and feeds back kerf, `ply` and `clearance`.

### Outputs

- Plywood: one DXF/SVG with all carcass parts nested on sheets of `sheetW × sheetH` (simple shelf
  packing; extra sheets if needed), cut and score layers (score: part labels and grain arrows).
- Cut veneer: one DXF/SVG with the nine decorated faces laid out (box walls, lid walls, lid top),
  each labelled. Also each face on its own as DXF/PNG (as the lampshade's "Panels as DXF/PNG").
- Base veneer: the nine plain rectangles with hinge/latch windows.
- STL files (above) and the project JSON (`{app:'veneer-box', version:1, name, units:'mm',
  settings, plants}`); plant `x` is mm along the wall perimeter from the strip start.

### The page (`box.html`)

Same look, fonts and controls as the lampshade page (same CSS tokens, light/dark). Left: a 3D
preview of the box (canvas, rotatable, lid opening on demand, veneer textures with the base colour
showing through the cutouts, base and top veneer colours selectable for preview). Under it the
unrolled wall strip with corners marked, where plants are dragged, plus the lid top. Right: settings
(size, materials, printer, pattern), plant list and editor, save buttons. Builder's call on the 3D
rendering technique within canvas 2D (e.g. orthographic projection with affine-mapped face
textures); it does not need to be photoreal.

## Left to the builder

- Module mechanics for Node + browser, the include marker syntax, and how `build.js` works.
- Exact finger-joint layout, lid locating-layer gap, hinge knuckle geometry, latch shape and flex
  dimensions, within the clearance and printer presets.
- Sheet nesting algorithm (simple is fine), labels and score marks.
- 3D preview technique and UI layout details, following the lampshade page.

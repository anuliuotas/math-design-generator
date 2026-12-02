# Laser-cut veneer generators: lampshade and gift box

Two generators that share one pattern engine: L-system trees, ferns and bushes in a field of Voronoi
cells, cut from wood veneer on a laser cutter.

- **Lampshade** (`index.html`): a cylindrical shade. The cut veneer is glued onto a diffuser (thin PVC
  sheet or light cloth), so the cutouts glow bright and the thin veneer glows warm amber.
- **Gift box** (`box.html`): a finger-jointed plywood jewellery box with a tray lid, 3D-printed hinges
  and latch, and two layers of veneer outside (see "Gift box" below).

## The physical build (the reason for most design rules)

- Cylinder held round by a metal ring of **401 mm outer diameter**; the shade wraps around the outside
  of the ring, 250 mm high by default. Veneer plus linen/PVC is about **1-1.5 mm** thick (`thick`,
  default 1.25). The cut length is measured at mid-thickness: W = pi x (diameter + thick)
  (`circ()`), 1263.7 mm by default, so the inside of the shade fits the ring.
- Joints overlap by **10 mm** (`seam`).
- Material: wood veneer, **grain runs vertically** (parallel to the cylinder axis) so it bends easily.
  Thin parts running across the grain are weak.
- The laser bed has a mesh grid, so small pieces drop through. The workflow is: cut on a sacrificial
  cardboard sheet, apply transfer tape over the whole sheet, lift, weed out waste, glue to the
  diffuser, peel the tape. Because everything ends up glued, loose islands are fine.
- The shade is cut in **panels** that **overlap** at every joint, including the closing one.
  Each panel has a full-width solid strip at both ends, and neighbouring panels are glued
  strip-on-strip. No butt joints.
- Never laser-cut PVC (it releases chlorine gas). The PVC or cloth is cut by hand.

## Files and build

**Edit `src/` and `lib/`, then run `npm run build`. Never edit `index.html` or `box.html` by hand:**
they are generated (a comment at the top says so) and committed, so they can be opened or published
as claude.ai artifacts straight away. `npm test` checks they are up to date.

- `lib/*.js`: plain script fragments that share one scope (not ES modules). They read `P`, `G`,
  `ClipperLib`, `d3` and app functions such as `frame()` as free variables.
  - shared: `core.js` (mulberry, geometry and Clipper helpers), `plants.js` (tree/fern/bush growth,
    `normPlant`, `plantShape`, `plantBox`), `pattern.js` (`buildPattern(layout)`), `dxf.js`
    (`writeDXF`), `score.js` (7-segment score digits), `files.js` (page only: `saveFile`, `makeZip`,
    `pngDpi`).
  - lampshade: `lampshade.js` (`circ`, `frame`, `autoLayout`, `lampLayout`, `generate`, projects, panels,
    SVG/DXF).
  - box: `stl.js` (meshes, binary STL), `box.js` (`BOX_DEFAULTS`, `boxDims`, `faceRanges`, finger-jointed
    `carcassParts`, `kerfed`), `hardware.js` (`hwSpec`, hinge/latch/corner meshes, tabs), `boxpattern.js`
    (`frame`, `boxLayout`, `boxAutoLayout`, `buildBox`, `faces`), `nest.js` (`shelfPack`, `grainRot`),
    `boxexport.js` (cut files, STL, projects, warnings), `boxcoupon.js` (`buildCoupon`).
- `src/lampshade.html`, `src/box.html`: the pages, with `/*@include NAME*/` lines where lib files go.
- `tools/build.js`: builds the pages (`--check`: exit 1 if a built page is stale).
- `tools/load-lib.js`: `loadLib(files, P, names)` evaluates lib files in Node, the same way the pages
  inline them. `tools/load-generator.js` (lampshade, defaults from `src/lampshade.html`) and
  `tools/load-box.js` (box, defaults from `BOX_DEFAULTS` in `lib/box.js`) build on it.
- `tools/export.js`, `tools/coupon.js`, `tools/dxf.js`: lampshade CLI (as before).
- `tools/box-export.js`, `tools/box-coupon.js`: box CLI.
- `tools/check-lampshade.js`: regression check. Six lampshade configurations must produce exactly the
  SVG/DXF/project hashes in `test/golden/lampshade.json`. Run it after any change to `lib/`; rewrite
  the golden file (`--update`) only when a lampshade change is intended.
- `test/*.test.js` (`npm test`, node:test): pattern, STL, carcass (every point of the plywood shell
  belongs to exactly one part), hardware, box pattern, exports, coupon, and both pages loaded in jsdom.

## Commands

Needs Node 22.12 or newer (d3-delaunay is ESM-only and the tools `require()` it).

```
npm install
npm run build                 # after editing src/ or lib/
npm test                      # all tests; npm run check: lampshade regression only
node tools/export.js diameter=401 thick=1.25 panels=3 seam=10 shape=mixed seed=2026
node tools/export.js --project=my-shade.json
node tools/coupon.js
node tools/box-export.js length=200 depth=140 height=90 lidH=18 ply=3 printer=sla seed=2026
node tools/box-export.js --project=my-box.json
node tools/box-coupon.js ply=3 kerf=0.1 printer=fdm
```

Any key of the `P` defaults object in `src/lampshade.html` (lampshade) or `BOX_DEFAULTS` in `lib/box.js` (box) can be passed as `key=value`; `--out=name` sets
the file name. `--project=file.json` cuts a project saved from the page (settings given as `key=value`
still apply on top; an overridden diameter or thickness rescales plant positions). Without it, a random layout is
made from `seed`, `trees`, `ferns` and the plant defaults. To view the interactive page, open
`index.html` in a browser (it needs internet for the two CDN scripts and Google Fonts).

## Output conventions

- Units are millimetres. Cut lines are red `#ff0000`, 0.1 mm hairlines; score lines are blue.
- DXF is R12 (AC1009): closed POLYLINEs, CIRCLEs and LINEs; layers CUT (colour 1) and SCORE (colour 5).
- Panels are stacked top to bottom in one file with a 10 mm gap.

## Projects and plants

The design is a list of plants, each placed and grown on its own; nothing about a plant depends on
the others or on the cell seed. A plant record (`normPlant()` validates and fills it):

- tree: `{kind:'tree', type, x, h, width, seed, flip, iter, angle, trunk}`
- bush: `{kind:'bush', type, x, h, width, seed, flip, angle, stems, detail, stem}` (`detail` 2 =
  flowers or berries; `angle`, `stems` and `h` follow the type's defaults and reset on type change)
- fern: `{kind:'fern', type, x, h, width, seed, flip, angle, fronds, detail, stem}` (no `type` = `lady`;
  `angle` = outermost frond from vertical in degrees, default the type's `spread`, reset on type change)

`x` is the base position in mm along the circumference (wraps at W), `h` the height in mm,
`width` a horizontal squeeze in % (default 100; applied after growing, so the shape is kept). `P.plants`
holds the list; when it is null (CLI without a project), `generate()` falls back to `autoLayout()`.
`twig` is shade-wide. A project file is `{app:'veneer-lampshade', version:1, name, units:'mm',
settings:{...PROJECT_KEYS}, plants:[...]}` (`toProject()` / `applyProject()`). Files without
`thick` (saved before it existed) open with thick 0, so they cut exactly as before.

In the page: drag a plant on the unrolled view (x only, plants stay rooted in the bottom band), or
edit it in the plant editor; "New shape" re-rolls only that plant's seed; "Fill with random plants"
replaces the list with `autoLayout(randomSeed)`. Undo/redo (Ctrl+Z / Ctrl+Shift+Z), arrow keys
nudge the selected plant (Shift for 10 mm), Delete removes it. The project autosaves to
localStorage and saves/opens as `.json`. Trees that run into a joint strip are flagged (⚠); ferns
and bushes are not (overlapping a joint or each other is a design choice).
The preview's spin can be stopped (remembered per browser; off by default with reduced motion).
"Open large view" shows the unrolled shade in a dialog, as assembled or as cut panels, with
optional red cut lines; Ctrl+wheel or pinch zooms around the cursor, drag or scroll pans,
keys + - 0 (fit) 1 (actual size, 96 px = 25.4 mm). It re-renders whenever the pattern rebuilds.

## How the pattern is built (buildPattern() in lib/pattern.js)

`buildPattern(layout)` works on one strip `W` wide and `H` tall that wraps at `W`: `xs` are the
vertical joint-strip centres (`xs[0]=0 ... xs[k]=W`), `seam` their width (0 = seamless wrap), `ys`
horizontal strips `ysw` tall, `solid` extra rectangles kept solid, `plants` the plant records. The
lampshade's `lampLayout()` passes `j*W/k` strips (the expression is kept exactly so files stay
identical); the box passes its four uneven corners, the lid line and the hardware windows.

1. **Trees**: L-systems with seven types in `TREE_TYPES`: upright, leaning, bushy, spreading,
   weeping (willow-style: rising leader, arching limbs, hanging strands), conifer (tiered,
   drooping branches that shorten upward), oak (short trunk splitting low into heavy limbs,
   crooked twigs from `kink`, a random bend per step, and a broad dome crown). Turtle drawing with per-type angle multiplier and
   tropism: `trop` (pull up), `droop` (pull down for side branches), `bend` (per-depth array).
   Tropism uses the shortest angular difference (atan2), which matters for branches pointing left.
   Side branches never go below the base (y = 0): near the ground they turn flat and run along it,
   so drooping conifer skirts stay inside the shade.
   In the random layout, "Mixed" deals types from a shuffled deck so all seven are used before any
   repeat, never twice in a row. Each tree grows from its own `mulberry(seed)`.
2. **Ferns**: parametric L-system in `growFern`, seven types in `FERN_TYPES`. Pinnate fronds are a
   midrib with alternating pinnae in an `outline` (leaflet length along the frond), optionally
   divided again into pinnules (`detail` 1 or 2); pinnules shorter than about 2 x twig are skipped.
   - lady: clump of arching fronds, lanceolate (widest about a third up). The original fern.
   - ostrich: narrow vase of steep fronds, widest near the top, short stalks.
   - hartstongue: rosette of undivided strap leaves; `detail` 2 gives a wavy edge.
   - fiddlehead: open fronds plus croziers (stalk rolling into a log spiral, about half the fronds).
   - treefern: trunk (0.55 h) with a crown of `fronds + 2` arching, drooping fronds.
   - maidenhair: wiry stems with alternate fan leaflets (3 strokes); `detail` 2 puts leaflets on
     side stalks. The stalk (first 35%) rises steeply, then the blade arches; tips level out at a
     clearance above the ground so leaflets never touch it.
   - bracken: up to 2 upright fronds, long bare stalk, opposite leaflet pairs on every second node
     in a triangular outline (tiers widest at the bottom).
   Maidenhair and bracken are in `FINE_FERNS`: the page warns when twig is under 3 mm.
   Parts the pipe model would make too thin (leaf blades, croziers, tree-fern trunk) carry an
   explicit width `wk` (times the stem width). Fern segments are clamped to y <= 0 (ground). `hMul` is a type's usual height relative to `fernH`;
   switching type in the editor rescales `h` by it. Tree ferns pack like trees in the random layout. In the random layout, fern seeds come from their own stream
   (`seed*7+13`) so changing the fern count never reshuffles trees; `fernShape` mixed deals types
   from a shuffled deck.
2b. **Bushes**: `growBush`, five types in `BUSH_TYPES`, rooted like ferns (`fernBase`), from their
   own random stream (`seed*13+7`) and deck (`bushShape`) in the random layout.
   - shrub: forking twigs with three-leaf clusters at the tips, filling into a dome (blooms: dots).
   - lavender: fine straight stems, narrow leaf pairs low down (blooms: bud spikes on top).
   - grass: tapered arching blades (blooms: taller stalks with drooping plumes).
   - berry: open zigzag twigs, a leaf at every fork and a pair at each tip (blooms: 3-berry clusters).
   - rose: arching canes with three-leaflet leaves (blooms: five-petal flowers at the tips).
   Leaves, petals, buds and berries are short strokes with explicit widths; `cane()` is the shared
   rise-then-arch stem walker that keeps tips clear of the ground.
3. **Branch widths** follow the pipe model: width = trunk x sqrt(descendant segments / root),
   floored at `twig`. Widths are quantised to 0.25 mm; consecutive same-width segments are joined
   into polylines and offset with round joins and caps in Clipper, then unioned.
4. **Layout**: plants are placed at their own `x`. `autoLayout()` (random layout only) grows every
   plant first and measures it (full width, and width near the ground up to fern height). Plants are
   interleaved, split into panels by width load, then packed with minimum separations: ferns may sit
   under tree canopies but must clear trunks and low branches; tree canopies may overlap by up to 40%.
   Leftover space is shared as equal gaps (half gaps at panel edges). A crowded panel is scaled down
   uniformly. Auto-placed plants never cross a joint strip; manually placed ones can (warned).
5. **Cells** (`P.seed`, "Cell pattern seed"): dart-throwing seed points, denser near plants
   (`near`) and coarser away (`bg`), one Voronoi diagram per stretch between joint strips, bounded by the strip edges, so cells end in a
   straight edge beside each strip instead of being sliced into slivers (with `seam` 0 the diagram is
   periodic instead: points copied at x +/- W so the pattern wraps seamlessly). Each cell is inset
   by `web/2`, corners rounded (`round`), clipped to [0, W].
6. **Styles**: silhouette (cells minus plants: solid wood plants), glowlace (plants cut out,
   separated from cells by a wood outline of `web` width), glow (only plants cut).
7. **Clean-up**: morphological opening (offset -m then +m) removes slivers; paths under 4 mm2 are
   dropped; joint strips of width `seam` are subtracted at every panel boundary.

## Panels and joints

`panelSpans()`: panel j covers pattern x from `j*W/k - seam/2` to `(j+1)*W/k + seam/2`, so each panel
is `W/k + seam` wide and carries a full strip at both ends. Veneer length = `k * (W/k + seam)`;
after overlapping, the circumference is exactly W. The page preview shows the shade **as
assembled** (overlaps glued, ruler reads the finished circumference); the cut file shows panels.

## Defaults and safe limits

Defaults (the `P` object): diameter 401 (ring outer diameter = shade inside), thick 1.25, height 250,
border 15, panels 1, seam 10, silhouette,
mixed trees x3, mixed ferns, growth steps 5, angle 28 deg, trunk 12, twig 2.5, ferns 3 (height 90, 4 fronds,
divisions 2, stem 3.5), bushes 2 (height 70, stem 2.5), cells near 14 / background 24, web 3, rounding 1.2, seed 2026, plants null.
The tree and fern values are the defaults for random layouts and for new plants.

Rules of thumb: wood between cells and twig width at least 2 mm (more across the grain), open
area under about 60%, panel width must fit the laser bed (at 40 cm diameter use 3 or 4 panels).

## Status and ideas for next steps

- The test coupon has been designed; the bridge-ladder results from a real cut are not yet known.
  When they are, set `web` and `twig` defaults to the narrowest width that survived across the grain,
  plus the measured kerf.
- The browser page saves SVG, DXF and project JSON, and each panel on its own as DXF or PNG
  ("Panels as DXF" / "Panels as PNG"). One panel saves directly; several go into one ZIP
  (store-only `makeZip()` in the UI section). PNGs are true size: white veneer, black cutouts,
  black outline, 150/300/600 dpi stored in a pHYs chunk so LightBurn and print software scale
  them right. claude.ai downloads only allow common file types, so a plain DXF save there falls
  back to a ZIP holding the DXF. PNG export is page only (Node has no canvas).
- Generation takes about 1-3 s with many plants or at 6-7 growth steps (Clipper offsets dominate).
- Gift box: nothing has been cut or printed yet. Cut and print the box test pieces first; the hinge
  geometry (knuckle radius, stop ear at 105°) and the latch flex are untested in real material.

## Gift box (box.html)

### The physical build
- A **box tray** (four walls and a bottom inside them) and a **lid tray** (four walls and a top inside
  them), laser-cut plywood with finger joints, same footprint. `length` x `depth` x `height` is the
  outside of the closed plywood box; `lidH` is the lid tray's height (15-20 mm recommended, warned
  outside). Joint rules: the 3D corner cubes belong to the left/right walls; along every edge the first
  panel owns the even finger segments (front/back over sides, walls over bottom/top); finger count is
  the nearest odd number to edge/finger, at least 3. Parts are offset by `kerf/2` (holes shrink).
- **Veneer**: two layers on each of nine faces (four box walls, four lid walls, lid top): a plain base
  veneer, then the cut veneer in a contrasting colour, so cut-outs show the base colour. `veneer` is one
  layer; `t2 = 2 x veneer`. Front/back pieces are `Lf = length + 2 t2` wide and cover the edges of the
  side pieces; the lid top is `(length + 2 t2) x (depth + 2 t2)`. The lid is flush with the box.
- **Wall pattern**: one strip `W = 2 Lf + 2 depth` wide and `height` tall, in the order front, right,
  back, left from the front-left corner; plant `x` is mm along it. Corners are vertical joint strips
  (`corner` wide), the lid line is a horizontal strip `2 x split` tall at `y = lidH`; plants grow once
  across it, so trees reach up into the lid. The lid top is cells only (`topLayout()`).
- **Printed parts** (STL, print orientation: x out of the box, y up, z along the hinge axis), all from
  `hwSpec()`: two print-in-place knuckle hinges on the back at `Lf/5` and `4 Lf/5` (5 knuckles,
  30 mm long, integral pin r 1.4, bore pin + clearance, axis `R + clearance` out from the plywood so the
  turning knuckles clear its edges, a stop ear that meets the other leaf at ~105°); a latch (flexing tongue with a lip on the lid, a ridge on the box, tongue 0.9 mm SLA /
  1.6 mm FDM) at the front centre; four **corner locators** (L, 10 mm legs) glued in the box's inner
  corners, standing 4 mm above the rim and set in by the clearance above it so the lid drops over them
  (they replace a plywood liner, which would have had zero clearance). Every part has tabs (5 x 3 mm,
  `ply` deep) that glue into slots cut through the plywood (tab + clearance all round); the veneer has
  a window at each mount, so parts sit on the plywood. `clearance`: SLA 0.2, FDM 0.35 by default.
- **Limits**: the shortest box is `minBoxLength()` (two hinge windows at `Lf/5` and `4 Lf/5` kept
  `corner/2 + 2` mm off the corners, about 93 mm by default). `BOX_LIMITS` holds every number setting's
  range (the page's sliders); project files are clamped into it. When the veneer stack `t2` is wider than
  half the corner strip, the ends of the front and back veneer (which cover the side veneer's edges) are
  kept solid for `t2`. Plants that run into a hinge or latch window are warned about (`windowCrossings`).
- **Sheets**: parts are shelf-packed on `sheetW x sheetH` sheets, stacked 10 mm apart. Veneer faces are
  turned so their grain follows the sheet's (`sheetGrain`: grain along the sheet's long or short side);
  a face that cannot fit with its grain right is an error naming it.
- **Test pieces** (`tools/box-coupon.js`, page "Test pieces"): finger-joint pairs at kerf -0.05/+0/+0.05,
  tab slots at clearance -0.1..+0.3 (scored 1-5), a veneer window, and three test hinges at clearance
  -0.1/0/+0.1 marked with 1-3 dots.

### Outputs
`name-plywood.dxf/.svg`, `name-veneer.dxf/.svg` (cut veneer, faces numbered in their bottom band),
`name-base.dxf` (base veneer with windows and grain arrows), `name-faceN-ID.dxf`, `name-hinge.stl`,
`name-latch-hook.stl`, `name-latch-catch.stl`, `name-corner.stl`, `name-parts.stl` (everything for one
box) and the project `name.json` (`{app:'veneer-box', version:1, name, units:'mm', settings, plants}`).
Lampshade and box projects refuse each other with a message naming the right page or tool.

### The page
Same editor as the lampshade (plant list, drag along the unrolled walls, undo/redo, autosave under
`veneer-box-project`), a rotating 3D preview with an "Open lid" button (canvas 2D, orthographic,
face textures in the chosen veneer colours), the lid top, a large view (walls, veneer as cut, plywood
as cut), and save buttons for every output (several files go into one ZIP). Changing length, depth or
veneer keeps each plant at the same fraction of its own face (`rescalePlants`).
Box colours (`colTop`, `colBase`) default to dark veneer over a bright base (painted plywood); the 3D
view, the rims and the flat views all use them. The 3D view: drag turns (x) and tilts (y, 5-85°), Shift-,
middle- or right-drag pans, wheel or pinch zooms around the pointer (0.6-10x), the − + buttons zoom
about the centre, double-click or "Reset view" resets. With the lid open it draws the plywood rims,
floor, ceiling and inner walls (insides drawn first, the farther one first, then the outside back to
front); zooming stops the spin for that visit without changing the remembered spin setting.

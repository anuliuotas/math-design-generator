# Laser-cut veneer lampshade generator

A generator for a cylindrical lampshade cut from wood veneer on a laser cutter. L-system trees and
ferns sit in a field of Voronoi cells. The cut veneer is glued onto a diffuser (thin PVC sheet or
light cloth), so the cutouts glow bright and the thin veneer glows warm amber.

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

## Files

- `index.html`: the whole interactive generator, a single self-contained page (published as a
  claude.ai artifact). Libraries: d3 7.8.5 (cdnjs) for Voronoi, clipper-lib 6.4.2 (jsDelivr) for
  polygon booleans and offsets.
- `tools/load-generator.js`: evaluates the generator section of `index.html` in Node, so the page
  and the CLI share one implementation. It slices the script from `function mulberry` to
  `/* ---------- lamp textures`. Keep those two markers if you edit the page.
- `tools/export.js`: full shade cut file as SVG and DXF, plus the project JSON that was cut; with
  more than one panel also one DXF per panel (`-panel1of3.dxf`, ... from `buildPanelDXF(j)`).
- `tools/coupon.js`: 100 x 150 mm test coupon as SVG and DXF.
- `tools/dxf.js`: re-exports `writeDXF` from the page (minimal R12 writer: mm, layers CUT and SCORE,
  y flipped for CAD). The page's `buildDXF()` lays out the panels; "Save DXF" and the CLI share it.

## Commands

```
npm install
node tools/export.js diameter=401 thick=1.25 panels=3 seam=10 shape=mixed seed=2026
node tools/export.js --project=my-shade.json
node tools/coupon.js
```

Any key of the `P` defaults object in `index.html` can be passed as `key=value`; `--out=name` sets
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

## How the pattern is built (generate() in index.html)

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
- A cleaner structure would move the generator into its own module imported by both the page and
  the tools, instead of slicing the HTML.

# Veneer generators: lampshade and gift box

Laser-cut veneer with L-system trees and ferns in a Voronoi field: a lampshade (`index.html`) and a
jewellery box with printed hinges and latch (`box.html`). See CLAUDE.md for details.

Edit `src/` and `lib/`, then `npm run build` (the two pages are generated). `npm test` runs the tests.
Needs Node 22.12 or newer.

Continue in Claude Code from this folder:

    claude "$(cat PROMPT.md)"

Or run the tools directly:

    npm install
    node tools/export.js diameter=401 thick=1.25 panels=3 seam=10 seed=2026
    node tools/export.js --project=my-shade.json
    node tools/coupon.js
    node tools/box-export.js length=200 depth=140 height=90 seed=2026
    node tools/box-coupon.js

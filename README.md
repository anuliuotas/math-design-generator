# Lampshade generator

Laser-cut veneer lampshade: L-system trees and ferns in a Voronoi field. See CLAUDE.md for details.

Continue in Claude Code from this folder:

    claude "$(cat PROMPT.md)"

Or run the tools directly:

    npm install
    node tools/export.js diameter=401 thick=1.25 panels=3 seam=10 seed=2026
    node tools/export.js --project=my-shade.json
    node tools/coupon.js

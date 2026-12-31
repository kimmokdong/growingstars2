# Goal
Upgrade the ground, paving, road and water art of the outdoor world so the places a 6th-grade player walks through look hand-crafted instead of flat, and remove the visible surface defects listed below. Style contract: docs/game/art-spec.md (Korean) — painterly, chunky, warm, no outlines.

# Context
- Three.js 0.183 + TypeScript + Vite, fully procedural world. Working directory is GS2_Town. The school-saved room (?room=stars) is the real game; test/world-look.mjs captures it.
- src/town/ground.ts builds merged ground meshes through TownArt.brush(x,z,material). Material textures are canvas-painted in src/town/textures.ts (surface()). Weather/season uniforms for ground live in src/town/surfaceWeather.ts. Water is one ShaderMaterial in src/town/river.ts. Close-range tufts, daisies and leaves are instanced around the player in src/town/lawnDetails.ts.
- The attached contact sheets are the CURRENT game at the play camera (defects: rain-like water dashes, leopard-spot paths, hard-edged green ellipses, grass growing through a deck).
- Target hardware is school Chromebooks, so prefer shader/texture work over new geometry.

# Files to touch
- src/town/river.ts — water surface and shoreline
- src/town/textures.ts — grass, concrete (walking path), road, tile, brick surface painting
- src/town/ground.ts — path/road/plaza edges, road details, soft lawn patches
- src/town/lawnDetails.ts — tuft exclusion and richer ground cover
- src/town/surfaceWeather.ts and src/town/art.ts — only if the ground material needs a world-space variation hook; keep existing cache keys distinct
- Permitted new files: src/town/shoreDetails.ts, src/town/roadDetails.ts; wire them from src/town/index.ts or ground.ts with minimal lines
- Permitted one-line colour/edge changes where a hard-edged 'grass' disk is painted: src/town/lakeWind.ts, src/town/lakeGardens.ts (only the grass disks), src/town/estatePaving.ts, src/town/courtyards.ts, src/town/pilotLandscape.ts, src/town/avenues.ts

# Done criteria
- AC-01 Water, clear weather (views p-lake, w-lake, w-station): no long parallel white dashes; today they read as rain. Use broad soft two-scale ripples, a few short curved glints in loose groups, slow drift, and a gentle cloud-light variation so large water is not one flat tone. Rain rings still appear only in rain. Reduced-motion still freezes it.
- AC-02 Shoreline (p-lake): clear readable layers from land to water: grass fringe, irregular wet sand/pebble band about 0.4-0.9 m, thin broken foam line, shallow turquoise, deep blue. The current blurry olive smear is gone. Add instanced shore clusters (cattail/reed clumps and rounded stones in groups of 3-7 with open gaps between groups), never on bridges, decks, paths, plazas or within 1.2 m of walk.preferred, and cell-culled by distance so they cost nothing far away.
- AC-03 Lawns (p-hanbit, w-west, w-apt, p-park): three scales of variation in world space (broad sun/shade tone 18-40 m, clover or moss patches 2-6 m, blade detail), plus occasional wildflower drifts and slightly worn, paler grass beside paths. No visible texture repetition in one screen. No confetti noise.
- AC-04 No hard-edged polygon ellipses or circles of darker/lighter green on lawns anywhere in the captured views (visible today at the bottom right of p-hanbit and p-bakery). Find the real source and feather it, do not just recolour one spot.
- AC-05 Tufts, daisies and lawn cover never appear on wooden decks, fountain or plaza tile, brick circles or station paving. Failing spots today: heron deck (739,-1204), rose fountain plaza (386,-1148), butterfly plaza (-190,-1116), plus the lake paths. Fix it from the paving data itself (register paved shapes in one shared Space when painting) so future plazas are covered.
- AC-06 Walking paths using 'concrete' (p-road left side, w-square, w-apt loops) stop looking like leopard spots or mud: fine warm decomposed-granite grain, low contrast, a few tiny pebbles, soft irregular grass-to-path edge. Tile and brick get subtle per-stone tone variation, slightly chipped corners and moss only in a few joints. Different pavings meet through a border course instead of a raw cut (p-station, p-bakery bottom edge, p-court).
- AC-07 Roads (p-road, p-bank, w-street): finer asphalt with less blotching, faint wheel-wear bands, occasional patched seams, manhole covers and curb drains placed deterministically, never on crosswalks, stop lines or intersections.
- AC-08 The green triangular shards along the west canopy of the school yard near (5..7, 20..45) in p-yard are gone (grass campus polygon poking through the sand/tile).
- AC-09 All four seasons, rain, snow, evening remain coherent (views a-walk, s-walk, n-gate, r-road, e-walk). Snow and wetness still cover the new surfaces.
- AC-10 At the play camera (p-* views) triangles rise at most 15% and draw calls at most 6 versus evidence/world-look/before made by you before editing. Zero console errors. Town loading time does not grow by more than 0.5 s.

# Do NOT touch
- Any file outside the list above, dependencies, package.json, lockfiles, server/, data/, public/map/*.json, src/avatar, plant-lab, the wiki HTML, README. No git commit, branch, stash, reset or checkout.
- Pre-existing untracked files docs/ and test/world-look.mjs belong to the reviewer: read and run them, do not edit them.
- Walkability, collision, routes and the seeded random order of existing planting. Extra random draws must use their own seeded generator so existing trees and rocks stay exactly where they are. New art is decoration and must not call walk.solid or walk.preferred.
- Existing Korean strings, ids and comments you do not need to change. New code comments are short Korean sentences, matching the file style (compact, 1-space or 2-space indent as in each file).
- Never permanently delete files. Use powershell -NoProfile -File "$HOME\.claude\trash.ps1" <path>. If the helper is missing or fails, stop deletion and report it.

# How to self-check
- `npm run build` (tsc + vite). Then `node test/world-look.mjs evidence/world-look/<label> name1,name2` starts its own isolated server and temporary class, opens headless Chrome, and saves JPGs plus results.json (calls, triangles). Pass only the names you need (a few seconds each). Look at the JPGs yourself, compare with the previous ones and iterate at least twice on the art; a change nobody can see at the play camera does not count.
- `node --test test/<file>.test.mjs` for affected tests. Never run a bare `node --test`: it overwrites old evidence. Do not run the full suite; the reviewer does.
- If Chrome or a local port is blocked by the sandbox, say so plainly and finish the code; the reviewer will capture. Do not claim checks you did not run.
- Stop when the criteria are met. Finish with: changed files, per-criterion status, measured before/after triangles, anything left undone.

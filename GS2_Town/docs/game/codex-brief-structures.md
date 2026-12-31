# Goal
Upgrade the built assets of the outdoor world: rooftops, large shop fronts, shuttle stops, sign lettering, seasonal trees, and a visual identity for each shuttle district so players can tell places apart while exploring. Style contract: docs/game/art-spec.md (Korean) — chunky bevelled forms, no outlines, big/medium/small size hierarchy.

# Context
- Three.js 0.183 + TypeScript + Vite, fully procedural world. Working directory is this GS2_Town worktree. The saved room (?room=stars) is the real game; test/world-look.mjs captures it. The main checkout is being edited in parallel by another worker (ground, water, lawns): stay strictly inside the file list.
- The camera looks down steeply, so roofs fill the screen. src/town/roofscape.ts places at most one 'site' per roof along a long edge; huge roofs such as the one around (-740,-285) in w-west, the station roof in w-station and the shop roof in p-shops are blank. clearRoof() tests whether equipment fits.
- src/town/blockStyle.ts and src/town/buildings.ts style facades. src/town/scenery.ts stops() paints the two lake shuttle stops as a flat oval with a sign floating in mid-air (p-park, p-east). TownArt.sign() in src/town/art.ts stretches each glyph to fill w x h, so Korean text looks squashed and wide ("호수공원 셔틀", "억새 물결", "아이스크림", "당근놀이터").
- src/town/seasons.ts recolours trees; non-green vertices keep their base colour, so red apples stay on snowy trees in winter (n-gate) and some trees are dead brown in spring and summer (p-yard, p-park, w-apt).
- Building geometry is merged per area through art.brush(...); keep that so added detail costs triangles, not draw calls. Target hardware is school Chromebooks.

# Files to touch
- src/town/roofscape.ts, src/town/buildings.ts, src/town/blockStyle.ts, src/town/facade.ts, src/town/shopfront.ts — roofs and large-store facade
- src/town/scenery.ts — lake shuttle stops and all stop signage
- src/town/art.ts — only sign() lettering
- src/town/seasons.ts, src/town/groveForms.ts, src/town/roundTrees.ts, src/town/foliage.ts — fruit and seasonal tree colour only, not placement
- src/town/districtDetails.ts — station clock sign; the '야당역' lettering is cut by the pole
- Permitted new files: src/town/roofKits.ts, src/town/districtMarks.ts; wire districtMarks from src/town/index.ts in one or two lines
- Tests: test/block-style.test.mjs and new focused tests for pure functions

# Done criteria
- AC-01 Every flat roof larger than about 120 m2 has a composed top: parapet cap with a shadow line, membrane seams or Korean green urethane waterproofing (초록 방수 바닥) on some older shop blocks, walkway pads, stair house or hatch, grouped AC units with ducts, vents, skylights, water tank, planter garden or solar array. Large roofs are filled by zones with deliberate empty space between groups, not an even scatter. Three or more clearly different compositions by building id. Nothing overhangs an edge or courtyard.
- AC-02 The large store '이마트 파주운정점' (front near (-787,-231), view w-street) no longer looks like an apartment block above the shop fronts: big-box facade with wide panels, vertical fins, a tall glazed entrance bay and a large lit sign band. Existing shop fronts and texts stay.
- AC-03 The two lake shuttle stops (p-park, p-east) become real small stops: two slim posts carrying the sign, a round bus emblem, a route board, a bench and planter beside the pad, and a clean pad illustration. Keep the walking line through the pad free. Posts stand off the path; nothing floats. No tree crown hides the pad at the play camera (hide only decorative instances whose trunks are not collision, otherwise report which trees remain).
- AC-04 Outdoor lettering keeps natural glyph proportions: horizontal stretch between 0.88 and 1.12 of the font for every call to sign(), centred, filling the board height sensibly, with letter spacing used to balance wide boards. No text overflows its board. Shop signs in p-bakery, p-avenue and p-market remain at least as legible as before.
- AC-05 Winter: no red apples; bare-ish or frosted crowns with snow on upper leaves. Spring: apple trees show pale blossom, not fruit. Summer: small green-red fruit. Autumn: ripe fruit. Spring and summer have no dead-brown crowns; at most a rare deep-red maple accent. Season round trips restore exact colours.
- AC-06 Each of the eight shuttle stops has a district identity from the table in docs/game/art-spec.md: a ground medallion about 2.2 m wide beside the stop, two to four banners on slim poles or existing lamps along the approach, and one hero ornament 1.2-2.2 m tall with the district symbol (pencil and star, water drop, open book, pinwheel, fish and wave, little train, lotus, silver grass and whale). They read clearly at the play camera, share one construction language (cream base, dark teal trim, gold cap) and avoid paths, doors, crosswalks, activity zones and other props by checking walk.walkable and walk.preferred with clearance.
- AC-07 At the play camera (p-* views) triangles rise at most 15% and draw calls at most 6 versus evidence/world-look/before captured by you before editing. w-* views rise at most 25% in triangles. Zero console errors.
- AC-08 Rain, snow, evening light and building cut-away (the player behind a building stays visible) still work on the new parts.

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

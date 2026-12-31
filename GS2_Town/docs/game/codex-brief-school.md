# Goal
Rebuild 운정초등학교 (building 642080883 and its grounds) so that a teacher and pupils of the real school recognise it at once: real massing, facade composition, materials, entrance position, yard layout and yard furniture, drawn in the game's existing warm hand-painted style. The person who asked works at this school and will compare the result with the attached photos.

# Context
- Repo folder: this worktree, `GS2_Town` (three.js 0.183, TypeScript, fully procedural; merged meshes through `TownArt.brush`). Real game = saved room `/student?room=stars`. Read `docs/game/art-spec.md` first.
- The tree already holds accepted uncommitted work (ground, water, lawn, roads, roofs, shuttle stops, signs, trees). Preserve it.
- Cameras are ORTHOGRAPHIC, elevation 48 deg. Default "north" view looks north, so only SOUTH faces, roofs and ground are visible. The "quarter" view (button in the HUD, `stage.northUp=false`) looks north-west, so SOUTH and EAST faces are visible. North and west faces are never seen: keep them simple and cheap.
- Attached first: `s0a.jpg` = today's state (whole campus north and quarter, then photo-match angles for P07, P02, P03, P06, P08, then north wing and south wing). Every face is the same repeated window grid; that is what must go.
- Attached next: `school-plan.png` = my plan of the site in game coordinates (x east, z south, metres) with the photo positions as pink arrows, then photos P01..P11 in order (people and number plates are blurred on purpose: never model people, vehicles from the photos, or plates). Photos are evidence, the plan is my reading of them. If a photo clearly contradicts the plan, follow the photo and say so.
- Current code: `buildings.ts` (`school`, `schoolDoor`, `upperWing`, `roof`), `pilotSchoolWalls.ts` (east end wall from 2021 photos: keep its content, "푸른꿈" and the vertical "운정초등학교", restyle to the new brick), `pilotCampus.ts` (`canopy`, `courtyard`, `schoolTrim`, `fenceGarden`, water taps), `pilotObjects.ts` (`school`, `schoolNews`), `ground.ts` (forecourt near x=29), `pilotGate.ts`, `pilotParking.ts`, `map.ts` landmark `entrance`, `postcard.ts` view `entrance`.
- Footprint ring (keep it, it is the collision shape): 0(-50.8,17.8) 1(-34.5,18.4) 2(-34.7,22.8) 3(-16.0,23.4) 4(-15.1,-0.5) 5(-48.9,-1.7) 6(-47.8,-31.6) 7(-19.5,-30.6) 8(-19.7,-24.5) 9(45.6,-22.1) 10(45.2,-13.4) 11(41.9,-6.1) 12(38.9,-6.2) 13(38.8,-4.8) 14(-1.8,-6.3) 15(-3.5,41.5) 16(-51.6,39.8).

# What the photos show
## Materials (whole school)
Warm orange-tan brick with fine light joints; ochre/khaki-gold horizontal string courses at every floor; a tall band of dark charcoal granite between ground floor and 2F with granite pilasters at corners; pale stone sills; window frames in olive-lime, but RED frames on the ground floor of the north wing and the cafeteria; thin dark safety rails in front of upper windows; white panel edges; stainless downpipes with hopper heads.
## Massing
- North wing (ring edge 8-13): 5 floors. West wing (edges 3 and 14): 4 floors. South-west wing (edges 15,16,2): 4 floors. Brick stair tower at the inner corner stands about one floor above the 5F roof.
- "슬기누리마당" annex = the part x -50.8..-34.6, z 17.8..22.8: ONE floor, roof terrace with stainless railing, blue letters "슬기누리마당" on its courtyard (north) face and dark green awnings (P08).
- Gym/cafeteria block (x -48.9..-19.5, z -31.6..-1.7): about 3.5 floors, light-grey metal panel frame around dark-grey horizontal corrugated cladding with two rows of slim windows, ground floor set back behind round granite columns with a red-framed glass wall on the courtyard side (P08, P11).
## South face of the north wing, west to east (P02, P06, P07, P09)
1. x -1.8..3: full-height glass curtain wall of the stair (dark mullions, blue-green panes), brick tower above it, stainless-railed ramp at its foot.
2. x 3..17: brick, three window bays per floor, five floors, ochre courses, charcoal band above the red-framed ground floor.
3. x 17..39: big cream panel frame, slightly proud of the wall, over floors 3-5; inside it three rows of olive-framed windows alternate with grey horizontal louvres, crossed by five full-height fins, west to east coral red, blue, yellow, red-orange, dark teal. Below the frame: brick 2F, charcoal band, red-framed 1F.
There is NO entrance, clock or "푸른꿈" rainbow board in the middle of this face. Remove them (the clock may move to the podium area only if a gameplay reference needs it).
## East face of the west wing, north to south (P07, P09, P02)
Ground floor z -6..10 is an open passage (piloti) with round granite columns, silver ceiling panels, granite steps and the main glass doors on its north side; it runs through to the west courtyard. Charcoal granite fascia above it. Further south charcoal pilasters with windows between them. Upper floors brick with olive windows; a dark-blue panel box high up near the north end; the grey box of the next paragraph wraps the south-east corner.
## South face of the south-west wing, east to west (P03, P04, P01)
1. x -3..-17, floors 3-4: cantilevered light-grey concrete-panel box wrapping the corner, two small windows, then one large glass wall in a thick RED frame at the corner.
2. Brick, 4 floors, olive windows; charcoal band; a side entrance with steps near x -19.
3. x -37..-50, floors 2-4: thick TEAL frame wrapping the west corner, inside it windows, grey louvres and three fins, west to east coral, yellow, blue.
## Grounds
- Paving of the entire campus (P01-P04, P07-P09): small grey concrete blocks in running bond with sparse single terracotta and off-white blocks, grey granite kerbs, a few dark cast manholes. This is the strongest ground cue: make a proper seamless texture, warm light grey, not cold.
- South plaza (z 42..51): large white painted snail-shell spiral (달팽이 놀이) near x -10; young street trees in square decorative iron grates; hexagonal pavilion with dark red roof near x -29 with benches and an info board; dark timber square platform pavilion (평상) near x -46 under pines with two dark benches; along the south fence two green-glass bicycle shelters with a stainless rack signed "자전거보관소", and an open lime-green mesh double gate between them; lime-green mesh fence.
- East side of the west wing: a long run of weathered timber raised planters with small name plates (P02), hedge and lime-green fence behind them, then the sand field. Three stainless flagpoles, then the teal-panel podium canopy (구령대) on one massive rectangular pillar with granite floor and stainless railing (P05).
- Field edges: two or three low concrete stand steps with a continuous curved canopy, blue and white stripes seen from above, brown timber-like underside, slanted steel posts (P05, P06). North stand runs x 10..44 without a gap at the old entrance.
- Field: bare warm sand without painted football lines, small white portable goals, lime-green fence with natural boulders and shrubs along it, dense pine clump in the north-east corner by the gate, the existing colourful play set and one old steel slide.
- West courtyard (P08): same grey paving, second white spiral, hopscotch, four dark octagonal picnic tables along the annex, three raised square stone planters with timber bench rims and a small red maple each, row of tall pines and rusty dawn redwoods along the west edge. Remove the red parasols.
- North car park: existing bays, plus blue accessible bays with the wheelchair symbol near the rear ramp (P11).
- Slim double-arm street lamps, taxus and rounded pine in timber boxes near the main corner.

# Files to touch
- `src/town/buildings.ts` (school-only code paths), `pilotSchoolWalls.ts`, `pilotCampus.ts`, `pilotObjects.ts` (school parts), `pilotSchoolPlan.ts`, `pilotGate.ts`, `pilotParking.ts`, `ground.ts` (school forecourt and field only), `schoolyards.ts` only if it draws this school, `textures.ts` and `art.ts` (only to add materials), `roofKits.ts`/`roofscape.ts` (school roofs only), `cover.ts` (only what differing roof heights or the passage need), `map.ts` (landmark `entrance`), `src/postcard.ts` (entrance view), environment stop coordinates that point at moved things.
- New: `src/town/schoolFacade.ts`, `src/town/schoolGrounds.ts`, `test/school-look.mjs`, focused unit tests.
- `public/map/unjeong-solids.json` only through `node tools/unjeong-ground.mjs --write`, once, at the end.

# Done criteria
- SCH-01 Massing: 5/4/4 floors, stair tower, one-floor annex with railing, gym block, each with its own roof and parapet at the right height, no z-fighting, no floating pieces. Roof cut-away when a pupil walks behind a wing still works for every part.
- SCH-02 North wing south face matches P07/P06 in order, proportion and colour, readable at the play camera and in a 95 m wide view.
- SCH-03 East face of the west wing and the corner match P07/P02 in the quarter view.
- SCH-04 South face matches P03/P01 including the grey box with red-framed glass and the teal frame.
- SCH-05 Courtyard matches P08.
- SCH-06 Grey block paving everywhere on campus, clean joins with kerbs, sand and lawn; correct in rain, snow and night.
- SCH-07 South plaza, bicycle shelters, gate, pavilions, spiral as described.
- SCH-08 Stands, canopies, podium, flagpoles, planters, field, goals, pines, boulders as described.
- SCH-09 Main entrance: landmark `entrance` moves to the east mouth of the passage near (0.8, 2). Yard spawn, "현관으로" prompt, route guidance, postcard camera, litter/dig exclusion and tests follow it. Since that door is not visible in the north view, lead to it with the yellow tactile strip from the gate, the steps and a lit, clearly shaped canopy edge or mat. A walking route gate -> entrance exists and is not blocked.
- SCH-10 Unchanged gameplay: `plotSites`/`farmBeds` coordinates and access (24 class plots, water taps at (9.7,28.22), tool shelf at (-36.45,47.38)), P0 playground and `playView`, shuttle stop bus0, gate (50,4). New furniture never blocks them, the routes between them, or existing trails; move furniture, not gameplay.
- SCH-11 Budget against the build you start from: any play-camera view on campus at most +25% triangles and +8 draw calls, w-school at most +35%, loading median at most +0.4 s (three alternating runs).
- SCH-12 Optional, only after the rest is good: make the passage walkable from the east plaza to the courtyard (x -15..-2, z about 2..8), with the existing roof cut-away showing the pupil. If it cannot be made robust in client and server collision, leave it closed and say so.
- Accuracy rule: do not invent emblems, slogans or signs that are not in the photos or already in the code. Mark guessed parts in the report.

# Do NOT touch
- Other buildings, districts, UI, minimap, server rules, saved class data under `data/`, the wiki, `package.json`, dependencies.
- Never permanently delete files. Use powershell -NoProfile -File "$HOME\.claude\trash.ps1" <path>. If it fails, stop deleting and report it.
- No commits, no `git stash`. Never run bare `node --test`; use `npm test` or explicit files.

# How to self-check
- `node test/school-look.mjs <outdir> [names]` already exists (n-* north play views, q-* quarter play views, w* wide, m02..m08 photo-match angles, night/rain/snow); tune the photo-match views and add missing ones. It works like this: isolated server and temporary class like `test/world-look.mjs`, with north and quarter play views at gate, north stand, main corner, west wing side, podium, south plaza, SW corner, courtyard, car park; wide views 60-95 m of the whole campus in both directions; and photo-match views using `stage.frameAnchor={x,z,width,az,el,height}` with low elevation (10-20 deg) from the P01-P08 directions. Record triangles, calls, load time and console errors.
- Put each photo-match capture next to its photo and judge honestly; iterate at least three rounds.
- `npm run build`, `npm test`, `node tools/unjeong-ground.mjs` after writing solids, `node test/school-access.mjs` and `node test/stars-play.mjs`.
- Report per SCH id: what you saw, before/after numbers, guessed parts, anything left undone.

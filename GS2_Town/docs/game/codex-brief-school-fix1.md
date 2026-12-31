# Goal
Second pass on 운정초등학교. The first pass is very good; massing, facades, paving and yard furniture are accepted. The user has now decided how the main entrance works: it stays at its real place inside the piloti, the piloti is a real walkable passage through the MIDDLE of the school, and the upper floors lift away when a pupil comes near so the real glass doors become visible.

# Context
- Same worktree, limits and protected work as docs/game/codex-brief-school.md. Your own first-pass code is in the tree.
- Attached: 1) `entrance-preview.jpg`: left = now, right = the approved idea, faked by writing 26 (= cut plane 2.6 m) into the `BuildingCover` value of the 4-floor west wing part and removing its lid. The glass doors and granite steps on the north side of the passage face SOUTH, so they are seen front-on in the default north view and also in the quarter view. 2) v1-v3: photos (left) beside your captures (right). 3) v5: play-camera views.
- The cover shader already supports intermediate cut heights (`gradual` branch: 0 = whole, 255 = low roof, else metres*10). The building solid is one polygon added in `walk.ts` (`f.layer==='building'`), shared by client and server.

# Files to touch
Same list as the first brief, plus `src/town/walk.ts` (only the solid of building 642080883), `src/game.ts` and `src/navigation.ts` only if the door prompt or route needs it, and tests.

# Done criteria
- ENT-01 Passage: walkable from the east plaza to the west courtyard through the middle wing (about x -15..-2, z -4..9 minus steps, columns and the brick wall at the south end). Client, server and route finding agree; columns, steps edge and doors are solid. Nobody can enter the rest of the building or get stuck. A guided route from the gate to the courtyard picks the passage when it is shorter.
- ENT-02 Lift-away: when the pupil is inside the passage or within about 8 m of either mouth, the upper floors of the middle wing fade/lower smoothly (about 0.3 s, with hysteresis so walking along the edge never flickers; instant with reduced motion) to a cut just below the passage ceiling. Ceiling, awning and downpipes do not remain floating. The part of the wing south of the passage gets a clean low roof lid at the cut height, not an empty paved room as in the preview. Any other part that would still hide the pupil or the doors in the current view also lowers. Leaving restores the full building. Correct in both views, at night, in rain and snow, and for shadows (no huge shadow darkening the open passage while lifted).
- ENT-03 Door: landmark `entrance` moves to the real glass doors on the north side of the passage (near x -8.6, just south of the steps). "현관으로" appears there, yard spawn stands there facing out, and the guide line and yellow tactile strip lead gate -> east mouth -> doors. Doors read as THE main entrance: warm interior light, clear door leaves with handles, granite steps, mat. Postcard camera, litter/dig exclusion, resident paths and tests follow.
- ENT-04 From afar, before anything lifts, the entrance must be findable in the default north view: a freestanding sign at the east mouth with the word "현관" and an arrow, on the plaza where the north view sees its face, in the school's charcoal/ochre language; keep the lit canopy edge. Not a real sign in the photos, so keep it modest and list it as a game aid.
- FIX-01 Brick is too red and saturated and the units are too large. Match the photos: lighter tan-orange with buff variation, fine joints, unit about half the present size, courses in clear khaki-gold. Check against P02, P03, P07, P08 side by side in daylight.
- FIX-02 Main corner plaza (P07, P09) must be open: remove the street trees standing between the gate path, the passage mouth and the glass stair. Keep the timber planter with a rounded pine near the field corner, and add the lime-green ornamental fence with the low concrete wall and steps down to the field there.
- FIX-03 South front (P01, P03): the hexagonal pavilion and the timber platform stand on a planted island with a curved granite kerb, bare earth and pine needles, shrubs and real pines, not on open paving. Street trees in grates: only two or three near the spiral, irregular, not an even row. Ground floor at the SW corner is charcoal granite with brick infill under the windows.
- FIX-04 Field edge: tall lime-green mesh fence with posts along the south and east sides (P05, P06), boulders and shrubs at its foot. Replace the old-fashioned green lantern beside the podium with the slim school lamp. No bunting in the saved room.
- FIX-05 The spiral on the south plaza is partly covered by the bicycle shelter in the north view: shift one of them so the whole spiral is visible, keeping routes free.
- Budgets of the first brief still apply against the original baseline. While lifted, calls may rise by at most 6 more.

# Do NOT touch
Same as the first brief. Do not regress accepted views.

# How to self-check
- Real play in an isolated class: walk with the keyboard gate -> doors -> press the prompt -> hall -> back to the yard; east plaza -> passage -> courtyard and back; hug each column; stop at the edge of the trigger zone. Record screenshots at 5 moments for both views.
- `node test/school-look.mjs` all views, the photo pairs again, `npm run build`, `npm test`, `node tools/unjeong-ground.mjs --write` then verify, `node test/school-access.mjs`, `node test/stars-play.mjs`.
- Report per id with what you saw, numbers, guessed parts and anything left undone.

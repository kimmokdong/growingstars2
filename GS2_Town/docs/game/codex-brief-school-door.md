# Goal
Two small finishing touches for the 운정초등학교 piloti entrance.
# Context
- GS2_Town, main tree, many uncommitted accepted changes: preserve all of them. Door data lives in `src/town/pilotSchoolPlan.ts` (`schoolDoor`, `schoolPassage`, `schoolStrip`), landmark `entrance` in `src/town/map.ts`, prompt in `src/game.ts` (`distance(door,h)<door.radius`), map drawing in `drawMap()` in `src/town/map.ts`.
- Measured problem: standing on the mat at (-8.69,-2.14), 1.1 m from the door point, shows no "현관으로". The glass front and steps are about 11 m wide.
# Files to touch
- `src/game.ts`, `src/town/pilotSchoolPlan.ts`, `src/town/map.ts` (`drawMap` only), `src/navigation.ts` only if arrival needs it, `test/school-facade.test.mjs`.
# Done criteria
- DOOR-01: in the saved room "현관으로" (and E) works anywhere on the mat and along the foot of the steps: roughly x -12.6..-4.6 and from the steps to z -1.4, as a small pure helper shared with the test. It must not appear when merely crossing the passage at z 1..8. The demo room without the passage keeps its old behaviour. Guided walking still ends at the door and shows the prompt.
- DOOR-02: minimap and large map draw the passage as an open paved strip (campus colour) between the east plaza and the courtyard, from `schoolPassage`, only for this building in the saved room, with the room south of it and the rest of the school still solid. Readable on the round minimap.
# Do NOT touch
- Anything else, wiki, data, dependencies. No commits. Never delete permanently; use powershell -NoProfile -File "$HOME\.claude\trash.ps1" <path>.
# How to self-check
- `npm run build`, `node --test test/school-facade.test.mjs`, plus a real keyboard check in an isolated class: prompt at mat corners and step ends, no prompt at (-8.6,3), E enters the hall; screenshots of minimap and large map. Do not run the heavy full captures.

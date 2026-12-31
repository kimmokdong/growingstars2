# Goal
Make exploring easier to read and smoother: the minimap shows the lake-park paths and plazas the player actually walks on, the destination list is grouped and fits, tiny HUD text is readable for 12-year-olds, and the silver-grass field stops costing almost 800k triangles.

# Context
- Three.js 0.183 + TypeScript + Vite. Working directory is GS2_Town. Style contract: docs/game/art-spec.md (Korean).
- src/town/map.ts drawMap() draws every minimap and atlas map from map data only. Art-only paths and plazas (src/town/lakeWind.ts trails, src/town/lakeGardens.ts rose/reeds/butterfly walks and platforms, src/town/lakeSplash.ts, src/town/lakeFair.ts) are missing, so the minimap is a blank green disc in much of the lake park, e.g. at (-190,-1116) and (739,-1204).
- src/navigation.ts mapView() draws markers. src/student-view.ts routesHTML() prints about 20 destinations as one unordered two-column list that is cut off at the bottom of the dialog at 1366x768.
- silverGrass() in src/town/lakeGardens.ts creates five InstancedMeshes covering the whole field with one bounding box each, so all blades render from anywhere nearby: 792,489 triangles at the play camera (view p-reeds) while neighbouring places use 60-180k. src/town/gardenCells.ts already implements cell streaming and distance models for other plants.
- The tree holds uncommitted, already accepted ground/water work in src/town/{art,ground,lawnDetails,river,surfaceWeather,textures,roadDetails,shoreDetails}.ts. Preserve it and do not edit those files. Another worker is changing roofs, stops, signs and tree colours in a separate worktree; stay inside the file list so the merge is clean.
- The attached sheet shows the current dialog tabs; the silver-grass field surrounds the deck at (739,-1204).

# Files to touch
- src/town/lakeGardens.ts — silver grass cells and far model only
- src/town/gardenCells.ts — only if a small reusable hook is needed
- src/town/lakePlan.ts — shared plain data for lake paths and plazas
- src/town/lakeWind.ts, src/town/lakeSplash.ts, src/town/lakeFair.ts — read path arrays from the shared data, no visual change
- src/town/map.ts — drawMap() only
- src/navigation.ts — mapView() markers only
- src/student-view.ts — routesHTML() only
- src/student.css, src/atlas.css — destination list and HUD text sizes
- New focused tests under test/ for pure data

# Done criteria
- AC-01 Minimap and atlas show the lake-park trails, decks and plazas in the same positions as the 3D world (one shared data source, no copied coordinates), with small landmark glyphs or tinted shapes for the rose garden, butterfly garden, windmill, silver grass, whale pool and music stage. Text labels only in the large map.
- AC-02 The '길 찾기' tab groups destinations under short Korean headings: '학교' (컴퓨터실, 실내체육관, 내 책상, 전시대 · 전시관, 오늘의 칠판), '우리 반 돌봄' (우리 반 수족관, 우리 반 테라리움, 우리 반 정원, 학교 텃밭, 운동장 급수대, 텃밭 재료대), '마을 탐험' (곤충 관찰, 동네 탐험, 새암 수액 나무, 가까운 낚시터, 소리천 어군 찾기) and '도전' (학급문고 모험 button, 학용품 모험, 방해꾼 전투). '안내 끄기' stays separate and quieter. Every data-pick value, disabled rule, lock icon and aria attribute is preserved.
- AC-03 At 1366x768 the whole list is visible without scrolling and no label is truncated; at 1024x768 and 844x390 it scrolls inside the dialog with a visible cue and touch targets of at least 40 px height.
- AC-04 Student HUD and bag text is at least 12 px at 1366x768 and 1024x768 (today the health value '100 / 100', the bag counters and '찾으러 가기' are 10.7-10.9 px). Nothing overlaps or wraps badly.
- AC-05 View p-reeds is at or below 260,000 triangles with no visible thinning or popping inside the screen at the play camera; compare before/after JPGs. The wind motion stays. w-lakefar drops too.
- AC-06 Zero console errors; walkability, routes, shuttle and activity ids unchanged; district-map, unjeong-play, region-index, garden-cells and field-client tests pass.

# Do NOT touch
- Any file outside the list above, dependencies, package.json, lockfiles, server/, data/, public/map/*.json, src/avatar, plant-lab, the wiki HTML, README, docs/, test/world-look.mjs. No git commit, branch, stash, reset or checkout.
- Walkability, collision, routes and the seeded random order of existing planting.
- New code comments are short Korean sentences in the style of each file.
- Never permanently delete files. Use powershell -NoProfile -File "$HOME\.claude\trash.ps1" <path>. If the helper is missing or fails, stop deletion and report it.

# How to self-check
- `npm run build`, then `node test/world-look.mjs evidence/world-look/<label> p-reeds,p-grove,p-east --hud` (own isolated server, temporary class, headless Chrome; saves JPGs with HUD and results.json). Look at the JPGs yourself and iterate.
- For the dialog write a throwaway Playwright script under evidence/ that opens the student page the same way, presses M and screenshots at 1366x768, 1024x768 and 844x390.
- `node --test test/<file>.test.mjs` for affected tests. Never run a bare `node --test`: it overwrites old evidence. The reviewer runs the full suite.
- If Chrome or a port is blocked by the sandbox, say so and finish the code. Do not claim checks you did not run.
- Finish with: changed files, per-criterion status, measured triangles before/after, anything left undone.

# World Drive — improvements list

Living backlog. New ideas go here. Status: **now** (building), **next**, **later**, **on hold**, **live**.

- Live: https://matkaa94.github.io/world-drive/
- GitHub: https://github.com/matkaa94/world-drive
- OSM tags are the source of truth. Kits are extras only.
- Never stretch a kit (uniform `setScalar` only). Satellite is a surface only — never a building.
- Mapillary was removed on 2026-12-15 (not used in gameplay).
- Tiles stay **200 m**. A 600 × 600 m window is ~25 KB packed OSM (gzip ~6 KB) plus **~1.1 MB** sat + terrain; kits ~1.86 MB shared. 1000 m Overpass was 1.43 MB / ~38 s — do not ship as default.

## Water over the street, FDR Drive tunnels (Matej 2026-12-29)
Report (picture): "water over street and people were walking there. Could also be because map is loading and bad internet.. Also after continuing on fdr drive in manhattan after that image, there were a lot of bugs especially in tunnels and streets in buildings".
- Cause 1: the AWS height tiles have invented hills (up to 13 m) and sea-floor holes (to -270 m) in wide water; water was draped on them. Not the connection: the same when fully loaded.
- [x] Water at least 20 m wide (`_wd`, `WIDE_WATER`) lies on a level lattice (`waterLattice`, `waterY`), ground under it is pulled below. Bank points beside an invented hill take the lowest land next to them.
- [x] Sea from `natural=coastline` (`seaRings`, squares without coastline learn it from shared corners `sk`). It was never drawn before.
- [x] Tunnels: `levelTunnels` (side by side = one height, other `layer` on top = `TUN_STACK` apart, walls share the space with `tunnelHalf`), corners at splits, slip roads coming up in other lanes get no walls there (`onStreet`), a ramp beside the street no longer pulls the car in, bridge straight into tunnel meets at deck height, depth taken again when the river has loaded.
- [x] Squares with only tunnels or bridges drew these roads on the surface a second time (`meshRoads` fallback): lane lines on the grass.
- [x] A slope beside a bridge no longer lies on its deck. Camera ducks under low decks.
- Numbers: 15 cities, 0 street points under water. Water in the test view near E 55th Street: 112 instead of 37,736 triangles. NYC deck points under a hill: 37 of 645 (3.8 m) to 25 (0.2 m, joint edges).
- [ ] Near E 60th Street the southbound bridge hangs under 2 m above the northbound ramp end (both drawn wider than they are). You pass, but it looks low.
- [ ] Tokyo expressways: decks with ends that are not loaded yet can lie below the hill for a moment (as before).
- [ ] Phone FPS not measured.

## World cars rebuilt on measured shapes (Matej 2026-12-29)

- [x] All 16 Universal cars rebuilt from their concept sheets with `tools/cars/kit/scan.py`, details in docs/car-pipeline.md "Bodies from a measured shape".
- [ ] Phone check: files are 180 to 260 KB instead of 150 to 200 KB, 14,000 to 19,000 triangles.
- [ ] Surge 44S and Overdrive 48S are the two closest to real super cars: look at them again before a commercial launch.
- [ ] The 30 regional cars have no concept sheets yet, so they keep their bodies.

## Houses on raised roads, flickering houses (Matej 2026-12-29)
Report (video): "On beginning one building is flickering and later on you see i drive trough buildings and shortly disappear below street."
- **Under the ground** (`isBuried`, both parsers): metro halls, crypts and underground car parks (`location=underground`, or a negative layer on something only described as underground) were drawn as houses 10.5 m high. Now left out. A plain `layer=-1` stays: in the test data most of those are ordinary houses below a viaduct or on a slope.
- **Raised road through or over a house** (`carveDecks`, `deckPiece` in the stream worker): the outline is cut along the deck. What stands below stays as a low piece (`_bt.dk` 1), a mapped passage keeps the storeys above (`_bt.dk` 2). Only the main thread knows the height of a deck, so `drapeToDeck` presses the low piece under it (`DECK_SLAB`) and lifts the upper one to `DECK_ROOM`. These meshes are in `bridgeGeos` and follow when the heights settle. Narrow rests of the outline beside the deck become low as well (terrace, not a wall).
- **Railway decks and canopies** in the way (`markDecks`, `overToDeck`) go under the deck, or over it when there is no room. A railway whose layer is above the road gets a second level of 13.2 m.
- **Two walls in one plane** (start of `build` in buildings.js): pieces of a tower share outer edges, some houses are mapped twice. The highest piece keeps its wall, others move that edge in by steps of 15 cm, `spans` then leaves out what is hidden. Courtyards count too. Equal roofs end 12 cm lower.
- **Building relations** (`type=building`): the parts in them were read as outlines of 10.5 m. Only the outline counts, and not when it is mapped as a house itself (`mpRings`, `ownBld`).
- Measured in the running game, metres of lane with a house or slab in it, before and after: test route 318 -> 0, Moscow 142 -> 0, Osaka 84 -> 8, Genoa 52 -> 0, Hong Kong 20 -> 0, Chicago 6 -> 6 (one bridge end), Tokyo and Bangkok 0.
- Walls in one plane, m2 before and after: test route 898,000 -> 13,500, Hong Kong 318,000 -> 3,300, Moscow 70,900 -> 2,600, London 65,000 -> 1,900, Chicago 60,600 -> 1,800, San Francisco 50,200 -> 1,100, Shibuya 44,900 -> 500, Vienna 13,600 -> 1,300. Double roofs 42,200 -> 1,500 on the test route. Triangles 6 % fewer there, building a square takes about 5 % longer.
- Pictures old next to new in seven cities, old building style, bridge walls 500 of 500 rams hold, floating audit 0. FPS in the slowed test the same.
- Not changed: the old building style (Settings) still has walls in one plane. Seen: people walk on the water above a river tunnel.
- Tests: world-drive-tests/houses-on-roads. A test page that stops drawing while the map loads can paint the sky light black: reset `skyLight.key` first.

## Smooth in big cities (Matej 2026-12-29)
Report (video, Manhattan at night on his phone): "In bigger cities with lots of objects it seems to struggle to keep fps stable." His idea: "Maybe fewer triangles only where the driver cant see? Behind buildings for example."
- His speed display, 39 readings: 16 to 33 FPS, 850,000 triangles and 220 draws per frame on average. Frame 41 ms = game 20 ms, page 4 ms, waiting for the graphics chip 17 ms. A straight line through the readings: about 20 ms per million triangles. The number of draws hardly matters there, triangles do.
- **Parts of 50 m** (`cutParts`, `cellsOf`, `cellPass`, `layerDrawList`): a square of 200 m used to be drawn whole when a corner of it was in view. Its copy in the page is now cut into parts, and only parts in view are drawn (`multiDraw`, no extra draws).
- **Horizon of house walls** (`HZ`, `findWalls`, `updateHorizon`, `hzHide`; after Downs, Moeller, Sequin 2001, "Occlusion horizons for driving through urban scenery"): walls near the car are drawn into a small table (direction -> how high the houses hide). A part wholly below that line is left out. 0.2 ms per frame. Checked by drawing with and without it: 20 views, at most 26 pixels differ, all at the far edge of view. Hooks: `__WD_HORIZON(on)`, `__WD_NO_HORIZON`.
- **Equal corner points once** (`weld()` in props.js): own models had every corner three times. Same shape, about 60 % less work per model.
- **Ground squares and small paths** are drawn together (`groundUpkeep`, `addPolys`); footways were about 575 separate meshes around the car.
- **One shader for all street surfaces** (`customProgramCacheKey` 'street'), lamps of all traffic lights in one material (`SIG_MAT`, colours in `SIG_COL`), speed limit signs as copies of one kit (`speedSignKit`).
- **Shadows**: small street objects throw a shadow only up to 55 m (`SMALL_SHADE`).
- **Stutters**: spare lamps were switched on during the loading screen, so every shader was built for the wrong number of lamps and again while driving (one stop of 0.6 s). New ground is worked out in small steps (`groundGridRun`, `groundAhead`); the district counter looks up each block once.
- Measured on Matej's route (same place, old next to new): triangles 707,000 -> 336,000, draws 206 -> 104. Single views: Manhattan 989,000 -> 226,000, Vienna 680,000 -> 195,000, San Francisco 674,000 -> 97,000, Tokyo 931,000 -> 213,000, Amsterdam 768,000 -> 189,000, a village 287,000 -> 76,000.
- Processor time per frame is only slightly lower (about 0 to 7 % at a four times slowed processor). The gain is on the graphics side. On his phone (video of 2026-12-29, same route): mostly 45 to 60 FPS instead of 16 to 33, with a sharper picture. "Way smoother".
- Pictures old next to new: seven places by day and night, rain, snow, High graphics on a PC, old building style. Same picture, apart from people and clouds.
- Rules: a new own model goes through `weld()`. A new vertex attribute must be copied in `slimGeo`. Never switch lamps on in `warmScene`. A new street material joins the list behind 'street'. Anything that must be seen above the houses needs its true height in its part (`c.y1`). Flat areas through `polyGeo` / `addPolys`, not one mesh each.
- Ideas left: simpler street lamps and trees beyond 250 m (15 to 20 % of the rest), cars behind houses left out, `routeGps` / `rebuildTunnels` / `offerJob` in small steps, minimap turned by CSS.
- Seen, not changed: people walk on the water above the Holland Tunnel.
- Tests: tools/perf (`city.js` = his route, `pair.sh`, `pp.sh` = pictures old next to new at any place, `hzcmp.js` = horizon on and off, `holes.js`, `mem.js`).

## Bridge walls that really hold (Matej 2026-12-29)
Report (video): railings do not work, and after falling off one bridge the car went through the wall of another.
- Cause: grouping a square for speed (about a second after it appears) calls `geometry.dispose()` to free the GPU copy. The same event told the walls that the square was gone (`forgetBridgeGeo`), so the wall was drawn and held nothing. `freeGpuCopy()` marks such a dispose, always use it. The first tests rammed right after loading, before grouping, and missed it. Test walls only once the squares are grouped.
- `bridgeWalls` runs from the bridge rows, so its second check (nobody leaves a deck for a drop over 1 m) works without any wall mesh.
- `DECK_UNDER` = 1 m: who is lower than that below a deck is under it (was 2.5 m, which lifted cars from the street below). It replaces the one-way walls at low bridges.
- Flying: `airStep` asks for the ground with the height before the step, so a car from above lands on the deck.
- Width per stretch (`ws` in a chain): a bridge that gets more lanes on the way had walls in the lane.
- `bridgesSettle()`: deck heights still change while the last pieces load; decks and walls are then drawn again. `redrapeBridge()` also gives a grouped square back, else the picture keeps the old place.
- Measured with grouped squares, before and after: cars that got off the bridge 24 of 28, now 0 of 28. Rams in six cities: about 1,600, no fall. Landing from above in three cities: 72 of 1,143 before, 1,142 or more now. Drawn wall = holding wall in 210 of 210 groups. Steering bench unchanged.
- Open: a narrow ramp in Tokyo still touches a wall lightly (up to 0.3 m); where only 1.1 to 1.5 m is left below a deck the car is still lifted or stopped (4 places in New York and Tokyo); phone FPS not measured.
- Tests: world-drive-tests/bridges/ (`run2.sh`, `shot2.js`).

## Hide and report a player (Matej 2026-12-29)
- Flag button `flagBtn(id, name)` opens `#rep` (`repOpen`). Hidden ids: `HID` (`wd-hidden-v1`, synced with Google sign-in, newest change per player); live.js leaves them out (`WDLive.hide`, `unseen`). Accepted friends are never hidden: remove the friend instead.
- `met` = players seen within 600 m or in the same race since the page opened. The live id (anonymous login) and the leaderboard id (Google) of one person differ, so a player has to be hidden in both places.
- Reports: `window.WDReport.send` from report.js (bug report thread). Without that file the window only offers to hide.
- Limits: clearing the browser gives a player a new live id. A hidden player still sees you.
- Tests: world-drive-tests/name/hide.cjs, hidedrive.cjs.

## Report a bug (Matej 2026-12-29)
- Matej: "how about a bug reporting button? So players can write and upload images of the bugs and errors they experienced and we can fix them". How it works, how to read reports, switching on: docs/reports.md. Player reports (`#rep`) use the same store.
- Claude's choices, Matej has not confirmed them: five a day per player and kind, three pictures of at most 600 KB, picture of the game added from the pause menu, place of the car and browser sent along (shown to the player).
- Pictures sit in Firestore, not in Firebase Storage: Storage needs the paid plan.
- Test: world-drive-tests/reports (`rules.mjs`, `game.cjs`).

## Player name at the first start (Matej 2026-12-29)
- Matej: "at beginning user has to define name but no unique names, multiple players can have same name".
- Before: two names (leaderboards, friends), neither asked at the start, guests were "Guest XXXX". Now one name, see docs/cloud-saves.md "Player name". A friend's link asks for the name first, then for the request.
- Claude's choices, Matej has not confirmed them: existing players without a name are asked once, 2 to 16 characters, sign-in offered in the window.
- Rude names (Matej 2026-12-29: "could be problematic when launching"): `nameRude()` in cloud.js, `WDCloud.rude(n)`. Checked when typed and when received (`shown()` in live.js, `boardTop`), a rude one from others reads "Driver". `RUDE_INSIDE` = anywhere in a word, `RUDE_ALONE` = whole word only. Checked against 173,000 real names worldwide: about 10 refused (Cock, Puto, Govno ...). After changing the lists run world-drive-tests/name/rude.cjs. Not caught: insults made of harmless words, languages outside the lists (Arabic, Chinese, ...). No report or block button yet.
- Tests that open the game must set `wd-board-name` first, or the name window lies over the main screen. Test: world-drive-tests/name/name.cjs.

## Cars with a job, post rounds, towing (Matej 2026-12-28)
- Matej: "Implement idea 3 as well as other jobs, like postal service (deliver 3-5 packages) and towing cars with right category car".
- `JOB_KIND` has one row per kind: level, class, pay, texts, `gentle` (slides, jumps, bumps from 3 m/s cost a star), `pace` (speed bonus). It is copied to the explorer worker, so no functions in it. How a job is laid out: `jobPlan(kind)`.
- `CAR_CLASS` = comfort, strong, fast. A new car that fits needs its id there; a car in no class still does food, post and taxi. `setCarChoice` cancels a job the new car cannot do.
- Post round: `j.stops`, each with `done`; any open stop counts, `j.to` is only the next one for the route.
- Towing: `TOW.car` goes wait > hook > on > left. `towPose` lets the back axle follow the hitch (fold limit 1.1 rad), `towTick` runs in `updateJobs`, `towCollide` in `updateDrive`. The car stands half on the pavement (road edge + 0.55 m), so the lane beside it stays free. The chase camera sits 5 m further back and 1.7 m higher while towing (`camRig.tow`).
- Loads change `ARC.a0` and `ARC.brake` through `jobLoad()` in `applyCarSpec`.
- Pay per hour with normal driving (Vienna, London, Tokyo): food 510-535, post 690-735, taxi 620-695, heavy 910-950, VIP 860-935, express 1,040-1,095, towing about 1,050 EUR.
- Claude's choices, Matej has not confirmed them: levels, pay, classes, 3 of 7 kinds behind a class.
- Known: towing needs a garage 350 m to 2.4 km from the car. In a dense centre about one search in three finds nothing, then another kind is offered.
- Stops (Matej 2026-12-29: "During jobs the destinations should be on walkway, not middle of street"): `curbPoint(x, z)` finds the pavement in front of a place. Order: raised pavement or mapped footpath on its own side, up to 28 m along the street, then the other side, then the verge. `kerbStop` refuses carriageways, houses and water; `stopRow` leaves out bridges, tunnels and motorways. `kx, kz` = the lane beside it. `atStop` = within 4.2 m of the ring or of that lane. `jobMarkerY` asks for the height again every second, because pavement and ground of a far stop load later.
- Tests: world-drive-tests/jobs (`game.cjs` with `jobs.cjs`, `drive.cjs`, `ui.cjs`, `stops.cjs`).

## Walls on bridges (2026-12-27)
Reported with a picture: on a motorway bridge the car falls off easily, no wall. Cause: the railing was one flat dark quad without any collision, and where carriageways are mapped too close it stood in the lanes of the other one.
- Worker: `bridgeWall()` draws wall (`b_wall`) and steel rail (`b_rail`) per stretch and sends the line as `rails`. Main: `setRails()` runs with every drape: opens stretches at level streets (`levelStreet`) and merging decks (`deckBeside`), moves both walls to the middle between carriageways that overlap by up to 2.2 m. The drawn line is the line that holds (`railPush`), for the player (`bridgeWalls`) and for shoved traffic (`npcBump`).
- Second check in `bridgeWalls`: nobody leaves a deck for a drop of more than 1 m, also where two bridges leave a gap in the wall.
- (Changed 2026-12-29, see above: 1 m instead of 2.5 m, no `drive.railIn`.)
- Measured: 1,072 rams (15 to 90 degrees, 72 to 180 km/h) in Vienna, San Francisco, New York, Tokyo: 0 fell; without collision about 9 of 10 fell. Second check alone: 999 of 1,004 held. Lane check: 10 of 118,000 points touch a wall, all at narrow splits. Scrape at 100 km/h: 5 degrees -> 90 to 93 km/h, 15 degrees -> 84 to 87.
- Cost: about 4,400 more triangles at a big river bridge, collision 0.01 to 0.02 ms per frame. Phone FPS not measured.

## A brand for every continent (2026-12-29)
Request: every continent gets its own mark and name instead of Orvan everywhere, fitting names, the World cars maybe "Universal". Done: Valdren, Hoshira, Dakhorn, Universal, with signs on the cars and in the menus. Details: docs/car-pipeline.md "Brands". Open: a real trademark check before a commercial launch; Universal cars have no sign on the car.

## Recognisable regional cars and traffic by continent (2026-12-28)
Request: make the 30 cars easier to recognise as a mix of the big makers of each continent, and let them drive in the traffic: 80 % from the continent you are on, 10 % from each of the other two, a third each on any other continent. Details: docs/car-pipeline.md "Regional faces" and "Traffic by continent".
- All 30 fronts and tails redrawn (`tools/cars/kit/faces.py`). Every car blends details that several makers of its region use. No badge, no signature part of one maker.
- 24 of the 30 are in `traffic.glb` (the six one-offs are not), plus a cab and a police car per region. The first 16 cars ("World") left the traffic, players can still buy and drive them.
- Counted with 20,000 drawn cars: Vienna 80.0 / 9.8 / 10.1, New York 80.3 / 9.8 / 9.9, Tokyo 80.4 / 9.8 / 9.8, Sydney 32.8 / 33.8 / 33.4 %.
- Claude's choices, Matej has not confirmed them: America = North and South America; the percentages count private cars, cabs and police are always local, vans and lorries the same everywhere; share of each car inside its region; European cabs and police where no region is at home.
- Cost: `traffic.glb` 1.15 MB instead of 0.72, about 4 % more triangles near and 8 % far, still 3 draw calls, 4.6 MB on the graphics card. Phone FPS not measured.
- A broken-down car for the towing job is one of this continent, if one is light enough for the player's car.

## Regional car lines and more body parts (2026-12-28)
Request: put the European, Asian and American cars into the game with proper names, make them look more like cars of their continent without copying one, and more spoilers and parts for the garage. Details: docs/car-pipeline.md "Regional lines".
- 30 cars reworked after the mock-ups, prices and driving figures are first guesses. In the traffic now, see "Recognisable regional cars and traffic by continent".
- `carparts.js`: 20 new parts, `NONE` takes off a factory part, `NO_ROOM` lists cars where a part has no place (no bonnet, no rear window, side window up to the tail).
- Arches on low wings closed over the bonnet: they now follow the top edge of the wing. The wheel size for all parts comes from the wheels only, not from a spare wheel.
- Checked: every new part on several cars, wings, arches, fins and bonnets on all 46; buying, changing, dents and sizes of the 30 in the running game. Not checked: a real phone, a second player online.

## Matej's play-test findings (tracker)

Every finding or idea from play-testing goes here. `[x]` = done and pushed, `[ ]` = open.

- [x] Cars and objects look too edgy and stiff (Matej 2026-12-24) → rounded cars, traffic and street objects, body on springs, cars stood 20 cm deep in the road. Details: docs/car-pipeline.md "Rounder cars on springs"
- [x] Tyres move strangely on PC (Matej 2026-12-24) → crashes bent the wheel meshes, spokes strobed at speed, too much body lean. Details: docs/car-pipeline.md "Rounder cars on springs"
- [x] Traffic kept right in every country (found 2026-12-26) → `roadSide(row)` asks `drivesLeft(lat, lon)` in `sides.js` once per street; `laneOffsetM` and `towToRoad` use it, so traffic, start lane and lane snapping follow. Any new code that places something in a lane goes through `laneOffsetM`. Borders are as exact as Natural Earth 1:10m (about 1 km): 148 of 149 test places right, Myawaddy at the Thai border is wrong. The race start grid still begins on the right everywhere (closed streets). Rebuild: `tools/sides/build.py`
- [ ] People on pavements are drawn about 20 cm too low (found 2026-12-24 while fixing the car height)
- [x] Version number + last update time on the main screen (build label from the Pages workflow)
- [x] M map shows where north is (N chip + compass, round 3)
- [x] Police station at spawn too small → real OSM building (a test street: 5-storey building=public, ~2 000 m²)
- [x] Buildings at real OSM size; courtyard blocks no longer dropped by the OSM API fallback
- [x] Street not connected / missing blocks on a main street (fallback lost multipolygons)
- [x] Terrain first, nothing floating: trees/lamps/kits up to 18 m in the air (offset recorded before height tile) → 0 in audit
- [x] Signs in the middle of the road (round 3, `vergeXZ`)
- [x] Real sun position, sky, real weather: wet roads in rain, snow cover by real snow depth (round 3)
- [x] Grass between kerb and facade everywhere → paved in built-up areas from OSM building density
- [x] Density system: OSM built-up share scales NPC cars and pedestrians (busy city, quiet countryside)
- [x] Pedestrians on sidewalks
- [x] Birds (flocks overhead by day, pigeons taking off near the car)
- [x] Save spawn / continue where you left off, map tiles cached on the device (IndexedDB)
- [x] Start picker: car snaps to the nearest street, faces along it, tap to turn 180° (not on one-way)
- [x] Reichsbrücke: Danube water missing → full river outlines; car fell below the bridge → raised bridge decks with piers
- [ ] Every OSM object gets a game object (shops/POIs: many still only a shopfront sign or nothing)
- [ ] Polished "finished game" look (ongoing)
- [ ] Save the whole map for faster loading (beyond the tile cache) — later
- [x] Grey headlight-beam shapes in front of the car look like artefacts (see-through beam cones removed; spotlights stay)
- [x] Game icon (favicon, home-screen icon, manifest) + menu logo (globe as the O) + social preview image
- [x] Stephansdom tower and other landmarks from OSM building parts
- [x] Arcade NFS Most Wanted-style driving: handbrake + brake-tap drift, speed FOV, drift camera, skid marks
- [x] Crash feel: speed loss, screen shake, crash sound, dents, engine smoke over 45 %, damage % on the HUD, repair by stopping at a fuel station
- [x] Lamp posts and speed signs snap off when hit; traffic lights, sign posts and EV chargers are solid
- [x] World loading stuck (Matej 2026-12-20, Höhenstraße): start screen at 24/25 squares "1 pending", and in game "Loading map…" with grey world → every map download has a hard time limit, blocks always end, worker errors are answered, 2-minute watchdog retries silent squares (1.15)
- [x] Damage costs money to repair (at real garages, since the career)
- [x] "Block uncovered" came again for blocks already cleared (Matej 2026-12-23, in a district at 100 %): finished districts are drawn clear by `FOG_DONE`, but the block check only knew the driven cells. Now ground already clear on the map never counts, a block that closes in several pockets counts once (when all of it between its streets is clear), and blocks ringed by the idle explorer clear with his drive. Checked with 1 h simulated drives on real streets of Vienna, New York, Rome and Tokyo: 6 repeats before, 0 after; finished district 132 messages before, 0 after
- [x] Pedestrian shirt colours changed while passing (colour was tied to the instance slot)
- [x] Pages deploys failing ("Fetching artifact metadata failed"): build + deploy jobs, deploy retries twice
- [x] More fuel stations than real: EV charging posts counted as stations + node/area/canopy duplicates → chargers are now kerbside posts, one lot per station
- [x] Crash damage on/off in Settings
- [x] Repair at real fuel stations and car repair shops (shop=car_repair, tyres, vehicle inspection), shown on minimap + M map (click = route there); roadside garage built if none within 1.5 km
- [x] Car choice in the menu: starter hatch (190 km/h, 0–100 ~7.5 s) or supercar (335 km/h, 0–100 ~2.5 s)
- [x] Night shadows from the left headlight and the nearest street lamp (2 on High)
- [x] Pedestrians jump out of the way of the car
- [ ] Sounds from the Sonniss GameAudioGDC bundles (parked by Matej 2026-12-14; host not reachable from the cloud, needs files uploaded: engine loop, skid, crashes, glass, rain light/heavy, city ambience, wind, UI clicks)
- [x] Crashes without touching: car was a 1.2 m circle vs walls, a 3.35 m circle vs NPCs and a 2.7 m circle vs trees → capsule (walls/trees/poles) + oriented boxes (NPCs)
- [x] Hit NPC cars move away: impulse with real-ish masses, NPC slides + spins off its lane, driver stops, then steers back; off-centre hits turn the player car
- [x] Pedestrians randomly crossing streets → they only walk on pavement stretches and turn back at the kerb; dodging never pushes them onto the road
- [x] NPC drivers behave strangely: old player circle made cars in the next lane stop/"crash"; 20 s trace: 0 jumps, 0 flips, 0 overlaps, 0 stuck
- [x] FPS: cheaper road-segment lookups, slower pedestrian spawning, sun shadow map every 2nd frame on Medium (every frame above 80 km/h / on High)
- [ ] FPS on a real GPU still to be checked by Matej (headless renderer is ~1 frame/s, can't show GPU hitches); 1.26 M triangles / ~800 draw calls in a dense block → LOD for far chunks next
- [x] Kenney City-Builder `building-garage` (CC0) for stand-alone repair shops and roadside garages (`assets/kenney/city-builder/`)
- [x] Effects: tyre smoke while sliding / burnouts (`tyreSmoke`), sparks on wall and car hits (`crashSparks`), shared sprite pools (`fxEmit`/`updateFx`)
- [x] Kenney packs uploaded by Matej (Car Kit 3.1, City Kit Commercial 2.1, Suburban 2.0, Roads; all CC0, licences in `assets/kenney/*/License.txt`). Only the used GLBs are in the repo.
- [x] NPC traffic: 15 Kenney vehicle types (`NPC_TYPES`), scaled to real width and stretched ≤1.35× toward real length (sedan 4.1 m … garbage truck / fire engine 7.3 m); wheels are separate instanced meshes and spin; following gap (`npcClear`), crash box and mass per vehicle (`__WD_NPC_TYPES`)
- [x] Crash debris (`spawnDebris`/`updateDebris`): Car Kit bumper/door/tyre/panel/bolt pieces on hits above ~25 km/h, settle, can be kicked, sink after ~15 s (`__WD_DEBRIS`)
- [x] Shops: 11 Kenney commercial buildings for kit shops (was 5); café/restaurant shopfronts get 2–3 parasol tables (Schanigarten) where the pavement is wide enough
- [x] OSM street objects (new data field `xo`): `amenity=recycling` → 3 containers at the kerb (solid); `landuse=construction` → site fence panels along the outline every 2.6 m + warning lights (knock over)
- [x] (own lamp models since 1.41) Street lights: Kenney curved / double lamps not used yet (Vienna mostly has span-wire lamps; needs a real-world rule first)
- [x] Road works & traffic reports, step 1 (setting "Road works & traffic reports", on by default): OSM `highway=construction` → closed road with barriers + warning light at both ends, cones along it, two workers in hi-vis (own low-poly model); HUD report of the nearest one ("Road works · name · 240 m") and orange ! markers on minimap / big map (`__WD_INCIDENTS`, `__WD_TEST_XO`)
- [x] Phone (Matej 2026-12-14): fullscreen button (⛶ in the top bar + Settings; iPhone Safari has no page fullscreen → hint to Add to Home Screen, manifest is display: fullscreen); split controls are the default: analog steering strip on one side, GAS / BRAKE (+ handbrake) on the other; ⇄ swaps sides, Settings: "Phone controls" (split / circular pad) and "Steering on" (left / right), stored per device
- [ ] Road works & traffic reports, step 2: regional open feeds (Vienna OGD, German Autobahn API, NL NDW …) — each host must be allowed in the environment; accidents scene (crashed cars, debris, police) when a feed has accidents. Matej chose (2026-12-14) "open data now, TomTom later": TomTom worldwide incidents only once accounts + a small server exist (no key in the page). Must work per player location worldwide; CC0 assets only
- [x] More free kits: Kenney starter kits are reachable through cdn.jsdelivr.net/gh/KenneyNL/… (City-Builder: small buildings, fountain, trees; Racing: trucks, motorcycle, engine/skid/impact sounds). Full Kenney packs (City Kit Commercial, Car Kit) are not on GitHub → Matej could upload them → done via uploads (above)
- [x] LOD / far-chunk simplification (`updateLod`): tiles past 240 m (170 Low / 320 High) swap kit trees (~1,600 tris) for a ~30-tri proxy sharing the same instance matrices; signs, benches, shop name boards hidden past 120–170 m; lane marks, zebras, kerbs, tram rails/grooves, cycle lanes hidden past 300 m; lit signal bulbs cast no shadow, 8×6 spheres. Loaded scene at spawn: draw calls 1,711 → 1,001, triangles 1.33 M → 0.53 M. Hooks `__WD_LOD`, `__WD_LOD_SET`, `__WD_COST`
- [ ] Next FPS pass if Matej's GPU still drops: per-tile merge of small top-level layers (~15 materials per tile), low-detail Kenney buildings as far LOD for kit shops
- [x] Wheel arches / supercar detail pass; wheels that spin → replaced by our own 16 cars (1.38)

- [x] Android fullscreen still not possible (Matej 2026-12-14, 20:28) — fullscreen now starts on the Drive tap (setting "Fullscreen: automatic"), plus "Go fullscreen now" and "Install as app" in Settings; in-app browsers (WhatsApp/Instagram/Facebook) get a hint to open in Chrome
- [x] Control layout options only in Settings, not on the driving screen (⇄ / ⛶ removed; Settings card now scrolls on phones, Back was unreachable)
- [x] Phone controls look silly: made see-through, handbrake moved out of the middle (small, above brake), speed-limit sign no longer covers the speed, GPS/damage/road-works badges no longer overlap (checked by box audit on Pixel 7, both steering sides)
- [x] Pedestrians fly into buildings when approached; strange behaviour — they only react when the car is really coming at them (predicted pass < 2.6 m within 1.6 s), take a quick hop-step of max 2 m that is checked against building footprints and the carriageway (freeze in place if there is no room), turn to look at the car, then walk back; walk lines skip stretches inside buildings. Test: 48 peds, 0 inside buildings before/while/after driving at 5 of them
- [x] Gas station interaction: refuel + repair at mechanic, paid with in-game currency (per litre / per damage) — wallet (start €200), fuel tank per car (50 L / 72 L) with consumption, stop at ⛽ → Fill up (€1.69/L), stop at 🔧/🛠 → Repair (€350 × damage, supercar €1,200) + Upgrades; out of fuel → roadside help; a garage is built nearby if no fuel or mechanic is within reach
- [x] Skill tree + optimisation steps; car upgrades at the mechanic — 3 branches (Explorer / Racer / Tycoon) × 4 skills × 3 ranks, 1 point per level; 5 upgrades × 3 stages per car (engine, tyres, brakes, armour, tank) feed into the physics (K or Pause → Career)
- [x] XP from driving + uncovering: map starts fogged; each new street gives XP and reveals its surroundings; a block fully surrounded by driven streets clears completely (drive streets only, never through gardens) — 11 m fog grid saved per browser, 30 m reveal only while on a carriageway, enclosed areas flood-fill (+XP "Block uncovered"), +20 XP per new street name, drift XP, levels with money bonus
- [x] Deliveries A → B: food from restaurants/cafés to houses/flats (preferred) or taxi; XP + money on delivery — offers pop up while driving (J asks), pickup at a real café/restaurant, drop at a real building; taxi from level 3; speed bonus vs. par time, crashes cost tip/stars; GPS + glowing ring markers
- [x] Job offers could not be accepted or skipped on phone (Matej 2026-12-15): Accept/Skip buttons had no handler and the card sat in the tap-through HUD layer — now tap/click work (Y/X still on PC), card sits above the phone controls; on accept the pickup is highlighted (pulsing pin + name on the G map, minimap dot, 3D map icon, 3D world ring/beam) and GPS routes to it automatically, then to the drop-off after pickup. 3D map now frames car + destination and its route ribbon is visible again
- [x] Delivery offer window popped up in the middle of the screen and blocked the road, worst on phone (Matej 2026-12-15): it is now a slim one-row banner at the top (icon · job + route · pay · Accept/Skip · countdown line), sitting between Pause/Map and the money chip on phone, under the top buttons in portrait; it covers only the street name while shown, never the road or the touch controls. Tap/click and Y/X still work
- [ ] Whole game loop designed to be addictive and fun; animations in the world's low-poly style — first pass done (+XP/+€ pop-ups, level-up banner, low-poly coin bursts, pulsing job rings, waving passenger); balance after Matej plays
- [x] Map (G) in the same style as the minimap, with a 3D "GTA-style" tilted map view from OSM; hovering/tapping a street shows its name (Matej 2026-12-14, 21:58) — 2D: dark-filtered OSM tiles far away, own minimap-style drawing of every loaded tile with street labels + fog; 3D: the real streamed world from a tilted map camera, dark clouds over unexplored areas, service/job icons, route ribbon, destination beam; drag/pinch/rotate; hover (desktop) or tap (phone → "Drive here") shows the street name
- [x] 2D map (G) and spawn picker: car icon replaced by the same gold triangle + pulsing ring as the 3D map, rotates with heading (Matej 2026-12-15); destination is now a teal pin (like the 3D destination beam) instead of a second car icon
- [x] 2D and 3D map in the same style (Matej 22:30): 3D map is now a stylised model built from the same OSM data and colours (extruded footprints, road ribbons, parks, water, street labels, unexplored parts dimmed like the 2D fog)
- [x] World should feel more alive; shops should look more varied (other CC0 kits in a similar style) (Matej 2026-12-14, 22:32 — FPS, new traffic and split controls are good)
  - Done (first pass): 4 shopfront styles picked from the OSM shop type (flat awning, striped slanted awning, Viennese wooden portal with pilasters + gilded name board, modern glass + light box), door + window panes + blade signs, real chain colours (BILLA, SPAR, HOFER, Lidl, PENNY, dm, BIPA, banks, Post …), things in front (fruit crates, flower buckets, A-frame boards, planters, newspaper stands). Kenney commercial buildings j/m/n added + Kenney's 2 alternative colour maps (3 paint schemes), kit model chosen by real proportions. Shop windows glow at night (shops dark after 20:00, cafés/bars stay lit). Life: café guests on terrace chairs, window shoppers, pairs chatting (from OSM shops, busier by day, nobody sits outside in rain), umbrellas in rain. Cost at Neubaugasse: draw calls −1 %, triangles +3.7 % (all signs of a block share one texture; shop details hidden past 300 m).
  - Ideas next: people walking in/out of shops, cyclists, delivery vans double-parked at shops, pigeons on squares.
- [x] Huge white ramps / pavement lifted into walls, car buried (Matej 2026-12-15, two test streets): the AWS terrain tiles contain the suburban railway viaduct and the elevated metro tracks as 5–9 m ridges "of ground", and roads/pavement/snow were correctly draped onto them. Every height tile is now cleaned before use (`cleanTerrainTile` → `terrainCleanCore`, in a Web Worker): no-data/spike pixels replaced, then a morphological opening removes every raised bump narrower than 34 m on flat-ish ground (steep mountain terrain and cuts > 18 m are kept). Seam-safe (3×3 tile window, neighbours re-cleaned when they arrive). Measured: a test street ridge −5 → +1 → −5 m gone (flat street), float audit 0; Kahlenberg p99 change 0.8 m; Großglockner p99 0.8 m. Debug: `__WD_TERRAIN_CLEAN()`, `__WD_GY(x,z)`. Not drawn yet: the railway viaducts themselves (separate item).
- [x] Phone playtest, the test district (Matej 2026-12-15, 4 shots: several test streets, a test bridge, a test street):
  - [x] HUD button text got selected (blue handles) when a button was touched while driving: `user-select`/`-webkit-touch-callout: none` on all buttons + HUD + canvas, `selectstart`/`contextmenu` blocked while playing. TRAFFIC button removed from the phone HUD (Matej: traffic lives in Settings)
  - [x] Bridges sat in a trench between their parapets, snow slabs higher than the road (a test bridge, a test bridge over the railway cutting): the height tiles blur the cutting into a wide slope and the bridge ends sat half-way down it (deck ~2.5 m under the street). Each bridge end now takes the highest ground up to 24 m outward along the road (`abutEndY`) and the ground in front of it is filled and blended back (`abutFill`, part of `groundY`); the cutting under/beside the bridge stays. a test bridge deck 1.8–2.7 m → 4.8–3.7 m (street 4.9 / 3.7)
  - [x] Ground/snow and pavement bulging up next to roads: the ground mesh was 12.5 m triangles that cut across dips; now 6.25 m (`TERRAIN_SEGS` = 32, colours still sampled on 12.5 m). Road-edge points where ground pokes > 15 cm above the road around a test street: 22 → 0
  - [x] FPS 22–38 on phone: phones now get 6 pooled street lights instead of 16 (each one is in every lit shader, even when off), no lamp-post and headlight shadow passes (unless High), 1024² sun shadow map, render scale capped at 1.25 and stepped down to 0.875 when FPS < 40 / back up above 56 (`__WD_DYNRES()`). Needs Matej's real-phone FPS
  - [ ] Railway cutting itself is still a smooth trough from the 3–5 m height data (no retaining walls, tracks not drawn); railway viaducts drawn since the Erlaa round (decks + piers)
- [x] PC playtest, Erlaa / Alterlaa + Lugner City (Matej 2026-12-15, 7 shots):
  - [x] U6 station Alterlaa was a solid 10 m block across Anton-Baumgartner-Straße that you could drive through; same at a mall skyway over a street. OSM draws these as buildings that start in the air (`building:min_level` / `min_height`, `building=bridge`, `building=roof`, layer-1 halls a street runs through); the game ignored the start height and extruded them from the ground. They are now floating slabs (`ov` rows `[baseY, topY, colour, …outline]`, `elevBase`/`partBase`/`roadThrough` in the stream worker, `meshOverhead` on the main thread) with the street free underneath and no collision; an outline whose parts all float is dropped. Railway bridges are drawn too (`railViaducts`): concrete deck 6.6 m over streets / long viaducts (3.6 m over paths or streams), piers every ~24 m kept off the carriageway, abutments at free ends; platforms and footbridges on a bridge sit on the deck instead of the street. OSM cache key bumped (`p4:`) so old tiles with the solid blocks are re-fetched
  - [x] Spare tyre on the back of the NPC SUV spun like a road wheel, faster with speed: the Kenney SUV names it `wheel-back`, which the wheel filter matched. `roadWheelTest` now only takes wheel/tyre meshes that sit on a side of the car and touch the road; spare tyres and steering wheels stay part of the body (all 21 NPC models: 4 road wheels each)
  - [x] Car below the ground after "Loading map…" (Gregorygasse): the car drove on into tiles that were not on screen yet (a flat placeholder cross at a guessed height, ground heights not loaded), and a tile draped while waiting for its shaders could show with heights that had changed meanwhile. Now the car brakes to a stop at the edge of the finished world and waits until the tile ahead is shown with its terrain (`mapHoldAhead`, gives up after 15 s if a tile never comes), and every ground change is versioned (`noteGroundChange`, `groundChangedSince`) so a tile is re-draped on show if the ground moved under it. Headless: car at 80 km/h toward an unloaded tile stops 6 m before its edge
  - [ ] Still open: the U6 station halls are plain boxes (no glass/windows), viaduct deck follows the ground below (no smoothing over dips), no stairs/ramps to footbridges, tracks on the viaducts not drawn
- [x] Tap/click the level badge (top right: level, XP bar, money) opens skill tree, upgrades and profile (Matej 2026-12-15). The chip was in the tap-through HUD layer; now it takes pointerdown (works while the other thumb holds gas/steer, no text selection), a green dot shows unspent skill points, tabs renamed Skill tree / Upgrades / Profile, Profile tab adds driver title, car, parts fitted and points per branch above the career stats. K still toggles it on PC.
- [x] Map street names overlap into a mess when zoomed out (Matej 2026-12-15, screenshot) — 2D and 3D map now share one screen-space placer (`drawStreetLabels`): a name is drawn along its street only if the straight on-screen stretch is longer than the text, never over another name or the map buttons, main roads first; zooming out shows fewer names. Tap/click a street still shows its name in a popup (phone + PC, both maps)
- [x] Districts (Matej 2026-12-16): OSM city districts / villages, % per district from uncovered streets, 90 % = finished with a big XP + money bonus, map shows start district + neighbours and grows when one is finished, profile shows world / state / town %
- [x] Map taps (Matej 2026-12-15): phone tap = street + house number + district for ~3.5 s, double tap = destination; PC hover (rest ~0.5 s) = address that fades, click = destination. 3D and 2D map. Street name from our own data, house number from Nominatim reverse (cached per ~10 m, max 1 request/s)
- [x] Phone playtest, Burggasse / Neubaugürtel / Reinprechtsdorfer Straße (Matej 2026-12-15, 5 shots, 21:08–21:15):
  - [x] Road works drawn see-through red on the minimap, M map, 2D map (G) and 3D map: closed carriageways (OSM `highway=construction`, red band at the road's width) and fenced sites (`landuse=construction`, red area with dashed edge). New `xo` rows kind 6 (line + width) and 7 (outline), `closureShapes` / `drawClosures`; hidden when "Road works & traffic reports" is off. HUD report no longer says "Road works · residential" (the construction type is not a name)
  - [x] Trees: the mix (dark Quaternius blob tree, bright cartoon Kenney trees, snow-white Kenney pine) replaced by one own procedural low-poly set (`treeKit`: 4 broadleaf, 2 conifer, 2+2 shrubs, 40–170 triangles each, the kit trees were ~1,600) that follows the real season at the player's latitude (`treeSeason`): bare branches Dec–early Apr, light green spring, full summer, yellow/orange/brown Sep–Oct, thin brown leftovers in Nov; snow on branches comes from the weather shader. Parks and green areas get shrubs (evergreen + seasonal, twigs in winter) and are filled to a natural tree density where OSM has no trees mapped; the KayKit pavement bush is now the same shrub. Test hooks `__WD_TREEKIT()`, `__WD_TREE_STATS()`, `window.__WD_SEASON = 'autumn'` (before boot)
  - [x] Trees standing on the road (Burggasse): street trees were guessed every 26 m along every street and only checked against roads already loaded, so a tile streaming in later could put its road under them. Now the real OSM trees are used (`natural=tree` / `tree_row`, with height and leaf type; ~1,600 in the 1×1 km around Burggasse): guessed street trees only where the area has no mapped trees. OSM trees our estimated road width covers are moved onto the verge or dropped, and every tree/shrub is re-checked when a neighbour tile's roads arrive (`pruneDecorForRoads`). Burggasse test: 0 of 1,950 trees/shrubs on a carriageway. OSM cache key p4 → p5 (tiles re-download once to get the trees)
  - [x] Containers half below the ground (U2 site Reinprechtsdorfer Straße): every instanced prop/kit inferred its "height above ground" on the first re-drape; when the height tile arrived in between, the terrain height (up to 1 m) was kept as a real offset and the object stayed sunk for good. `instanceKit` now records the offset at placement (`gOff`). Test: 0 of 2,817 instanced props/kits below ground
  - [x] Snack stands under the U6 roof at Urban-Loritz-Platz / Neubaugürtel: OSM has them (Fryz, Momo Coffee, `building=kiosk`, 8–10 m²) but every building under 16 m² was dropped. Kiosks and small buildings with a shop/amenity tag are kept from 4 m², 3 m high, as a styled stall with their name board (not a shrunken kit shop)
  - [x] Facades flickering up close: shadow acne and crawling shadows. The sun shadow followed the car without snapping to its texel grid (every shadow edge crawled over the walls while driving), and its normal bias (4 cm on 13–25 cm texels) was far too small for the low winter sun hitting facades at grazing angles; the night headlight and street-lamp shadows had the same problem. Sun shadow centre now snaps to whole texels, normal bias ~1 texel, headlight/lamp shadows get 9–12 cm. Outlines with `building:part`s are also pulled 0.3 m inside so their walls never share a plane with the parts (z-fighting on landmarks)
  - [x] Worldwide check (Matej: fixes must hold everywhere, not only at the reported spots): same audit (trees/shrubs on a carriageway, instanced props below ground, floating objects, small buildings, road works on the map, tree source) in Vienna Burggasse, Favoriten, Reinprechtsdorfer Straße, Munich, Berlin, Wienerwald and a village in Lower Austria: 0 on roads, 0 sunk, 0 floating everywhere; Berlin 13 closed roads + 11 sites drawn red. Gap found only outside the city: woods/forests got almost no trees (no single trees mapped there, and a big forest outline was kept only by its centre tile, often not loaded). Now every tile fills its share of each wood (`tileWoods` in the stream worker: tree points every ~12 m, xo kind 8 type 3, ~30 % conifers) and big green outlines are clipped per tile like water; rural test 228 → 1,113 trees, still 0 on roads. OSM cache key p5 → p6
  - [x] Seen in the rural test (not part of this round): unnamed rural roads show their road class ("tertiary") as street name, and rural roads get city sidewalks + city lamps → fixed in the next entry
- [x] Country roads + water (Matej 2026-12-15 evening: "yes, and look at lakes and rivers, make the car drown and get towed to a close street, charge the cash"):
  - [x] Unnamed roads: HUD, maps, GPS and street discoveries show the OSM `ref` (L3010, B1, A23) or "Unnamed road", never the road class. `roadName()` / `roadType()`; road rows now keep `_hw`, `_ref`, `_zone`, `_sw`, `_lit` (both parsers, `roadExtra`)
  - [x] Rural roads: pavements, benches/bins/hydrants and a lamp every 30 m only in town. Decided per spot (`ruralAt`): OSM first (motorway/trunk/track, `zone:traffic`/`maxspeed:type`/`source:maxspeed` rural|urban, 70+ km/h), else the real share of ground covered by OSM buildings within ~75 m (`builtFrac`: < 3 % open country = no pavement/lamps, 3–12 % village = every 2nd lamp, inside the town sign but no houses yet = no pavement, sparse lamps). `sidewalk=no/separate` and `lit=no` respected, `lit=yes` gets lamps outside towns too; tagged and implied pavements now combine; no ground-level kerbs under bridges. Checked: Franzensdorf/Breitstetten fields (no kerbs now), Lunz am See, the test district (unchanged)
  - [x] Lakes and rivers: islands in water multipolygons are cut out (Gänsehäufel in the Alte Donau was under water), `waterway=river` centre lines fill in where no water area is mapped, underground/culvert water (`tunnel`, `covered`) no longer drawn, the old region parser no longer closes open waterway lines into false lakes (Salzburg Griesgasse/Almkanal), and water + green areas are triangulated with earcut (the old ear clipper fanned tile-clipped outlines into giant slanted sheets, e.g. across the Lunzer See). OSM cache key p6 → p7
  - [x] Drive into water (≥ 250 m², not on a bridge deck, not on a quay road): the car glides, slows and sinks nose first (~3 s, blue screen), then is towed to the nearest dry drivable street (right lane, same direction if two-way). Towing fee €85 + €0.25/m (max +€240, Haggler applies) is taken from the wallet automatically, never more than you have; message on screen + "−€ Towing service" pop. `waterAt`, `checkWater`, `towToRoad`, stat `towed`; hooks `__WD_WATER()`, `__WD_RURAL()`, `__WD_NO_DROWN`. Checked: Alte Donau (89 m, €107), Lunzer See (255 m, wallet €60 → €0), Reichsbrücke (on deck: no sinking; under it: sinks)
- [x] **Ghost run skill** (Matej 2026-12-15, 22:14): new 5th Racer skill (5 levels, unlocks with 1 point in Tuned engine). Q on PC or the round 👻 button next to the speedometer on phone: for 4 / 5.5 / 7 / 8.5 / 10 s the car passes through NPC cars, trams, trees, lamp posts, signs and other street props without damage; building walls stay solid. Cooldown 40 / 38 / 36 / 34 / 32 s, shown as a ring + seconds on the button (ring drains while active, fills during cooldown); the car turns translucent blue and blinks in the last 1.5 s. If it ends while inside another vehicle it lingers (max 3 s) until clear. Reset (R) ends it and starts the cooldown. Test hook `__WD_GHOST('go'|'reset')`. Tested: ghost through an NPC car 0 damage (1 hit without), wall still stops the car, cooldown blocks re-use, phone tap works

- [x] Billboards removed (Matej 2026-12-16: "get rid of the billboards"): the roadside Kenney Racing Kit billboards with our made-up ads are gone worldwide (`placeBillboards`, `BB_ADS`, `assets/kenney/racing/` and its credits line deleted). The game never drew OSM advertising objects (Litfaßsäulen, `advertising=*`), so nothing real was lost; the own Litfaß column model in project files is still unused.
- [x] Website seasons section (Matej 2026-12-16): Vienna City Hall in spring, summer, autumn and winter on /about/ (see *Promo website*)
- [x] Car reference template is a 4-view turnaround sheet (front, rear, left, right), prompt in docs/design-style.md (Matej 2026-12-16)

- [ ] New side jobs and challenges (Matej 2026-12-16, website round; also on docs/roadmap.md): parcel rounds (several drops per run), bus driver on real OSM bus routes/stops, tow truck (recover crashed/broken-down cars), snow plough + gritter only when it really snows, ambulance/fire runs against the clock, commute challenge (own route to work as time trial), daily spot (same city for everyone + leaderboard), ~~landmark hunt~~ (done 2026-12-23), photo mode + postcards, "fix the map" quests (reward confirmed OSM edits)

- [ ] Famous landmarks look weak or are missing (website shoot 2026-12-16, 11 places): Colosseum not drawn at all (historic ruin, probably not a plain `building`), Eiffel Tower a white slab, Brandenburg Gate not visible, Tower Bridge and Sydney Harbour Bridge read as plain roads; Arc de Triomphe, Times Square, White House, Burj Khalifa read fine. Needs a worldwide rule for `historic=*`/`man_made=tower`/`tourism=attraction` landmarks and bridge towers.
- [x] Phone FPS drops to 24–33 (lows 7–18) after ~10 min in two city districts (Matej 2026-12-19, 1.13): squares behind the fog were still drawn → skipped past the fog end, traffic lights merged, phone shadow cadence + shorter phone detail distances (1.14, see "Phone FPS drop after ~10 minutes")

- [x] Water textures (Matej 2026-12-16: "should we add water textures, how could they look more professional/real?"): new water shader for every lake, river and canal worldwide. Own tileable wave normal map (`assets/textures/water-normal.jpg`, generated from a wind-wave spectrum, CC0), 3 layers moving with the real wind (open-meteo `wind_speed_10m`/`wind_direction_10m`); rivers drift downstream along the OSM waterway line (worker tile field `wf`, pieces inside still water are dropped, flow per vertex = `flow` attribute); reflection of the real sky dome (gradient, sun, real cloud cover, night) with Fresnel, a dark far-bank band, sun glitter; rain-drop rings; shore strip (`water_s`, `shore` attribute) with a shallow band + lapping foam along real banks only (not tile cuts or island seams); still water freezes when the mean of the last 7 days is below about -1.5 °C (`wxState.temp7`). Hooks: `__WD_WATER_FX({ice, wind:[m/s, deg]})`. Checked: Alte Donau, Salzach (Salzburg), Lunzer See, Hamburg Außenalster, Chicago River. Cache key p8.
  - [ ] Next idea: mirror image of shore buildings/trees in the water (planar reflection, high graphics only — costs a second render pass)
- [x] Drift chains + contact rule (Matej 2026-12-16: "drifting only counts if no object was hit and should be able to chain drifts, so they count more"): any contact (car, tram, wall, solid pole, a knocked-over pole, even a light wall scrape) during a drift or while a chain is open voids it ("Drift failed" / "Chain xN lost"), and the slide that follows a hit can't start a new drift. A drift (> 0.8 s) that starts within 2.5 s of the last one chains; multiplier x1, x1.5, x2 … up to x4 per drift, XP is banked and paid only when the chain closes cleanly. Live HUD box at the top centre ("x2 · Drift chain 3 · +48 XP", gold bar = time left to chain). Profile shows "Best drift chain". Tuning in `DRIFT_CHAIN` {gap, minT, step, max}; logic in `driftTick`/`driftContact`/`driftBank`; test hook `__WD_DRIFT([[true,2],[false,1],['hit'],…])`.
- [x] Daily box (Matej 2026-12-16, planning; built 2026-12-21 as card packs, see below): every player opens one free box per day. Possible rewards: skill point; new car (rare; any rarity from common to legendary, including legendary builds of our normal cars); free repair (common 1x, rare 2x, epic 3x, legendary 5x); free refill (same counts); unlimited Open Road tickets for 1 day (legendary only); 2x money boost; 2x XP boost for a set time; money wins straight to the wallet.
  - Legal rules (keep it legal): keep the free daily box clearly separate from anything paid, and if boxes are ever sold, show drop rates for free and paid boxes alike. Never allow real-world trading or cash-out: every item stays inside the game. Publish the drop rates: an "i" button next to the box shows the exact percentage per rarity (common → legendary) and per reward.
  - Paid boxes: buying boxes for real money counts as loot boxes, which are banned or treated as gambling in some countries (Belgium; possibly Austria, where courts have ruled against paid loot boxes), even with published rates. Keep boxes free, or sell items directly at a fixed price; have a lawyer check before any paid boxes.

- [x] Signs in the middle of the road (30 sign at a junction, blue crossing sign), HUD "Off-road" instead of the street name, new streets not counted as explored (Matej 2026-12-16, phone, the test district, 1.02). One root cause, all versions up to 1.02: the road index marked rows with `row._inRoadIndex = roadIndex`; the device map cache (IndexedDB) saved that flag (plus a copy of the whole road index per road), so a square loaded again from the device came back "already indexed" and none of its roads entered the road grid. Roads still drew, but HUD street name, street discovery/fog, `vergeXZ` sign placement, GPS snapping etc. saw no road until live data replaced the square (never, if that fetch failed). Headless repro (revisit with the network blocked): 1.02 lost 101/101 roads, HUD "Off-road"; fixed: 0 lost, "a test street". The shared tile cache (OSM API XML) was checked too and is fine (8 km drive through the test district, names/signs/discovery OK).
  - Fix: membership in a `WeakSet` (`addRoadRows`, `dropChunkRoads`, `resetRoadIndex`), never on the row; unloaded squares now leave the road index (they piled up as duplicates); device cache key `p8` → `p9` and old entries are deleted once per session (`purgeOldOsmCache`, hook `__WD_PURGE_OSM`).
  - Late roads: when a neighbour square's roads arrive after a square was built, its speed signs move to the kerb, its signals/stop/give-way/crossing signs are placed again, lamps/bins on the new carriageway disappear (`repoleForRoads`, hook `__WD_REPOLE`). Lamps generated along a road no longer stand on the crossing road at junctions (7–10 per km² before).
  - Checked: the test district, Munich Altstadt, Berlin Kreuzberg, New York Midtown: 0 roads missing from the index, 0 signs/signals/lamps on a carriageway (Berlin: only road-works barriers, which belong on the closed road). Test hooks `__WD_ROAD_MISSING()`, `__WD_POLES_ON_ROAD()`, `__WD_ROAD_DIAG()`.
- [x] Fuel tank as skill/upgrade (Matej 2026-12-17): every car starts with 20 L; Explorer skill "Long range" +5 L per level (max 5, all cars) and garage part "Bigger tank" +5 L per stage (now 5 stages, per car) → 70 L max
- [x] 3D map shows districts like the 2D map (Matej 2026-12-17): borders, finished ones green, name + % labels, rest dimmed
- [x] Fuel left and tank size on the main screen (Matej 2026-12-17): HUD shows "12 / 20 L" (one decimal under 10 L), also on phones (was hidden there)
- [x] Every skill says what it gives (Matej 2026-12-17): description on every card, also locked ones and on phones (was hidden there), plus "Now … · next …" line
- [x] Crash rule for drifts (Matej 2026-12-17): only a car (NPC car, tram) or the 3rd light/sign post within 30 s counts as a crash; benches, bushes, bins, trees, walls don't break a drift
- [x] Near-miss bonus (Matej 2026-12-17): pass a car with < 0.9 m between the bodies at ≥ 30 km/h
- [x] Careful driver XP (Matej 2026-12-17): full stop at a red/amber light (+15) or a STOP sign (+10)
- [x] Steady-driving bonus (Matej 2026-12-17): within 10 km/h below the limit, starts after 5 s, lasts until you stop (banked) or crash (lost)
- [x] Performance drops after a while in the supercar (Matej 2026-12-17): memory and per-frame work grew with every km driven. Fixed at the root, see "Long-session performance (2026-12-17)" below. Real-device FPS check still owed by Matej
- [x] Road running into a wall / "bridge" at a test street, the test district (Matej 2026-12-17, phone shot). Two worldwide root causes, both fixed in the stream worker:
  - Big outlines were wrecked: buildings were simplified to at most 36 corners by keeping every k-th corner, so long blocks (a big housing block: 298 nodes, Gemeindebauten, malls, courtyard blocks) became zig-zags whose walls crossed streets and courtyards. `simp()` now raises the Douglas-Peucker tolerance step by step (max 4 m) instead of decimating; buildings keep up to 72 corners.
  - Building passages were solid: OSM `tunnel=building_passage` / `covered=yes|arcade` (street through the ground floor: a big housing block gate, Paris porte-cochères) drew the house as one block with the road ending in its facade. `carvePassages` cuts every building and building part along the passage (`cutHalf` splits the outline properly, no zero-width walls); the floors above become an overhead block from the clearance (`maxheight` + 0.4 m, else 4.2 m) up, no collision. Ground-level streets that run ≥ 3 m through a building with no passage tag (OSM gaps) are cut the same way, roof only if the building spans the whole carriageway.
  - Checked with an audit (self-intersecting outlines, street points inside buildings), old → new: a big housing block 2 → 0 broken outlines, Karl-Marx-Hof 4 → 0 street points inside houses, Berlin Mitte and Paris 9e clean; screenshots at two gates show the street through the gate. Cache key p10.
  - [x] The part above a passage has windows (new buildings, 1.46).
  - [x] Real road tunnels (`tunnel=yes`): see "Ground and roads worldwide".
- [x] Car stays level on hills, should point downhill / uphill with the street (Matej 2026-12-17, all sloped streets). The slope pitch/roll was computed but only applied to `car.bodyPivot`, the old box body that is hidden as soon as a kit car or the supercar is shown. Now the whole `car.group` gets yaw → pitch → roll ('YXZ'), sampled at the axles (±2 m) and wheels (±1 m); traffic cars get the same (`npcSlope`, within 220 m). Checked: a test street (24 %), Lombard Street SF: nose height matches the road 2 m ahead for player and NPCs.
- [x] Broken street at the Loiblbrunnenbrücke, Penzing ("Unnamed road", green shards, torn road, floating ramp; Matej 2026-12-17). Worldwide root causes:
  - Flat meshes only touched the ground at their own corners: parks/lawns (earcut triangles up to 100 m), road/pavement/marking ribbons between OSM nodes and thin stream polygons (one triangle down a whole slope) were flat plates that sliced into or floated over every hillside (green shards, black walls along streams, dashes hidden under the asphalt). New `conformTris` cuts every triangle along the ground grid (6.25 m cells + their diagonals) so each piece lies in one ground triangle and drapes exactly onto it. Used for road, pave, mark, park and water parts in the stream worker and for `meshPolys` (lawns, lots, playgrounds) on the main thread. Cost: ~+65 % triangles in the flat ground meshes (dense the test district 303k → 501k in 36 tiles, about +15 % of what is drawn) — Matej to check phone FPS.
  - Bridge approach fill ran straight out of the bridge end; where the street bends at the bridge the road ran off the 4 m wide fill and fell down its 6 m edge in grid steps. Now the fill follows the approach road itself (`abutPath`, `abutLocal`), the street level is sampled along it, the flat top reaches 7.5 m past the road edge (more than one ground cell) and falls off smoothly over 9 m.
  - Verified headless before/after at the Loiblbrunnenbrücke and a flat city street (centre dashes now visible), Lombard Street SF. No page errors.

- [x] Roadside refuel didn't show when the tank ran dry, not even after a tank upgrade; showed after a restart (Matej 2026-12-19). Root cause (worldwide, every car): the "Out of fuel" box was only updated inside `careerHud`, whose change key rounds fuel to 0.1 L, so the last ~0.04 L → 0 never changed the key and the box stayed hidden until a forced redraw (restart). Now `noFuelHud()` runs every frame on its own. Roadside fuel now costs 3× the pump price per litre (10 L = €51, haggle skill applies), price on the button; free 6 L if the wallet can't pay. Headless check (the test district): at 0 L the box shows on its own, H refuels.
- [x] Stop / give-way / blue crossing signs were solid like traffic-light masts, harder than trees (Matej 2026-12-19). Worldwide: `meshTrafficLights` kinds 1–3 are now non-solid poles that snap off like lamp posts (still count as a "post" for the crash rule). They stay in the merged signal mesh; `unbakeSign` collapses the sign's vertex range there and the kept sign group falls over (`knockPole`). Traffic-light masts stay solid. Hook `__WD_SIGNS()`. Checked the test district + Munich.
- [x] A district finished but shows 92 % (Matej 2026-12-19). A district finishes at 90 % street-cell coverage; the shown % is now progress to finishing (coverage / 90 %, max 99.9 % until finished) and a finished district always reads 100 % (lists, HUD, 2D/3D map labels). `distCover()` is the raw share, used by the finish rule.
- [x] All streets visible on the map (Matej 2026-12-19). Known street cells (each district's public roads + every drivable road streamed in) are kept per fog block (`FOG_ROADS`, `fogRoadCells`, `fogRoadRows`) and painted as a lighter tint inside the fog on the minimap, M map and G map. Buildings, parks and names stay hidden until discovered. 3D map already dims unexplored streets but keeps them visible.
- [x] 3D map districts (Matej 2026-12-19): already live since 1.04 (outlines, green finished districts, name + % labels; zoom out to see the borders).
- [x] Leaderboards (Matej 2026-12-19): most km driven, most districts, longest drift, most earnings, most streets discovered (Matej wrote "most streets undiscovered"; read as discovered). Career screen → "Leaderboards" tab, top 20 per board, your row highlighted. Firestore `leaderboard/{uid}` {name, km, districts, drift, earned, streets, at}, written from the career save on every cloud sync and when the board opens (`WDCloud.board`). Nickname (default "Driver XXXX", never the Google name), editable on the tab. Needs the new rules in `cloud/firebase/firestore.rules` published in the Firebase console; until then the tab says so. Tested with the Firebase emulator (2 players, 5 boards, writing someone else's row / huge numbers / extra fields denied).
  - [ ] Later: race boards, best drift chain, longest road; weekly boards; basic cheat checks server-side.
- [x] Car upgrades / parts do nothing when purchased (Matej 2026-12-22). Buying at a mechanic worked in tests for all 17 stages on both cars (starter fully upgraded: 0–100 7.5 → 6.1 s, 190 → 207 km/h, 100–0 36.5 → 28 m); what failed was everything around it:
  - Price buttons that could not be used (not at a mechanic, too little money) were `disabled` without any disabled look, so a tap silently did nothing. Now they are greyed, every tap answers with the reason, and "Route to mechanic" sets the GPS. All disabled buttons on the career screen (skill "+" too) look disabled.
  - A purchase only filled one small bar (pop-ups and coins are hidden behind the career screen). Now a green line says what was fitted with before → after, and each part shows "Now … · next …" from the real physics (`partFigure`, same formulas as `updateDrive`).
  - Crash damage takes away power (about 10–20 % damage cancels one engine stage), so a part on a dented car felt like nothing: the shop now says so.
  - Cloud saves: when two devices both changed the career, the one with more XP won and parts bought on the other vanished. `keepParts` (cloud.js) keeps the highest stage of every part per car.
- [x] Steering better and more fun, physics and mechanics checked (Matej 2026-12-23). See "Steering and physics pass" below. Feel on a real phone still to be judged by Matej.

## Agenda ideas (Matej 2026-12-17, planning only, no code yet)
- [ ] **Find Waldo** (working name): after proper pedestrians are built, generate one special "Waldo" character. Very low chance of appearing, can be found anywhere while driving; touching him gives a huge bonus. Details to come from Matej. IP note: "Where's Waldo/Wally" and its look are protected, so in public (website, roadmap) it is called "Hidden walker" and the character must be our own design (see docs/design-style.md).
- [ ] **Leaderboards**: races (once racing exists), exploration, longest and best drifts, longest road driven. Needs the cloud backend (Firestore) for shared rankings. First five boards built 2026-12-19 (see tracker above); still open: races, best drift chain, longest road.
- [x] **Idle explorer skill** (built 2026-12-21, branch claude/project-thread-26646r): a skill/upgrade; when bought, an explorer uncovers new areas for the player while offline.
  - Slow; costs fuel and repairs (crashes often at first).
  - Upgrading the skill: fewer crashes, explores faster.
  - Hard limit: explores for 8 hours, then stops (finished). Purpose: he can never finish a large area, only fill in some spots the player maybe didn't drive.
  - On login, show how many streets he discovered.
  - Open questions for later: which branch (Explorer fits), where he starts (last spot / home garage / a garage), whether his streets count fully for districts, and how the 8 h are restarted.
  - Built as (my choices, open for Matej to change): Explorer skill "Idle explorer", 5 levels, unlocks after 1 point in Street hunter. Starts at the home garage (else the last parked spot) and drives the real OSM road graph (one-way rules kept) within 1.2 km (level 1) to 2.0 km (level 5).
  - Away time = since you last drove the Main game (`career.idle.seen`, saved with the career so the cloud sync never runs one break twice); max 8 h per break, restarts each time you come back; at least 10 min away. Worked out behind the loading screen; the report opens with the first frame of the next Main game start.
  - Speed 8/10/12/14/16 km/h; crashes 0.4/0.3/0.2/0.12/0.06 per km, each 20 min lost + €10 repair; fuel 0.95 L/km at the pump price (Haggler, Eco driver apply). Stops early when your money runs out. At a junction he picks an unseen street 35 %…95 % of the time (level 1…5), else wanders; when nothing new is next to him he heads for the nearest unseen street.
  - Uncovers fog 20 m wide (counts fully for districts); new streets give half the normal XP / money (Street hunter + Cartographer apply). Report card at the top on return; profile row "Streets by your idle explorer".
  - the test district test, 8 h each (after each other, so later runs had less new): level 1 32 km / 82 streets / 13 crashes / €181; level 3 53 km / 112 streets / €194; level 5 91 km / 119 streets / 7 crashes / €216.
  - Road data: one Overpass `around` call (OSM API fallback, 4 tiles), cached 30 days in IndexedDB `wd-dist-v1` key `idle:<lat>,<lon>:<radius>`. Test hook `__WD_IDLE()`, `('away', min)`, `('run', min)`, `('rank', r)`.
- [x] **Explorer crew: up to three idle explorers** (Matej 2026-12-23: "up to 3 free workers, so another skill obtainable and each worker can be upgraded like now").
  - Explorer skill "Explorer crew" (`crew`, max 2, after Idle explorer): 1 skill point hires explorer 2, one more hires explorer 3. No money, only skill points. Each starts at level 1 and goes to level 5 for 1 point per level, in the crew's own panel (`crewHtml`). Points above level 1 are saved as `career.skills.idle2` / `idle3` (`CREW_UP`), so old saves and the cloud merge need nothing new; `idleLevel(n)` gives the level.
  - `idleSimulate` drives all of them in one worker call: the one whose clock is furthest behind moves next (`idleDriver.step`). They share the start (home garage), the map, the list of known streets and the player's money. One download for the widest range, `idleWaysWithin` cuts it for lower levels.
  - Somebody hired on the main screen after a break did not work during it (`career.idle.hired`).
  - Report: with two or more explorers a table with one row each and a total. Test hook `__WD_IDLE('crew', [5, 3, 1])` sets the levels.
  - Measured, 8 h with levels 5 / 3 / 1 in a dense city centre: 170-200 km, 430-520 new streets, about 9,000-11,000 XP, about €560-590 fuel and repairs. Watch whether that is too much XP at low levels.
- [x] **Explorers do jobs** (Matej 2026-12-23: "Explorer can also do jobs if attained ... include job upgrades as well without paying extra skills, normal updates all").
  - Tycoon skill "Explorer jobs" (`gigs`, 1 point, needs Idle explorer from the other branch: `skillRows` now looks for `after` in all branches). One point covers all explorers.
  - Everything else comes from the explorer's normal level: pause between jobs 60/50/42/35/30 min (`idleJobGap`, Rush hour shortens it), 50/60/70/80/90 % of the player's pay (`idleJobPay`, Big tips and Rush hour apply), half of that share as XP. A crash on the job halves pay and XP. Taxi rides from level 3 as for the player.
  - `idleDriver.jobStep`: he really drives to a pick-up and a drop-off (`idleRoute`), uncovers streets on the way and loses exploring time. His pay goes into the shared purse at once, so it can buy fuel. When no new street is left he waits for the next job instead of going home. They do not count as the player's own deliveries.
  - Measured, 8 h, dense city centre, one run each, without / with jobs: levels 5/3/1 12,489 / 11,403 XP and €1,280 / €1,502; levels 5/5/5 17,172 / 17,073 XP and €1,678 / €2,380 (before fuel and repairs). So jobs bring money, not faster levels. Third day in the same area: about 2,600-2,800 XP.
  - "District discovered" waits until the report is closed; it used to cover it.
  - Outdated since the same evening: jobs are now an order instead of being mixed into exploring, so the pauses and numbers above changed. See "Travel tickets and explorer orders".
- [ ] **More explorers to buy** (Matej 2026-12-23, later): a fourth and further explorers for money. Not built. They would need more ground, for example starting from the other garages.
- [ ] **Billboards with real ads** (Matej 2026-12-24, later): billboards come back, but with real advertising instead of made-up ads. This replaces the 2026-12-16 "no billboards" decision as a later plan; until it is built, no billboards in the game. How to do it and what is needed will be looked at together with Matej first.
  - To find out then: where the ads come from (own advertisers or an ad network that allows ads inside a 3D game), privacy and consent rules, ad rules for younger players, labelling, cost to FPS, and where the boards stand.
  - Real brands appear only with the advertiser's permission, see "Legal / IP readiness".
- [ ] **Stunt ramps** (Matej 2026-12-24, later): ramps that let players "fly" over whole blocks. Matej named two ways to get them: the player wins a ramp and places it, or ramps spawn at random. Not decided yet whether one or both.
  - To find out then: how a ramp is won (card pack, goal, race), where one may stand (enough run-up, a clear landing, never blocking a street), air physics and landing damage, whether flown-over streets count as uncovered, and whether other players online see and use a placed ramp.
  - Related: "jumps over crests" was noted as not built in the steering pass, and needs the same air physics.

## Coverage from district to world, km or miles (Matej 2026-12-25)
- Top bar (`distHud`): district, city, country and world take turns every 6 s (`DIST_LV`). The levels lie on top of each other, so the bar does not move.
- `distLevel(k)` is the one source for top bar and profile. District % = streets, the others = uncovered map area. Km = streets discovered in the visited districts (`distStreetKm`), a finished district counts in full.
- Country: looked up once per state (Nominatim, zoom 3) and saved as `DIST.a[state].cc`. Its area comes from `COUNTRY_KM2` (Wikidata), no country outlines are loaded. City = town of the district, or the city above it for boroughs that are towns of their own (`CITY_OF_TOWNS`: add a city there).
- Career stats (Matej 2026-12-29: "too much stats and confusing"): `groups` in `renderCareer`, all closed at first, `statOpen` keeps what is open. A new stat goes into one of the groups, never beside them.
- Explored places (Career, Driver; Matej 2026-12-29): `distPlaces` groups continent > country > city > district, own place first and open, only visited districts. Continents: `CONTINENT`. A district whose country is not known yet stands under "Other places" until `distUpper` has asked for it. Villages (district = town) stand under "Towns and villages".
- `fogAreaKm2` counts per 64x64 block and remembers it (`FOG.areaN`): 3,600 blocks take 1 ms. Code that changes fog cells must go through `fogSet`.
- Change since yesterday: `coverChange`, saved on the device in `wd-cover-v1`. "Yesterday" = the last value before today. `coverShow` 0/1/2 = none / beside the % / also beside the km.
- Narrow bars: `distHudFit` leaves out the number of done districts, then the km gain, then the % gain.
- Units: saves and logic stay metric. New text with a distance, speed or area uses `uKm`, `uDist`, `uV` + `uVU`, `uArea`, or `uTxt('Drive 5 km')` for fixed sentences. Posted limits use `uLim`. Fuel stays in litres.
- Test: `__WD_COVER(level, 0|1|2)`, `__WD_DIST_AREAS()`.

## Choosing the start address (Matej 2026-12-24)
- [x] "When address typed in, nothing happens": the search worked, but its result list was painted under the map since the one-design change. The window head got `z-index: 2`, which locked the list into that layer, while Leaflet's panes (400 and up) sat one level higher. The map box is now its own layer (`isolation: isolate` on `.map-win .win-b`). Same window, so travel and explorer orders are fixed too.
- [x] The list says "Searching…", nothing found, or no answer; the phone keyboard closes so it does not cover the list; a later search or a closed window cancels an older one.
- [x] `addressSearch(input, button, list, pick)` can be used for any other map window.
- [x] "My location" on the map: asked on tap only. Blue dot = the real place, only on this screen, not stored; the car pin goes on a street 300-600 m away as with "Start near me". Any street can still be tapped.

## Real race tracks, course maps, race loading (Matej 2026-12-24)
- Tracks: `TRACK_COURSES` (index.html), made by `tools/tracks/make.py` from OSM `highway=raceway`. Named after the place, not the circuit (circuit names and logos are brands); corner names are not shown. Never change a course under the same id.
- `raceway` roads: sealed car circuits only (`raceTags`), no traffic, lamps, pavements, GPS or jobs on them; kerbs from `raceKerbs`; long ways are cut into 220-380 m pieces (`raceCut`), because a road belongs to the map square of its middle. Where a track passes under a track bridge the ground is lowered (`buildDips`, Suzuka).
- Course maps: `assets/courses` (913 squares, 55 MB, 15.6 MB compressed; one visit loads about 0.3 to 4 MB), made by `tools/tracks/map.py`. New course: add it, run the script, commit. The worker uses them on race visits only (`COURSES`, `courseGet`), then the shared tile cache, then OSM. Not from our side yet: height tiles (AWS open data).
- Loading: `evPlan` lists every square on and beside the course (200 m, 90 m for courses over 9 km), `evLoad` builds them all and keeps them until the visit ends. No start, solo or online, before `EV.ready`. Test (software rendering): 22 to 94 s.
- Checkpoint bug (New York, 14 of 25): while the map was still loading, the time trial skipped its whole step, also the checkpoint test, so a gate crossed in that moment was lost. Then nothing said so, and the turn sign pointed at the finish line. Now it counts; a missed one is reported (`ttMissed`) and R goes back (`ttBack`).
- Tests: scripted lap with the real car physics on all 16 courses, every checkpoint counted. Not tested: real phones, two real players on the new tracks.
- Way in races (Matej 2026-12-29): arrow in the arch = straight line to the next checkpoint (`ttArchPut`, `to`). Turn sign: `ttTurns` finds every bend of 32 degrees or more from the course line, because tracks have no corner points; all race types go through `ttStart`.

## Km per day (Matej 2026-12-24)
Matej: statistics for each day, own km as a bar and each explorer on top in another colour.
- [x] Career → Driver → Km per day (`renderDays`), 7 or 30 days with paging. Colours `KM_COL` are fixed per driver and checked for colour blindness on the window colour.
- [x] Data: `career.days[day] = { m: {device: km}, x: {explorer: km} }`, day of the player's own clock, last 366 days, higher number per entry wins in a merge (`mergeOdo`).
- [x] Explorer km go to the days he really drove: `career.idle.brk` keeps the breaks not paid yet, `dayAddDrive` splits at midnight.
- Race visits do not count, same as mileage. Nothing before this version can be shown per day.

## Mileage per car and explorer (Matej 2026-12-24)
Matej: mileage for each car, so the player can track the km with each one; explorers show theirs individually.
- [x] Cars: `career.odo[car][device]` km, `carKm(id)` = sum over the devices. Every device counts only its own number (`wd-odo-dev-v1`, device only, new when there is no career on the device), so `mergeOdo` in cloud.js takes the higher one per device: nothing lost, nothing doubled.
- [x] Explorers: `career.idle.odo[n]`, `explorerKm(n)`, higher one wins in a merge (a break is paid once).
- [x] Older saves: with one car (or no crew) all km go to it; else counters start at 0 and the rest is `career.odo0`, shown as a note. Race visits do not count, same as the total distance.
- [x] Shown: Career → Garage → Cars, main screen, Career → Drive → Explorers, explorer report.
- Test: `node cloud/firebase/test-mileage.cjs` (merge rules, no emulator needed).

## Travel tickets and explorer orders (Matej 2026-12-23)
Matej: jobs or exploration choosable per explorer, exploration by default; around the homes by default, or sent to a chosen place for 1 of the 3 tickets; Open Road removed and its tickets moved into the main game; tickets also from cards; with 3 or more they only stash and no new one comes.
- [x] Open Road mode removed (`gameMode` is `'open'` only in memory during a race visit).
- [x] Tickets: one stash. +1 every 8 h only while below 3, the clock stands still at 3 or more. Card tickets are added on top without a limit. Old card tickets move over once (`orMigrate`).
- [x] "Travel anywhere" (main menu, garage list, inventory): 1 ticket, any real street in the world, everything counts there. Nothing is spent until a real street is found; the sea is refused.
- [x] Golden ticket: 24 h of free travel and free sending of explorers.
- [x] Career → Drive → Explorers: per explorer Explore / Jobs and the place: home garage or another garage (free), or anywhere (1 ticket). He stays there until he gets a new order. Orders apply from the next break.
- [x] Explorers in different places run in one simulation (`idleGroups`), and the report shows place and jobs of each one.
- [x] Job order: he only does jobs and waits parked between them, 25/20/16/13/10 min by level, 50-90 % of the player's pay, about 9-17 jobs per 8 h.
- Measured, one run, 8 h, level 5 on jobs, level 3 sent to another city, level 1 at a second garage: 148 km, 577 streets, 12,626 XP, €1,915 income, €447 costs, 14 jobs.
- Saves: orders in `career.idle.orders`; tickets in `wd-openroad-v1` `{v:1, uses:[ms], adds:[ms]}`, merge = union of both, so two devices cannot farm tickets.
- Hooks: `__WD_GM('tickets', n)`, `__WD_GM('use')`, `__WD_PICK_PIN(lat, lon)`, `__WD_IDLE('crew', [5,3,1])`.
- [x] Explorer XP halved (Matej 2026-12-24), because a ticket puts them on fresh ground every time and their XP no longer drops off after some days. `IDLE_XP` = 0.5 on everything they earn (streets, map cells, jobs); money is unchanged. XP numbers measured before this date are twice today's.
- [x] **Faster explorers that move on** (Matej 2026-12-24: "explorer drive quite slow at best rate. Rethink it with the skill and make it more worth having explorers"; he picked concept A of two).
  - Level 1-5: 14/20/26/33/40 km/h (was 8-16), range 1.5/1.9/2.3/2.7/3 km (was 1.2-2), crashes 2.5/1.5/0.9/0.5/0.2 per 10 km, 15 min each (was 20), fuel use 100/85/70/60/50 % (`idleThrift`). `IDLE_XP` 0.5 → 0.25, so a night pays about 10-20 % more XP than before, not 2-3 times.
  - Main finding of the simulation: the old explorers had found nearly everything within range after 1-2 nights and then did nothing. Now `career.idle.moves[place]` counts finished areas and `idleArea` puts the next one on a hexagonal spiral. It counts up when somebody ran out of streets and together they used at most 75 % of their time; under 10 % the next area is tried at once (up to 3 more, also over water). Job orders stay at the place.
  - Range stays at 3 km because of the download: the OSM fallback for a dense centre is already about 28 requests.
  - Simulated, average of Salzburg and Vienna's city centre, 8 h, before → after: level 5 100 → 270 km, 276 → 638 streets, €474 → €1,329 after costs, 3,080 → 3,740 XP. Levels 5/3/1 for a week: 660 → 4,680 streets, 7,400 → 27,800 XP (before, they ran dry).
  - `idleRoute` may ignore one-way rules when a job explorer is trapped behind them.
- [x] **One skill for the explorers** (Matej 2026-12-29: "Idle explorer and explorer skill trees could be combined to one"). Read as: Idle explorer, Explorer crew and Explorer jobs become one stop, "Idle explorers", at the end of the Explorer road (0-16 points). `IDLE_PARTS` lists its parts, `skOpen` says which one takes a point now, `crewHtml` draws the list. The ids in `career.skills` (`idle`, `crew`, `idle2`, `idle3`, `gigs`) are unchanged, so nothing had to be converted in saves or the cloud.

## Legal / IP readiness (Matej 2026-12-16, planning only, no code yet)
Why: ODbL lets us use OSM data, and wrong OSM facts are not our liability, but trademarks are different. A brand owner sends a cease & desist to the game, not to the OSM volunteer; "fix it on OSM" does not stop that, and an OSM edit can take days. Industry practice (MSFS, truck sims, Pokémon GO): fictionalise commercial POIs, license prominent brands, and remove on complaint.
- [ ] POI filter layer: keep generic/public POIs (parks, nature, public buildings, infrastructure, generic categories); swap commercial shop/restaurant brand names and logos for generic storefronts ("Coffee", "Burger", "Market") or procedural fictional names. Note: today `shopLook` shows real names on signs and real chain colours (BILLA, SPAR …), so this changes current behaviour.
- [ ] Blocklist / replacement list for flagged names (by OSM id and by brand/name), applied at load, editable without a game release.
- [ ] Takedown workflow: contact address in the game (About) and on the website; on a complaint, add the name to the list and deploy the same day, no waiting for an OSM edit. Keep a short log of requests.
- [ ] Fictional cars only, see docs/design-style.md (IP rules). Real cars only with an official licence.
- [ ] Before a commercial launch: short check with an IP lawyer.

## Car asset pipeline (Matej 2026-12-16, planning only, nothing generated yet)
Full plan: `docs/car-pipeline.md` (stages, IP checklist, per-car change list, rig spec, stats, repaint, choices for Matej).
- [x] Pipeline written down: 1 reference sheet → 2 IP sanitising → 3 3D generation + Blender clean-up → 4 standard rig → 5 stats → 6 repaint
- [x] Per-car IP list for the 19 sheets in project files `car-references/` (A1, A2 OK, A3 minor; A4–Q7 single-frame grille + Audi lights; BMW 7/X3/X5/X7 kidney grille + air breathers + Hofmeister kink; BMW 2/3/4/5/X1 came out Audi-styled → regenerate)
- [x] (settled by the 16 Orvan cars, 1.38) Matej: answer the choices at the end of car-pipeline.md (3D route, GPU, regenerate vs edit, first garage, maker names, damage depth, textures, paint, NPCs)
- [ ] Update the car prompt in docs/design-style.md: class + real size only, never a real model name; pick grille/lamp shapes from the safe list
- [x] (replaced by the Orvan range, 1.38; still open: Matej's sign-off of the 16 designs, see `ip-review.md` in the project files) Regenerate/clean the 13 flagged sheets
- [x] (not needed: the cars are modelled in Blender) Try TRELLIS.2 (MIT) on 1–2 clean sheets vs. a manual Blender model; compare time and look (Hunyuan3D ruled out: licence excludes the EU)
- [ ] Write the rig validator (node names, nose −Z, real size, tri budget, materials, ≤300 KB meshopt GLB)
- [x] Game: GLB car loader by node name (`loadCarModel`, `buildModelCar`, 2026-12-23); the old `buildSupercar` still has its own wheel positions
- [x] Game: brake lights, tail lights and headlight strips switched by the drive state (`carLights`)
- [ ] Game: reverse lights and indicators
- [x] Game: one car table (`CAR_SPECS`, 1.38), figures in the car picker
- [x] Game: repaint at every mechanic, saved with the career (Paint & style, 1.51)
- [x] (tested 2026-12-23 in the cloud, result in car-pipeline.md: 400 polygons is too few for a car) Low-poly fast route (Matej 2026-12-17): picture → InstantMesh locally → `.glb` → Trimesh decimation to ~400 polygons (cars and buildings). **Closed by Matej 2026-12-24: not used. Buildings were not tested separately, he expects the same result as with the car.** Details in car-pipeline.md "Low-poly fast route"
- [ ] Damage on `part_*` meshes (dents first, detachable parts later)
- [ ] Before a commercial launch: IP lawyer reviews the whole garage

## Cloud saves + shared tile cache (built 2026-12-16, waiting for Matej's Firebase + Cloudflare accounts)
Full notes and setup steps: docs/cloud-saves.md, cloud/tile-cache/README.md.
- [x] Google sign-in (Firebase Auth, popup; redirect fallback when the popup is blocked) in a menu box; `cloud.js` + `config.js` (public values only)
- [x] Cloud saves synced across devices (Firestore): career (more total XP wins on a real conflict), fog OR (sharded 16×16 blocks), streets/districts union with max progress, garages union, Open Road token-use log union (no token farming on two devices), continue spot newest
- [x] Offline / signed out / no config = game unchanged; boot waits max ~4 s for the cloud copy; live sync every 90 s and on tab hide; "Reset career" wipes the cloud copy too
- [x] Tested with the Firebase emulator: 2 devices with separate guest progress, merge, live sync both ways, offline boot, wipe (cloud/firebase/test-cloud-saves.mjs)
- [x] Tile cache Worker (cloud/tile-cache): world-fixed zoom-16 squares in D1 (free, no card), miss = 1 Overpass call, partial answers never stored, stale served + background refresh after 21 days, "map fixed" refresh endpoint, query-hash check (409 → game skips cache), ODbL attribution + Overpass User-Agent
- [x] Game: stream worker asks the cache first (3 squares in flight, merge per block, trimmed to the block), any failure → Overpass as before; `?tilecache=<url>|off`; hook `__WD_TILECACHE()`
- [x] Firebase project world-drive-8340c created by Matej (Google sign-in, matkaa94.github.io authorized, Firestore + rules); web config in config.js, sign-in live (2026-12-16)
- [x] Guest mode (Matej 2026-12-16, changed the same day): guests keep progress on their own device only; Google sign-in adds the same progress on all devices; sign-out uploads then clears the device
- [x] Sign-in via Google Identity Services button + Firebase signInWithCredential (Firebase popup failed on Chrome Android); needs github.io in the OAuth client's JavaScript origins
- [x] Cloudflare worker live (2026-12-16): https://world-drive-tiles.world-drive.workers.dev, D1 world-drive-tiles (EEUR), switched on in config.js. Live test: Overpass gives Cloudflare nothing usable (overpass-api.de fails fast, mirrors time out), so misses come from the OSM API 0.6 map call (stored as XML, ~250 KB gzip per dense square, 1–2.5 s); hits ~0.6 s. Vienna Museumsquartier 2nd start: 16/16 squares from the cache
- [x] Matej 2026-12-16: home garage was in the wrong place after syncing → garages merge keeps the oldest home; Career → Garage tab has "Move home garage here" (stopped on a street, ≥300 m from other garages, free; syncs via newer t)
- [ ] Later: R2 for more tile storage (needs a card on file), anti-cheat checks for money/XP

## Shared OSM tile cache (Matej 2026-12-16, planning; first version built, see above)
Idea: a free serverless proxy between the game and Overpass. The game asks the proxy for tile X,Y; on a hit it returns the stored tile at once, on a miss it fetches Overpass once, stores the result for every later player and returns it. Wins: each tile is fetched once for all players (no Overpass rate-limit bans even if 1,000 players enter the same new area), no CORS problems (server-to-server), faster loads, and over time the visited world is archived and the game depends less on public APIs.
- [x] Compute: Cloudflare Worker (free tier 100k requests/day, runs at the edge near the player).
- [x] Storage: Cloudflare D1 (index + gzipped tiles as base64; R2 optional later, it needs a card) to stay free and on one platform. Firebase stays the backend for accounts/saves; no Supabase needed for this.
- [x] (zoom-16 slippy squares, query hash in the key) Tile key must be world-fixed: today's IndexedDB key (`OSM_CACHE_DB = 'wd-osm-v2'`, key `p8:<origin lat,lon>:<chunkKey>`) depends on the player's ORIGIN, so it can't be shared. Use an absolute grid (e.g. lat/lon or z-tile based 200 m cells) + a format version; reuse the existing tile payload format (what `splitIntoTiles`/the worker already produce) so the client change is small.
- [x] Refresh/expiry (21 days, background refresh, POST /v1/refresh): store fetch time per tile; serve cached but refetch in the background after N days (e.g. 7–30, busier areas sooner) and on a "map fixed" signal, so players' OSM edits show up. Bump the format version to invalidate everything when the parser changes.
- [x] Licence: cached data is ODbL. Keep "© OpenStreetMap contributors" attribution in game + site; the tile database is a derivative database, so share-alike applies if it is made public; follow Overpass usage policy (User-Agent, no hammering).
- [x] Fallback: if the proxy is down or over its quota, the game keeps going straight to Overpass/OSM API as today.
- [x] (tested 2026-12-21, small pieces stay, see "Map tile size test") Test other OSM fetch tile sizes (Matej 2026-12-16: "maybe 1 call for 1×1 km is faster than many 200×200 m tiles"): compare one 1×1 km request against 25 × 200 m tiles and a middle size (e.g. 400–500 m), measuring total load time, time until the first tile around the car is drivable, request count, payload size and Overpass timeout/429 risk. Earlier note (top of this file): a 1000 m Overpass request was 1.43 MB / ~38 s, so a big tile likely needs the shared cache (served in one go) or splitting into 200 m game tiles after one fetch. Decide the size together with the shared cache's world-fixed grid.

## Tooling: multi-AI workspace (Matej 2026-12-16, planning only)
Later the work may move to a self-hosted workspace where several AIs (Claude, others) share chats, project files and tools. Candidates, all open source and self-hostable (check licence and hosting cost before choosing):
- [ ] **LibreChat** (main candidate): one chat UI for many providers (Anthropic, OpenAI, Google, local models), agents, MCP tools, file uploads, multi-user.
- [ ] **Open WebUI**: polished UI, strongest for local models (Ollama) plus OpenAI-compatible APIs; licence has a branding clause since 2025.
- [ ] **AnythingLLM**: workspaces with shared documents (RAG) and agents, desktop or Docker; good if the main need is "all AIs read the same docs".
- [ ] Others to glance at: LobeChat (LobeHub), Jan (local-first desktop).
- [ ] Decide: where it runs (own PC, small VPS), which AIs, and how it reaches the repo (GitHub) and these docs (docs/*.md stay the shared source of truth).

## For you to look at

_From the first days (before 2026-12-14), kept as history: most of it has been rebuilt since._

1. **Prefab typed buildings at spawn** — Ringstraße, Vienna city centre. Police, church, shops, lamps. Waiting on your look.
2. **Leisure OSM** — parks, playgrounds, grass, benches, trees on OSM polygons. Waiting on your look.
3. **Sidewalks, cycleway, footway, parking** — OSM lots and verge ribbons off the carriageway. Waiting on your look.

**Residential house kits** — 7 meshes on OSM footprints, hashed colours when OSM has none. Waiting on your look.
**NPC motion** — wrap at path ends, no reverse. Waiting on your look.
**OSM fill over satellite** — yards as OSM grass. Waiting on your look.
**Walkway height / N on rim / bigger 4-face lights.** Waiting on your look.

**Worldwide spawn look** — kits + OSM fill + implied sidewalks in every streamed chunk. Waiting on your look.
**NPC hop / speed-limit pace / impulse hits / tree colliders.** Waiting on your look.
5. **Real sun** — az/el from time and lat/lon; toggle off → pick time. Waiting on your look.
6. **Real weather** — Open-Meteo; toggle off → pick clear/rain/snow/fog. Waiting on your look.

**House-kit window scale** — oversized black windows fixed (cd63deb). Waiting on your look.

**Circular phone D-pad / buildings off road / lamps face street / HUD district+coords / lookahead.** Waiting on your look.

**OSM 9/9 other cities / hitch-free stream.** Waiting on your look.

**NPC rails + street-clear kits (PR #10, `229093c`).** Cause: kit AABB vs nearest-road only at corners; NPC F/B was player hitVx snap-back. Waiting on your look.

**Lag + junction lights (PR #11, `5450856`).** Road grid + clip cache + Live NPC cap + terrain create skip; N–S vs E–W lights, yield, slot, no U-turn when the junction is connected. Waiting on your look.

## Claude pass (2026-12-14) — perf, buildings, streaming, traffic

Branch `claude/project-thread-y7qae6`. Measured with headless Chrome (software GPU, so compare relative numbers).

- **Buildings = real OSM footprints.** New `bldArrays` mesher (shared by main thread and stream worker via `toString`): walls + roofs as 2 draw calls per chunk with vertex colours. Pitched roofs only where OSM tags `roof:shape`, fitted to the oriented bounding box, and only on near-rectangular footprints. Each building is draped by its lowest ground point (roofs stay level on slopes). Windows at 3.2 m storeys; lit at night via `emissiveMap`.
- **Residential kit swap off by default** (`window.__WD_KITS_EVERY = false`). It replaced OSM houses with axis-aligned kits (wrong rotation/height, cap 140/chunk) and caused the road-clip hacks. Prefab kits at spawn now show only their name board.
- **No more footprint clipping.** `clipBuildingRowW` vertex pushing (worker, ~66 s for the 9 spawn tiles) is gone. Car collision is circle-vs-exact-footprint (`collideKinematic`), skipped on the carriageway (building passages).
- **Removed `meshSpawnYards`** (invented AABB grass, ~120 ms/tile on the main thread).
- **Rendering:** Medium renders directly (no SSAO/composer; keeps MSAA). SSAO + bloom only on High. Traffic lights/signs baked per chunk into one mesh per material; 6 shared lamp materials, one repaint per frame.
- **NPC traffic rewritten:** lane graph from shared OSM nodes (`tgBuild`), Bézier turns, IDM car-following, curve slowdown, lights/STOP/give-way at real junctions, junction box + exit-room checks, instanced car meshes. `gameClock` drives lights and NPC timers. Debug: `__WD_TG()`, `__WD_TRAFFIC_STEP(n, dt)`, `__WD_PROF(reset)`.
- Numbers (same drive, software GPU): worst frame 1347 → ~330–470 ms, p95 1180 → ~290 ms, mesh-job backlog ~630 → ~70.

Follow-up (same day):
- **Streaming:** worker fetches one Overpass request per 3×3-tile block (600 m), max 2 in flight, 0.9 s apart; empty tiles remembered; blocks never re-requested; tiles cached in IndexedDB. Lookahead = 1 km box + speed-scaled cone (500–1500 m) + next 1.5 km of the GPS route. GPS destination → OSRM route → corridor prefetch. Start area 5×5 tiles (1×1 km), loading waits for their meshes. Mesh jobs nearest-tile-first.
- **Courtyard buildings:** `relation["building"]["type"="multipolygon"]` fetched; `mpRings` joins member ways; inner rings go to `data.bh` and become courtyard walls + a roof with holes (`bldBridgeHoles`). The embedded Vienna snapshot has no relations, so this only shows on live-streamed tiles.
- **Main-thread cost:** `vergeXZ` snaps to the kerb (was 96 probes), `nearestRoadIn` uses the road grid, terrain lookups are allocation-free.
- **Test build:** GitHub Pages workflow deploys `main` and `claude/**` pushes → https://matkaa94.github.io/world-drive/

Still open: re-snapshot Vienna with courtyards; shadow map every frame.

### Claude pass, round 2 (2026-12-14)
- **Seamless streaming:** background prefetch ring (~1.1 km + up to 2.7 km ahead), needed tiles jump the network queue, tiles the worker already holds skip IndexedDB (was a 39 s stall), fog hides unbuilt edges, Overpass mirror failover with cooldown.
- **Late terrain:** chunks are re-draped when height tiles arrive (fixes world floating above the car and floating trees/benches).
- **Tagged buildings:** OSM POIs (shop, amenity, place_of_worship …) are matched to their building in `poiMatch`: small box-like → kit scaled to footprint/height, landmarks (police, church …) → real footprint in kit colours + details, shops in big blocks → shopfront. One police station has no OSM outline → kit on its lot.
- **Ground:** satellite drape removed; OSM green areas (parks, gardens, pitches, meadows, forest, cemeteries, relations) ear-clipped.
- **Sidewalks:** raised 16 cm, paving texture, kerb faces, cut at junctions.
- **Audio:** engine with 5-speed gearbox, intake, road/wind, brake squeal, handbrake ratchet + skid.
- **M** = big see-through map while driving, **G** = destination map; **drag** to look around the car.
- Open: the old embedded snapshot predates the new green/POI tags (spawn area lawns missing until it is re-made).

### Claude pass, round 3 (2026-12-14)
- **Terrain first**: a chunk stays hidden until the Terrarium tiles under its corners are loaded (or failed twice), then drapes and shows (`terrainReadyFor`, `finishChunk`, `pumpTerrainWait`). `refreshAllTerrain` rebuilds every terrain chunk (distant hills were flat → floating far trees).
- **Partial Overpass answers** (`remark` with timeout/runtime error, HTTP 200) are failures now; query has `[timeout:40][maxsize:…]`.
- **Live OSM replaces the snapshot**: worker posts `upgrade` for snapshot tiles once the live block arrives; the old tile stays on screen until the new one is shown (`keepPrev`, `dropChunkRoads`). Police station / shops / grass get their real OSM size and tags once live data loads.
- **Posts off the carriageway**: `vergeXZ` checks every nearby drive segment (`carriageGap`), flips side or slides along the road; no clear spot → skipped. OSM lamp nodes on a road are moved too. the test district: 141/322 → 0.
- **Big map (M)**: N chip on the map edge + compass (`drawBigMapNorth`).
- **Sky** (`skyMat`): real sun disc/halo at the solar position, fbm clouds from real `cloud_cover`, stars, grey overcast; horizon == fog colour. No tone mapping in the sky shader on purpose (three.js applies fog after tone mapping). Old blob clouds removed.
- **Weather**: Open-Meteo `snow_depth`, `temperature_2m`, last 3 h precipitation. `patchWxMaterial` (onBeforeCompile on lit materials, patched lazily only once weather needs it): wet = darker + glossy up-facing surfaces; snow = white up-facing surfaces scaled by snow depth; `wxRoad` materials get slush. Cars excluded (`userData.noWx`). Rain streaks / round snowflakes. Debug: `__WD_WX()`, `__WD_WX_SET({...})`, `__WD_SKY()`, `__WD_VERGE()`, `__WD_SUNDIR()`.
- Dry asphalt is matte now (was roughness 0.28 + metalness 0.22, always looked wet/black).
- `/api/mapillary` is not called again after a 404 (GitHub Pages has no proxy).
- Not verified against the real world from the cloud session (Overpass / OSM / Open-Meteo blocked there). Use the "world-drive" environment (those hosts allowed) for real-world checks.

### Claude pass, round 4 (2026-12-14) — real-world check
Checked with live OSM (OSM API; Overpass was down) in the test district, the next district, Neubau, Innere Stadt, Wienerwald and the Reichsbrücke.
- **OSM API fallback** keeps relations (multipolygon buildings, park relations, turn restrictions), ids and way node ids; dense boxes split on HTTP 400. Shared parser `osmXmlToJson` (main + worker).
- **POI landmarks** restyle a whole block only when it is their own / civic (`row._civ`) or ≤ 1 500 m²; police in a council block gets a shopfront.
- **Ground** colour per terrain vertex from OSM building coverage (`urbanAt`, 50 m cells).
- **Density** `densityAround` → car target, weighted respawn, pedestrians (`updatePeds`), pigeons. `__WD_DENSITY()`.
- **Continue driving**: `wd-last-spot-v1` in localStorage (session origin + x/z/heading) → same origin so IndexedDB tiles match.
- **Birds** `updateBirds`, `__WD_BIRDS()`.
- **Start picker** `snapToStreet` (OSM API) + `flipPlaceCar`; spawn keeps the picked direction.
- **Water**: `isWaterArea`, water relations completed via `relation/<id>/full` (`completeWater`), per-tile `clipRect`/`tileWater`, stream/canal ribbons, new water shader (Fresnel sky, sun glint, fog).
- **Bridges**: `row._br` → `b_*` parts (deck, rails, piers), `bridgeDeckAt`/`surfaceY` for car/NPC/pedestrians.
- **Floating fix** in `redrapeLoose`; audit with `__WD_FLOAT_AUDIT()`.

### Claude pass, round 5 (2026-12-14) — arcade handling + crashes
Original arcade model in `updateDrive` (no third-party code). State: signed speed, heading, slip angle `drive.beta`, yaw rate `drive.yawRate`, `drive.drift`. Tuning in `ARC`.
- Grip mode: bicycle-model yaw capped by lateral grip (`ARC.aLat` 11.5 m/s² × `gripScale()` for wet/snow), slip decays fast.
- Drift: handbrake at > 32 km/h with steering (or a short brake stab, then gas, while turning hard at > 60 km/h) → yaw kick; steering sets yaw directly, velocity swings toward the nose (`driftK`, slower with throttle), throttle keeps speed. Exit by straightening or counter-steering.
- Measured (60 Hz sim, no collisions): 0–100 4.7 s, top ~235–250 km/h, 100–0 in 31 m, 1.1 g grip, handbrake drift at 100 km/h holds 30° at constant speed, 140° hairpin in 3 s, exit 0.4–0.7 s, low-speed turning radius 5 m.
- Camera: follows the car by offset (no speed lag), swings toward the travel direction while sliding, FOV up to ~80° at top speed, shake on impacts / at high speed.
- Crashes: `crashImpact(dv)` from wall/tree/NPC velocity change → shake, `audioCrash`, damage (`dmg.v`), `dentCar` (vertex dents on a cloned geometry, capped), `updateSmoke` > 45 %, power/top-speed loss. Repair: stop at a fuel station (`nearFuelStation`, `updateRepair`).
- Tyre marks: one ribbon mesh (`updateSkidMarks`, see "Drift smoke and tyre marks").
- Debug: `__WD_STEP(n, dt)`, `__WD_DMG()`, `__WD_CRASH(dv, dvx, dvz)`, `__WD_REPAIR()`, `__WD_SKID()`, `__WD_FUEL_NEAR()`.

### Claude pass, round 6 (2026-12-14)
- Pedestrians: colours stored per person (`p.col`), slot owner check in `updatePeds`; dodge offset `p.ox/p.oz`.
- Fuel: `isFuel` no longer includes `amenity=charging_station` (now `pf` kind `ev`, drawn as a kerb post); worker dedupe of fuel lots within 35 m; `meshFuelStations.seen` stops tile-edge duplicates; spawn Overpass fuel fetch removed. Fuel, chargers and repair shops come from OSM.
- Services: `collectServices`, `nearestService`, `ensureServiceNear` (roadside garage), `drawMinimapServices`, `syncDriveMapServices`. Debug `__WD_SERVICES()`, `__WD_SERVICE_FORCE()`.
- Poles: `addPole` + 40 m cell index (`polesNear`), `knockPole` / `updateFallingPoles`. Debug `__WD_POLES()`, `__WD_POLE_NEAR()`.
- Cars: `CAR_SPECS`, `carChoice` (localStorage `wd-car`), `applyCarChoice`, `buildSupercar` (lofted hull). Damage setting `settings.damage` (localStorage `wd-damage`).
- Night shadows: headlight spot 0 casts (1024², 50 m); `lampSpots` (512², downward) for the nearest lamps.

### Claude pass (2026-12-15) — resource use, perf overlay, cleanup

Measured headless (Vienna start, driving, swiftshader so FPS is meaningless; real-device numbers needed from Matej):

| | Before | After |
|---|---|---|
| Download per session | 13.1 MB | **7.8 MB** |
| index.html | 1.69 MB | **0.85 MB** |
| Kenney/Quaternius GLBs | 6.4 MB | **1.4 MB** (meshopt, same geometry) |
| GPU texture memory (estimate) | 76 MB (57 copies of the same colormaps) | **46 MB** (shared) |
| JS heap while driving (after GC) | 40 MB | 41 MB |
| Draw calls / triangles per frame | ~460 / 370k (shadow frames ~680 / 790k) | same |
| JS per frame | stream/mesh 8 ms (bursty), physics+HUD 3 ms, traffic+peds 1.6 ms | same |

- [x] Performance overlay: Settings → "Show performance while playing" (or F3). Shows FPS, 1% low, worst frame, frame/game/logic/draw ms, game-thread CPU %, JS RAM, GPU memory estimate, draw calls, triangles, tiles, cars, downloaded MB, resolution. Saved in `wd-perf-hud`. Hook `__WD_PERF_STATS()`.
- [x] FPS counter bug: it used the physics dt (capped at 50 ms), so it never showed below 20 FPS. Now real frame time.
- [x] Mapillary removed (code + `api/mapillary.js`).
- [x] Vienna snapshot moved out of index.html to a file, and removed completely on 2026-12-23: the start area is live OSM like everywhere else.
- [x] Kit loading fully parallel; kit textures shared per image URL.
- [x] Unused files removed: ambientCG textures, Poly Pizza clouds, 10 unused Kenney GLBs, dead cloud-loading loop.
- [ ] Next perf candidates: shadow pass doubles draw calls (~+220 calls, +420k tris) — cull shadow casters by distance; 1024×192 canvas sign textures (~1 MB each); merge per-tile static meshes further; phones: auto-lower pixel ratio when FPS < 30.

### Asset packs added (2026-12-15, Matej picked "all except your own")

- [x] **KayKit City Builder Bits** (CC0): 5 cars added to the NPC mix (`NPC_TYPES` entries with `src: 'assets/kaykit/'`, ~29% of traffic); 8 buildings join the prefab pool; ~1/3 of street lights are KayKit; new `placeStreetFurniture` puts benches, bins, bushes and hydrants on the pavement every ~38 m (cap 8/16/28 per tile by graphics).
- [x] ~~Quaternius Downtown City MegaKit~~ — removed again (Matej: no Quaternius packs; the old Quaternius trees stay because they fit).
- [x] Building pool is now Kenney + KayKit + Kenney Modular, picked at random (stable per position) among the 5 best shape fits (`kitPool`, `pickPrefabKit`). Old Kenney buildings stay.
- [x] Random colour when none is given: OSM buildings without `building:colour`/material get a stable random facade colour from a Vienna-like palette (`varyWallColours` in the stream worker); KayKit buildings get 1 of 5 hue variants of their atlas (`makeKayVariants`); Kenney keeps its 3 paint schemes.
- [x] Kenney kits uploaded by Matej (round 2): skyscrapers for tall footprints (h ≥ 24 m), 20 industrial halls (half of the car workshops), curved street lamps (one style per ~60 m cell), site containers at construction sites, rare tractor in traffic, ~~roadside billboards on main roads with own made-up ads~~ (removed 2026-12-16, Matej), Modular Buildings (7 sample buildings + 2 paint variants), Kenney tall tree + tall pine in the tree mix.
- [x] **Moving trams** on OSM railway=tram (`updateTrams`, `TRAM`): 3 stretched Kenney tram bodies (~29 m, 2.4 m wide, red livery), follow chained rail pieces, brake for the player/NPCs/other trams, solid for the player (`collideTrams`). Max 3 within ~420 m. Known gap: NPC cars do not yet yield to trams. Hooks `__WD_TRAMS`, `__WD_TRAM_HERE(ahead)`.
- [x] **Surface textures** (CC0): road asphalt = ambientCG Road012A (Matej), parking/footway asphalt = Poly Haven asphalt_04, paving/concrete/grass/plaster (ambientCG, Matej's downloads) as world-space detail maps (`addSurfaceDetail`): fine grain + 6× larger patches, fades out after ~110–360 m. Road007 not used: lane lines are drawn by the game from OSM lanes (`mats.mark`), a texture with painted lines would not match them. Hook `__WD_DETAILK(k)` to test strength.
- [x] **Lag spikes (Matej: laggy when a lot happens)**: `treeBlocked` copied the whole road index per tree candidate (O(n²), up to 13 ms per tree, 60 ms per tile) → cached road bounding boxes (`roadRowBox`), 9× faster; `meshOsmExtras` split into two mesh jobs (30 → 13 ms worst); new tiles compile their shaders with `renderer.compileAsync` before they are shown (no first-draw compile stall). Remaining biggest job: `finishChunk` (drape + terrain, ~15–19 ms headless).
- [x] **Donate button** (Matej 2026-12-15): marked done by Matej 2026-12-16; Matej will add the wallet / donation link himself later.

### Visitor counter (2026-12-15)
- Added GoatCounter (free, cookieless, no personal data) to `index.html`. It only counts on the github.io play link, not local tests.
- Dashboard: https://world-drive.goatcounter.com (Matej creates the free account with site code `world-drive`; if that code is taken, change `GC_CODE` in `index.html`).
- Shows unique visitors per day, pages, browsers/devices, screen sizes and countries. Counts start from the day it went live.

## Idea: player accounts, home garage, world growth (Matej 2026-12-14, planning only)
- **Account**: sign in (e.g. a magic-link email or Google via a small backend such as Supabase/Firebase, free tier). Until signed in, a local guest profile in IndexedDB that can be upgraded to an account later.
- **Profile data** (one row per player): id, name, home `{lat, lon, heading}`, garages `[{lat, lon, name, boughtAt}]`, money, XP/level, unlocked radius, cars + damage, discovered tiles (bitset per z15 tile), settings. Saved on pause/exit and every ~30 s; offline changes queued and merged by `updatedAt`.
- **Home garage**: the first start pin becomes the player's garage (Kenney `building-garage` model placed on the nearest free lot next to the snapped street). "Return home" in the pause menu; respawn there after a wreck. Repairs at the garage are free.
- **More garages**: bought with money (price by distance from home and by city density). Each one is a fast-travel point (map: click garage → load tiles around it → spawn on its street).
- **World growth**: level 1 = 1×1 km around home, each milestone doubles the side (2×2, 4×4 …) or adds a ring; outside it the map is greyed and the road ends in a soft barrier/fog. Garages unlock their own 1×1 km bubble. Fits the tile streaming: only tiles inside unlocked areas are requested.
- **Anti-cheat later**: server checks money/XP deltas (km driven vs time), needed for the eSport mode.

## Now

_Status 2026-12-24: this list is from 2026-12-14. Live by now: arcade physics, crash feel, XP and money, skill tree, 7 (except real phone GPS), 9, 11, 17, street name on the HUD (18). Dropped: 12. Everything still open is on docs/roadmap.md._

- **Arcade driving physics (NFS Most Wanted feel)** — first version live (round 5); tune by Matej's feel. Matej's focus (2026-12-14). Crisp steering, strong sense of speed, handbrake starts a controlled drift that holds and recovers easily, not a slow sim. Measured: 0–100 time, top speed, turn radius, drift angle hold. References only (check licences, never run their code): DrivePhysicsLab, icurtis1/raycast-vehicle, spacejack/carphysics2d.
- **Crash feel** — hitting buildings and NPC cars: speed loss, screen shake, visible damage (dents/scratches), damage points that need repair.

## Next

- **60 FPS** — game loop + LOD while OSM chunks load (now ~20 FPS on software GPU; measure on a real GPU). Shadow map every frame, mesh-job hitches (item 19).
- **XP and money** — per km driven, new streets/regions/cities discovered (merges items 7 + 8), drifts/stunts, delivery/courier jobs.
- **Distance / discovery multiplier** — the further from big cities, the more XP per km; offroad requirements in rural areas. Uses the OSM density (`urbanAt`, already live for traffic, pedestrians, birds).
- **Events by density** — cities: many jobs and more accident risk; countryside: long empty stretches.
- **Skill tree (3 branches)** — Explorer: fuel efficiency, offroad tyres, radar range, fast-travel points. Racer: turbo start, drift master (more grip while drifting), nitro on motorways. Tycoon: repair discounts, better transport jobs, several garages worldwide.

## Later

- **Race lists** — open races on fixed tracks with your own tuned car and all upgrades; **fair-play / eSport mode**: same stock car for everyone, pure skill, unlocked at a player level. (Extends items 9 + 10.)

7. **Dust / discovery** — undust streets you have driven; fill the block when every surrounding street is done. ~~Progress for world / Vienna / district~~ (live 2026-12-16, see *Districts*). Still open: record **real phone GPS** routes next to in-game routes.
8. **XP and pickups** — XP per new street; world objects you collect by driving over them.
9. **Cars, upgrades** — more vehicles and upgrades (handling itself moved to *Now*).
10. **Races vs players** — time trial first, then 8-car collision races. After multiplayer exists.
11. **Multiplayer** — shared world, other drivers visible.
    - [x] Matej 2026-12-21: built (live.js, Firebase Realtime Database): nearby players drive on your streets as ghost cars with name tags + cyan minimap/M map dots; main menu shows how many are online and where they drive. Waits on Matej switching on Realtime Database + Anonymous sign-in (docs/cloud-saves.md §3).
    - [x] (live since 1.26, `live.js`; still open: Matej's own check on two devices) Matej 2026-12-16: show every player who is online and driving within about 1 km of your position (radius to tune), as a car on the street and a dot on minimap/big map. Needs player accounts on the Firebase backend (chosen over Supabase): each client sends position/heading/speed/car/paint a few times per second (or via a realtime channel), and only subscribes to players in its own area (geohash/tile buckets), so traffic and cost stay low. Remote cars are smoothed (interpolation), ghost/no-collision at first; collisions and races later.
12. **Mapillary + semantic segmentation** — later: from street photos, extract paint, window position/size, signs, and other Mapillary detections; place them in-game at real size and pose. On hold until a client token. Do not ask for one. Until then, leave Mapillary unused (overlay no-op) to save cost.
13. **OSM low-poly every building everywhere** — typed prefabs city-wide after the spawn look is approved. Names on buildings.
17. **Idle undust** — while not playing, one (later several upgraded) cars auto-drive to uncover more streets.
18. **House numbers** — OSM `addr:housenumber` on doors, or the current street name on the driving HUD.
19. **Performance / slow recreate** — chunks still hitch or take too long to rebuild; deeper OSM+sat tile pipeline. Lookahead is the first playable step; this is the later pass. Hitch ~1 s can still hit on first stream into a new area (software Swiftshader ~20 FPS).
20. **Screenshot bug reports** — HUD coords exist so Matej can attach a still; later a one-tap capture if needed.
21. **Save home-region map** — one-tap cache of ~600×600 m (OSM packed + satellite + terrain) so a home area does not re-download Overpass. Size: packed OSM ~25 KB, sat+terrain ~1.1 MB. Do not build the save UI until Matej asks.

## Older leftovers (not in Matej’s list above)

14. **Security harden** — throttle Mapillary proxy, drop or gzip inline Vienna blobs, SRI on CDNs. Offered, not started. Do not change unless asked.
15. **Two traffic lights** still fail a strict carriageway pad (a test street area).
16. **Live Overpass** from cloud IPs is flaky (429 / 504 / CORS); Rotate endpoints, OSM XML fallback, IndexedDB `wd-osm-v2`.
22. ~~HUD keeps the start district name elsewhere~~ — fixed 2026-12-23: the HUD starts empty.
23. **Junction F/B history** — hop-fail used to U-turn; all faces used to go at once. Lights/yield/slot shipped in `5450856`; still watch junctions.
24. **Kit AABB corners** — street-clear clips the kit AABB against the nearest road, not every nearby segment; corners can still kiss the carriageway.

## Live already (do not rebuild unless asked)

Phone on-screen controls, heading car on maps, GPS signs + distance, 9/9 spawn gate, lane offsets, orbiting minimap N, hitch-free stream (first pass), Vienna traffic volume, satellite ground, Simple 3D extrude, night lamps.

OSM Overpass + OSM API 0.6 XML fallback + IndexedDB `wd-osm-v2`. 200 m chunks, 1 unit = 1 m, heading 0 = north (−Z). Spawn Ringstraße, Vienna city centre (`DEFAULT_START`). Live-hours traffic `14 + 36 * vol` (~47 at 08:20 Vienna). Terrarium z15 skip-if-exists, max 3 create jobs. ESRI sat as surface only. Road widths from OSM `width` else lanes × 3.25. Kenney kits instanced uniform scale. OSM-first walls from `building:levels` / `height` / `roof:shape`. D-pad lookahead. NPC OSM rails, hopTraffic, lights N–S vs E–W (24 s). Street-clear extraRoads clip + ROAD_CELL 80. Lag: clip cache on extraRoads identity, far NPC skip, mesh job batches.

---

Added 2026-12-11. Update this file whenever Matej adds an idea. GitHub is a mirror; do not dump secrets; do not deploy from GitHub.

## Promo website (2026-12-16)
- `site/` = promo page, deployed by the Pages workflow to `/world-drive/about/` (game stays at `/world-drive/`). Plain HTML/CSS, screenshots as WebP in `site/img/`. Badges: Live / Partly live / Coming later — update them when a feature ships (garages, Open Road, races, OSM button, multiplayer).
- Game About screen links to `./about/`.
- Progress page `/about/progress.html` renders `docs/roadmap.md` (copied by the workflow). Tick items in roadmap.md when they ship, in plain player language.
- Seasons section `#seasons` (Matej 2026-12-16): Vienna Rathaus + Ring in spring/summer/autumn/winter, tabs auto-cycle on desktop, stacked on phone. Shots made headless: `window.__WD_SEASON` set before boot, `__WD_WEATHER('clear')` or `'real'` + `__WD_WX_SET({...})` (set `vis` too, else today's real fog leaks in), `__WD_SUN('manual',h)`, `__WD_SHOTCAM` from spawn 48.2104,16.3604 at y 40, offset +60/+120, looking at -170/-20. Full PNGs in project files `world-drive-shots/seasons/`.

## Drive modes: Main game + Open Road, garages (2026-12-16)
**Open Road was removed on 2026-12-23, see "Travel tickets and explorer orders" below.** The garage points still apply.
Matej 2026-12-16: two drive modes; Open Road with 3 tokens (+1 per 8 h below 3) to place yourself anywhere; main start spot = fast-travel garage on the map; 1 skill point = another garage; at start pick only among your garages.
- [x] Start screen: "Main game / Open Road" switch (device setting `wd-gamemode`).
- [x] Main game: first start (Start in Vienna city centre or "Choose your home garage") creates the **home garage** where the car stands. With garages, the menu offers "Start at Home garage / Garage N" (+ Continue where you stopped); free start-pin choice is gone.
- [x] Main screen: with more than one garage a dropdown picks where you start, with one Start button (Matej 2026-12-22). Choice kept per device (`wd-garage-pick-v1`, default = home garage); it does not change which garage is the home garage (idle explorer, cloud merge).
- [x] Tycoon skill **New garage** (1 point each, max 5, no prerequisite) → free slot; Upgrades tab → "Your garages": Build here (on a street, stopped, ≥ 300 m from other garages), Fast travel (reloads the 1×1 km around the garage).
- [x] Garage markers: blue pulsing ring + "🏠 HOME GARAGE / GARAGE N" sign in the world (within 1.5 km), H/G squares on minimap + M map (edge-pinned), 🏠 on the G map with "Fast travel here" / "Route here".
- [x] Open Road: tickets 3 max, +1 every 8 h while below 3; "Travel anywhere" uses one; that spot is the Open Road continue point (`wd-open-last-v1`). No XP, money, fuel, km, fog, streets, districts, jobs, towing fee. Map fully open. HUD shows "OPEN ROAD 🎟 2/3 · +1 in 7 h 59 min"; career screen is closed in Open Road.
- Saves for cloud sync (agreed with the cloud-saves thread): `wd-garages-v1` `{v:1, list:[{id, lat, lon, h, label, t, home?}]}` merge = union by id, larger `t` wins; `wd-openroad-v1` `{v:1, uses:[ms], spot}` = ticket **use log** (tickets recomputed from it, so two devices can't farm tickets), merge = union of uses (newest 20), later `spot`. Device only: `wd-gamemode`, `wd-open-last-v1`. Menu refresh hook after a cloud pull: `__WD_GM_REFRESH()`.
- Ticket clock is the device clock for now; a server time check comes with the backend.
- Hooks: `__WD_GM()` state, `__WD_GM('mode','open'|'career')`, `__WD_GM('build')`, `__WD_GM('travel', id|index)`.
- [ ] Later: real garage building model next to the street, free repairs at your garages.

## Districts (2026-12-16)
- **What a district is**: the OSM admin boundary at the car: `admin_level=9` where a city has districts (Vienna Bezirke, Munich Stadtbezirke, Berlin Bezirke, Graz…), else the municipality (`admin_level=8`, village / small town as a whole), else the next bigger level. Works worldwide.
- **Progress** = share of the district's public drivable roads (motorway…residential, living_street; no service/track/private) that are uncovered in the fog grid, sampled every 5 m and counted per fog cell. **Finished at 90 %** (dead ends / gates can be unreachable). Bonus: XP `(400 + 60 × km of streets) × Cartographer`, money `€250 + €30 × km` (the test district 96 km → 6,183 XP + €3,142; Lunz am See 91 km; Maxvorstadt 58 km). First guess, Matej to balance — one district can give several levels early on.
- **Map**: G map (2D and, since 2026-12-17, 3D) shows known districts (dashed gold, current one thicker, finished green) with name + %, the rest of the world dimmed; "Districts" button zooms to all of them. M map / minimap draw district borders. Start: the spawn district + all neighbours. Every finished district adds its neighbours. A spawn far away from all known districts gets its own neighbours too.
- **Profile**: Discovery cards for World (land 148.94 M km²), State and Town (km² uncovered inside the real outline / its area), and the list of districts with %, km of streets and bonus. HUD line under the area name: "Innere Stadt · 34.2% · 1 done".
- **OSM requests per new district** (all cached): Overpass `is_in` (fallback Nominatim reverse + details), 1 Nominatim `lookup` for simplified outlines (all neighbours in one call), Overpass roads in the district area (fallback OSM API map tiles), Overpass neighbours via shared boundary ways (fallback OSM API `way/{id}/relations`). Outlines: `wd-district-geo-v1` (~11 KB for 10 districts); road cells: IndexedDB `wd-dist-v1`.
- **Save / cloud sync later**: `wd-districts-v1` holds only progress (~1.3 KB for 10 districts): per district `{n, l, seen, tot, km, done, nb}`. Merging two devices: union of district ids, max `seen`, earliest `done`; the fog grid `wd-fog-v1` merges with bitwise OR, streets with a set union. So a Google-account backend only needs to store these three blobs per player.
- Verified (headless, OSM API + Nominatim fallbacks, Overpass is blocked in the test box): the test district + 5 neighbours (Wien 414.4 km²), finishing a neighbour added its own neighbours; Munich Maxvorstadt + 6 neighbours (München 310.9 km², Bayern 70,308 km²); Lunz am See (8) + 5 neighbouring villages (NÖ 19,187 km²). Areas within 0.5 % of official figures.
- Hooks: `__WD_DIST()` state, `__WD_DIST('drive', 0.95)` marks 95 % of the current district's road cells as uncovered, `__WD_DIST('expand', id)`, `__WD_DIST('reset')`, `__WD_DIST_AREAS()`.

## Fuel tank + 3D map districts (2026-12-17)
- **Tank**: `TANK_BASE = 20` L for every car, `TANK_STEP = 5` L per level of the Explorer skill `range` ("Long range", root skill, max 5, counts for all cars) and per stage of the garage part `tank` ("Bigger tank", per car, 5 stages €150/300/500/800/1200 × car price factor). Max 70 L. Range at 20 L is roughly 18 km in the starter hatch (≈1.1 L/km at full throttle), about 11 km in the supercar. Old saves keep their bought tank stages (3 of 5) and stored fuel above the new tank is cut down once, so growing the tank never adds free fuel. Skill card and garage row show "now N L".
- **3D map districts** (`map3dDistricts`): drawn on its own canvas (`#map3d-dist`) under the street names, re-drawn only when the view or districts change (`DS.ver` in the label key). Same colours as the 2D map; outlines projected with near-plane clipping, terrain height near the view; labels only for districts big enough on screen; if the centre is off screen the label goes to the on-screen spot inside the district nearest the view centre. Street names keep clear of the labels.
- Verified headless in the test district: fresh career 20 L; old save with 3 tank stages → 35 L, +2 Long range → 45 L, fuel not raised; 3D map shows the test district border, green "✓ discovered" after `__WD_DIST('drive', 0.95)`, the next district labelled "unexplored". No page errors.

## Driving bonuses, fuel gauge, skill info (2026-12-17)
- **Crash rule** (`careerCrash`, `postHit`): `crashImpact(kind === 'car')` (NPC cars and trams) is a crash; lamp posts that snap off and solid posts (traffic lights, sign posts, hit at > 1.5 m/s) count as posts, the 3rd within `POST_WINDOW` = 30 s is a crash ("Post 1 / 3" pop-up while a drift, chain or steady streak runs). Walls, trees, benches, bushes, bins and other props never void a drift. A crash voids the drift + chain, the steady streak and any near miss being scored. Career stat `crashes`.
- **Drift after a crash** (Matej 2026-12-24: "while drifting and crashing but keeping on drifting later on does not create new drift"): `driftContact` used to block counting until `drive.drift` ended, so a slide carried on through the hit (or a held handbrake) never counted again. Now `cs.driftHold` = `DRIFT_CHAIN.settle` = 0.5 s after the last contact, then a new drift starts from zero, also mid-slide. A crash spin nobody drives lasts 0.8 s at most (bench), under the 0.5 + 0.8 s needed, so a crash alone earns nothing. Daily drift challenges count only the new drift.
- **Near miss** (`nearMissTick`, `NEAR`): per NPC car, while the bodies overlap lengthwise and the side gap is < 0.9 m, the smallest gap and highest relative speed are kept; when the cars no longer overlap it pays 12 / 20 / 30 XP (gap < 0.9 / 0.6 / 0.35 m) × relative speed / 50 km/h (1–2×). Needs ≥ 30 km/h own speed and ≥ 20 km/h relative speed, no crash meanwhile, not in Ghost run, 6 s per car. Normal lane passing (≈ 1.45 m apart) does not count.
- **Careful driver** (`carefulTick`, `CAREFUL`): stopped (< 1 km/h) for 1 s with an OSM traffic signal or STOP sign 0–28 m ahead, after driving ≥ 12 km/h within the last 15 s. Signal must be red/amber for your direction (same `lightStateForAxis` the lamps use). Each light/sign once per 90 s.
- **Steady driving** (`cruiseTick`, `CRUISE`): limit = OSM maxspeed, else the usual limit for the road type (`postedMs`; the HUD sign now shows it too, dashed/dimmed = estimated). In the band [limit − 10, limit + 1] km/h, not drifting, for 5 s → streak starts; earns 1 → 2 XP/s (grows over 60 s) while in the band, paused outside it. Stop (< 3 km/h) banks it, a crash loses it. HUD pill "Steady 40–50 +N XP" under the drift box. Stat `bestSteady`.
- **Crash-free run** (`cleanTick`, `CLEAN`; Matej 2026-12-24: "Reward clean fast drive, drifts after some time without crashes"): seconds at >= limit + 10 km/h (never below 60) and seconds in a counted drift add up; every 30 s pay at once 30 / 45 / 60 / 75 XP (75 repeats). Slower = paused without a time limit, `careerCrash` or `resetDrive` = from zero, paid XP stays. Not in Ghost run or race visits. XP only: money would beat the jobs. Box `#clean-hud` shares the place of the steady-driving box, the counting one is shown. Stat `bestClean`. Numbers not confirmed by Matej. Hook `__WD_CLEAN([[kmh, s, drifting] | ['crash'] | ['post'] | ['ghost', on]], limit)`.
- **Standing still ends the crash-free run** (Matej 2026-12-29: "should stop when car is not moving or almost not moving for some seconds"): `CLEAN.still` = 5 s below `CLEAN.stillKmh` = 5 km/h, countdown in the badge, paid XP stays.
- **Wrong way** (`wrongWay`, `wrongTick`, `WRONG`; Matej 2026-12-29: "include xp boost when driving wrong direction"): from 40 km/h, armed after 1.5 s, 1.5 -> 3 XP/s over 30 s, paid after 2 s back on the own side, lost in a crash, near misses x2, steady driving pauses. A one-way row (`row[2]`) is driven against its point order; on a two-way street the car's middle must be 0.8 m over the centre line, side from `roadSide`. Streets with one shared lane, service roads and race tracks never count; where two streets overlap the right one wins. Ghost run does not count. Badge `#wrong-hud` (orange octagon), stat `bestWrong`. Numbers not confirmed by Matej. Checked on every loaded street around Vienna and London and on all traffic cars there: no wrong answer. Hook `__WD_WRONG()`, test driving/wrong-way.cjs (run with driving/game-named.cjs).
- **Steel nerves** (`nerves`, Racer, 3 levels, after Drift king; Matej 2026-12-24: "Include as a skill: amount to hit objects until failed (drifts or similar)"): within `POST_WINDOW` = 30 s, level r forgives r car hits and moves the post limit to 3 + r (`hitForgiven`, `postLimit`). Contact frames < 1 s apart are one hit, a push counts again every 2 s. Hits count only while something can be lost. Near misses, `stats.crashes` and `dayEv('crash')` still see every hit. A real crash clears both counters. Test: driving/steel-nerves.cjs.
- **Fuel HUD**: "left / tank L" (one decimal under 10 L), tooltip with exact litres; phones show it on a second line.
- **Skills**: `SKILL_NOW` gives the total effect per rank → "Now … · next …" / "maxed"; locked cards keep the description plus "🔒 Unlock: 1 point in …".
- Test hooks: `__WD_BONUS()`, `__WD_CRUISE([[kmh, s] | ['crash']], limit)`, `__WD_NEAR_SIM(gap, kmh, npcKmh)`, `__WD_CAREFUL_SIM(0|1)`, `__WD_POSTHIT()`, `__WD_DRIFT([... ['hit', 'car'|'wall'], ['post']])`.
- Verified headless in the test district: wall hit keeps a x2 chain, car hit and 3rd post void it; steady 47 km/h in a 50 zone 23 s → +21 XP on stop, crash → lost, 60 km/h → nothing; near miss 0.3 m oncoming → +60 XP, 0.7 m → +19, 1.4 m or 20 km/h → 0; red light stop +15, green 0, STOP sign +10 and not again within 90 s. No page errors; desktop + phone screenshots checked.

## Long-session performance (2026-12-17)

Matej: FPS drops after playing a while with the supercar. Soak test: headless supercar drive the test district → airport → back (OSRM route, 50 m/s, 24 min, 72 km), counts every 60 s via `__WD_LEAKPROBE()` (hooks `__WD_PLACE`, `__WD_LL2XZ` drive the car without forcing stream ticks).

Root causes (all grew for the whole session):
- **Pole grid kept every passed tile alive**: `addPole` files posts in a global 40 m grid, entries were only pruned when the car came near that cell again, and each post references its tile group → every tile behind you stayed in memory with all meshes + OSM data. `disposeGroup` now removes them. This was most of the JS heap growth.
- `chunkIndex` (OSM data of every tile ever loaded), the worker's tile index, `urbanCells`, `workerHasTile`: never trimmed. `trimFarData()` (every 4 s in `streamTick`) drops tiles > 3 km away that are not on screen (`KEEP_DATA_R`); they come back from IndexedDB. Fuel/repair spots stay as small records (`farSvc`) for the maps. `collectServices` (every 2 s) and the GPS graph walked everything ever loaded; the services dedupe was O(n²).
- Bridges: `bridgeRows` never trimmed and `bridgeGeos` kept disposed geometries, so each new bridge rebuilt all bridges and re-draped decks of unloaded tiles. Now far bridges are dropped (`trimFarBridges`) and disposed geometries leave the set.
- Tile unload freed geometries only: shop-sign atlas + POI label textures/materials (`chunkOwnedMat`) and InstancedMesh matrix buffers leaked on the GPU; meanwhile shared kit geometries (trees/props used by all tiles) were disposed and re-uploaded by every other tile. `disposeGroup` now keeps geometries still used in the scene. Roof/pole/signal materials are shared (`sharedLambert`) instead of new per tile.
- `leisureLog`/`resLog` debug logs: unbounded + linear search per placed object → capped at 600 with a Set.
- Fog save re-encoded every discovered block every 8 s → only changed blocks (`FOG.enc`).
- Tile building took a flat 8 ms of every frame at speed → `meshJobBudget()`: 8 ms while frames are fast or the next tile is < 320 m away, 3–5 ms when frames already run slow.

Measured (same 24-min drive, JS heap after forced GC / textures / tiles of OSM data in memory / bridge meshes):

| | start | ~18 min (54 km) | 24 min (72 km) |
|---|---|---|---|
| before | 464 MB / 97 / 467 / 15 | 1,290 MB / 446 / 877 / 200 | 1,549 MB / 530 / 1,031 / 390 |
| after | 384 MB / 51 / 182 / 5 | 422 MB / 72 / 152 / 30 | 300 MB / 53 / 152 / 45 |

Headless FPS is meaningless (swiftshader); real-device FPS over a long session still to be checked by Matej.

### Lag when braking hard and in corners (Matej 2026-12-18, 1.12)

Scripted supercar test (accelerate to 300 km/h, hard brake, handbrake/steering corners) with per-function timing (`__WD_SYSPROF('install', names)` then `__WD_SYSPROF()` → ms per frame). Tyre smoke, skid marks, sparks and sounds were all < 0.2 ms; the lag came from map work that corners trigger:
- Look-ahead cone (up to 1.5 km) followed the car's nose; in a brake turn or drift it swept sideways and queued dozens of tiles. Now it follows the real travel direction smoothed over 1.5 s (`lookDirection`).
- Every height-tile arrival rebuilt all ~150 terrain meshes (`refreshAllTerrain`) → only tiles under the changed boxes (`terrainDirtyBoxes`), one queue.
- Re-drapes of shown tiles stacked up (one per arrival) and took 25–40 ms in one frame → one pending per tile, split into ~4 ms steps (`drapeObjectSliced`).
- Traffic road graph rebuilt in one go (15–30 ms) whenever a tile loaded/unloaded → built in 3 ms slices (`tgBuildSteps`), numeric keys, lane paths cached per row.
- `viennaClock` built an Intl formatter every frame → cached (−0.5 ms every frame).

Corner phase, per frame (headless CPU ms): game logic 8.9 → 4.6, traffic 6.3 → 2.4, tile building 13.6 → 5–7, job backlog 227 → ~50–85. Remaining: first build of a new tile (`finishChunk`) is still one 20–40 ms job (headless) — next candidate if Matej still feels hitches.


### Phone FPS drop after ~10 minutes (Matej 2026-12-19, 1.14)

Matej's phone overlays (two city districts, 1.13): 24–33 FPS, 1 % lows 7–18, CPU 74–86 %, 1.0–1.2 M tris, 1,200–1,500 draw calls, 103–113 tiles loaded. Headless phone run (800×360, `?phone=1`) on the same 9.5 km loop for 11 min reproduced it: draw calls climbed to 1,407–1,489 while game logic stayed at 3–6 ms — the draw work was the limit.
- Root cause: the camera saw 6 km (sky dome) while the fog ends at ~0.6–1.4 km, so every loaded square — including all the ones the look-ahead loaded far ahead or kept behind — was still drawn inside the fog. The longer you drive, the more squares are kept, so it got worse over time. Now squares and ground meshes past the fog end (+60 m, with 40 m hysteresis) are skipped (`fogCullTiles`, run in `updateLod`; `__WD_LEAKPROBE()` shows `fogCulledTiles/Terrain`). Same drive: peak calls ~1,450 → ~990, 40–50 squares and ~100 ground meshes skipped at a time.
- Traffic lights: the coloured box/pole parts are merged into one vertex-coloured mesh per square (`signalVcMat`), lamps stay separate so they still switch and can be knocked (signal meshes 172 → 112 at the spawn).
- Phones refresh the sun shadow every 2nd frame even at speed (desktop still every frame above 80 km/h).
- Phones (not on High) hide trees past 200 m (was 240), thin layers past 240 m (300) and small props past 160 m (200).
- Checked Munich (Stachus), Berlin (Alexanderplatz) and a Lower Austria village: no errors, traffic lights render.
Real-phone confirmation owed by Matej.


### World loading stuck (Matej 2026-12-20, 1.15)

Matej's screenshots (phone, Höhenstraße/Neuwaldegg): once the start screen stayed at "24 / 25 OSM tiles ready · 1 pending", once the car stood at "Loading map…" with only grey around the road. The data there is fine (all shared-cache squares answer in 0.3–2.6 s, a normal headless start there takes ~29 s). The cause was downloads that could wait forever:
- The OSM API fallback (worker and main thread), the water `relation/full` download and the first "Fetching OSM around the pin" step had no time limit at all; tile cache and Overpass limits only covered the headers, not the data. A phone connection that goes quiet mid-download hung them for good, and with only 2 download slots (`NET_MAX`) two hung blocks stopped all map loading.
- A square whose worker build threw an error was never answered (and the build slot was never freed).
Fix: `fetchTextT` (one limit for headers + body) for every map download, 80 s hard limit per block (`BLOCK_MS`), start pin download gives up after 30 s (the 1×1 km gate loads the same squares), worker build errors answered as `chunk-fail` (then retried), main-thread watchdog (`inflightWatchdog`, 110 s, `metrics.stuckRetries`). A single tile-cache 5xx no longer switches the cache off for 10 min (now 3 in a row → 2 min).
Test (headless, network faults injected with Playwright routes): cache 503 + OSM API hanging for 60 s after a jump to a new area — 1.14 still at "Loading map…" 160 s after the network came back, 1.15 filled all 9 squares around the car 10–20 s after. Start with 3 hung OSM API calls + 1 broken cache square: 1.14 never finished, 1.15 ready in 96 s. Normal starts in Munich, a Lower Austria village and central Vienna unchanged.

### Card packs + inventory (Matej 2026-12-21)
- [x] Daily card pack: 1 free pack per local calendar day, 5 cards. Card 1 is always a fuel refill (common 10 L, rare 20 L, epic 30 L, legendary 40 L). Cards 2–5 are rolled one by one: rarity common 60 % / rare 27 % / epic 10 % / legendary 3 %, then a reward type for that rarity (`CARD_TYPES` weights): money (€40/120/350/1200 straight to the wallet), free repairs (1×/2×/3×/5×), 2× XP or 2× money boost (10/20/30/60 min of driving time), travel tickets (rare 1, epic 2), skill points (epic 1, legendary 2), golden ticket (legendary only).
- [x] Extra packs: €400 in-game money each, same cards and chances. No real money (paid loot boxes need a legal check first: Belgium, possibly Austria). Average cash per pack ≈ €154, so buying packs never prints money.
- [x] "i" button shows the exact chance of every card, computed from the same tables the roll uses (`packOdds`), plus the no-trading rule.
- [x] Opening: cards fly in face down, tap to flip (3D), epic glows purple, legendary pulses gold + coin burst; "Reveal all". Rewards are granted and saved the moment the pack opens, so closing the screen loses nothing.
- [x] Inventory tab: every item with Use (fuel adds up to the free tank space, repair needs the car standing still, boosts stack and count down only while driving in the Main game, HUD chip "⭐2× XP 9:59"). The "Out of fuel" box offers "Use fuel card" (biggest card that fits the tank).
- [x] Golden ticket (Matej 2026-12-21, legendary): 24 h free travel from when it is used (inventory or main menu). After it ends the tickets in the stash apply.
- [x] Gift badge on the level chip and a dot on the Packs tab while the free pack is waiting; tapping the chip opens the Packs tab then.
- Saves: everything lives in `wd-career-v1` (`career.inv`, `career.boost`, `career.pack`, `career.orPass`, `stats.packs`), so it rides along with the cloud save (career record = the one with more XP; two devices opening the free pack on the same day before a sync could each get one).
- Test hook: `__WD_PACK()` state, `('free')`, `('buy')`, `('reset')` (free pack ready again), `('use', key)`, `('odds')`, `('sim', n)`, `('fuel', L)`.
- [ ] Later: car cards (new cars, legendary builds); the 16 cars are in the game since 1.38.
- [x] New look + opening animation (Matej 2026-12-24 "make nice animation and cards nicer and use our design and skills"). Used docs/design-style.md "Game screens" plus the installed skills game-ui-ux, threejs-game-ui-designer and gamedev-craft-loot (rarity must read without colour: shape + label + pips; anticipation before the reveal). Pack drops in and shakes → tears open with a flash (auto after 1.5 s, tap = sooner) → cards dealt face down from the pack → flip with a rarity ring, legendary rays, rising notes (`CARD_SFX`, pitch +1 per card), buzz on epic+. Epic/legendary backs shimmer before the flip. Summary line after the last card. CSS only (transform/opacity), loops limited to the waiting pack and shimmering backs. Pitfalls: `filter` on `.pk-in` flattens the 3D flip (backs showed mirrored); removing `.pop` replayed the deal animation, so the row gets `.still` on the first flip. Globe art: assets/ui/globe-128/256.webp (from the logo export).

### GPS line only ahead of the car (Matej 2026-12-21)
- [x] The blue line kept the whole route from where it was planned, so the driven part stayed on the maps and showed again after leaving and rejoining. The driven part is now dropped as you go (`locateOnRoute`, `gpsAhead`), on the minimap, big map, 2D and 3D map. Any new drawing of the route must use `gpsAhead()`, not `gps.path`.
- [x] Off the route with no route possible on the loaded roads: the fallback line is fetched again from the car's position instead of reusing the one from the start.
- [x] Crash of the GPS update when the route was a single point (car already at the road spot nearest the destination).
- Test hook: `__WD_GPS_TICK()` (updates GPS + minimap, returns `__WD_GPS()` incl. `ahead` points).

### Jobs tab + off duty (Matej 2026-12-22)
- [x] Career screen has a Jobs tab: switch "Looking for jobs" / "Off duty", the running job (with Cancel), a waiting offer (Accept / Skip), "Find a job now", and the delivery / taxi counters.
- [x] Off duty: no offer pops up by itself, and a waiting offer is dropped when you switch. A job already accepted keeps running. Asking for one yourself (J key or "Find a job now") still works.
- [x] Same switch as Settings "Delivery & taxi jobs" (`setDuty`, saved per device in `wd-jobs`). GPS turn sign no longer covers the career screen.

### Multiplayer really switched on (Matej 2026-12-22)
- [x] `live.js` was never copied by the Pages workflow, so the live site had no multiplayer. Now published, and the build fails if a script used by index.html is missing. Checked with two browsers against the real database: online count, remote car, removal on leaving.

## Map tile size test (2026-12-21, Matej: "try faster map loading with bigger tiles")
Measured against the live tile cache and the OSM API (scripts were throwaway, numbers below).
- Cached zoom-16 squares (~400 m): 0.3–0.9 s each; Vienna start area (16 squares) 2.2–3.4 s.
- New squares: 7 of 12 took 31 s because the worker waited for Overpass (hangs from Cloudflare) before
  the OSM API; the OSM API alone answers in 1–2 s. **Fix: worker asks the OSM API first** (unless the
  `OVERPASS` var is set). Needs a worker redeploy (`git pull` + `npx wrangler deploy` in cloud/tile-cache).
- Bigger game blocks (replay of the game's start loading, warm cache, Vienna centre): 600 m blocks
  2.2–3.1 s / 37 MB; 1000 m 3.2–4.7 s / 81 MB; 1200 m 5.0–5.2 s / 107 MB. Slower, because the start
  sits on a block corner and bigger blocks pull far more map than needed. Keep `BLOCK = 3`.
- Bigger cache squares (zoom 15, ~800 m) from the OSM API: 1.5–2.3 s for 4× the area (z16 1.1–1.4 s),
  so a first visit would save ~2–3 s at best. Against it: Barcelona and Manhattan z15 squares are over the
  2 MB D1 row limit (never stored, every player refetches), Barcelona is at 34k of the OSM API's 50k
  node limit, switching zoom throws away all 1,298 cached squares, and driving downloads 800 m strips.
  Decision proposed: stay on zoom 16.
- Side note: the cache holds 202 MB of the 380 MB `MAX_DB_MB` after 5 days; least-used squares start
  being dropped at 380 MB (R2 would lift that, needs a card).

## Speed pass with agent skills (2026-12-23, Matej: "find skills by Vercel ... optimize our game")
Skills in `.claude/skills/` (installed with `npx skills add`, versions pinned in `skills-lock.json`): `threejs-performance`,
`threejs-debug-profiler`, `web-game-playtest`, `performance`. Read before use; update with `npx skills update <name>`.
Measured in headless Chromium, the test district start, same scene, 1.26 → new. Real phone / PC FPS still to be reported by Matej.
- [x] Draw calls per frame (average incl. shadow frames): phone layout ~690 → ~520, PC ~655 → ~480.
- [x] Main-thread time per frame (GPU work excluded): phone layout 4.7 → 4.1 ms.
- [x] Traffic: all vehicle types in one `BatchedMesh` per look (`buildNpcBatches`), cars outside the view are skipped. Falls back to the old instanced meshes without `WEBGL_multi_draw`.
- [x] Tile batches (`batchTile`, `unbatchTile`, `tileUpkeep`): small instanced props of a tile with the same look are baked into one mesh ~1.5 s after the tile went quiet. The hidden instanced originals stay the source of truth. **Code that edits instance matrices in a tile must call `unbatchTile(g)`** (a version check catches it a moment later anyway). ~7 MB in the start area; only what the tile shows now is baked.
- [x] Still tiles (`makeStill`): positions of tile objects are refreshed every 8th frame, not every frame. Anything that moves inside a tile needs `wakeTile(g, frames)`. `scene.matrixAutoUpdate` is off.
- [x] Minimap: streets/buildings/explored area on their own canvas (`minimapLayer`), repainted 2x a second and only turned in between.
- [x] Loading: minified three.js + cannon (about 185 KB less to download), `modulepreload` list in the head. Keep the list in step with the imports.
- [x] 1.26 frozen at `/v1.26/` (Pages workflow, exact commit), links both ways on the main screen. Shares saves with the live game, so keep the save format readable for 1.26 while it is online. Taken offline with 1.53 (Matej 2026-12-23), the save rule ended with it.
- Checks: batching on/off pixel comparison (day, night, snow: under 0.06 % of pixels differ slightly), poles still fall, `__WD_FLOAT_AUDIT` 0 off, first ~3 km of an OSRM route at 160 km/h: no more slow jobs than 1.26 (a long session on 1.27 is still to be tested).
- Test hooks: `__WD_TILE_BATCH()` state, `(false)` / `(true)` to switch; `__WD_NO_BATCH = true` before load disables batching.

## Speed pass 2: surfaces of all tiles drawn together (2026-12-23, Matej: "smoother now with 1.27, lets keep working on this")
Headless Chromium, same scene, version before → after (both with the muscle car, design pass and landmarks). Real FPS still to be reported by Matej.
- [x] Draw calls: phone layout standing ~543 → ~185, driving ~488 → ~227; PC driving ~473 → ~222.
- [x] Main-thread time per frame (GPU and driver work excluded): phone layout standing 4.3 → 3.1 ms, driving about 7.4 → 6.3 ms; PC driving unchanged (6.8 → 6.9 ms).
- [x] Surface layers (`LAYERS`, `LayerSlot`, `takeLayerSlot`): road, paving, markings, kerbs, walls, roofs and baked props use one `BatchedMesh` page per material for all tiles, with an own draw list (`layerDrawList` replaces a private method of three r187: **check it when three.js is updated**). Off without `WEBGL_multi_draw`.
- [x] Pages grow in place and are packed when a quarter is freed (`pageRoom`). Many small pages were slower than no pages at all: each page in view costs a full material set-up.
- [x] A changed tile gives back only its stale parts (`trimBatches`); `unbatchTile(g)` still gives back everything and is still what code that edits a tile must call.
- [x] Half-empty pages are packed and cut to size, at most one per 0.5 s (`trimPages`). Before that they crept from 49 to 93 MB on the test route; now 43-66 MB without a trend.
- Cost: that memory is also held as a CPU copy, so the game uses ~40 MB more main memory. A long session on a real phone is still to be checked.
- Checks: grouped / not grouped pictures the same in day, night, snow, High graphics and at 3 stops of a drive (what differs is shadow timing, also seen between two equal shots), poles fall, `__WD_FLOAT_AUDIT` 0 off, real-key play test.
- Test hooks: `__WD_LAYERS()` per material, `__WD_TILE_BATCH()` totals, `__WD_NO_LAYERS = true` before load. When measuring, always time a moving drive too: standing still hid the page problem.
- [x] Deploy guard (`.github/scripts/deploy-guard.sh`): the Pages workflow refuses a commit that does not contain the live one and names what to merge. On purpose: Actions > Run workflow > `allow_rollback`. Branches without this workflow version are not guarded until they merge it.

## First own car and car dropdown (2026-12-23, Matej: "3d build our first asset ... use the muscle car ... choose the car on main menu by drop down menu")
Skills added in `.claude/skills/`: `blender-image-to-3d`, `blender-hardsurface-modeling`, `blender-game-optimization`, `threejs-asset-pipeline`, `create-game-assets`.
- [x] Orvan Quartermile 48V8 in the game (id `q48v8`): 275 km/h, 0–100 in 3.8 s, 1,750 kg, drifts easily. My first figures, Matej to give feedback. Build notes in car-pipeline.md.
- [x] Main screen: "Choose your car" dropdown with picture and figures for every car (`CAR_SPECS`, `carMenuSync`).
- [x] The choice is saved in `wd-car-v2`. The 1.26 backup only knows `wd-car` and resets unknown cars to the hatch, so new cars never go into the old key.
- [x] Fixed for all cars: front wheels steered the wrong way and rolled backwards (seen only on the supercar); a car picked before the hatch file had loaded lost its wheels; a dented car marked the shared model as dented.
- [x] Other players see the muscle car (`live.js` passes any car id; versions that do not know it draw the hatch).
- Draw cost in the same city view: hatch 286 draw calls, muscle car 305, supercar 306.
- Test hooks: `__WD_CAR('q48v8')`.

## All Orvan cars, car dealer, own traffic (2026-12-23, Matej: "build the other concept cars as well and get rid of those starter and supercar ... buy new cars at car dealer ... rebuild also the npc cars")
- [x] 16 cars in one table (`CAR_SPECS`), slowest first. Prices €900–35,000 and all driving figures are my suggestion, Matej to confirm.
- [x] Starter hatch and supercar removed with their code and pictures; unknown or old ids become Hop 36 / Overdrive 48S (`OLD_CARS`).
- [x] Everybody starts with the Hop 36 (`career.cars`). Saves from before the dealer had the free supercar, so they keep Hop 36 + Overdrive 48S with the old parts and fuel. That covers Matej's account; other existing players get it too.
- [x] Dealers: real OSM `shop=car` (already in the map data, no extra request), purple C on the minimap, 🚗 on the maps. No dealer within 2.5 km: the nearest mechanic sells cars. Key B or the button opens Career → Cars.
- [x] Changing cars: at a dealer, within 150 m of an own garage, or on the main screen. Bought cars merge across devices (`keepParts` in cloud.js).
- [x] Traffic from our own light models with random paint and brake lights; numbers in car-pipeline.md. The old Kenney/KayKit car files are deleted.
- The 1.26 backup can still read the save (old `up.starter/super` stay, `wd-car` only ever holds the two old names).
- Test hooks: `__WD_CAR(id)` also drives cars you do not own.

## Game design pass with agent skills (2026-12-23, Matej: "install all free skills and run them to optimize our game, mechanics and design")
Skills added to `.claude/skills/` (pinned in `skills-lock.json`): `rpg-systems`, `open-world-design`, `gamedev-craft-loot`, `gamedev-craft-audit`,
`threejs-game-ui-designer`, `racing-design`, `racing-feel`, `experience-engine`. Numbers below come from a simulation with the game's own tables, not from play.
- [x] Jobs paid worst of everything: ~380 € and ~930 XP per hour, exploring new streets ~4,400 XP. Pay and XP raised (`JOB_KIND`), now ~490 € and ~2,000 XP per hour before the run bonus.
- [x] Clean run (`career.jobRun`, `runMul`): on time and 4+ stars = +10 % pay and XP on the next job, max +50 %. Rushing for the speed bonus now risks something.
- [x] No goals for new players: `GOAL_START` (7 basics) then `GOAL_LOOP` (6 repeating). Saved in `career.goal`. Line under the street name, hidden during jobs and GPS routes. Hook `__WD_GOAL('skip'|'tick')`.
- Landmarks: the full Landmark hunt is built in its own thread; goals pick it up by themselves when `LM_TIER` exists and it counts `career.stats.landmarks`.
- Not chosen by Matej (2026-12-23), do not build: XP for drifting in circles. A x4 chain has no limit, so donuts could give up to ~50,000 XP per hour. Idea: drifts on the same spot count less each time.
- Not chosen by Matej (2026-12-23), do not build: pity rule for packs. Half of players need more than 40 packs for a golden ticket, 1 in 10 more than ~130. Idea: guaranteed legendary at the latest every 20 packs, shown in the "i" panel.
- [x] Main screen: on a phone held sideways the sign-in box pushed the start buttons below the fold; same on small laptops (1280×720). Wide, low windows (max 1000 px high) now use two columns: logo, car, account left, `.menu-go` (mode, start buttons, settings) right. Portrait and tall windows unchanged.
- [x] Time trials (Matej picked this on 2026-12-23), see "Time trials" below.
- 1.26 reads and keeps the new career fields (checked with the frozen build).

## Landmark hunt (Matej 2026-12-23)
- Data: `tools/landmarks/build.py` turns three CC0 files of the Wikimedia dataset on Hugging Face (Wikidata + QRank + OSM links) into `assets/landmarks/<lat/2.5>_<lon/2.5>.json` (129,164 sights, 1,779 files, about 7 MB in total; a player loads 1 to 4 files of at most 113 KB, 42 KB zipped). Left out on purpose: places of mass death, cemeteries, prisons, theme-park and company brands, things that no longer exist, cities, lakes and mountains. Single names: `BAD_NAMES`, `EXTRA`, `RENAME` in the script.
- Tiers by Wikipedia page views: world-famous (top 500), famous (next 4,000), notable (up to 24,000), local (best 10 per ~20 km square). Stadiums drop one tier. Rewards: `LM_TIER` in index.html (40/€20, 90/€45, 200/€100, 500/€250), agreed with the game design pass; Cartographer adds its 15 % per level.
- Rule for "found": car within the distance sight → nearest street, plus 10 % and 30 m (at least 60 m, at most 800 m), and only once all map squares around the sight are loaded (`lmReach`). Works for sights in parks and behind blocks, in every city.
- Unfound sights show only kind and tier. Main game only, not in Open Road.
- Save `wd-landmarks-v1`, `career.stats.landmarks` = number found (used by the next-goal line).
- Test hook: `__WD_LM()`, `__WD_LM('find', n)`, `__WD_LM('cost')`.
- [ ] Sights without a street within 800 m (islands, mountain huts) can't be found yet.
- [ ] Own 3D models for the most famous ones; many still look plain (see "Famous landmarks look weak").

## Races around the world (2026-12-23, Matej: "races from popular locations … where also multiplayer can be raced as well as trial race")

- Eight fixed courses in Career → Drive → Races (`WORLD_COURSES`): New York 4.4 km, London 3.0, Tokyo 3.2, Paris 4.0, Rome 4.5, San Francisco 2.7 (down Lombard Street), Berlin 3.8, Vienna Ring 5.4. Real streets from OpenStreetMap, one-way streets both ways where needed because the streets are closed. Never change a course under the same id: best laps are saved against it; give a changed course a new id.
- A visit (`EV`): saves the career and the last spot, travels there, runs in Open Road mode in memory only (no fuel, jobs, discovery, tickets; not the last spot). "Back home" resumes where the car was, or the main menu when the trip started there. A reload also returns to the main game. The car is repaired before every race and gets its old damage back at home.
- Time trial: same rules, medals and pay as the own courses. Saved in `wd-trials-v1`.w (medal + best laps only), merged per car in cloud.js; they do not use the 8 course slots.
- Online race: `WDLive.room` in live.js, a race room = `cells/90001_{course}` (a cell no place on Earth has), so the published database rules cover it and nothing had to be switched on. No referee: the driver who waits longest sets a start 20 s ahead once two are there, the others copy the earliest start, grid fixed 6 s before, up to 8 drivers, clock = database server time, race closes 90 s after the winner. Cars pass through each other. Pay (my choice): 30 XP + €10 for finishing, +10 XP + €10 per driver beaten. Results are what each game reports, so there is no cheat protection.
- Tested: a scripted driver finished a lap on all eight courses; two browsers (PC + phone size) with the Firebase emulators through lobby, countdown, race, results, next race, leaving the lobby, quitting and closing the tab; room rows accepted by the live database (test rows and user removed). Not tested on real phones or over a slow connection.
- Test hooks: `__WD_TT('ev', 'w:ny')` travels, `__WD_TT('ev')` shows the visit, `__WD_TT('solo')` starts the time trial.

## Paint & style at the mechanic (2026-12-23, Matej: "Make cars customizable at mechanic")
- [x] Career → Garage → Paint & style (also a button at every mechanic, key P): paint (29 colours, 6 finishes), second colour (mirrors, roof, bonnet, both, lower body), 7 stripe designs, 7 rim styles in 10 colours, 8 window tints, number plate with own text in 5 styles. Works on all 16 cars, saved per car.
- [x] Try everything anywhere on a 3D preview you can turn; it is fitted and paid at a mechanic. Taking something off is free. The main screen shows the car with its look.
- [x] Other players see it (docs/cloud-saves.md "Car looks"). Plate text: 8 letters and digits, filtered when typed and again when received (`plateText`).
- Code: `carlook.js` (looks, shader, rims, plates), "Paint & style" in index.html (page, preview, prices). Second colour and stripes are calculated in the paint shader from the position on the car, so they add no triangles or draw calls and follow dents. Rims are built in code (one shared mesh per size). A plate adds one draw call.
- The preview is drawn by the game's own renderer and copied out, so there is no second WebGL context.
- New colour, stripe or rim: add it at the END of its list, the numbers are saved. A new car needs its plate position in `PLATE_AT`.
- Prices (first guess, `LOOK_PRICE`, times the car's price factor): paint 150, finish 200 (chrome 600), second colour 120, stripes 140, rims 300, rim colour 60, tint 90, plate 50.
- Test hook `__WD_CARLOOK({ code, plate })`. `__WD_CRASH` needs its direction too (`14, 3, -14, 'car'`), without it the body disappears.
- [ ] Second round: spoilers, lips, skirts, scoops, roof racks, ride height, light colours, start numbers (no horn, Matej 2026-12-24). Real phone FPS still to be reported.

## Time trials (2026-12-23, Matej chose "Time trial only" from the design suggestions)
- [x] Career → Races: "Find a course" makes a round course (0.6–3.2 km) on the loaded street graph, starting where the car stands (or a street or two away). First by traffic rules, then with one-way streets both ways, because the streets are closed for the race (no NPC cars, no trams).
- [x] Standing start with countdown, checkpoints in order (about every 90–170 m), Restart (T) / Quit, time against your best lap at every checkpoint, result card.
- [x] Ghost of the best lap per car, recorded 5× per second. Up to 8 courses are saved with their best laps.
- [x] Medals per car: the game works out a tidy lap for the stock car (`ttIdeal`), gold = ×1.15, silver ×1.35, bronze ×1.65. A test driver got silver to gold in Vienna, New York and a village.
- Pay, once per course: first finish 40 XP + €10, bronze 30 XP + €15, silver 50 XP + €25, gold 80 XP + €40. A better lap 20 XP, any other finish 8 XP, so repeating a lap is not a way to farm.
- The clock runs on game time and stops while the map loads. Damage and fuel count. Ghost run is locked. Main game only.
- Save `wd-trials-v1` (cloud merge: union, faster lap per car wins), `career.stats.trials`. 1.26 ignores both. Test hook `__WD_TT('find' | 'race' | 'saved' | 'quit')`.
- [ ] Next: share a course and its times with other players, leaderboard per course.

## Finished districts fully uncovered (2026-12-23)
Matej: the test district read 100 % but only the streets near the car looked uncovered on the map.
- [x] **Driven areas looked darker than the fog**: the 2D map draws our own bright street style only for squares in memory (about 3 km around the car); the rest was OSM tiles darkened with one CSS filter, which made streets black. `makeMapBaseLayer` now repaints each OSM tile in our map colours (`MAPBASE` = OSM colour → ours), everywhere in the world.
- [x] **A finished district is uncovered completely** (2D map, 3D map, minimap, M map). It finishes at 90 % of its street cells, so the last streets, woods and parks stayed under fog. `FOG_DONE` is a mask made from the saved `done` flag + the outline; it is never saved, so older finishes are repaired without touching the save. `fogShown()` = driven or in a finished district (what maps draw); `fogGet()` = really driven (XP, % and idle explorer).
- [x] World / state / town km² count a finished district with its whole area.
- [x] **Outlines on a new device**: they are not in the cloud save, so `distRestoreGeo` fetches missing ones again (one Nominatim lookup per 40 districts, at most 5 tries).
- [x] **Blank rectangles on the 2D map**: tram lines, signs and trees are stored for more squares than the streets are; such squares painted the background blank. Only squares with streets or buildings cover it now.
- Checked: the test district, Maxvorstadt, Westminster, Manhattan, Shibuya: uncovered area = real area (136.94 km²). Hook `__WD_MAP2D()`.

## One design for all windows (2026-12-23, Matej: menu, loading, options and windows "dont look like they are fitting")
Cause: 1.39 restyled only the main screen and Career; the other windows and the driving screen kept the first look (brown and gold, capitals). Rules now: docs/design-style.md "Game screens". Skills used: `game-ui-ux`, `frontend-design`, `threejs-game-ui-designer`; `better-ui` was read for details but not added (its download carries no licence).
- [x] Loading, ready, start location, map, pause, settings, about and all driving-screen boxes share one set of colours, one font, one kind of button and one window frame.
- [x] Loading screen: your car on the planet, progress as a road, start area as a small map, plain words instead of technical messages.
- [x] Settings in five groups with switches; the map and the start picker get the whole window; pause has a key table on a PC.
- [x] Level = highway shield, skill points = gold diamond, everywhere. Drawn icons instead of phone emoji.
- [x] GPS sign no longer lies on top of the pause window.
- [x] Pins on the small round map, the M map and the 3D map use the same icons as the 2D map and the menus (`drawPin`), the map filter shows the same symbols, and the round map is drawn at screen sharpness on phones.

## Main screen and Career redesign (2026-12-23, Matej: "main menu and skill menu is not really organized nor nice to look")
Skills added: `frontend-design`, `web-design-guidelines`, `game-ui-ux` (text only, read before installing). UI/UX Pro Max was read and left out (2 MB, mostly website templates).
- [x] Main screen: the chosen car stands big on a planet of real Vienna streets (as in the logo), start controls in one panel on the right, one gold button. Career and Cards open from here, without driving first.
- [x] Account is a chip top right; the full sign-in box opens on tap, and by itself on an error or newer progress from another device. Version and build date, and online count are the bottom line.
- [x] Career: ten tabs became five groups (`CR_GROUPS`): Skills · Drive (Jobs, Races, Landmarks) · Garage (Cars, Upgrades) · Cards (Packs, Inventory) · Driver (Profile, Ranking). A new page = add its tab to a group, a `data-tab` button in `.cr-sub` and a `cr-<tab>` pane. Pages that need the world around the car go in `CR_DRIVING`; from the main menu they say "Start driving first".
- [x] Skills are roads with stops (`renderSkills`). Tap a stop to read it, then "Learn for 1 point", so a point is never spent by accident. A new skill needs an icon in `SKILL_ICO`.
- [x] Under the menu picture the hidden 3D scene is drawn only every 32nd frame (less battery and heat).
- Style: rules for both screens sit together in the CSS under "Main screen and Career screen". Base button rules use `:where()` so page rules like `.on` win. Checked from 640×360 to 2560×1080, upright phones too.
- A new car needs its big picture `assets/cars/<name>-hero.webp` (tools/menu/); without it the small picture is used.

## Street objects and trees with design skills (2026-12-23, Matej: "find skills for object design ... run our game through")
Skills added in `.claude/skills/`: `find-skills` (Vercel), `prop-artist`, `lowpoly-style`, `environment-artist`, `vegetation-artist`, `threejs-geometry`, `threejs-materials`, `threejs-procedural-geometry`. All free (MIT), read before installing.
- [x] Own street objects in `props.js` instead of Kenney / KayKit ones: bench with a back, two litter bins (they looked like brown boulders), planter, hydrant, four recycling containers with coloured lids, LED / curved / lantern street lamps, site fence, barrier, beacon, playground, stop / give-way / crossing signs, slim traffic lights. 13 fewer files to download.
- [x] Lamp lenses light up at dusk, and the light hangs at the lamp head instead of inside the post. One street keeps one lamp style.
- [x] Everything on a pavement was sunk 36 cm into it (`SW_TOP`): new `paveLift`. Speed signs also kept a wrong height when the height data came late. Fixed for all places.
- [x] Give-way signs stood upside down; signs were invisible from behind; the stop sign had no text.
- [x] Street furniture no longer on cycleways, on traffic islands or inside trees; recycling containers avoid mapped trees and walls.
- [x] Trees: root flare, limbs at different heights, finer twigs in winter, crowns lighter on top; new conifers and shrubs.
- Cost against 1.38 in the same city view: phone layout standing 167 → 150 draw calls, driving 182 → 165; PC standing 157 → 147. 3-10 % more triangles. Checked in the test district, Munich and New York. Real phone FPS still to be reported by Matej.
- [x] Benches, litter bins, bus / tram stop posts and stop shelters stand where OSM has them (`streetObjRow`, xo kinds 9-12, `placeStreetFurniture`), with the mapped facing direction, and with or without a back. New models: bench without back, stop post, shelter.
  - No extra map requests and no tile cache redeploy: the cache stores whole OSM squares, so the data was already there and was skipped. Only the query for asking Overpass directly has the new kinds (`overpassQ(..., more)`); the hashed query is unchanged.
  - Guessed benches / bins stay only where nobody mapped any in the tile and its neighbours. Stops are never guessed. A spot that is blocked (road, bike lane, tree, wall, sign) moves up to 3 m or is left out. Underground, indoor and roof objects are skipped, and so is anything beside a bridge deck.
  - Checked in Vienna, Munich, New York, Tokyo, Paris and the village Dürnstein (`__WD_FURNITURE()`, `__WD_FLOAT_AUDIT()`): none floating, none on a drawn road. Munich, phone layout, same build with and without the mapped objects: about 12 more draw calls, 4 % more triangles, no clear change in frame time.
- [ ] Post boxes, bicycle stands and bollards are in OSM too and not shown yet.
- [ ] Fuel station and café parasols still have the old look.

## New buildings (2026-12-23, Matej liked the sketch: "Go")
- [x] `buildings.js`: scheme from the sketch, built in the stream worker (`bldMesher`), drawn with one material (texture array: 256 px, 128 px on phones). Body and detail mesh per tile; the detail mesh is in `farHide`.
- [x] OSM tags reach the mesher as `row._bt` (`bldTags`, both parsers). Device map cache key is now `p11`, so saved squares are fetched once more. The Overpass query is unchanged. A house's look comes from its OSM id: same in every session and for every player.
- [x] Style per country: 14 styles on a 0.25° grid made from Natural Earth (public domain, `tools/style-grid.py`).
- [x] Buildings made of parts: a part has windows wherever another part does not cover it; raised parts and the piece above a passage get windows too; towers above a low podium are no longer blank.
- [x] Shops, police, schools: the toy-like kit models are gone, the real house stays and gets the shopfront. Churches get a bell tower with arches.
- [x] Houses on steep ground: at least 2.6 m of wall stays above the highest corner, a plain base fills the downhill side (Cairo test: 35 sunk houses → 0).
- [x] Night light, glass, wet and snowy roofs. Settings → Buildings switches New / Old (`wd-buildings`), tiles rebuild in place.
- Measured headless: worker time per tile about 4 times the old mesher (Rome 8 ms against 2 ms, desktop, in the background). Phone layout, same spot, four directions: 7-22 % fewer draw calls, about the same frame time (software renderer, so no real FPS). Audit in Vienna, Rome and Cairo: nothing floating.
- [ ] Real phone FPS, new against old (Matej).

## Start place, first load, online list (2026-12-23)

- New players start on the Ring in Vienna's city centre (`DEFAULT_START`). The start area is live OSM like every other place: no map data of a fixed place in the page or in `assets/` any more (page 130 KB smaller, 650 KB of files gone). Existing garages and saved spots are stored as coordinates and are not affected.
- [x] New players: "Start near me" is the recommended first start (Matej 2026-12-23). Location asked on tap only; the car starts on a street 300-600 m away in a random direction (never closer than 200 m), because nearby players see exact positions and the spot becomes the home garage. The real position is never stored or sent (checked: no request or save contains it). Declined, unavailable or no street: message, city centre and map stay.
- First load: the page showed static start buttons until the game script had read the save. Now `body.menu-wait` shows "Loading your game…" until `gmMenuSync` runs. An old stored copy of the page reloads itself once: the page compares its label with `version.txt` (written by the Pages workflow, always fetched fresh).
- The online list on the main screen names the town only; the rounded position is no longer sent (`livePlace`). Exact car positions still go to players within ~1.5 km, that is how they see each other.
- Pictures and examples for the site, docs and tests: use the city centre or famous places.

## Body parts (2026-12-26, Matej: "also include the car cosmetics (spoilers, bumpers, ...)")
- `carparts.js` builds every part from a few shapes, nothing is downloaded. `Shape` cuts the car's body into slices once per model and finds the nose outline, sills, boot lid, end of the roof and the wheels, so parts follow each real body. A new car needs no extra numbers. Exception: a car with its own wing gets a line in `OWN_WING` (it comes off when another spoiler is fitted).
- Look code: nine new digits at the END (e spoiler, b front, d rear, k skirts, h bonnet, o arches, q roof, y ride height, v part colour), 20 characters now, the database allows 24. Old saves and older players' codes simply have none. New choices go at the end of a list.
- Cost: at most 3 draw calls and about 2,000 triangles for a car with everything on it. First build of a set 10 to 75 ms, then kept.
- Parts dent with the body (same code as the body, `carDentMeshes`). The number plate moves onto an off-road bumper when it would be covered. Ride height only moves the body on its springs (`group.userData.ride`).
- Checked with pictures: all 16 cars, front and rear, sport and off-road set; page on PC and phone; buying at the mechanic, removing everything, an old save, a broken code; dents. Not checked: a second real player (same row as the paint, code length checked), real phone.
- My choices, not confirmed by Matej: prices (`LOOK_PRICE`, 200 to 500 euro times the car's price factor), looks only, no effect on driving.
- Ideas: parts as rewards in card packs or for levels; start numbers; headlight colours.

## Light and looks pass (2026-12-26, Matej: "change to high effort and just analyze with the various skills the whole game and make it better, visually ...")
Skills used: gamedev-craft-audit, threejs-game-ui-designer, and from skills.sh (read, not installed) threejs-lighting-and-gi, threejs-exposure-color-grading, threejs-atmosphere-aerial-perspective.
- **Cause of the flat look:** one downloaded daytime sky picture lit the world at any hour and in any weather, and no street took shadows (`receiveShadow = false` on all street parts from the worker).
- **`updateSkyLight`**: paints a small sky picture from the same formula as the sky dome (`SKY_COL`), with houses around in town, lit windows at night and what the street throws back, and hands it to `scene.environment`. Only when the sky changed enough, at most every 4 s. The blue is mostly taken out (0.82), as the eye does in the shade.
- **`updateDayNight`**: `uT` comes from the height of the sun with a real dusk (12 degrees above to 7 below the horizon). Sun against sky light about 4:1 at noon. Haze colour follows the camera: warm towards the low sun. Rain, snow and fog = closed grey sky, no stars. Manual time of day: the sun rises in the east and sets in the west.
- **Never** tie the number of lights or `castShadow` to the time of day; night is made with `intensity` only.
- **`carShade`** (one instanced draw) = soft shade under own car, traffic and other players. **`glow`** (one `Points`) = lamps, headlights, tail lights. **`retroU`** = streets and markings throw headlight back at night, less when wet.
- Streets: `mark`, `zebra`, `kerbRed` are Lambert materials with worn paint. `arrows` draws a 5 m arrow every 40 m, 12 m away from the ends. Tram groove 0.17 m, rail 0.07 m.
- Shadow map: fades at its edge; 3 samples on phones instead of 5.
- PC menus: small print at least 13 px from 1000 x 600 on. Garage sign fades from 40 to 26 m.
- Frame time before and after, same place, one after the other, software renderer: day 263 and 265 ms, night 300 and 289 ms. Not measured on a real graphics card.
- Matej 2026-12-26: the 2.29 night was too dark on his phone. Fixed the same day with numbers only, no extra frame cost: stronger moon, sky light and exposure (phones 0.08 more), lighter night sky and haze. Road beside the beam 31 to 48 of 255 on the phone layout, the same as at dusk, so there is no dark dip after sunset.
- Body part prices confirmed by Matej 2026-12-26.
- Open idea: trees that sway in the real wind.

## Full lock turns more (2026-12-26, Matej: "steering is very hard on phone, max turn does almost nothing")
- Measured in his video (rain, strip layout, 14-28 FPS): strip at full left at about 95 km/h for almost 2 s, the car turned 8 to 24 degrees per second and ran out of the bend. The input was fine; the limit in `turnRate` (real tyre grip, minus rain and soft ground) was too low for city corners.
- `turnExtra`: up to +70 % at full lock up to 144 km/h, falling to +30 % at 288 km/h, in proportion to the steering, so small corrections change little. It costs speed. Getaway 48 in rain at 100 km/h: 18 → 33 degrees after 1 s, 37 → 67 after 2 s.
- Phone strip: full lock at 85 % of the way, exponent 1.3 → 1.2, thumb followed faster (`steerInput` 18 → 26). A 0.15 s key tap at 100 km/h moves the car 2.1 m sideways (was 1.4 m).
- Time trials get a little easier; medal times were left as they are.

## Driving feel pass (2026-12-26, Matej: deep dive with the skills, "visually as well as performance, design, physics, anything")
Skills used: racing-feel, game-feel (new, from skills.sh), web-game-playtest. On asphalt nothing changed: the test bench gives the same numbers as before for all cars.
- **Jumps** (`AIR`, `airStep`, `landed`): `drive.air`, `drive.sy` = ground under the car, `drive.y` = the car. The ground is made of 6 m triangles; simply letting go made 30 hops per km. The car takes off only when it would be over 0.3 m above the ground 0.32 s ahead, or over a ledge. In the air: no gas, brakes, grip or water, 13 m/s² down. Code that needs the ground level must use `drive.sy` while `drive.air`. Measured in San Francisco: 3 jumps over 0.5 s on 8.5 km of streets at 80 km/h, 19 at 110 km/h.
- **Soft ground** (`groundLoose`, `softK`, `OFFROAD` per car): green areas of the map are soft; streets, pavements, car parks, driveways, paths and squares are not; the rest goes by `urbanAt`, the same value that colours the ground. Full effect: grip -30 %, brakes -30 %, push -25 %, rolling drag. Waypoint 47 top speed 215 → 93 km/h, Outpost 47T 185 → 150 km/h.
- **Camera** (`camFree`): measured with a scripted driver, inside a house 0.3 % of the time in Rome, under 1 m above the ground 1.3 % in San Francisco; now 0 % in both. Setting "Camera shake" (`wd-shake`), off by default with prefers-reduced-motion.
- **Engines** (`VOICE`, `VOICE_OF`): new cars need a line in `VOICE_OF`, otherwise they sound like a four-cylinder. Loudness compared by rendering each one offline.
- **Traffic, second pass** (Matej 2026-12-28, video: "cars move fast left and right if approached directly"): `npcDodge` chose the side again every frame from the sign of `pass`, so near zero every small steering move flipped it, and at low speed the nose turned up to 40°. Now one side per meeting (`ai.dg`, straight at it = own kerb, `dodgeTaken` = not into another car), held until the player is past, sideways speed at most 20 % of the rolling speed, nose `ai.evy` at most 11° and 52°/s. Real traffic in San Francisco, straight / shaky / weaving at 80 and 130 km/h: 53 changes of direction with 50 cars before, 2 with 59 after. Tests: driving/dodge.mjs (bench), driving/feel/npc3.js.
- **Seen in the same video:** `zebraGeom` had its stripes across the driving direction and always 4.8 m wide; now along it over the carriageway width. OSM crossings on service roads (`drv`, not in the road list) turned to the next big street and lay under its pavement: `crossings`, `drivewayAt`; pavements and footpaths are cut there, signs stand beside. Known rest: a footpath from the neighbouring map square is not cut. Water got 10 % of its body colour at night (black canal): `makeWaterMat`; `mats.park` pales at night.
- **Traffic** (`npcDodge`, `npcBump`): head-on swerve up to 1.3 m away from the player's path, side-neutral. Shoved cars inside a house: 8 of 11 before, 0 of 9 now.
- One drawn frame is cut into several driving steps when the car would move more than 1.7 m in it.
- Not judged yet: the feel and the sounds on a real phone and with real speakers.
- Open idea: the same air physics for stunt ramps.
- **Air bonus** (`JUMP`, `jumpTrack`, `jumpReal`, `jumpLand`, `jumpTick`; Matej 2026-12-26: "Include also air bonus, jumps are pretty nice"): 25 XP × seconds^1.5 (0.7 s = 15, 1 s = 25, 2.2 s or more = 80), at least 0.7 s and 0.5 m high, paid 0.4 s after landing, void after a crash (car / 3rd post), the same crest again after 60 s. Race visits show the message only. Stats `jumps`, `bestJump`, `farJump`.
  - Air time cannot tell a crest from a fault in the height data (both 0.7 to 1.2 s), so `jumpReal` reads the ground driven over in the last 40 m and under the flight, one sample a metre. On a road: never steeper than 36 % (the steepest street in the world has about 35 %, false ridges 40 to 60 %), no dip over 0.35 m in front, and a climb that did not start just before the take-off. Beside a road a steep bank counts from 2 m height. At least 0.5 s on the wheels since the last hop of 0.3 s or more.
  - Measured with the real code on every road around the start point at 80/110/150 km/h: San Francisco 28 of 30 long jumps pay, Rome riverside and a bumpy city motorway 2 of 40. Test: driving/feel/pay.js and live.js.

## Steering and physics pass (2026-12-23, Matej: "Make the steering better and more fun, also check physics and mechanics")
Skills used: racing-feel, web-game-playtest. Measured with the real functions at 60 Hz, before → after (Hop 36 unless noted):
- **Steering asked for up to 7x more than the tyres could give**, the rest was cut off. At 100 km/h 14 % of the phone strip was already 90 % of full steering; now 92 %. Input (`drive.steerIn`, -1..1) is a share of the tightest possible turn (`turnRate`: steering lock when slow, tyres when fast). `drive.steer` is only the angle of the visible front wheels.
- Letting go: car straight after 0.45 → 0.25 s. A 0.15 s key tap at 100 km/h: 2.8 → 1.4 m sideways. Keys ramp (`steerInput`), a finger is followed closely.
- Grip grows with speed (`latGrip`, up to +30 % from 144 km/h). Braking helps the nose turn in, full power runs a little wide. The medal times of time trials were left as they are.
- Braking with full steering above 60 km/h always started a slide. Now only a short stab (< 0.25 s) followed by gas does; holding the brake just brakes.
- Walls, trees and posts: a flat 15 % speed loss per frame (depending on the frame rate) stopped a 10° graze at 80 km/h dead. Now friction follows the push into the wall (`slideAlong`) and the nose turns along it: 80 → 78 km/h. Frontal hits are as hard as before.
- Hills: no effect at all → half of the real pull (`drive.grade`, smoothed). Parked cars do not roll; a wrecked Hop 36 still climbs 25 %.
- Pushed backwards faster than reverse gear + brake: speed jumped to 32 km/h in one frame; now it brakes.
- Camera looks a little into the bend; the wide-angle speed effect counts the car's own top speed, so slow cars feel faster.
- Phone: a thumb landing near the middle of the strip starts from straight ahead; past full lock the middle follows the thumb, so turning back works at once. Gas, brake and handbrake are one pedal box (`bindPedals`): roll from gas onto the handbrake and the gas stays on = one-thumb drift.
- Tested: real multi-touch (Pixel 7 landscape), scripted laps in London, Rome, San Francisco and Tokyo (all finished, no hits; steering corrections per minute about halved against the version before). Not tested: a real phone.

## Credits (2026-12-23, Matej: "if I just credit them somewhere (maybe in About) it's OK?")
- [x] About lists every source: OpenStreetMap (ODbL), Open-Meteo (CC BY 4.0), all height-data sources in the wording the Terrain Tiles project asks for, models, textures, fonts, icons.
- [x] "© OpenStreetMap contributors" also stands on the main screen (not on a phone held sideways, no room), the 3D map and the big map (M); the 2D map already had it.
- A new data source needs its line in `#credits` (index.html) and in assets/CREDITS.txt.

## Smooth start and loading hints (2026-12-23, Matej: "let the game start with the prompt ... right now it takes a couple of seconds and lags")
- Cause, measured with the draws stubbed: (1) shaders of cars and people were compiled on the first driving frame, (2) all start tiles were grouped (`batchTile`) 2-4.5 s after the start because `tileUpkeep` only ran in 'play', (3) the idle explorer waited 3 s, then parsed raw OSM squares on the main thread (80-127 ms freezes, one after the other) when his streets were not saved on the device.
- [x] `settleStart()`: (1) and (2) now happen behind the loading card (at most `SETTLE_MS` 6 s; `__WD_METRICS.settleMs` / `settleLeft`). Tile upkeep and fog hiding also run on the ready screen.
- [x] Idle explorer: download, parsing and the drive run in a worker (`idleWorkerSrc`). `idleBoot` starts it with the loading screen, `idleDeliver` pays and opens the report in `enterPlay`. Nothing is paid or uncovered before that, so closing the page while loading loses nothing. Streets are fetched ahead on the main screen. If they are late, the game starts anyway and the report follows; never during a race or time trial. A level-up is a line in the report instead of a banner behind it. Leaving the page open on the main screen for 10 minutes or more counts as being away too.
- [x] Loading hints: `LOAD_HINTS` (computer / phone text, optional condition), 8 s each, "Next hint" button, the next start continues in the list (`wd-hint`). When a rule or key changes, change its hint.
- New functions used by the worker must be in the list in `idleWorkerSrc` (they are copied with toString).

## Tank button and full screen button (2026-12-23, Matej)
- [x] Tap the tank: route to the nearest gas station, measured by road (`nearestFuelByRoad`; roadside garages count, they sell fuel). Tap again: route cleared. With a job running, the job's route comes back (`routeEnd`), also after stopping at a station. Not during a race.
- `gps.dest.fuel` marks such a route; `renderGpsHud` lights the tank up. A pick-up, a job end or a cancelled job leaves a fuel route alone. New code that ends a job must keep that check.
- [x] Full screen: until now only in Settings and only in the phone layout. Now `.fs-btn` on the main screen, next to Pause / Map on phones and under the clock on PC. The same button goes back. After leaving with the button, "automatic full screen" stays off until the page is opened again or the button is used.
- `touchend` instead of `click` on phones: a second finger never makes a click, so the button also works while GAS is held. Where the browser cannot do it (iPhone, in-app browsers) a message says what to do.

## Map question marks and filter (2026-12-23, Matej: "completely in the border color ... include filter option on maps")
- [x] Unfound sights are filled with their tier colour (`LM_TIER`, dark "?") on the minimap, M map, 2D and 3D map, in the street and in Career → Landmarks. Found ones keep the dark star with a tier ring.
- [x] Filter button on the M, 2D and 3D map, one choice for all maps (`MF`, `mfOn(key)`), saved on the device as the hidden groups (`wd-map-filter-v1`). A new kind of map marker needs its line in `MF_GROUPS` and an `mfOn` check where it is drawn.
- "Best sights" = Famous + World-famous only. The 2D map draws the 80 nearest sights after filtering, so it then reaches much further out (up to 25 km).
- Always shown: car, route, destination, running job, and the floating "?" in the street. Test hook `__WD_MF([hidden keys])`.

## Missing parks (2026-12-23, Matej: "there is a park in front of the school and its missing here")
- [x] Incomplete squares were saved on the device as finished. When the map servers fail, the loader falls back to an emergency answer with roads and buildings only; that was stored and never asked again, so the place stayed without parks, trees, benches, lamps and stops. Now such squares carry `_part`: shown, never saved, asked again after 10 s, 20 s, 40 s … (`retryPart`) and swapped in place. The same goes for a square with a failed quarter in `fetchOsmMap`.
- [x] The quick start answer (`fetchPinOsm`) is roads and buildings only as well: it is no longer saved. It also crashed since street objects were added (`streetObjRow` missing in `workerSrc`), so it never helped; fixed. The full map now loads alongside it.
- [x] Park and wood relations that cross the edge of a download lost part of their outline and were dropped (Parc de la Ciutadella, Retiro, Villa Borghese). `tcMerge` joins the pieces of neighbouring squares; what is still open is fetched after the square is on screen (`completeGreens`).
- [x] Such a park outline covers its lakes and paths, so grass now lies under water, footpaths and cycleways (height + polygon offset), and guessed trees keep off lakes and paths.
- Device cache key is now `p12` (everything saved before is fetched once more). Saved squares older than 30 days are shown at once and refreshed in the background (`_at`, `OSM_STALE_MS`). New green tags: `greenery`, `flowerbed`.
- Replay (headless, Barcelona, map servers blocked, then back): before 68 incomplete squares saved and still empty; after none saved, 72 green areas and 585 objects filled in within a minute. Madrid Retiro, same view: 138 → 116 draw calls, 133k → 139k triangles. Real phone FPS not measured.

## Route goes away on arrival (2026-12-23, Matej)
- [x] Every route is removed when the car gets there (`gpsArrive`): map pin, sight, dealer, mechanic, gas station. With a job running, the job's route comes back.
- Also when the destination is off the street (park, yard, big site): the end of the road part counts (`gpsRoadEnd`), but only once the map there is loaded.
- Not touched: a job's own route (ends at pick-up / drop-off) and the way to a start line (ends when the race starts).

## 3D map loads the whole view (2026-12-23, Matej: "when zoomed out, it should load more tiles")
- Cause: the 3D map only drew the squares already streamed for driving (~1 km around the car) and never asked for more; zoom stopped at 1.3 km and dragging at 1.1 km from the car.
- [x] Own loading in three layers (`m3Tick`): coarse AWS heights (`mapY`), the OSM picture tiles of the 2D map in our colours for any distance (`m3Raster`), and 600 m blocks of 3D streets and houses near the view centre (`m3Blocks`). Zoom out to 8 km, drag up to 15 km from the car.
- [x] Note at the bottom: "Loading map…" (view not filled yet), "Loading buildings…" (only 3D houses still coming), or that a part could not load and is tried again.
- Few requests: only the place you stop at, pictures only where no 3D block is, blocks from memory → IndexedDB → shared tile cache, no blocks above `M3_DETAIL` (2.6 km). Downloaded blocks are kept for driving. Everything drawn is freed when the map closes.
- [x] The route on the 2D and 3D map runs to the destination (`gpsWhole`); it ended where the loaded roads ended.
- [x] Open Road: the 3D map is no longer dimmed (it has no fog of war).
- Rules: use `mapY()` in the 3D map, never `groundY()` (that downloads the fine driving heights for every place looked at). Test hook `__WD_MAP3D_LOAD()` (`pending` 0 = view complete).
- Open: FPS of the zoomed-out map on a real phone.

## Every square complete (2026-12-23, Matej: "check for each tile if its 100% loaded, until that it should keep updating ... in a smooth way")
- [x] `tileCheck()` looks at every loaded square once a second (`tileIssue`): map data (`osm._part` / `_fetched`), build steps (`userData.faults`), heights, models (`userData.kitMiss`), shown. Test hook `__WD_TILES()`; the performance overlay has a "Map x of y squares complete" line.
- Downloads are asked again by their own loader with growing pauses, at once when the device is back online. A failed build step or a late model means one rebuild of that square through the normal build queue: one at a time, nearest first, only while nothing else is being built, at most 4 tries; the old square stays until the new one is ready.
- [x] Fixed on the way: a failed build step was lost for good; an open lake or river outline was saved as complete; cut-off outlines were asked for only once (`completeLater`); half an XML answer counted as complete; a hanging height download kept squares hidden, a failed one was asked again nonstop; models and textures had one try (`loadGlb`, `ImageLoader`: 3, street models also later: `kitLate`); emergency squares stopped asking after 10 tries.
- New per-square build work goes through `step(name, fn)` in `injectStreamChunk`; a new street model that can fail needs `late(url, set, use)` in `loadKit`.
- Measured (headless, Barcelona): the check takes 0.02 ms for 37 squares, once a second. A normal start asks for exactly as much as before (map cache 41, OSM API 7, heights 57). With heights, two model files and the build steps of two squares failing: 37 of 37 squares complete again, nothing floating (about 3 minutes at 1-3 FPS; the pause between repairs is 5 s below 40 FPS, else 1.5 s). Real phone FPS not measured.

## Building types on the maps (2026-12-23, Matej: "include in map also building types and categorize properly", off by default)
- [x] 16 categories (`BP_CATS`) on the round map, M map, 2D and 3D map, own section "Buildings" in the filter with All on / All off. Tap a pin (2D, 3D) for the name and "Route here".
- Data: `placeCat` / `placeRow` turn OSM tags into rows `data.mp` = [x, z, category, name, what, 1 = building type only]. Before, hotels, museums, gyms and offices were dropped while reading. No new download: the squares already hold them. Device cache key is now `p13`, so saved squares are fetched once more.
- Left out: homes (every second house), offices and halls without a name. Fuel, repair and dealers keep their own pins.
- Tidy: `bpAround` joins double entries (grounds + building), gives a pin to the more important place where two are too close (order of `BP_CATS`), the rest are dots. Rounded squares = buildings, circles = game pins, which stay on top and larger.
- 2D map: from zoom 16 the squares in view are loaded too (`bpLoad`: memory, device, shared tile cache; two at a time, nearest first).
- Filter save: `wd-map-filter-v1` lists what differs from the default; a section with `off: true` starts hidden. "Show all" is now "Reset".
- Skills: game-ui-ux; `maplibre-cartography` read for its icon and hierarchy rules, not added (written for another map library, no licence in its download).
- Test hook `__WD_BP(x, z, R)`.

## One tap, one action (2026-12-23, Matej's play test)
- [x] Phone: tapping the level display opened the Career window and closed it again, because the same tap then landed on the window's X. Fixed for every window with a tap latch: a click only counts in a window or panel that was already open when the finger went down.
- [x] Same family: holding a driving button (fuel gauge, job offer, race buttons) longer than 0.4 s acted twice. New buttons that act on `pointerdown` use `pressOnce()`.

## Website redesign (2026-12-24)
Matej: rework the page with web design skills, categorise and highlight the main features, better pictures, Shibuya looked too wild.
- [x] Five categories, each a road sign: Real world (blue), Drive and race (green), Career (yellow), Explore (brown, the colour of signs for sights), Play together (white). The gantry under the top picture is the table of contents. Everything not in the game yet is only in "Coming later" (orange). A new feature = one `<div>` in the `.more` list of its category; only a main feature gets a picture.
- [x] Top picture: four cities, each by day, at dusk and at night. The page works out the height of the real sun there (`sunHeight`: above 8 degrees day, above -5 dusk, else night) and shows the fitting picture. Files `city-<name>-<day|dusk|night>-<1920|960>.webp`; a new city needs all six plus a button with `data-ll` and `data-tz`.
- [x] All pictures new, from version 1.77. Shibuya is shown from above by night: the ground around the crossing is still cut up at street level.
- [x] The car picker uses the game's own pictures (`../assets/cars/orvan-*-hero.webp`). Names, speeds and prices are copied from `CAR_SPECS`: change both. The course outlines are drawn from `WORLD_COURSES`.
- [x] Font Overpass (from road sign lettering, OFL), served from `site/fonts/`; the site no longer loads anything from Google Fonts.
- [x] (see "Ground and roads worldwide") Seen while taking pictures: San Francisco's cable car slots show as open trenches in Hyde Street; mountain roads above Hallstatt break up on the steep slope; street level at Shibuya crossing.

## Invite a player and player counts (Matej 2026-12-24)
- [x] Main screen: a line under the logo with players online, players near your car and the three busiest towns. It replaces the small line at the bottom. Technique and cost: docs/cloud-saves.md "Player counts".
- [x] "Invite" in the main menu row: share (the phone's own share window) or copy the link. "Meet near my car" is off every time the window opens; only when switched on does the link carry a place, rounded to 0.01 degrees (about 1 km), behind the # so no server sees it.
- [x] Whoever opens such a link gets "Start near your friend" (new players, becomes the home garage) or "Travel to your friend" (needs a travel ticket). Both open the map there and the player picks the street.

## Release notes (2026-12-24, Matej: "keep track of release notes ... for all versions you can")
- [x] `docs/release-notes.md` = one section per version, 0.01 to now, traced from the deploy logs and commits of each run. Shown at `/about/releases.html`.
- Every push adds a `## Next · Title` section on top. `.github/scripts/stamp-notes.mjs` gives it the version and date in the published copy, and warns in the deploy log when it is missing. The next change replaces that heading with the real one, copied from the live `/about/release-notes.md`.

## Nitro (2026-12-24, Matej: "nitro boost or speed boost, can be obtained at mechanic and upgraded with skill tree. Refills slowly when not used and upgrades make duration longer")
- [x] Part `nitro` in `UPGRADES` (one stage, 500 x the car's parts factor, per car). Skill `nitro` in the Racer branch, 5 levels, needs no other skill. Code: `NITRO`, `nitroTick`, called from `updateDrive`.
- Numbers (first guess, not confirmed by Matej): 3 s + 1 s per level; 1 s of boost refills in 10 s, starting 1 s after the last use; push 1.6 m/s2 + 35 % of the car's own; top speed +15 %, at most +30 km/h. Hop 36: 0-100 in 4.8 instead of 9.8 s, 160 to 184 km/h. Overdrive 48S: 342 to 372 km/h.
- Control (Matej 2026-12-24: "double gas activates nitro and double deactivates", ring around gas = amount left): `gasTap` gets every press of Gas, W, arrow up and the round pad. First press under 220 ms, gap under 240 ms. It also stops after 0.8 s off the gas (my addition) and keeps the rest. PC: Shift held works too. No nitro while braking, on the handbrake, without fuel or while the map ahead is loading. An emptied bottle works again after letting go.
- Allowed in time trials and online races, like all parts; each start fills the bottle.
- Gauge = full ring around Gas (round pad: around the pad, PC: around the speedometer). Flames = one mesh, one draw call. The wider camera view is off with "reduced motion".
- [x] Touch controls redesigned at the same time: look and layout only, the steering numbers in `bindSteer` are unchanged. Touch zone of the steering strip and the pedals is larger than what you see. "Drift" = the handbrake; the round pad had none before. Checked for overlaps at 360x640, 412x839, 740x360 and 863x360.
- Tests: `/mnt/project-files/world-drive-tests/driving/nitro.mjs`, hook `__WD_NITRO()`. Without nitro the driving bench gives the same numbers as before.

## Friendlier and more fun (2026-12-24, Matej: "check whole game for more user friendliness as well as being intuitive and fun")
Played as a new player on desktop and phone with the skills gamedev-craft-audit, web-game-playtest, game-ui-ux and experience-engine; also read tutorial, game sound, gamepad and UX writing skills from skills.sh (not installed: most have no licence).
- [x] Driving help `COACH` (gas, steer, brake; one line, ends by doing it, Skip). New = under 0.5 km, level 1, no `wd-coach-v1`. No job offers while it runs or while a big banner is up, and none in the first 15 s of any start.
- [x] Stuck help: gas or brake held 2.5 s with under 1 m moved shows "Back on the road" (also R / LB).
- [x] Reward sounds `sfx(name)` with importance (several at once: only the biggest). `audioUi()` was called in races but never existed. Own bus `audio.ui`, so they play over menus.
- [x] Gamepad `padPoll` (standard mapping): `pad` is read in `updateDrive` next to keys and touch; buttons press the matching key. Menus: `padMove` picks the nearest control. Unplugging pauses.
- [x] Hidden tab pauses and suspends the sound (not in online races); window blur lets go of all keys.
- [x] `wd-graphics`, `wd-shadows`, `wd-volume`, `wd-sfx`, `wd-buzz` are saved; the first three used to reset at every visit.
- [x] Big banners take turns: `bannerShow(el, ms)` / `bannerDrop(el)`.
- [x] Landmarks page asked for its data only while driving, and opening it pauses the game, so it could show "none within 25 km".
- [x] Cars page: next car and money to go. Job line: "stop in the ring" under 30 m.
- Tests: `__WD_COACH()`, `('start')`, `('tick')`; for a gamepad replace `navigator.getGamepads` by a stub. The driving bench gives the same numbers as before.
- [x] Job offers (and banners, and the driving help on phones sideways) hid the street name and goal (Matej 2026-12-24: "job offers make street name and stuff disappear, fix it and take care of design"). The top middle is now one column, `hudStack()` + `HUD_STACK`: each thing hangs under what is above it, measured with a ResizeObserver, nothing per frame. New pop-up there = add its id, no fixed `top`. `--hud-y` = end of the column, for drift, cruise and reward texts.
- [x] Level up covered the road (Matej 2026-12-24: "When driving and leveling up screen is so big you cant see road, fix it nice"). Level up, landmark, district and daily challenge now share one slim strip `.rw` (icon, name, one line of rewards) in the `HUD_STACK` column. `bannerShow` also waits while a job offer is open (`bannerNext` after accept or skip). `coinBurst` has half the coins, smaller.
- [x] Top bar (Matej 2026-12-24: "Make on top like a top bar with a the stuff we have now. When new level or similar pop up, they got almost over whole screen", and "cant see properly from crash free text"). Cause on a phone sideways: street panel, road works, reward strip, drift, steady, crash-free and +XP texts were all stacked in the middle, down to the car. Now `#top-bar` (46 px on phones sideways, two rows upright, 52 px on PC) plus `#hud-l`, `#hud-r` and a one-line middle column. The route arrow is in the bar, so it no longer covers the performance overlay. The race clock and its buttons are in the bar as well.
- [x] Streak badges (Matej 2026-12-24: symbols instead of text, the border = hits until the streak is lost): `badge(id, o)` draws `#drift-hud` (wheel nut), `#clean-hud` (shield) and `#cruise-hud` (round sign) in `#bdgs`. Border: `postLimit()` pieces on the right, `nerves + 1` on the left, `.used` for hits inside `POST_WINDOW`; filling = time. `badgeHit()` / `badgeLost()` replace the hit and "lost" texts, which stay as fallback when no badge is visible. XP texts: `POP_SYM` gives the symbol, the name shows three times per device (`wd-symbols`). Own drawings: `#i-b-…`. Top bar is a soft gradient without a bottom line.
- [x] Distance to the destination on the driving screen (Matej 2026-12-25; replaces "only on the map" for the distance, the driving time stays on the map): `#gps-end` under `#gps-dist`, text from `gpsEndTxt()` (`routeLeft()`, "~" = straight line while the route is looked up). The job line shows a distance (`.jd`) only while the arrow leads somewhere else.
- [x] Exploring XP in one line (Matej 2026-12-27): `xpPop()` adds up "Exploring" and "Block uncovered" in `popSum`, class `.wd-pop.sum`, ends `POP_QUIET` (4 s) after the last new ground. Another reward that repeats often: add it to `POP_STACK`.
- [x] General goals removed (Matej 2026-12-29): no more `GOAL_START` / `GOAL_LOOP`, goal card or goal rewards. `#goal-line` shows only an open daily challenge (`dayLine()`), nothing once all three are done. The car list on the main screen holds only owned cars, dealers keep the full list.
- [x] Main screen car choice with pictures (Matej 2026-12-29): one big picture of the own, changed car, arrows / swipe / arrow keys instead of the name list. `carStep`, `carPics` (pictures drawn once, Cache storage `wd-car-pics`, a week or until the look changes; a car's model is only loaded for its picture and freed again). The car is taken over 0.5 s after the last step.
- [x] Pause screen without the traffic button (Matej 2026-12-29): traffic is only in Settings. Phone buttons sit in pairs, all visible without scrolling.
- [ ] **Crash damage always on** (Matej 2026-12-29, later): remove the Settings switch "Crash damage" (`#set-damage`, `settings.damage`), a crash always damages the car, "a little bit harder and realistic". Players who saved "off" must get "on"; also change the roadmap line "Crashes" that says it can be switched off.
- [ ] Rain and city sounds.

## To-do list check (2026-12-24, Matej: "to do list seems not to be up to date")
- [x] docs/roadmap.md compared with all release notes, this file and the code. Every thread had added its own line, but nobody re-read "Planned", and only the release notes were checked at a push.
- [x] New: `.github/scripts/check-roadmap.mjs` warns in the deploy log when a release note goes out while the roadmap is the same as the live one. `tools/todo-copy.sh` writes Matej's pinned copy.
- Matej's older ideas that were only in this file are now on the roadmap: XP far from cities, things to collect, real phone drives, races with contact, house numbers, saving the home area, one-tap problem report.

## Daily challenges (2026-12-24, Matej: "daily rewards which give more money and xp ... fun and not too boring and not always same daily tasks")
- [x] Three a day, one per list in `DAILY` (work 9, explore 10, thrill 11), the same for everybody on that date. `dayOrder` plays each list to its end in two shuffled halves, so nothing returns for at least 5 days (below level 3 taxi has a stand-in, which can come sooner). Each has 1 to 3 targets.
- New challenge = one line in `DAILY` with `on: {event: (a, x) => new progress}`. Events come from `dayEv(name, x)`: job, street, road, landmark, block, drift, chain, near, stop, trial, race, crash, drive (every frame), sec. Adding a line changes the order of that list from then on, nothing else.
- Numbers (first guess, not confirmed by Matej), at level 1: effort 1 / 2 / 3 = 60 / 100 / 150 euro and 120 / 200 / 300 XP, golden = double, all three = 150 euro + 300 XP + stamp, 5 stamps = 1 skill point. All of it + 4 % per level, at most x2.2. 2x cards count.
- One swap a day. Ends at local midnight. Saved in `career.day`, `career.stats.daily`, `career.stats.fullDays`, inside the career save.
- Goal line: starter goals first, then today's open challenges in turn, then the endless goals. Page: Career, Drive, Daily, also "Daily" on the main screen.
- Not possible in a race visit: everything that needs the career, only finished courses and races count there.
- Test hook `__WD_DAY(cmd, x, y)`: 'ev', 'set', 'swap', 'plan', 'new', 'letter'.

## Trees fall (2026-12-24, Matej: "trees should fall off if hit multiple times or keeping driving into them")
- [x] `FELL`, `treeBump`, `updateFelling`. Each hit adds `treeWear(speed into the trunk, tree height, car mass)`, pushing with the gas (or reverse) adds time; at 1 the tree breaks. Numbers (first guess, not confirmed by Matej): 9 m tree = 3 hits at 40 km/h, 2 at 80, 1 above about 110 km/h, or 2 s of pushing.
- A touched tree leaves its tile's instances and is one loose mesh until it is calm again (back into the tile, still leaning) or cleared (14 s on the ground, then it sinks). Nothing runs while no tree is touched. Stumps: one instanced mesh, newest 48.
- Falls away from the car, turned up to 60 degrees where a house stands; with no room it leans on the wall. Follows the slope.
- Traffic and trams stop for a lying tree (`fellGap`); the player drives through the branches and is slowed.
- Felled trees stay away for the visit (`FELL.gone`), not saved, not shared with other players online.
- Tests: hook `__WD_FELL()`, scripts in /mnt/project-files/world-drive-tests/trees/.

## Speed pass 3 (2026-12-26, Matej: "run a deep dive into performance ... make it better")
Test drive in headless Chrome, drawing calls stubbed, recorded map data, 110 km/h, old and new one after the other.
No graphics card there, so this is the game's own work per frame, not the FPS of a real device.

Vienna by day = median of four alternating runs against 2.29. The other rows are one run each against 2.28: this machine is noisy
(the same build gave 5.7 to 8 ms), so read them as a direction, not as exact numbers.

| | before | after |
|---|---|---|
| Work per frame, Vienna, day (average / 95 %) | 8.4 / 15.0 ms | 5.9 / 11.9 ms |
| Same at night | 9.1 / 16.7 ms | 7.5 / 13.5 ms |
| Phone layout | 9.1 / 15.3 ms | 6.6 / 11.9 ms |
| New York | 7.1 / 15.2 ms | 6.6 / 14.1 ms |
| Frames over 16.7 ms in 12 s (Vienna, day) | 17 | 5 |
| Sent to the graphics card (Vienna, day) | 24 MB/s | 16 MB/s |
| Draw calls per frame (Vienna, day) | 265 | 223 |
| Click to "Start driving" | 8.0 s | 5.0 s |
| Squares in place after a jump at 5 FPS | 28 of 45 after 14 s | 45 of 45 after 11 s |

What costs less now, and the rules that keep it so:
- **Driving screen texts:** every text was written again each frame and made the browser lay the page out again. Texts that can
  change per frame go through `setTxt` / `setHid`, which only touch the page when something is different.
- **Round map:** pins are painted once and copied (`PIN_PICS`), the N moves by `transform`.
- **Traffic lights:** masts are instanced with a simple stand-in further away (`signalMastFar`). `resignal` knows about it.
- **Map squares are grouped before they are shown** when they are over 150 m away (`holdForGroup`, `showChunk`), but only while frames
  are fast and the queue is short (`groupFirst`): with slow frames or after a jump the squares themselves come first.
- **Pages:** at most 131,072 vertices, double when they grow, and are cut back rarely. Sending a grown page again was the biggest upload.
- **Dark lamps** keep fixed position values (`calmLamps`), so three.js does not send them again.
- **Start:** heights and models load next to the streets instead of after them, four squares at once from the shared cache, and the
  scene is not drawn under the loading card. The game also starts when every model fails to load (tested).
- **Slow devices:** building gets 12 to 25 % of a long frame (`meshJobBudget`) instead of a flat 3 to 8 ms.
- Shader errors are only looked up with `window.__WD_SHADER_CHECK = 1` set before the page loads. Use it when changing a shader.

Tried and dropped: reserving page room behind the loading card (no fewer uploads). Real FPS on Matej's PC and phone is not
measured.

**Resolution steps** (`updateDynRes`, same day): a step took 50-70 ms on Medium and 85-105 ms on High (headless, 1600 x 900 at 1.5 and 2),
because a canvas that gets a new size loses its picture memory, once for the width and once for the height. Now 0.1 ms: the canvas
keeps the size for the limit, a lower sharpness is drawn into its bottom left part (`fitPicture`) and a CSS scale stretches that part over
the screen. High keeps the full canvas and only changes the composer's buffers (4-9 ms on the next frame). Rules: `renderer.getPixelRatio()` is
always the limit, the real sharpness is `dynRes.pr`; use `screenRect()`, never the canvas' own rectangle; after a `setViewport` on the
screen call `fitPicture()`; sizes in drawn pixels take `pictureScale()`.

## Phone FPS from a video (2026-12-26, Matej: "Mostly around 30fps while driving ... make it smooth again")
The speed display in his video (version 2.32, night, rain, Medium): 15-25 FPS, frames of 40-65 ms, the game's own work 20-33 ms of that.
Half the pixels gave 25 instead of 22 FPS, and the frame time did not follow the draw calls (136 to 684). So the main thread is the likely limit:
in a copy of that drive (`drive2.js`) the browser's main lane is also busy twice as long as the game's own code.
2.25, 2.28, 2.29 and 2.32 cost the same to draw (208-221 ms per picture in the software renderer): the new light was not the cause.

Copy of the drive: phone layout 914 x 411 at 2.625, night, rain, ghost skill, route, 110 km/h, processor slowed 3 times. Live 2.34 (6 runs) against
new (2 runs of the final state):

| | before | after |
|---|---|---|
| FPS | 15.1-19.6, median 18 | 23-25 |
| Draw calls per frame | 470-560 | about 315 |
| Main thread per frame | 51-66 ms | 39-43 ms |
| View distance (fog, average) | about 615 m | about 590 m |

- **Two faults from speed pass 3.** The share of long frames for map building started at 40 ms per frame, so it ran on a phone all the time: now only over 80 ms.
  And squares were grouped only with fast frames and a short queue, which a phone never has: now up to 80 ms per frame and 80 waiting jobs.
- **Shader order** (`setOpaqueSort`, `shaderNo`): solid things are drawn shader by shader, 98 -> 67 changes per frame.
- **Lamps that never shine** (`lampSpots` over `lampShadows()`) are invisible, so shaders do not count them.
- **Page:** the ghost glow moves only its opacity (a moving `box-shadow` is painted in every frame), XP and fuel bars use `transform`, the turn sign
  keeps its pictures while the metres change. Round map every 3rd frame when frames are slow. Moon shadows every 4th frame on slow phones.
- **Sharpness:** a lower one is only undone at a steady 30 FPS (a locked screen), not whenever a busy street hid the gain.
- **Fog:** a square that is only being grouped counts as finished, or the fog moves in front of it.
- **Speed display:** `page` = browser work after the game's code, `chip` = graphics card time (EXT_disjoint_timer_query_webgl2, n/a where missing).
  If `chip` is near the frame time in the next video, the graphics chip is the limit after all; then shaders and shadows are next.
- [x] Real FPS on Matej's phone after this: his second video (2.35, dry night, 110 s): middle value 48 FPS, was 14-27 (in rain, so not the same drive).

### Second video (2026-12-26, Matej: "Way better")
Read from the speed display twice a second. Frame 21.9 ms on average = game 11.2 + page 4.1 + 6.6 not on the main thread. 46 FPS with all squares
built, 32 with four or more still open. Sharpness fell from 1143 x 514 to 800 x 360 without any gain. `chip` is n/a on his phone (Chrome on Android).
- **`:has()` rules on the driving screen are gone** (`#hud:has(...)`, `.loc-1:has(...)`, `body.phone:has(...)`, `#gps-dist:empty +`): each new text made the browser
  restyle about 300 elements. Style work 4.7 -> 0.7 ms per frame (processor slowed 3 times). Classes set by the code instead: `perf-on`, `no-touch`, `pop`, `off`, `none`.
  Do not add `:has()` or `:empty` rules that look at the HUD.
- **Smoke and sparks** (`fxPool`): one instanced draw per pool, was one sprite with its own material per puff (up to 70). Many of the slowest moments
  in the video were drifts. Test drive with as much smoke as a drift (`cmp.sh --drift --hud --smoke`), everything below included, median: 23.0 (5 runs) -> 25.4 FPS (8 runs, 22.5-31.8). A first single pair said 21.8 -> 30.4: luck, always run several pairs. Same pictures, day and night (difference 0.02 of 255).
- **Skid marks:** only the new mark is sent to the graphics card, not all 700.
- **Map building** (`meshJobBudget`): `room` also leaves time for the page (`jobFrame.page`, measured all the time by `perfPage`).
- **Sharpness** (`updateDynRes`): not lowered while the main thread fills more than half of the frame.
- [ ] Real FPS on Matej's phone after this.

### Motorway (2026-12-27, two pictures from Matej's phone)
City motorway at 111 km/h: 30 FPS, 454 draw calls, draw 16.2 ms. Motorway bridge at 12 km/h: 60 FPS, 137 calls, 9.8 ms.
Test: `cmpm.sh` (city motorway in Vienna, `a23.json`, 110 km/h, day, phone layout, processor slowed 3 times) and `cmpc.sh` (city, night, rain). Medians of 4 to 6 runs each, live 2.41 against new:

| | motorway before | after | city before | after |
|---|---|---|---|---|
| FPS | 28.9 | 31.4 | 19.4 | 23.2 |
| Draw calls per frame | 310 | 209 | 565 | 270 |
| View distance (fog) | 517 m | 524 m | 549 m | 517 m |

- **Cause:** squares were only grouped with fewer than 80 waiting jobs. A fast drive has 70 to 120, so 4 of 36 squares were grouped. Limit now 240 in
  `tileUpkeep`, and `pumpMeshJobs` runs one grouping step first in every frame (up to 2 ms on top of the budget). `groupFirst` keeps 80: hiding squares until they are grouped is only good when the queue is short.
- **Ground:** the road beds of 2.41 made ground work about three times as much on motorways (34 -> 95 ms per second). A rebuild had no square, so it ran before
  everything else, and half of the rebuilds changed nothing. `terrain` jobs now count as their nearest square, one square per step, and `rebuildTerrainHeights` skips normals and upload when no height changed.
- **Normals:** `computeVertexNormals` runs on plain arrays (same result as three.js, checked on 106 ground squares).
- **Budget:** `meshJobBudget` counts in beats of the screen: a phone that needs two beats anyway may use the rest of the second one.
- Together with the walls of 2.43, measured later on a busier test machine: motorway 24.7 (3 runs) -> 27 FPS (4 runs, 22.9-28.8).
- Checked: ground heights equal `groundY` after a drive, float audit 0 off on the motorway, same pictures by day and night.
- [ ] Skip a re-drape when the ground under a square did not change (it takes the groups apart; about half of the grouping is done twice).
- [ ] Real FPS on Matej's phone after this.

## PC lag pass (2026-12-24, Matej: "fps or it lags quite often. more than on phone it seems. do a deep dive")
Measured in headless Chromium, 1600 x 900, PC layout, city centre at 110 km/h, graphics card work left out. FPS on a real PC still to be reported by Matej.
- [x] Lamps: a computer has 17 point lights + 4 spotlights, and every lit pixel worked all of them out, also by day at intensity 0. `lights_fragment_begin` / `lights_pars_begin` are patched before the first shader (top of the renderer code) to skip lamps without light. Same pixels by day and night. **Check on a three.js update.**
- [x] Number of shadow-casting lamps depends on the graphics setting only (`lampShadows`), not on day or night: each change rebuilt ~45 shaders. (1.94 built the night versions ahead with `nightShaders`; going back to day still froze, so that is gone.) Never tie `castShadow` or the number of lights to the time of day: use `intensity`, `shadow.autoUpdate`, `shadow.intensity`.
- [x] `finishChunk` drapes in slices (`drapeObjectSliced` with a `then`, over a copy of the children), then `warmChunk`. `showChunk` re-drapes in slices when heights changed meanwhile.
- [x] Long tile builders are generators: `meshOsmExtras`, `meshOsmExtrasB`, `meshPrefabs`, `meshTrafficLights`, `resignal`. In a tile step just return them (`sliceRun`, ~4 ms per frame, stops when the tile is gone), elsewhere `runAll(gen)`. **A plain call does nothing.**
- [x] `pumpMeshJobs`: jobs have a name and a usual time (`jobCost`); one that will not fit waits for the next frame. The budget follows the screen's own rhythm (`jobFrame.best`), so 120/144 Hz screens keep their rate.
- [x] District streets (`distRoadWays`, `distCellsFromWays`) run in the idle explorer's worker: ~0.2 s freeze per download before.
- [x] Cheaper: `heightMSL` (series instead of tan/log/cos), `sphereOf`, `colorTerrainChunk` (36 cells once), `bakeTileBin` (raw arrays), HUD text only when it changed, minimap size read twice a second.
- [x] `updateDynRes` on computers too (below ~48 FPS, down to 0.65 of the limit), undone when it does not help. Limits: `scaleLimits` (Medium 2560 x 1440 real pixels, High 3840 x 2160). High: shadows only go off after ~6 s of under 28 FPS at the lowest sharpness.
- Hook: `__WD_DYNRES()` also gives `jobFrame`.
- Round 2 (Matej: "still laggy sometimes on pc", N key removed on his request). Day/night switch: longest frame 424 -> 32 ms, 0 shaders built. `warmScene()` on the loading screen builds shaders of hidden things and the shadow shaders (`compileAsync` does not know them): 5-9 -> 2 built during the first drive. `compileAhead(root)` instead of `compileAsync` everywhere (High draws into the composer's buffer and needs other shaders). Computers: 10 lamps instead of 16, picked around a point 20 m ahead, the last ones fade.

## Ground and roads worldwide (2026-12-24, Matej: "find the cause of it and fix it for all other possible spots as well")
- [x] One ground surface. `groundY()` reads a cached 6.25 m grid per square (`groundGrid`), the same triangles as the ground mesh and `conformTris`. It read the finer height data before, so everything between the grid points sank in or floated. Any change of the ground must go through `noteGroundChange(box)`: it drops the grids of that box.
- [x] `levelRoads`: road beds level from side to side (`LEVEL_SIDE` flat, `LEVEL_FALL` back to the hill), only where the hill falls across the road by more than 4 %. Not for bridges, tunnels, race tracks. `noteRoadBeds` re-drapes neighbours when streets arrive.
- [x] `offStreet(tags)`: passages, platforms, car parks and trams with tunnel / negative layer or level / indoor, and walkways of upper floors, are not drawn on the street. `area=yes` squares are filled (`fw` kind 5).
- [x] Rails: two slots of 0.24 m instead of one 1.7 m band; rails, paths and driveways go through `conformTris` / `conformGeom`.
- [x] Paths and driveways are cut at the carriageway in the worker (`offCarriageway`, whole download known). `nr` = streets of other squares next to this square's own, so pavements stop at a side street that is built later.
- [x] `longCut`: roads, paths and pavements over 450 m are handed out in pieces of ~200 m. A line belongs to the square of its middle, so long country roads were missing (Stelvio: 68 road pieces near the start before, 331 after). Bridges stay whole.
- [x] Pavement plates on one side of every street had the wrong corner order and were lit from behind (nearly black).
- Audit over all flat layers (every triangle against the ground): San Francisco 77 road, 515 pavement and 284 path triangles under the ground before (paths up to 37 m off), none after; Hallstatt 17,500 lawn triangles before, none after. Also checked: Shibuya, New York, Lisbon, Rio, Stelvio, Grossglockner.
- Cost, headless: +3 to 14 % triangles in surface meshes, one grid 1-3 ms per square, longest single path step 4 ms (was 9). Real FPS not measured.
- Known rest: hairpins closer than about 20 m still lean a little (ground cells are 6.25 m).
- Device cache key p15.
- [x] Road tunnels (`rebuildTunnels`, row `_tun === 2`; 1 = building passage, avalanche gallery or race track, stays on the surface): portal to portal below the ground, `TUN_GRADE` 10 % down where the hill does not cover it, open cut first, roof from 5.7 m cover. One unlit mesh (`TUN_MAT`), openings in the ground by shader (`patchCut`, nearest 32 pieces). `surfaceY(x, z, refY)`: who is below stays below; `refY = height + TUN_REF` forces it. `drive.under` = metres below ground: no houses, trees, posts, trams, water or weather there, walls by `tunnelWalls`, camera under the roof.
- [x] `linkChains` + `solveJoints` for bridges and tunnels: where several meet in mid-air is a joint (average height of the neighbours), only a real street brings an end to the ground. A way that others join halfway is cut there. The old `rebuildBridges` took every fork as an end.
- [x] Bridge meshes carry the point on their own middle line (`anc`): level across, no slabs of the neighbour ramp on top. A point every 8 m follows the arch. `_ub` = joined bridges (no railing across their lanes), `_un` = streets below (no pier in the lanes).
- [x] The quick start parser (`workerSrc`) did not mark bridges and tunnels, so the street index near the start held them as normal streets. AI cars locked at street level: `npcRef`.
- [x] `otherLevel(y)`: crash, near miss, ghost end and AI braking ignore cars more than 2.5 m above or below.
- Checked: Hallstatt, Brussels, Tokyo (420 m through each, straight and pressed against both walls: height off by 0.04 m at most, never outside), San Francisco (8 ramps, no drop; AI cars at the wrong height on bridges 11 of 12 before, 0 of 17 after), Suzuka (unchanged). Headless cost: one game step about the same, tunnels rebuilt in 0.3-6 ms.
- Device cache key p16.
- [x] Spiky motorway in a cutting (Matej's video 2026-12-26: "at the end road is quite spikey"). Cause: `levelAt` averaged the height data over 6 m along the road only. The data blurs cutting walls into the lanes, each carriageway got its own bumps (27 % slope measured), and the 6.25 m ground cells pulled the bank between two carriageways into the lanes.
  - `bedAt`: the road height is a line fitted along the road over `BED_H` metres to both sides (motorway 70, primary 35, other streets 20). Motorway carriageways are fitted together, slip roads keep close to the motorway beside them and are smoothed a second time (`bedFit(..., again)`). Bridge ends of motorways use it too (`roadBase`).
  - Squares with a motorway or trunk road have 3.125 m ground cells beside it (`fineGrid`, `fineIndex`, `conformTris` with `fineNear`; worker: `setFine`). Always read the grid as `groundGrid(ix, iz)` = `{ h, n }`, n = 32 or 64.
  - Measured: that motorway 27 % -> 5 % steepest, places where the slope jumps by 8 % or more 5.2 % -> 0, false jumps in a drive over 24 roads 22 -> 2. Genoa 21 -> 16 jumps, San Francisco 3 -> 2. No height step between squares (Genoa, San Francisco, Hallstatt).
  - Cost, headless: about 11 % more ground triangles and up to 19 % more in flat parts where a motorway runs, nothing elsewhere. One ground square 0.7 -> 1.5 ms on average, worst 12 ms. Phone FPS not measured.
  - Known rest: very short steep slip roads (up to about 20 %), steep ramps onto viaducts in Genoa.
- [ ] Bridges that cross without a joint can sit at nearly the same height: OSM `layer` is not used for the deck height yet.
- [ ] Phone FPS in tunnels not measured.

## Street objects give way (2026-12-24, Matej: "this little objects are indestructible, change it")
- [x] `TOSS` = weight and the speed needed per object. A new street object needs a line there and `toss: TOSS.name` in its pole, else it only tips over like a lamp. Still solid on purpose: big traffic-light masts, site containers, road workers.
- `tossPole` takes the object out of its tile (instance, or a cut-out piece of the merged shopfront mesh, `unbakePart`), `tossStep` moves it as a box: gravity, sliding, house walls (`fellRoom`), comes to lie on a flat side. At rest beside the road it goes back into its tile where it lies; on a road it is cleared after 20 s. At most 24 loose ones.
- Crash parts (`debris`) use the same `tossStep`, so doors lie flat and the car's nose pushes them.
- `postHit` now only for lamp, sign and signal posts (the rule of 2026-12-17; benches and bins had been counted too).
- Weights are a first guess. Traffic drives through things on the road. Not saved, not shared with other players online.
- Tests: `__WD_TOSS()`, `__WD_PROPS_NEAR(r)`; scripts in /mnt/project-files/world-drive-tests/street-objects/.

## Speed cameras (2026-12-24, Matej: "if real radar spots are free, implement them, fee by speed, funny names")
- [x] Data: OSM `highway=speed_camera` (79,993 on taginfo, 2026-12-24) and `enforcement=maxspeed` relations (27,372). ODbL, credited like the rest of the map; no worldwide CC0 list found. Red-light-only cameras are left out. Fixed cameras only, no live reports of mobile checks.
- `camRows` (shared with the stream worker) -> xo kind 13 `[x, z, 13, limit, headings...]`; heading from the relation's `from`/`to`, none = both ways. `placeStreetFurniture` stands the model `speedCam` there first; a camera without room for its object, on a bridge or in a tunnel gives no fines.
- `camRoad` picks the watched road (main road before slip road and yard), `camTick` checks when the car is 12 m before it. Limit: camera, else road, else the usual one but at least 50.
- Numbers (first guess): fine from more than 5 km/h over; 1 EUR per km/h, 2 EUR for each beyond 50; at most 300 EUR and never more than half of the money. Titles in `CAM_RANK`. None in races, ghost run, on another level; a camera knocked over is off until its square is built again.
- HUD: camera badge on the limit sign from 200 m, ticket `#cam-ticket` in `HUD_STACK` for 5 s, one flash from the camera's place on the screen (weaker with reduced motion). Maps: filter entry `cams`. Career profile: photos, best title, fastest photo, fines paid.
- [x] `limitKmh`: "30 mph" was read as 30 km/h. Now km/h rounded to 5, in all three parsers (signs, traffic, HUD, cameras).
- Checked in central Vienna, Paris and London: right camera, direction and limit; parallel road 40 m away gives nothing. Real FPS not measured; headless about 0.01 ms per game step, no extra material.
- Tests: `__WD_CAMS()`, `__WD_CAM_PASS(i, kmh, dir, off)`; scripts in /mnt/project-files/world-drive-tests/speed-cameras/.
- Device cache key p17.

## Address search and driving time on the map (2026-12-24, Matej: "search for address and navigate, tell distance and estimated duration")
- [x] Search box in the header of the G map (2D and 3D), same `addressSearch` as the start picker, with `near()`: Nominatim is asked directly with a box of ~30 km around the car, because the shared cache knows no "near me". One request per search, never while typing. Shared cache and Photon are the fallback.
- [x] `gpsMapLine`: distance and time under the map for every destination. Each route point has metres and seconds from the point before (`m`, `t`), `routeSums` adds what is left (`rm`, `rt`), `routeLeft()` reads it. Set a route only with `setGpsPath()`.
- Time: OSRM's own (follows maxspeed, bends, lights) for far targets; on loaded roads metres / (`postedMs` x `ETA_PACE` 0.8) + 4 s per corner. Compared in central Vienna: 32 against OSRM's 30 km/h average.
- [x] Far targets: the route came from the loaded roads only and led to their edge. Now `gpsFar()` targets use the OSRM line (`gps.edge` = still waiting for it). `gpsWhole` is gone, `gpsAhead()` is the whole way.
- [x] No road (OSRM snaps more than 5 km away) or a ferry on the way: the map says so with the straight-line distance, no route.
- [x] The route corridor is downloaded 6 km ahead (`ROUTE_PREFETCH_M`), not the whole way at once.
- [x] Pins on the 2D map were half their width too far right (a leftover CSS rule).
- Ferries are only noticed when two route points are over 1.5 km apart; a short river ferry still counts as road.

## Other players and speed cameras on the maps (2026-12-24, Matej: "missing from map and filter, default disabled")
- [x] Filter section "On the road" with `players` and `cams`, off by default. `cam` (on by default since 2.05) got a new key, so a saved "hidden" does not turn into "shown".
- "All on / All off" works per section now (`data-mfgrp` = index in `MF_GROUPS`). `off` = starts hidden, `sq` = square symbols.
- Players: `drawMinimapLive`, `syncDriveMapPlayers` (2D), `map3dPlayers` (3D), all from `live.cars`: the nearest 20 (phone 10) within 2.5 km. Names come from other people: always `escHtml` in the 2D tooltip.
- Cameras: `camSpots` = loaded squares + `bp.cams` (squares the maps loaded or the car left behind). The 2D map loads the squares in view from zoom 16, like the building types.
- Checked with made-up players in Paris and London, PC and phone sizes. Not tested with two real devices.

## Round pad for both hands (2026-12-24, Matej: "When changed pad it only shows one side, not left and right handed")
- [x] All swap rules asked for `.ctl-split.steer-right`, so the round pad ignored "Steering side". They now ask for `.steer-right` only. New driving-screen parts that sit on a side need a `body.phone.steer-right` rule without `.ctl-split`.
- Test: `/mnt/project-files/world-drive-tests/driving/hand.cjs` (both layouts, both hands, four phone sizes: overlaps and swapped sides).

## Missing walls next to a neighbour (2026-12-24, Matej: "cracks in wall appear a lot now, analyze and fix the cause for all")
- [x] Cause, in `bldMesher` since 1.52: three sample points decided for a whole edge that it was a party wall, and that wall was left out up to the neighbour's height minus 3 m. Any neighbour that covers only part of the edge, stands on lower ground or ends lower than its map row says left a hole. Pieces of one building (`kin`) had the same rule.
- Now: an edge next to a neighbour always gets a plain wall from the ground to the roof start. Only pieces of one landmark (same id, same ground height, at least as high) stay out, cut exactly with `spans()`. Free stretches wider than about one window bay get the normal facade. Edges without eaves reach the roof start (there was a 4 to 6 cm slit).
- Checked by sampling every wall against the houses really drawn next to it, with the real ground heights: houses with a hole before were San Francisco 46%, Paris 44%, Rome 39%, Lisbon 28%, New York 27%; after, 1 of 10,821 (2 m2, New York). Vertices +0.6 to +2.9%. Not measured on a real phone.
- Pitfall: relief lines switch the buffer to the detail mesh (`A = D`), which far tiles hide. Anything that draws walls after them must set `A = B` first.

## Houses on the street (2026-12-24, Matej: "Houses are still on street after some testing, again analyze and fix")
- [x] Cause: a street without `width` in OSM was always lanes x class width (residential 6.5 m) plus 2.3 m of pavement per side, never compared with the houses. In 14 places 339 of 5,932 houses stood in a lane; now 9, by a few centimetres up to about 1 m.
- `fitRoads(rows, houses, chunk, parts)` (both map workers, by source text) runs in `fromOverpass` before `carvePassages`. Streets are cut every ~24 m at fixed places, so neighbouring downloads agree; each piece gets its width, pieces of equal width in one square are joined again. Bridges, tunnels and race tracks are left alone. A tagged `width` (`_wt`) is only reduced when it hits a wall.
- Least width 4 m two-way, 3 m one-way, 2.6 m in alleys. A middle line right beside a wall moves up to 1.6 m into the gap, never at a junction. Only where even that is not enough the house wall gives way (`DENT`, about 1.5% of the houses, nearly all in old-town alleys such as Lisbon's Alfama).
- Row fields: `_k` map square, `_t0`/`_t1` taper to a narrower neighbour, `_pv` room to the walls every 3 m, `_sd` pavement side. Read them with `roadWAt`, `roadRoom`, `roadShape`; anything new beside a street should ask `roadRoom` first.
- [x] Pavements come from the street rows (`impliedSidewalks`), `data.sw` is no longer filled. Under 0.6 m of room there is none.
- [x] The streets of the quick start answer stayed in `roadIndex` for good, as a second copy with other ends and widths; they leave it when the real square arrives.
- [x] `area=yes` on a street class (Piazza di San Giovanni della Malva, Rome) was drawn as a ring road along the outline; it is a paved square now (`raceTags`).
- [x] No awning where 1.5 m in front of the shop is already the lane; no lamps or guessed trees where a wall stands. Cars prefer other ways where two cannot pass (two-way under 4.2 m).
- Checked in the running game, houses with a corner in a lane: Tokyo Shimokitazawa 843 to 2, Lisbon Alfama 628 to 17, Rome Trastevere 132 to 3. Map work per 600 m square: about the same (169 to 206 ms in Tokyo, 132 to 122 ms in Rome). Device map cache key is p18. FPS on real devices not measured.
- Tests: `/mnt/project-files/world-drive-tests/streets/` (`src.cjs` takes the worker source out of the page, `get.cjs` map data, `audit.cjs` counts, `viz.cjs` draws before/after, `seam.cjs` checks square borders, `game.cjs` + `b.cjs` the running game).

### Houses above a tunnel entrance (2026-12-26, Matej: "in video is again a building in street")
- [x] Cause: OSM tunnels start at the mouth and houses often stand on the lid right behind it, but our road only starts to go down there (10 %), so for the first ~60 m it is an open ramp with the house wall across it. `fitRoads` and `carvePassages` skip tunnels.
- `findGates` (main thread, part of `rebuildTunnels`) looks for houses above the part that is not deep enough yet. Such a stretch gets walls, ceiling, lamps and a portal in `meshTunnels`; `roofed(c, s)` replaces the plain roof range for heights and collisions. Tunnels that stay on the surface (`c.flat`) get the same, their street stays as it is.
- The house leaves the opening out in the shader: `gateMat` is a twin of its material (`matVariant`), used only in the squares of `gateKeys`, so all other houses keep the shader without `discard`. It also covers house walls that reached down into a tunnel whose roof is only just below the ground.
- Checked in the running game with rays along both lanes at 1.2 m: Stockholm Slussen 49 walls in a lane to 0; Paris La Defense, Brussels and the reported spot 0. Drove through at 65 km/h both ways: no hits, no height jumps. Search time 1 to 9 ms, only when tunnels, houses or heights near one change. FPS on real devices not measured.
- Tests: `/mnt/project-files/world-drive-tests/streets/` `city.cjs` (counts, pictures), `drive.cjs` (drive through). Debug: `__WD_TUNNELS().gates`.

### Ready-made buildings on the road (2026-12-28, Matej: "in the image you see a building on the road")
- [x] Cause: not an OSM house but the "Roadside garage" (`ensureServiceNear`). Its lot was checked and lay along the road, but `meshFuelStations` fitted the model into the north-south box around the lot without turning it: 21 x 21 m instead of 13 x 13 m beside a diagonal road, up to 4.9 m deep in the lanes. OSM fuel stations and repair shops without a building had the same fault.
- `standOnLot(kit, pts, maxScale)` places all of them now: turned with the lot, front to the nearest street, whole footprint at least 1.2 m from every carriageway (moves back, then shrinks, else no model). Fuel canopies are capped at 1.5 x model size. New ready-made buildings: use it too.
- The garage spot is checked all over its area and only where the neighbour squares are loaded.
- Checked in the running game: reported spot -4.9 m to 2.5 m from the lanes, Barcelona Eixample -1.5 m to 2.5 m, Los Angeles clear. Test: `/mnt/project-files/world-drive-tests/streets/gar.cjs`.

## Manage garages (2026-12-24, Matej: "Make garages manageable and once per day you can move", "Or directly move which replaces old garage with actual spot")
- [x] Career → Garage → My garages (`renderGarages`, tab `homes`, also from the main menu and with Manage on the main screen): start or fast travel, make home, move, remove, build. The list left the Upgrades page.
- Move = the garage goes to where the car stands (on a street, stopped, 300 m from the other garages). It keeps its id, so explorers sent there move along. No picking on the map: garages are free fast-travel points, so that would be a free travel ticket a day.
- One change per calendar day (`mv`, `garageDayUsed`): a move or a removal. Building in a free slot is always possible, so remove + build = a move. Free, no money back, the slot stays. The free unlimited "Move home garage" is gone.
- The last garage can't be removed (no garage = first start = free start anywhere). Home removed: the oldest other garage becomes home; explorers sent to a removed garage go home.
- Save: `rm` {id: ms}, `mv`, per garage `c` (built, once `t` has moved on) and `hs` (chosen as home). Write changes with `garagesPut`. Merge `mergeGarages` in cloud.js.
- Hooks: `__WD_GM('move'|'remove'|'home', id)`.

## Driving beside a street counts (2026-12-24, Matej: "Driving off road but close to street should also count for discovery", "Only when further away should not count")
- [x] Cause: the map was only uncovered within 0.8 m of the carriageway, and streets got narrower in 2.15. "New street" had another rule (28 m from the middle line, on any level, so a bridge overhead counted).
- Both use `streetByCar()` now: the street under the car, else the nearest within `STREET_NEAR` = 20 m of its edge (first guess, Matej to confirm), same level only (`STREET_LEVEL`). Beside a street the map is uncovered around the street's middle line, so a parallel street gets nothing extra.
- Steady driving, careful stops and speed limits still need the car on the street (0.8 m).
- Checked in Vienna, San Francisco, Brussels and Hallstatt: about 1,290 street pieces at 8 distances, 360 bridge pieces, 66 tunnel pieces.

## Skills that can't be tapped (2026-12-25, Matej: "When on phone in skill tree i cant click some skills like sticky tires, analyze and fix")
- [x] Cause: the road in front of a skill is a `::before` of that skill's button, so it took taps for it. The loop from Tuned engine to Ghost run lies over the four skills in between; the short roads reach the sign before. With a finger 12 of 20 skills picked another one, upright and sideways. The road has `pointer-events: none` now.
- Rule: a drawn part of a button that reaches outside the button gets `pointer-events: none`, unless it is there to make the button bigger.
- Tests: `/mnt/project-files/world-drive-tests/skills/` (`skills.cjs` taps every skill in six screen sizes, `sweep.cjs` checks all buttons of the main menu and the Career pages, `learn.cjs` learns one by touch). Serve the repo on port 8099.

## Floating buildings (2026-12-25, Matej: "In image building is floating, analyze and fix")
- [x] Cause: OSM building parts always replaced their outline. One part in the air (`min_height`) dropped the whole outline, one low part on the ground lowered it to that part. The Haas-Haus in Vienna (827 m2, 37 m) was only its 12 m corner bay, 6 m above the street. Also: parts mapped as relations were ignored, and heights were cut at 170 m (parts) and 260 m, so tops of skyscrapers hovered over the cut.
- `houseBodies` (stream worker, in `fromOverpass`) samples how much of an outline its parts cover. More than 10% bare, a tagged height, and less area with parts that reach that height than bare area: the outline keeps its body (`_body` 1 = cut or something stands on it, flat roof; 2 = untouched, normal roof). Lower parts and bays are cut out of it (`cutOut`: convex pieces + `cutHalf`), so a bay really overhangs. Otherwise the old rule: lowered to the lowest part; a hall over a street (Alterlaa station) has no body.
- `holdUp` runs before the streets are cut free and again at the end: a raised piece that reaches the ground over nothing goes down to the piece below, down to the ground, or gets `columns` (up to 6.5 m, over a street, roofs). Wide roofs that touch something with less than 20% of their rim get columns too. Columns keep 0.8 m from streets and have no collision.
- `MAX_BLD` 900 m; heights in feet are converted (`metricHeights`). Device map cache key is p19.
- Checked with the game's own map code in 12 city centres (Vienna centre, Donau City, Alterlaa, London, Paris, Berlin, Frankfurt, Rotterdam, New York, Tokyo, Hong Kong, Moscow): floating pieces 45 to 0; houses that lost much of their volume 33 to 3 (those three have low parts and one tower that explains the height). Seen in the running game in Vienna, New York, Rotterdam and Hong Kong. Map work per 600 m square about 90 to 190 ms more, in the background worker. FPS on real devices not measured.
- Tests: `/mnt/project-files/world-drive-tests/floating/` (`src.js` takes the worker source out of the page, `q2.sh` map data, `audit.js` floating pieces, `lost.js` lost volume, `pair.sh` before/after pictures).

## Friend groups (2026-12-28, Matej: "Should be a fun and addictive game you can also play with friends")
- Before: the invite link opened the game but did not connect the two players; friends were "Guest XXXX", visible only within about 1.5 km, and online races mixed them with strangers.
- Now groups, see docs/cloud-saves.md "Friend groups". Friends are green on all maps, also when "Other players" is off in the filter. The old `#meet=` links still work; the "Meet near my car" switch is gone, because the group shows the place itself.
- A link never joins by itself: the player types a name and taps "Join the group".
- `MAX_BLD` was missing in the first map worker (`workerSrc`) since 2.23: `fetchPinOsm` threw for every place that is not in the shared map cache and has a building, and the start went on without the quick map. Both workers now get it from one constant.
- Checked with three browsers against the emulators: joining, names, leaving, 3.3 km apart, way to a friend, private lobby while a stranger waits in the public one, both start on the same second. Work per call with 11 friends: 0.02 ms for the pins, 0.01 ms for the tick.

## Drift smoke and tyre marks (2026-12-28, Matej: "while drifting, include smog from tires as well as tire marks on road while drifting")
- [x] Both existed. Smoke: puffs began at 0.5 m and at 80 km/h were behind the camera after 0.3 s, still tiny and nearly transparent. Marks: loose 24 cm quads, teeth in every bend, rear wheels only.
- Smoke, dust and landing dust use their own pool `puff` in `fxPools` (90, phone 56): lumpy picture, random turn, `fxLight` (haze + sun; 0.15 = lamps at night), grows fast at first, carried along at 42 % of the car's speed. `fxHeat` thickens it during a slide. Puffs fade between 7 and 2.5 m from the camera. `smoke` is left for the leaves of falling trees.
- Marks: one mesh, `SKID_N` 2000 quads for four wheels, each starting on the last edge of the one before. Dark by slip, wider by angle, less in rain. The shader fades the oldest quarter by number, so nothing is updated per frame. `clearWorldMeshes` drops them. Smoke is drawn after them (`renderOrder` 3 over 2).
- Pitfall: a whole number in a shader template (`${n * 0.75}` = `1500`) does not compile; use `toFixed(1)`.
- Only the own car smokes and leaves marks, not other players or traffic.
- Slowed-down phone test with constant drifting (`cmp.sh --drift --hud --smoke`, 4 alternating runs each): before 16.5, 16.0, 17.5, 17.3, after 16.2, 16.4, 17.2, 16.2 FPS, so no difference. The graphics chip is not part of that test: the smoke covers the PC screen 1.6 to 3.2 times over (counted with `fill.js`), a phone gets about two thirds of the puffs. Not measured on a real phone.
- Tests: `/mnt/project-files/world-drive-tests/driving/smoke/` (POST to `srv.cjs`).

## Friends on the main screen and friend requests (2026-12-28, Matej: "On main screen show friends online and location and make friend request and stuff also")
- `#mm-friends` under the player count: one request with Accept first, then friends online (2 on phones, 4 on PC). Location = town, or the race course. `FR` = saved list, `frs` = what is live, `frTick` / `frRead` / `frMenu` / `invSync` in `index.html`, "friends" in `live.js`.
- Replaces the friend groups above (one idea of "friends" is enough). A declined player is hidden for 7 days.
- Checked with three browsers: request by link and by code, accept, decline, both asked, remove, last seen, restart, private race lobby, two lobbies at the same moment.

## One-way arrows on the maps (2026-12-29, Matej: "on minimap include arrows for one way streets")
- [x] `onewayMarksOf(data, big)` works the arrows out once per map square (about every 80 m, M map 130 m), `drawOnewayMarks` paints them into the stored minimap picture (`minimapLayer`), above the fog. Always on, no filter entry. Not on the 2D and 3D map.
- [x] `oneWayTags` (both map workers): `oneway=-1` ways were never turned round, so road arrows, traffic and routes went against the real direction. Now a street row with `row[2]` = 1 always runs in the direction of its points. Roundabouts and motorways without a oneway tag count as one-way.
- Device cache key p21.
- Checked in Manhattan and Milan (roundabout without a tag) and with made-up ways in both workers. FPS on a real phone not measured. Hook: `__WD_ONEWAY(wayId)`.

## Legal or fastest route (2026-12-29, Matej: "toggle button to either drive legally or just the fastest roads", ignoring one-way streets; legal = the route as it was, default)
- [x] Switch `#gps-mode` in the footer of the G map, `setGpsRoute('legal' | 'fast')`, kept in `wd-gps-route`. `planGps()` plans again from the car without touching the destination or a job.
- Legal: unchanged (shortest way, one-way streets, turn bans). Fast: `buildNavGraph(true)` adds the way against one-way streets (not motorways), no turn bans, and `astarNav` counts seconds (limit x `ETA_PACE` + `ETA_TURN_S` per corner). Route points reached against the direction carry `wrong: true`.
- Jobs, fuel search and races keep calling `routeGps` without the last argument, so pay and distances did not change.
- Far targets: OSRM only knows legal ways. `gpsQuicker()` plans the part through the loaded streets again (up to 3 km), at the start and every 400 m driven.
- Tests: `__WD_GPS_ROUTE(kind)`, `__WD_GPS().wrong` (points), `__WD_GPS_AUDIT()` (metres of the route against one-way streets, checked against the street rows).

## Which lane to take (2026-12-29, Matej: "on multiple lanes, make like on gps navigation to show which lanes", "soon enough", "above minimap or on top screen")
- [x] `lanes.js`: `laneFields` (in both map workers) keeps the OSM lane arrows on the street row: `_tl` along the way, `_tb` the other direction, `_rb` roundabout. Letters see the top of the file. Cycle lanes are left out, bus lanes are `X`.
- `lanePlan(path, reach, env)` walks along the route: where the arrows end and the route leaves the junction, all ways out and all painted directions are sorted from left to right and matched (`pick`), so forks of a few degrees work too. Several map points within 35 m are one junction. When the next junction follows within 150 m, only the lanes on its side stay lit. Without arrows (`guess`): outer lane on the side of the turn. Nothing is shown when every lane will do.
- `laneTick` (index.html) shows it 20 s ahead, 250 to 1200 m, and keeps it until the junction. Strip `#lane-hud`, first in `HUD_STACK`. Not in races, not on route points with `wrong`.
- Turn sign: a corner drawn as several small bends within 18 m counts as one turn (it said "straight" where the lanes said "left").
- Device cache key p22.
- Checked against OSRM's own lane data on 94 routes in seven cities: 123 of 143 junctions equal; most others differ because one side already thinks of the turn after next. In the running game: Vienna, London, Manhattan, Los Angeles (city and motorway), PC, phone sideways and upright. Work per frame 0.01 to 0.03 ms, up to 2.4 ms when the plan is made again (headless PC). Not tested on a real phone.
- Hook `__WD_LANES()`. Tests: `/mnt/project-files/world-drive-tests/lanes/`.

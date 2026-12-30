# World Drive roadmap

<!--
Public progress list. The website (/about/progress.html) reads this file as it is, so write for players:
plain language, no code names. Keep it in sync with docs/improvements.md:
when a tracker item ships, tick it here too ("- [x]"), move it to "Done" and add the month.
Format: "## Section" > "### Group" > "- [x] Title — one-line description".
Every push with something players notice: 1. add or tick its line, 2. read "In progress" and "Planned" once and
remove or correct what this push finished or changed (one feature = one line), 3. add new ideas from Matej.
The deploy warns when a release note goes out and this file did not change (.github/scripts/check-roadmap.mjs).
Sections: Done, In progress, Planned. Anything else is ignored by the page.
Pinned copy: every change to this file must also refresh /mnt/project-files/world-drive-todo.md
(Matej pins that file in the project): run tools/todo-copy.sh.
-->

## Done

### Real world map
- [x] Drive anywhere on Earth — choose any start location on the world map; the car snaps to the nearest street and faces along it
- [x] Start near you — new players can begin a few streets from where they are; the exact location stays private (Dec 2026)
- [x] Address search and "My location" — search results are visible again on the start, travel and explorer maps, and a button shows where you are and picks a street nearby (December 2026)
- [x] Smooth start — the first seconds of driving no longer stutter, your idle explorer's report opens right with the game, and the loading screen shows driving hints (Dec 2026)
- [x] Live OpenStreetMap — streets, buildings, parks, water and street objects stream in around the car, cached on your device
- [x] Smoother and faster start — about a quarter less work per frame in our city test drive, fewer stutters when new streets come in, a shorter wait before you can drive, slow devices fill in the map faster, no hiccup when the sharpness changes, less work per frame on phones, smoother drifts, and smoother fast drives on motorways (December 2026)
- [x] Smoother big cities — what is hidden behind buildings or out of view is no longer drawn, less than half the work per picture in Manhattan with the same look (December 2026)
- [x] Smoother on computers — map squares and districts load in small steps without freezing the picture, lamps that are off cost nothing, day and night change without a hiccup, and the picture sharpness follows the frame rate (December 2026)
- [x] Every map square complete — the game checks each part of the map and repairs what is missing while you drive; loading no longer gets stuck (December 2026)
- [x] Faster map loading — new areas come in about a second instead of half a minute; bigger map pieces were tested and turned out slower, so the small ones stay (December 2026)
- [x] Buildings at real size — real footprints and heights, courtyards, landmarks like the Stephansdom from OSM building parts
- [x] New building style — every house gets real-looking windows, doors, roofs, balconies and shopfronts in the style of its country, from New York brick to Mediterranean shutters; you can switch back to the old look in Settings (December 2026)
- [x] Houses without holes — walls next to a lower, shorter or downhill neighbour are no longer missing, worldwide (December 2026)
- [x] Houses off the street — every street is as wide as the real gap between its houses, with pavements that get slimmer or stop where there is no room, worldwide (December 2026)
- [x] Buildings in the air — station halls and skyways over streets start at their real height, you drive underneath
- [x] No floating buildings — every raised part stands on its house, on the ground or on columns, houses with an annex or a bay keep their full body, and skyscrapers reach their real height, worldwide (December 2026)
- [x] Open passages — drive through the gateways and arcades of big blocks (December 2026)
- [x] Real terrain — hills and valleys from elevation data; the ground loads before anything is placed, nothing floats
- [x] Bridges and viaducts — drivable bridge decks with piers, railway viaducts
- [x] Cars follow the slope — your car and the traffic tilt with the road, uphill and downhill (December 2026)
- [x] Lakes and rivers — real outlines with islands; drive in and you sink, then get towed out for a fee
- [x] Parks, forests and trees — green areas from OSM, real mapped trees with our own seasonal low-poly tree set
- [x] Pavements — raised sidewalks with kerbs in towns, country roads without city pavements and lamps
- [x] Shops and cafés — four shopfront styles picked from the shop type, real chain colours, café terraces with guests
- [x] Street objects — our own benches, bins, planters, street lamps that light up at dusk, traffic lights, road signs, recycling containers, playgrounds and construction fences (new models in December 2026)
- [x] Benches, litter bins and bus stops at their real places from the map
- [x] Road works — roads under construction in OSM are closed with barriers, cones and workers
- [x] Road numbers — unnamed roads show their real number (B1, A23) instead of nothing
- [x] Repaired ground and roads — roads, rails and paths lie exactly on the ground worldwide, mountain roads are level from side to side, underground passages are off the street
- [x] Real road tunnels — drive through the hill, with portals, walls and lamps; city underpasses go below the street (December 2026)
- [x] Tunnels side by side and on two levels — carriageways next to each other share one height, one above the other gets its own level, splits have closed walls (December 2026)
- [x] Walls on bridges — a visible wall on both sides that holds the car all the time, open where a slip road joins; a car that falls from above lands on the bridge (December 2026)
- [x] Even motorways and main roads — no waves, steps or jagged edges from rough height data (December 2026)
- [x] No houses across tunnel roads — where a house stands on top of a tunnel entrance, the road runs through a real opening under it (December 2026)
- [x] No houses on raised roads — where a road on a bridge runs through or over a house, the house is open there; metro halls under the ground no longer stand on the street (December 2026)
- [x] No flickering houses — where two walls of a tall building lie in the same place, only one is drawn (December 2026)
- [x] Garages and fuel stations off the road — they stand along their street, facing it, and keep clear of the lanes (December 2026)
- [x] Elevated motorways — they stay up where they split or join, and cars above or below you are on their own level (December 2026)

### Sky and weather
- [x] Real sun — sun position, day and night from your real time and place, stars and clouds
- [x] Live weather — wet, slippery roads in rain, snow as deep as it really lies, real cloud cover
- [x] Four seasons — trees follow the real date and latitude: fresh leaves in spring, full green in summer, orange in autumn, bare in winter (website shows one spot in all four)
- [x] Night — dark but easy to see in, with headlights that light up the road, glowing street lamps, lit windows and markings that shine back (new light in December 2026, then made brighter)
- [x] Light from the real sky — shadows on the streets, soft shade under cars, warm sunsets, and reflections that match the weather (December 2026)
- [x] Realistic water — waves from the real wind, rivers flowing downstream, sky and sun reflections, shoreline foam, rain rings, lakes that freeze after a real cold week
- [x] Flat rivers and the open sea — wide water is level however wrong the height data is, and coasts have a sea (December 2026)

### Life in the city
- [x] Traffic — 37 vehicle types of our own, in many colours, with brake lights, on real lanes, stopping at real traffic lights, STOP and give-way signs
- [x] Regional traffic — in Europe, Asia and America about 80 % of the private cars come from that continent and 10 % from each of the other two, elsewhere a third each, with local cabs and police cars (December 2026)
- [x] Traffic on the left — in the UK, Japan, Australia and every other country that drives on the left, cars keep left and you start in the correct lane (December 2026)
- [x] Busy city, quiet countryside — traffic and pedestrians follow how built-up an area really is
- [x] Trams — moving trams on real tram lines
- [x] Traffic reacts to you — drivers brake and swerve calmly to one side when you come head-on, and hit cars are stopped by houses and other cars (December 2026)
- [x] Real zebra crossings — stripes along the street from kerb to kerb, also on driveways and service roads (December 2026)
- [x] Pedestrians — people on pavements who jump out of the way, café guests, umbrellas in the rain
- [x] Birds — flocks overhead, pigeons taking off near the car

### Driving
- [x] Arcade handling — handbrake drifts, a view that widens with speed, skid marks and tyre smoke
- [x] Drift smoke and tyre marks — smoke that thickens the longer you slide, and smooth tyre marks that get wider and darker the more the car goes sideways (December 2026)
- [x] Jumps over crests — take a hilltop fast and the car flies, lands on its springs and shows how far it went (December 2026)
- [x] Air bonus — XP for real jumps, by time in the air; bumps don't count, and a crash on landing cancels it (December 2026)
- [x] Grass is not asphalt — soft ground is slower and more slippery, with dust, wheel tracks and its own sound; the SUVs keep their grip there (December 2026)
- [x] Engine sounds for every kind of car — small car, family car, SUV, six-cylinder, V8 and super car (December 2026)
- [x] Better steering — full lock turns the car about 75 % more at city speeds, the whole steering strip counts, the car straightens faster when you let go, glancing off a wall no longer stops you dead, hills slow you down and speed you up, and one thumb can roll from gas to handbrake to drift (December 2026)
- [x] A car brand for every continent — Valdren (Europe), Hoshira (Asia), Dakhorn (America) and Universal (World cars), all made up, each with its own sign (Dec 2026)
- [x] 46 cars — our own range with made-up names, from the Parade 34X mini truck (120 km/h) to the Overdrive 48S (342 km/h), with spinning and steering wheels, headlights, brake lights and dents; pick yours on the main screen (Dec 2026)
- [x] Car lines for Europe, Asia and America — ten own designs each in the style of the continent, from small to big, with two one-offs per line; the dealer sorts them by region (December 2026)
- [x] Car dealer — start with the slowest car and buy better ones with career money at real car dealers on the map (Dec 2026)
- [x] Rebuilt World cars — new bodies for all 16 Universal cars, rounder, with taller roofs and better proportions (December 2026)
- [x] Rounder cars on springs — all cars and traffic have softer shapes; the body leans in bends, dips when you brake and shakes after a crash (December 2026)
- [x] Mileage — every car you own and every idle explorer keeps an own km count, added up across your devices (Dec 2026)
- [x] Km per day — a bar for every day with your own km and each idle explorer in his own colour, for 7 or 30 days (Dec 2026)
- [x] Crashes — dents, sparks, debris, engine smoke; lamp posts and traffic signs snap, hit cars spin off (damage can be switched off)
- [x] Falling trees — hit a tree several times or keep pushing and it topples over; traffic waits until it is cleared, a stump stays (December 2026)
- [x] Street objects give way — planters, bins, benches, containers, barriers, charging posts, bus shelters and café tables are shoved, tipped over or thrown (December 2026)
- [x] Drift chains — link drifts for a growing multiplier up to x4; hitting a car (or a 3rd light post) loses the drift and the chain, benches, bushes and other props don't; keep sliding after a crash and a new drift starts from zero (December 2026)
- [x] Driving bonuses — XP for near misses with traffic, for stopping at red lights and STOP signs, and a steady-driving streak for keeping within 10 km/h below the limit (December 2026)
- [x] Crash-free run — driving fast and drifting without a crash pay XP every 30 seconds, more each time; slowing down only pauses it, a crash or standing still for 5 seconds starts it over (December 2026)
- [x] Wrong way — driving against the traffic collects XP and doubles near misses, on the correct side for each country; get back to your side to collect it, a crash loses it (December 2026)
- [x] Steel nerves — a Racer skill: every level forgives one more car hit and one more light or sign post before a drift, a chain or a crash-free run is lost (December 2026)
- [x] Real speed cameras — they stand where they really are, about 80,000 worldwide from OpenStreetMap. Pass one too fast and it flashes: you get a title from "Slightly Late" to "Time Traveller" and a fine that grows with your speed; no fines in races (December 2026)
- [x] Nitro — buy a nitro kit for your car at a mechanic and tap Gas twice for a strong push, twice again to stop; a ring around Gas shows what is left, it refills slowly, and the Racer skill "Longer nitro" makes each boost last longer (December 2026)
- [x] New touch controls — a steering wheel that turns with your thumb, round pedals within easy reach and a Drift button; both layouts work for the left and the right hand (December 2026)
- [x] Car stats — top speed, 0–100 km/h, grip and body strength shown for every car in Career → Cars (Dec 2026)
- [x] Paint and style — new colours, finishes, a second colour, stripes, rims, window tint and your own number plate at any mechanic; other players see your car the way you built it (Dec 2026)
- [x] Body parts at the mechanic — ten spoilers, bumpers, side skirts, bonnets, wide arches, roof racks, boxes and surfboards, lowered or raised, on all 46 cars and visible to other players (December 2026)
- [x] Picture-to-3D test — the free tool InstantMesh tried on the muscle car: fine for a first shape, too rough for a car you drive, so it is not used and our cars are modelled in Blender; not tried separately for buildings (closed Dec 2026)
- [x] Tank button — tap the fuel display for the way to the nearest gas station by road, tap again to clear it; a running delivery gets its route back (December 2026)
- [x] Full screen button — on the main screen and while driving, on phone and PC; the same button goes back to normal size (December 2026)
- [x] Driving help — new players learn gas, steering and brake while they drive; a stuck car gets a button back to the road (December 2026)
- [x] Gamepad — drive and use the menus with a controller, with vibration where the device supports it (December 2026)
- [x] Reward sounds — new streets, money, level-ups, landmarks and race starts can be heard (December 2026)
- [x] Pause when you switch away — the game stops and goes quiet when you change to another tab or app, and remembers your graphics and sound settings (December 2026)
- [x] Speed passes — far less work per picture for streets, houses, traffic and maps, and no slowdown on long drives; F3 shows the frame rate (December 2026)

### Racing
- [x] Time trials — a lap on real streets near you, against a ghost of your best time
- [x] Races around the world — New York, London, Tokyo, Paris, Rome, San Francisco, Berlin and the Vienna Ring, as a time trial or online against other players
- [x] Race tracks — eight real race tracks in their true shape, from 3.6 to 20.8 km, as a time trial or online; the race list is split into race tracks and street races (December 2026)
- [x] Way in races — an arrow at every checkpoint points to the next one, and the turn sign announces every bend (December 2026)
- [x] Race friends — a race that only your friends can join, with a message when a friend waits at the start (December 2026)

### Career
- [x] Uncover the world — the map starts under fog and every street you drive is revealed and counted
- [x] Driving beside a street counts — pavement, grass or field up to 20 m from the street uncovers it too; streets on a bridge above or in a tunnel below do not count (December 2026)
- [x] Districts — real city districts and villages from OSM, each with its own % uncovered and a bonus when you finish it; world, state and town % on your profile
- [x] Coverage from district to world — the top bar takes turns between district, city, country and world, with the % uncovered, the length of discovered streets and the gain since yesterday (December 2026)
- [x] Career stats in groups — seven groups to open and close instead of one long wall of numbers (December 2026)
- [x] Explored places, sorted — your districts by continent, country and city, with the place where you are on top (December 2026)
- [x] Km or miles — choose your units in Settings, for distances, speed and areas in the whole game (December 2026)
- [x] Food delivery — pick up at real cafés and restaurants, deliver to real addresses
- [x] Taxi — passengers from level 3
- [x] Post rounds — 3 to 5 packages in one run, you choose the order of the addresses (December 2026)
- [x] Job stops on the pavement — passengers and packages wait in front of the place, you stop on the road beside them (December 2026)
- [x] Cars with a job — VIP rides, heavy loads and express runs each need the right kind of car and pay more; the Jobs page and the dealer show which cars fit (December 2026)
- [x] Towing — hook up a broken-down car with a strong car and pull it to a garage (December 2026)
- [x] Jobs tab — see your current job, ask for one, or go off duty so no job offers pop up while you just want to drive (December 2026)
- [x] Clean job runs — every job on time with 4 stars or more adds 10% pay and XP to the next one, up to +50%; being late, crashing a lot or cancelling ends the run. Jobs also pay more money and XP than before (December 2026)
- [x] Money, fuel and repairs — wallet, fuel tank, fill up at real petrol stations, repair at real garages
- [x] Skill tree — Explorer, Racer and Tycoon branches
- [x] New main menu and skill map — your car on a planet of real streets, skills as stops along a road; every skill can be tapped on the phone, upright and sideways (December 2026)
- [x] Car upgrades — engine, tyres, brakes, armour and a bigger fuel tank, with figures before and after
- [x] Fuel tank upgrades — every car starts with a 20 L tank; the Explorer skill "Long range" and the garage part "Bigger tank" add 5 L per level (December 2026)
- [x] Fuel gauge shows litres left and tank size; every skill card says what it gives now and at the next level (December 2026)
- [x] Ghost Run — a Racer skill that lets you slip through traffic for a few seconds
- [x] Landmark hunt — about 129,000 real sights worldwide are hidden as a "?" on your maps and in the streets, colored by how famous they are; drive up to one to find out what it is, earn XP and money (more for world-famous ones) and add it to your collection (December 2026)
- [x] Real speed limits in miles — a British or American "30 mph" now counts as 50 km/h, for signs, traffic and speed cameras (December 2026)
- [x] Map filter — choose what your maps show: sights by fame, found sights, fuel, repair, dealers, garages and road works; "Best sights" leaves only the famous ones (December 2026)
- [x] Building types on the maps — restaurants, cafés, hotels, hospitals, schools, shops and ten more kinds, each with its own icon; tap one for its name and a route. Off at first, switch them on in the map filter (December 2026)
- [x] Other players and speed cameras on the maps — on the small map, the M map and the big 2D and 3D map, with their own section in the map filter. Off at first (December 2026)
- [x] One-way arrows — the small map and the M map show which way one-way streets go, also where you have not been yet (December 2026)
- [x] Home garage — your first start becomes your home garage, marked on the minimap, maps and in the world; you can choose another garage as home at any time (December 2026)
- [x] Garages and fast travel — the Tycoon skill "New garage" adds a garage where you stand; start at any garage (pick it from a dropdown on the main screen) or fast travel between them (December 2026)
- [x] Manage your garages — move one garage a day to where your car stands, or remove it and build a new one elsewhere (December 2026)
- [x] Roadside fuel — when the tank runs dry, call roadside fuel (10 L at 3× the pump price) or get free help when broke; fill up at stations to save money (December 2026)
- [x] Districts read 100% when finished — the % shows progress to finishing a district (December 2026)
- [x] Finished districts are fully uncovered on every map, also the ones you finished earlier, and uncovered areas far from the car are easy to read (December 2026)
- [x] Idle explorer — an Explorer skill: while you are away, a hired driver explores new streets around your home garage for up to 8 hours. He is slow, crashes a lot at first and you pay his fuel and repairs; upgrades make him faster, more careful and better at finding streets you missed. When you come back, a report shows his km, new streets and costs (December 2026)
- [x] Faster explorers — they average up to 40 km/h, search up to 3 km around their start, use less fuel with every level, and move on to the next area by themselves when all streets are found (December 2026)
- [x] Explorer crew — hire a second and a third idle explorer with skill points. All three drive at the same time without repeating each other's streets, each has his own five levels, and the report lists what every one of them found (December 2026)
- [x] One skill for all idle explorers — hire and upgrade all three and unlock their jobs in one place in the skill tree; everything you learned stays (December 2026)
- [x] Explorer jobs — your idle explorers can also deliver food and drive taxi customers while you are away. Better explorers do more jobs for better pay, without extra skill points, and the report shows what they earned (December 2026)
- [x] Explorer orders — a new Explorers page in Career: choose for each explorer whether he explores (the default) or does jobs, and whether he works around your home garage, around another of your garages (free) or anywhere on the world map (1 travel ticket) (December 2026)
- [x] Daily challenges — three new ones every day from a pool of 30: work and careful driving, exploring, and thrills like drifts and races. One is golden and pays double, one can be swapped, and all three give a bonus and a stamp; five stamps are a skill point (December 2026)
- [x] Daily card pack and inventory — one free pack of 5 cards every day, extra packs for in-game money. Every pack has a fuel refill (common 10 L up to legendary 40 L), plus money, free repairs (1×–5×), 2× XP or 2× money boosts, skill points, travel tickets and the legendary golden ticket (24 h free travel). Items wait in your inventory until you use them; a fuel card can also be used right from the "Out of fuel" box. Opening a pack is a little show: it tears open and deals road-sign cards, rarity told by colour, badge shape and diamonds (December 2026)
- [x] Fair boxes — the daily pack stays free and separate from anything paid; an "i" button shows the exact chance of every reward and rarity; items can never be traded or sold for real money; extra packs cost in-game money only; no packs for real money without a legal check first (paid loot boxes count as gambling in some countries, e.g. Belgium, possibly Austria) (December 2026)

### Modes
- [x] Friends — friend requests by link or code; the main screen shows who is online and in which town, you see each other on every map at any distance, find the way to each other and compare today's XP (December 2026)
- [x] One game — the separate Open Road mode is gone; everything it offered is now part of the main game (December 2026)
- [x] Travel tickets — travel to any street on Earth and keep playing there: streets, money and XP all count. One new ticket every 8 hours while you have fewer than 3; tickets from card packs are added on top and stay in your stash (December 2026)

### Maps and controls
- [x] Maps — minimap, big map with north, 2D map and a tilted 3D city map with street names; both show your districts
- [x] 3D map loads what you look at — zoom out to 8 km and drag up to 15 km away, and the whole route is shown (December 2026)
- [x] Streets under the fog — every known street shows through the fog on all maps, so you can see where there is still something to discover (December 2026)
- [x] Addresses — tap or hover a street on the map for its name and house number
- [x] Search on the map — type an address or place on the 2D or 3D map and the way is drawn, with the distance and about how long the drive takes at the speed limits; works for far-away cities too (December 2026)
- [x] Legal or fastest route — a switch on the map: obey one-way streets and turn bans, or take the quickest way against them; distance and driving time follow your choice (December 2026)
- [x] GPS — set a destination and follow the route; the line shows only what is still ahead and disappears when you arrive
- [x] Which lane to take — on streets with several lanes the real lane arrows for the next junction appear under the top bar in time to change lanes, with the right lanes lit up, motorway exits too (December 2026)
- [x] Phone — see-through touch controls, fullscreen, install as an app
- [x] One look for every window — loading, map, pause, settings and the driving screen share one design and one set of icons (December 2026)
- [x] Continue driving — pick up where you stopped last time
- [x] Website — what is in the game, pictures from around the world and this list; redesigned in December 2026
- [x] Release notes — what changed in every version since the first one, on the website and linked from About in the game (December 2026)
- [x] Credits — About lists every source of maps, weather, models and fonts (December 2026)
- [x] Player accounts — sign in with Google and keep the same career, map, garages and travel tickets on all your devices; without an account your progress stays on that one device (December 2026)
- [x] Shared map cache — every map area is downloaded from OpenStreetMap only once and then shared with all players, so areas others already visited load faster and the public map servers are spared (December 2026)
- [x] Cleaner streets — roadside billboards removed (December 2026)
- [x] Invite a player — share or copy a link to the game from the main screen; if you want, the link lets your friend start near your car (December 2026)
- [x] Ready for more players — your car sends far less when nobody is near, crowds show the nearest cars only, and the game asks the public map servers much less (December 2026)
- [x] Player counts — the main screen shows how many players are online and how many are driving near you (December 2026)
- [x] Hide a player — tap the flag beside a name in Friends or on the leaderboards, and that player's car, name and requests are gone for you; can be undone any time (December 2026)
- [x] Report a player — send a report with a reason, right where you hide a player (December 2026)
- [x] Report a bug — write what went wrong and add pictures, from the main screen or the pause menu; only the makers of the game can read it (December 2026)
- [x] Your name — chosen at the first start and shown on the map, in races, on the leaderboards and to friends; several players can have the same name, rude names are refused, and you can change it in Settings (December 2026)
- [x] Leaderboards — most km driven, most districts, longest drift, most earnings and most streets discovered; for players signed in with Google (December 2026)

## In progress

### Multiplayer
- [ ] Multiplayer — see other players who are online and driving near you, live on the street and, when switched on in the map filter, on all maps. It is switched on; we are still testing it with more players

### Looks and speed
- [ ] Every OSM object in the game — more shops, amenities and points of interest get their own look
- [ ] Smooth 60 FPS — more speed-ups, checked on real phones and PCs
- [ ] Game balance — prices, pay and XP tuned from play tests

## Planned

### World and modes
- [ ] Growing career world — start with a small area around home and unlock a bigger world as you level up
- [ ] Far from the city — more XP the further you drive from big cities
- [ ] Things to collect — objects in the world that you pick up by driving over them
- [ ] Your real drives — record a real trip with your phone and see it next to your streets in the game
- [ ] A real garage building — your garages stand at the street as a house, with free repairs

### World details
- [ ] Famous landmarks — own models for the best-known sights; some still look plain or are missing
- [ ] Bridges that cross each other without a link — keep one clearly above the other at every motorway junction
- [ ] People on pavements stand a little too low
- [ ] More street objects — post boxes, bicycle stands and bollards; new parasols at cafés
- [ ] House numbers on the doors
- [ ] Water reflections of buildings and trees (mirror image of the shore, high graphics only)
- [ ] Landmarks without a street nearby — islands and mountain huts can't be found yet

### Racing
- [ ] Hometown races — race other players on your own streets (time trials there already work)
- [ ] Equal-car mode — same car for everyone, pure skill
- [ ] Shared courses — send a course to other players, with a ranking for each course
- [ ] Races with contact — up to 8 cars that can bump into each other (today they pass through)

### New jobs and challenges
- [ ] Bus driver — real bus routes and stops from OSM, on time
- [ ] Tow truck — a real tow truck to buy, for crashed cars too (towing broken-down cars with a strong car already works)
- [ ] Snow plough and gritter — only when it really snows where you play
- [ ] Ambulance and fire runs — emergency calls against the clock
- [ ] Commute challenge — your real route to work as a time trial
- [ ] Daily spot — the same city for everyone each day, with a leaderboard
- [ ] Photo mode — free camera and postcards to share
- [ ] Fix the map quests — rewards for improving OpenStreetMap

### Play and compete
- [ ] Hidden walker — once proper pedestrians are in, one rare, one-of-a-kind character can turn up anywhere in the world while you drive; touch him for a huge bonus (more details later)
- [ ] More leaderboards — races, best drift chains and the longest road driven
- [ ] Stunt ramps — hit a ramp at speed and fly over whole blocks; win ramps and place them yourself, or find them at random spots in the world

### Legal / IP readiness
- [ ] Brand-neutral shops — commercial brand names and logos from the map are swapped for generic storefronts ("Coffee", "Burger", "Market") or fictional names; parks, public buildings and generic places stay as they are
- [ ] Name replacement list — any name that is flagged can be replaced or hidden at once
- [ ] Contact and takedown — a contact address in the game and on this website, with fast removal through the replacement list, without waiting for a map edit
- [ ] Last check before a commercial launch — car designs, names and card packs, with a lawyer

### Cars
- [ ] Crashes always damage the car — the switch that turns crash damage off goes away, so driving gets a little harder and more realistic
- [ ] Reverse lights, indicators and parts that come off in a crash
- [ ] Headlight colours and start numbers for your car
- [ ] Car cards — rare new cars (and legendary builds of our cars) in the daily pack

### More
- [ ] More explorers to buy — hire extra idle explorers beyond the three you get with skill points
- [ ] Improve OSM from the game — a button that opens the map editor right where you are
- [ ] More sounds — rain and city ambience (engines, tyres, wet roads, crashes, landings and rewards are in)
- [ ] Live traffic reports — real accidents and closures from open traffic feeds
- [ ] Save your home area — keep the map around your home on the device with one tap
- [ ] Report a problem — one tap takes a picture with the place
- [ ] Railway details — tracks, retaining walls and station halls with glass
- [ ] Billboards with real ads — billboards return to the streets, this time showing real advertising; how it will work is still to be decided

### Waiting for a decision
- [ ] Bigger server limits — more room for maps, online play and saves; the game itself is prepared
- [ ] More exact ground heights — laser-measured height data where it is free; tested, not in the game

### Behind the scenes
- [ ] Multi-AI workspace — one shared place where several AI assistants work on the game together; LibreChat is the main candidate, Open WebUI and AnythingLLM are the alternatives

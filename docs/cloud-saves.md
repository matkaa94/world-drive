# Cloud saves and shared map cache

Two optional online services. Both are **off until their values are pasted into `config.js`**; with
them off (or offline, or not signed in) the game works exactly as before.

| Service | What it does | Code | Free tier |
|---|---|---|---|
| Google sign-in + cloud saves | Same progress on every device | `cloud.js`, `cloud/firebase/` | Firebase Spark: 50k reads / 20k writes per day, 1 GiB |
| Shared OSM tile cache | Each map square is downloaded from Overpass once for all players | `cloud/tile-cache/` | Workers 100k requests/day, D1 5 GB (500 MB per database) |

## 1. Google sign-in + cloud saves (Firebase)

### Setup (Matej, once, ~10 minutes)
1. Go to https://console.firebase.google.com → **Create a project** → name `world-drive` → Google Analytics off → Create.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**, pick your support e-mail, Save.
3. **Authentication → Settings → Authorized domains → Add domain**: `matkaa94.github.io` (later also `world-drive.io`).
4. **Build → Firestore Database → Create database** → Standard edition, location `europe-west3 (Frankfurt)` (cannot be changed later) → **Start in production mode**.
5. Firestore → **Rules** tab → replace everything with the content of `cloud/firebase/firestore.rules` → **Publish**.
6. **Project settings (gear) → General → Your apps → Web (`</>`)** → nickname `world-drive-web`, no Hosting → Register. Firebase shows a `firebaseConfig = { … }` block.
7. Send these four values (they are public, every player's browser gets them; that is normal for Firebase web apps and the rules from step 5 protect the data): `apiKey`, `authDomain`, `projectId`, `appId`.

Never send: your Google password, anything from **Service accounts** (private key JSON), or a CI token. Those are secrets and the game does not need them.

### Guest mode (Matej 2026-12-16, final rule)
Not signed in = guest: progress is saved **on this device only** (localStorage, as before accounts).
Signing in with Google uploads it and keeps the same progress on every device. The menu box says
"Playing as guest: progress saved on this device only" + **Sign in with Google**.
- Signing out first uploads, then removes the progress from the device (the next guest or another
  Google account must not get it); it comes back on the next sign-in. If the upload fails (offline)
  sign-out is cancelled.
- A "no save for guests" switch still exists in cloud.js (`GUEST_NO_SAVE`, off), from an earlier rule.

### Sign-in method
Google Identity Services (Google's own button / One Tap on the page) gets a Google ID token, which is
given to Firebase with `signInWithCredential`. The Firebase popup (firebaseapp.com page) is only a
fallback ("Other sign-in window"): on Chrome Android its result never came back to github.io (0.94/0.95).
Setup: `config.js` `googleClientId` = the OAuth "Web client (auto created by Google Service)" of the
Firebase project; in Google Cloud console → APIs & Services → Credentials → that client → Authorized
JavaScript origins must contain `https://matkaa94.github.io` (later also `https://world-drive.io`).

### How it works
- Menu shows **Sign in with Google**. After sign-in the progress of this device and the cloud copy are merged, the page restarts once, and from then on every device signed in to the same Google account shares one save.
- Boot: the game module awaits `window.__WD_CLOUD_READY` (max ~4 s). Signed in → cloud copy is pulled and merged into localStorage before the game reads it. Slower than 4 s / offline → the game starts with the local save and the merge result is used on the next start.
- While playing: every 90 s and when the tab is hidden, saves that changed are merged into the cloud. The running game is never overwritten; if another device has newer progress the menu offers **Reload**.
- **Reset career** also deletes career, streets, districts and fog from the cloud and garages from the cloud (the travel ticket log stays, so a reset gives no extra tickets).

### Synced keys and merge rules (`SAVE_KEYS` in `cloud.js`)
| localStorage key | Merge when two devices both changed it |
|---|---|
| `wd-career-v1` | whole record; if both devices played since their last sync, the one with more total XP wins (the other session's career gain is lost; fog/streets/districts are never lost) |
| `wd-fog-v1` | bitwise OR per 64×64 block; stored in Firestore as shards of 16×16 blocks (`players/{uid}/fog/{sx_sy}`) |
| `wd-streets-v1` | set union (cap 10,000, newest kept) |
| `wd-districts-v1` | union of ids, max `seen`/`km`/`tot`, earliest `done`, union of `nb`, earliest `at` |
| `wd-garages-v1` | union by `id`, larger `t` wins, home first; ids in `rm` stay removed (never the last garage); home = the one chosen last (`hs`), else the oldest; `mv` = latest move or removal. Test: `node cloud/firebase/test-garages.cjs` |
| `wd-landmarks-v1` | found landmarks: union by id, earliest find |
| `wd-trials-v1` | time trials: union of courses by id (removed stay removed), faster lap per car; `w`: famous courses, best medal + faster lap per car |
| `wd-openroad-v1` | travel tickets: union of the `uses` log and of the `adds` log (newest 500 each), so tickets can't be farmed on two devices |
| `wd-last-spot-v1` | newest `t` (continue driving on another device) |

Device-only (not synced): settings, `wd-car`, caches (`wd-district-geo-v1`, IndexedDB).

**Adding a new save**: keep it in its own localStorage key as JSON with a `v` field, then add one line to
`SAVE_KEYS` with `kind: 'record'` + `better(a, b)` or `kind: 'merge'` + `merge(local, cloud)` (must be
commutative and idempotent). The game code itself needs no change. Add the key to the table above.

### Firestore layout
`players/{uid}` {v, name, seen} · `players/{uid}/saves/{key}` {rev, at, data: JSON text} · `players/{uid}/fog/{shard}` {b, at}.
Records use a revision number: a device that synced rev N and changed nothing takes the cloud copy; a device that changed and sees rev N still pushes N+1.
`leaderboard/{uid}` {name, km, districts, drift, earned, streets, at}: public leaderboard row (since 2026-12-19). Every signed-in player can read; only the owner writes, fields and number ranges are checked in the rules. Written by `WDCloud.board.push()` after every live sync and when the Leaderboards tab opens; `WDCloud.board.top(field, n)` reads the top n (single-field index, automatic). The name is a nickname (`wd-board-name` on the device, default "Driver XXXX"), never the Google name. **After this change the rules must be published again** (step 5 above), or the tab shows "not switched on yet".

### Test locally
Firebase emulator: `cd cloud/firebase && npx firebase-tools emulators:start --only auth,firestore --project demo-world-drive`,
then a `config.js` with `firebase: {apiKey:'demo', authDomain:'demo-world-drive.firebaseapp.com', projectId:'demo-world-drive', appId:'1:1:web:1'}`
and `firebaseEmulator: {auth:'http://127.0.0.1:9099', host:'127.0.0.1', firestorePort:8080}`. `WDCloud._testSignIn('someone')` signs in a fake Google account.
Hooks: `WDCloud.user`, `WDCloud.state`, `WDCloud.sync()`, `WDCloud.wipe()`.

## 2. Shared OSM tile cache (Cloudflare Worker + D1)
See `cloud/tile-cache/README.md` for setup. Game side: `TILE_CACHE_URL` (from `config.js` `tileCache`,
or `?tilecache=<url>` / `?tilecache=off` in the address), stream worker `fetchTile` → `tcGet` per
zoom-16 square, `tcMerge`, fallback `fetchTileDirect`. Hook `await __WD_TILECACHE()` → {url, stat: {ok, hit, miss, stale, fail}}.
**Whenever `overpassQ` in index.html changes: run `node cloud/tile-cache/sync-query.mjs` and redeploy the worker**
(until then the game skips the cache by itself, because the query hash no longer matches).

### Several squares at once, place answers (2026-12-24)
- `/v1/tiles/16?k=…`: stored squares in bundles (4 with D1, 9 with R2). Same drive, everything stored: 43 requests instead of 101. `tcBundle` / `tcMany` in the stream worker; an older cache worker answers 404 and the game asks one by one as before.
- `/v1/place/…` (`src/places.js`): admin areas at a point, outlines, neighbours, streets of a district, address, search. `placeGet()` in index.html; 404 = older worker, ask OpenStreetMap directly; 503 busy = try again later.
- Many players asking for the same new square or place: one request upstream, the others wait for it. Nominatim gets at most one request a second in total.
- Start of a drive: the start map comes from the squares (`startSquares`); the public Overpass servers are only asked when these take longer than 7 s.
- Test: `npm run test:many` in cloud/tile-cache (local, nothing outside is asked).

## 3. Live multiplayer (Firebase Realtime Database) — 2026-12-21
`live.js` (classic script after cloud.js) + a small block in `index.html` (`liveTick`, `drawMinimapLive`).
- **What players see**: other drivers within ~1–1.5 km drive on your streets as their car (any of the 46 Orvan cars) with a cyan name tag (under 260 m), and show as cyan dots on the minimap / M map (name on the M map). Ghost cars: no collisions yet. The main screen shows how many players are online, how many drive near your car and the three busiest towns (see "Player counts").
- **Why RTDB, not Firestore**: positions change 4×/s; RTDB has no per-write cost, pushes to listeners in ~100 ms, and `onDisconnect()` removes a player when the tab closes or loses the network, so the online count stays true.
- **Layout**: `online/{uid}` `{n, p, m, c, la, lo, t}` (position rounded to 0.01° ≈ 1 km, every 60 s or on place change); `cells/{latCell_lonCell}/{uid}` `{x, y, h, v, a, p, r, c, n, t}` (0.01° squares, how often: see below). Each player writes only their own cell and listens to the 3×3 cells around it; the cell entry is removed when leaving the cell, going back to the menu or disconnecting. Remote cars are drawn 300 ms in the past and interpolated (dead-reckoned up to 1.2 s if updates stop; jumps > 300 m snap). Height: sent as MSL, placed with the local `surfaceY` (bridges kept).
- **Identity**: every player (guests too) gets an anonymous Firebase login on a separate app instance `wd-live`, so cloud.js saves are untouched. Name = the player name (below), guests too; "Guest XXXX" is only a fallback.
- **Player name (2026-12-29)**: typed at the first start (`nameAsk(true)`, cannot be skipped), changed with `nameSet()` everywhere (Settings, Friends, leaderboards). Saved as `wd-board-name`; `FR.name` + `FR.nt` (time) in `wd-friends-v1` carry it to other devices, the name typed last wins. Not unique on purpose: players are told apart by id or friend code only, never compare names. 2 to 16 characters, letters of every script, rude ones refused (`WDCloud.rude`). Removed on sign-out.
- **Rules**: `cloud/firebase/database.rules.json` (signed-in = anonymous ok; only your own rows; only known fields, numbers range-checked; cell keys checked).
- **Config**: `firebase.databaseURL` in config.js (empty = multiplayer off). Failed start (no anonymous provider, offline) retries every 60 s.
- **Cost (Spark free plan)**: 100 simultaneous connections, 10 GB/month download, 1 GB stored. One nearby pair of drivers ≈ 4 × 150 B/s each way ≈ 2 MB/h per watcher; far-away players cost nothing extra. Past ~100 players at once: Blaze plan (pay as you go) or shard databases.
- **Switch-on (Firebase console, project world-drive-8340c)**: 1) Build → Realtime Database → Create database, location Belgium (europe-west1), start in locked mode. 2) Rules tab → paste database.rules.json → Publish. 3) Authentication → Sign-in method → Add new provider → Anonymous → Enable. If the database URL shown is not `https://world-drive-8340c-default-rtdb.europe-west1.firebasedatabase.app`, put the real one in config.js.
- **Test**: `firebase emulators:start --only auth,database` in cloud/firebase (firebase-tools 15.x runs on Java 21; 16.x needs Java 25), serve the repo on :8765, `SDKDIR=<node_modules/firebase/> node cloud/firebase/test-live.mjs` (presence count, cell sync, rule denials, removal when a tab closes). Hooks: `WDLive.state`, `WDLive._inject(id, row)`, `__WD_LIVE()`, `__WD_XZ2LL(x,z)`, `__WD_ALT(x,z)`.
- **Later**: collisions between players (needs authority rules), races, players on the G map worldwide, server-side rate limits.

### How often a car sends (2026-12-24, prepared for many players)
- The database takes about 1,000 writes a second for everyone together. `sendEvery()`: nobody in the 3 × 3 cells = every 5 s (10 s parked); someone further than 400 m = 1/s; closer = 4/s; parked = every 3 s. The first row of another car switches both sides to the full rate at once.
- Crowds: a player receives at most about 60 positions a second (`CROWD_PER_S`), so in a crowd everyone sends less often, and follows at most 40 cars in the own cell and 12 in each neighbour cell (the first by id: in a crowd of more than 40 in one cell a friend can be missing). Cars that send less often are drawn up to 1.5 s in the past, so they still move smoothly. The game draws the nearest 20 (phones 10).
- Without a connection nothing is sent: when the plan's limit was reached, the SDK queued four writes a second for as long as the player drove. A tab in the background for a minute gives its connection back.
- Load test `cloud/firebase/load-live.mjs` (many clients in one process against the emulators), before → after: 100 cars alone 379 → 17 writes/s; 60 cars within 600 m, received per player 222 → 62 positions/s; 200 alone 25 writes/s. Calculated from that: about 5,000 spread-out drivers instead of 250. Not tested with real devices or the real database.

### Player counts (2026-12-24)
- Before 1.80 every client listened to the whole `online` list, so the download grew with players × players. Now one open main menu counts for all: when the shared count is older than `countEvery(n)` (20 s for up to 100 players, 200 ms per player above, at most 5 min) one of them reads `online` once and writes `cells/90003_0/{uid}` `h` = players, `p` = driving, and the three biggest towns to `cells/90003_1..3/{uid}` (`n` town, `h` players). Who counts is decided by a random wait that puts about one player ahead of the rest. Drivers and hidden tabs do not listen.
- Near you: a driver keeps one row without a position in `cells/{20900 + 0.1° row}_{0.1° column}/{uid}`, refreshed once a minute. The menu reads the 3 × 3 squares around the car (Central Europe: about 33 × 22 km) once a minute, at most 100 rows each ("99+").
- These are cells no place on Earth has, so the published rules cover them and nothing has to be changed in the Firebase console. A cheater could write a wrong count; it is display only.
- Test: `test-counts.mjs` (24 players): the whole list was read twice in 45 s by everybody together, one menu downloaded about 2.5 KB in that time.

### Friends (2026-12-28, replaces the groups of 2.49)
- Every player has a mailbox cell no place on Earth has: `cells/{91000..99999}_{10000..99999}`, picked at random; the 6-character friend code (`#add=CODE`) is that pair as one number in base 36 (810 million). Friends write their row into each other's mailbox, each player listens to their own one. The published rules cover it.
- Row fields: see the comment "friends" in `live.js`. State 7 = request, 8 = declined / removed / taken back, 5 = offline (set by `onDisconnect`, the row stays as "last seen").
- Only the game decides who is a friend. The server does not check it: somebody who knows a player's code and reads the database directly could read that mailbox. Strict rules would need a `friends/` branch and publishing new rules.
- Own race lobby: the host's cell with a minus before the second number, told apart per course by the start point. `WDLive.room.join(n, me, host)`. Two lobbies opened at the same moment join in the one with the lower code.
- Cost: one combined write when something changes, every 5 s while you drive and a friend is online, else once a minute. At most 50 friends.
- Saved as `wd-friends-v1` (own code, name, friends with state), synced with Google sign-in: older code wins, newest change per friend.

### Car looks (2026-12-23)
- Saved in `wd-career-v1` as `look: { carId: { c: code, n: plate, t: ms } }`. On a conflict every car keeps the look with the newest `t` (`keepParts` in cloud.js). 1.26 keeps the field and ignores it.
- Mileage in `wd-career-v1`: `odo: { carId: { deviceId: km } }`, `odo0` (km from before the counters) and `idle.odo: { explorer: km }`. On a conflict the higher number per entry wins (`mergeOdo` in cloud.js). Km per day `days: { day: { m: { deviceId: km }, x: { explorer: km } } }` follow the same rule.
- Other players: `cells/90002_0/{uid}`, a cell no place on Earth has, like the race rooms, so the published rules cover it: `n` = look code (11 of max 24 characters), `c` = plate text (max 8 of 12). Written once per change while driving, removed in the menu or when the tab closes. Read once per driver near you. The receiver checks the code and filters the plate text again.
- Tested with the database emulator and our rules: look seen, changed, back to factory, row gone after leaving.

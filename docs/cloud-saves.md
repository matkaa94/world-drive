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

### Guest mode (Matej 2026-12-16)
Not signed in = guest: **no progress is saved** (career, fog, streets, districts, garages, continue spot).
`cloud.js` redirects the game's localStorage writes for these keys to memory, so the game code is unchanged;
a reload starts the guest from zero. The menu shows "Guest: your progress is not saved" + **Sign in with
Google to save**, the driving screen a line under the street name. Exceptions:
- Progress already on a device from before accounts is still read (not lost) and goes into the account on
  the first sign-in, together with what was driven in that guest session.
- Open Road ticket use (`wd-openroad-v1`) is saved even for guests, or a reload would give new tickets.
- Signing out first uploads, then removes the progress from the device (next guest / another account
  must not get it). If the upload fails (offline) sign-out is cancelled.

### How it works
- Menu shows **Sign in with Google**. After sign-in the progress of this device and the cloud copy are merged, the page restarts once, and from then on every device signed in to the same Google account shares one save.
- Boot: the game module awaits `window.__WD_CLOUD_READY` (max ~4 s). Signed in → cloud copy is pulled and merged into localStorage before the game reads it. Slower than 4 s / offline → the game starts with the local save and the merge result is used on the next start.
- While playing: every 90 s and when the tab is hidden, saves that changed are merged into the cloud. The running game is never overwritten; if another device has newer progress the menu offers **Reload**.
- **Reset career** also deletes career, streets, districts and fog from the cloud and garages from the cloud (Open Road token use stays, so a reset gives no extra tokens).

### Synced keys and merge rules (`SAVE_KEYS` in `cloud.js`)
| localStorage key | Merge when two devices both changed it |
|---|---|
| `wd-career-v1` | whole record; if both devices played since their last sync, the one with more total XP wins (the other session's career gain is lost; fog/streets/districts are never lost) |
| `wd-fog-v1` | bitwise OR per 64×64 block; stored in Firestore as shards of 16×16 blocks (`players/{uid}/fog/{sx_sy}`) |
| `wd-streets-v1` | set union (cap 10,000, newest kept) |
| `wd-districts-v1` | union of ids, max `seen`/`km`/`tot`, earliest `done`, union of `nb`, earliest `at` |
| `wd-garages-v1` | union by `id`, larger `t` wins, home first |
| `wd-openroad-v1` | union of the `uses` log (newest 20) so tokens can't be farmed on two devices; spot with larger `t` |
| `wd-last-spot-v1` | newest `t` (continue driving on another device) |

Device-only (not synced): settings, `wd-car`, `wd-gamemode`, `wd-open-last-v1`, caches (`wd-district-geo-v1`, IndexedDB).

**Adding a new save**: keep it in its own localStorage key as JSON with a `v` field, then add one line to
`SAVE_KEYS` with `kind: 'record'` + `better(a, b)` or `kind: 'merge'` + `merge(local, cloud)` (must be
commutative and idempotent). The game code itself needs no change. Add the key to the table above.

### Firestore layout
`players/{uid}` {v, name, seen} · `players/{uid}/saves/{key}` {rev, at, data: JSON text} · `players/{uid}/fog/{shard}` {b, at}.
Records use a revision number: a device that synced rev N and changed nothing takes the cloud copy; a device that changed and sees rev N still pushes N+1.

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

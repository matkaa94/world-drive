# World Drive design style

The shared look for every World Drive image, icon, promo picture and AI-generated design (cars first, later buildings, props, UI art). Reuse these rules so everything in the series matches side by side.

## Shared style

- **Look:** stylised low-poly 3D game asset, clean and modern (same spirit as the CC0 kits we use: Kenney, KayKit), slightly chunky and readable, not cartoonish.
- **Geometry:** simplified shapes with crisp bevelled edges, flat panels, a few large forms; no tiny details.
- **Materials:** matte, mostly flat colours with soft gradient shading. Dark grey/black trim. Glass: dark tint with a subtle blue reflection.
- **Light:** soft, realistic daylight from the upper left, gentle ambient occlusion, short soft contact shadow.
- **Accent:** subtle neon blue `#3fa9ff` only on light edges and lamps, matching the logo glow (logo: "W[globe]RLD / DRIVE", Orbitron 900, neon blue on dark).
- **Background:** plain dark navy `#07080d` with a faint blue glow behind the object, or transparent.
- **Scale:** real-world proportions and scale; one camera and light setup per series.
- **Fictional designs only:** real objects give typical proportions for their class, nothing more. See "IP rules" below.
- **Never:** text, watermarks, people (unless a template says otherwise).

Site and logo colours: background `#07080d`, cards `#111522`, blue `#3fb4ff`, gold `#f2c14e`, teal `#2fd3b5`; fonts Orbitron (headings) and Inter (text).

## IP rules (decided by Matej, 2026-12-16)

Safest route for an indie game: fully fictional, generic designs (no parody of specific brands).

- **Fictional vehicles and names only.** Every car gets an original name (e.g. "Apex Wagon", "Vanguard Nomad").
- **No real logos, badges, brand or model names**, and no reversed, misspelled or look-alike names (no "Idua" for Audi).
- **Never copy a specific model's design.** No 1:1 body lines, signature grilles or signature light designs. Real cars only give the typical proportions of their class; blend generic cues so it reads as "a station wagon", not as a brand.
- **Real cars only through official licensing** agreements with the manufacturer. None exist today.
- The same applies to other brands in the world (shops, products, billboards): real shop names on facades come from OSM data as plain text; no copied logos.
- Not legal advice: have an IP lawyer check before a commercial launch.

## Templates

Swap the part in brackets, keep the rest unchanged so the whole series matches.

### Cars

The full car pipeline (IP sanitising checklist, 3D generation, rig spec, stats, repaint) is in `docs/car-pipeline.md`. Never put a real brand or model name in the prompt; describe the class and its real size only.

Swap `[VEHICLE CLASS]` and `[FICTIONAL NAME]`; keep the rest unchanged. The sheet gives all 4 sides of the same car (front, rear, left, right) so it can be used directly as a Tripo / Blender modelling reference and the sides blend cleanly.

```
Create a turnaround reference sheet of a fictional [VEHICLE CLASS, e.g. compact hatchback / mid-size station wagon / sporty crossover / pickup / city bus] for the game "World Drive", named "[FICTIONAL NAME, e.g. Apex Wagon]".

Design rules (important):
- Invent an original, generic vehicle of this class. Use only typical real-world proportions for the class (size, wheelbase, roof line, overhangs) as a guide; do NOT reproduce any specific real car model.
- Blend generic cues so it reads as "a modern [class]", not as any brand. Original front fascia, original headlight and tail-light shapes, original grille.
- No real brand names, model names, logos, badges, emblems, signature grilles or signature lighting designs. No reversed or misspelled brand names. Badges, if any, are simple abstract shapes.

Views (for 3D modelling reference):
- 4 orthographic views of the exact same vehicle: front, rear, left side, right side.
- Identical scale, ground line, lighting and colour in every view; views aligned on one sheet in a 2×2 grid (or 4 separate matching images).
- No perspective distortion; camera centred at mid-body height for each view.

Style:
- Stylised low-poly 3D game asset, clean and modern (similar spirit to CC0 kits like Kenney / KayKit), slightly chunky and readable, not cartoonish.
- Simplified geometry, crisp bevelled edges, a few large flat panels, no tiny details.
- Matte, mostly flat colours with soft gradient shading. One solid body colour, dark grey/black trim, dark tinted glass with a subtle blue reflection, simple round wheels, dark tyres, light grey rims.
- Soft even studio light, gentle ambient occlusion, short soft contact shadow.
- Accent: subtle neon-blue (#3fa9ff) on light edges and headlights only, matching the game logo.
- Background: plain dark navy (#07080d), or transparent.
- No text, no labels, no watermark, no people.
```

Optional hero shot (for menus and the website): same prompt, but replace the "Views" block with "3/4 front view, camera at about roof height, whole vehicle visible, consistent scale and lighting across the series."

### Buildings
One scheme (`buildings.js`) draws every OSM building: real outline and height, nothing invented in size.
- One window bay per texture layer (36 layers), painted in code (CC0). Whole bays only: windows are fitted to each wall, storeys to the real height.
- Muted plaster and brick colours; tagged colours keep their hue but lose the neon (`calm`). Windows recessed, warm light at night, some blinds.
- Walls touching a neighbour are plain. Roofs slope along the real outline.
- Style per country (`RG`, `STYLE_GRID`): palette, roof material and pitch, share of old houses, house type. `ww` is the neutral one. A new style = one line in `RG` plus a letter in `tools/style-grid.py`.
- Small parts (cornices, balconies, dormers, chimneys) go in the detail mesh, which only near tiles show.

### Props and street furniture

Models live in `props.js` (built in code, nothing to download). Rules, from the skills `prop-artist`, `lowpoly-style`, `threejs-procedural-geometry` and `vegetation-artist`:

- **Real size in metres**, origin on the ground at the middle of the foot. Check against a 1.75 m person.
- **Shape first:** it must be recognisable as a flat silhouette from the driver's seat. No detail smaller than about 2 cm.
- **Triangles:** 60-250 for anything that stands in every street, up to about 500 for rare or large objects.
- **No hard edges:** `Kit.box` rounds every box of 6.5 cm or more by itself (`softBox`, 44 triangles, blended normals); use `Kit.plate`, `Kit.dome` and `roundRect` for signs, lids and caps. Leave thin slats and posts as plain boxes.
- **One material:** vertex colours in the trees' material, so a tile draws all objects together. A second material only for things that light up (lamp lens).
- **Colours:** anthracite `#4b5259`, zinc `#a9afb4`, wood `#a06f45` / `#8d5f3a`, concrete `#a7a39a`, sign red `#c4122e`, sign blue `#1f5fae`. Bright colour only where the real object has it (container lids, signs, playground). Lamp posts are neutral grey.
- **Darker toward the ground** (`paint()`): a contact shadow that costs nothing.
- **Trees:** root flare, a leader through the crown, limbs at different heights turned by the golden angle, smooth bark, crowns lighter on top.
- **Check before shipping:** the skill's `auditGeometry` on `propParts(name)`; faces of different colours must never lie in the same plane (they flicker).

### Body parts
- Simple, sturdy shapes that read from the chase camera; black by default, no maker's shapes or names. New part = a function in `BUILD` (carparts.js) that measures the car, never fixed positions.

### Light and surfaces
- The sky decides: sun, shade, haze and reflections all come from the same sky formula. No fixed sky pictures.
- Day has a clear sunny and shady side, night is dark with warm lamps and windows. Nothing glows by day.
- Asphalt is neutral grey, never blue. Greens are calm (grass `#5d8a4a`); the strongest colours belong to cars, signs and shops.
- Everything touches the ground: a shadow or soft shade under each object.

## Game screens (menus, windows, driving screen)

One look for everything the player reads or taps (CSS tokens in `:root` of `index.html`).

- **Colours:** background `#05070e`, window `#0a1122`, raised box `#111b34`, line `rgba(130,185,255,.2)`, text `#eef4ff`, quiet text `#a9b6cc`.
- **Meaning:** gold `#f2c14e` = go or spend, one gold button per screen. Blue `#3fb4ff` / `#1c5f9c` = where you are, what is selected or switched on. Green = good, red = bad.
- **Type:** Inter for everything, Orbitron only for window titles, place names on the trip screens and the car name (its 0 and 7 are hard to read as numbers). Normal sentence case, no wide spacing.
- **Choosing a car:** always show the picture of the player's own car as built, never a list of names. One big picture, round arrows left and right of the name (44 px or more, never over the car), the position as "3 of 12", no arrows with one car.
- **Windows:** `.card.win` with `.win-h` (icon, title, way out `.win-x` top right), `.win-b` (scrolls) and `.win-f` (what you chose + main action).
- **Trip screens** (loading, ready): `.trip`, the car on the planet, progress painted on a road.
- **Symbols:** level = `.lvl`, a blue highway shield with the number. Skill point = `spIco(n)` / `#i-sp`, a gold road-sign diamond with a star. All other icons are Lucide symbols in the page, never the phone's own emoji: `uiEmo(html)` and `putUi(el, text)` swap an emoji in a text for its icon (table `UI_EMO`).
- **Settings:** add a `<select>` in a `.set-sec`. With `data-seg` an on/off list becomes a switch, a short list a row of buttons.
- **Driving controls (phone):** round pedals (`.pedal`, size `--d`) placed around the thumb on Gas, positions from `--gas`, `--brk`, `--hbk` on `#touch-ui`; the other hand = `direction: rtl` on the pedal box. Cyan `--n2o` is only for nitro. An amount that belongs to a button is a ring around that button.
- **Feedback:** every reward has a sound from `SFX`; reward messages while driving are one see-through line (`.rw`, no tap) through `bannerShow` (they take turns), never a big sign over the road. Teach by doing: one short line (`#coach`), gone once it is done.
- **Driving screen:** one slim top bar (`#top-bar`) holds what is always there: buttons, turn arrow, street, goal or job, level, money, clock. The road below stays free. Pop-ups are one see-through line under the bar (`HUD_STACK`), scores and warnings go to `#hud-l`, short +XP and money texts to `#hud-r` (`careerPop`). Both side columns swap with `body.phone.steer-right`. Nothing new in the middle of the screen. Lanes for the next junction (`#lane-hud`) hang first under the bar: lit = white with a blue line below, other lanes grey.
- **Streak badges:** one road-sign shape and colour per streak (wheel nut violet = drift, shield gold = crash-free, round green = steady, orange octagon = wrong way). Border pieces = hits left (left half cars, right half lights and signs, used = red and thinner), filling = time, small tag = value. A new streak uses `badge(id, o)` and gets its own shape and own symbol (`#i-b-…`), never copied from another game. The symbols are small filled pictures that show the scene (drift = car + curved tyre marks, crash = car + tree + boom), white with one or two accent colours; check them at 25 px. Rewards on the side are symbol + number (`POP_SYM`); words only where something must be explained.
- **Touch:** at least 44 px for a button in a window; hover looks only for a real pointer.
- **Rarity (cards):** common `#a9b6cc`, rare `#3fb4ff`, epic `#b46cff`, legendary `#f2c14e`. Never by colour alone: badge shape (circle, rounded square, hexagon, star) and 1–4 diamonds say it too. Card back = globe logo on a road lane. Animations only move or fade (transform/opacity), play once, and never put `filter` on the flipping element (it breaks the 3D flip).

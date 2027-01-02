<!-- Phase 17 (7 Dec 2026, Site audit (7 Dec) A27-A40). The rules every page follows. -->
# Design system

> **Phase 22 (22 Dec 2026): black replaces pixel as the site's look.** The
> section "Black (phase 22)" below wins over everything older in this file
> and in looks.md. Pixel survives only inside the games (Skyline's scene,
> Ripple) and as the face for the wordmark, headlines and tier names.

Goal: genuine and premium, not templated. One loud moment per page, calm
everything else. Where this conflicts with an older section of design.md,
this wins. The CSS lives in the "Design system (phase 17)" layer at the end of
`frontend/src/styles/app.css`; tokens in `theme.css`.

## Type

| Token | Size | Use |
|---|---|---|
| `--text-legal` | 13 px | Legal and source lines only (footer notice, "Sources and notes") |
| `--text-sm` (`--text-xs` maps here) | 14 px | Labels, meta, captions, chips |
| `--text-md` | 16 px | Body. The default |
| `--text-lg` | 20 px | Lead lines, card titles, panel titles |
| `--text-xl` | 28 px | Section titles, big figures in tiles |
| `--head-page` | 40 px | Page titles, mixed case (Atkinson 700) |
| `--head-hero` | 72 px (40 on phones) | The one condensed moment |

Nothing under 14 px except legal lines. No sizes between the steps.

**Condensed capitals (Barlow Condensed) once per page:** Home's main line,
the company name on a company page, the score on a results page, the
Practice round's company line. Page titles, tile names and section titles
are mixed case in the text face.

## Surfaces (three, no more)

1. **The open page**: content straight on `--page`. Heroes are open (no box).
2. **The raised card**: `.glass.panel`, `.sector-tile`, sheets. One fill
   (`--card`), a soft shadow, no visible border in dark mode, a hairline in
   light mode. A card inside a card is open (no fill), split by hairlines.
3. **The game slab**: the range slab, Home's hero object, the guide's
   objects, the results range lines. The only textured surface.

## Texture: `SITE_TEXTURE` (`calm` default, `full` = phase 16)

- `calm` (A30, A31; reverses phase 16, needs Hriday's OK): engraving and
  grain only on Home's hero and the game slab. Tiles take a calm tint of
  their **sector** colour; difficulty is a word ("Easy", "Medium", "Hard")
  in a small chip, never the tile's colour.
- `full`: phase 16 as built (engraving and grain on every tile, colour by
  difficulty).
- Set at build time with `VITE_SITE_TEXTURE`; preview builds also accept
  `?texture=full|calm` (kept for the tab; ignored on production hosts).
  `<html data-texture>` carries it.

## Sliders and labels (A36, A37)

- Tracks are a light hairline colour (`--track`), with tick marks at round
  numbers. Gold is yours.
- Labels on a range line never overlap: when two marks are closer than a
  label's width, one label goes above the line and one below
  (`lib/labelLanes.ts`).

## Placeholders (A14, A15)

Every loading state is shaped like what it loads (`Skeleton*` in
`components/Skeleton.tsx`): tiles for tile grids, a header, a slab and a
table for a round, rows for lists. No bare "Loading...". Each placeholder
holds the space of the content, so nothing shifts (CLS 0).

## Header and footer (A26, A40)

- Header: the logo mark at 28 px tall with the wordmark.
- Footer: logo, one line, contact, the links, "© 2026 Stackly".

## Motion

The restored scroll motion (design.md, "Scroll motion restored") applies to
raised cards and tiles. Check after any surface change: 390 px, CPU 4x,
about 60 fps, CLS 0.

## Copy

See voice.md. `COPY_V2` (default off) switches the rewritten lines on.

## Glass, press, busy and toasts (phase 20, 22 Dec)

Code: `frontend/src/styles/glass.css` (loaded last), `lib/glass.ts`,
`lib/toast.ts`, `components/Toaster.tsx`, `components/ActionButton.tsx`,
`components/ripple/AnswerBar.tsx`. The patterns behind it: `patterns.md`.

**The rule:** pixel is the game and the content; glass is the controls that
float above it. Never both in one element.

- **Glass only on** the top bar, the phone tab bar, the settings and sign-in
  sheets (and the other `.sheet`s), menus and popovers, toasts, the answer
  bar, and the small controls over the Ripple map (`.map-control`). Never on
  cards, tiles, tables, news or page backgrounds, and never glass on glass
  (a sheet's children have no blur). The old content class `.glass` keeps
  its name but has no blur.
- **Two variants.** Regular (`.glass-layer`, the default). Clear
  (`.glass-layer.is-clear`) only over the Ripple map; its fill is the 35%
  dimming layer (`--gl-clear-fill`) because lit clue pixels are bright.
- **Neutral.** Glass is never tinted. One main action per page (two at most)
  is solid gold; mark it `data-main-action`.
- **One token set** (`--gl-fill`, `--gl-blur`, `--gl-edge`, `--gl-edge-top`,
  `--gl-highlight`, `--gl-shadow`, `--gl-text`), with
  `-webkit-backdrop-filter`. Edge refraction (`#glass-refract`) only on
  Chromium desktops, as an extra.
- **Fallbacks:** a solid fill when `backdrop-filter` is unsupported
  (`html.no-backdrop`), under `prefers-reduced-transparency` and under
  `prefers-contrast: more` (plus a border in the text colour).
- **Limits:** at most 3 blurred elements on a phone screen; text on glass at
  least 4.5:1 over the lightest and darkest content (measured on scrolled
  screenshots, lowest 5.54:1). If 390 px at CPU 4x drops below 55 fps,
  reduce `--gl-blur` first.
- **Handles and switches** turn to glass only while held (`.is-active` on
  the slab knob, `:active` on the guide's knobs and switches).

**Press, hover, focus, disabled, busy.** Every button, link-button, tab,
switch and handle answers on pointer-down within a frame: scale 0.97 and a
brightness change (`transition-duration: 0s` on `:active`), then a spring
back (`--press-out`). Pixel buttons drop by their bevel instead. Tiles
scale 0.985; disclosure rows dim. Hit areas are at least 44 x 44 (the
layout box, or an invisible `::before` ring for small controls).
`frontend/scripts/check_press.mjs` checks both on every page at 390 and
1440 (556 controls, 0 failures on 22 Dec). Exempt: inline text links in
sentences, and disabled controls.

**Server actions** use `ActionButton` (or the same markup): the button keeps
its width and its colour, shows one spinner and a changed label
("Locking in...", "Buying...", "Signing in..."), sets `aria-busy`, and
ignores a second tap. A busy button is not styled as disabled.

**Optimistic only** for settings, theme and skin switches, filters and tabs
(rolled back with a message on failure). **Never** for forecasts, Ripple
answers, points or purchases: "Saved" only after the server confirms.

**Toasts** (`toast.success / info / error`): one at a time, glass,
announced through always-present `role="status"` (and `role="alert"` for
failures) regions. From the top on desktop, above the tab bar on phones
(moved to the top if a main button would be covered). About 2.5 s; 6 s for
errors, 9 s with Retry; paused on hover and focus; a swipe or a tap
dismisses. Only for: forecast saved, Ripple saved with points, item bought,
skin or theme applied, link or score copied, joined a class, signed in, and
any failure. A failure says what happened and what to do, offers Retry, and
keeps what the student entered. A mark (tick, "!", "i") as well as colour;
the sound and vibration settings add to it. In-place confirmation as well:
a tick on the button for about 1 s, `CountTo` for points, "Owned" on a
bought item. Reduced motion: fades only.

**Pages and bars.** Page changes run in a React transition, so the old page
stays until the new one is ready (no page spinner after the first load), and
the tapped tab lights up at once. `lib/prefetch.ts` loads a page's code and
first GETs on hover, focus or touch-start (a GET is reused once within 10 s;
any write clears them). The bars shrink on scroll down and return on scroll
up (`hooks/useScrollChrome.ts`, transforms only, the tab bar stays
visible); sheets grow out of the button that opened them (`useSheet`).
Forms check each field once you leave it (`FieldCheck`, `aria-invalid`).


## Black (phase 22, 22 Dec)

The look every page wears by default (`LOOK = "black"`, `features.ts`; CSS in
`styles/black.css`, Skyline's in `styles/skyline.css`).

- **Colour.** Page `#000`. Two surfaces only: `#0B0B0C` (resting, `--card`)
  and `#151517` (raised, `--raised`). No navy anywhere. Hairlines are white
  at 8 to 12%. **Gold is the only accent**: the one main button, links,
  "yours". Light mode follows the same rules (white page, `#F5F5F7` /
  `#EBEBED`, gold text darkened to `#8A6100` for contrast). Dark is the
  default for first visits.
- **Depth from light, not colour blocks.** A lit top edge (inset 1 px white
  at 6%) and a long soft shadow; gold glow only on the main button.
- **Fewer boxes.** Sections, page headers, Me's panels, Home's points strip
  and "Just reported" are open: space and a top hairline. Cards stay only
  for things you tap (shop items, practice tiles).
- **Type.** `-apple-system` first, Inter (OFL, self-hosted, Latin subset) as
  the fallback; three weights: 400, 600, 700. The pixel face (Pixelify Sans)
  only for the wordmark, headlines (`.hero-title`, `.pixel-display`) and
  inside the game. **Digits are never pixel:** `--font-pixel` starts with
  "Pixel Digits" (Inter's digits, + % . , − ₹ via `unicode-range`).
- **Spacing.** An 8 px grid; `--section-gap` 96 px (64 px on phones), at
  least double phase 20's.
- **Glass** by Apple's rules (see "Glass, press, busy and toasts"): only
  controls float. Over the 3D scene, secondary buttons are glass capsules
  (`.glass-capsule`, `.glass-layer.is-clear`); the main button is solid gold.
- **The 3D scene** is full-bleed behind the bars (pulled under the top bar
  with `--sky-pull`; on phones it runs edge to edge). One low-resolution
  render scaled up with hard edges (`image-rendering: pixelated`); text and
  numbers on top stay sharp.
- **CLS 0.** A page whose sections depend on data holds one screen-tall
  placeholder (`.page-hold`) until they all arrive; Skyline's loading
  placeholder has the game's own shape.
- **Themes.** The free theme item `theme-pixel` (now named "Black theme")
  wears black. Paper and arcade are off the shop's shelf (they fought black);
  their CSS stays for anyone who owns one.

## The sign style (phase 25, 22 Dec; vault "Phase 25 look (own identity)")

On Skyline and Home (`data-scene="full"`), `html[data-style="sign"]` (the
default) is a street of small shops built from studded bricks
(`frontend/src/styles/world.css`):

- Type: Baloo 2 800 for headings, buttons and the points total; Mukta for
  reading text; pixel lettering only for the logo and tier names. Fallback
  faces are sized from the real metrics, so the swap doesn't shift the page.
  The clock and total use tabular figures.
- Day: pure white panels, navy ink #10204A. Brick red #D13B2A is the one
  main action (white text; hover darkens to #B3301F, 4.5:1). Sun yellow
  #FFC629 is points and wins only. No gold on labels, links or borders.
  Night: navy panels; brick buttons get a light rim (#F07A68) for 3:1.
- The game panel is a sign board: a 12 px header strip (navy by day, since
  the board often stands against the sky), a 3 px outline and a row of
  studs on its top edge. Buttons are bricks: 8 px corners, a flat face and
  a darker lower edge that sinks when pressed. No pills, blur or glow.
- No small label above a heading: the turn count sits under the title.
- `?style=cream` (previews only) keeps the phase 24 look for comparison.
- Checked with `frontend/scripts/skyline/contrast.mjs` (text 4.5:1, large
  text and control edges 3:1, no warm off-white backgrounds) by day and
  night at 390 and 1440.

## The step style (phase 28, 23 Dec; previews only; Hriday likes it, so don't restyle it)

`html[data-style="step"]` covers every page (`frontend/src/styles/step.css`;
corner shapes in `step-shapes.css`, made by `frontend/scripts/step-shapes.mjs`):

- A tiny skyline is cut into each panel's corner with `border-image` (it often
  needs `!important`). Jersey 15 for headings and buttons, IBM Plex Sans for
  reading. Solid panels, no blur. Yellow is the main button, a 100, or yours.
- Anything with an edge needs side padding: older looks set it to 0.
- One motion for every Skyline result, the rise (`lib/rise.ts`).
- `frontend/scripts/skyline/contrast.mjs [base]` checks every page and a whole
  day for errors, overflow, contrast and tight panels. Run it after style work.

### Phase 30 (23 Dec; previews only)

- A result plays as a flight: 25 drives away, 50 flies low, 85 to the clouds,
  100 to space with SKYLINE between the plane and the Earth; a 0 is the engine
  coughing. Tap skips. Reduced motion shows the word only.
- One slow moment never lowers the picture's quality; every program, wall and
  shadow a flight needs is made during the intro. Check with
  `frontend/scripts/skyline/flights-fps.mjs` (visible window, fresh profile).
- The end panel has two tabs, "Your day" and "Best answers", and fits every
  screen from 360 x 640 (`scripts/skyline/end-panel.mjs`).
- The company's colours, goods and signs follow the day's trade
  (`world/trade.ts`): blue washing powder, mint sweets, orange toys. Pictures
  for each: `scripts/skyline/world-stills.mjs <base> all shop`.
- The first picture is asked for in `public/theme-init.js`, before the app
  loads. Rename the files there too if they ever move.

### Phase 31 (23 Dec; previews only)

- The whole game is Blender models made by the Python in `frontend/models/`
  (`models/make.sh` says how). Each comes in sizes: `0` close, `1` usual, `2`
  far for what is copied; full and `-lean` for the nine buildings.
- One shader, `world/lux.ts`, draws nearly everything: pixel pictures from
  `sheet.png`, baked light by day and night, corner shade in the vertex
  alpha, one shadow for the sun or moon, rim light, light through leaves and
  cloth. Tone mapping (ACES) is done once, at the end, in `post.ts`.
- `heroes.ts` holds the nine buildings (their doors, taps and moving parts),
  `features.ts` the 20 upgrades, `plan.ts` where everything in town stands,
  `land.ts` and `city.ts` draw it in copies, `folk.ts` the people.
- Any new shader must be ready before it is seen: add it to the engine's
  `effects()` or `cold` list. Never ask the graphics card a question while
  something moves (`getParameter`, reading a picture back).
- Check: `scripts/skyline/lab-fps.mjs` (steady play), `flights-fps.mjs` (the
  built page), `hitch.mjs` (what caused a pause), `lab-shot.mjs` (pictures).
  Limits: 60 a second at every building, nothing over 50 ms.

**Low (computers with a weak graphics card or none).** `lean.ts` is a second, short program with the same inputs: light at each
corner, one picture and no shadows. `keep.ts` keeps a picture of everything that stands still and draws only what moves; edges are
smoothed over four pictures. The engine asks for a new picture only when the last one is finished, so typing never waits. Low's
models are `*-lean.glb` (`models/far.mjs`, `HOLD=1` keeps stripes). A define the short program doesn't read must not be in
`LEAN_DEFINES`: each new label is one more program to build. Check with `WEAK=1 node scripts/skyline/frames.mjs`.
The roughness map is off (`TECH.rough`): no visible difference in seven scenes.

## Phase 32: slow flights, a clean phone, one quality for strong devices (24 Dec 2026)

- **Flights** (`lib/rise.ts`, `world/flight.ts`): out, top, back and rebuild in seconds: 100 is 3.8 + 2 + 2 + 3, 85 is
  2.8 + 1.2 + 1.6 + 2.4, 50 is 2 + 0.6 + 1.2 + 2, 25 is 1.2 + 0.5 + 0.8 + 1.5, 0 is 2 (phase 35 changed the last part: below). Slow and steady: a better answer goes
  further, never faster. An 85 and a 100 fly almost straight ahead; above the clouds, where nothing shows where you are, the
  plane is moved behind you, so the way home needs no turning round. A 50 and a 25 are watched from home. Where the camera
  looks is mixed, not how it is turned, so the horizon stays level. `flight.test.ts` holds the calm (no sudden speeding up,
  no quick turn), and `scripts/skyline/calm.mjs` measures it in the lab and saves strips of pictures.
- **Real time:** `engine.frame` moves things by the time since the last picture, but never by more than 1.3 times what a
  picture usually takes there (34 to 100 ms). One slow picture never makes the flight jump; a slow device sees all of it.
- **Rebuild:** old bricks lift away, scaffolding, then floors one at a time (`Rebuild.raised`), the roof last, then at most 20
  coins you can follow, each bringing its share of the heap.
- **Quality** (`world/pace.ts`): strong devices (Apple chips, recent phones, real desktop cards) start on High and stay
  there. Only the sharpness steps down, one small step after a long slow spell, and climbs back. A saved Low lasts one
  visit. Everything in the plot and across the street uses its near model at every level. The first line in Test tools
  says what a device was given.
- **Phones (760 px and under):** the top bar is the logo and one menu (`PhoneMenu.tsx`); Practice is in the menu; four tabs at
  most. The card is fixed at the bottom (above the keyboard while you type) and `Stage.aboveTheCard` frames the building in
  the space that is left, so nothing floats over it. In a turn and a result there is no bar and no tabs; in the air only the
  world and the name. Text is 16 px or more, except the preview line, which is said once a visit.

## Phase 34: looking for faults (24 Dec 2026)

**Two checks, run whenever a model, a place in `plan.ts` or a shader changes** (`npm run faults`, with `npx vite` up):

- `scripts/skyline/faults.mjs <checks> [levels] [none|each|mix] [out] [light|dark]` measures. `flicker`: two surfaces in one
  place. `backs`: a hole, or a face the wrong way round. `turn`: a slow half-degree turn, near and far, following each spot by
  its depth, and `pop` for a model that changes too suddenly. `touch`: one thing inside another. `float`: a thing with nothing
  under it. `people`: anyone walking through anyone or anything. `CROPS=1` saves close-ups with the spot marked.
- `scripts/skyline/faults-look.mjs <out> [levels] [none|each|mix|01230] [modes]` takes pictures to read by eye.

**What a clean run looks like.** Flicker under 100 px a view, all of it far away. Backs: lines one pixel wide under the roof
edges of distant buildings (their simple models have no underside; the wall shows there, so nothing is seen). Turn: single
sparkles on thin edges, no row of them in one place. Anything else is a fault.

**How to mend one:** change the shape. Never use `polygonOffset`, `renderOrder` or a moved depth range to hide it.

- Two flat things never share a plane. Leave 2 cm (0.03 units) or join them.
- A roof stops at the moulding or the wall it meets. It doesn't run on inside.
- `kit.quad(under=)` closes its own edges; an open tube or gutter needs a lid (`rim`).
- A sign on a roof needs flat roof under both feet: its place is in `heroes.ts`, one for each building.
- A wall that timber or piers cover needs `slab(cut=0.6)`: an upgrade's shade is kept in its corners, and a wall whose only
  corners are buried comes out black. Inside a part, never call `m.into` with that part's own name: it moves its middle.
- `far.mjs` can bend brick laid over many small corners. `KEEP=f31,f32` leaves such parts whole.
- Near and plain models swap with a 0.4 s dissolve (`city.ts` `SWAP`, `iTint.a` holds the part), so nothing pops.

## Phase 35: sharp, smooth, big coins (24 Dec 2026)

- **Two ways to draw, High only.** While the camera rests, what stands still is drawn once with every pixel of the page and
  kept (`world/rest.ts`); each picture is a copy of it, the shadows of what moves, and what moves. While the camera moves,
  each picture has fewer pixels (`pace.ts` says how many, 1.5 at most) and gathers more from the ones before it
  (`world/steady.ts`). A material with `uFade = -1` is marked "quick": it takes nothing from old pictures (the coins).
  Anything new that stands still but can change must say so (`lux.stillOld = true`), or the kept picture stays old.
- **Measuring:** `scripts/skyline/real-browser.mjs` opens the built game in the Chrome or Safari already on this Mac and
  reports every late picture. `bare<n>` measures the browser alone. Safari on this Mac shows an almost empty canvas of
  1440 x 900 at 2x at 57 pictures a second, so 57 is its ceiling, not the game's.
- **The pile** (`world/coins.ts`): `pileSize(score)` holds the sizes, `lieOf(i, score)` every coin's place, `POUR` the pours.
  All of it comes from numbers, never from chance. `engine.pileSpot` says where it stands and `withPile` makes the camera
  leave room for it. From 440 an open chest and six bars look out; `clearings` keeps coins off them. `plan.ts` leaves the
  room on the right (`px1`). Tap: coins jump. Drag: a groove, which fills in about 7 seconds.
- **Times** (`lib/rise.ts`): the pour comes after the building is finished. Whole results: 100 is 14.4 s, 85 is 10.9, 50 is
  7.9, 25 is 5.4, 0 is 2.
- **Nothing starts, stops or turns at once.** The follow camera and the plane look at an average of the way flown, the rebuild
  is one wave from the ground up, people stop, look at the pour and walk on (`folk.ts` `gaze`). Panels, rows and numbers share
  `--glide` (`hooks/useGlide.ts` for one that changes size).
- **The haze starts behind the building** however far back the camera stands (`engine.haze`): a small space for the picture no
  longer means a pale city.
- **The end on narrow windows (under 1024 px):** the score panel stands at the bottom and leaves room above for the building and
  the pile (`--city` in step.css). "Best answers" takes the whole height. On wider ones the panel stays beside the city with the
  same space above and below. `scripts/skyline/end-panel.mjs` checks both. Rows show the player's own answers.

## Phase 36: a new place every day (25 Dec 2026)

- **A place is one file**, `src/components/world/places/<id>.ts` (type `Place` in `places/place.ts`): its ground, its own version of
  `plan.ts`'s `Plan`, water, land that rises, what stands far off, sky, air, clothes, and the look of the Earth from a 100. The
  plot, the nine buildings, coins, plane, camera and rules never change. The green village is the world without a place.
- **Its models** come from `models/<id>.py` (shared parts: `models/places.py`), baked by `models/make.sh place <id>` and
  `make.sh placefolk <id>` into `public/models/places/`. They are fetched instead of the village's buildings, after the first
  question can be played. `only=a,b` makes a file with only those things: always bake all of them before you commit.
- **Which day gets which place:** `backend/app/services/skyline_places.py` (`PLAN`, `KIN`, `MADE`). A place that isn't in `MADE` shows
  the village. An admin can change a day's place on `#/days`; Me has a Places page.
- **To add one:** the model file, the place file, one line in `ALL` (`place.ts`), its id in `MADE`, stills
  (`world-stills.mjs <base> all own <id>`), then `places.test.ts` and the faults with `PLACE=<id>`. Look with
  `lab.html?place=<id>&level=0..25&mode=dark&hour=18.2` and `place-cam.mjs`.
- **What tells two places apart** is the shape of the land, the houses' outline and what stands behind your building, never colour
  alone. Harbour: open sea, a lighthouse, stilts. Snow: steep slopes, chalets, a cable car. Desert: dunes, an oasis, a fort, camels.
- **Traps.** Land must dip below the ground where it ends, or the two flicker (`sands`, `slope`). Trees far off must be light: heavy
  firs cost 12 pictures a second. After `carve` or `free` the lists are new ones: read them again. Parts that lie on a wall need
  more room at the far size (`s.q == 2`). A graphics program that is first asked for in a flight stops the picture for a second or
  two: `prime()` and `post.inks()` ask for all of them at the start.

## Twenty places (Phase 41, 29 Dec 2026)

**Fifteen since phase 46:** snow, canals, jungle, blossom, skies, harbour, canyon, village, desert, autumn, rice, savannah, cliffs, backwaters, moon, in the order of the days. Island, domes, fjord,
crystal and bay were taken out (branch `places-removed` keeps them). All fifteen are in `MADE`.

- **Different at a glance.** Put a new place beside all the others in one sheet of small pictures, by day and by night, at level 3 and level 11. If it could be mistaken for another, change its
  land or its houses, not its colours. Each has its own land, houses, plants, one landmark made only for it and one gentle moving thing.
- **Two starting points.** `places/upland.ts` for land that rises behind you, `places/quarter.ts` for a flat town with blocks. A place overrides getters and methods, never fields: the plan is laid
  in the parent's constructor, before a subclass's fields exist. `keep()` says how much room each kind needs; `apart` and `clearWays` then move or drop what stands in another thing or on a road.
- **`bed`** scales what stands in for flower beds, for places whose own plants are large.
- **Colours of copies.** One model can be painted differently per copy only if that surface is white and its roughness is exactly 1.0 (the shader reads 1.0 as "take the copy's colour" and shows
  0.55 gloss). At 0.9 every house stays white.
- **Faces.** `s.sheet(f)` faces du x dv: x to the right and z from + to - faces up. Look at every roof from above: three landmarks were inside out and vanished in flights.
- **Islands.** `layIsle` gives angles from 0 to 2 pi, `insideOf` uses -pi to pi: wrap the difference before comparing.
- **Sky.** `cave: true` gives glow-worms all day, no moon, and soft light instead of a sun (crystal).
- **Large far shapes** go in `AFAR` (`city.ts`), or their shadows fall over the whole town in blocks. The white line round a boat follows the water's `foam`.
- **Limits** (`places.test.ts`): 180 moving things of its own, 2,000 of its own that stand still, 900 that stir, 700 shared, 1,700 shared green. The model file stays near 3 MB.
- **Never bake two at once** on this Mac, and never while the fault checks run.

## Phase 43: Home's sky, the building site, a town that grows in a wave (29 Dec 2026)

**Home's sky.** `world/isles.ts`: brick clouds at three depths and six small islands (`models/isles.py`, `models/make.sh isles [draft]`, one file, 405 KB), each a piece of
another place and left out on that place's own day. They keep their place on the page while the block turns (`spotAt`: across, down, how far), so nothing is ever behind the
words, and are lit from the same side all the way round (their own sun, turned with the camera). They load after the block shows, never on a line that saves data, and leave
when Play is pressed. The plane's long trip (`LANES`, `Circuit` in `tiny.ts`) starts only when the block faces you; `tiny.test.ts` flies it clear of the shed, the tree and
the islands. Pictures: `scripts/skyline/home.mjs` (`FLY=1`, `PLAY=1`, `STILL=1`), `isles.mjs` (each island close up).

**The loading screen** (`components/skyline/site/`, `LoadingScene.tsx`, `lib/skyLoad.ts`) is a toy building site drawn in a worker: a floor goes up for each real part that
arrives. `.sky-load` is above `.world-back`, or its ending can't be seen. Films: `scripts/skyline/loading.mjs`, `site.mjs`, `ways-in.mjs`.

**A new building type changes the town in a wave** from yours outwards (`world/wave.ts`): the ground, water, houses, cars and people each take the new town as it reaches them.
A place that grows by height, not distance, says so in its file (`tall`, the dome), and one whose land has nothing under it says `hangs` (the sky islands). Stop it at a moment with
`scripts/skyline/wave.mjs`. When an answer leaves the building as it was, a band of light goes up it (`band.mjs`) and the result bar says how many steps the next one is.

**Traps.** `new Vector4()` is (0, 0, 0, 1): give `uTop` and `uFoot` `(0, 0, 0, 0)` or every top turns to snow. A material made while the world is lit differently keeps that light:
clone the sky's own clouds. `Wear.apart` is for things too far off to have the town's shadows.

**One switch** (`components/Segmented.tsx`): every option has the same width and the chosen one fills its share. Never a hand-made one. **Scroll bars** have no track.

**Every place at a glance**: "Places" on `#/days` (previews). `&city=1` in the address opens the full city. `scripts/skyline/places.mjs <base> <out> [city]` opens every link in a fresh browser.

## The place standard (Phase 37, 25 Dec 2026)

Every place, now and later, is checked against this before it is shown to Hriday: by looking at its pictures, not by assuming.

1. Beside the green village at the same camera point, it looks equally detailed.
2. Ground near the camera has at least three things going on: grain, wear and small objects. No visible repeat.
3. Different materials look different: wood, metal, stone, cloth, glass and water.
4. Everything that touches the ground has a contact shadow. Nothing floats.
5. Near, middle and far are easy to tell apart. No part is washed out or crushed to black, by day or by night.
6. Night has moonlight plus warm lamps that light what is around them.
7. The far view has no hard edges, floating shapes, facets or grids.
8. Water, if any, uses the shared material and passes section 2.
9. At least five things move gently, and never jerkily.
10. It holds up at start, middle, full city and during a flight, on a computer and a phone.
11. Your building is still the first thing the eye goes to.
12. 60 pictures a second in Chrome at rest, at least 58 in flights, every pixel drawn. No blur to buy speed. A place still downloads about 2 MB at most and the whole game stays near 17 MB. On Medium and Low, drop effects before sharpness.

13. The horizon is made, not painted: real ridges, cliffs or shores, sharp at full size, with thin air only on the farthest (phase 38).
14. From the air, the ground is clear and could only be this place (phase 39).
15. **The country behind the town (phase 46).** Three clear layers behind every town: near country with real things in it, a middle layer with its own shapes, and a clean, crisp far
edge against the sky. Edges stay sharp: distance is a slightly cooler, lighter colour, never blur and never grey-white haze, and the far edge is still clearly darker than the sky. The ground
carries on and thins out (fields, trees, paths, rocks, water); it never stops where the town stops. Hills have form: a lit side and a shaded side, folds, ridges that overlap, things standing
on them. The colours come from the same family as the foreground. Judge it from the start, the middle, the full city and the air, by day and by night. `places/country.ts` has the shared parts
(rings of woods, a stream, a path); `farHaze` on a place says how much air its farthest things get (0.3 or less keeps them crisp).

**The building standard (Phase 38, 28 Dec 2026).** Always judged in one picture with your own shed or store. "A building fails if it looks like it came from a cheaper game."

1. Real depth: windows and doors are cut in, at least 0.25 back, with frames, sills and a dark room behind; balconies, ledges, awnings, stairs and roof edges stick out and throw shadows.
2. Three sizes of detail: the big shape, its parts, and small things such as brackets, pots and hinges.
3. An outline worth looking at, never a box.
4. Materials that can be told apart, with grain, stains under sills, worn corners and faded paint.
5. At least 8 different buildings near you and 5 more farther off in each place. Never two the same side by side; a new colour is not a new building.
6. Life: open shutters, goods outside, lit rooms at night.
7. Layers: things overlap in front, middle and back. No wide empty paving.

Full detail near you, painted detail only far off, and the change between them can't be seen. No copies of real buildings and no places of worship.

**How a town is made.** `models/depth.py` has the parts (cut-in windows and doors, sills, brackets, stains); `models/<id>_town.py` puts them together, one function a house, and
`models/make.sh place <id> [draft] [only=a,b]` builds three levels of detail (`only=` keeps nothing else, so end with a full build). The place's file gives a `Homes`:
`size` (wide, deep), `order`, `walls` (paints). `street()` in `plan.ts` sets a row, never two alike together, and a back row takes only houses shallow enough for the ground behind the front one.
`gear()` says what stands outside the doors. Keep the largest file near 4 MB.

**The Soaring flight (Phase 41, 28 Dec 2026).** One unbroken path, a wide turn to the left (`flight.ts`, tier 1): up over the town, along its far side, and home again past your building's
left. The camera always looks the same way, so it follows the plane out and backs away in front of it coming home: the sun and the horizon never move, and there is nothing to hide but the town
itself, which changes with a new building type. For that one moment a field of brick clouds gathers under the plane over a second and parts over another (`engine.gather85`, `FIELD`); when the
building only gets an upgrade there is no field. `wide` holds the clouds it passes. A 100 is exactly as in phase 37: white for a moment going through the clouds, the Earth above them.
What lies between the town and the hills is each place's own: `afar()` in `plan.ts` (the village's fields), or its slopes and dunes.

**A clear sky (Phase 41).** The blue begins right above the horizon (`skyCol`), the sun's glow is small, haze is far off and light. Nothing busy stands behind a town. Only a place that is about
mountains has them (`range`, `models/peaks.py`); its clouds then stand behind them (`sky.past`).

**Coins (Phase 41).** Under the coins you see lie plainer ones (`deep` in `coins.ts`), so no bare heap ever shows; the heap underneath is smaller than both.

**Scroll bars (Phase 41).** One kind everywhere (`step.css`, end): 8 px, square, dark track, yellow handle with stepped ends; the page's own is violet over the moving picture.

**Speed of a flight.** The town costs most, not the clouds or the mountains. While a result is flown, houses farther off switch to their plainest version 1.75 times sooner
(`Crowd.hurry`, `city.ts`): it saves 1 to 3 ms a picture and doesn't show in stills side by side (at 2 the harbour's stepped gables lose their steps). `scripts/skyline/flight-cost.mjs`
holds a flight at a moment and says what each part costs. When timing Chrome on this Mac, rest 45 seconds before every run: it has no fan, and the same picture took 19 ms cool and 30 ms
after ten minutes of flights. The end-to-end test rebuilds `dist` without Skyline, so build again before timing.

**The horizon.** `models/peaks.py` makes it: a height at every point, ridges, rain cutting gullies, then light and open sky worked out once and kept in the points.
`models/make.sh far <id>` writes `<id>-far1.glb`, `-far2.glb` (plain devices) and `-far.json` (where trees stand); run the file alone with a folder to draw quick pictures.
A place says only its colours (`range` in its file: rock, cover, how steep the cover holds, snow, beds, trees). `range.ts` draws it with its own thin air; the shader is "crag" (kind 8) in `lux.ts`.
The old way (a coarse smooth sheet with a small picture stretched over it, behind thick haze) is what looked blurry. Haze now starts at 300 m (`HAZE` in `light.ts`).

**How to check it.** `node scripts/skyline/standard.mjs <out> [places] [light,dark] [0,11,25,f50,f100] [WxH]` (with `npx vite` up) takes the
same pictures of every place and of the village: start, middle, full city and in a flight. Put them side by side. Close looks:
`place-cam.mjs` (take each shot twice; the first can hold a trace of the shot before it). Then `PLACE=<id> npm run faults`,
`places.test.ts`, and the real browsers (`real-browser.mjs`, `DAY=<n>`, `MODE=dark`).

**What every place gets from the shared code.** Say it in the place's own file; never copy the code.

| Part | Where | What a place says |
|---|---|---|
| Water | `water.ts` | `wet`: its deep colour, `shore` colour, `calm`, `swell`, `foam`, `murk`, `deep`, `ice`, `open`. `stands`, `floats`, `lights` for what laps, rides and is mirrored |
| Ground that isn't a picture | `softly()` in `lux.ts`, `SOFT` in `ground.ts` | the fourth number of a tone in `ground`: snow, snowPath, snowTrack, snowRoad, sand, sandPath, sandTrack, tiles, setts, quay |
| Far hills and peaks | `models/peaks.py`, `range.ts` | `range`: its colours, trees, snow or not |
| Light round things at night | the green part of the shade picture (`shadeOf`) | nothing for buildings; `glows` for stalls, lanterns, tents |
| Smoke and steam | `Smoke` in `air.ts` | `smoke`: where on which model, and how large |
| Cloth and palms in the wind | the crowd `stirs` in `land.ts` | `stirs`: which kinds |
| Gardens between the city's buildings | `yards()` in `plan.ts` | `yard()`: what one small piece has |
| Nothing tall behind your building | `stepBack()` in `plan.ts` | `instead()`: the low house that goes there; `room()`: how wide |
| Far air | `farHaze`, `sky.lift` | how much haze the far things get; clouds above what stands on the horizon |

**Traps.** `uFogMax` does nothing on High: haze there is `uHaze`/`uHazeAt`. The fourth number of a ground tone travels in the model's "glow"
slot, so the ground can never glow. Each crowd holds a fixed number of copies (`places.test.ts` checks each one). A thing that moves must be in
`engine.loose()`, or the kept picture freezes it.
Outside a block (`this.at` is 0, 0) a place's `tree()` keeps trees inside your own plot. Anything that plants later, all over town, must first set `this.at` to the block it is
filling (`yards()` does); otherwise every tree ends up in one line on your plot's edge. `places.test.ts` now fails if two trees share a spot.
The sun, moon and stars are drawn behind everything solid (`sky.ts`), however far off a place's mountains are.
`npm run build` alone leaves Skyline out: time with `VITE_SKYLINE_ENABLED=true npx vite build`.

**Which technique each place uses, and what was left out** (a technique is used only where the switch shows a difference: `lab.html?off=<name>`):

| Technique | Harbour | Snow | Desert | Bazaar (deleted in phase 41) | Village |
|---|---|---|---|---|---|
| Procedural Noise | swell, ripples, patches of the sea; wet quay stones | drifts, trodden snow | dunes, fine sand | tiles and setts, no two alike | grass, river |
| Normal mapping | ripples near you | wind ripples in the snow | wind ripples in the sand | joints and worn edges | river, stone |
| Roughness map | left out: no visible difference on wet stone | left out: the sparkles come from noise | left out | left out: no visible difference on stone, brass or plaster | left out |
| Ambient occlusion | under piers, against hulls and walls | brings the full city's shape back | under awnings, against walls | in the lanes | yes |
| Soft directional shadows | yes | blue shade | long and warm | yes | yes |
| Subsurface scattering | leaves | snow's thin edges, roof lips | palms, tents | awnings, dyed cloth, garlands | leaves |
| Planar reflection | boats, quay, lighthouse, broken by ripples | river | oasis | stepped tank | river |
| Water caustics | the shallows only | left out in the river (icy); the mansion pool has them everywhere | oasis | tank | river, pool |
| Fresnel rim light | teal looking down, sky looking across | snow edges at night | moonlit dune edges | yes | yes |
| Volumetric fog | thin sea haze | far peaks | dust and far mesas | warm haze, cooking steam | yes |
| Emissive bloom | lamp streaks on the water | windows on the snow | lamp pools on the sand | lanterns and shop fronts | yes |
| ACES filmic tone mapping | sun and moon path | yes | yes | yes | yes |

**Checked 25 Dec 2026, by looking** (start, middle, full city, a small and a full flight, day and night, 1440 x 900 and 390 x 844; Low at the start and the full city):

| Rule | Harbour | Snow | Desert | Bazaar (deleted in phase 41) | Village |
|---|---|---|---|---|---|
| 1 as detailed as the village | pass | pass | pass | pass | (the measure) |
| 2 ground near you | partly | partly | partly | partly | partly |
| 3 materials differ | pass | pass | pass | pass | pass |
| 4 contact shadows | pass | pass | pass | pass | pass |
| 5 near, middle, far | pass | pass | pass | pass | pass |
| 6 moon and warm lamps | pass | pass | pass | pass | pass |
| 7 far view | pass | pass | pass | pass | fails |
| 8 water | pass | pass | pass | pass | pass |
| 9 five things move | pass | pass | pass | pass | pass |
| 10 every stage, computer and phone | pass | pass | pass | pass | pass |
| 11 your building first | pass | pass | pass | pass | pass |

- Rule 2: round the store (levels 5 to 10) your own plot is wide and nearly empty until its upgrades fill it, in all five.
- Rule 7: the village's far hills are stepped blocks with hard edges. They are part of the look Hriday approved, so they were left alone.
- Rule 10: phone-sized pictures only, not a real phone.
- Rule 12 (speed and size) is in the log of 25 Dec 2026, because it belongs to one computer on one day.
- Low, looked at for the first time in this phase, had lost the harbour's islands and the desert's mesas: a copy of a material was switched to another material's program.
  A copy of a `lux.ts` material must come from `lux.ts` (`cutting`, `inAir`), or it won't follow the quality.

## Phase 44, part A: the backgrounds (branch `skyline`, preview only)

- **No smooth green humps and no flat cut-outs behind a town.** What closes a view is the place itself going on: more trees, thinning out
  (`blossom.ts` woods to 340 back, `autumn.ts`, `jungle.ts`, `cliffs.ts`), or a real shore made of the same houses as the near one
  (`canals.ts` `farShore()`: every house type, 1 to 1.34 times the size, a back row of towers and domes, gaps with canals, moored boats and
  three boats out on the water). A far shore stays lower and quieter than the player's building.
- Only the snowy town has mountains behind it. Hills that carry something (train line, terraces, slopes of the bay) are low and planted all over.
- Changed: blossom, canals, autumn, jungle, rice, cliffs, bay, island. The other twelve were looked at and left.
- The largest town (`type >= 7`) has fewer far trees: `ranks.test.ts` holds the number of pieces.

## Phase 44, part B: Blossom town's own buildings (branch `skyline`, preview only)

In Blossom town your nine buildings are built the town's way: dark timber, paper windows, swept tiled roofs with deep eaves, lanterns, a split curtain
in the company's blue, a stone foot. A tea hut at first, at last a tower with an eave on every tier. Every other place keeps the usual nine.

- **What is the same:** the plan, the door, the sign's place and size, the goods, the upgrades, the coin pile, the flights and every rule. A local
  building only changes how it looks, so nothing else needs to know. What differs in numbers (where the roof upgrade stands) is `LOCAL` in `world/heroes.ts`.
- **Where:** `models/heroes_blossom.py` (eight functions; the ninth building is the last two together). Files go to `public/models/blossom/`, and only that town
  fetches them, in place of the usual ones. `models/make.sh hero <name> style=blossom`, then `lean`, then `models/make.sh windows style=blossom`.
- **Another place:** a `heroes_<place>.py` with the same eight names, a line in `STYLES` (`models/heroes.py`), a line in `LOCAL`, then its still pictures
  (`scripts/skyline/world-stills.mjs`) and the faults with `PLACE=<id>`.
- **Traps:** a roof has to have boards where the roof upgrade stands (`deck_up`), or a billboard floats over the slope. Nothing may hang where the
  sign's cloth or the window taps go. No temple, shrine or real building is copied.
- **Looks checked:** a wall goes up to the underside of its roof (`wroof` closes the slit). On the towers half the bays are paper, a quarter plaster, a
  quarter glass: all glass reads as dark panels by day. Plaster and paper stand 0.1 off the glass, or they flicker from far away.
- **Smoky paper:** a local building is baked with `sharp=True` (`kit.light_map`). Without it a square box's joined corners share one direction and a big pale
  panel goes dark towards two of them. Its day picture is saved at 78, not 88: no difference to see, and a third smaller.

## Phase 46: the country behind each town (31 Dec 2026; branch `skyline`, preview only)

Every place passes rule 15 of "The place standard". What each view is made of, so the next place can take what it needs:

| Builder | What it lays | Used by |
|---|---|---|
| `places/country.ts` `woods()` | Rings of long wood pieces, each ring further off, larger and closer; the last one, `"rim"`, closes the edge of the ground | blossom, savannah, jungle, autumn, village |
| `copse` in `models/flora.py` | One such piece: overlapping crowns with a lit top and a dark foot, three colours at least | blossom, jungle, autumn |
| `places/mesa.ts` | Low tables of banded rock, cut in blocks, with a way through | canyon |
| `places/terraces.ts` | Rice steps that follow the contour lines, with stairs; `dryWalls()` lays low stone walls along the contours of any slope | rice, cliffs |
| `places/walk.ts` | Animals that walk with planted feet, two-bone legs, then stop to graze | savannah |
| `places/village.ts` | The green village's own country: hedged downs, woods, a tree line. It has no models of its own | the village, and any place that can't be fetched |

- **The far edge is something that stands** (a wood, a palm shore, a ridge, a table of rock), never the place where the ground stops. Keep `farHaze` near 0.3 and `sky.haze` near 0.55, or it
  goes pale; `lift: 0.4, past: 2.4` puts the clouds behind it.
- **Only the snowy town has mountains.** The village's stepped blue ones are gone (`farLand` is only the studio's now).
- **Trap:** `models/make.sh place <id> only=...` writes a file with only those models in it. For a place, always build the whole file.
- **Trap:** strips of colour chosen for every small piece of a coarse ground show as squares. Far ground takes its colour from slow noise, or from fields with straight edges.
- **Speed.** A place's `land` may be a generator (`*land`): the next town is prepared in small steps while you play, so use `layLandSlowly`, `terraces` and `dryWalls` with `yield*`. An answer that comes before its town is ready goes on with the half-made one during the flight, a few milliseconds a picture (`engine.hasten`); it used to build it all at once (a stop of up to 1.2 s on phones). Test tools jump
  to a town that isn't prepared, so one longer stop there is normal. Pieces of a wood cast their plainest shape as shadow (`WOODS` in `city.ts`; add a new kind of wood to it): with the usual
  shape the jungle drew 26 million triangles for one shadow picture and fell to 13 a second. Test each place with a real 100 (`DAY="3&place=<id>" node scripts/skyline/flights-fps.mjs <build>`).
- **Trap:** a wall in several close shades looks like dashes from far away. One colour, a darker face, a lighter top.

## Pilot readiness (30 Dec 2026; branch `skyline`, preview only)

- **Every phone starts light (31 Dec 2026).** A small touch screen that isn't weak is `early` in `engine.ts`: it draws the first town with the far-away models, so
  Play shows about 14 seconds after opening on slow 4G instead of 38. The full models come after that, one kind at a time, and are swapped only while nothing moves
  (`sharpen`, `heroes.finer`, `land.closer`); nothing on the screen says so. Weak phones keep the light set as before. Computers change nothing.
- **Memory on an iPhone** (the harbour's peak on the stand-in, four runs each: 733 MB on average before, 621 now; the rice valley still 740 to 970. One run can be 250 MB off, so always compare several): copies of a model share its data (`share()` in `city.ts`), light pictures are half size on phones
  (`loadBaked`), decoded pictures are closed once the graphics chip has them, and a lost picture falls back to the still ones. Never clone a model's geometry.
- **The lighter mode is for weak phones only** (`isWeak` in `world/pace.ts`): a small touch screen that isn't Apple's, and data saving on, 4 GB of memory
  or less, or a cheap graphics chip. It loads the far-away models first (Play after 1.2 MB instead of 3.7), starts at Medium, skips the crane show
  and fetches finer models later. "High" in Settings turns it off. A computer is never weak, and an iPhone doesn't say which one it is, so it's only `early`.
- **A phone test:** `node scripts/skyline/phone.mjs <base> <out dir> <android|iphone> <day> "<answer|wrong>right|...>" [light|dark]` (`CPU`, `NET`, `MEM`, `LOAD` in
  its first lines). It plays, times and photographs a day on stand-ins. It is not a phone: heat, a real keyboard and a real chip are never tested.
- **A mark in the picture needs somebody to read it.** Moving coins write -1 as their see-through number for `steady.ts` (High). Without it (Medium, Low)
  that number reached the page, and the pile went white for a second after each flight. `coins.marks` follows `post.gathers`.
- **Slow lines:** Skyline's requests give up after 12 seconds (`SKY_WAIT` in `lib/api.ts`) and say so; questions are asked for once more by themselves. The
  server gives a typed answer 60 seconds beyond the 30 (`TYPED_ALLOWANCE`), because the page stops its clock while it waits and the server can't know that.
- **Messages go to the top of a phone while a question is open** (`Toaster.tsx`): the card and the keyboard have the bottom.
- **No answer in time:** the card gives the idea's own meaning, never the line about "this", which has nothing to point at.
- `playwright install webkit` hangs while unpacking under Node 26: unpack its zip by hand into `~/Library/Caches/ms-playwright/webkit-<n>` and add an empty
  `INSTALLATION_COMPLETE`.

## Phase 48: the moon base's own buildings (branch `moon-buildings`, preview only, not merged)

On the moon your nine buildings are built the base's way: a landing pod that never left, a rover with its side let down, a dome, two domes joined, a works that bakes moon dust, a stack of
white drums, a great dome with glass wings, a slim tower with a ship tied to it, and at last that tower with a rocket ready beside it. Same plan, doors, signs, sizes and rules as the usual nine.

- **Where:** `models/heroes_moon.py` (buildings) and `models/upgrades_moon.py` (the twenty upgrades and four buggies), into `public/models/moon/`. Only the moon fetches them, in place of the usual ones
  (`LOCAL` and `KITTED` in `world/heroes.ts`). `models/make.sh hero <name> style=moon`, the same with `lean`, `models/make.sh windows style=moon`, `models/make.sh upgrades style=moon`,
  `models/make.sh hero supercars style=moon`.
- **No air:** nothing blows or burns. Vents throw short spurts of dust that fall at once (`Spurts` in `props.ts`, where a place is `airless`), the flag hangs on a wire, everything green and all water is under glass.
- **The skin:** `facet` lays panels with real gaps over a dark back; `foil` is creased gold foil; `dusty` greys whatever is near the ground. The phones' version has flat panels (`plate` when `m.lean`).
- **Windows:** `lookin`, `porthole` and `showglass` are what the window maker listens to. A round one has an eighth number (how round its corners are), so its light is round too.
- **The rocket** is part of the spire's file (node `launch`) and shows only in the last stage. The tennis court is gone on the moon: the rocket stands there.
- **Traps:** wheels with three spokes look like a car maker's badge; a roof deck on thin straight posts looks like a table (the legs lean out and carry a truss). No real agency, company, rocket or film is copied.
  A wall seen from inside through a window needs its own inside (`facet(..., inner=INSIDE)`). Trees and stones stay out of the coin pile's place (x 18 to 36, z 30 to 43 in the last two stages).
  The shed's turret is small and far left, so the roof boards stand clear of it.

## The Ready countdown (2 Jan 2027)

The yellow Ready button carries a small square with the numbers 5 to 1: the 30-second timer's shape and pixel edge, with a black outline and black numbers in both modes
(`.sky-ready-count` in step.css, `components/skyline/ReadyCount.tsx`). It starts when the question is really in sight (`questionInSight()`: no loading scene, not covered, in the window)
and never before. At 0 the answer box opens with the cursor in it. It runs on the clock, not on frames, so a hidden tab keeps counting, and the moment it began is kept for the tab, so a
reload carries on. No motion is needed to read it, so reduced motion keeps the numbers. Screen readers hear "Starts in 5 seconds" once. With "Play without the clock" there is no square.
The box needs about 0.3 seconds to appear after 0, because the town is drawn again for the smaller card.
Check it with `node scripts/skyline/ready.mjs <address> <folder>` (sizes, light and dark; `STILL=1` for reduced motion).

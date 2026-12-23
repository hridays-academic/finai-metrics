<!-- Phase 18 (8 Dec 2026). Every font, map and image the site ships, and its licence. -->
# Assets and licences

Rule (Hriday, phase 18): fonts, maps and any assets must have an open licence
(OFL, public domain or similar), recorded here. No AI-generated images: every
sprite and illustration is drawn in code.

| Asset | Where | Licence | Notes |
|---|---|---|---|
| Atkinson Hyperlegible Next | `frontend/public/fonts/atkinson-hyperlegible-next.woff2` | SIL OFL 1.1 (`OFL-AtkinsonHyperlegibleNext.txt`) | Body text everywhere |
| Barlow Condensed (700, 800) | `frontend/public/fonts/barlow-condensed-*.woff2` | SIL OFL 1.1 (`OFL-BarlowCondensed.txt`) | The condensed display moment |
| Pixelify Sans (variable, 400–700) | `frontend/public/fonts/PixelifySans.woff2` | SIL OFL 1.1 (`OFL-PixelifySans.txt`), © 2021 The Pixelify Sans Project Authors | Ripple's display text (titles, score, clue labels) and the pixel look. Body text, clues and buttons stay in Atkinson at 16 px or more |
| Newsreader (variable) | `frontend/public/fonts/Newsreader.woff2` | SIL OFL 1.1 (`OFL-Newsreader.txt`), © 2020 The Newsreader Project Authors | The paper look only (preview) |
| Bricolage Grotesque (variable) | `frontend/public/fonts/BricolageGrotesque.woff2` | SIL OFL 1.1 (`OFL-BricolageGrotesque.txt`), © 2022 The Bricolage Grotesque Project Authors | The arcade look only (preview) |
| World map | `frontend/src/components/ripple/worldGrid.ts`, `backend/data/ripple_centroids.json` | Natural Earth 1:110m Admin 0 countries: **public domain**. Packaged as TopoJSON by world-atlas@2.0.2: ISC (© Michael Bostock) | Rasterised to a 320 x 140 pixel grid by `frontend/scripts/raster-world.mjs` (own TopoJSON decoder; re-running it on world-atlas@2.0.2 reproduces both files exactly, checked 16 Dec) |
| Ripple sprites, palette, rings, splashes | `frontend/src/components/ripple/pixels.ts` | Original, drawn for Stackly as pixel data | 16 colours including Stackly gold |
| The looks' ball art (pixel, ink, sticker) | `frontend/src/components/LookArt.tsx` | Original, drawn in code (canvas pixels and SVG) | Preview only |
| Ball skins (marble, cricket, chrome, planet, the grey lazy ball), slab skins, splash styles | `frontend/src/components/ripple/pixels.ts`, `styles/launch.css` | Original colour sets and pixel data, drawn for Stackly (phase 19) | Shop cosmetics; the lazy ball can't be bought |
| Share card images (Ripple, results night) | `frontend/src/lib/shareCard.ts` | Original, drawn in code at 1080 x 1920 | Score and squares only, no names |
| Inter (variable, Latin subset) | `frontend/public/fonts/InterVariable.woff2` | SIL OFL 1.1 (`OFL-Inter.txt`), © 2016 The Inter Project Authors (rsms/inter v4.1) | Phase 22: the text fallback after the system face (-apple-system first). Subset with pyftsubset to Latin plus ₹ and − |
| Inter digits ("Pixel Digits") | `frontend/public/fonts/InterDigits.woff2` | SIL OFL 1.1 (`OFL-Inter.txt`) | Phase 22: digits, + % . , − ₹ only, used through unicode-range wherever the pixel face is used, because Pixelify's digits were misread |
| Three.js 0.171 | `frontend/node_modules/three` (bundled into `engine-*.js`, loaded only on #/skyline) | MIT, © 2010–2024 three.js authors | Skyline's 3D scene |
| Skyline voxel buildings (6 stages × 3 trades, plain/grand, gold details, props by decade) | `frontend/src/components/skyline/voxels.ts`, `engine.ts` | Original, built in code for Stackly (phase 22); no models or textures from anywhere else, no AI | The scene, the upgrade, the street |
| Skyline stills (36 PNGs, 214 × 214) | `frontend/public/skyline/stills/` | Original: rendered by the game's own engine (`frontend/scripts/skyline/stills.html`, `make-stills.mjs`) | Home, the street, weak devices, the share fallback |
| Skyline tier icons (8 × 8) and share picture | `frontend/src/components/skyline/TierMark.tsx`, `shareSkyline.ts` | Original, drawn in code | The share picture is your building, the score and squares; no names |
| Baloo 2 (700, 800; latin) | `frontend/public/fonts/Baloo2-700.woff2`, `Baloo2-800.woff2` | SIL OFL 1.1 (`OFL-Baloo2.txt`), © 2019 The Baloo 2 Project Authors (Ek Type) | Phase 25 sign style: headings, buttons and the points total on Skyline and Home. From the @fontsource/baloo-2 5.3.1 npm package, 22 Dec 2026 |
| Mukta (400, 600; latin) | `frontend/public/fonts/Mukta-400.woff2`, `Mukta-600.woff2` | SIL OFL 1.1 (`OFL-Mukta.txt`), © 2014 Girish Dalvi, Ek Type | Phase 25 sign style: reading text on Skyline and Home. From the @fontsource/mukta 5.3.1 npm package, 22 Dec 2026 |
| Skyline world: the kit of studded parts, the stall (3 versions), the shop, garden, sky, sun, moon, clouds | `frontend/src/components/world/kit.ts`, `models.ts`, `garden.ts`, `engine.ts` | Original, built in code for Stackly (phase 25); no models, textures or AI | Typed days |
| World stills (12 PNGs) | `frontend/public/skyline/world/` | Original: rendered by the world engine (`frontend/scripts/skyline/world-stills.mjs`) | Behind Home and every other page, and when 3D can't run |
| Chiptune blips | `frontend/src/lib/chip.ts` | Generated in the browser (Web Audio square waves) | Off unless Settings > Sound is On |
| Jersey 15 (latin, latin-ext) | `frontend/public/fonts/Jersey15.woff2`, `Jersey15-ext.woff2` | SIL OFL 1.1 (`OFL-Jersey15.txt`), © 2023 The Soft Type Project Authors | Phase 28 "step" style: headings, buttons, names and the score, on every page. From the @fontsource/jersey-15 npm package, 23 Dec 2026 |
| IBM Plex Sans (400, 600, 700; latin, latin-ext) | `frontend/public/fonts/PlexSans-*.woff2` | SIL OFL 1.1 (`OFL-IBMPlexSans.txt`), © 2019 IBM Corp. | Phase 28 "step" style: reading text on every page. From the @fontsource/ibm-plex-sans npm package, 23 Dec 2026 |
| Pixel surfaces (brick, planks, tiles, marble, goods, posters, grass, road, leaves), pixel sun and moon | `frontend/src/components/world/pixels.ts`, `materials.ts`, `sky.ts` | Original, drawn in code for Stackly (phase 28) | The 3D world |
| Skyline's sounds, three sets | `frontend/public/sounds/{clicks,desk,real}/` | **CC0 1.0** (public domain), every one; no credit is required. Each licence was read on the source's own page and, for the packs, in the file inside, on 23 Dec 2026 | Phase 30 (phase 28's sets are gone). Finished sounds, only shortened, turned down and faded by `frontend/scripts/skyline/sounds.py`, which names the file behind every sound. **Kenney** (kenney.nl): Interface Sounds, UI Audio, Casino Audio, Impact Sounds, RPG Audio. **Freesound** (public previews): 834221 StaneStane, 697217 dhallcomposer, 402794 Lisework, 437744, 437761, 437831 and 479525 craigsmith, 403316 straget, 402758 AnusProductions, 203939 18hiltc, 233666 rioforce, 594302 TimoCoetzee200014, 360763 LilMati, 458399 Breviceps, 510735 HoseNoseSounds. Google's Material sounds were left out: their page is gone, so the licence couldn't be checked. Off unless Settings > Sound is On |
| Skyline's list of real words and extra products | `backend/data/skyline_words.txt`, part of `backend/data/skyline_ideas.json` | **WordNet 3.0 licence** (free for any purpose, keep the notice): Princeton University, copyright 2006. The notice is in `backend/data/WORDNET_LICENSE.txt` | Phase 28. Word lists only, never sent to the browser; made by `backend/scripts/skyline_ideas_build.py`. The ideas and reasons themselves are written by hand in `backend/scripts/skyline_ideas/` |

The font files were downloaded from Google Fonts (fonts.gstatic.com, the
latin subset) on 8 Dec 2026; the licence texts come from the google/fonts
repository. Fonts are self-hosted, so pages never contact Google.

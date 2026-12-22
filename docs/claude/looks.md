<!-- Phase 18, Part 2 (8 Dec 2026). Preview only: ?look=pixel|paper|arcade on a preview address. -->
# Three looks (for Hriday to pick one)

> **Phase 19 (22 Dec), Hriday's decision:** the pixel look is the site's look
> for every build (VITE_LOOK unset = pixel; `VITE_LOOK=current` builds the old
> look). Paper and arcade are themes students wear from the shop
> (`lib/look.ts`); `?look=` still overrides on previews only. Phase 19's
> styles (Home's Ripple hero, shop, results night, the game slab, slab
> skins, light-mode gold) are in `frontend/src/styles/launch.css`.

Each is a whole-site direction, built as `frontend/src/styles/looks.css`
(scoped to `html[data-look=…]`) plus the ball art in `components/LookArt.tsx`.
Production ignores `?look=`; the current look stays the default. Every
feature and switch keeps working in every look; the 14 px floor, contrast and
reduced motion still apply (clipping check: 112 page views clean, 16 Dec).
Phase 19 applies the chosen one site-wide.

## pixel: the site matches Ripple

- **Idea:** a game you open, not a dashboard. The same world as Ripple's map.
- **Fonts:** Pixelify Sans (OFL) for titles, nav, tile names and the score;
  Atkinson Hyperlegible Next for everything you read.
- **Palette:** Ripple's 16 colours: ink #070b12, sea #0d1a2b / #16263d, land
  #3d5065, clue teal #2fa596 / #7fe0cf, gold #f2c14e (yours), white #f4f1e8;
  light mode on cream #efe8d6.
- **Surfaces:** 3 px ink borders, square corners, a hard 4 px shadow, a 2 x 2
  dither over the page; bevelled game buttons that press down.
- **Layout changes:** Home is a title screen (the pixel ball and slab on
  top, the title centred) followed by a level-select list of companies, one
  row each with a ▶ marker, instead of a tile grid. Research is a menu on the
  left (search, then the companies as a list) and the news feed on the right.

## paper: a financial newspaper

- **Idea:** calm, premium, trustworthy. Read it like the business pages.
- **Fonts:** Newsreader (OFL) for headlines, tile names and figures (tabular
  lining numbers); Atkinson for body text.
- **Palette:** paper #f4efe3, ink #1c1a17, secondary #5a5249, ink-blue links
  #1c3f8a, dark gold #8a5a00 for yours. Light only, by design.
- **Surfaces:** no cards. Sections are separated by ink rules (a double rule
  under the masthead), columns by vertical rules.
- **Layout changes:** Home is a masthead (an italic serif headline, an
  ink-drawn ball: hatched range, shaded ball) and then listings in ruled
  columns. Research is a front page: the companies as a three-column index
  with dotted leaders, the news in three ruled newspaper columns.

## arcade: bold and playful

- **Idea:** a game studio's site: loud, friendly, confident.
- **Fonts:** Bricolage Grotesque 800 (OFL) for oversized headlines (up to
  about 128 px) and buttons; Atkinson for body text.
- **Palette:** yellow #ffd23f, coral #ff5e5b, blue #3d5afe, mint #00c2a8, ink
  #111; cream #fff8e6 in light mode, ink in dark. Text on every block is ink
  or white, checked at 4.5:1 or more.
- **Surfaces:** flat colour blocks with 4 px ink outlines and offset shadows;
  stickers (the difficulty word as a round, tilted badge); springy hover
  (off under reduced motion).
- **Layout changes:** Home opens on one giant yellow block with the headline
  and a sticker ball; tiles are mixed colours, shapes and tilts rather than
  identical boxes. Research is a big blue band, the companies as tilted
  sticker pills, the news as a numbered list with oversized numbers.

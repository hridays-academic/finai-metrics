<!-- Phase 17 (7 Dec 2026, Site audit (7 Dec) A27-A40). The rules every page follows. -->
# Design system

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

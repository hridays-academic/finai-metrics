# CLAUDE.md

Guidance for Claude Code (and any future contributor) working in this repository.


**Stackly**: a free web app where students forecast Indian listed companies'
quarterly results as 80% ranges and get scored (the Results League), with
Practice on past quarters, a 10-page guide (#/learn) and a Research page.
FastAPI backend (`backend/`), React + Vite frontend (`frontend/`), Neon
Postgres, one Vercel project. Live at stackslymetrics.com.

**This file is the index (split 2026-11-25, master plan Z1).** The detail,
moved word for word, lives in topic files. Read the ones your task touches
before changing code there:

| File | What's in it |
|---|---|
| [docs/claude/architecture.md](docs/claude/architecture.md) | What the project is, backend and frontend layout, data-source abstraction |
| [docs/claude/guide-practice.md](docs/claude/guide-practice.md) | The first-visit guide (#/learn: layouts, motion, objects) and Practice (mystery mode, attempts) |
| [docs/claude/design-system.md](docs/claude/design-system.md) | Phase 17's design system (type scale, three surfaces, SITE_TEXTURE, placeholders); wins over design.md |
| [docs/claude/voice.md](docs/claude/voice.md) | The voice guide, COPY_V2, emojis in share text only |
| [docs/claude/design.md](docs/claude/design.md) | Voice and wording rules, the design passes (flat and sharp, Redesign v3, older Liquid Glass history), responsive rules, chart theming, Return Calculator history |
| [docs/claude/research-news.md](docs/claude/research-news.md) | Ratios and history, news, world events, macro, profiles and peers, videos, 'Why it matters', the analysis, the research workspace and worksheet |
| [docs/claude/hidden-tools.md](docs/claude/hidden-tools.md) | Market Simulator and Paper Trading (behind SHOW_EXTRA_TOOLS), removed homepage recommendations and health snapshot |
| [docs/claude/accounts-privacy.md](docs/claude/accounts-privacy.md) | Accounts, sessions, Google sign-in, forgot password, privacy, consent and security, the visit counter |
| [docs/claude/data-sourcing.md](docs/claude/data-sourcing.md) | Keyless cache-first sourcing (yfinance), renamed tickers, rate limiting, removed Tapetide history, the 30-day share-price lag, known constraints |
| [docs/claude/deploy-env-testing.md](docs/claude/deploy-env-testing.md) | Environment variables, deployment (Vercel, aliases, the 2026-09-29 incident), testing (local Postgres, guards, Vitest) |
| [docs/claude/league-scoring.md](docs/claude/league-scoring.md) | Events, forecasts, scoring and the lazy guess, results pages, reviewing and approving results |

## Rules that apply to every change

- **No paid API calls** (standing rule, 2026-11-28): no paid API calls of any
  kind, AI or anything else, unless Hriday explicitly approves a specific
  amount in a message. Don't add or ask for any API key. The guide stays
  off; its default engine is `answers` (approved text, no AI); `GUIDE_ENGINE=model`
  also needs `GUIDE_MODEL_APPROVAL` and is never used without an approved amount; the paid trial (G3) is paused
  indefinitely.
  **No exceptions** (Hriday, 28 Dec 2026: "i havent approved any spending"): this includes AI grading of
  Skyline answers, whatever the Phase 41 note says about $5 a month. Skyline grading is free only.
  The free look-up may give stackslymetrics.com as its contact to Wikidata and Wikipedia; never send
  anything about a player.
- **Wording**: new or changed user-facing text is drafted in the vault for
  Hriday's approval first; approved text is copied word for word. Voice: a
  curious 14-year-old, formal not cute; no em dashes, exclamation marks,
  emojis, "Surprise me" or buzzwords (docs/claude/design.md).
- **Data and safety**: Claude never writes results to the production
  database (proposal files + Hriday's Approve button only); never works
  around `STACKLY_DATABASE_URL` (Sensitive); never prints or commits secrets;
  no money or prizes; no buy/sell/hold advice or price targets; share prices
  at least 30 days old; league and practice answers use league figures only,
  never Yahoo; consent-pending under-18s save nothing.
- **One timer, and only one** (Hriday, 22 Dec 2026): Skyline's turns have a
  30-second limit once you tap Ready ("Play without the clock" in Settings,
  same points). Since 2 Jan 2027 (his order) the Ready button counts down 5 seconds
  first and then starts those 30 by itself; a tap starts them sooner. It is the same
  one clock. No other timer, countdown or streak anywhere (D rules). The
  server's clock note has no user id and is deleted once the turn is scored.
- **Gold** means "yours" (your range, your score). Difficulty colour: emerald
  Easy, cobalt Medium, violet Hard. Motion only explains or answers an action;
  everything is calm under reduced motion.
- **Git**: one branch per piece of work; never `git stash` (it once silently
  lost work); push branches; merge to master and deploy only after Hriday
  writes "approved, deploy".
- **Schema changes need a `SCHEMA_VERSION` bump** in
  `backend/app/services/db.py`, or deployed databases skip them.
- **Root `requirements.txt` must match `backend/requirements.txt`**
  (`tests/test_requirements_sync.py`).
- **Machine**: a fanless 8 GB MacBook Air. One heavy job at a time (tests,
  build or browser), no local AI models; stop every server you start.

## Commands

- Backend tests: `cd backend && scripts/test_parts.sh` (all of them, in six parts at once, 2 to 3 minutes); one file: `scripts/test_local.sh -q tests/<file>`
- End-to-end core loop (before every deploy):
  `E2E=1 scripts/test_local.sh tests/test_e2e_core_loop.py`
- Frontend: `cd frontend && npm test` (Vitest) and `npm run build` (strict tsc + vite)
- Visual baselines (on demand): `cd frontend && npm run test:visual`. Never at the same time as the end-to-end test: both rebuild `frontend/dist`, and both fail
- Staging: `vercel deploy --yes` gives a preview on the dev database
- Deploy (only after "approved, deploy"): merge to master, push,
  `vercel deploy --prod --yes`, `vercel alias set <url> stackly-metrics.vercel.app`,
  check `/api/health` says "production" on stackslymetrics.com,
  finai-metrics.vercel.app and stackly-metrics.vercel.app, smoke-check the
  pages with writes blocked, and roll back at once if anything fails
  (docs/claude/deploy-env-testing.md).

## Master plan (2026-11-24, in progress)

Hriday's plan and audit are in the vault: `Areas/Stackly master plan (24 Nov)`,
`Areas/Site audit (24 Nov)` (225 IDs); per-ID status in `Areas/Master plan
progress` (read it first when told "continue the master plan"); open
decisions in `Areas/Decisions for Hriday (master plan)`. One branch per phase
(`phase-0`, `phase-1`, ... each from the previous), pushed. Phases 0 and 1
were deployed 2026-11-24. Phases 2 to 13 went live 2026-12-02.
**Phases 14 to 16 are live since 2026-12-06** (`master` = phase-16 10153eb,
deployment stackly-f3j9gbepi, `dpl_2XPRMYzeqWPfk5RrEQ6nW9qeLQsQ`; production
schema v24, additive only; functions on Python 3.14 from `.python-version`).
The next rollback target is the phases 2 to 13 deployment stackly-bc3voh8j2
(`dpl_7Ahu83CHdCKAuEpvHBgvFq9V2iDX`, schema v23 code, which skips migrations
when v24 is stored); the one before it was stackly-h2621kmcy
(`dpl_2Z9Rtr5b67QxkE56qaahM16qCdJZ`). Live forecasting needs the League pass
(Level 2, a class pass, or a teacher/admin role; `progress.require_league_pass`).
Live switch states: the AI guide off
(`ENABLE_GUIDE` unset, no key), email off, news videos off, no older
quarters approved yet (wait a day of stable running first).
**Phase 22 (Skyline and black, branch `skyline`, 22 Dec, preview only):**
Skyline replaces Ripple as the daily game when `SKYLINE_ENABLED` /
`VITE_SKYLINE_ENABLED` are on (Ripple's code and days are kept, off);
schema v27 (additive Skyline tables); black is the default look
(docs/claude/design-system.md); Three.js loads only on #/skyline.
**Phase 25 (typed answers and one 3D world, branch `skyline`, preview only):**
`SKYLINE_TYPED=true` swaps day 1's turns for typed questions
(`backend/data/skyline_typed.json`, built by `scripts/skyline_typed_build.py`;
the lists never reach the browser; matching in `services/skyline_match.py`,
no AI). Schema v28 adds `skyline_misses` (dev/test only, no player data).
Migrations replay every statement, so a replayed CHECK must allow every
later value (`tests/test_league_schema.py` replay test). `html[data-style]`
is "sign" (default) or "cream" (`?style=` on previews only, theme-init.js).
The data limiter (40 a minute per IP) counts Skyline's calls: clear
`rate_limit_buckets` on the local database during long browser runs.
**Phase 26 (night light, reveal, buildings, live sky; branch `skyline`, preview only):**
"Name the company" is gone; Skyline scores out of 500. The company's name
and the turns' source links (URLs often carry the name) reach the browser
only with `/finish` (`turn_sources`); the sign wears a cloth until the
reveal, and the share picture always shows the cloth.
Typed days grow a building from a hidden level (0 to 20, server side,
`skyline.levels`; never goes down; `lib/skyline.ts` mirrors the table).
The look's default is now Auto (`stackly-mode` "auto" or unset): the sky
follows the device clock (`lib/skyClock.ts`, never sent or stored), the
panels switch at 6:30 and 18:30 but never while `html[data-turn="live"]`;
visual baselines pin "dark".
**Phase 28 (sharp retro, open answers, the company card; branch `skyline`, preview only):**
typed answers go through `skyline.read_typed`: the hand-written list first, then
a dictionary (`backend/scripts/skyline_ideas/*.txt`, built by
`skyline_ideas_build.py`) scored by one rule per question
(`services/skyline_rules.py`). `/try` answers scored, unsure, real, unknown or
blocked; `scripts/skyline_players.py --all` runs the 1,475 test answers. After
editing an idea or a list, rebuild both JSON files. The end is
`engine.reveal` then `CompanyCard.tsx`. The step style is in
docs/claude/design-system.md; only the slice (shed, stall, store, village) has
the new finish until Hriday approves the look.
**Phase 30 (real models, the flight, days 2 and 3; branch `skyline`, preview only):**
`#/studio` (previews only) shows a few Blender models beside phase 28's; the rest of the town is
rebuilt only after Hriday says yes. A result is a flight (`world/flight.ts`, `drive.ts`, `rebuild.ts`);
sounds are finished CC0 recordings (`lib/skySound.ts`, `#/sounds`). `finish` also returns `best`, the
typed answers best first, only for a finished day and never stored. Days after day 1 are one text file
each (`backend/scripts/skyline_days/`, how to: docs/claude/skyline-day-recipe.md), built into
`skyline_typed.json` with their own hints, scene and company-card lines; `tests/test_skyline_days.py`
checks every file. `world/trade.ts` sets the company's colours, goods and signs from `day.trade`
before anything is built; change them there, never in a building.
**Phase 31 (the whole city in the studio look; branch `skyline`, preview only):** every building,
upgrade, tree, car and person in the game is a Blender model made by code in `frontend/models/`
(`models/make.sh`), drawn by one shader (`world/lux.ts`). The rules, files and speed checks are in
docs/claude/design-system.md ("Phase 31"). `buildings.ts` and what it uses is only the fallback for a
model that fails to load. The people are the blocky ones (`folk.ts`); the default sounds are "real".
**Phase 32 (slow flights, clean phone, quality; branch `skyline`, preview only):** flight times are in `lib/rise.ts`
only; a better answer goes further, never faster (`flight.test.ts`). Quality is decided in `world/pace.ts` and nowhere
else: strong devices stay on High. On phones the card is fixed at the bottom and the building is framed above it
(docs/claude/design-system.md, "Phase 32").
**Phase 33 (business and economics questions; branch `skyline`, preview only):** the daily game is a day of ideas
(`format: "ideas"`): five everyday questions, each about one idea from school economics or business
(`services/skyline_lessons.py`, `backend/scripts/skyline_lessons/`, how to: docs/claude/skyline-day-recipe.md). An answer fits or
it doesn't, and one that fits scores by how unusual it is (our estimate, never shown as a percentage). The idea's name and
meaning reach the browser only with a turn's result; nothing sent before may carry them (`tests/test_skyline_lessons.py`,
`backend/scripts/skyline_leak.py <url>`). No company, year or cloth: the sign says what the building is (`named`). "Your ideas" on Me is read
from finished days; nothing new is stored. Days 1 to 3 are kept as company days and work as before.
**Phase 34 (fault checks, a week of questions; branch `skyline`, preview only):** after any change to a model, a place in `plan.ts`
or a shader, run `npm run faults` in `frontend/` (with `npx vite` up; docs/claude/design-system.md, "Phase 34"): it finds surfaces
that flicker, holes, things inside other things, things in the air and people walking through anything. Mend the shape, never the drawing
order. The end card names the five ideas only; their meanings are in the score panel. Days 7 to 13 are drafts, one week with every family.
A word that only one right answer uses gets "Did you mean ...?", never a score (`skyline_lessons._maybe`).
**Phase 35 (sharp, smooth, big coins; branch `skyline`, preview only):** on High a resting picture has every pixel and is kept
(`world/rest.ts`); a moving one gathers from the ones before (`steady.ts`). Something still that changes must set `lux.stillOld`.
Test speed in the real browsers (`scripts/skyline/real-browser.mjs`), not only the hidden one. The coin pile, its place and its pour:
`world/coins.ts`, `engine.pileSpot`. Limits on how many 100s and 85s a question may have stop the build. `#/days` (previews) lists every day.
**Phase 36 (a new place every day; branch `skyline`, preview only):** every day is five economics and business questions, numbered from 1
(the old company days are hidden, not deleted), in its own invented place. A place is `world/places/<id>.ts` plus `models/<id>.py`; which day gets
which is in `services/skyline_places.py` (`MADE` lists the finished ones). How to add one, and the traps:
docs/claude/design-system.md, "Phase 36". Run the faults with `PLACE=<id>`.
**Phase 37 (the same quality in every place; branch `skyline`, preview only):** every place is checked against "The place standard"
(docs/claude/design-system.md) before Hriday sees it: 12 rules, by looking at pictures from `scripts/skyline/standard.mjs`. All water is one material
(`world/water.ts`); snow, sand, rock and worn stone are shaped by the shader (`softly()` in `lux.ts`), never by a picture. A place only gives settings.
**Phase 38 (simple questions, better buildings, the Soaring sky; branch `skyline`, preview only):** every question is one plain sentence starting
"Name ..." (rule in docs/claude/skyline-day-recipe.md). The answer shown is always the player's own words. Marking order: the list, then
everyday things by kind (`skyline_things.py`, WordNet, no internet), then a live look-up (`skyline_lookup.py`, **off** until
`SKYLINE_LOOKUP_CONTACT` is set with Hriday's yes), then a smarter grader (none, off: docs/claude/skyline-smart-grader.md). Only the list gives 100.
Schema v29 adds `skyline_lookups` and `skyline_answer_counts` (no player in either). The link line on the result card (`link`) names the idea, so it
must never be sent before a turn's result.
"Same meaning, same score" (28 Dec): the whole meaning is compared before single words (`skyline_meaning.py`; `tests/test_skyline_meaning.py` fails the build).
Buildings follow "The building standard" and every horizon is a model from `models/peaks.py` (`models/make.sh far <id>`), both in docs/claude/design-system.md.
**Phase 39 (the Soaring sky; branch `skyline`, preview only):** the ground is drawn all through an 85; the plane's jump from behind the town to in front of it hides behind a bank of clouds
(`engine.fly`, `Flight.hop`). Every place must pass "From the air, the ground is clear and could only be this place."
**Phase 41 (clean skies, new home, smart grading, 20 places; branch `skyline`, preview only):** the bazaar is gone; only the snowy town has mountains behind it; skies are clear blue.
An 85 is one unbroken turn (`flight.ts`): no hidden jump. When the town below changes with the building, a field of clouds gathers under the plane and parts again (`engine.gather85`). A 100 is as in phase 37.
All twenty places are made; how, and the traps: docs/claude/design-system.md, "Twenty places". Free marking is checked against answers judged by hand first
(`backend/tests/skyline_lessons/judged/`): to measure it again, write a new set before marking. The free look-up is on in previews only.
**Phase 42 (better free marking; branch `skyline`, preview only):** each question has about 400 answers judged by hand (`backend/scripts/skyline_lessons/wide/`), and one on no list takes
the level of the nearest whole meanings (`services/skyline_near.py`, no AI). How to judge, measure and add players' answers after launch: docs/claude/skyline-day-recipe.md.
There are twenty days, one for each place. An idea may come back after at least 10 days, with a new question (`skyline_lessons_build.AGAIN`).
**Phase 43 (Home's sky, the building site, a town that grows in a wave; branch `skyline`, preview only):** details in docs/claude/design-system.md, "Phase 43".
Home's small islands are `world/isles.ts` + `models/isles.py`; the loading screen is a toy building site (`components/skyline/site/`); a new building type changes the
town outwards from yours (`world/wave.ts`). Every new question must pass the five-people test (`backend/scripts/skyline_people.py`). `#/days` has every place at a glance; `&city=1` opens a full city.
**Phase 44, part A (backgrounds; branch `skyline`, preview only):** no smooth green hills and no flat cut-outs behind a town: woods that thin out, or a real far shore
(docs/claude/design-system.md, "Phase 44"). Eight places changed: blossom, canals, autumn, jungle, rice, cliffs, bay, island.
**Phase 44, part B (local buildings; branch `skyline`, preview only):** in Blossom town your nine buildings are built the town's way (`models/heroes_blossom.py`,
`models/make.sh hero <name> style=blossom`, `LOCAL` in `world/heroes.ts`). Same rules, places and sizes; only that town fetches them. The moon base and the
underwater city wait for Hriday's yes; every other place keeps the usual nine.
**Pilot readiness (30 Dec 2026; branch `skyline`, preview only):** no new features. Weak Android phones get a lighter start (`isWeak`, `world/pace.ts`); computers and iPhones are
unchanged. `scripts/skyline/phone.mjs` plays a day on phone stand-ins; details in docs/claude/design-system.md, "Pilot readiness". `skyline_leak.py` counts real replies only and fails on
refusals or dropped lines. An answer on no list is never worth 85 for being a rare word: its level comes from this question's own judged answers of the same kind (`_kind_level`).
What is ready, what is stored and how to deploy and undo it: vault, `Areas/Pilot checklist`.
**Phase 45 (questions people want to answer; branch `skyline`, preview only):** new days only: 3 to 9 words, a kind of thing, a fact anybody can check (the rule: docs/claude/skyline-day-recipe.md).
The old twenty days are on file, never played (`skyline_lessons/old/`, `scripts/skyline_old.py`); their judged answers still guard the marking. Every 100 and 85 has a page behind its reason
(`scripts/skyline_facts.py` checks them). The look-up is off, on previews too, for the pilot. There are fifteen of these days since 1 Jan 2027, one for each place.
A 100 is for an answer about one player in 100 would give: the first thing people think of is never one, however good its story. A row's reason must be true of every wording in the row.
**Phase 46 (fewer, better places; branch `skyline`, preview only):** fifteen places, each with three clear layers behind the town and a crisp far edge (rule 15 of "The place standard";
the builders and traps: docs/claude/design-system.md, "Phase 46"). Five were taken out (branch `places-removed`). The green village's country is `world/places/village.ts`. Every phone, iPhones included, now starts with
the light models and gets the full ones quietly while you play ("Pilot readiness"); computers are unchanged. Never build a place's models with `only=`: it replaces the whole file.
**Launch fixes (2 Jan 2027; branch `skyline`, preview only):** the Ready countdown is `components/skyline/ReadyCount.tsx` (check: `scripts/skyline/ready.mjs`); the server's clock
starts when the screen's does (`/ready` with `wait`, then `/begin` on a tap; `skyline.READY_SECONDS`). Every reason shown for a 100 or 85 is true of that exact answer: split a row rather than
stretch a line. An answer on no list never borrows another's facts (`skyline_lessons.NEW_IDEA`). The word is "expensive", never "dear".
**Phase 48 (the moon base's own buildings; branch `moon-buildings`, preview only, never merged without Hriday's yes):** on the moon your nine buildings, the twenty upgrades and the cars are
`models/heroes_moon.py` and `models/upgrades_moon.py` (`public/models/moon/`, fetched there in place of the usual ones). No smoke, wind, soil or open water there (docs/claude/design-system.md, "Phase 48").
**iCloud copies:** this folder syncs with iCloud; after a checkout it can
leave identical "name 2.ext" copies (63 appeared on 2026-12-02). Run
`git status --short --untracked-files=all` before any deploy: `vercel
deploy` uploads the working folder, and pytest collects `test_* 2.py`.
Never `git stash`. Things the code now relies on:

- **Root `requirements.txt` must list everything in `backend/requirements.txt`**
  (`tests/test_requirements_sync.py`). It lacked `openpyxl`, so the macro cron
  failed daily from at least 2026-11-20.
- League figures only next to league numbers: `lib/leagueFormat.ts`
  `leagueSeries` / `latestLeague` / `lastYearValues` / `scaleAround`; Yahoo's
  margin is no longer shown beside the league's (Research keeps Yahoo ratios).
- News: `news_config.BLOCKED` drops violent headlines; `sectors_for` tags a
  sector only when the headline names it; stored rows are re-checked at read
  (`news._still_fits`). News videos are off unless `ENABLE_NEWS_VIDEOS=true`.
- Addresses: `#/research` and a `notfound` route; Home/Practice/Research tabs
  are links (`Sidebar` `hrefs`), the view follows the address.
- Sheets use `hooks/useSheet.ts` (Escape, focus trap, inert page, focus back);
  layers use the `--z-*` tokens in theme.css.
- "Forgot password?" shows only when the build has `VITE_RESET_EMAIL=true`.
- `scoring.explain_crowd` returns "" below the crowd minimum (never a count).

## Running locally

See `README.md` at the project root for full setup/run instructions
(dependency installation, `.env` setup, dev server commands for both
backend and frontend).

## Conventions

- Backend: Python, type-hinted, Pydantic models for all API request/response
  shapes. FastAPI route handlers stay thin — business logic lives in
  `services/`.
- Frontend: TypeScript, functional components + hooks, no class components.
- Keep comments minimal and focused on *why*, not *what* — code should be
  self-explanatory via naming.
  
## Second brain (codebase map + logs)

A maintained knowledge map of this codebase lives at:
/Users/hriday/Documents/Second Brain - Obsidian/Second Brain/Projects/finai-metrics/

- 02_wiki/00_Codebase_Root.md is the index. At the start of a session,
  READ IT FIRST to orient before grepping or reading many source files —
  it summarizes the architecture, data flow, and where things live, which
  is cheaper than re-scanning the tree.
- 03_logs/ holds dated session logs. After making meaningful changes in a
  session, append a dated log entry there describing what changed and why,
  following the existing log format, so the next session has continuity.
- The map is only accurate if 01_raw/ is refreshed. If the map seems to
  contradict the actual code, the code wins — flag the discrepancy in the
  log and tell me to re-run the rsync refresh (command is in the brain's
  PROJECT.md).
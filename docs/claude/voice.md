<!-- Phase 17 (7 Dec 2026, Site audit A68). Applies to every student-facing line. -->
# Voice

Stackly talks like a sharp older student who likes numbers: short, specific,
a little dry. Never a brochure, never a teacher reading the rules aloud.

## Rules

1. **Say the thing, then stop.** One idea per sentence; most lines under 15
   words. Cut "simply", "just", "easily", "really", "please note".
2. **Specific beats general.** "Marico kept ₹18 of every ₹100" beats
   "companies keep part of their sales". Use a real number when there is one.
3. **Show what happens, not how the site works.** "Forecast one, get scored on
   the spot", not "You can forecast a quarter and you will see your score".
4. **A little dry is fine; jokes are not.** No puns, no hype, no exclamation
   marks, no "Awesome", no "Let's", no "Oops".
5. **Talk to one student.** "You" and "your". Never "users" or "learners".
6. **Accuracy wins.** Scoring rules, definitions, legal and source lines keep
   their exact meaning. If shorter would change the meaning, keep the longer.
7. **No em dashes, no emojis, no buzzwords** ("unlock your potential",
   "journey", "level up your skills", "seamless").
   **Emojis: only in share text** (the copied grid, e.g. 🟡⚪), nowhere else on
   the site (Hriday, 7 Dec).
8. **No advice.** No buy, sell, hold, targets or "good stock".
9. **Calm about time.** No countdowns, no "hurry", no "don't miss out".
   "New quarters land here once they're checked", not "Coming soon".
10. **British spelling, Indian numbers.** "Practise" (verb), "practice" (noun);
    ₹1,00,000; "crore".

## Checks before a line ships

- Read it aloud: would a 14-year-old say it to a friend? If it sounds like a
  terms page, rewrite it (unless it is the terms page).
- Count: could two words go? Take them out.
- Every new or changed line is DRAFT in the vault decisions note until Hriday
  approves it. The rewrites ship behind `COPY_V2` (frontend `lib/copy.ts`,
  backend `config.copy_v2`), so v1 and v2 can be compared on a preview.

## Examples

| v1 (live) | v2 |
|---|---|
| Forecast a past quarter. The results are already out, so you get your score straight away. | Real quarters that already reported. Forecast one, get scored on the spot. |
| Try a past quarter. You'll see your score straight away. | Past quarters, scored on the spot. |
| There is no page at this address. It may have moved, or the link may be mistyped. | Nothing lives at this address. The link may be mistyped. |

# How to make a Skyline day

A day is one company, five typed questions and one text file. No code, no AI, no paid tools. Days 2 and 3
(`backend/scripts/skyline_days/day2.txt`, `day3.txt`) are the examples to copy.

**How long it takes.** Days 2 and 3 together took Claude about 25 minutes on 23 Dec 2026, from the first test answer to
passing tests, and that includes building the reader, the rules and the tests, which are now done. Finding the sources came
before that and wasn't timed. Expect 15 to 20 minutes a day for Claude, sources included. Hriday's reading time isn't
measured yet: each day has about 300 answers, so note it down the first time.

## The steps

1. **Pick the company.** From the list at the end of the vault note "Skyline days (for approval)". It needs five turning
   points with a source each, and at least two of them should surprise people.
2. **Find the sources first.** Two for each turning point if you can. The first one must not be Wikipedia. Copy the year and
   the numbers from the source, not from memory. If two sources disagree, use the safer wording and say so in the note.
3. **Write five questions.** Each has a situation, a goal, a limit and one thing to type. Test each question on yourself:
   - Can somebody who has never heard of the company answer it in five words?
   - Is there a limit that makes some answers worse (money, the year, what it can make)?
   - Could a good answer be something the company never did? It must be able to score 100.
   - Do the words give away the real answer or the company? Change them if they do.
4. **Write 150 test answers a question, before any list.** Put them in `backend/tests/skyline_players/day<n>/q1.txt` to
   `q5.txt`, under `# careful`, `# lazy`, `# funny`, `# spelling`, `# non-native`, `# nonsense` and `# offtopic`. Writing them
   first is what makes the check fair.
5. **Write the day file**, `backend/scripts/skyline_days/day<n>.txt` (format below): at least 60 answers a question.
6. **Build and test** (commands below) until 95% of the sensible answers are graded and under 2% of the nonsense. Read the
   grades with `--grades`, not only the totals: a reason can be about the wrong idea.
7. **Write 30 more test answers a question** in `day<n>-second/`, without looking at the list, and run them with `--unseen`.
   90% or more should be graded. Then add what was missed.
8. **Set the company** in `backend/data/skyline_days.json`: name, aliases, `secret` (every word that gives it away: people,
   brands, towns), `trade`, and the ending with its sources.
9. **Check the look.** `trade` picks the colours, goods and signs (`frontend/src/components/world/trade.ts`): `factory`
   washing powder, `shop` sweets, `tech` cards, toys and games. Another kind of company needs one more entry there, its goods
   in `props.ts` (`packet`, `emblem`), its shelf in `pixels.ts`, and its pictures (`scripts/skyline/world-stills.mjs`).
   Never a real logo, packet or character, and never the company's real colours.
10. **Write the approval note**: `python scripts/skyline_day_files_note.py <n>`. Then stop: a day goes live only when Hriday has
    approved it.

## The day file

```
scene: One or two sentences for the first screen: the year, the place, what they do.
background: First line on the company card: who started it, when and where.
background: Second line: what it became.

[1] 1946 mix | The turn's title
story: You ... (what you have, what is hard). At most 28 words.
question: One question. At most 14 words.
hint: Type an idea
checks: It reaches the goal. | This company can do it. | It keeps working.
real: a way that is on the list | What it really did, no company name. | first source | second source
broad: What to say to the right kind of idea that fits no row (it scores 25).
topic: words that show an answer is about this question
answers:
GCK+ | Why, in one short sentence. | the answer = another way = another way
hints:
one of these words, and one of these => an answer on the list
```

**Scores come from the checks, never from what the company did.** `G` reaches the goal, `C` this company can do it, `K` it
keeps working. All three is 85, or 100 with a `+` (few people would think of it: our estimate). Two is 50. One or none (`-`)
is 25. `?` means too vague to act on, which is 25 as well.

**The first number after the turn** is the year, then the rule:

| Rule | The question asks for | What the shared dictionary adds |
|---|---|---|
| `plan` | what to do | nothing: the list, the hints and `broad` do the work |
| `mix` | something to put in a food | everyday foods and things nobody should eat |
| `reach` | a use for a tool | everyday things, people and places |
| `sell`, `win`, `monthly`, `save`, `use` | day 1's questions, written for washing powder | don't reuse them without reading `skyline_rules.py` |

**What makes a good list**

- About 8 answers at 100, 15 to 20 at 85, 20 to 30 at 50 and 10 or more at 25.
- One row is one idea with its own reason. If the reason doesn't fit a way of saying it, that way needs its own row.
- Lazy answers count: "ads", "cheaper", "small". Give each one a home.
- Add the inventions that didn't exist yet (online, apps), with "Not in 1946."
- Reasons are true, under 32 words, kind, and never say the company's name.
- The voice rules hold (docs/claude/voice.md): no dashes, exclamation marks or buzzwords.

**Hints** catch sentences nobody listed. `*` is any word, `=> ?way` is a last resort for a vague row, and `=> ...way` is used
only when nothing else fits. The word classes in `scripts/skyline_ideas/hints.txt` (such as `*cut` and `*show`) work here too.

## The commands (from `backend/`)

```
.venv/bin/python scripts/skyline_typed_build.py                      # stops at the first mistake and names the line
.venv/bin/python scripts/skyline_players.py --day2 --all             # what was missed
.venv/bin/python scripts/skyline_players.py --day2 3 --grades        # question 3, every answer with its score and reason
.venv/bin/python scripts/skyline_players.py --day2 --unseen --all
scripts/test_local.sh -q tests/test_skyline_days.py                  # checks every day file, a new one too
.venv/bin/python scripts/skyline_day_files_note.py 2
```

`tests/test_skyline_days.py` finds new day files by itself. It checks the length of each question, that every way of saying an
answer leads to that answer, that nothing sent before the finish has a word from `secret`, and the 95% and 2% marks.

# How to make a Skyline day

Since phase 33 the daily game is a **day of ideas**: five everyday questions, each about one idea from school economics or
business. That is the first half of this page. **Company days** (Nirma, Ferrero, Nintendo) are kept in the code but hidden since
phase 36 (`SKYLINE_COMPANY_DAYS`); the second half is theirs. The days of ideas are numbered from 1.

# A day of ideas

One text file, no code, no AI, no paid tools. The day files in `backend/scripts/skyline_lessons/` are the
examples to copy. Parts below that speak of days 1 to 20 mean the old ones.
Each day also has a **place**, chosen to suit its ideas: `PLAN` in `backend/app/services/skyline_places.py`.

**How long it takes.** Days 1 to 3 took Claude about 50 minutes on 24 Dec 2026 (00:05 to 00:54), and that includes the subject
map, the new marking and four rounds of test answers. The next days need only the steps below: expect about 15 minutes a day
for Claude. Hriday's reading time isn't measured yet: a day has about 350 answers, so note it down the first time.

## The rule for a question (phase 45, 30 Dec 2026)

Hriday played the old twenty days and said the questions felt like a worksheet. They are kept on file (`backend/scripts/skyline_lessons/old/`,
their judged answers in `backend/tests/skyline_lessons/old/`) and played by nobody; as days 101 to 120 they still guard the marking
(`scripts/skyline_old.py`). **Every new question must pass all of these:**

- "Name" and a kind of thing, 3 to 9 words, one clause. Never "even if", "besides", "that would", "might", "a reason", "a way to", "a trick",
  "a problem", "nicer", "better" or "too much" (the build and a test stop on them).
- The answer is a thing, a person, a place, a food, a brand or a job, in 1 to 3 words, and whether it fits is a fact anybody can check.
- At least 100 right answers. A day mixes something you can touch, a food, a brand, a job or place, and an odd one; at most two brand questions.
- Never another game's prompt (Krillion, Farflung).
- The card's line speaks about what was typed and is true of every right answer.

**A new day is one file**, `backend/scripts/skyline_lessons/day<n>.txt`; there is no wide list any more. Below 85, ` = ` between two ways means only "the
same level and the same reason". At 100 and 85 it means "the same answer", and each of those rows ends with the page that shows its reason:
`100 | Reason. | goats = a herd of goats | Conservation grazing ~ goats ; hire`. `scripts/skyline_facts.py` opens every page and stops when the words
aren't on it; `scripts/skyline_facts.py "Page" "word"` prints the sentences around a word. Write the reason from the page, never from memory.

First scores: 100 new answers for days 1 to 5, judged first and marked once: 90% accepted or refused correctly, 67% on the same level, 89% within one. Of the
25 at another level, 16 were ones judged 50 that the list calls 25: the list is the stricter of the two. After mending two
rules (a colour or a size before an answer changes nothing; "a washing machine" is no slip for "a karaoke machine"): 94%, 72% and 95%, no longer unseen.
Days 11 to 15 (1 Jan 2027), the same way: 90%, 75% and 88% unseen; 97%, 91% and 97% after mending.

**Judge every 100 twice.** On 1 Jan 2027, 31 of the 50 questions in days 1 to 10 had 100s that came down because they were good stories but easy answers (a tree, a jigsaw, a coffee pot). Ask: would one player in 100 type this? And is the reason true of every wording in the row?

**One line, one truth (2 Jan 2027).** The line shown for a 100 or 85 must be true of the exact answer typed. Hardee's once got Carl's Jr.'s story because the two
shared a row. So read each row with every one of its wordings in turn, and split it when one of them makes the line false (371 rows were split, 60 lines reworded). Name the thing in the line
when the fact belongs to one brand ("the man who made the Kong"). An answer on no list keeps its level from its neighbours but gets `NEW_IDEA`, never their facts. The limits on 100s and 85s
are counted in ways of saying, not rows (`MOST_AT` in the build), so splitting is free. Every 100 and 85 still has its page: `scripts/skyline_facts.py` must say "0 not found".

## The steps

1. **Pick five ideas** from `subject.txt` (85 ideas in 10 families), from five different families, none used in the last
   10 days. The build stops if this is wrong. Easier ideas go first.
2. **Write five questions, all in the same plain shape** (Hriday's rule, phase 38). One short sentence of about 10 words, nearly always
   starting "Name something", "Name a place", "Name a job" or "Name a reason". A 12-year-old gets it in one reading. No story, no scene,
   no "you are the owner", no trick wording. Say it out loud to a friend in a corridor: if they'd ask "what do you mean?", write it
   again. It never says the idea's name or a word from it.
   Then write the **link**, the one line on the result card that takes the player from the question to the idea. If the idea doesn't
   follow honestly from what people will type, change the idea, not the truth.
   There must be 60 right answers, and no politics, religion, tragedy or money advice.
3. **Write 110 right and 40 wrong answers a question, before any list**, in `backend/tests/skyline_lessons/day<n>/q1.txt` to
   `q5.txt` under `# right` and `# wrong`. Include bad spelling, long sentences and answers from other countries. Put an answer
   two teachers would argue about under `# arguable`.
4. **Write the day file** (format below).
5. **Find one true example** for each idea and two good pages for its meaning, and add them to `examples.txt`. Open the page:
   don't trust a number from a search result. If you can't check it, use another example or list it in `unsure.txt`.
6. **Build and check** (commands below): 95% of the right answers accepted, under 2% of the wrong ones let in. Then read every
   answer that didn't match word for word with `--grades`. A wrong answer marked right teaches something false.
7. **Write a fresh set** in `final<n>/` without looking at the list, and report the accuracy on that one. If you mend the list
   after it, the next fresh set goes in a new folder (`last<n>/`, `unseen<n>/`, `fresh<n>/`): only a first run counts.
8. **Write the approval note** and stop: a day goes live only when Hriday has approved it.

## The day file

```
[1] idea-id | The turn's title
question: Name something ... (one sentence, at most 13 words; the build checks it)
hint: Type one thing
link: One or two short sentences that end at the idea, its name between *stars*.
kinds: what is true of every kind below, so that "A yacht is a boat, and ..." reads well.
fits 25: car vehicle boat jewellery
never: weather
answers:
25 | Why it fits, in one short sentence. | the answer = another way of saying it ; a different answer = another way
no | Why this common mistake doesn't fit. | a wrong answer = another way ; another wrong answer
```

- **How many of each (phase 35; the build stops otherwise):** 100: 2 to 5. 85: 6 to 10. 50: 15 to 60. 25: all the rest. Ask what people
  would say in the first ten seconds. A famous or textbook example of the idea is common, however odd the thing itself is ("fidget
  spinner" is a 25). Anything several imagined players typed is 25 or 50. The same idea in other words gets the same level. When unsure,
  choose the lower level. Fact rules and "makes" lines give 50 at most.
- The number is how unusual the answer is, never how good: 25 most people say it, 50 many, 85 few, 100 hardly anyone. It is
  our estimate, and players never see a percentage.
- One reason serves every answer in its row, so it must be true of each. If it isn't, that answer needs its own row.
- Optional lines before `answers:`. `facts:` then lines like `summer => 50 | why` accept everyday things from `things.txt` by
  their facts. `makes: 50 | why | excluded words` accepts anything somebody can make. `lack: yes` allows "no runway".
- A sentence with one listed word and one unknown word gets "Did you mean ...?" and never a score by itself.
- A telling word, one that only one right answer uses and no mistake does, also gets "Did you mean ...?" ("look after our cat"
  when the list says "feed our cat"). So write common mistakes under `no` too: that is what stops their words from telling.

## The answer stays the player's (phase 38)

What somebody typed is what they see everywhere: the card, their score list, the best answers. Never swap it for its category or for
another answer. `own_words` in `skyline_lessons.py` mends a clear spelling slip letter by letter; a real word or a name is never turned
into another, and when we aren't sure it stays as it was.

An answer is marked in this order, and the first that knows it wins:

1. **The list** in the day file. Only this can give 100.
2. **Everyday things by what they are** (`skyline_things.py`, no internet). `data/skyline_things.json` holds 83,000 words and their kinds,
   built from WordNet by `scripts/skyline_things_build.py`. `kinds.txt` names 181 kinds; `fits` and `never` in the day file say which
   count. A specific thing earns one level more than its category, 85 at most.
3. **A free live look-up** (`skyline_lookup.py`, phase 41): two small requests to Wikidata (what is called this, and what is it?), then one for
   Wikipedia's page views (how well known is it?). 1.5 seconds at most, and the clock waits. On when `SKYLINE_LOOKUP_CONTACT` is set
   (`https://stackslymetrics.com`, allowed by Hriday for Wikidata and Wikipedia only); only the typed words are sent, never anything about a player.
   What most people mean by a name decides: a film called "Bora Bora" can't answer for the island. Each kind's Wikidata items are the last column
   of `kinds.txt`; `scripts/skyline_classes_build.py` walks their tree once into `data/skyline_classes.json`, because doing that live took six seconds.
   Results are kept in `skyline_lookups` (question, answer, result; never who).
4. **A smarter grader**: none, and off. See `skyline-smart-grader.md`.

`SKYLINE_REAL_COUNTS` (off) lets real answer counts replace our estimate once a question has 200 plays, never for the day being played.
Admin > Skyline > "Answers to check" lists what nobody knew, and what players sent with "Too low?" (`skyline_too_low`, schema v30: the answer and how
often, never who; today's score doesn't move).

**How good free marking is (28 Dec 2026).** On 200 unseen answers judged by hand first: 82% accepted or refused correctly (87% when a sensible "Did you
mean ...?" counts), 57% on the same level. The aim was 90% and 80%. It knows things; it can't read phrases ("a drink so I don't get up").
Both sets are in `tests/skyline_lessons/judged/`. Don't mend the level gap by raising levels: at most ten 85s a question is Hriday's rule (phase 35).

A `kinds` rule knows things, not phrases: "it broke after a day" still needs a row in the list. When you add a `fits` kind, ask what odd
members it has ("vehicle" has wheelchairs and tanks) and whether the `kinds:` line is still true of them.

## The commands (from `backend/`)

```
.venv/bin/python scripts/skyline_lessons_build.py                    # stops at the first mistake and names it
.venv/bin/python scripts/skyline_lessons_check.py --all              # what was missed or let in
.venv/bin/python scripts/skyline_lessons_check.py 5.3 --grades       # one question, every answer with its score and reason
.venv/bin/python scripts/skyline_lessons_check.py --fresh            # a fresh set (also --final, --last, --unseen)
.venv/bin/python scripts/skyline_lessons_check.py --niche            # brands, models, dishes and places: aim for 90% in, under 3% wrong
scripts/test_local.sh -q tests/test_skyline_lessons.py               # also: the idea never shows before the answer
.venv/bin/python scripts/skyline_lessons_note.py "<the vault note>"
```

# A company day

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

## Same meaning, same score (phase 38, 28 Dec 2026)

"Testing the cake", "cake tester" and "taste the cake" are one answer. `services/skyline_meaning.py` turns an answer into its meaning (who does it, small words,
plurals and word order don't matter; a few plain twins such as repair and mend do count as one), and the marking compares the whole meaning before any single word.

- One meaning may stand at one score only. The build stops and names the two rows if it doesn't.
- `apart: a ; b` under a question names ways that only look the same ("colours" on a box is not "colouring"). Read every merge before trusting it.
- An answer three or more of the test answers lead to can't be worth 85 or 100 (`test_the_hard_levels_are_hard_to_get`).
- After changing a list: `.venv/bin/python scripts/skyline_lessons_build.py`, then `scripts/skyline_forms_check.py` (every answer as an action, a person and a phrase, about 25 seconds),
  then `scripts/test_local.sh -q tests/test_skyline_lessons.py tests/test_skyline_meaning.py`.

## The five-people test (phase 43)

A question is clear only if five very different people read it the same way: a ten-year-old, a student in India, a shopkeeper, a
grandparent and someone whose English is their second language. Write three first answers for each, from the question alone, in
`backend/tests/skyline_lessons/people/`, then `backend/scripts/skyline_people.py after 5.5`. An answer that is honest and refused means
the question is wrong, not the person. "Name something people queue for" failed because "queue" isn't known everywhere; "when they're
saving money" failed because a child thinks of a piggy bank. The build lists every mistake at once.

## The wide lists and the nearest meaning (phase 42)

Every question also has about 400 answers judged by hand, in `backend/scripts/skyline_lessons/wide/day<n>.txt`: a note on what makes a 25, a 50
and an 85 here, then rows of `level | Reason. | a = b ; c`, or `no | Reason. | ...`. The level judged there wins over the day file's, except that
100s and mistakes stay as the day file has them. One reason is shared by a whole row, so keep rows about one kind of thing.

- At most 5 answers at 100. At most one in ten of the right answers at 85, each hard to think of. A 25 is the usual score for a first thought.
- `scripts/skyline_lessons_build.py --notes` prints every answer whose level the wide list changed.
- An answer on no list gets the level of the listed answers whose whole meaning is nearest (`services/skyline_near.py`; at least two
  words must be shared or mean the same). `scripts/skyline_near_build.py` makes its word table from WordNet. No AI and no internet.
- To measure: write 200 new answers and judge them **before** any marking, in `backend/tests/skyline_lessons/judged/`, then
  `scripts/skyline_measure.py <name>`. Only the first score counts. Give the score of the version that ships.

First scores of new sets: 73% accepted or refused correctly and 41% on the same level (round 1), 90% and 72% (round 2), 96% and 80% (round 3).
The marking before phase 42 scored 83% and 51% on round 3's set.

**30 Dec 2026, days 11 to 20.** To find general causes, hide a tenth of the judged answers at a time and mark them (20,388 answers). The main cause, mended: a rare *word*
was taken for a rare *idea* ("cupcakes", "scissors" got 85). An answer on no list now takes the level of this question's own judged answers of the same kind, and an added word never
makes an 85. Of the accepted ones, 69% were on the same level before and 75% after. Tried and dropped: taking "passenger planes" straight away instead of asking "Did you mean planes?".
It let "traffic jams" in for jam and "football boots" for boots (2.9% of wrong answers; the limit is 2%), so the question stays. On 100 new answers judged first
(`judged/eighth.txt`): 97% accepted or refused correctly, 66% on the same level, 92% within one. The marking before scored the same three numbers on that set: 70 of its 93
right answers are on the lists already, so most misses are two judgements by hand that differ, not the marking. The 100s were never judged again in phase 42;
all four answers marked 100 there were judged 50 this time.

## After launch: judging what players typed

1. Signed in as the admin, open Admin, Skyline, "Answers to check" and press "Save as a file". `review.json` has the question, the words and how often; never who.
2. From `backend/`: `.venv/bin/python scripts/skyline_review.py review.json > judge.txt`. The most common come first.
3. In a normal session, put 25, 50, 85 or no for each `?` and a short reason for `Why.`. Leave a row's `?` to skip it.
4. `.venv/bin/python scripts/skyline_review.py --add judge.txt`, then `scripts/skyline_lessons_build.py`, then the Skyline tests.

Unknown answers are kept on previews and test databases only (`skyline_misses`). On the live site only "Too low?" is kept until Hriday decides
otherwise, because an unknown answer is free text a child typed.

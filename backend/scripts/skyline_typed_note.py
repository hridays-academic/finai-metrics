"""Writes the five typed questions into the vault note "Skyline days (for approval)". Run from backend/."""
import sys, json
sys.path[:0]=['.','scripts']
from scripts import skyline_typed_build as b, skyline_typed_lists as L
from app.services import skyline, skyline_rules
from skyline_players import players
p="/Users/hriday/Documents/Second Brain - Obsidian/Second Brain/Areas/Skyline days (for approval).md"
s=open(p,encoding='utf-8').read()
A,Z='<!-- typed day 1: start -->','<!-- typed day 1: end -->'
if A in s: s=s[:s.index(A)]+s[s.index(Z)+len(Z)+2:]
P=[100,85,50,25]; rows=[L.PLACES,L.TRY_IT,L.PRODUCTS,L.COSTS,L.INDUSTRY]
o=[A,'## Day 1 as it plays now: the five typed questions (phase 28, 23 Dec 2026)','',
"Everything here is **DRAFT**. To change something, edit it here or tell Claude which row: the lists live in `backend/scripts/skyline_typed_lists.py`. The older five turns further down are the phase 22 format, which is switched off.",'',
"**Almost any sensible answer is graded (phase 28).** The rows below are written by hand and always win. Anything else is looked up in a shared dictionary of %s everyday ideas with simple facts (`backend/scripts/skyline_ideas/`), and each question's rule turns the facts into a score and a reason (`services/skyline_rules.py`). What can come back: a grade; \"Did you mean ...?\"; \"That's real, but it doesn't answer this one. Try another.\"; \"We don't know that one. Try another.\" The last two cost nothing. Things that didn't exist yet get a friendly line and 25." % format(sum(len(g["i"]) for g in skyline_rules.book()["groups"]), ","),'',
"**How answers score.** Each question has the same three checks, written for that question. All three and few people would think of it: 100. All three: 85. Two: 50. One, none, or too vague to act on: 25. What the real company did is scored the same way as everything else. Whether \"few people would think of it\" is my estimate until we have real players.",'',
'| Question | Answers | 100 | 85 | 50 | 25 | The real company\'s choice |','|---|---|---|---|---|---|---|']
for i,(t,r) in enumerate(zip(b.TURNS,rows),1):
    c=[sum(a['tier']==k for a in t['answers']) for k in range(4)]; real=next(a for a in t['answers'] if t['real']['answer'] in a['say'])
    o.append(f"| {i}. {t['question']} | {len(r)} | {c[0]} | {c[1]} | {c[2]} | {c[3]} | {t['real']['answer']}: **{P[real['tier']]}** |")
o+=['','**Story lines I changed because the sources disagree with the note**','',
"- Turn 1 said the powder costs *a third* of the big brand's. Sources put it at ₹3 to ₹3.50 a kilo against ₹13 or more, so it now says *about a quarter*.",
"- Turn 3 said *your soap factory*. The company made no soap until 1992 (that was its answer), so it now says *your factory*, which also stops the story giving away \"soap\".",
"- Turn 4 said rivals *dropped their prices*. I found rivals launching cheap powders of their own, but no source for price cuts, so it now says *Big rivals now sell cheap powders of their own, to match yours*. The year moved from 1995 to 1997, the date of the source.",
"- Turn 5 said powder sales were *slowing*. The source says the powder's share fell to about 10 to 12% as a rival grew, so it now says *Rivals are taking your powder's buyers*.",'']
for i,(t,r,ch) in enumerate(zip(b.TURNS,rows,L.CHECKS),1):
    o+=[f"### Typed question {i} ({t['year']}): {t['title']}",'',f"> {t['story']}",f"> **{t['question']}**",f"> In the empty box: *{t['hint']}*",'',
        f"**Checks:** (1) {ch[0]} (2) {ch[1]} (3) {ch[2]}",'',
        f"**What actually happened** (shown after): {t['real']['text']}",'', "Sources: "+", ".join([t['real']['source'],*t['real'].get('also',[])]),'',
        '| Score | Answer | Passes | Why (shown to the player) | Also accepted |','|---|---|---|---|---|']
    order=sorted(zip(r,t['answers']),key=lambda x:x[1]['tier'])
    for (chk,why,*say),a in order:
        ps=' '.join(str('GCK'.index(c)+1) for c in chk if c in 'GCK') or ('too vague' if chk=='?' else 'none')
        o.append(f"| {P[a['tier']]} | {say[0]} | {ps}{' and rare' if '+' in chk else ''} | {why} | {', '.join(a['say'][1:])} |")
    every=[(k,x) for f in ("","second","third","fourth","fifth") for k,x in players(i,f)]
    out={x:skyline.read_typed(t,x)[0].status for _,x in every}
    good=[x for k,x in every if k not in ("nonsense","offtopic")]
    miss=[x for x in good if out[x] not in ("accepted","unsure")]
    bad=[x for k,x in every if k in ("nonsense","offtopic")]
    o+=['',f"**Test answers:** {len(every)} typed answers from careful, lazy, funny, misspelling and non-native players. {len(good)-len(miss)} of {len(good)} sensible ones graded. **Sensible but refused:** {', '.join(miss) or 'none'}. **Refused on purpose** (nonsense or off the question): {', '.join(dict.fromkeys(x for x in bad if out[x] not in ('accepted','unsure')))}. **Nonsense graded:** {', '.join(x for x in bad if out[x] in ('accepted','unsure')) or 'none'}.",'']
o.append(Z)
k=s.index('## Day 1: Nirma')
s=s[:k]+'\n'.join(o)+'\n\n'+s[k:]
s=s.replace('## Day 1: Nirma (India, trade: factory)\n','## Day 1: Nirma, the older format (switched off)\n') if '## Day 1: Nirma (India, trade: factory)\n' in s else s
open(p,'w',encoding='utf-8').write(s)
print('\n'.join(o[8:17])); print(len(o))

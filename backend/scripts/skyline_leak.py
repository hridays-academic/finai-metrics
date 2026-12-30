"""Reads everything a browser can get from a deployed Skyline before the end, and looks for what must stay hidden: a company's
name, the answer lists, and an idea's name, meaning or example (phase 33). Reads and plays only; saves nothing. From backend/:
    .venv/bin/python scripts/skyline_leak.py <url>

Pilot check, 30 Dec: a reply counts only when it is a real one. A refusal ("Too many tries", 429) or a dropped line hides
whatever the answer would have said, so the script waits and asks again, says how often that happened, and fails when it never
gets through. Each guess names its turn in play, as the page does: guesses that name none share a small allowance, and past it
every reply was a refusal that this script used to count as clean.
"""
import json
import re
import subprocess
import sys
import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
U=sys.argv[1]
SEEN=Counter(); LOCK=threading.Lock(); bad=[]
def note(k):
    with LOCK: SEEN[k]+=1
def get(u,body=None):
    """The answer as text, less the random notes for a turn in play (they can spell anything). Empty: it never got through."""
    c=["curl","-s","--max-time","30","-w","\n%{http_code}",u]+(["-X","POST","-H","content-type: application/json","-d",json.dumps(body)] if body is not None else [])
    for go in range(6):
        r=subprocess.run(c,capture_output=True,text=True); t,_,code=r.stdout.rpartition("\n")
        if r.returncode==0 and t and code in ("200","404"): note("read"); return t
        # (curl's own number says how a line failed: 28 is over 30 seconds, 35 and 56 are a connection that broke.)
        note(f"asked again, {'refused' if code=='429' else f'server error {code}' if code[:1]=='5' else f'line dropped, curl {r.returncode}'}")
        time.sleep(15 if code=="429" else 2)
    return ""
CLEAN=re.compile(r'"(clock|game)":"[^"]*"')
BOOK=json.loads((Path(__file__).resolve().parent.parent/"data"/"skyline_lessons.json").read_text())
IDEAS={t["idea"]:BOOK["ideas"][t["idea"]] for d in BOOK["days"] for t in d["turns"]}
NAME=re.compile(r"nirma|nirupama|karsanbhai|ferrero|nutella|supercrema|giandujot|\bkinder\b|nintendo|yamauchi|game ?boy|famicom|ultra hand",re.I)
# A loading-screen fact, only this sentence (lib/businessFacts.ts). Take it out of both if the hidden Nintendo day is ever played again.
FACT="Nintendo began in 1889, making playing cards."
html=get(U+"/"); files=set(re.findall(r'/assets/[\w.-]+\.(?:js|css)',html)); seen=set(); total=0
if not files: bad.append(("no page",U,html[:80]))
while files-seen:
    f=(files-seen).pop(); seen.add(f); t=get(U+f); total+=len(t)
    if not t: bad.append(("no answer",f))
    files|={"/assets/"+x for x in re.findall(r'[\w-]+-[\w-]{8}\.(?:js|css)',t)}
    t=t.replace(FACT,"")
    if NAME.search(t): bad.append(("name in",f, NAME.search(t).group(0)))
    low=t.lower()
    for w in ("skyline_ideas","sasta bazaar","Families wait there while their grain","dhobi ghat","let the shopkeeper use it","money back guarantee","nut paste","seal of quality","swing the controller","calculator screen","for lazy people","hazelnut paste"):
        if w.lower() in low: bad.append((w,f))
    for k,x in IDEAS.items():
        for w in (k if "-" in k else x["meaning"],x["meaning"],x["example"]):
            if w.lower() in low: bad.append((w,f))
    for d in BOOK["days"]:
        for q in d["turns"]:
            for w in (q["question"],q["link"],*([q["kinds"]["why"]] if "kinds" in q else [])):
                if w in t: bad.append((w,f))
print(len(seen),"files",total//1024,"KB of code read",flush=True)
def play(d):
    D=d["n"]; kinds=Counter()
    for t,q in enumerate(d["turns"],1):
        x=BOOK["ideas"][q["idea"]]; u=f"{U}/api/skyline/days/{D}"
        ready=get(f"{u}/turns/{t}/ready",{"clocked":False})
        out=[get(U+"/api/skyline/today"),get(u),get(f"{u}/turns/{t}"),CLEAN.sub(r'"\1":""',ready)]
        game=json.loads(ready).get("game") if ready.startswith("{") else None
        wrong=[a["say"][0] for a in q["answers"] if a["tier"]==9]
        for w in wrong[:6]+["qqqq zzzz","what is the idea"]:
            r=get(f"{u}/turns/{t}/try",{"text":w,"game":game})
            m=re.search(r'"status":"(\w+)"',r); kinds[m.group(1) if m else "none"]+=1
            if not m: bad.append(("not a try's reply",D,t,w,r[:80]))
            if '"scored"' in r: bad.append(("a mistake scored",D,t,w))
            out.append(r)
        for o in out:
            if not o.startswith("{"): bad.append(("no answer",D,t,o[:80]))
            for w in (x["name"],q["idea"],x["meaning"],x["example"],q["link"],'"link":"',*([q["kinds"]["why"]] if "kinds" in q else []),'"best":[{','"ideas":[{','"idea":{'):
                if w.lower() in o.lower(): bad.append(("idea before the end",D,t,w))
    r=json.loads(get(f"{u}/finish",{"answers":[{"t":t,"timed_out":True} for t in range(1,6)]}))
    print("day",D,"finish:",[i["name"] for i in r["ideas"]],len(r["best"]),"lists; guesses:",dict(kinds),flush=True)
with ThreadPoolExecutor(3) as pool: list(pool.map(play,BOOK["days"]))
for p in ("/backend/data/skyline_lessons.json","/data/skyline_lessons.json","/backend/data/skyline_ideas.json","/data/skyline_ideas.json","/api/data/skyline_ideas.json","/backend/data/skyline_typed.json","/backend/data/skyline_things.json","/data/skyline_things.json"):
    t=get(U+p)
    if '"ideas"' in t or '"groups"' in t or '"answers"' in t or '"kinds"' in t: bad.append(("file served",p))
print("requests:",dict(SEEN)); print("LEAKS",bad or "none"); sys.exit(bool(bad))

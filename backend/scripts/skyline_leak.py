"""Reads everything a browser can get from a deployed Skyline before the end, and looks for what must stay hidden: a company's
name, the answer lists, and an idea's name, meaning or example (phase 33). Reads and plays only; saves nothing. From backend/:
    .venv/bin/python scripts/skyline_leak.py <url>
"""
import json
import re
import subprocess
import sys
from pathlib import Path
U=sys.argv[1]
def get(u,body=None):
    """The answer as text, less the random notes for a turn in play (they can spell anything)."""
    c=["curl","-s","--max-time","30",u]+(["-X","POST","-H","content-type: application/json","-d",json.dumps(body)] if body is not None else [])
    return re.sub(r'"(clock|game)":"[^"]*"',r'"\1":""',subprocess.run(c,capture_output=True,text=True).stdout)
BOOK=json.loads((Path(__file__).resolve().parent.parent/"data"/"skyline_lessons.json").read_text())
IDEAS={t["idea"]:BOOK["ideas"][t["idea"]] for d in BOOK["days"] for t in d["turns"]}
NAME=re.compile(r"nirma|nirupama|karsanbhai|ferrero|nutella|supercrema|giandujot|\bkinder\b|nintendo|yamauchi|game ?boy|famicom|ultra hand",re.I); bad=[]
html=get(U+"/"); files=set(re.findall(r'/assets/[\w.-]+\.(?:js|css)',html)); seen=set(); total=0
while files-seen:
    f=(files-seen).pop(); seen.add(f); t=get(U+f); total+=len(t)
    files|={"/assets/"+x for x in re.findall(r'[\w-]+-[\w-]{8}\.(?:js|css)',t)}
    if NAME.search(t): bad.append(("name in",f, NAME.search(t).group(0)))
    for w in ("skyline_ideas","sasta bazaar","Families wait there while their grain","dhobi ghat","let the shopkeeper use it","money back guarantee","nut paste","seal of quality","swing the controller","calculator screen","for lazy people","hazelnut paste"):
        if w.lower() in t.lower(): bad.append((w,f))
    for k,x in IDEAS.items():
        for w in (k if "-" in k else x["meaning"],x["meaning"],x["example"]):
            if w.lower() in t.lower(): bad.append((w,f))
    for d in BOOK["days"]:
        for q in d["turns"]:
            if q["question"] in t: bad.append((q["question"],f))
print(len(seen),"files",total//1024,"KB of code read")
for D in (1,2,3):
    out=[get(U+"/api/skyline/today"),get(f"{U}/api/skyline/days/{D}")]
    for t in range(1,6):
        out.append(get(f"{U}/api/skyline/days/{D}/turns/{t}")); out.append(get(f"{U}/api/skyline/days/{D}/turns/{t}/ready",{"clocked":True}))
        for x in ("banana","qqqq zzzz","the moon","glass"): out.append(get(f"{U}/api/skyline/days/{D}/turns/{t}/try",{"text":x}))
    for o in out:
        if NAME.search(o): bad.append(("name before the end",D,o[:200]))
        if '"best"' in o: bad.append(("list before the end",D,o[:200]))
    r=json.loads(get(f"{U}/api/skyline/days/{D}/finish",{"answers":[{"t":t,"timed_out":True} for t in range(1,6)]}))
    print("finish:",D,r["company"],r["background"],len(r["best"]),"lists;",len(out),"answers read;",sum('"scored"' in o for o in out),"scored")
for d in BOOK["days"]:
    D=d["n"]; read=0
    for t,q in enumerate(d["turns"],1):
        x=BOOK["ideas"][q["idea"]]; u=f"{U}/api/skyline/days/{D}"
        out=[get(U+"/api/skyline/today"),get(u),get(f"{u}/turns/{t}"),get(f"{u}/turns/{t}/ready",{"clocked":True})]
        wrong=[a["say"][0] for a in q["answers"] if a["tier"]==9]
        for w in wrong[:6]+["qqqq zzzz","what is the idea"]:
            r=get(f"{u}/turns/{t}/try",{"text":w})
            if '"scored"' in r: bad.append(("a mistake scored",D,t,w))
            out.append(r)
        read+=len(out)
        for o in out:
            if not o.startswith("{"): bad.append(("no answer",D,t,o[:80]))
            for w in (x["name"],q["idea"],x["meaning"],x["example"],'"best":[{','"ideas":[{','"idea":{'):
                if w.lower() in o.lower(): bad.append(("idea before the end",D,t,w))
    r=json.loads(get(f"{u}/finish",{"answers":[{"t":t,"timed_out":True} for t in range(1,6)]}))
    print("finish:",D,[i["name"] for i in r["ideas"]],len(r["best"]),"lists;",read,"answers read")
for p in ("/backend/data/skyline_lessons.json","/data/skyline_lessons.json","/backend/data/skyline_ideas.json","/data/skyline_ideas.json","/api/data/skyline_ideas.json","/backend/data/skyline_typed.json"):
    t=get(U+p)
    if '"ideas"' in t or '"groups"' in t or '"answers"' in t: bad.append(("file served",p))
print("LEAKS",bad or "none")

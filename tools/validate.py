#!/usr/bin/env python3
"""Validate a question bank file. Usage: python3 -I validate.py data/questions/<file>.json [...]"""
import json, sys, re, collections
OBJ = {"1.1","1.2","1.3","1.4","2.1","2.2","2.3","2.4","2.5","3.1","3.2","3.3","3.4",
       "4.1","4.2","4.3","4.4","4.5","4.6","4.7","4.8","4.9","5.1","5.2","5.3","5.4","5.5","5.6"}
# Extra topics from SY0-801 (new exam, launched Nov 2026). Practice questions only:
# they are not on SY0-701, so they never count in the practice score.
NEW = {"1.5","2.6","2.7","2.8","3.5","4.10","4.11","4.12","5.7"}
OBJ = OBJ | NEW
def check(path):
    errs, warns = [], []
    d = json.load(open(path, encoding="utf-8"))
    ids = set()
    for k in ("domain","concepts","questions"):
        if k not in d: errs.append(f"missing top key {k}")
    cobj = set()
    for c in d.get("concepts", []):
        for k in ("obj","title","points","example"):
            if k not in c: errs.append(f"concept {c.get('obj')} missing {k}")
        if c.get("obj") not in OBJ: errs.append(f"concept bad obj {c.get('obj')}")
        cobj.add(c.get("obj"))
        pts = c.get("points", [])
        if not (3 <= len(pts) <= 6): errs.append(f"concept {c.get('obj')}: 3-6 points needed")
        words = sum(len(p.split()) for p in pts) + len(c.get("example","").split())
        if words > 170: warns.append(f"concept {c.get('obj')}: {words} words (aim <= 150, 60-second read)")
        deep = c.get("deep")
        if deep is not None and (not isinstance(deep, list) or not 4 <= len(deep) <= 10 or not all(isinstance(x, str) and x.strip() for x in deep)):
            errs.append(f"concept {c.get('obj')}: deep must be a list of 4-10 points")
        tips = c.get("tips")
        if tips is not None and (not isinstance(tips, list) or not 1 <= len(tips) <= 4 or not all(isinstance(x, str) and x.strip() for x in tips)):
            errs.append(f"concept {c.get('obj')}: tips must be a list of 1-4 points")
        if c.get("obj") in NEW and (deep is None or tips is None): errs.append(f"concept {c.get('obj')}: new topics need deep and tips")
    pos = collections.Counter(); longest = 0; per = collections.Counter()
    for q in d.get("questions", []):
        qid = q.get("id","?")
        for k in ("id","obj","set","q","options","answer","why","source"):
            if k not in q: errs.append(f"{qid}: missing {k}")
        if qid in ids: errs.append(f"{qid}: duplicate id")
        ids.add(qid)
        if q.get("obj") not in OBJ: errs.append(f"{qid}: bad obj")
        if q.get("obj") not in cobj: errs.append(f"{qid}: no concept card for obj {q.get('obj')}")
        if q.get("set") not in ("practice","vault"): errs.append(f"{qid}: set must be practice|vault")
        if q.get("obj") in NEW and q.get("set") != "practice": errs.append(f"{qid}: SY0-801 extra topics use practice questions only")
        if q.get("obj") and not str(qid).startswith(q["obj"] + "-"): errs.append(f"{qid}: id must start with its obj")
        per[(q.get("obj"), q.get("set"))] += 1
        o = q.get("options", [])
        if len(o) != 4 or len(set(x.strip().lower() for x in o)) != 4: errs.append(f"{qid}: need 4 distinct options")
        a = q.get("answer")
        if not isinstance(a, int) or not 0 <= a <= 3: errs.append(f"{qid}: answer must be 0-3"); continue
        pos[a] += 1
        if len(o) == 4 and len(o[a]) == max(len(x) for x in o) and sorted(len(x) for x in o)[-2] < len(o[a]): longest += 1
        w = q.get("why", [])
        if len(w) != 4 or any(len(x.split()) < 4 for x in w): errs.append(f"{qid}: why needs 4 real explanations")
        s = q.get("source", {})
        if not s.get("title") or not str(s.get("url","")).startswith("https://"): errs.append(f"{qid}: source needs title + https url")
        if re.search(r"all of the above|none of the above", " ".join(o), re.I): errs.append(f"{qid}: no all/none of the above")
    n = len(d.get("questions", []))
    if n:
        for p in range(4):
            if pos[p] / n > 0.35: warns.append(f"answer position {p} used {pos[p]}/{n} times (keep each <= 35%)")
        if longest / n > 0.4: warns.append(f"correct answer is the single longest option in {longest}/{n} (keep <= 40%)")
    return errs, warns, n, per
ok = True
for p in sys.argv[1:]:
    e, w, n, per = check(p)
    print(f"== {p}: {n} questions, {len(e)} errors, {len(w)} warnings")
    for k in sorted(per): print(f"   {k[0]} {k[1]}: {per[k]}")
    for x in e: print("  ERROR", x)
    for x in w: print("  WARN ", x)
    ok = ok and not e
sys.exit(0 if ok else 1)

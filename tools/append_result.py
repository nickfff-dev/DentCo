import json, sys
# stdin: lines "URL<TAB>JSON" ; appends normalized records to result.jsonl
out = sys.argv[1]
keys = ["url","canonical","robots","title","h1","h1_count","words","not_found","placeholder","body_links","redirected_to","notes"]
with open(out, "a", encoding="utf-8") as f:
    for line in sys.stdin:
        line = line.rstrip("\n")
        if not line.strip():
            continue
        url, raw = line.split("\t", 1)
        d = json.loads(raw)
        notes = d.get("notes", "")
        sc = d.get("stored_copy", "NO")
        if sc and sc != "NO":
            notes = (notes + " " if notes else "") + f"WebFetch reported stored copy: {sc}."
        rec = {k: d.get(k, "") for k in keys}
        rec["url"] = url
        rec["notes"] = notes.strip()
        if rec["body_links"] in ("", None):
            rec["body_links"] = []
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        print("ok", url)

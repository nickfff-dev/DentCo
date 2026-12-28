import csv, json, sys
src, dst = sys.argv[1], sys.argv[2]
cols = ["url","canonical","robots_meta","title","h1","h1_count","word_count","not_found","placeholder_text_found","internal_links","redirected_to","notes"]
with open(src, encoding="utf-8") as f, open(dst, "w", newline="", encoding="utf-8") as o:
    w = csv.writer(o)
    w.writerow(cols)
    for line in f:
        r = json.loads(line)
        w.writerow([r["url"], r["canonical"], r["robots"], r["title"], r["h1"], r["h1_count"], r["words"],
                    r["not_found"], r["placeholder"], len(r["body_links"]), r["redirected_to"], r["notes"]])

"""Check that every https://doi.org/... link in the given files is a registered DOI.

Publisher sites (e.g. MDPI) block automated requests, so instead of following the
redirect we ask the doi.org handle API, which answers responseCode 1 for a valid DOI.
"""
import json
import re
import sys
import urllib.request

dois = set()
for path in sys.argv[1:]:
    with open(path, encoding="utf-8") as f:
        dois.update(re.findall(r"https://doi\.org/(10\.[^\s\"'<>]+)", f.read()))

failed = []
for doi in sorted(dois):
    url = f"https://doi.org/api/handles/{doi}"
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            ok = json.load(r).get("responseCode") == 1
    except Exception as e:  # noqa: BLE001
        ok, doi = False, f"{doi} ({e})"
    print(("OK   " if ok else "FAIL ") + doi)
    if not ok:
        failed.append(doi)

print(f"{len(dois) - len(failed)}/{len(dois)} DOIs resolve")
sys.exit(1 if failed or not dois else 0)

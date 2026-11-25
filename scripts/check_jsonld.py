"""Fail if any <script type="application/ld+json"> block in the given files is not valid JSON."""
import json
import re
import sys

bad = 0
for path in sys.argv[1:]:
    with open(path, encoding="utf-8") as f:
        blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', f.read(), re.S)
    for i, block in enumerate(blocks, 1):
        try:
            json.loads(block)
            print(f"OK   {path} block {i}")
        except json.JSONDecodeError as e:
            print(f"FAIL {path} block {i}: {e}")
            bad += 1
sys.exit(1 if bad else 0)

#!/usr/bin/env python3
"""Report drift between DarrenCode Styx panel metadata and npm latest.

Offline-safe: without network it prints SKIP and exits 0 unless --strict.
"""
import json, sys, urllib.request
from pathlib import Path
root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / "styx-runtime.json").read_text())
strict = "--strict" in sys.argv
problems = []
for pkg, info in manifest["products"].items():
    try:
        with urllib.request.urlopen(f"https://registry.npmjs.org/{pkg}", timeout=10) as r:
            meta = json.load(r)
        # Highest published version wins: approving an old staged release
        # moves the npm "latest" dist-tag backwards (styx-harness 0.19.0
        # over 0.66.0, 27 Dec 2026), and the pin must never downgrade.
        def key(v):
            parts = v.split(".")
            return tuple(int(x) for x in parts) if len(parts) == 3 and all(x.isdigit() for x in parts) else (-1,)
        latest = max(meta.get("versions", {}), key=key)
        tag = meta.get("dist-tags", {}).get("latest")
        if tag != latest:
            print(f"WARN {pkg}: npm latest dist-tag is {tag}, highest published is {latest}")
    except Exception as e:
        print(f"SKIP {pkg}: npm check unavailable ({e})")
        if strict: problems.append(pkg)
        continue
    print(f"{pkg}: manifest npmLatest={info['npmLatest']} live={latest} repoMain={info.get('repoMainVersion','unknown')}")
    if latest != info["npmLatest"]:
        problems.append(f"{pkg} manifest {info['npmLatest']} != npm latest {latest}")
if problems:
    print("FAIL " + "; ".join(problems)); sys.exit(1)
print("OK Styx runtime manifest matches highest published npm version")

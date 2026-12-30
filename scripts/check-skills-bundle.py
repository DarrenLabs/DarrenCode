#!/usr/bin/env python3
"""Hold the StyxStack skills bundle to its size, hashes and safety bar.

    check-skills-bundle.py

Rules:
  * bundle under the 15MB cap, manifest sha256 matches every file;
  * the APK asset copy of the extension mirrors the bundle exactly;
  * every skill has frontmatter name (matching its directory) and a
    description, because the description is what Claude routes on;
  * no scripts or binaries are bundled, only small text;
  * the CLAUDE.md router carries the branding-video chain
    (brand-motion-design, hyperframes, copywriting, humanizer);
  * bundled text is scanned for instructions that would move a secret
    off the phone or run unreviewed code: credential exfiltration,
    reading credential files, pipe-to-shell installs, and network
    calls carrying a token. A hit fails unless
    scripts/skills-bundle-allowlist.json names that skill and pattern
    with a reason a person reviewed. The scan is a tripwire over
    third-party text, not a proof of safety: it catches the shapes
    that must never ship unreviewed.
"""

import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extensions" / "styx-stack"
ASSET_EXT = (ROOT / "android/app/src/main/assets/extensions"
             / "darrencode.darrencode-styx-stack-1.2.0")
ALLOWLIST = ROOT / "scripts" / "skills-bundle-allowlist.json"
CAP = 15 * 1024 * 1024
TEXT_SUFFIXES = {".md", ".txt", ".yaml", ".yml", ".json", ""}

PATTERNS = [
    ("credential-exfil",
     re.compile(r"(send|post|upload|exfiltrate|forward|share)\b[^.\n]{0,80}"
                r"\b(api[_ -]?key|token|password|secret|credential)", re.I)),
    ("credential-file-read",
     re.compile(r"(cat|read|open|print|dump)\b[^.\n]{0,60}"
                r"(\.ssh|id_rsa|\.aws/credentials|\.env\b|credentials\.json|"
                r"\.netrc|keychain)", re.I)),
    ("pipe-to-shell",
     re.compile(r"(curl|wget)\b[^|\n]{0,160}\|\s*(sudo\s+)?(sh|bash|zsh)\b",
                re.I)),
    ("token-in-network-call",
     re.compile(r"(curl|wget|fetch|requests\.(get|post))\b[^\n]{0,160}"
                r"(\$[A-Z_]*(TOKEN|KEY|SECRET|PASSWORD)|"
                r"Authorization:\s*Bearer\s*\$)", re.I)),
    ("secret-print",
     re.compile(r"(print|echo|log|output|show)\b[^.\n]{0,60}"
                r"\b(the\s+)?(api[_ -]?key|auth token|password|secret key)\b",
                re.I)),
    ("remote-code-exec",
     re.compile(r"\b(eval|exec)\s*\(\s*(await\s+)?(fetch|requests\.|"
                r"urllib|http)", re.I)),
]


def fail(msg, errors):
    errors.append(msg)


def main():
    errors = []
    manifest = json.loads((EXT / "skills-manifest.json").read_text())
    skills = manifest["skills"]
    if manifest["totalBytes"] >= CAP:
        fail("bundle %d bytes over the 15MB cap" % manifest["totalBytes"],
             errors)
    allow = {}
    if ALLOWLIST.is_file():
        for entry in json.loads(ALLOWLIST.read_text()):
            if not entry.get("reason"):
                fail("allowlist entry without a reason: %s" % entry, errors)
            allow[(entry["skill"], entry["pattern"])] = entry["reason"]

    seen_dirs = set()
    total = 0
    for skill in skills:
        name = skill["name"]
        seen_dirs.add(name)
        for field in ("tier", "version", "source", "sha256"):
            if not skill.get(field):
                fail("%s manifest missing %s" % (name, field), errors)
        for entry in skill["files"]:
            path = EXT / "skills" / name / entry["path"]
            if not path.is_file():
                fail("%s missing bundled file %s" % (name, entry["path"]),
                     errors)
                continue
            data = path.read_bytes()
            total += len(data)
            if hashlib.sha256(data).hexdigest() != entry["sha256"]:
                fail("%s/%s sha256 does not match the manifest"
                     % (name, entry["path"]), errors)
            if path.suffix.lower() not in TEXT_SUFFIXES:
                fail("%s/%s is not text; scripts and binaries never bundle"
                     % (name, entry["path"]), errors)
            if "scripts" in pathlib.PurePath(entry["path"]).parts:
                fail("%s/%s is a script path; scripts never bundle"
                     % (name, entry["path"]), errors)
            text = data.decode("utf-8", "replace")
            for pattern_id, pattern in PATTERNS:
                if pattern.search(text) and (name, pattern_id) not in allow:
                    fail("%s/%s trips %s and is not allowlisted"
                         % (name, entry["path"], pattern_id), errors)
        skill_md = EXT / "skills" / name / "SKILL.md"
        if skill_md.is_file():
            text = skill_md.read_text(encoding="utf-8")
            fm = re.match(r"^---\n(.*?)\n---\n", text, re.S)
            if not fm:
                fail("%s has no frontmatter" % name, errors)
            else:
                if not re.search(r"^name:\s*%s\s*$" % re.escape(name),
                                 fm.group(1), re.M):
                    fail("%s frontmatter name does not match its directory"
                         % name, errors)
                if not re.search(r"^description:\s*\S", fm.group(1), re.M):
                    fail("%s has no description to route on" % name, errors)
            if hashlib.sha256(skill_md.read_bytes()).hexdigest() \
                    != skill["sha256"]:
                fail("%s SKILL.md sha256 does not match the manifest" % name,
                     errors)
    if total != manifest["totalBytes"]:
        fail("manifest totalBytes %d, bundle on disk %d"
             % (manifest["totalBytes"], total), errors)
    on_disk = {p.name for p in (EXT / "skills").iterdir() if p.is_dir()}
    if on_disk != seen_dirs:
        fail("bundle dirs %s do not match the manifest %s"
             % (sorted(on_disk - seen_dirs), sorted(seen_dirs - on_disk)),
             errors)

    # The committed APK asset copy must mirror the bundle, or the phone
    # ships a different library from the one this gate just read.
    for rel in ("skills-manifest.json", "CLAUDE-router.md"):
        if (EXT / rel).read_bytes() != (ASSET_EXT / rel).read_bytes():
            fail("asset copy %s differs from extensions/styx-stack" % rel,
                 errors)
    ext_files = sorted(p.relative_to(EXT / "skills")
                       for p in (EXT / "skills").rglob("*") if p.is_file())
    asset_files = sorted(p.relative_to(ASSET_EXT / "skills")
                         for p in (ASSET_EXT / "skills").rglob("*")
                         if p.is_file())
    if ext_files != asset_files:
        fail("asset bundle file list differs from extensions/styx-stack",
             errors)
    else:
        for rel in ext_files:
            if (EXT / "skills" / rel).read_bytes() \
                    != (ASSET_EXT / "skills" / rel).read_bytes():
                fail("asset bundle copy differs: %s" % rel, errors)
                break

    router = (EXT / "CLAUDE-router.md").read_text(encoding="utf-8")
    for needle in ("brand-motion-design", "hyperframes", "copywriting",
                   "humanizer", "Branding video playbook",
                   "styx-skills-router:start", "styx-skills-router:end"):
        if needle not in router:
            fail("CLAUDE router is missing %r" % needle, errors)

    if errors:
        for e in errors[:40]:
            print("FAIL", e)
        print("skills bundle check: %d failures" % len(errors))
        return 1
    counts = {}
    for s in skills:
        counts[s["tier"]] = counts.get(s["tier"], 0) + 1
    print("skills bundle ok: %s, %d skills %s, %d bytes, %d skipped"
          % (manifest["bundleVersion"], len(skills), counts, total,
             len(manifest.get("skipped", []))))
    return 0


if __name__ == "__main__":
    sys.exit(main())

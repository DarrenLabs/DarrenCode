#!/usr/bin/env python3
"""Build the curated Claude skills bundle shipped with StyxStack.

    build-skills-bundle.py [--source-root DIR] [--claude-root DIR]

Sources are Darren's skill library (default ~/workspace/custom-skills,
falling back to ~/.claude/skills). Only SKILL.md plus small text
references are copied: no scripts, no binaries, no fonts, no assets.
Scripts are excluded wholesale (empty allowlist) until each one is
audited on its own; a skill that needs its scripts says so in its own
text and the agent can ask before fetching anything.

The bundle lands in extensions/styx-stack/skills/<name>/ with
skills-manifest.json and CLAUDE-router.md at the extension root, and is
mirrored into the committed APK asset copy of the extension, the same
way extension.js and media/ already are. Em/en dashes are normalised
to hyphens in the copies so the plain-punctuation gate holds; the
manifest sha256 is over the bundled copy, not the source.

A mapped skill whose source is missing is recorded in the manifest
under "skipped" and never invented.
"""

import argparse
import hashlib
import json
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extensions" / "styx-stack"
ASSET_EXT = (ROOT / "android/app/src/main/assets/extensions"
             / "darrencode.darrencode-styx-stack-1.2.0")
BUNDLE_VERSION = "2026.12.27.1"
MAX_FILE = 96 * 1024
MAX_SKILL = 640 * 1024
TEXT_SUFFIXES = {".md", ".txt", ".yaml", ".yml", ".json"}
SKIP_DIRS = {"scripts", "skills", "node_modules", ".git", "assets",
             "canvas-fonts", "fonts", "examples"}
SKIP_FILES = {"README.md", "CHANGELOG.md", ".write-lock"}

# (bundle name, tier, path under the source root)
SKILLS = [
    # Core, always on.
    ("humanizer", "core", "humanizer"),
    ("archify", "core", "archify"),
    ("product-retention-ux", "core", "product-retention-ux"),
    ("auto-skill-router", "core", "auto-skill-router"),
    ("coding", "core", "coding"),
    ("karpathy-guidelines", "core", "karpathy-guidelines"),
    ("security-audit", "core", "security-audit-skill"),
    ("real-surface-proof", "core", "real_surface_proof"),
    ("publication-checklist", "core", "publication-checklist"),
    ("styxstack", "core", None),  # this repo's own skill, kept in place
    # Creative and video.
    ("hyperframes", "creative", "hyperframes/hyperframes"),
    ("hyperframes-core", "creative", "hyperframes/hyperframes-core"),
    ("hyperframes-cli", "creative", "hyperframes/hyperframes-cli"),
    ("hyperframes-registry", "creative", "hyperframes/hyperframes-registry"),
    ("hyperframes-creative", "creative", "hyperframes/hyperframes-creative"),
    ("hyperframes-animation", "creative", "hyperframes/hyperframes-animation"),
    ("media-use", "creative", "hyperframes/media-use"),
    ("embedded-captions", "creative", "hyperframes/embedded-captions"),
    ("slideshow", "creative", "hyperframes/slideshow"),
    ("motion-graphics", "creative", "hyperframes/motion-graphics"),
    ("product-launch-video", "creative", "hyperframes/product-launch-video"),
    ("remotion-best-practices", "creative",
     "remotion-dev_claude-code-plugin-remotion-best-practices"),
    ("remotion-create", "creative",
     "remotion-dev_claude-code-plugin-remotion-create"),
    ("remotion-render", "creative",
     "remotion-dev_claude-code-plugin-remotion-render"),
    ("remotion-captions", "creative",
     "remotion-dev_claude-code-plugin-remotion-captions"),
    ("remotion-markup", "creative",
     "remotion-dev_claude-code-plugin-remotion-markup"),
    ("brag-launch-video", "creative", "brag-launch-video"),
    ("darrenlabs-pure-code-shorts", "creative", "darrenlabs-pure-code-shorts"),
    ("motion-autopilot", "creative", "motion-autopilot"),
    ("opus-motion-studio", "creative", "opus-motion-studio"),
    ("brand-motion-design", "creative",
     "ouerf-man_brand-motion-design-skill-brand-motion-design-brand-motion-design"),
    ("product-launch-motion", "creative",
     "ouerf-man_product-launch-motion-skill-skill-product-launch-motion"),
    ("canvas-design", "creative", "canvas-design"),
    ("frontend-design-official", "creative", "frontend-design-official"),
    ("apple-design", "creative", "apple-design"),
    ("taste-skill", "creative", "taste-skill"),
    ("ui-ux-pro-max", "creative", "ui-ux-pro-max"),
    ("app-store-screenshots", "creative", "app-store-screenshots"),
    ("natural-storyteller", "creative", "natural-storyteller"),
    # marketingskills copy/brand/social subset (12 of the full set).
    ("copywriting", "creative", "marketingskills/copywriting"),
    ("copy-editing", "creative", "marketingskills/copy-editing"),
    ("content-strategy", "creative", "marketingskills/content-strategy"),
    ("social", "creative", "marketingskills/social"),
    ("product-marketing", "creative", "marketingskills/product-marketing"),
    ("launch", "creative", "marketingskills/launch"),
    ("ad-creative", "creative", "marketingskills/ad-creative"),
    ("emails", "creative", "marketingskills/emails"),
    ("cold-email", "creative", "marketingskills/cold-email"),
    ("cro", "creative", "marketingskills/cro"),
    ("aso", "creative", "marketingskills/aso"),
    ("video", "creative", "marketingskills/video"),
    # Engineering.
    ("expo-overview", "engineering", "expo-skills/expo-overview"),
    ("expo-router", "engineering", "expo-skills/expo-router"),
    ("expo-ui", "engineering", "expo-skills/expo-ui"),
    ("expo-native-ui", "engineering", "expo-skills/expo-native-ui"),
    ("expo-data-fetching", "engineering", "expo-skills/expo-data-fetching"),
    ("expo-design-system", "engineering", "expo-skills/expo-design-system"),
    ("eas-update", "engineering", "expo-skills/eas-update"),
    ("eas-app-stores", "engineering", "expo-skills/eas-app-stores"),
    ("deploy-to-vercel", "engineering", "vercel-agent-skills/deploy-to-vercel"),
    ("react-best-practices", "engineering",
     "vercel-agent-skills/react-best-practices"),
    ("composition-patterns", "engineering",
     "vercel-agent-skills/composition-patterns"),
    ("web-design-guidelines", "engineering",
     "vercel-agent-skills/web-design-guidelines"),
    ("react-native-skills", "engineering",
     "vercel-agent-skills/react-native-skills"),
    ("embedded-engineering", "engineering", "embedded-engineering"),
    ("ml-data-engineering", "engineering", "ml-data-engineering"),
    ("supabase", "engineering", "supabase-agent-skills/supabase"),
    ("supabase-postgres-best-practices", "engineering",
     "supabase-agent-skills/supabase-postgres-best-practices"),
    ("dembrandt-ux", "engineering", "dembrandt-ux"),
    ("dembrandt-tokens", "engineering", "dembrandt-tokens"),
    ("diagram-design", "engineering", "diagram-design"),
]

ROUTER = """<!-- styx-skills-router:start -->
## Skills routing (StyxStack bundle)

Skills live in `~/.claude/skills/<name>/SKILL.md`. Pick by the
frontmatter description, load the body only when the task matches, and
name the skills you applied. Bundle manifest:
`~/.claude/skills/.styx-bundle.json`. Update from the StyxStack panel
("Update skills") or the command "StyxStack: Update Claude Skills".
The bundle is text only: no skill scripts are installed, so if a skill
names a script, say it is not bundled instead of fetching it silently.

| Task | Skills, in order |
| --- | --- |
| Any copy, post, email, landing text | copywriting, then humanizer |
| Branding video, launch video, product film | brand-motion-design, hyperframes, hyperframes-core, copywriting, humanizer |
| Shorts and reels | darrenlabs-pure-code-shorts or brag-launch-video, embedded-captions |
| Motion graphics and animation | motion-autopilot, opus-motion-studio, hyperframes-animation |
| Remotion work | remotion-best-practices, remotion-create, remotion-render |
| UI, screens, product builds | product-retention-ux, frontend-design-official, apple-design, ui-ux-pro-max |
| Diagrams and architecture | archify, diagram-design |
| Code changes | karpathy-guidelines, coding, real-surface-proof |
| Security review | security-audit |
| Publishing anything public | publication-checklist, humanizer |
| Expo and React Native | expo-overview, expo-router, expo-ui, react-native-skills |
| Web deploy and React | deploy-to-vercel, react-best-practices, web-design-guidelines |
| Supabase and Postgres | supabase, supabase-postgres-best-practices |
| Choosing among skills | auto-skill-router |

### Branding video playbook

"Branding video for X" runs this chain, each step named out loud:
brand-motion-design for the motion language, hyperframes plus
hyperframes-core for the HTML composition, copywriting for the words,
humanizer for the final pass. Brief first (brand voice, audience, one
message), then a storyboard Darren can approve, then the composition,
render to MP4 with the bundled ffmpeg, captions through
embedded-captions, proof frames shown before anything is called done,
and Darren's verdict before posting. Nothing posts on an internal
grade alone.
<!-- styx-skills-router:end -->
"""


def normalise(text):
    text = (text.replace("\r\n", "\n")
            .replace(chr(0x2014), "-").replace(chr(0x2013), "-")
            .replace(chr(0x2015), "-"))
    # A lone table header row with no separator under it renders as
    # plain text on GitHub and fails the markdown-tables gate; give
    # it the separator its column count asks for.
    lines = text.split("\n")
    out = []
    for i, line in enumerate(lines):
        out.append(line)
        stripped = line.strip()
        if stripped.startswith("|") and stripped.endswith("|"):
            prev = lines[i - 1].strip() if i else ""
            nxt = lines[i + 1].strip() if i + 1 < len(lines) else ""
            if not prev.startswith("|") and not nxt.startswith("|"):
                cols = stripped.count("|") - 1
                out.append("|" + " --- |" * cols)
    return "\n".join(out)


def frontmatter(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    fields = {}
    if m:
        for line in m.group(1).split("\n"):
            kv = re.match(r"^([A-Za-z_-]+):\s*(.+)$", line)
            if kv:
                fields[kv.group(1)] = kv.group(2).strip().strip("\"'")
    return fields


def align_name(text, name):
    """Frontmatter name must equal the directory Claude loads it from."""
    if re.match(r"^---\n", text):
        if re.search(r"^name:\s*.+$", text, re.M):
            return re.sub(r"^name:\s*.+$", "name: " + name, text, count=1,
                          flags=re.M)
        return text.replace("---\n", "---\nname: " + name + "\n", 1)
    return "---\nname: %s\ndescription: %s skill from the StyxStack bundle.\n---\n\n%s" % (
        name, name, text)


def collect(src):
    """(relative path, text) for SKILL.md plus small text references."""
    out = []
    total = 0
    for path in sorted(src.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(src)
        if any(part in SKIP_DIRS for part in rel.parts[:-1]):
            continue
        if rel.name in SKIP_FILES and rel.name != "SKILL.md":
            continue
        if rel.name.startswith("README") and len(rel.parts) == 1:
            continue
        if path.suffix.lower() not in TEXT_SUFFIXES and not (
                rel.name.upper().startswith(("LICENSE", "LICENCE"))
                and path.suffix == ""):
            continue
        if path.stat().st_size > MAX_FILE:
            continue
        try:
            text = normalise(path.read_text(encoding="utf-8"))
        except (UnicodeDecodeError, OSError):
            continue
        if total + len(text.encode()) > MAX_SKILL and rel.name != "SKILL.md":
            continue
        total += len(text.encode())
        out.append((rel, text))
    out.sort(key=lambda item: (item[0].name != "SKILL.md", str(item[0])))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source-root",
                    default=str(pathlib.Path.home() / "workspace/custom-skills"))
    ap.add_argument("--claude-root",
                    default=str(pathlib.Path.home() / ".claude/skills"))
    args = ap.parse_args()
    source_root = pathlib.Path(args.source_root)
    claude_root = pathlib.Path(args.claude_root)

    bundle_dir = EXT / "skills"
    manifest_skills = []
    skipped = []
    total_bytes = 0
    for name, tier, rel in SKILLS:
        if rel is None:
            src = bundle_dir / name
            source = "extensions/styx-stack/skills/" + name
            if not (src / "SKILL.md").is_file():
                skipped.append({"name": name, "tier": tier,
                                "reason": "repo skill missing"})
                continue
            files = collect(src)
        else:
            src = source_root / rel
            source = "custom-skills/" + rel
            if not (src / "SKILL.md").is_file():
                alt = claude_root / name
                if (alt / "SKILL.md").is_file():
                    src, source = alt, "~/.claude/skills/" + name
                else:
                    skipped.append({"name": name, "tier": tier,
                                    "reason": "source not found: " + rel})
                    continue
            files = collect(src)
        if not any(r.name == "SKILL.md" and len(r.parts) == 1
                   for r, _ in files):
            skipped.append({"name": name, "tier": tier,
                            "reason": "no top-level SKILL.md at " + source})
            continue
        dest = bundle_dir / name
        if rel is not None and dest.exists():
            shutil.rmtree(dest)
        file_entries = []
        skill_bytes = 0
        version = BUNDLE_VERSION
        for rel_path, text in files:
            if rel_path.name == "SKILL.md" and len(rel_path.parts) == 1:
                text = align_name(text, name)
                version = frontmatter(text).get("version", BUNDLE_VERSION)
            data = text.encode()
            target = dest / rel_path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            skill_bytes += len(data)
            file_entries.append({
                "path": str(rel_path),
                "sha256": hashlib.sha256(data).hexdigest(),
                "bytes": len(data),
            })
        total_bytes += skill_bytes
        manifest_skills.append({
            "name": name, "tier": tier, "version": version,
            "source": source,
            "sha256": next(f["sha256"] for f in file_entries
                           if f["path"] == "SKILL.md"),
            "bytes": skill_bytes, "files": file_entries,
        })

    # Drop bundle dirs no longer mapped, so a removed pick leaves.
    keep = {s["name"] for s in manifest_skills}
    for child in bundle_dir.iterdir():
        if child.is_dir() and child.name not in keep:
            shutil.rmtree(child)

    manifest = {
        "bundleVersion": BUNDLE_VERSION,
        "generatedBy": "scripts/build-skills-bundle.py",
        "scriptsPolicy": "excluded: no skill scripts are bundled or installed",
        "totalBytes": total_bytes,
        "skills": manifest_skills,
        "skipped": skipped,
    }
    text = json.dumps(manifest, indent=2) + "\n"
    (EXT / "skills-manifest.json").write_text(text, encoding="utf-8")
    (EXT / "CLAUDE-router.md").write_text(ROUTER, encoding="utf-8")

    # Mirror into the committed APK asset copy of the extension.
    if ASSET_EXT.is_dir():
        asset_skills = ASSET_EXT / "skills"
        if asset_skills.exists():
            shutil.rmtree(asset_skills)
        shutil.copytree(bundle_dir, asset_skills)
        (ASSET_EXT / "skills-manifest.json").write_text(text, encoding="utf-8")
        (ASSET_EXT / "CLAUDE-router.md").write_text(ROUTER, encoding="utf-8")

    counts = {}
    for s in manifest_skills:
        counts[s["tier"]] = counts.get(s["tier"], 0) + 1
    print("bundle %s: %d skills %s, %d bytes, %d skipped"
          % (BUNDLE_VERSION, len(manifest_skills), counts,
             total_bytes, len(skipped)))
    for s in skipped:
        print("  skipped", s["name"], "-", s["reason"])
    if total_bytes >= 15 * 1024 * 1024:
        print("FAIL bundle over the 15MB cap", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

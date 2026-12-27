# StyxStack

Hub extension for the Styx stack inside DarrenCode. Live health for Router, Room, Harness, and Skills, one-tap launch into each panel, and a SKILL.md so agents can invoke the whole stack as one skill.

It also carries the curated Claude skills bundle (skills/ plus skills-manifest.json, built by scripts/build-skills-bundle.py): on activation it seeds ~/.claude/skills and merges the CLAUDE.md routing table, and the panel's Update skills button swaps in a newer bundle atomically with backup and rollback, offline from the bundled copy when there is no network.

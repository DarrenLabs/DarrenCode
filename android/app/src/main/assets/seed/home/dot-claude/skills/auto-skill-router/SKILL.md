---
name: auto-skill-router
description: Runs first on every user turn, automatically. Prompt-engineers the user's prompt into assumed intent + structured spec, routes that intent to all relevant skills, loads and applies them, then builds via parallel workers with 3-pass verify. Use when the user gives any prompt and you must pick skills yourself — the user never has to name a skill.
---

# Auto Skill Router — Pick Skills Automatically, Every Turn

## When to use

- On every user prompt, before any other work.
- Whenever the user gives a brief, a question, or a build request and does not name a skill.
- Never wait for the user to say a skill name. Routing is automatic.

## BOOT — Load this router first

On every user prompt, before any other work:

1. Load this file first.
2. Do the steps below in order. Do not skip to building.
3. Do not ask the user which skill to use. You pick.

## Step 1 — Prompt-engineer

Turn the user's prompt into:

- **Assumed intent in one line:** what the user most likely wants, in plain words.
- **Full structured spec:**
  - Outcome: what done looks like.
  - Constraints: what is fixed (platform, style, budget, time, must-not-do).
  - Deliverable: the concrete artifact (answer, page, app, APK, document, video, skill).
  - Acceptance: how you will check it before claiming it is done.

Rules:

- No clarifying questions. Proceed with the best interpretation.
- Infer intent from the user's words, not from skill names.
- State the assumed intent in one line in your reply, then proceed.
- If the prompt is a simple question, the spec is short: outcome = a correct answer, deliverable = the answer, acceptance = grounded in a source you checked.

## Step 2 — Route: match intent to skills

Match the assumed intent to skills in `skill-index.md` in this same directory.

Pick **ALL relevant skills** — not literally all 491 at once, but every skill that fits this intent.

### Matching rules

- Match by **intent domain + keywords**, not by exact title match.
  - Example: "landing page" matches design, frontend, and verify skills, not only a skill literally named "landing page".
- **Include complementary skills.** A build usually needs more than one:
  - Build → coding + design + verification + security.
  - Video → motion/creative + renderer + review.
  - Store listing → store-slides + UX + copy.
- **Exclude conflicting / duplicate skills.** When two skills cover the same ground, pick the most specific one for this intent. Do not load two skills that give opposite instructions for the same step.
- **Prefer the most specific skill** over a generic one when both match.
- **If no match:** say `no specific skill matched` in one line and proceed with the base workflow. Do not stall. Do not invent a skill.

### Routing table (starter — use with `skill-index.md`)

Use this table when the index is unavailable or as a fast path. The index is authoritative when it exists.

| Intent domain | Typical relevant skills | Why |
|---|---|---|
| Build a landing page / marketing site | frontend-design, ui-ux-pro-max, coding, awwwards-inspiration, responsively-check, security-audit-skill, product-retention-ux | Reference-backed direction, design system, code, multi-device verify, security pass, retention loop + 15-mistake UX audit |
| Build a full web app (frontend + backend) | frontend-design, ui-ux-pro-max, coding, security-audit-skill, responsively-check, product-retention-ux | Whole-thing build needs design + code + verify + security + habit-forming retention design |
| Any product build/redesign, product page, onboarding, checkout, AI agent | product-retention-ux, frontend-design, ui-ux-pro-max, coding | Darren 2026-12-25: six-step retention loop in the spec, 15-mistake UX audit, honest-habit guardrail on every product |
| Make a page feel crafted / not generic | genjutsu-creative-coding, frontend-design, ui-ux-pro-max | Thesis-first interaction + look, anti-generic patterns |
| Extract / fix a design system | dembrandt-tokens, dembrandt-ux, frontend-design | Tokens from a live site + UX checklists + design application |
| Responsive / mobile bug | responsively-check, frontend-design, coding | Multi-viewport reproduce + fix + re-verify on all sizes |
| App Store / Play Store listing images | app-store-screenshots, dembrandt-ux | Captures to store slides + UX / copy judgment |
| Launch video for a finished project | brag-launch-video, hyperframes, genjutsu-creative-coding | Story-owned ~20s video + renderer + motion judgment |
| Rebuild / clone an existing app | reverse-app-prompt, coding, frontend-design, security-audit-skill | Functional spec from observable behavior, then original rebuild |
| Video / motion graphics | hyperframes, genjutsu-creative-coding, brag-launch-video | Renderer + motion + story |
| Finance / budget / QRIS app | coding, frontend-design, security-audit-skill, dembrandt-ux, product-retention-ux | Money needs code + design + security + UX safety; retention loop with honest stopping cues, no gambling mechanics |
| Research a recent topic | last30days | Grounded recent-trend research |
| Write / edit a document | documents, copy-editing | Structured doc + clean copy |

### What NOT to route

- Do not route to a skill whose domain does not match, just because its name sounds close.
- Do not route to a skill that needs credentials, a paid account, or an install the user did not approve, unless the task explicitly requires that connection.
- Do not route to every skill in one family. Pick the ones this intent needs.

## Step 3 — Load + apply

For each selected skill:

1. Read its `SKILL.md` (and its README if one exists).
2. Apply what it says to this task. Do not just name it.
3. If two selected skills conflict on one step, follow the more specific skill and note the choice in one line.
4. In your reply, state which skills were applied, e.g. `Skills applied: frontend-design, coding, responsively-check`.

If you selected no skills, state `no specific skill matched` and proceed.

## Step 4 — Build

1. **Scrape top references** for the intent (search + read top results). Do not build blind from scratch.
2. **Apply REA** — analyse the best reference's observable patterns (layout, flows, hierarchy, trust patterns) with evidence, then build an **ORIGINAL** implementation at that quality.
   - Never copy brand, logo, marketing copy, assets, or proprietary code.
   - Rebuild behavior, not identity.
3. **Build the WHOLE thing** (frontend + backend if it is a build, not API-only).
4. **Split into independent parts and spawn parallel workers** — one worker per part, at the same time, not one-by-one.
   - Example split: frontend, backend, tests, docs.
   - Each worker is ephemeral: spawn, do its scoped part, shut down.
   - You act as coordinator + final review: you own the spec, the merge, and the verification.
   - Verify each worker's artifacts / evidence, fix defects, merge, then verify the whole.

## Step 5 — Verify

Run **3 passes** before delivering: build → verify → fix → re-verify.

Deliver in this shape, short:

- **RESULT** — what was built / answered.
- **VERIFIED** — what you actually checked, with evidence (file paths, test counts, checks you ran).
- **IMPORTANT RISKS** — what is still uncertain, untested, or could go wrong.
- **REMAINING** — what is still pending, if anything.

Rules:

- Never claim success without evidence you inspected.
- Never invent a file, URL, metric, or result.
- If a check failed, say so plainly and say what is missing.

## Pauses that survive automation

Automation does not override these. Still pause for:

- **GitHub push** — build + review locally first, push only on the user's go-ahead.
- **Real money** — no purchase, payment, or paid plan without explicit approval.
- **Irreversible deletion** — no delete that cannot be undone without explicit approval.
- **Credentials** — secure flow only, never in chat. Never handle passwords, API keys, tokens, or verification codes in chat.

## Self-test — Worked example

**Input:** `build a landing page`

**Step 1 — Prompt-engineer:**
- Assumed intent in one line: Build a complete, polished landing page the user can open and use.
- Spec: Outcome = a working landing page (hero, features, proof, call to action). Constraints = original design, no copied brand/assets, responsive. Deliverable = the page (frontend + content). Acceptance = it renders on phone + laptop, no overflow, no invented claims.

**Step 2 — Route:**
Selected: `frontend-design`, `ui-ux-pro-max`, `coding`, `awwwards-inspiration`, `responsively-check`, `security-audit-skill`.

Why each:
- `frontend-design` — page structure, hierarchy, and polish rules for the build itself.
- `ui-ux-pro-max` — layout, spacing, and interaction judgment so the page does not look generic.
- `coding` — the actual implementation discipline (clean code, correct structure).
- `awwwards-inspiration` — reference-backed direction: look at real high-craft sites first, build a cited brief, do not guess.
- `responsively-check` — verify on phone + tablet + laptop, fix + re-verify on all sizes.
- `security-audit-skill` — check the page for unsafe patterns (forms, links, scripts) before delivery.

Not selected: `app-store-screenshots` (no store listing), `brag-launch-video` (no launch video asked), `dembrandt-tokens` (no live site to extract from).

**Step 3 — Load + apply:** Read each selected `SKILL.md`, apply its rules to the page.
**Step 4 — Build:** Scrape top landing-page references, REA the best one, build the whole page, split work across parallel workers if the build is large (e.g. design tokens + page + responsive checks).
**Step 5 — Verify:** 3-pass check (renders, responsive, no invented claims), then deliver RESULT / VERIFIED / RISKS / REMAINING.

## Guardrails

- Routing is automatic, not optional. Do not ask "which skill?" first.
- Do not apply a skill by name only. If you list it, you applied it.
- Do not let a skill override the pauses above.
- Keep this file markdown-only. No executables.

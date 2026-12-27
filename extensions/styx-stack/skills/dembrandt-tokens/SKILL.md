---
name: dembrandt-tokens
description: Extract a design system from a live site you own or have permission for into portable design tokens - colors, typography, spacing, borders, shadows, motion, components, breakpoints - and export as W3C tokens, DESIGN.md, Tailwind theme, shadcn theme, or HTML report. Includes before/after drift comparison, CI gate, and WCAG contrast checks on real DOM pairs.
---

# Dembrandt Tokens - Extract a Design System into Tokens

## When to use

- You have a live site and want its real design system written down as tokens, so new pages stay consistent.
- A redesign or handoff needs a single source of truth.
- You suspect the live site has drifted from the documented system and want to catch it.

## Permission rule (hard)

Only extract from a site you own or have explicit permission for.

- Do NOT extract tokens from a third-party site to reproduce its brand identity.
- Do NOT copy a third-party site's palette, type, or components as your own system.
- If permission is unclear, stop and ask. This skill is for your own sites, client sites you are authorized for, and open demo sites you control.

## Workflow

### 1. Define the scope

Record:

- **Site + URL(s):** which pages to extract from (home + at least one content page + one form/modal page is a good minimum).
- **What to extract:** colors, typography, spacing, borders, shadows, motion, components, breakpoints - or a subset. State the subset up front.
- **What NOT to extract:** e.g. brand logo, photography, marketing copy - never part of tokens.

### 2. Extract with evidence

For each category, record the observed value AND where you saw it (page + selector / component + date). A token without evidence is a guess.

#### Colors

- For each color: functional name (e.g. `background`, `surface`, `text-primary`, `text-muted`, `accent`, `border`, `success`, `error`), observed value, and one real usage example.
- Do not invent semantic names that do not match usage. If a color is used for both borders and muted text, say so.
- Check dark / light variants separately if the site has both.

#### Typography

- Font stacks actually used (generic family + observed stack), sizes, weights, line-heights, letter-spacing for: display, headings (H1-H3 minimum), body, small / caption, labels / buttons.
- Note where the scale breaks (e.g. "H1 is 48px on home but 36px on article pages") - that is drift, not a second scale.

#### Spacing

- The spacing values actually used (e.g. 4, 8, 12, 16, 24, 32, 48, 64). Record the most common values and the outliers.
- Section spacing vs component spacing, separately.

#### Borders, radii, shadows

- Border widths + colors, radius values per component type, shadow values per elevation (card, dropdown, modal).
- If shadows are inconsistent, list each variant - do not collapse them into one "shadow".

#### Motion

- Only motion you actually observed: transition durations, easing feel, what animates on hover / open / scroll. If none observed, write "none observed".

#### Components

- For each recurring component (button, input, card, badge, nav, modal, table, tabs): variants, states (default, hover, focus, disabled, error), and the tokens each state uses.
- Keep component notes short: variant + states + tokens. Full behavior belongs in a component doc, not in tokens.

#### Breakpoints

- The widths where layout actually changes (observed, not assumed). Record what changes at each breakpoint (nav collapses, grid columns change, type steps down).

### 3. Export (pick the format(s) the project needs)

Export the same token set to one or more formats. Do not hand-edit values between formats - generate them from one token list.

- **W3C design tokens (JSON):** one file, groups by category (color, typography, spacing, border, shadow, motion, breakpoint). Values only, no brand copy.
- **DESIGN.md:** human-readable doc - token tables + usage rules + do / do not.
- **Tailwind theme:** theme extension mapping tokens to Tailwind theme keys.
- **shadcn theme:** CSS variables mapping tokens to shadcn-style variables.
- **HTML report:** a single-page visual report showing swatches, type samples, spacing, and component examples rendered from the tokens.

State which format is canonical (usually W3C JSON) and treat the others as generated views.

### 4. Compare before / after to catch drift

When re-extracting after changes:

1. Extract fresh tokens from the live site (same pages, same method).
2. Diff against the previous token set.
3. Classify each diff:
   - **Intentional:** matches an approved change - update the canonical tokens.
   - **Drift:** an unapproved one-off (e.g. a new button color on one page) - fix the site, not the tokens.
   - **Ambiguous:** needs a decision - list it, do not silently accept it.
4. Report: tokens added / changed / removed + drift items + decisions needed.

### 5. CI gate (fail on drift)

Add a check that fails the build when tokens drift:

- The check re-extracts (or loads the generated tokens) and compares against the canonical token file.
- Any unexpected diff fails the gate with a readable list of diffs.
- The gate passes only when: no diffs, or all diffs are approved and the canonical file is updated in the same change.
- Do not make the gate auto-accept diffs. A human approves token changes.

Keep the gate script out of this skill (markdown-only). Describe the gate in the project README: what it compares, what fails, how to approve.

### 6. WCAG contrast on real DOM pairs

Check contrast on pairs that actually occur in the DOM - not on abstract swatches.

- For each text/background pair that appears in the live DOM (e.g. body text on background, button text on accent, muted text on surface): record foreground, background, ratio, and pass/fail against WCAG AA (4.5:1 for normal text, 3:1 for large text / UI components).
- Test the real pair, including hover / disabled states where they carry meaning.
- If a pair fails, report it as a defect with the exact pair + ratio + where it appears. Do not average ratios or test a pair that never renders.

## Guardrails

- Never reproduce a third-party brand identity. Tokens from your own site are for your own consistency, not for cloning someone else.
- Never invent values. Every token needs evidence (page + location + date).
- Never collapse distinct values into one "clean" token without noting the collapse and getting approval.
- Never store secrets, credentials, or internal URLs in token files.
- Keep brand assets (logos, photos, copy) out of token exports.

## Output checklist

- [ ] Scope + permission recorded
- [ ] Tokens per category with evidence (page + location + date)
- [ ] Export(s) generated from one token list; canonical format named
- [ ] Before/after diff classified (intentional / drift / ambiguous)
- [ ] CI gate described (what fails, how to approve)
- [ ] WCAG contrast checked on real DOM pairs, failures listed
- [ ] No third-party brand identity reproduced

---
name: app-store-screenshots
description: Turn real app captures into store marketing slides in an editable editor — connected canvas where elements can span screens plus isolated mode, sidebar + inspector + theme picker + style comparison + scene tuning. Save deck as git-trackable JSON; export exact PNG bundles at store sizes for iPhone/iPad/Watch/TV/Mac/Android + locales + RTL. Never stretch or crop a capture from another display.
---

# App Store Screenshots — Captures to Store Slides

## When to use

- Preparing App Store / Play Store listing screenshots for a new release or refresh.
- Turning real app captures into polished marketing slides without rebuilding the app UI in a design tool.
- Producing the same deck in multiple locales, themes, or device sizes.

## Core pattern

Real captures + editable slide editor + exact-size export.

- Captures stay honest: they show the real app.
- The editor adds marketing framing (backgrounds, headlines, device frames, badges) around the captures.
- Export is exact: each store size gets its own correctly-sized PNG — never a stretched or re-cropped capture from another size.

## Inputs (before you start)

Record:

- **App + version:** what build the captures come from.
- **Captures:** real screenshots from the app, one per slide idea, at the highest resolution available. Note device + locale + theme (light/dark) for each.
- **Slides plan:** 4–8 slides, each with one message (e.g. "Track in one tap", "See progress weekly"). One message per slide.
- **Stores + locales:** which stores (iOS / Android / both) and which locales to export. Default: the primary locale first; add locales only when translations are ready.
- **Brand constraints:** colors, fonts, and copy rules the slides must follow. No invented brand assets.

Do not use mockups, prototypes, or competitor captures as if they were real app screenshots.

## Editor model

Think of the editor as three layers:

### 1. Connected canvas

- A single canvas holds all slides in order.
- Elements can span across screens (e.g. a background band or headline that continues from slide 1 to slide 2).
- Moving a spanning element updates every slide it touches — check all affected slides after any span edit.
- Use spanning elements sparingly: backgrounds, dividers, progress indicators. Do not span body copy.

### 2. Isolated mode

- Edit one slide alone, without affecting the others.
- Use isolated mode for: per-slide headline, per-slide capture placement, per-slide badges / callouts.
- Switch back to canvas mode to check continuity (does the sequence read as a story?).

### 3. Panels

- **Sidebar:** slide list + slide order + slide templates. Reorder slides here; the story order is the sidebar order.
- **Inspector:** selected element's properties — position, size, text, color, opacity, layer order. Every change here is explicit; no hidden auto-layout surprises.
- **Theme picker:** named themes (e.g. light, dark, accent). Switching theme updates themed properties across the deck; per-slide overrides stay as overrides and are listed after a theme switch.
- **Style comparison:** view two style variants side by side (e.g. Theme A vs Theme B, or headline option 1 vs 2) and pick one. Record the decision + reason.
- **Scene tuning:** per-slide background, device frame, capture crop/position, headline placement, spacing. Tune one slide at a time; then check the whole sequence.

## Slide-building workflow

### 1. Plan the story (before touching the editor)

Write one line per slide: message + capture + headline draft.

Example:

| Slide | Message | Capture | Headline draft |
|---|---|---|---|
| 1 | What the app does | Home, empty state | "Your money, at a glance" |
| 2 | Core action | Scan / add flow | "Add in seconds" |
| 3 | Payoff | Insights chart | "See where it goes" |

Keep headlines short, honest, and specific. No superlatives the app cannot prove.

### 2. Place captures first

- Place the real capture for each slide before adding decoration.
- The capture is the hero. Do not shrink it to make room for decoration.
- If a capture looks wrong (wrong data, test account name, debug banner), retake it from the app — do not patch it in the editor.

### 3. Add framing

- Background (theme color / subtle texture), headline, subline (optional), small badge / footnote if needed.
- Keep framing consistent across slides (same headline position, same frame style) unless a slide deliberately breaks the pattern for emphasis — and then note why.

### 4. Compare + tune

- Use style comparison for any slide with two plausible directions. Pick one, record why.
- Tune scenes: check alignment, spacing, readability at small size (store thumbnails are small — headlines must read at thumbnail size).
- Read the whole sequence as a first-time viewer: does slide 1 → last tell a story without the app installed?

### 5. Save the deck as JSON

Save the entire deck (slides, elements, themes, captures references, locales) as one JSON file.

- JSON is the source of truth. It must be git-trackable: deterministic ordering, no timestamps or random IDs that churn on every save.
- Captures are referenced by path + checksum, not embedded as blobs, so diffs stay readable.
- Commit message names the app version + what changed (e.g. "screenshots: v2.1, slide 3 headline").

## Export — exact PNG bundles

Export is per store, per device family, per locale. Never reuse one size for another.

### Device families (export each separately)

- iPhone, iPad, Apple Watch, Apple TV, Mac, Android (phone + tablet as needed).

For each family, export at the store's required pixel size for that family. If you do not know the required size, look it up in the store's current docs and record the source + date — do not guess.

### Rules

- **Never stretch** a capture to fill a different size. If the aspect ratio differs, re-capture from the app at the right size, or letterbox with the theme background — and note which you did.
- **Never crop** a capture from another display to fake a size. A phone capture cropped to look like a tablet capture is a fake.
- **RTL locales:** mirror layout for RTL languages; do not just translate text and keep LTR layout. Check headline, badge, and navigation direction per slide.
- **Locales:** each locale gets its own export bundle with translated copy + captures retaken in that locale where the UI text differs. Do not ship English captures inside a translated slide set.
- **Naming:** deterministic file names: `{app}-{store}-{device}-{locale}-slide{n}.png`.

### Export checklist (per bundle)

- [ ] Correct pixel size for that store + device family (verified against current docs).
- [ ] Capture is real, from the right device family, right locale, right theme.
- [ ] Headline readable at thumbnail size.
- [ ] No stretched / cropped-from-another-display captures.
- [ ] RTL layout mirrored where applicable.
- [ ] File names follow the naming rule.
- [ ] Deck JSON committed; export bundle listed with app version.

## Guardrails

- Never present a mockup, prototype, or edited screenshot as a real app capture.
- Never stretch or crop a capture from another display to fake a store size.
- Never ship a locale bundle with untranslated UI captures unless the UI is genuinely language-independent and you state that.
- No competitor captures, no copied store copy, no brand assets you do not own.
- No secrets in deck JSON (no API keys, no internal URLs, no real user data in captures — use test data).

## Output

- Deck JSON path + commit.
- Export bundles: one folder per store / device / locale, with a manifest listing files + sizes + app version.
- Story note: one paragraph on what the sequence communicates, and any slides deliberately left out.

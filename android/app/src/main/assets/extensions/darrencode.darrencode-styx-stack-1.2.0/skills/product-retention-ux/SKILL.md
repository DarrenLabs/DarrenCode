---
name: product-retention-ux
description: Habit-forming product design plus senior UX redesign checks for any Darren product build or redesign: app, website, landing or product page, onboarding, checkout, dashboard, AI agent, or store listing. Apply the six-step retention loop (itch, lazy thumb, paved path, variable reward, no dead ends, piggy bank) and the 15-mistake product-page audit before calling a product done. Learned 25 Dec 2026 from two videos Darren supplied.
---

# Product Retention + UX Redesign

Darren's standing order (25 Dec 2026): learn these two videos and implement
them in any product he builds.

Sources (original synthesis below, no transcript copied):
- App Breakdown, "Como disenar una app TAN adictiva que la gente no pueda
  dejar de usarla" https://youtu.be/NHIq3HnokOI
  Chapters: the itch 0:53, lazy thumb 3:36, paved path 5:52, slot machine
  8:18, bottomless well 10:26, piggy bank 12:48.
- uxpeak, "This UI/UX Redesign Will Teach You More Than 100 Tutorials
  Combined" https://youtu.be/GGg61sdEjeI
  A 15-mistake redesign of a mobile e-commerce product page.

## The line we do not cross

Build habits around a goal the user chose for themselves (save money, eat
well, learn, ship code). Never trap attention for its own sake: no fake
scarcity, no invented rewards or metrics, no hostage data, no gambling
mechanics in money or health products, and keep a clear, honest exit.
Test: would the user thank us for this habit in a year? If not, redesign it.
For finance, health, and learning, a stopping cue is a feature, not a leak.

## Part 1: The six-step retention loop

Write these six answers into the product spec before building screens.
If an answer is blank, the product is not ready to build.

### 1. The itch (internal trigger)
- Name the feeling that opens the app, not the feature: bored, anxious
  about spending, "what do I eat today", stuck on a bug, falling behind.
- External triggers (notifications, badges) only bootstrap the habit.
  The goal is the feeling itself becoming the notification.
- Notification copy speaks to the feeling and arrives when the feeling
  actually happens (commute, mealtime, before paying), never corporate
  "we miss you" filler. Respect caps and quiet hours.
- Failure mode: a good app nobody associates with a feeling gets forgotten
  by day three.

### 2. The lazy thumb (one-tap core action)
- Motivation rises and falls all day and cannot be controlled (BJ Fogg).
  Ease can. Design the core action to work at low motivation.
- Count the taps/steps to the core value. Cut to one where possible:
  photo instead of a form, swipe instead of a menu, one big button.
- The primary action is the biggest element on screen, in thumb reach at
  the bottom on mobile. Half of users hold the phone one-handed.
- Lower the bar for what counts as "done" (one lesson keeps the streak,
  one scan logs the spend). Small completed reps beat abandoned big goals.

### 3. The paved path (decide for the user)
- People mostly take what is already chosen (Johnson & Goldstein, Science
  2003: organ-donor consent moved 60+ points on the default alone).
- First screen after open is the core action already in motion, not a menu.
  Next lesson lit up, next video playing, next task pre-picked.
- Audit every decision the product forces. Give each a sensible default
  that serves the user, keep the alternative one tap away, never hidden.
- AI agents: pick the sensible default and show the work. Do not ask the
  user to choose between five options every turn.

### 4. The slot machine (variable, honest reward)
- Predictable rewards fade (the tenth identical badge). Variable timing
  and size keep behaviour alive (Skinner). Each swipe is a lever pull
  because the next result is unknown.
- Find the product's real reward (a useful insight, a dish that fits the
  budget, a working build, a reply) and vary its timing/size while keeping
  it frequent enough to feel alive.
- Honesty rule: vary real value, never manufacture uncertainty about price,
  money, health results, or whether an action worked. No loot-box mechanics
  in finance/health/learning products.

### 5. The bottomless well (no dead ends, with stopping cues)
- Remove accidental stopping points: empty search, error screen, end of
  list, finished lesson. Each one answers "what next?" with something
  genuinely useful (next lesson, related item, retry with a fix).
- Never show a bare dead end. Never fake an infinite feed where the content
  actually ends.
- Keep intentional stopping cues where they serve the user: session summary,
  daily goal reached, spending limit hit, "you are done for today".
  Infinite scroll (Aza Raskin, 2006) is for feeds, not for tools.

### 6. The piggy bank (accumulated value)
- Every session should deposit something the user would lose by leaving:
  progress, streak, taste profile, spending history and patterns, project
  memory, preferences, a feed/recommendation model trained on them.
- Ask before shipping: "If the user uninstalls today, what do they lose?"
  If the answer is nothing, retention work is not done.
- The deposit belongs to the user: visible, understandable, exportable.
  Switching cost comes from built value, never from locked-in data.

## Part 2: The 15-mistake UX redesign audit

Run on every product screen, product page, and store/landing page.
Core idea: design a system that survives real content, not one pretty
screenshot. Test with bright, dark, and busy images, long names, empty
states, and a full catalog grid side by side.

1. Icons lost on images: nav/action icons over imagery get a subtle
   background container, enough contrast, and a thin outline so they stay
   readable on any image, not just the dark one in the mockup.
2. Product image: one clear focal point, honest representation (no single
   unit shown for a by-weight product), natural feel, and a consistent
   background/lighting system so the whole catalog grid looks unified.
   A good image works inside the grid, not only alone.
3. Alignment: one layout grid, consistent margins (e.g. 24px) across text,
   icons, prices, and buttons. Misalignment is felt as distrust even when
   users cannot name it.
4. Colour: no oversaturated colour competing for attention. Palette
   supports the product and the hierarchy; it does not overpower either.
5. Typography: one strong font family is usually enough. Hierarchy comes
   from size, weight, colour, and line height, not from many font styles.
6. Labels and badges: small uppercase labels get letter spacing to breathe.
   Badges are instantly scannable ("20% off"), no icon plus redundant words.
7. Title: stands out without shouting. Size and weight balanced with the
   rest of the page, easy to scan.
8. Paragraph text: generous line height, slightly reduced contrast.
   Headlines attract attention; paragraphs support understanding.
9. Trust next to the title: rating/reviews/proof sit beside the name, so
   "what is it, how good is it, can I trust it" answers in one glance.
   Place information where the decision happens.
10. Feature icons: one visual logic (same weight, filled vs outlined,
    restrained colour), tight consistent spacing. Benefits must not
    dominate the screen.
11. Dividers: soft and subtle. Heavy dark lines chop the page into harsh
    blocks; premium interfaces separate quietly.
12. Spacing balance: whitespace creates relationships between elements,
    it is not just emptiness. Too much in the wrong place disconnects
    sections; tighten until the flow scans as one thing.
13. Redundant labels: remove words the format already says ("Price" before
    a currency number). If one element is labelled, label its neighbours
    too, or label none.
14. Quantity and price placement: the title describes the product, never a
    changeable quantity ("1 kg" in the name while a selector changes it is
    misleading). Price appears early in the scan path: what it is, how good,
    how much, immediately.
15. Purchase action: primary CTA is clear but not shouting (no all-caps
    screaming). Quantity selector sits next to the CTA (choose amount, then
    add), unit inside the selector, and total price inside the CTA button
    so the user knows what they pay before tapping.

### Three upgrades past fixing mistakes
- Scrollable content card: details slide over the hero image, then the
  title pins into the top bar. The user never loses context while scrolling.
- Sticky bottom action bar: quantity + primary CTA stay visible during
  scroll, because people decide after reading, not only at the top.
- Predefined common options: one-tap presets from real usage data
  (500 g / 1 kg / 2 kg, common amounts, usual plan), custom selector kept
  for flexibility.

## Applying it to Darren's products (starting points, verify per build)
- Saku (QRIS finance): itch = fear of wasteful spending right before paying;
  lazy thumb = one scan; paved path = pocket/default category pre-picked;
  reward = a real insight about their pattern, varied, never gambling;
  stopping cue = pocket limit warning is the product working; piggy bank =
  spending history and patterns they would lose.
- Selara (meal planning): itch = "eat what, within budget"; lazy thumb =
  one tap to a ready week; paved path = next day already planned, swap is
  one tap; piggy bank = taste profile and priced grocery history.
- DarrenCode / Jarvis / agents: itch = stuck or context lost; lazy thumb =
  one tap resume session/agent; paved path = sensible default next action
  shown with its work; piggy bank = project memory and preferences.
- DarrenLabs store, Academy, product pages: trust and price beside the
  title, sticky CTA with total, predefined packs from real demand, badges
  scannable, catalog images on one visual system, progress/certificates as
  the piggy bank.

## Verification before delivery
- Spec shows the six retention answers in writing.
- Tap count to core value measured on the real build, phone width.
- Dead-end audit: empty, error, end-of-list, and finished states all lead
  somewhere useful or close with an honest stopping cue.
- Decision audit: every forced choice has a default; first screen is the
  core action, not a menu.
- Content-swap test: bright/dark/busy images, long titles, full grid.
  Icons, title, trust, and price still readable and aligned.
- Sticky action present where scrolling precedes deciding; CTA shows total
  where money is involved.
- Screenshot reviewed with own eyes before Darren sees it. State plainly
  which steps were applied, which were deliberately skipped, and why.

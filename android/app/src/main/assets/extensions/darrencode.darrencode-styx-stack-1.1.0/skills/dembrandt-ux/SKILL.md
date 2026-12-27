---
name: dembrandt-ux
description: Senior UX judgment as original checklists - brand/visual language, token scales, layout paradigms, component consistency, forms/modals/tabs/data views, Nielsen heuristics, WCAG 2.2 AA, flows, micro-interactions, loading states, performance - plus a 6-stage orchestrator (brand → tokens → layout → components → polish → a11y gate). Use for UX reviews and guided redesigns.
---

# Dembrandt UX - Senior UX Checklists + 6-Stage Orchestrator

## When to use

- Reviewing a page, flow, or whole product for UX quality before shipping.
- Guiding a redesign where taste alone is not enough - you need checkable criteria.
- Catching consistency, accessibility, and flow problems that visual polish hides.

This skill gives judgment as checklists. It does not replace testing with real users - it catches what a checklist can catch, and names what still needs user testing.

## How to run a review

1. Pick the scope: one page, one flow, or whole product. State it.
2. Walk the checklists below in order. For each item: PASS / FAIL / N/A + one-line evidence (screenshot / URL / step).
3. Collect FAILs into defects with severity: Blocker (prevents task), Major (confuses / slows task), Minor (polish).
4. End with: defect list, top 3 fixes, and what still needs user testing.

Do not write "good UX" without checklist evidence.

## Checklist 1 - Brand / visual language

- [ ] One clear visual voice across pages (same palette, type, spacing, imagery treatment).
- [ ] Logo / brand mark used consistently; not stretched, recolored, or crowded.
- [ ] Tone of copy matches the audience (no mixed formal + slang on the same flow).
- [ ] Imagery supports the task; decorative images do not compete with content.
- [ ] No competing styles on the same page (e.g. two button styles doing the same job).

## Checklist 2 - Token scales

- [ ] Colors come from a small, named set; no one-off hex values in production UI.
- [ ] Type scale is consistent (headings step down predictably; body size stable).
- [ ] Spacing uses a consistent scale; related items are closer than unrelated items.
- [ ] Radius / border / shadow values are consistent per component type.
- [ ] Dark / light (if both exist) preserve hierarchy, not just invert colors.

## Checklist 3 - Layout paradigms

- [ ] One primary layout idea per page (single column, split, dashboard grid) - not three competing grids.
- [ ] Hierarchy is obvious in 5 seconds: most important element is largest / first / most contrasted.
- [ ] Scanning works: headings, lists, and grouping let a reader find things without reading everything.
- [ ] Content width is readable (lines not extremely long on desktop, not cramped on phone).
- [ ] Above-the-fold shows what the page is + the next step; no mystery hero.
- [ ] Responsive: layout adapts at phone / tablet / desktop without overflow or hidden actions (see responsively-check).

## Checklist 4 - Component consistency

- [ ] Same component looks and behaves the same everywhere (buttons, inputs, cards, badges, tabs).
- [ ] States exist and are visible: default, hover, focus, active, disabled, loading, error, empty.
- [ ] Disabled states explain why when the reason matters (or the control is hidden instead of dead).
- [ ] Destructive actions look destructive and ask for confirmation where data loss is possible.
- [ ] Icons are consistent in style + size, and never the only way to convey meaning.

## Checklist 5 - Forms, modals, tabs, data views

**Forms:**

- [ ] Labels are visible and stay visible (not placeholder-only).
- [ ] Required fields are marked before submission; errors appear next to the field, in plain language.
- [ ] Errors say what is wrong + how to fix it; the form keeps entered data after an error.
- [ ] Keyboard flow works: Tab order is logical, Enter submits where expected.
- [ ] Input formats are forgiving (spaces in card numbers, pasted phone numbers) or the expected format is shown.

**Modals / dialogs:**

- [ ] Modal has a clear title, one purpose, and an obvious close / cancel.
- [ ] Focus goes into the modal and returns to the trigger on close; background is inert.
- [ ] Modal does not exceed the viewport; long content scrolls inside.
- [ ] No modal-on-modal unless unavoidable - and then it is justified in the review.

**Tabs:**

- [ ] Tabs are for switching views of the same context, not for hiding required steps.
- [ ] Active tab is unmistakable; tab order is logical; keyboard navigation works.

**Data views (tables / lists / dashboards):**

- [ ] The most decision-relevant columns come first; low-value columns are hidden or secondary.
- [ ] Sorting, filtering, and search behave predictably and show their current state.
- [ ] Empty states explain what is empty + the next action (not just "No data").
- [ ] Large lists paginate / virtualize; the user always knows where they are.

## Checklist 6 - Nielsen heuristics (plain-language version)

- [ ] **Visibility:** the system shows what is happening (loading, saving, success, error) - no silent actions.
- [ ] **Real-world match:** words, icons, and order match the user's world, not internal jargon.
- [ ] **Control:** the user can undo, cancel, go back, and exit - no dead ends.
- [ ] **Consistency:** same words + same patterns mean the same thing everywhere.
- [ ] **Error prevention:** the design prevents mistakes (confirmations, constraints, previews) instead of only reporting them.
- [ ] **Recognition over recall:** options are visible; the user does not have to remember codes, paths, or prior screens.
- [ ] **Flexibility:** frequent users get shortcuts / bulk actions; new users get guidance - without either group being blocked.
- [ ] **Minimalism:** no irrelevant information competes with the task.
- [ ] **Recovery:** errors are plain-language, point to the fix, and preserve work.
- [ ] **Help:** help / docs are findable from where the user gets stuck, not only from a footer.

## Checklist 7 - WCAG 2.2 AA (review-level)

- [ ] Text contrast meets AA on real pairs (4.5:1 normal, 3:1 large). Spot-check, do not assume.
- [ ] Focus is visible on every interactive element, in a consistent style.
- [ ] All functionality is keyboard-operable; no keyboard traps.
- [ ] Images / icons that carry meaning have text alternatives; decorative images are marked decorative.
- [ ] Headings / landmarks are structured (one H1, logical order, real landmarks - not divs pretending).
- [ ] Form inputs have associated labels; error messages are programmatically linked.
- [ ] Target sizes are usable (no tiny, crowded tap targets).
- [ ] Motion respects reduced-motion preference; no auto-playing, unstoppable animation.
- [ ] Color is never the only way to convey meaning (add icon / text / pattern).
- [ ] Time limits, if any, can be extended or are not essential.

A full audit needs tooling + manual testing. This checklist is a review gate, not a certification.

## Checklist 8 - Flows

- [ ] Each flow has one goal, a clear start, and a clear end (success state).
- [ ] Steps are the minimum needed; each step earns its place.
- [ ] The user always knows where they are (step indicator, progress, breadcrumbs where appropriate).
- [ ] Back / cancel preserves work or warns before discarding it.
- [ ] Edge paths are handled: empty, error, offline, permission denied, session expired.
- [ ] The happy path works end-to-end on phone + desktop (not just desktop).

## Checklist 9 - Micro-interactions, loading, performance

**Micro-interactions:**

- [ ] Hover / press feedback is instant and subtle; nothing jumps or flashes.
- [ ] Success / error feedback is immediate and near the action.
- [ ] Animations serve a purpose (orientation, feedback, continuity) - not decoration.

**Loading states:**

- [ ] Every async action shows a loading state (spinner / skeleton / disabled button with label).
- [ ] Loading states do not shift layout violently (reserve space where possible).
- [ ] Slow / failed loads show a retry path, not a blank screen.

**Performance (perceived):**

- [ ] Primary content appears fast; heavy media does not block the task.
- [ ] No layout shift on load (images / ads / embeds reserve space).
- [ ] Interactions respond immediately (optimistic UI or instant feedback where safe).

## 6-stage orchestrator

Use this when the task is a guided build / redesign, not just a review. Run stages in order. Do not skip the a11y gate.

### Stage 1 - Brand

- Confirm audience, goal, primary action, voice, and constraints.
- Output: 1-page brand brief (audience, goal, voice, do / do not).

### Stage 2 - Tokens

- Define or extract the token set (palette, type, spacing, radius, shadow, motion).
- Output: token list with evidence (see dembrandt-tokens for extraction method).
- Gate: no page work until tokens exist.

### Stage 3 - Layout

- Define layout paradigms per page type (home, detail, form, dashboard).
- Output: wireframe-level layout per page (boxes + hierarchy, no visual polish yet).
- Gate: hierarchy + responsive behavior approved before components.

### Stage 4 - Components

- Build / align components to the tokens (states included).
- Output: component inventory with states + usage rules.
- Gate: no two components doing the same job.

### Stage 5 - Polish

- Apply visual polish: imagery, micro-interactions, loading states, empty states.
- Output: polished pages + screenshots at desktop + phone.
- Gate: checklists 1-6 + 8-9 pass, or defects listed.

### Stage 6 - A11y gate

- Run Checklist 7 (WCAG 2.2 AA) + keyboard-only walkthrough + reduced-motion check.
- Output: a11y pass/fail per item + defects.
- Gate: no Blocker / Major a11y defect ships. Minors are listed as known issues.

## Output

```markdown
## UX review - [scope] - [date]
Verdict: [ship / fix-first / needs user testing]
Defects: [n] Blocker / [n] Major / [n] Minor
Top 3 fixes:
1. ...
2. ...
3. ...
Still needs user testing: [list]
Checklists: [link / appendix with per-item PASS/FAIL]
```

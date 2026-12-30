---
name: brag-launch-video
description: Turn a finished project into a ~20s launch video + cover + short post in one run. Own the story (angle, tone, moments) first, then hand a focused brief to a video renderer. Slim variant for large models (no bundled assets, same creative rules). Output folder with plan + brief + copy + mp4. Voiceover off by default.
---

# Brag Launch Video - Finished Project to ~20s Launch in One Run

## When to use

- A project is finished (or has a real demo) and you want a short launch video + cover + post.
- You need one consistent story across video, cover, and post - not three disconnected pieces.
- You want a repeatable one-run workflow, not a bespoke video project each time.

Do NOT use this to fake a project that does not exist. The video must show the real project.

## Core principle

**Own the story, then hand a focused brief to the renderer.**

- You (the human + agent) decide: angle, tone, moments, copy.
- The video renderer only executes the brief: it does not invent the story.
- If the brief is vague, the video will be generic. Fix the brief, not the render.

## Inputs (before the run)

Record:

- **Project:** name, what it does in one sentence, link to real demo / repo / live URL.
- **Proof:** what can actually be shown on screen (real UI, real output, real result). List 3-5 showable moments. No mockups passed off as real.
- **Audience:** who the post is for, and what they should do next (one action).
- **Constraints:** length target (~20s), aspect (default: vertical for short-form, unless the platform needs otherwise), no-voiceover default, brand colors / fonts if any (yours only).

If the project has no showable moments yet, stop - build the demo first.

## One-run workflow

### 1. Own the story (5-10 minutes, before any rendering)

Write:

- **Angle (one sentence):** the single idea the video proves. Example shape: "This tool turns X into Y in one tap."
- **Tone (one line):** e.g. calm + confident, playful + fast, technical + precise. Pick one.
- **Moments (3-5):** the exact beats, in order. Each moment: what the viewer sees + what it proves + ~duration.
- **What to leave out:** features that do not support the angle. Say them explicitly so they do not creep back in.

Approval: the angle + moments are agreed before rendering. No rendering on an unapproved story.

### 2. Write the focused brief

Hand the renderer a brief with exactly this structure - no more, no less:

```markdown
## Launch video brief - [project]
Length: ~20s | Aspect: [e.g. 9:16] | Voiceover: OFF (unless explicitly enabled)
Tone: [one line]
Angle: [one sentence]

### Moments (in order)
1. [0-4s] See: [...] Proves: [...]
2. [4-9s] See: [...] Proves: [...]
3. [9-15s] See: [...] Proves: [...]
4. [15-20s] See: [...] Proves: [...] + end card: [project name + one action]

### Visual rules
- Show real project UI / output only. No fake screens.
- [Palette / type rules - yours only]
- No stock footage, no unrelated b-roll.

### Text on screen
- [Exact on-screen lines, short. No paragraph overlays.]

### Audio
- Voiceover: OFF. Music: [none / simple, licensed or owned, low volume] - state the choice.
- No auto-captions with invented words; captions (if any) match the on-screen text exactly.

### Do not
- Do not invent features, metrics, or testimonials.
- Do not use brand assets you do not own.
- Do not stretch, crop, or fake captures.
```

Keep the brief to one page. A two-page brief will be ignored or misread.

### 3. Render

- Run the renderer once from the brief.
- If the renderer needs assets, supply only real project captures / recordings + your own brand assets. No downloaded stock, no third-party clips.

### 4. Review + one fix round

Check the render against the brief:

- [ ] Length ~20s (not 45s, not 8s).
- [ ] Moments in order, each proving what the brief said.
- [ ] Real project only - nothing invented.
- [ ] On-screen text matches the brief exactly (spelling, numbers).
- [ ] End card: project name + one action, readable.
- [ ] No voiceover unless explicitly enabled.
- [ ] No invented metrics / testimonials / logos.

Fix once: correct the brief, re-render. If it still misses, rewrite the brief - do not stack fix rounds on a bad brief.

### 5. Cover + post (same run, same story)

From the same angle + moments, produce:

- **Cover:** one still (from the video or a clean project screenshot) + project name + angle as headline. No clickbait that the video does not deliver.
- **Short post:** 3-6 lines: angle + what it does + proof (one real result / moment) + one action + link. Same tone as the video. No hashtags spam, no invented numbers.

The cover + post must match the video. If the video says one thing and the post says another, fix the post.

## Slim variant (for large models)

Same creative rules, no bundled assets.

- The brief format is identical.
- No bundled templates, fonts, music, or sample clips are included. The caller supplies all assets (captures, brand, music) or explicitly states "none".
- The output is still: plan + brief + copy + mp4 (or render instructions if the model cannot render video directly - then state that clearly and hand off the brief).
- Never pretend a missing asset exists. If an asset is missing, list it as a gap.

Use the slim variant when: the model is large / the environment cannot bundle assets, or the caller wants only the creative direction + brief.

## Output folder

One folder per launch, named `[project]-launch-[date]`:

```
[project]-launch-[date]/
  plan.md        # angle, tone, moments, what to leave out
  brief.md       # focused brief handed to the renderer
  copy.md        # cover headline + short post (exact text)
  cover.png      # cover image
  launch.mp4     # ~20s video
  README.md      # (optional) render notes: tool, settings, gaps
```

- `plan.md` + `brief.md` + `copy.md` are the source of truth. The video must match them.
- If `launch.mp4` cannot be rendered in this environment, write `brief.md` + `copy.md` + `plan.md` and state clearly: "video not rendered here - brief ready for renderer." Do not ship a placeholder file named `.mp4`.

## Guardrails

- Voiceover OFF by default. Enable only with explicit approval + a written voiceover script (exact words, no improvisation).
- Never invent features, metrics, users, revenue, testimonials, or awards.
- Never use brand assets, music, or footage you do not own or have licensed.
- Never pass a mockup off as the real project.
- Keep the run to one render + one fix round. A third round means the brief was wrong - rewrite it.

## Output checklist

- [ ] Story owned: angle + tone + moments + leave-out list
- [ ] Focused brief (one page) handed to renderer
- [ ] Render reviewed against brief (checklist above)
- [ ] Cover + post match the video, same story
- [ ] Output folder complete: plan + brief + copy + mp4 (or explicit "not rendered here")
- [ ] Voiceover off unless explicitly enabled + scripted
- [ ] No invented claims, no unowned assets

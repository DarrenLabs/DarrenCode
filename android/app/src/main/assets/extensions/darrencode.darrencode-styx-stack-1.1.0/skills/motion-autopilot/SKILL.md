---
name: motion-autopilot
description: Turn one brief into a finished short animated film with no editor timeline, by combining two lessons Darren sent on 2026-10-28: a style library for Claude motion graphics, and a Claude-driven animated documentary pipeline. Use when asked for a launch video, explainer, or animated documentary that should run on autopilot from one command. Adapted for Muse: Muse writes code, a headless browser renders frames, ffmpeg makes the MP4. No model outputs an MP4 directly, and no paid kit is bought.
---

# Motion Autopilot

## The combined lesson, in one paragraph

Video 1 (Nafay, Claude motion graphics) says: do not start from a blank
prompt. Pick a style first, lock it in a library, then let the topic or
voiceover drive the graphics, with sound included and every graphic synced
to the words. Video 2 (The AI Blueprint, Claude plus Google Vids) says: do
not hand-edit a slideshow. Give one command, let the agent drive the whole
pipeline (story, scenes, narration plan, music plan, edit), keep one clear
action per scene, and keep one style line across every scene. The Muse
version of both is the same harness Darren already has in
`opus-motion-studio`: the film is a program, not a timeline file.

## What is NOT copied

- No paid prompt pack, template pack, or Gumroad product from either
  video is bought, downloaded, or pasted in. The styles below are
  original Darren Labs definitions, named after the kinds of film in
  video 1, not copies of anyone's prompts.
- No Google Vids sign-in, no Claude desktop browser driving, and no
  generated AI video clips. Google Vids clips are non-deterministic and
  need a paid plan for more than a few clips a month. The Muse route is
  deterministic code, which is why a fix is a one-line edit, not a
  new roll of the dice.
- No cloned voice, no voiceover by default. Voiceover stays OFF unless
  Darren approves an exact script in writing. Synthesized beat sound
  only, as in `opus-motion-studio`.

## The autopilot command

One brief, in this order, then the pipeline runs without hand-editing:

1. Topic in one sentence, and the one thing the viewer must understand.
2. Style, picked from the library below. No style, no build.
3. Story in the documentary formula: hook, question, problem, answer,
   future. One section each, in that order.
4. Duration and format. Default proof: 20 seconds, 1920x1080, 30 fps.
5. Facts file: every number or claim on screen, with its source.
   No source, no number. No invented metrics, testimonials, or features.

## Style library (pick one, lock it, do not drift)

All styles share the Darren Labs base: background #0E1013, text #F0EEE6,
one accent #F2B134, left-aligned type, no gradient background, no glow
on UI chrome, no corner labels, no centered title on a gradient. A style
changes motion grammar and layout, never the palette, unless the brief
names a different single accent.

- Creator Motion Graphics: fast, bold type, one huge line per beat,
  spring entrances, a bar or shape that grows on the beat. Best for
  launches and showreels.
- Chalk Talk: hand-drawn feel from code (rough strokes, underline
  scribbles), slower pace, one diagram at a time. Best for explaining
  one idea.
- Clean Tech: quiet grid, small labels, one UI panel at a time, very
  little decoration. Best for product and software explainers.
- Software Walkthrough: a cursor does a real action in every scene,
  panels appear in the order a user would meet them. Best for how it
  works.
- Data Story: one chart at a time, bars or lines grow on the beat,
  the number appears only when its bar lands. Best for a number-led
  story.

Clone a style from a screenshot (video 1 lesson): take the grammar
only (pacing, type, layout, motion), never the content, logo, copy, or
characters in the screenshot. Write the grammar down as a style entry
before any animation code.

## One clear action per scene (video 2 lesson)

A scene that only crossfades between stills is a slideshow, not a
cartoon. Every scene must have exactly one action the viewer can name:

- A bar grows. A dot scrubs a timeline. Slides stack and stop.
- A shape morphs. A chart grows. A cursor clicks and something changes.

If a scene has no action, rewrite the scene, do not add a transition
to hide it. If a scene has two actions, split it.

## The render contract (from opus-motion-studio, unchanged)

- One self-contained page with `window.seek(t)`, a pure function of
  time for any `t` in `[0, duration)`. Same `t` in, same pixels out.
- No CSS transitions, no `setTimeout`, no `requestAnimationFrame` in
  render mode, no state carried between frames, no unseeded randomness.
- Closed-form damped springs for UI and type, not fixed easing curves.
- Headless browser steps `t` frame by frame, ffmpeg encodes H.264,
  yuv420p, CRF 16.
- Sound on a 120 BPM beat grid (a beat every 0.5 seconds). Cuts and
  entrances land on beats. Synthesized thumps, clicks, and whooshes
  unless a licensed track is supplied and measured first.

## Blank-tail fix (video 2 lesson)

A scene that ends in blank seconds looks unfinished. Check the tail
explicitly:

- The last scene holds its full end card to the final frame. No fade
  to black, no empty hold.
- Audio ends exactly at the duration, on a beat. No trailing silence
  and no cut-off beat.
- Watch the last 2 seconds at full size before delivery. If the last
  frame is blank, the render is not done.

## Critique loop (from opus-motion-studio, unchanged)

Render a contact sheet (one frame per scene, plus 2 frames per second
for a full check), look at it with your own eyes, score hook, readability
at phone size, motion quality, variety, composition, and brand accuracy,
fix the 3 worst problems, re-render, repeat until every score is 8 or
higher. Only then do the full render, the loop check if it is a loop,
and a determinism check (same frame rendered twice must match).

## Output folder

One folder per film:

```
[film]-autopilot/
  brand.md       # palette, type, style entry
  shotlist.md    # hook, question, problem, answer, future, with actions
  index.html     # seek(t) film
  render.mjs     # headless render to silent.mp4
  make_audio.py  # beat-grid sound
  out/final.mp4  # 20s, 1920x1080, 30 fps, H.264 + AAC
  out/contact.png
  review_log.md
```

## Guardrails

- Voiceover OFF by default, no cloned voice without Darren's explicit
  sample and approved script.
- Real claims only, from the facts file. Nothing posts until Darren
  has seen the finished file and given the launch word.
- Never buy a kit, sign up for a voice or video service, or spend
  money to run this pipeline without Darren's explicit yes.

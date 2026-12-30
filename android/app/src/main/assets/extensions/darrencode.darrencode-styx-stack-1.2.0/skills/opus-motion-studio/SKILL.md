---
name: opus-motion-studio
description: Make launch videos, showreels and explainers as code-drawn motion graphics, using the Opus 5.5 motion-studio harness learned from Lukas Margerie's "How to Make Insane Motion Graphics With Opus 5.5" video and the public Movez motion-studio course. Use when asked for a launch video, showreel, motion ad, or animated explainer that should look designed, not generic AI video. Adapted for Muse: the model writes code, a headless browser renders frames, ffmpeg makes the MP4. No model outputs an MP4 directly.
---

# Opus Motion Studio

## The core idea, in one paragraph

The prompt is about 10% of the result. The other 90% is the harness.
A strong model does not emit a video file. It writes a program that can
paint any single frame on demand, a headless browser steps through time
and screenshots each frame, and ffmpeg stitches the frames into an MP4.
Because every frame is a pure function of time, a fix is a one-line edit
plus a re-render, not a new roll of the dice.

Learned from: Lukas Margerie, "How to Make Insane Motion Graphics With
Opus 5.5" (https://youtu.be/747ZnEtsRbg), and the public Movez
motion-studio course that documents the same workflow. This skill is an
original summary of that workflow, not a copy of any paid kit, prompt
pack, or video. Do not buy the video's paid kit, and do not paste
anyone else's brand, copy, logo, or reference footage into a build.

## When to use, and when not to

Use for: a product launch film, a showreel, a short explainer, a UI
morph film (one shape becoming button, loader, player, chart), a
music-synced bumper.

Do not use to fake a product. Show real product UI, real screenshots,
and real numbers only. If a claim has no source, it does not go on
screen. This skill sits alongside, and does not replace, the Darren
Labs rules in `brag-launch-video` (own the story first, one fix round
on a bad brief means rewrite the brief) and `cstack/animated-video`
(mute test, style frames before the full build). Voiceover is OFF by
default, and nothing posts until Darren has seen the finished file
and given the launch word.

## Skill 1: The render contract (seek of time)

Every film is one self-contained page with one function:

- `window.seek(t)` paints frame `t` from scratch, for any `t` in
  `[0, duration)`. Same `t` in, same pixels out, every run.
- No CSS transitions, no `setTimeout`, no `requestAnimationFrame`,
  and no state carried between frames in render mode. A live preview
  loop is allowed only when the page is opened normally, never during
  a headless render.
- No unseeded randomness. Seeded noise only (for example mulberry32).
- One canvas, fixed size, no CSS scaling. Default proof size here is
  1080x1920 (9:16) at 30 fps, unless the brief names another format.
- Render with a headless browser stepping `t` frame by frame, then
  encode H.264, yuv420p, CRF 16.
- If a framework is wanted (HyperFrames, Remotion), say so explicitly.
  Left alone, a model will default to a single HTML file, which is
  fine for a short film and is the route this skill defaults to.

## Skill 2: Motion studio rules (the anti-generic rules)

Put these in the project root (a `CLAUDE.md` / house-rules file) so
they apply to every video in that project without repeating them:

Look:
- Banned defaults: a centered title on a gradient, everything fading
  in, corner labels, frame borders, glow on UI chrome, generic
  particle bursts, bouncy easing on UI.
- One display face, one UI face. One accent color unless the brief
  says otherwise. Every color gets a hex value and a role, and no
  other hue appears unless the brief allows it.
- Something new must happen on screen every 2 to 4 seconds. A hook
  lands in the first 2 seconds. Hold at least one beat still, so the
  pace has contrast.

Motion:
- Cheap motion eases from A to B on a fixed curve. Expensive motion
  has mass: it accelerates, overshoots a touch, and settles. Use
  closed-form damped springs, not easing curves, for UI and type.
- A value that changes target several times (a cursor, a container
  width) is the sum of one spring per change, each starting at its
  own time. Never restart a single spring. That keeps `seek(t)`
  deterministic without simulating earlier frames.
- Text inside a morphing container enters after the morph starts
  and leaves before the next morph starts.
- A loop film must end where it began, cursor position and velocity
  included, and the seam must be checked by playing it twice.

## Skill 3: Brand and spec files (real assets, not imagination)

One session (one folder) per brand. Before any animation:

1. Gather real assets into `./assets` and list them: real screenshots
   (captured with a headless browser, never redrawn from memory),
   the real logo, real colors and fonts. Never redraw product UI
   from imagination, and never invent a screen, metric, or testimonial.
2. Write `brand.md` (or `docs/style_guide.md`): palette with hex and
   role, typefaces with roles, shot lengths, transition types,
   camera moves, texture and grain, how text enters and exits.
3. Write `shotlist.md` (or `docs/shotlist.md`): every shot with its
   beat range, camera, on-screen text, and sound cue. Show it and
   wait for approval before writing animation code, unless the user
   has already approved the story and moments.
4. For a launch film, use this story shape, one beat each, 2 to 4
   seconds per beat: hook in 5 huge words or fewer, the product
   assembling itself piece by piece, three features as real UI
   moments with a cursor doing a real action, one proven number,
   logo lockup plus one call to action.

## Skill 4: Stealing a style from a reference (grammar, never content)

Without a reference, a model falls back to its defaults. With one, it
has pacing, type, and transitions to copy. Take the grammar, never
the content, logos, characters, or copy of the reference.

- A single frame: attach it, name what to take (palette, type,
  grain, layout) and what not to take (subject, brand, copy).
- A reference video: extract one frame every 0.5 seconds with
  ffmpeg, describe pacing shot by shot, then write the style guide
  from those notes before any code.
- A library (your own past work or images): write a style guide
  from it first, so the new film matches your own look, which no
  one else can copy.
- Naming a style in two or three words ("Swiss botanical poster",
  "paper cutout") loads a whole visual world faster than a paragraph
  of adjectives. Describe a style only when no reference exists.

## Skill 5: Sound on a beat grid (120 BPM)

Sound is not added in post as an afterthought. It is part of the
timeline.

- Default tempo: 120 BPM, so a beat lands every 0.5 seconds. Every
  major cut, text entrance, and impact lands on a beat. A short film
  is planned as beats and bars, not as seconds alone.
- If a track is supplied: measure it first (beat detection, for
  example with librosa in Python) and write `beats.json` with the
  tempo, beat times, downbeats (big moments), and onset peaks
  (sound-effect moments). Start on a downbeat.
- If no track is supplied: synthesize the score and effects in code
  on the same timeline (clicks, pops, thumps, whooshes from simple
  oscillators and seeded noise). Loudness target: -14 LUFS.
- One shape morphing through UI states is cut the same way: a
  cursor drives every change, UI sounds land on measured peaks,
  and nothing sits silent for a whole beat unless that silence is
  the planned hold.

## Skill 6: Voiceover, including cloned voice (gated)

From the video: a voiceover in the speaker's own cloned voice, made
through a voice API (the video's sponsor is Fish Audio, with a Fish
Audio MCP; ElevenLabs is the other name used in the same workflow).

Gates, no exceptions:
- Clone only the voice of a person who has explicitly approved it,
  with a voice sample they supplied for that purpose. Never clone
  anyone else, and never use a cloned voice to say words they did
  not approve.
- API keys live in `.env` or the secure vault, named in prompts only
  as a variable name (for example `FISH_AUDIO_API_KEY`), never as a
  value, and never in a screenshot.
- Default here is voiceover OFF. A launch film works muted first:
  if the idea does not read with the sound off, fix the picture,
  not the narration. Add voice only with an approved script, word
  for word, and time captions and graphics to the spoken words.
- If no approved voice exists, use on-screen text and synthesized
  sound only, and say so plainly. Do not fake a human voice.

## Skill 7: The director's brief (hire a crew, not a clip)

For a longer film, do not describe a video. Hire a crew in one brief:

- Film in one line: the logline, and what the viewer should feel
  at the end. Every later decision is checked against it.
- References and inputs: reference files, track file, skills to
  load, APIs and budget, where docs live. Be economical with budget.
- Character bible (only if a character exists): proportions,
  palette sampled from a sheet, expressions, an identity lock that
  survives style changes.
- Beat sheet: acts with timestamps, a visual payoff every 3 to 5
  seconds, a hook in the first 2 seconds, and a last frame that sets
  up the first.
- Text on screen: when captions go huge, when they sit like
  subtitles, and what space the composition leaves for them.
- Workflow gates: plan, rig, stills, animatic, full pass, polish,
  audio, render. Do not skip gates.
- Facts file: every number on screen, with its source. No source,
  no number.
- Deliverables: final MP4, loop check, poster frame, contact sheet,
  clean source with a README.

For a short launch film, the same brief collapses to: logline,
brand file, reference, beat sheet on the beat grid, sound plan,
deliverables.

## Skill 8: The critique loop (iteration is the method)

Never show a first render as finished. Viral one-shots are the
exception; the honest pattern is several cleanup rounds.

1. Render a contact sheet: one frame per beat (and, for a full
   check, 2 frames per second tiled). Also render a phone test at
   360 px wide, and a strip of consecutive frames around any fast
   action, to catch pops and overlaps.
2. Look at the sheets with your own eyes. Score 1 to 10 on: hook in
   the first 2 seconds, readability at phone size, motion quality
   (springs, no dead frames), variety (new thing every 2 to 4
   seconds), composition, brand accuracy, sound sync.
3. List the 3 worst problems, with timestamps. Hunt specifically
   for: text overlapping during swaps, anything sliding instead
   of easing, corner labels and frame borders, centered-on-gradient
   shots, blurry scaled text, a dead beat, a stutter at the loop seam,
   a word broken across lines, a caption covering a face.
4. Fix those 3, re-render only the affected seconds if possible,
   and show the new contact sheet with new scores.
5. Repeat until every score is 8 or higher. Only then do the full
   render, the loop check (play it twice, watch the seam), and a
   determinism check (the same frame rendered twice must match).
6. Watch it muted (does the idea still read?) and listen without
   the picture (does the audio carry it?). Check the last frame
   answers the first frame.

Log scores and fixes in `review_log.md`. Every recurring mistake
becomes a new house rule, so it does not happen twice.

## Skill 9: One timeline, every format, packaged as a skill

- Write scenes against a layout function, not fixed pixels, and
  render 9:16, 1:1, and 16:9 from the same timeline in parallel.
  Reframe type and UI per format. Never crop a 16:9 render to
  vertical.
- Package the finished pipeline as a skill so the next video is
  one sentence: inputs to collect first (product, URL, duration,
  formats, brand, reference, music), then the pipeline steps in
  order (gather assets, style guide, beat grid, shotlist, build
  with `seek(t)`, contact sheet and critique, render, mix, deliver),
  then the hard rules. Share the skill folder with the team, or
  publish it as a plugin, only after it has shipped a real video.
- A one-line showreel prompt ("make a dynamic 15-second motion
  graphics video that shows what an incredible motion designer you
  are, like it is your showreel for a resume, go all out") is a
  good engine test. It is not a product film: it contains no idea,
  no brand, and no proof, and hundreds of identical prompts produce
  reels that rhyme with each other. Test the engine with it, then
  move on to a real brief.

## Remotion route, installed 2026-10-25
Remotion 4.0.538 is installed from GitHub via create-video at
`~/workspace/opus-motion-remotion/`, with 12 official Remotion skills
cloned to `~/workspace/video-skills-upstream/remotion-dev_skills/`.
Use Remotion when the user orders it, or when a React timeline, springs,
and multi-format renders from one component are wanted. The same
house rules apply: one accent, banned defaults, 120 BPM beat grid,
contact-sheet critique, voice gated. A Remotion film is not a
`seek(t)` HTML file, but it is deterministic per frame, which is the
same property the harness needs.

## Muse adaptation notes

- Muse is not Claude Code and does not run Opus 5.5. The harness
  transfers: Muse writes the same `seek(t)` program, renders it in
  a headless browser it can reach (Playwright, or a local Chromium
  binary), and encodes with ffmpeg. State the actual engine used
  in the delivery, never claim an engine that was not used.
- Keep the project folder per video: `brand.md`, `shotlist.md`,
  `review_log.md`, `index.html`, `render.mjs`, `beats.json`,
  `out/final.mp4`, `out/contact.png`, `out/poster.png`.
- Paid kits, paid voice APIs, and paid video models are pauses,
  not defaults. Ask Darren before spending, before signing up for
  a voice service, and before cloning any voice.

---
name: darrenlabs-pure-code-shorts
description: Build DarrenLabs Instagram reels as pure code. Topic in, script gates, style pick from library, scene build on motion-v2 engine, render, contact-sheet verification, caption/cover, queue. Rp0, no paid video generator, no stock. Use for every @darrenlabs_ reel.
---

# DarrenLabs Pure-Code Shorts

One skill, whole pipeline. The short is code: Canvas scene as a pure function of time, rendered locally, edited by plain language. No paid AI video generator, no Blender, no stock footage, no timeline editor.

Engine: `~/workspace/goals/instagram-track-a-video-launch/files/motion-v2/`
- `engine.js` — seek(t) primitives: spring, morphShape, kineticLine, camera, bgLayers, word captions, HUD, 120 BPM beat grid
- `render.mjs` — WebCodecs H.264 renderer, 1080x1920
- `audio.py` — synthesized music bed + SFX at scene event times (copy per scene, edit EVENTS)
- `README.md` — engine contract. Read it before first build in a session.
- House reference: `lemomo-swiss-motion/` + `lemomo-swiss-motion.mp4` (Darren-approved 25 Dec 2026). Compare against it, every time. `duet-rand2-keynote` is superseded reference only.

## Voice hold (overrides everything below)

Darren rejected every preset TTS. Until his voice note arrives and the Qwen3-TTS Base clone passes his ear: **do not post, do not use Ardi/Piper/gTTS or any preset voice.** Build silent/text-led with music/SFX bed and voice-ready word timings, so the clone render later reuses the exact timing array. Clone only Darren's voice, consent already given.

## Workflow

### 1. Topic in, script gates first
Read before writing copy: `~/workspace/BRAND_VOICE.md`, goal files `script-system-v3.md` and `reel-reset-teardown.md` under `~/workspace/goals/darrenlabs-instagram-10m-views-and-20k-followers/files/`. Humanizer pass on all copy. Natural Indonesian, breath units 3-9 words, particles loh/eh/tapi ya, skeptic beat, caveat as friend warning.

Script must pass before any scene work:
- Frame 1 is wound or result, never topic. Identity callout in line 1.
- Specific number or artifact. Proof on screen, not claims.
- One copyable thing (prompt, recipe, checklist). Keyword = artifact; LABS is the last line only.
- Send-to-friend built into the premise, named person. "Simpan dulu" save trigger spoken/on screen and in caption.
- 25-32s, 60-80 words, open loop by 5s, tapi twist 8-12s, payoff by ~60% mark, loop ending echoing the hook.
- Kill rule: if removing the AI brand kills the script, kill the script.
- Naturalness >= 8.5/10, creativity >= 8/10, or rewrite. Caption max 5 hashtags, caption is the second hook.

### 2. Style pick from library

| Style | Status | Grammar |
|---|---|---|
| lemo-opuscar swiss-motion | **Darren-approved direction (25 Dec 2026: "decent script and flow")** | Flat paper/ink/one signal red, grid programme, knife-cut bars, giant type payoff, snaps on 120bpm, two curves only. Proof: motion-v2/lemomo-swiss-motion.mp4. Script/flow template for batch reels until Darren locks or replaces it |
| lemo-opuscar teardown / living-screencast | Proof shown 24 Dec, no verdict yet | Teardown: exploded layers, leader labels. Screencast: redrawn UI, mascot, cursor camera. Do not batch until Darren picks |
| Opus Dark Keynote | Superseded as default 24 Dec (Darren rejected purecode-proof, directed lemomo opuscar at Claude quality) | Dark stage, hairline/dot grid, glowing hero, giant kinetic type, camera push, morph transitions, spring easing, word captions, LABS CTA last 3s |
| Vox paper collage | Reference only | Paper layers, label ≠ narration, one idea per scene |
| Zack camera grammar | Reference only | Mid-action start, camera as narrator, escalating numbers |
| Paper pop-up / glass render | Reference only, rejected as fixed styles | Do not build unless Darren reopens |
| lemo-opuscar 99 styles | Reference library | Grammar study only. Films we make are ours; docs CC BY-NC, never sell packs/courses from them. Never draw Clawd |

Accent color and hero object change per topic. Grammar does not. New style path: reference → distill grammar → library entry as reference-only → original proof reel → Darren eye pass → only then posting style.

### 3. Scene build
Copy the structure of `lemomo-swiss-motion/scene.html` (Darren-approved template, 25 Dec 2026) into `motion-v2/<slug>/scene.html`. `purecode-proof/` is superseded, do not use as template.
- `window.DURATION`, `window.seek(t)`, `window.EVENTS`, `window.READY` contract.
- Pure function of time: no timers, no CSS transitions, no Math.random.
- One hero element morphs through every beat. Never hard-cut the hero.
- New visual every 2-3s. Springs with overshoot, never plain fades. Something moves every beat.
- Word-timed caption array doubles as the VO slot for the clone render.
- Banned: static cards on empty backgrounds, polygon clip-art, centered title on gradient as the whole scene, clipped text, captions drifting from timings, info in bottom 20%.

### 4. Audio + render
```sh
cd ~/workspace/goals/instagram-track-a-video-launch/files/motion-v2
# copy audio.py into <slug>/, edit EVENTS to mirror scene window.EVENTS
python3 <slug>/audio.py <slug>/audio.wav <duration>
node render.mjs <slug>/scene.html <slug>.mp4 <duration> 30 <slug>/audio.wav
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate -of default=noprint_wrappers=1 <slug>.mp4
ffmpeg -y -v error -i <slug>.mp4 -vf "fps=1/2.33,scale=270:480,tile=4x3" -frames:v 1 <slug>-contact-sheet.jpg
ffmpeg -y -v error -ss <hero-beat-time> -i <slug>.mp4 -frames:v 1 -q:v 3 <slug>-cover.jpg
```

### 5. Contact-sheet verification (minimum 2 passes)
Read the contact sheet frames yourself, side by side with `lemomo-swiss-motion-contact-sheet.jpg` and the lemo-opuscar style poster. Check: frame 1 wound landed, no clipped text, no overlapping elements, hero readable at phone width, captions clear of hero, CTA clean. Fix defects in code, re-render, re-read. Never call it ready from logs alone. State finished/stubbed/untested honestly.

### 6. Caption, cover, scorecard, queue
- `<slug>-caption.txt`: hook repeated + identity + keyword + share/save trigger, max 5 hashtags, one real question at the end, no internal workflow notes, no banned brand-voice words.
- `<slug>-cover.jpg`: hero beat frame, readable at grid size.
- `<slug>-scorecard.md`: quality /100, viral Hook/Retention/Share-save/Loop each /10 (each >= 7 to post), naturalness, creativity, passes run, defects fixed, residuals.
- Append dated entry to goal `hidden_files/queue.md`: exists, unposted, voice status. Posting only when voice hold lifts, gates pass, and nothing else posted that calendar day WIB. Never double post, never blind-retry publish, stop Instagram calls on 429.

## Quality and viral gates (all must pass to post)
- Quality 90+ target, viral each >= 7/10, naturalness >= 8.5, creativity >= 8.
- Duration 25-32s verified by ffprobe, 1080x1920, cover exists.
- Contact sheet read vs reference after final render, not before.
- Facts, prices, discounts re-verified day-of. Contoh/ilustrasi labelled on screen. Honest status always (masih diuji, masih dipoles, bukan sertifikasi resmi).
- Rp0 organic. No spend, no fake claims, no cold DMs, no engagement bait beyond the LABS artifact funnel.

## Plain-language edit loop
Darren edits by talking: "hooknya kurang nendang", "beat ini kepanjangan". Agent changes scene code, re-renders, re-reads contact sheet, shows the actual video. His eye is the verdict, not internal scores.

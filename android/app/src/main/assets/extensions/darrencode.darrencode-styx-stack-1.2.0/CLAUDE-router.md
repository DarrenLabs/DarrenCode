<!-- styx-skills-router:start -->
## Skills routing (StyxStack bundle)

Skills live in `~/.claude/skills/<name>/SKILL.md`. Pick by the
frontmatter description, load the body only when the task matches, and
name the skills you applied. Bundle manifest:
`~/.claude/skills/.styx-bundle.json`. Update from the StyxStack panel
("Update skills") or the command "StyxStack: Update Claude Skills".
Non-core skills list name-only to keep the prompt prefix small: invoke a skill by name from the table above and its body loads then.
The bundle is text only: no skill scripts are installed, so if a skill
names a script, say it is not bundled instead of fetching it silently.

| Task | Skills, in order |
| --- | --- |
| Any copy, post, email, landing text | copywriting, then humanizer |
| Branding video, launch video, product film | brand-motion-design, hyperframes, hyperframes-core, copywriting, humanizer |
| Shorts and reels | darrenlabs-pure-code-shorts or brag-launch-video, embedded-captions |
| Motion graphics and animation | motion-autopilot, opus-motion-studio, hyperframes-animation |
| Remotion work | remotion-best-practices, remotion-create, remotion-render |
| UI, screens, product builds | product-retention-ux, frontend-design-official, apple-design, ui-ux-pro-max |
| Diagrams and architecture | archify, diagram-design |
| Code changes | karpathy-guidelines, coding, real-surface-proof |
| Security review | security-audit |
| Publishing anything public | publication-checklist, humanizer |
| Expo and React Native | expo-overview, expo-router, expo-ui, react-native-skills |
| Web deploy and React | deploy-to-vercel, react-best-practices, web-design-guidelines |
| Supabase and Postgres | supabase, supabase-postgres-best-practices |
| Choosing among skills | auto-skill-router |

### Branding video playbook

"Branding video for X" runs this chain, each step named out loud:
brand-motion-design for the motion language, hyperframes plus
hyperframes-core for the HTML composition, copywriting for the words,
humanizer for the final pass. Brief first (brand voice, audience, one
message), then a storyboard Darren can approve, then the composition,
render to MP4 with the bundled ffmpeg, captions through
embedded-captions, proof frames shown before anything is called done,
and Darren's verdict before posting. Nothing posts on an internal
grade alone.
<!-- styx-skills-router:end -->

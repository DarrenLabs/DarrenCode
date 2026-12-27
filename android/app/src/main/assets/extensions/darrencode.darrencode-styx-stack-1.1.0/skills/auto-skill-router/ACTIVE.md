# Auto-Skill-Router - ACTIVE system-wide

Status: ACTIVE - applies to ALL chats (main + side chats, old + new).
No new chat needed. Send your next prompt in any existing chat.

## Why it applies everywhere

- The router logic is EMBEDDED in `~/AGENTS.md` BOOT (prompt-engineer + routing table + load/apply + parallel build + verify).
- `AGENTS.md` is a shared file, injected into context every turn in every chat. It is not per-chat.
- No per-chat `AGENTS.md` / `SOUL.md` override exists on disk to block it (checked 2026-10-18: no `~/side-chats/` override files).
- Full detail lives in `auto-skill-router/SKILL.md` + `skill-index.md` (same dir).

## What happens on your next prompt, in any chat

1. Prompt-engineer: assumed intent in one line + spec. No clarifying questions.
2. Route: match intent to ALL relevant skills (not all 491). State which were applied.
3. Load + apply those SKILL.md files.
4. Build WHOLE thing via parallel workers (Muse = coordinator + final review).
5. 3-pass verify → deliver RESULT / VERIFIED / RISKS / REMAINING.
6. Pauses survive: GitHub push (ask first), real money, irreversible deletion, credentials (secure flow, never in chat).

## How any session can verify (one minute)

- Read `~/AGENTS.md` - check `BOOT - AUTO-LOADED router` is present.
- Read this file - check hashes below match the files on disk.
- Send a test prompt (e.g. "build a landing page") - reply must start with assumed intent + `Skills applied: ...`.

## File hashes (checked 2026-10-18T02:33:23Z)

- `~/AGENTS.md`: md5 e38a9a584386bd405a29615bae1768b6
- `~/MEMORY.md`: md5 7cd39063253d089f271ce994e22dc682
- `auto-skill-router/SKILL.md`: md5 80f01477c8883ba2af0eab0bbbafdcdd
- `auto-skill-router/skill-index.md`: md5 28c34f79fc62693b0457f0abcac92c03
- `auto-skill-router/README.md`: md5 ed3febb911acf67073de495b748bb865

Note: `MEMORY.md` hash will change as new memories are added - that is expected. The router stays active as long as `AGENTS.md` BOOT is present.

## Limits (honest)

- The router is a markdown playbook injected via `AGENTS.md`, not code that forces the model. A session that somehow does not load `AGENTS.md` would not get it - if that ever happens, the fix is to send one more message (runtime refreshes the injected copy) or re-open the chat.
- Injected copy can lag a file edit by a moment (file-watcher refresh). If an old chat seems to use old behavior, send one more message.

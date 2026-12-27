---
name: publication-checklist
description: End-client publication standard for Darren Labs. Use at the publish step, for an app and for anything else created for an end client: site, APK, document, deck, video, post, or tool. Run Phases 1 to 7, mark each step Done with evidence, Not Applicable with reason, or Blocked with blocker, and do not publish without Darren's explicit launch word.
---

# Publication Checklist

Source of truth, full 60-step version: `~/memory/topics/publication-checklist.md`
Muse pointers: AGENTS.md Life Cycle, EXECUTION.md Final Audit.
Use this skill only at the publish step of the Life Cycle: spec, build, verify, publish, done. Drafts and previews use the normal Tier workflow only, not this checklist.

## How to run it

1. Confirm the creation is for an end client and Darren has given, or will give, the launch word for that item. Copy approval is not launch approval. He sees the assembled creation and gives the launch word.
2. Go through Phases 1 to 7 in order. For each step, mark: Done with evidence you can name, Not Applicable with a one-line reason, or Blocked with the exact blocker.
3. Evidence beats a tick. A command output, a live URL, a screenshot you read, a log line, a setting you opened. Built is not verified, deployed is not healthy, sent is not succeeded.
4. If a step is Blocked, stop for that creation, report it plainly, and do not publish around it without Darren's explicit word.
5. After the checklist, run the pre-send gate, then deliver the publication report below.

## Phase 1: Code and content sanitization

Applies to App, Site, APK, code, and any creation with code or files. For documents, decks, and videos, apply the equivalent: no placeholders, no draft notes, no local paths.

1. Phantom dependency scrape: verify every package exists in its registry, remove hallucinations.
2. Dependency lock down: pin versions, commit the lockfile, record versions pinned.
3. Code stub and comment scan: search TODO, STUB, FIXME, placeholder, lorem ipsum, empty handlers. No stub ships as finished.
4. Debug log purge: remove debug logs from client code. Server logs stay server-side.
5. Linting and homogenization: run the project's linter and formatter, fix conflicts.
6. Dead code elimination: strip unused files, functions, and vestigial UI. If a file is kept, say why.
7. Configuration cleanliness: remove hardcoded local paths and localhost-only config, replace with environment or production config.

## Phase 2: Security and token management

Applies to App, Site, APK with a backend, database, auth, or third-party keys. For a purely static site with no backend, mark 11, 12, 15, 16 Not Applicable with that reason, and still do 8, 9, 10, 13, 14 where they apply.

8. Frontend secret scan: zero raw secret keys in frontend, public assets, or built output. Scan the built output, not just source.
9. Environment variable migration: move credentials to the host's server-side production dashboard or secure store. No secret in chat, memory, commits, or screenshots.
10. Git history deep clean: run gitleaks or trufflehog, including history. If a secret is found, rotate it, do not just delete the file. A scan flag is not bypassed, it is fixed.
11. Server-side authentication enforcement: protected routes checked at API or edge level. Test a protected route without a session.
12. Database row-level security: strict policies so User A cannot read, modify, or delete User B's data by manipulating an ID. Test with two accounts.
13. CORS restriction: restrict CORS explicitly to the production domain. No wildcard for a production API with auth or payments.
14. Secure API error masking: server crashes return a generic error, never a stack trace to the public. Check one error path live.
15. JWT and session expiry: short-lived tokens, proper refresh rotation, record the expiry set.
16. Content Security Policy: configure CSP for scripts, fonts, and resources, record the policy set.

## Phase 3: Cost control, spam, and abuse prevention

Applies to App, Site, APK with public endpoints, forms, uploads, or paid APIs. Numbers below are examples to record, not universal rules.

17. API endpoint rate limiting: enforce a ceiling per IP or account, record the ceiling set.
18. Auth attempt throttling: limit login and sign-up attempts per email and IP, record the limit set.
19. Strict input sanitization: validate and escape all user input server-side, test one malicious input.
20. Upload bucket file verification: restrict types, check magic numbers server-side, block executables, test one blocked type.
21. Database query pagination: fetch in explicit chunks, record the page size set.
22. Third-party spend caps: set hard ceilings in provider accounts, record the ceiling. A cap is not a substitute for Darren's approval, money is tight.
23. Form bot mitigation: protect public forms with a lightweight challenge where the host supports it, record what was used.

## Phase 4: Production infrastructure and disaster recovery

Applies to App, Site, APK with a live host or database. For documents, decks, and videos, the equivalent is: published file is final, source is backed up, previous version can be restored.

24. Total localhost removal: replace localhost, 127.0.0.1, and development ports with the live domain URL, search the built output.
25. Environment isolation validation: test databases completely disconnected from production.
26. Custom domain and managed SSL: bind the domain, enforce https everywhere, check the live URL.
27. Automated daily backups: configure daily snapshots, record where they go and retention.
28. Database restoration drill: mock recovery to a test environment, verify the backup is not corrupted.
29. Atomic rollback verification: verify single-click rollback, record the actual rollback time.
30. Webhook idempotency validation: handlers check transaction IDs, test a duplicate delivery.
31. Health check endpoint: lightweight route, for example /api/health, check it live.
32. Database connection pooling: configure pooling where applicable, record the pool setting.

## Phase 5: Performance and UI polish

Applies to App, Site, APK, and any visual creation.

33. Media asset optimization: compress images, WebP where supported, record original and final sizes for the largest assets. Use the canonical brand kit, never a generated stand-in logo.
34. Code splitting and tree shaking: split heavy bundles, check and record the landing bundle size.
35. Functional loading and error states: disabled states and spinners on execution, test one double-click.
36. Mobile target optimization: audit interactive targets for finger-sized minimums, record the minimum used.
37. Cache-control header policy: explicit cache headers for static resources, record the policy.
38. Custom 404 and 500 fallbacks: responsive error pages with useful links, check both live.
39. Broken link audit: crawl the whole creation for dead links and empty href values, fix or remove every one found.
40. Screen reader and accessibility pass: audit labels, alt text, keyboard reachability, visible focus, reduced-motion respect, fix failures found.

## Phase 6: Telemetry, metrics, and compliance

Applies to App, Site, APK live for end clients.

41. Production log aggregation: connect server logs to a dashboard, record where logs go, do not log secrets or personal data.
42. Automated real-time error alerting: integrate exception tracking, record where alerts go and who receives them.
43. User analytics tracking verification: verify analytics actually logs milestones and respects the privacy banner.
44. Bulletproof legal footers: publish Privacy Policy, Terms of Service, and Refund Policy where the creation sells, collects data, or takes payments, using Darren's approved text or a licensed specialist, never another company's policy copied.
45. Regional privacy banners: deploy GDPR and CCPA prompts where tracking is used and the audience includes those regions.
46. SEO and OpenGraph card testing: validate metadata and check one share preview live.
47. Custom favicon suite: complete icon manifest, canonical brand kit only.
48. Transactional email test: trigger registration, welcome, and invoice emails, verify inbox delivery and sender domain.
49. Domain name security polish: configure DMARC, DKIM, and SPF in DNS, record the records set.
50. Primary call-to-action audit: one clear visual journey, one signature interaction per page, everything else supports it, premium restraint, nothing accidental.

## Phase 7: Darren's gates, after Phases 1 to 6, before any end-client publication

These apply to everything created for end clients, and they outrank a generic tick.

51. Darren's approval: no end-client publication, public post, external send, GitHub push, or spend without Darren's explicit yes on that item.
52. Public copy is product only: what it does, who it is for, how to run it, base credit, and limits. Never publish internal process: infrastructure, location, VM, machine, CPU timings, test times, or fork, upstream, or rebuild history. Never mention original, rebuilt, upstream, or fork history in public marketing.
53. No invented metrics: every number, price, count, and claim traced to a real source. No placeholder metrics, no fake case studies, no unearned credentials.
54. Real visual proof: screenshots at 375, 768, and 1280 px, read with your own eyes, compared side by side with the reference, differences listed. Hallmark Floor and unslop where they apply.
55. REA with own separate code: for rebuilds and clones, REA in full, evidence recorded, observation apart from inference, then an original implementation with own separate code at the same quality or better. Reverse-engineered means own separate code at the same 1:1 level, not literal copying of brand, logo, copy, assets, or proprietary code.
56. No em-dash in public copy: never use the em-dash character in chat replies, site copy, or published files.
57. Multica sync and website list: sync tracked work to Multica in the same turn, update "All Our Websites - Darren Labs" every time a site or project is created or deployed, unprompted. Report verified work through Muse for Multica sync.
58. Backup and rollback for the creation itself: source, published file, and previous version all recoverable, restore step named.
59. Security audit, post-lifecycle only: the security-audit skill runs only after the lifecycle is complete, spec, build, verify, publish, done, never during the build. For security questions it stays in guidance mode, and a full audit runs only on an explicit audit request. Phases 2.8 to 2.16 are build-time hygiene and do not replace a full audit, and a full audit does not block publication unless Darren orders it.
60. One deliverable, one ask: the publication report is one creation, one set of evidence, one decision needed, if any.

## Publication report

```
Creation:     what, and where it is published, with the live URL or file
Checklist:    Phases 1 to 7, each step Done with evidence, Not Applicable with reason, or Blocked with blocker
Verified:     the live checks you ran, with values, screenshots read, and links checked
Risks:        anything Darren should know, and decisions that need him
Remaining:    only genuinely unfinished work, read live
```

If nothing remains, end with: Complete.

## What this skill does not do

It does not replace the Tier workflow, the pre-send gate, or Darren's approval list. It does not authorize spending, publishing, pushing, or external sends on its own.

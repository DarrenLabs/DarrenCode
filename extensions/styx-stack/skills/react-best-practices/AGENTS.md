# React Best Practices

**Version 1.0.0, Vercel Engineering, January 2026**

For agents/LLMs maintaining, generating, or refactoring React and Next.js code. 70 rules, 8 categories, ordered by impact: waterfalls and bundle first, micro-optimizations last. This file is the index (rule + decision-changing caveats); full explanations and incorrect/correct examples are in the per-rule files listed under Detail Files. Read the matching one before refactoring an area.

With React Compiler enabled, re-renders, dependency tracking, and static JSX hoisting are auto-optimized, so manual `memo()`/`useMemo()`/JSX hoisting are usually unnecessary. Functional `setState` is still recommended for correctness.

## 1. Eliminating Waterfalls - CRITICAL

Each sequential `await` adds full network latency; waterfalls are the #1 killer.

- **Check cheap conditions before async flags** (HIGH): evaluate a cheap sync guard before awaiting a flag/remote value combined with it. Keep original order if the guard is expensive, depends on the flag, or side-effect order is fixed.
- **Defer await until needed** (HIGH): move `await` into the branch that uses it, after early returns (fetch permissions only once the resource exists). Best when the skipped branch is common or the call expensive.
- **Dependency-based parallelization** (CRITICAL, 2-10x): start each task at the earliest possible moment via `better-all` or chained promises (`userPromise.then(...)`, `Promise.all()` at the end), not after awaiting a whole batch.
- **Prevent waterfall chains in API routes** (CRITICAL, 2-10x): in route handlers and Server Actions, start independent operations immediately and await late; do not let config wait for auth when it does not need it.
- **`Promise.all()` for independent operations** (CRITICAL, 2-10x): no interdependencies means concurrent execution, one round trip instead of N.
- **Strategic Suspense boundaries** (HIGH): push fetches into children under `<Suspense>` so shell UI paints first, or start the promise in the parent and share via `use()` (one fetch for siblings). Skip for layout-critical or SEO-critical above-the-fold data, tiny fast queries, and layout-shift-sensitive UI.

## 2. Bundle Size Optimization - CRITICAL

Smaller initial bundle improves Time to Interactive and Largest Contentful Paint.

- **Avoid barrel file imports** (CRITICAL): barrel re-exports can load thousands of unused modules (up to ~10,000; 200-800ms import cost; tree-shaking does not help externalized libraries). On Next.js 13.5+, keep standard imports and rely on `optimizePackageImports` (rewrites to direct imports, full types). Elsewhere import directly (`@mui/material/Button`), after checking deep paths ship types: `lucide-react` deep imports are implicit `any` and fail strict TypeScript. Commonly affected: `lucide-react`, `@mui/material`, `@mui/icons-material`, `@tabler/icons-react`, `react-icons`, `@headlessui/react`, `@radix-ui/react-*`, `lodash`, `ramda`, `date-fns`, `rxjs`, `react-use`.
- **Conditional module loading** (HIGH): dynamically `import()` large data/modules only when the feature activates; guard with `typeof window !== 'undefined'` to keep it out of the SSR bundle.
- **Defer non-critical third-party libraries** (MEDIUM): load analytics/logging/error tracking after hydration via `next/dynamic` with `ssr: false`.
- **Dynamic imports for heavy components** (CRITICAL): lazy-load large components not needed on initial render (e.g. Monaco, ~300KB) with `next/dynamic`, `ssr: false` when client-only.
- **Prefer statically analyzable paths** (HIGH): literal paths or explicit maps of `() => import('./pages/home')`, never `import(map[name])` or `path.join(process.cwd(), someVar)`: hidden paths force broad bundles and widen Next.js file tracing.
- **Preload based on user intent** (MEDIUM): preload heavy bundles on hover/focus or when a feature flag enables them; same `typeof window` guard as conditional loading.

## 3. Server-Side Performance - HIGH

- **Authenticate Server Actions like API routes** (CRITICAL): `"use server"` functions are public endpoints. Verify authentication, authorization, and input validation inside each action; middleware, layout, or page checks are not enough.
- **Avoid duplicate serialization in RSC props** (LOW overall): serialization dedupes by reference, not value: `usernames` plus `usernames.toSorted()` sends both, so transform on the client. Primitive arrays duplicate fully (HIGH); object arrays only structure. Exception: expensive transforms, or client does not need the original.
- **Avoid shared module state for request data** (HIGH): server module scope is process-wide; mutable module variables leak data between concurrent renders. Pass request data via props. Exceptions: immutable config, correctly keyed shared caches, singletons with no request/user data.
- **Cross-request LRU caching** (HIGH): `React.cache()` is per-request only; use a bounded TTL LRU cache for data reused across requests. Especially effective on Vercel Fluid Compute (shared instance); traditional serverless may need Redis.
- **Hoist static I/O to module level** (HIGH): load fonts/logos/config/templates once at module init, not per request. Not for per-user assets, runtime-changing files (TTL cache instead), huge files, or sensitive data.
- **Minimize serialization at RSC boundaries** (HIGH): every prop crossing to a client component is serialized into the HTML/RSC payload. Pass only the fields the client uses (`name`, not the 50-field user object).
- **Parallel data fetching with component composition** (CRITICAL): a parent awaiting before rendering children serializes the tree; siblings fetch their own data (or children pass through a layout) so fetches run simultaneously.
- **Parallel nested data fetching** (CRITICAL): chain each item's dependent fetch inside its own promise (`getChat(id).then(chat => getUser(chat.author))`) so one slow item does not block nested fetches for the rest.
- **Per-request deduplication with `React.cache()`** (MEDIUM): dedupe auth/DB/computation/file I/O within a request. Args compare by `Object.is`, so inline objects always miss; pass primitives or the same reference. Next.js `fetch` is already memoized; `cache()` is for non-`fetch` work.
- **Use `after()` for non-blocking operations** (MEDIUM): logging/analytics/notifications/invalidation/cleanup via `after()` (`next/server`) so they do not block the response. Runs even on failure/redirect; works in Server Actions, Route Handlers, Server Components.

## 4. Client-Side Data Fetching - MEDIUM-HIGH

- **Deduplicate global event listeners** (LOW): one shared global listener (e.g. `useSWRSubscription` + module-level callback registry), not N listeners for N instances.
- **Passive event listeners for scrolling** (MEDIUM): `{ passive: true }` on touch/wheel listeners that never call `preventDefault()` (tracking, logging), so the browser need not wait before scrolling. Never for custom swipe/zoom that needs `preventDefault()`.
- **SWR for automatic deduplication** (MEDIUM-HIGH): use SWR instead of fetch-in-effect so instances share one request, with caching and revalidation; immutable variant for static data, `useSWRMutation` for mutations.
- **Version and minimize localStorage data** (MEDIUM): version-prefix keys (`userConfig:v2`), minimal fields (never tokens/PII), migrate old versions, always try-catch: storage throws in private browsing, on quota, when disabled.

## 5. Re-render Optimization - MEDIUM

- **Calculate derived state during rendering** (MEDIUM): compute prop/state-derived values in render; never mirror them in state via an effect, or set state in effects just for prop changes (use derived values/keyed resets).
- **Defer state reads to usage point** (MEDIUM): do not subscribe to dynamic state (`useSearchParams`, localStorage) that is only read inside callbacks; read it on demand there (e.g. `new URLSearchParams(window.location.search)`).
- **No `useMemo` for simple primitive expressions** (LOW-MEDIUM): hook + dependency comparison costs more than a few logical/arithmetic operators returning a boolean, number, or string.
- **Don't define components inside components** (HIGH): inner components are new types each render and remount, destroying state/DOM; pass props instead of closing over parent variables. Symptoms: focus loss per keystroke, animation restarts, effect re-runs, scroll resets.
- **Hoist default non-primitive props of memoized components** (MEDIUM): a default `onClick = () => {}` or `[]` is a new reference each render and breaks `memo()`; extract it to a module constant (`const NOOP = () => {}`).
- **Extract to memoized components** (MEDIUM): move expensive work into a memoized child so an early return (loading skeleton) skips it, instead of computing it in `useMemo` before the early return.
- **Narrow effect dependencies** (LOW): depend on primitives (`user.id`), not objects (`user`); derive booleans (`isMobile = width < 768`) outside the effect so it runs on transitions, not every pixel.
- **Interaction logic in event handlers** (MEDIUM): submit/click/drag side effects belong in the handler, not state + effect (re-runs on unrelated changes, can duplicate).
- **Split combined hook computations** (MEDIUM): independent tasks with different dependencies get separate `useMemo`/`useEffect` hooks, so changing sort order does not recompute filtering.
- **Subscribe to derived state** (MEDIUM): subscribe to the boolean (`useMediaQuery('(max-width: 767px)')`), not the continuous value (window width), to re-render only on change.
- **Functional setState updates** (MEDIUM): `setItems(curr => [...curr, ...newItems])` when next depends on current: stable callbacks, no stale closures. Direct updates fine for static/prop/argument values.
- **Lazy state initialization** (MEDIUM): function form for expensive initial values (storage parse, indexes, DOM reads); direct form re-runs every render. Unneeded for primitives/props/cheap literals.
- **Transitions for non-urgent updates** (MEDIUM): wrap frequent non-urgent updates (e.g. scroll position) in `startTransition` to keep the UI responsive.
- **`useDeferredValue` for expensive derived renders** (MEDIUM): defer the value driving expensive filtering/visualization so input stays responsive; mark staleness while `query !== deferredQuery`; `useMemo` the computation on the deferred value or it runs every render anyway.
- **`useRef` for transient values** (MEDIUM): frequent values that should not re-render (mouse, intervals, flags) go in refs, updating DOM directly; state is for UI.

## 6. Rendering Performance - MEDIUM

- **Animate the SVG wrapper, not the SVG** (LOW): many browsers do not hardware-accelerate CSS animation on SVG elements; wrap in a `<div>` and animate that. Applies to `transform`, `opacity`, `translate`, `scale`, `rotate`.
- **CSS `content-visibility` for long lists** (HIGH): `content-visibility: auto` with `contain-intrinsic-size` defers off-screen layout/paint (1000 items: ~990 skipped, ~10x faster initial render).
- **Hoist static JSX** (LOW): extract static elements, especially large SVGs, outside components so they are not recreated per render.
- **Optimize SVG precision** (LOW): reduce coordinate precision (about 1 decimal, tuned to viewBox); automate with `npx svgo --precision=1 --multipass`.
- **Prevent hydration mismatch without flickering** (MEDIUM): client-only first-paint data (theme, preferences, auth): synchronous inline script sets DOM from storage before hydration. Render-time storage reads break SSR; effect reads flash the default.
- **Suppress expected hydration mismatches** (LOW-MEDIUM): `suppressHydrationWarning` only for values intentionally different on server vs client (dates, locale formatting, random IDs). Never to hide real bugs; do not overuse.
- **`<Activity>` for show/hide** (MEDIUM): `mode="visible" | "hidden"` preserves state/DOM of expensive components that toggle frequently, avoiding re-render and state loss.
- **`defer`/`async` on script tags** (HIGH): bare scripts block parsing. `defer` downloads in parallel, executes after parsing, in order (DOM/other-script dependents); `async` executes when ready, unordered (independent scripts like analytics). In Next.js prefer `next/script` with a `strategy`.
- **Explicit conditional rendering** (LOW): use ternary (`count > 0 ? <Badge/> : null`), not `count && ...`, when the condition can be `0` or `NaN`, which React renders as text.
- **React DOM resource hints** (HIGH): `prefetchDNS` for later third-party domains, `preconnect` for APIs/CDNs used immediately, `preload` for critical fonts/styles, `preloadModule` for likely next-navigation modules, `preinit`/`preinitModule` for stylesheets/scripts/modules that must execute early. Especially useful in server components.
- **`useTransition` over manual loading states** (LOW): built-in `isPending` over hand-managed `isLoading`: resets on throw, stays responsive, interrupts cleanly. Update input immediately, fetch in the transition.

## 7. JavaScript Performance - LOW-MEDIUM

Hot-path micro-optimizations; apply after sections 1-3.

- **Avoid layout thrashing** (MEDIUM): never interleave style writes with layout reads (`offsetWidth`, `getBoundingClientRect()`); batch writes then read once, or reads then writes. Prefer CSS classes over inline styles.
- **Index maps for repeated lookups** (LOW-MEDIUM): repeated `.find()` by the same key becomes one `Map` build plus O(1) lookups (1000 orders x 1000 users: 1M ops to 2K).
- **Cache property access in loops** (LOW-MEDIUM): hoist deep property chains and `arr.length` out of hot loops.
- **Cache repeated function calls** (MEDIUM): module-level `Map` memoization for pure functions called repeatedly with same inputs; plain variable for single values, cleared on state change. Not a hook, so utilities/handlers can use it.
- **Cache Storage API calls** (LOW-MEDIUM): storage/cookie reads are synchronous and expensive; cache in a module `Map` (sync writes), invalidate on `storage` events and return-to-visible, since other tabs/server can change values.
- **Combine multiple array iterations** (LOW-MEDIUM): several `.filter()`/`.map()` passes over the same array become one loop.
- **Defer non-critical work with `requestIdleCallback`** (MEDIUM): analytics/saving/prefetch/non-urgent transforms in idle time; `{ timeout }` if it must fire, chunk by `deadline.timeRemaining()`, `setTimeout` fallback. Not for immediate feedback, awaited rendering, or time-sensitive work.
- **Early length check for array comparisons** (MEDIUM-HIGH): differing lengths cannot be equal; check before sorting/deep-comparing, compare element-wise with early exit, not sort-and-join (also mutates).
- **Early return from functions** (LOW-MEDIUM): return as soon as the result is determined instead of scanning everything and reporting at the end.
- **Hoist RegExp creation** (LOW-MEDIUM): module-scope constant for static patterns, `useMemo` for dynamic ones. Beware global regexes: `/g` carries mutable `lastIndex`, so repeated `.test()` calls alternate results.
- **`flatMap` to map and filter in one pass** (LOW-MEDIUM): replace `.map(...).filter(Boolean)` and parse-then-filter chains with `flatMap` returning `[value]` or `[]`; no intermediate array.
- **Loop for min/max instead of sort** (LOW): one O(n) pass, handle empty. `Math.min(...arr)` spread throws/slows on huge arrays (~124k Chrome 143, ~638k Safari 18); loop is reliable.
- **Set/Map for O(1) lookups** (LOW-MEDIUM): repeated membership checks use `Set.has`, not `Array.includes`.
- **`toSorted()` instead of `sort()`** (MEDIUM-HIGH): `sort()` mutates props/state, breaking immutability. `toSorted()`: Chrome 110+, Safari 16+, Firefox 115+, Node 20+; fallback `[...items].sort(...)`. Siblings: `toReversed()`, `toSpliced()`, `with()`.

## 8. Advanced Patterns - LOW

- **Effect Events stay out of dependency arrays** (LOW): `useEffectEvent` results change identity every render by design; depend on the reactive values and call the event inside the effect. Including it re-runs the effect every render and trips the Hooks lint rule.
- **Initialize app once, not per mount** (LOW-MEDIUM): app-wide init in `useEffect([])` re-runs on remount (twice in dev); use a module-level `didInit` guard or top-level init in the entry module.
- **Store event handlers in refs** (LOW): keep subscriptions stable across callback changes; on latest React, `useEffectEvent` is the cleaner form of this pattern.
- **`useEffectEvent` for stable callback refs** (LOW): access latest props/state in callbacks (e.g. debounced search) without adding them to effect dependencies, avoiding re-runs and stale closures.

## References

react.dev, nextjs.org, swr.vercel.app, github.com/shuding/better-all, github.com/isaacs/node-lru-cache, vercel.com/blog/how-we-optimized-package-imports-in-next-js, vercel.com/blog/how-we-made-the-vercel-dashboard-twice-as-fast

## Detail Files

Full rule text with incorrect/correct examples, one file per rule in `~/workspace/custom-skills/vercel-agent-skills/react-best-practices/rules/`, listed in the same order as the rules above. Open the matching file with `muse.read` before applying that rule.

- Eliminating Waterfalls: `async-cheap-condition-before-await.md`, `async-defer-await.md`, `async-dependencies.md`, `async-api-routes.md`, `async-parallel.md`, `async-suspense-boundaries.md`
- Bundle Size Optimization: `bundle-barrel-imports.md`, `bundle-conditional.md`, `bundle-defer-third-party.md`, `bundle-dynamic-imports.md`, `bundle-analyzable-paths.md`, `bundle-preload.md`
- Server-Side Performance: `server-auth-actions.md`, `server-dedup-props.md`, `server-no-shared-module-state.md`, `server-cache-lru.md`, `server-hoist-static-io.md`, `server-serialization.md`, `server-parallel-fetching.md`, `server-parallel-nested-fetching.md`, `server-cache-react.md`, `server-after-nonblocking.md`
- Client-Side Data Fetching: `client-event-listeners.md`, `client-passive-event-listeners.md`, `client-swr-dedup.md`, `client-localstorage-schema.md`
- Re-render Optimization: `rerender-derived-state-no-effect.md`, `rerender-defer-reads.md`, `rerender-simple-expression-in-memo.md`, `rerender-no-inline-components.md`, `rerender-memo-with-default-value.md`, `rerender-memo.md`, `rerender-dependencies.md`, `rerender-move-effect-to-event.md`, `rerender-split-combined-hooks.md`, `rerender-derived-state.md`, `rerender-functional-setstate.md`, `rerender-lazy-state-init.md`, `rerender-transitions.md`, `rerender-use-deferred-value.md`, `rerender-use-ref-transient-values.md`
- Rendering Performance: `rendering-animate-svg-wrapper.md`, `rendering-content-visibility.md`, `rendering-hoist-jsx.md`, `rendering-svg-precision.md`, `rendering-hydration-no-flicker.md`, `rendering-hydration-suppress-warning.md`, `rendering-activity.md`, `rendering-script-defer-async.md`, `rendering-conditional-render.md`, `rendering-resource-hints.md`, `rendering-usetransition-loading.md`
- JavaScript Performance: `js-batch-dom-css.md`, `js-index-maps.md`, `js-cache-property-access.md`, `js-cache-function-results.md`, `js-cache-storage.md`, `js-combine-iterations.md`, `js-request-idle-callback.md`, `js-length-check-first.md`, `js-early-exit.md`, `js-hoist-regexp.md`, `js-flatmap-filter.md`, `js-min-max-loop.md`, `js-set-map-lookups.md`, `js-tosorted-immutable.md`
- Advanced Patterns: `advanced-effect-event-deps.md`, `advanced-init-once.md`, `advanced-event-handler-refs.md`, `advanced-use-latest.md`
- Rule-set metadata: `_sections.md` (category titles, impacts, descriptions) and `_template.md` (template for a new rule); open when editing the rule set itself.

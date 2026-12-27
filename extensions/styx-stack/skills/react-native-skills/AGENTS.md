# React Native Skills

**Version 1.0.0** · Engineering · January 2026

For agents and LLMs maintaining, generating, or refactoring React Native
codebases; humans may also find it useful. 36 rules in 14 sections, ordered by
impact: core rendering and lists first, monorepo, imports, JavaScript, and
fonts last. This file
states every rule; the incorrect/correct code examples live in the detail
files at the end - open the relevant one before implementing in that area.
The same rules also exist as individual source files in `rules/` next to this
file.

## 1. Core Rendering - CRITICAL

Violations crash in production.

- **1.1 Never `&&` with potentially falsy values.** `{value && <C />}` renders
  `""` or `0` as text outside `<Text>` and hard-crashes. Use a ternary with
  `null`, explicit `!!value &&`, or an early return (clearest). Enable
  `react/jsx-no-leaked-render` from eslint-plugin-react to catch it.
- **1.2 Wrap strings in `<Text>`.** A string as a direct child of `<View>`
  crashes: "Text strings must be rendered within a <Text> component."

## 2. List Performance - HIGH

For virtualized lists (FlatList, LegendList, FlashList): smooth scrolling,
fast updates. With the React Compiler enabled, manual memoization (2.1, 2.5)
is less critical, but stable object references still matter.

- **2.1 No inline objects in `renderItem`.** Inline object/style props are new
  references every render and break `memo()`. Pass the item or primitives,
  derive styles inside the memoized child, hoist static styles to module
  scope.
- **2.2 Hoist callbacks to the list root** (MEDIUM). One stable callback
  instance, e.g. `useCallback((id) => handlePress(id), [handlePress])`; each
  item calls it with its unique id. Never create `() => handlePress(item.id)`
  inside `renderItem`.
- **2.3 Keep list items lightweight.** No queries or data fetching, no
  expensive computation, minimal hooks and Context access - the parent fetches
  once and passes pre-computed values. For shared values prefer Zustand
  selectors (only re-render when that value changes) over Context, and
  `Set.has` (Set created once at the root) over `Array.includes`. Items should
  be simple props-to-JSX functions.
- **2.4 Stable object references.** Don't map/filter data into new objects
  before passing it to a virtualized list - virtualization relies on reference
  stability, and new objects re-render every visible item (e.g. on each
  keystroke). Transform inside items; read dynamic values there via a Zustand
  selector (e.g. `s.keyword + '.' + tld.name`, `s.favorites.has(tld.id)`) so
  only the ~20 visible items re-render. A new array is fine if inner object
  references are stable (`tlds.toSorted(...)`). With the React Compiler,
  reading Context inside items is allowed - slightly slower than a Zustand
  selector, often negligibly.
- **2.5 Pass primitives to list items.** Strings/numbers/booleans enable
  `memo()` shallow comparison; an object prop compares by reference. Pass only
  the fields the item uses. For callbacks, hoist (2.2) or pass the id and
  handle the press in the child.
- **2.6 Virtualize any list.** LegendList or FlashList instead of `ScrollView`
  with mapped children, even for short lists (profiles, settings, feeds,
  search): only ~10-15 visible items mount instead of all 50. Set
  `keyExtractor` and `estimatedItemSize`; wrap `renderItem` in `useCallback`
  when not using the React Compiler.
- **2.7 Compressed images in lists.** Request thumbnails at 2x display size
  for retina (200×200 for a 100×100 cell, e.g. `?w=200&h=200&fit=cover`), not
  full-resolution files. Use `expo-image` or `SolitoImage` for caching and
  placeholders.
- **2.8 Item types for heterogeneous lists.** Give each item a discriminated
  `type` field and pass `getItemType={(item) => item.type}` with
  `recycleItems`, so headers/messages/images recycle in separate pools (no
  layout thrashing, TypeScript narrowing). Use `getEstimatedItemSize` per type
  (e.g. header 48, message 72, image 300).

## 3. Animation - HIGH

- **3.1 Animate `transform` and `opacity` only** (GPU, no layout). Never
  animate `width`, `height`, `top`, `left`, `margin`, or `padding`. Collapse
  with `scaleY` + opacity at fixed height and `transformOrigin: 'top'`; slide
  with `translateY`.
- **3.2 `useDerivedValue` over `useAnimatedReaction`** (MEDIUM) for deriving
  one shared value from another: declarative, automatic dependency tracking.
  Reserve `useAnimatedReaction` for side effects (haptics, logging, `runOnJS`).
- **3.3 `GestureDetector` for animated press states** (MEDIUM).
  `Gesture.Tap()` callbacks run on the UI thread as worklets; Pressable's
  `onPressIn`/`onPressOut` round-trip through JS. Store press state (0/1) in a
  shared value, derive scale via `interpolate(..., [0, 1], [1, 0.95])`, call
  JS via `runOnJS`, use `.set()`/`.get()` (8.2).

## 4. Scroll Performance - HIGH

- **4.1 Never track scroll position in `useState`** - scroll events fire per
  frame and state updates thrash rendering. Use a Reanimated shared value with
  `useAnimatedScrollHandler` for animation, or a ref for non-reactive
  tracking. `scrollEventThrottle={16}`; a higher value performs better but
  fires less often - unset it when precision matters more.

## 5. Navigation - HIGH

- **5.1 Native navigators, not JS ones.** Stacks:
  `@react-navigation/native-stack`, or expo-router's `Stack` (native-stack by
  default); avoid `@react-navigation/stack`. Tabs: `react-native-bottom-tabs`
  (`@bottom-tabs/react-navigation`) or expo-router `NativeTabs`
  (`expo-router/unstable-native-tabs`, `sf`/`md` icons); avoid
  `@react-navigation/bottom-tabs` when native feel matters. Native navigators
  use UINavigationController/Fragment: UI-thread transitions, iOS large
  titles, search bars, blur, safe areas, scroll-to-top on tab tap, PiP
  avoidance, platform accessibility. Prefer native header options (`title`,
  `headerLargeTitleEnabled`, `headerSearchBarOptions`) over a custom header
  component. On iOS, native tabs automatically enable
  `contentInsetAdjustmentBehavior` on the first root `ScrollView` of each tab;
  opt out with `disableAutomaticContentInsets` on the trigger.

## 6. React State - MEDIUM

- **6.1 Minimize state, derive values.** If a value can be computed from state
  or props, derive it during render (cart total/count, `fullName` from first
  and last name) instead of storing it and syncing with `useEffect`. State is
  the minimal source of truth; redundant state re-renders and drifts.
- **6.2 Fallback state instead of initial state.** Initialize with `undefined`
  and fall back with `??`: `const enabled = _enabled ?? fallbackEnabled`.
  State holds user intent only - `undefined` means "not chosen yet", so the
  fallback stays reactive to prop/server changes until the user interacts.
  Same pattern over server data (`_theme ?? data.theme`).
- **6.3 Dispatch updaters when next state depends on current.**
  `setCount((prev) => prev + 1)`, not `setCount(count + 1)` - avoids stale
  closures. For object state, compare inside the updater and return `prev`
  unchanged to skip the re-render. Primitive state needs no comparison; set it
  directly unless it depends on the current value.

## 7. State Architecture - MEDIUM

- **7.1 State must represent ground truth** (HIGH). `useState` and Reanimated
  shared values hold what is actually true (`pressed`, `progress`, `isOpen`),
  never derived visual output (`scale`, `opacity`, `translateY`, `height`).
  Derive visuals by computation or `interpolate`. One source of truth is
  easier to extend (more effects from the same state), debug (`pressed = 1`
  beats `scale = 0.95`), and reuse.

## 8. React Compiler - MEDIUM

Only when the React Compiler is enabled.

- **8.1 Destructure functions early in render** (HIGH). `const { push } =
  useRouter()`, destructure props (`{ onSave }`). Dotting in (`router.push()`,
  `props.onSave()`) keys the compiler cache on objects that change each
  render and breaks memoization; destructured functions are stable.
- **8.2 `.get()`/`.set()` for Reanimated shared values, not `.value`** (LOW).
  The compiler can't track property access; `.value` opts the component out.

## 9. User Interface - MEDIUM

- **9.1 Measuring views.** Combine `useLayoutEffect` (synchronous initial
  size: `ref.current?.getBoundingClientRect()` on RN 0.82+, `measure()`
  callback before) with `onLayout` for updates. Compare object sizes in a
  dispatch updater (6.3); set primitive dimensions directly.
- **9.2 Styling patterns.** Always `borderCurve: 'continuous'` with
  `borderRadius`. `gap` on the parent instead of margins on children;
  `padding` for space within, `gap` for space between.
  `experimental_backgroundImage: 'linear-gradient(...)'` instead of a gradient
  library. CSS `boxShadow` string instead of legacy `shadow*`/`elevation`.
  Limit font sizes; build hierarchy with `fontWeight` and grayscale color.
- **9.3 `contentInset` for dynamic ScrollView spacing** (LOW). Changing
  top/bottom space (keyboard, toolbars) via `contentInset` +
  `scrollIndicatorInsets` adjusts scroll bounds without layout recalculation;
  padding is fine for static spacing.
- **9.4 `contentInsetAdjustmentBehavior="automatic"`** on the root ScrollView
  for safe areas, instead of a `SafeAreaView` wrapper or manual inset padding.
  iOS handles dynamic safe areas natively and content scrolls behind the
  status bar.
- **9.5 `expo-image` for images** (HIGH), not React Native `Image`:
  memory-efficient caching, blurhash placeholders, progressive loading. Key
  props: `placeholder`, `contentFit` (`cover`/`contain`/`fill`/`scale-down`),
  `transition`, `priority` (`low`/`normal`/`high`), `cachePolicy`
  (`memory`/`disk`/`memory-disk`/`none`), `recyclingKey` for lists.
  Cross-platform: `SolitoImage` from `solito/image`.
- **9.6 Galeria for galleries/lightbox.** `@nandorojo/galeria` gives native
  shared-element transitions, pinch/double-tap zoom, pan-to-close, instead of
  a custom modal. `<Galeria urls={urls}>` wrapping `Galeria.Image` with
  `index`/`key`; supports a single image, low-res thumbnails with high-res
  fullscreen URLs, and FlashList grids. Works with any image component.
- **9.7 Native menus.** `zeego` (`zeego/dropdown-menu`, `zeego/context-menu`)
  instead of custom JS menus: `Root`/`Trigger`/`Content`/`Item` (`key`,
  `onSelect`, `destructive`), `ItemTitle`, `CheckboxItem` with
  `ItemIndicator`, submenus via `Sub`/`SubTrigger`/`SubContent`. Native
  accessibility and platform UX (HIGH).
- **9.8 Native modals over JS bottom sheets** (HIGH). `<Modal
  presentationStyle="formSheet">` or React Navigation v7's native form sheet
  (`presentation: 'formSheet'`, `sheetAllowedDetents: 'fitToContents'`):
  swipe-to-dismiss, keyboard avoidance, and accessibility built in.
- **9.9 `Pressable`, not Touchable** (LOW). Never `TouchableOpacity` or
  `TouchableHighlight`. Use `react-native-gesture-handler`'s Pressable inside
  scrollable lists (with its ScrollView) for gesture coordination. Animated
  press states: GestureDetector (3.3), not Pressable style callbacks.

## 10. Design System - MEDIUM

- **10.1 Compound components over polymorphic children.** A component that
  accepts a string child must be a dedicated `*Text` component. Buttons and
  the like compose explicitly: `Button` + `ButtonText` + `ButtonIcon`, never
  `children: string | ReactNode` with a runtime type check.

## 11. Monorepo - LOW

- **11.1 Native dependencies in the app directory** (CRITICAL for
  autolinking). Autolinking scans only the app's `node_modules`; a native
  package installed only in a shared package is never linked. The app must
  list it even if a shared package is what imports it.
- **11.2 Single dependency versions across the monorepo** (MEDIUM). One exact
  version per dependency in every package - no `^`/`~` ranges, no duplicates
  (duplicate bundles, runtime conflicts). Enforce with syncpack, or root
  overrides/resolutions (pnpm `overrides`, yarn resolutions, npm overrides).

## 12. Third-Party Dependencies - LOW

- **12.1 Import from the design system folder.** Re-export dependencies there
  (`@/components/view`, `@/components/text`, `@/components/button`) and import
  from it in app code, not directly from packages. Start with plain
  re-exports; customize later without touching app code.

## 13. JavaScript - LOW

- **13.1 Hoist `Intl` formatters** (LOW-MEDIUM). `Intl.DateTimeFormat`,
  `NumberFormat`, and `RelativeTimeFormat` are expensive to instantiate (they
  parse locale data) - create them at module scope when locale/options are
  static, `useMemo` when the locale is dynamic. Never inside render or loops.

## 14. Fonts - LOW

- **14.1 Load fonts natively at build time.** Use the `expo-font` config
  plugin to embed fonts instead of `useFonts`/`Font.loadAsync` - no async
  loading state at launch. After adding fonts, run `npx expo prebuild` and
  rebuild the native app.

## Detail Files

Full incorrect/correct examples, rationale, and documentation links, grouped
by section. Open with `muse.read` before implementing in that area.

- `~/workspace/custom-skills/vercel-agent-skills/react-native-rendering-and-lists.md`
  - sections 1-2: falsy-`&&` crash, strings in `<Text>`, and all eight list
  rules (inline objects, hoisted callbacks, lightweight items, stable
  references, primitive props, virtualizers, compressed images, item types).
- `~/workspace/custom-skills/vercel-agent-skills/react-native-animation-scroll-navigation.md`
  - sections 3-5: GPU animation properties, `useDerivedValue`,
  GestureDetector press states, scroll position without state, native stack
  and tab navigators with their documentation links.
- `~/workspace/custom-skills/vercel-agent-skills/react-native-state-and-compiler.md`
  - sections 6-8: deriving instead of storing state, fallback state, dispatch
  updaters, ground-truth state, React Compiler destructuring and shared-value
  `.get()`/`.set()`.
- `~/workspace/custom-skills/vercel-agent-skills/react-native-ui-and-design-system.md`
  - sections 9-10: measuring views, styling patterns, `contentInset` and safe
  areas, expo-image, Galeria, zeego menus, native modals, Pressable, compound
  components.
- `~/workspace/custom-skills/vercel-agent-skills/react-native-monorepo-deps-js-fonts.md`
  - sections 11-14 plus the reference list (react.dev, reactnative.dev,
  Reanimated, Gesture Handler, Expo, LegendList, Galeria, zeego): monorepo
  native deps and single versions, design-system re-exports, hoisted `Intl`
  formatters, build-time fonts.

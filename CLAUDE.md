# CLAUDE.md

Guidance for AI coding assistants working in this repository.

A React + TypeScript page with a table of food and drinks whose prices update live. Price updates arrive over a WebSocket. Details of unknown items are fetched over HTTP (at most once every 5 s) before the item is added to the table.

## Commands

- `pnpm dev` runs the app (Vite) and the data server (`data-server.mjs`, port 3000) in parallel
- `pnpm build` runs `tsc --noEmit`, then `vite build` into `dist`
- `pnpm test` runs Vitest
- `pnpm lint` runs Oxlint (type-aware), then `prettier --check`; `pnpm format` runs `prettier --write`
- A husky `pre-commit` hook runs `pnpm lint && pnpm vitest run && pnpm build`; a failing check blocks the commit. Never bypass it with `--no-verify`.

## Stack

Vite · React 19 · TypeScript 7 (strict) · Blueprint (`@blueprintjs/core`) · TanStack Table · Jotai · Effect (network layer only) · Vitest · built-in `Intl` for formatting · Oxlint + Prettier.

Oxlint instead of ESLint: `typescript-eslint` supports only `typescript <6.1`, and TypeScript 7 has no JS compiler API for it. Oxlint does not need that API, and its type-aware rules run on TypeScript 7 through `oxlint-tsgolint`. The layer rule (`src/core` imports no Effect, React, Jotai or other layers) is enforced in `.oxlintrc.json`.

## Architecture

```
WebSocket ─► validate each tuple ─► onPriceUpdate(id, price, currency, now)
  known id   ─► update the item atom (only if a value changed)
  unknown id ─► pending entry (keeps the latest price) ─► fetch scheduler (≥ 5 s, batched)
  HTTP ─► validate ─► merge with the pending price ─► add the item
  item list (derived) ─► TanStack sort + filter ─► row ids ─► <ItemRow id> ─► memoized cells
```

Pure core, side effects at the edges:

- `src/core`: pure functions with unit tests: formatters, country → flag, pending/merge logic, and the scheduler decision (`state + now → what to fetch and when`). Time is always passed in as `now`. No React, no I/O, no Effect.
- `src/infra`: side effects, written with Effect: the WebSocket `Stream` with reconnect (`Schedule`: exponential backoff, jitter, cap), the HTTP client with timeout, `Schema` decoding of WS messages and `/items` responses, the scheduler timer. Everything is interrupted on unmount and is safe under StrictMode double mounting.
- `src/state`: Jotai: `itemAtomFamily(id)`, `idsAtom`, derived `itemListAtom`, `connectionStatusAtom`, `droppedCountAtom`, `todayAtom` (moves at local midnight). `useSync` starts the infra sync engine and copies its state into the atoms.
- `src/ui`: Blueprint `HTMLTable`, `Tag`, `InputGroup`. TanStack Table handles sorting and filtering only (its own state); column values are the displayed text, so the filter matches what the user sees. Rows are keyed by id and each `<ItemRow>` subscribes to its own atom. Each cell is a `React.memo` component with primitive props, so a cell re-renders only when its own value changes.
- The WS and HTTP base URL comes from `import.meta.env`, with `localhost:3000` as the default.

## Design decisions

| Topic                            | Decision                                                             | Reason                                                                                                                                                                                                            |
| -------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Effect                           | Only in `src/infra`                                                  | Retry, reconnect, timeout and cancellation are where Effect pays off. The core stays plain, easy-to-test functions.                                                                                               |
| Price sort with mixed currencies | Currency first, then amount                                          | No conversion rate is given; an invented rate would make the order look accurate when it is not.                                                                                                                  |
| `ENG` cuisine code               | Maps to 🇬🇧                                                           | `ENG` is not an ISO 3166 code. Unknown codes are shown as text.                                                                                                                                                   |
| HTTP 400                         | Split the batch in halves until the bad id is isolated, then drop it | One bad id poisons the whole batch; splitting saves the valid ids. Dropped ids are logged and counted in the status bar, and new ids never join a suspect batch. A dropped id may be requested again after 5 min. |
| Same price received again        | Last update is refreshed                                             | Each WS message is an update event. The price cell does not re-render.                                                                                                                                            |
| Disconnected WebSocket           | Table marked as stale                                                | A stale price must never look live.                                                                                                                                                                               |
| Flags                            | Own alpha-3 → alpha-2 map for the codes in the data                  | Smaller and more explicit than a full country library.                                                                                                                                                            |

## Invariants

- **Throttle, not debounce.** At most one `/items` request per 5 s, with `lastRequestAt` set before sending. At most one request in flight and at most 100 ids per batch. Ids already in flight are not re-queued. Ids missing from a 200 response get an attempt counter and are dropped after 3 misses. A dropped id (from a 400 or after 3 misses) is ignored for 5 min, then may be requested again, so a bad id costs at most one batch split every 5 min.
- **Validate at the boundary.** Each WS tuple is validated on its own, so one bad tuple does not drop the rest. Both a single tuple and an array of tuples are accepted. Invalid input is logged and ignored. `createdAt` must parse to a valid date and prices must be finite numbers, because `Intl` throws on an invalid `Date`. Check `response.ok` and the content-type before `.json()`, because error bodies are HTML.
- **No needless re-renders.** A cell re-renders only when its own value changes; check with the React DevTools Profiler.
- **Never white-screen.** An ErrorBoundary wraps the table, and there is an empty state while data arrives.

## Formatting (covered by unit tests)

- Price uses `Intl.NumberFormat("cs-CZ", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 })`. It outputs U+00A0 (no-break space) as the thousands separator and before the currency sign, and tests expect it.
  `12 CZK → 12 Kč` · `4.2 EUR → 4,2 €` · `0.69 CZK → 0,69 Kč` · `56.123 CZK → 56,12 Kč` · `1234 CZK → 1 234 Kč` · `9876543.2 EUR → 9 876 543,2 €`
- Creation date: today `23:59`, this year `31. 12.`, older `31. 12. 2000`.
- Last update: today `23:59:59`, then the same as Creation date. Both are relative to the local `now`.
- The filter matches the displayed text (`1 234 Kč`, `Vegan`, `Food`). It is case-insensitive and debounced, and a row matches if any column matches. Sorting is stable. No pagination.

## Data server (`data-server.mjs`)

- HTTP and WS share port 3000. CORS is `*`, so no dev proxy is needed.
- 144 items, `item-0` … `item-143`. Every 600 ms, with 50 % probability, it sends 0–5 tuples `[id, price, currency]`; the array can be empty. Prices can carry float noise. It only sends CZK, but EUR is supported.
- `createdAt` is the server start time for every item.
- `/items`: non-GET → 405; missing `id` → 404; any unknown id → 400 for the whole batch; duplicate ids are deduplicated; the response is sorted by id. HTTP never returns prices.
- No heartbeat and no fault injection. Resilience is tested by stopping and restarting the server.

## Conventions

- Conventional Commits, small focused commits.
- New logic in `src/core` comes with a unit test. Scheduler tests use Vitest fake timers.
- Ask before adding a dependency.
- No `any`, explicit or leaking (e.g. from `JSON.parse`): use `unknown` and decode. No `console.log`; `console.warn` / `console.error` only, for rejected input and failures. Both are enforced by Oxlint.
- Imports: across layers use the `@/` alias (`@/core/types`), so the layer is visible at a glance. Within the same folder use relative imports (`./format`). `src/core` never imports from `@/infra`, `@/state` or `@/ui`.

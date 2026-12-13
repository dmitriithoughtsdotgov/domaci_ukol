# Menu prices

A live table of food and drinks. Prices arrive over a WebSocket; details of items the page has not seen yet are fetched over HTTP, at most once every 5 seconds, and the item is added with the latest price it received.

## Run

Requires Node 22.22+, 24.15+ or 26+, and pnpm 11+.

```bash
pnpm install
pnpm dev        # app on http://localhost:5173 + data server on :3000
```

| Command        | What it does                                                                |
| -------------- | --------------------------------------------------------------------------- |
| `pnpm dev`     | runs `dev:app` (Vite) and `dev:data-server` (`data-server.mjs`) in parallel |
| `pnpm test`    | Vitest (`pnpm vitest run` for a single run)                                 |
| `pnpm lint`    | Oxlint (type-aware) + Prettier check                                        |
| `pnpm build`   | type check + static build into `dist`                                       |
| `pnpm preview` | serves `dist`; start the data server separately with `pnpm dev:data-server` |

The data server URL defaults to `http://localhost:3000` (the WebSocket uses the same host). Override it with `VITE_API_URL` in `.env.local`.

A husky pre-commit hook runs lint, tests and build.

### Flags on Windows

Chrome on Windows does not render flag emoji, so the page uses [`country-flag-emoji-polyfill`](https://github.com/talkjs/country-flag-emoji-polyfill). It loads a small flag font (78 kB) only in browsers without flag support, and the font is served from our own build (`dist/assets`), not from a CDN.

## Stack

React 19 · TypeScript 7 (strict) · Vite · Blueprint · TanStack Table · Jotai · Effect (network layer only) · Vitest · `Intl` for formatting · Oxlint + Prettier.

## Architecture

```
WebSocket ─► decode each tuple ─► known item:   update its atom
                                └► unknown item: remember the price ─► scheduler (≤ 1 request / 5 s, ≤ 100 ids)
HTTP /items ─► decode ─► merge with the remembered price ─► add the item
items ─► TanStack sort + filter ─► row ids ─► <ItemRow id> ─► memoized cells
```

Pure logic in the middle, side effects at the edges. Each layer only imports the ones below it; `src/core` importing React, Effect, Jotai or another layer is a lint error.

| Folder      | What is in it                                                                                                                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core`  | Pure functions with unit tests: price and date formatting, country → flag, merging prices with details, and the request scheduler (`state + now → send / wait / idle`). Time is always passed in, so nothing depends on the clock. |
| `src/infra` | Side effects in Effect: WebSocket stream with reconnect, `/items` client with timeout, `Schema` decoding, and the sync engine that runs the scheduler. Stopping it closes the socket and aborts the request.                       |
| `src/state` | Jotai: one atom per item, the list of ids, connection status, unavailable-id count, and "today" (moves at local midnight). `useSync` starts the engine on mount and stops it on unmount.                                           |
| `src/ui`    | Blueprint table, TanStack Table for sorting and filtering, memoized cells, status bar, ErrorBoundary.                                                                                                                              |

### How only changed cells re-render

- Every item has its own atom, and `ItemRow` subscribes only to its own. A new price for item A does not touch row B.
- Unchanged items keep the same object, and Jotai ignores a set with the same object.
- Cells are `React.memo` components with primitive props (strings and booleans). When a price arrives, the row re-renders, but only the **Price** and **Last update** cells receive new props.
- The table component itself re-renders on every update so TanStack can re-sort; rows are memoized by id, so that stops at the row.

## Decisions

| Topic                            | Decision                                                                                    | Why                                                                                                                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request throttle                 | Throttle, not debounce: the request time is stored **before** sending                       | Prices arrive every 600 ms, so a debounce would never fire. A failed request still counts, so a down server is not hammered.                                                                                   |
| One request in flight            | The next request waits for the previous one to finish                                       | Our rule on top of the task (which only says "at most once every 5 s"). It keeps the scheduler state simple, responses never arrive out of order, and a slow server gets no extra load.                        |
| HTTP timeout                     | 10 s (`REQUEST_TIMEOUT` in `src/infra/http.ts`)                                             | The upper bound on how long a hung server can block new items. Longer than the 5 s interval, so a slow but healthy response is not cut off.                                                                    |
| No React Query for `/items`      | The request is part of the sync pipeline                                                    | The WebSocket triggers it, and it needs the 5 s throttle, batching and splitting on 400, which React Query does not do. The data already lives in Jotai; a second cache of it would be redundant.              |
| HTTP 400                         | Split the batch in halves until the bad id is alone, then drop it                           | One unknown id rejects the whole batch. Splitting saves the good ids in a few requests. New ids never join a suspect batch; the two take turns. The dropped id is tried again after 5 minutes at the earliest. |
| Id missing from a 200            | Retried, dropped after 3 attempts                                                           | Not refetched on every price. Dropped ids are counted in the status bar and tried again after 5 minutes at the earliest, in case the server learns them later.                                                 |
| Network error / timeout / 5xx    | Batch goes back to the front of the queue, no attempt counted                               | Not the ids' fault.                                                                                                                                                                                            |
| WebSocket reconnect              | Exponential backoff from 0.5 s, jitter, capped at 10 s, reset after a connect               | Recovers quickly from a blip without flooding a server that is down.                                                                                                                                           |
| Disconnected                     | Status bar says so and the table is dimmed                                                  | A stale price must never look live (trading context).                                                                                                                                                          |
| Validation                       | Every WS tuple and every `/items` entry is decoded on its own                               | One bad entry does not drop the rest. Invalid input is logged and ignored. Non-finite prices and invalid dates are rejected, as `Intl` would fail on them.                                                     |
| Price sort with mixed currencies | Currency first, then amount                                                                 | No exchange rate is given; an invented one would make the order look accurate when it is not.                                                                                                                  |
| Filter                           | Matches the text on screen (`1 234 Kč`, `Vegan`, `Food`), case-insensitive, 200 ms debounce | The user filters by what they see. A typed space also matches the no-break space `Intl` puts in prices. Cuisine matches the country name and code (`China (CHN)`), shown as the flag's tooltip.                |
| Same price received again        | Last update still moves                                                                     | Every WS message is an update event. The price cell does not re-render.                                                                                                                                        |
| `ENG` cuisine                    | 🇬🇧 flag, labelled "England"                                                                 | `ENG` is not an ISO 3166 code. Unknown codes are shown as text.                                                                                                                                                |
| Flags on Windows                 | `country-flag-emoji-polyfill`, font served from `dist` (no CDN)                             | Chrome on Windows has no flag emoji. The 78 kB font loads only on browsers that need it.                                                                                                                       |
| Effect                           | Only in `src/infra`                                                                         | Reconnect, timeout, cancellation and concurrency are where it pays off. The core stays plain functions that are easy to test and explain.                                                                      |
| Oxlint instead of ESLint         |                                                                                             | `typescript-eslint` does not support TypeScript 7; Oxlint's type-aware rules do.                                                                                                                               |

## Checking the requirements

- **At most one request per 5 s:** scheduler unit tests (`src/core/scheduler.test.ts`), the engine test with fake timers (`src/infra/sync.test.ts`), and the Network tab in DevTools.
- **Only changed cells re-render:** React DevTools Profiler with "Highlight updates" on; a price update highlights only the Price and Last update cells of that row.
- **Errors:** stop the data server: the status turns to "Disconnected" and the table dims; start it again: it reconnects and goes back to "Live". Garbage input is covered by `src/infra/schema.test.ts`. An ErrorBoundary wraps the table.
- **Formatting:** `src/core/format.test.ts` covers every example from the task.

## Next steps

- Currency conversion: prices now sort by currency, then amount. One order by value needs an exchange rate, and so a business decision on where the rate comes from and how fresh it must be.
- Small screens: below ~600 px the seven columns get too narrow. Either scroll the table horizontally with a sticky Name column, or switch to one card per item.
- Virtualize rows if the item count grows into thousands (no pagination is a requirement).
- Mark a single row as stale when its price has not changed for a while (the threshold is a business decision), not only the whole table on disconnect.
- Report dropped ids to monitoring, not only as a count in the status bar.
- An end-to-end test (Playwright) for disconnect and reconnect against the real data server.

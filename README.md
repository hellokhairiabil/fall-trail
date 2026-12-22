# falltrail

List your services and the hits between them, then take one down. falltrail shows which flows break, which ones only wait, and which keep running.

![Taking payment-api down breaks Checkout at hit 3, while View orders and Browse items keep running](docs/replay.gif)

An architecture diagram shows what is connected. It does not show what happens when one part stops, and guessing that from the arrows goes wrong in two common cases:

- **One service, many flows.** When payment-api goes down, Checkout breaks. View orders keeps working, although both go through order-api.
- **A queue in between.** When notif-worker goes down, Checkout still finishes. The message waits in the queue and the email is late.

## Run it

```sh
git clone https://github.com/hellokhairiabil/fall-trail
cd fall-trail
npm install
npm run dev
```

It needs Node 22.12 or newer. `npm run build` writes a static site to `dist`, which any static host can serve. Here that is Cloudflare Workers, set up in `wrangler.jsonc`: every push to `main` is built with `npm run build` and put online with `npx wrangler deploy`.

## Using it

- Press **Take payment-api down** for a first look, or flip the switch next to any service.
- Press a service on the map for its address and endpoints. One endpoint can go down on its own.
- Pick a flow and press **Play** to follow its hits one at a time.
- Type your own services and flows in the list. The map redraws while you type. A row that makes no sense says why, and the other flows keep working.

Edits live in the page only, so a refresh brings the example back. Nothing you type leaves your browser.

## How impact is worked out

Each flow runs on its own, hit by hit. A hit on something that is down breaks the flow. The failure then walks back to whoever made that hit, and to whoever called them, until it reaches the start of the flow or a queue. A queue stops it: the message stays put, and the sender never notices. Branches that do not touch the break carry on.

| What is down | What happens | What keeps running |
| --- | --- | --- |
| A backend that is called directly | Its callers fail, back to the frontend or to the nearest queue | Flows that do not use it |
| A backend behind a queue | Messages pile up and the flow is delayed | The sender and everyone before it |
| A queue | The sender fails and the readers sit idle | Flows that do not use it |
| One endpoint | The same as a backend, but only in flows that call it | The other endpoints |
| The service a flow starts from | That flow cannot start | The rest is healthy, but sits idle |

### What it leaves out

Every hit counts as required, so there are no retries, timeouts or fallbacks. One thing goes down at a time. There are no databases, and no numbers for load or latency. It tells you who is affected, not for how long.

## How it is built

TypeScript and React, with React Flow for the canvas, dagre for the ranks, and Tailwind. There is no server, and the page makes no requests after it loads. The JavaScript is about 180 KB gzipped.

Three decisions shaped it:

- **The list is the only source.** The map, the outcome and the replay are worked out from it on every change and never stored, so they cannot disagree with it.
- **The replay computes nothing.** The simulation returns the steps it took, and the replay plays those back. What you see moving is what was worked out.
- **Nothing is lit while nothing is wrong.** The look comes from control room panels, where a healthy board stays quiet. Colour only means state, and every state also has a word.

The code is split by feature. Each feature is a folder with its code and an `index.ts` that is its only public door. Features never import files from inside another feature.

```
src/features/
  project/         services, hits and flows, the example, and why a row does not make sense
  simulation/      runs a flow with one thing down and returns the outcome and its steps
  graph/           ranks, line routing, and the board
  summary/         the outcome in words
  playback/        replays the steps
  service-list/    the form everything starts from
  service-detail/  address, endpoints, and switches for one service
```

## Tests

```sh
npm test            # impact rules, row checks, edits, layout and wording
npm run test:e2e    # the main paths in a browser, at desktop and phone size
```

The browser tests need Chromium once: `npx playwright install chromium`.

## License

MIT

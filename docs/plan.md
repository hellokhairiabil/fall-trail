# falltrail plan, v0.1.0

falltrail answers one question about a system: if this service goes down, what falls with it and what keeps running? You list services and the hits between them, the map draws itself, and taking one service down shows which flows break.

## Rules that hold everywhere

- The list is the only source of truth. The map, the outcome and the replay are worked out from it and never stored.
- Impact is worked out per flow. A failure walks back to whoever made the call, and a queue stops it.
- Nothing is lit while nothing is wrong. Colour only ever means state, and every state also has a word.
- The app is a static page. After it loads it makes no requests.
- Examples are made up and use the reserved `.example` domain.

## Architecture

The code is organised by feature. Each feature is one folder with its own code, tests and an `index.ts` that is its only public door. A feature never imports files from inside another feature.

## Features, in the order they are built

1. project holds the data model (services, hits, flows), the example shop, the edits you can make, and the check that says why a flow cannot be simulated yet.
2. simulation takes one flow and one thing that is down, and returns what happens to the flow, to each service, and the steps in order.
3. graph lays services out by rank, routes the lines around them, and draws the board.
4. summary says the outcome in words.
5. service-list is where services and hits are typed, and where a service is switched off.
6. playback replays the steps from the simulation. It computes nothing itself, so it cannot disagree with the summary.
7. service-detail shows one service with its address and endpoints, and takes the service or one endpoint down.

## Done when

- The example opens filled in, and one click shows a first outcome.
- Editing the list redraws the map with no extra step.
- Every service shows its address, and every endpoint its full address.
- The table of expected outcomes in `simulate.test.ts` holds.
- Replay follows the hits, stops at the break, and can be run again.
- A hit that makes no sense is marked in its row with the reason, and other flows still work.
- On a 390 px wide screen the example can be read, broken and edited without zooming.
- Status never depends on colour alone, and nothing moves when the system asks for reduced motion.

## Not in this version

Databases, load and latency numbers, retries and fallbacks, more than one failure at a time, frontends calling frontends, reading services from code, sharing links, dark mode.

## Known gaps

- Hit numbers can cover each other when two services call each other several times in one flow.
- On a very dense map, lines from different services can share a stretch.
- Removing a row leaves keyboard focus nowhere, and the list comes before the main button in tab order.
- Browser tests run in Chromium only. Safari and Firefox have not been checked.

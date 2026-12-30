# Challenge 07: Sleigh Bay Rollback

This application implements the official [Challenge 07](https://github.com/diagrid-labs/advent-of-workflow/issues/14). The `sleigh-bay-rollback` workflow chains four reservation activities in order, each scheduled with a Dapr Workflow SDK retry policy. When pilot assignment exhausts its retries, the workflow releases only the reservations that completed, in reverse order, and returns a `compensated` result.

## Architecture

- Node.js 24, strict TypeScript and `@dapr/dapr@3.19.0`
- `reserve-stock`, `reserve-wrapping-line`, `reserve-sleigh-bay` and `assign-pilot` run sequentially with an explicit retry policy at each call.
- With the official input, the first three reservations succeed and `assign-pilot` fails on every attempt.
- The workflow tracks completed steps and schedules `release-sleigh-bay`, `release-wrapping-line` and `release-stock` in reverse completion order.
- Compensation activities are separate activities and have no retry policy.
- The workflow returns a completed result with status `compensated`, rather than failing.
- Dapr Workflow state uses the Redis-backed `statestore` component.

```mermaid
flowchart TD
  Input["BK-12 booking"] --> Stock["reserve-stock (retry policy)"]
  Stock --> Wrapping["reserve-wrapping-line (retry policy)"]
  Wrapping --> Bay["reserve-sleigh-bay (retry policy)"]
  Bay --> Pilot["assign-pilot (retry policy)"]
  Pilot -->|success| Booked["booked"]
  Pilot -->|retries exhausted| ReleaseBay["release-sleigh-bay"]
  ReleaseBay --> ReleaseWrapping["release-wrapping-line"]
  ReleaseWrapping --> ReleaseStock["release-stock"]
  ReleaseStock --> Compensated["compensated result"]
```

## Prerequisites

- Node.js 24
- Dapr CLI and Dapr Runtime 1.19+
- Docker with Dapr's local Redis and placement/scheduler services available
- Dapr Dev Dashboard for the required screenshot

## Install and validate

```sh
cd challenge-07
npm install
npm run build
npm run lint
npm run format
npm run test:unit
```

## Run the application

From `challenge-07/`, start the app and Dapr sidecar:

```sh
dapr run -f dapr.yaml
```

## Run the official booking

Start the workflow with the official input:

```sh
curl -sS -X POST http://127.0.0.1:5107/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"sleigh-booking-bk-12","bookingId":"BK-12","toy":"TRAIN","quantity":40,"wrappingLine":"WL-2","sleighBay":"BAY-4","pilot":"Rudolph","pilotAvailable":false}'
```

Wait for the workflow:

```sh
curl -sS -X POST http://127.0.0.1:5107/wait/sleigh-booking-bk-12 \
  -H 'content-type: application/json' \
  -d '{"timeout":45}'
```

## Run the integration test

Keep the app and Dapr sidecar running, then from `challenge-07/` run:

```sh
npm run test:integration
```

The test runs against Dapr OSS and verifies the completed compensated result, the retry exhaustion and the reverse compensation order. Completed instances are retained for inspection.

## Capture the required evidence

1. Keep the Dapr app and Dev Dashboard running. Open [http://localhost:9090](http://localhost:9090).
2. Select **Workflows**, open `sleigh-booking-bk-12`, and scroll to **Event History**.
3. Capture the reservation sequence, failed/retried pilot assignment and compensation activities in reverse order: `release-sleigh-bay`, `release-wrapping-line`, `release-stock`.
4. Keep the instance; do not purge it.

One screenshot of the Event History is required. A partial screenshot is accepted if the history does not fit on one screen.

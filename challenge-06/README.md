# Challenge 06: Vacuum Tube Failure

This application implements the official [Challenge 06](https://github.com/diagrid-labs/advent-of-workflow/issues/13). The `vacuum-tube-bank` workflow fans out one `test-tube` activity per tube, attaches the SDK retry policy when scheduling each activity, and waits for all tests together. Every attempt count is read from and written to the Dapr `statestore`, keyed by the workflow instance ID and tube ID. After fan-in, the workflow calls `order-replacement` once without a retry policy and records the expected supplier failure.

## Architecture

- Node.js 24, strict TypeScript and `@dapr/dapr@3.19.0`
- Redis-backed Dapr state store (`statestore`) stores attempt counts across app restarts.
- `test-tube` increments the persisted counter and fails until the configured `failFirst` attempts have been used.
- The workflow schedules all tube tests with a `RetryPolicy` before yielding on `ctx.whenAll`.
- `order-replacement` is scheduled without retry options. The SDK reports activity failures as retryable by default, so the dedicated `SupplierClosedError` is caught by the workflow and the known reason is recorded.
- Each run needs a new workflow instance ID so state counts start at zero for that run.

```mermaid
flowchart LR
  Input["Bank B-3"] --> FanOut{{"Schedule all test-tube activities with retry policy"}}
  FanOut --> T1["test-tube T1"]
  FanOut --> T2["test-tube T2"]
  FanOut --> T3["test-tube T3"]
  FanOut --> T4["test-tube T4"]
  FanOut --> T5["test-tube T5"]
  FanOut --> T6["test-tube T6"]
  T1 --> Join{{"whenAll"}}
  T2 --> Join
  T3 --> Join
  T4 --> Join
  T5 --> Join
  T6 --> Join
  Join --> Order["order-replacement (no retry policy)"]
  Order -->|success| Report["Bank report"]
  Order -->|supplier closed; catch and record| Report
```

## Prerequisites

- Node.js 24
- Dapr CLI and Dapr Runtime 1.19+
- Docker with Dapr's local Redis and placement/scheduler services available
- Dapr Dev Dashboard for the required screenshot

## Install and validate

```sh
cd challenge-06
npm install
npm run build
npm run lint
npm run format
npm run test:unit
```

## Run the application

From `challenge-06/`, start the app and Dapr sidecar:

```sh
dapr run -f dapr.yaml
```

## Run the official bank test

Use a new instance ID for every run:

```sh
curl -sS -X POST http://127.0.0.1:5106/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"vacuum-bank-b3","bankId":"B-3","tubes":[{"tubeId":"T1","failFirst":2},{"tubeId":"T2","failFirst":0},{"tubeId":"T3","failFirst":1},{"tubeId":"T4","failFirst":0},{"tubeId":"T5","failFirst":2},{"tubeId":"T6","failFirst":0}],"supplier":"closed"}'
```

Wait for the workflow result:

```sh
curl -sS -X POST http://127.0.0.1:5106/wait/vacuum-bank-b3 \
  -H 'content-type: application/json' \
  -d '{"timeout":45}'
```

## Run the integration test

Keep the app and Dapr sidecar running, then from `challenge-06/` run:

```sh
npm run test:integration
```

The test executes against local Dapr OSS and checks the persisted retry counts, fan-in report, worn tube order and recorded supplier failure. It leaves its completed workflow instance and state entries in place.

## Capture the required evidence

1. Keep the app and Dev Dashboard running. Open [http://localhost:9090](http://localhost:9090).
2. Select **Workflows**, open the completed `vacuum-bank-b3` instance and scroll to **Event History**.
3. Capture the parallel `test-tube` activities and the workflow completion. The history may show retries as failed attempts, retry timers and rescheduled activities.
4. Keep the instance; do not purge it.

One screenshot of the Event History is required. A partial screenshot is accepted if the history does not fit on one screen.

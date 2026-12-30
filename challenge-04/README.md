# Challenge 04: Reindeer Telemetry Array

This application implements the official [Challenge 04](https://github.com/diagrid-labs/advent-of-workflow/issues/11). The `reindeer-telemetry-array` workflow reads one telemetry row per generation using the `read-telemetry` activity. It carries alerts and the next cycle into the SDK's Continue-as-New API, using a Dapr durable timer between generations. The same workflow instance ID is retained while each generation starts with fresh history.

## Architecture

- Node.js 24, strict TypeScript and `@dapr/dapr@3.19.0`
- `reindeer-telemetry-array` runs exactly one cycle per generation.
- `read-telemetry` returns the official Comet reading for the requested cycle.
- Heart rate above 85 and harness tension above 400 produce alerts.
- `flight-ready` takes precedence over `budget-exhausted`.
- A two-second Dapr durable timer runs between non-terminal cycles.
- Redis-backed Dapr Workflow state.

## Prerequisites

- Node.js 24
- Dapr CLI and Dapr Runtime 1.19+
- Docker with Dapr's Redis and placement/scheduler services running
- Dapr Dev Dashboard for the required screenshot

## Install and validate

```sh
cd challenge-04
npm install
npm run build
npm run lint
npm run format
npm run test:unit
```

## Run the application

From `challenge-04/`, start the app and its Dapr sidecar:

```sh
dapr run -f dapr.yaml
```

In another terminal, start the Dashboard:

```sh
diagrid-dev-dashboard --port 9090
```

Open [http://localhost:9090](http://localhost:9090).

## Run the official monitor

Start the workflow with the official input and an instance ID for the screenshot:

```sh
curl -sS -X POST http://127.0.0.1:5104/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"comet-telemetry-challenge-04","reindeer":"Comet","cycle":1,"cycleBudget":6,"alerts":[]}'
```

Wait for the workflow to complete:

```sh
curl -sS -X POST http://127.0.0.1:5104/wait/comet-telemetry-challenge-04 \
  -H 'content-type: application/json' \
  -d '{"timeout":45}'
```

The result contains `cyclesRun`, `alertCount`, `alerts` and `status`. The workflow input itself excludes `instanceId`; the HTTP start endpoint uses that value only as the Dapr instance ID.

## Run the integration test

Keep the app and Dapr sidecar running, then from `challenge-04/` run:

```sh
npm run test:integration
```

The test starts a real workflow against the running local Dapr runtime, waits for completion and checks the final result and persisted instance status. It intentionally leaves the completed workflow instance in place.

## Capture the required evidence

1. Keep the Dapr app and Dashboard running, then open [http://localhost:9090](http://localhost:9090).
2. Select **Workflows**, open the completed `comet-telemetry-challenge-04` instance, and scroll to **Event History**.
3. Capture a generation showing the **Continue-as-New** event, or capture the final generation with its short, fresh history. The final generation is one telemetry activity and completion.
4. Include the instance ID and Event History in the screenshot. A partial screenshot is accepted if the history does not fit on one screen.
5. Keep the instance; do not purge it.

# Challenge 05: The District Relay

This application implements the official [Challenge 05](https://github.com/diagrid-labs/advent-of-workflow/issues/12). The `district-relay` parent workflow starts one `district-delivery` child workflow for each district using the Dapr Workflow SDK's `callChildWorkflow` API. Every child runs `load-roster`, `allocate-capacity` and `seal-manifest`, then returns its district result. The parent waits for all children and calculates the station totals from their returned results.

## Architecture

- Node.js 24, strict TypeScript and `@dapr/dapr@3.19.0`
- `district-relay` starts child instances with stable IDs derived from the parent instance ID and district position.
- Each child runs the three district activities in order; the parent waits for every child and preserves input order.
- `allocate-capacity` calculates `Math.ceil(households / 50)`.
- Dapr Workflow state is stored in Redis.

```mermaid
flowchart TD
  Input["PLAN-24: districts"] --> Parent["district-relay"]
  Parent --> Child1["district-delivery: north-ridge"]
  Parent --> Child2["district-delivery: glacier-bay"]
  Parent --> Child3["district-delivery: aurora-flats"]
  Child1 --> L1["load-roster"] --> A1["allocate-capacity"] --> S1["seal-manifest"]
  Child2 --> L2["load-roster"] --> A2["allocate-capacity"] --> S2["seal-manifest"]
  Child3 --> L3["load-roster"] --> A3["allocate-capacity"] --> S3["seal-manifest"]
  S1 --> Join{{"wait for all child workflows"}}
  S2 --> Join
  S3 --> Join
  Join --> Output["station-wide plan and totals"]
```

## Prerequisites

- Node.js 24
- Dapr CLI and Dapr Runtime 1.19+
- Docker with the local Dapr Redis and placement/scheduler services available
- Dapr Dev Dashboard for the required screenshot

## Install and validate

```sh
cd challenge-05
npm install
npm run build
npm run lint
npm run format
npm run test:unit
```

## Run the application

From `challenge-05/`, start the app and its Dapr sidecar:

```sh
dapr run -f dapr.yaml
```

The app listens on `http://127.0.0.1:5105`.

## Run the official plan

Start the parent workflow with the official input:

```sh
curl -sS -X POST http://127.0.0.1:5105/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"district-relay-plan-24","planId":"PLAN-24","districts":[{"district":"north-ridge","households":120},{"district":"glacier-bay","households":75},{"district":"aurora-flats","households":210}]}'
```

Wait for the parent and its child workflows:

```sh
curl -sS -X POST http://127.0.0.1:5105/wait/district-relay-plan-24 \
  -H 'content-type: application/json' \
  -d '{"timeout":45}'
```

The response output contains the input-order district plans, total households and `totalSleighLoads`.

## Run the integration test

Keep the app and Dapr sidecar running, then from `challenge-05/` run:

```sh
npm run test:integration
```

The test executes the parent and all three child workflow instances against local Dapr OSS, checks the parent output and verifies each child completed with the results it returned. It leaves the completed instances available for inspection.

## Capture the required evidence

1. Keep the Dapr app and Dev Dashboard running. Open [http://localhost:9090](http://localhost:9090).
2. Select **Workflows** and open the parent instance `district-relay-plan-24`.
3. Scroll to **Event History** and capture the events showing the three `district-delivery` child workflows being started and completing.
4. Keep the parent and child instances; do not purge them.

One screenshot of the parent's Event History is required. A partial screenshot is accepted if the history does not fit on one screen.

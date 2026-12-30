# Challenge 09 — Firmware Upgrade, Engines Running

Implementation of durable workflow versioning using TypeScript,
Dapr OSS and the Dapr JavaScript SDK 3.19.0.

## Architecture

- V1: waits for dispatch and executes plan-region activities sequentially.
- V2: waits for dispatch, invokes a child workflow per region,
  and executes check-airspace with a durable retry policy.
- Both workflow versions remain registered after the V2 deployment.
- Redis-backed Dapr state persists airspace attempt counters per instance.

## Setup

Requires Node.js, Dapr CLI, Dapr runtime and Redis on port 6379.

npm ci
npm run build
npm run lint
npm run test:unit

## Reproduce the version upgrade

Start the V1 release:

    dapr run -f dapr-v1.yaml

From another terminal, create a V1 instance:

    curl -X POST http://localhost:5109/start \
      -H 'Content-Type: application/json' \
      -d '{"instanceId":"route-demo-v1","routeId":"R-9","regions":["north","east"]}'

Confirm that V1 is awaiting dispatch:

    curl http://localhost:5109/status/route-demo-v1

Stop the V1 application with Ctrl+C without stopping Redis
or purging workflow state.

Start the V2 release:

    dapr run -f dapr.yaml

Verify that the original V1 instance is still awaiting dispatch.

Create a new V2 instance:

    curl -X POST http://localhost:5109/start \
      -H 'Content-Type: application/json' \
      -d '{"instanceId":"route-demo-v2","routeId":"R-9","regions":["north","east"]}'

Dispatch both instances:

    curl -X POST http://localhost:5109/dispatch/route-demo-v1
    curl -X POST http://localhost:5109/dispatch/route-demo-v2

Inspect both results:

    curl http://localhost:5109/status/route-demo-v1
    curl http://localhost:5109/status/route-demo-v2

Use fresh instance IDs when repeating the demonstration.

## Verified execution — December 30, 2026

Both instances completed successfully in Dapr OSS.

| Instance | Version | Events | Total legs |
| --- | --- | --- | --- |
| route-r9-v1-20261230 | v1 | 11 | 7 |
| route-r9-v2-20261230 | v2 | 20 | 7 |

### V1 output

```json
{
  "routeId": "R-9",
  "version": "v1",
  "regions": [
    {"region": "north", "legs": 4},
    {"region": "east", "legs": 3}
  ],
  "totalLegs": 7
}
```

### V2 output

```json
{
  "routeId": "R-9",
  "version": "v2",
  "regions": [
    {"region": "north", "legs": 4},
    {"region": "east", "legs": 3}
  ],
  "totalLegs": 7,
  "airspace": "clear"
}
```

The V1 instance was started before the application restart.
V2 was started after the upgrade. Both received dispatch
after the V2 deployment.

The V2 event history confirms two completed child workflows,
a transient check-airspace failure, a durable retry timer,
and a successful second attempt.

## Validation

- TypeScript compilation: passed.
- ESLint: passed.
- Unit tests: 3/3 passed.
- Manual Dapr OSS integration demonstration: passed.

## AI disclosure

ChatGPT assisted with implementation and documentation.
The contributor executed the workflows and captured the
real Dapr dashboard evidence.

## Official challenge

https://github.com/diagrid-labs/advent-of-workflow/issues/16

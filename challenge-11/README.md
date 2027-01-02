# Challenge 11 — The Second Workshop

This challenge demonstrates a Dapr Workflow hosted by `station` coordinating activities registered only by the separate `southern-workshop` app. Both apps run as separate processes and Dapr sidecars in the same namespace and use the same Redis-backed workflow state store.

## Workflow

The workflow fans out `paint` activities to `southern-workshop` and waits for all results. Each activity persists its attempt count through the Dapr State API. KITE fails on its first attempt and succeeds on retry. After painting, the workflow races the durable `shipment-confirmed` external event against a 60-second durable timer; if the timer wins, the carrier is `unconfirmed`. Finally, it calls `quality-check` in `southern-workshop`.

`station` registers only `shipment-workflow`. `southern-workshop` registers only `paint` and `quality-check`. The workflow invokes both activities using the SDK's `targetAppId` option; no HTTP service invocation or pub/sub is used for cross-app workflow activity routing.

The per-instance, per-toy state keys encode the workflow instance ID using base64url, so IDs containing reserved characters cannot alter key boundaries.

```mermaid
flowchart TD
    A[Start shipment workflow in station] --> B[Fan out paint activities]
    B --> C[paint TRAIN in southern-workshop]
    B --> D[paint DOLL in southern-workshop]
    B --> E[paint KITE in southern-workshop]
    E -->|first attempt fails| F[Durable retry timer]
    F --> E
    C --> G[Fan in paint results]
    D --> G
    E --> G
    G --> H{shipment-confirmed or durable timer}
    H -->|event| I[Use event carrier]
    H -->|timeout| J[Use unconfirmed carrier]
    I --> K[quality-check in southern-workshop]
    J --> K
    K --> L[Return shipment result]
```

## Requirements

- Node.js 24, Dapr CLI and Dapr Runtime 1.19.3.
- Docker with the existing Dapr Redis and Scheduler infrastructure available.
- Dependencies are pinned in `package-lock.json`, including `@dapr/dapr` 3.19.0.

The `dapr.yaml` multi-app configuration starts `station` on app port 5111 with sidecar ports 35111/45111, and `southern-workshop` on app port 5112 with sidecar ports 35112/45112. Both use `resources/statestore.yaml`.

## Run

From this directory:

```sh
npm ci
npm run build
npm run lint
npm run format
npm run test:unit
dapr run -f dapr.yaml
```

With both apps running, start a shipment using a unique instance ID:

```sh
curl -X POST http://localhost:5111/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"shipment-sh21-20270102-0148","shipmentId":"SH-21","toys":["TRAIN","DOLL","KITE"],"colour":"red"}'
```

Wait until `/status/shipment-sh21-20270102-0148` reports the `awaiting-shipment-confirmed` phase, then raise the event before the 60-second timer expires:

```sh
curl -X POST http://localhost:5111/raise-event/shipment-sh21-20270102-0148 \
  -H 'content-type: application/json' \
  -d '{"carrier":"polar-express"}'
```

Check the final result:

```sh
curl http://localhost:5111/status/shipment-sh21-20270102-0148
```

## Verified Dapr OSS execution

The official input was run against Dapr Runtime 1.19.3 with both sidecars connected to the same Scheduler and reporting the `statestore` component. The run completed under instance ID `shipment-sh21-20270102-0148`. The event was raised while the workflow was awaiting confirmation and before the durable timer fired.

Actual completed workflow output:

```json
{
  "shipmentId": "SH-21",
  "toys": [
    {
      "toy": "TRAIN",
      "colour": "red",
      "paintedBy": "southern-workshop",
      "attempts": 1
    },
    {
      "toy": "DOLL",
      "colour": "red",
      "paintedBy": "southern-workshop",
      "attempts": 1
    },
    {
      "toy": "KITE",
      "colour": "red",
      "paintedBy": "southern-workshop",
      "attempts": 2
    }
  ],
  "paintAttempts": 4,
  "carrier": "polar-express",
  "passed": true,
  "checkedBy": "southern-workshop"
}
```

The completed history contains 23 events and 6 replays: three initial remote paint schedules, successful TRAIN and DOLL completions, KITE's failed first attempt, a durable retry timer and firing, the successful KITE retry, the external `shipment-confirmed` event, the remote quality-check schedule and completion, and `ExecutionCompleted`. All five activity schedules route from `station` to `southern-workshop`; both `paint` and `quality-check` results identify `southern-workshop`. The persistent Redis attempt values were TRAIN=1, DOLL=1, KITE=2. The Applications view also confirmed `station` and `southern-workshop` active and healthy simultaneously.

## Evidence screenshots

The Dapr Dev Dashboard is available at [http://localhost:9090](http://localhost:9090).

Capture two screenshots:

1. **Completed workflow history:** open the Workflows view, select app `station`, open instance `shipment-sh21-20270102-0148`, and capture its Event History. Ensure the image shows the remote `paint` schedules/completions, KITE failure and retry timer, `shipment-confirmed`, remote `quality-check`, and completed status. Expand the relevant event details if needed.
2. **Both applications:** open the Applications view and capture the list showing `station` and `southern-workshop` available at the same time.

No screenshots are generated by this project.

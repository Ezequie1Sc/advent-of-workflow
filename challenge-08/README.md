# Challenge 08: Mission Control

This application implements the official [Challenge 08](https://github.com/diagrid-labs/advent-of-workflow/issues/15). An asynchronous HTTP API starts and manages a durable launch workflow. Each launch stage, including `ignite`, is a child workflow; durable timers separate the stages, and the parent waits for a `go-no-go` external event before ignition.

## Architecture

- Node.js 24, strict TypeScript, Express 5 and `@dapr/dapr@3.19.0`.
- `launch-sequence` runs child workflow `launch-stage` once per configured stage, uses durable timers between stages, waits for `go-no-go`, then runs `ignite` as a child workflow on `go`.
- On `no-go`, the launch completes with status `scrubbed`; on `go`, it completes with status `launched`.
- The status output reports `missionId`, `status` and `stagesCompleted`. The official three launch stages plus `ignite` produce `stagesCompleted: 4`.
- Dapr Workflow state is persisted using the Redis-backed `statestore`.
- The HTTP API exposes start, status, pause, resume, terminate, event, history, rerun and purge operations. Rerun calls the SDK's `DaprWorkflowClient.rerunWorkflowFromEvent` and creates a separate instance.

```mermaid
flowchart TD
  Operator["Operator"] -->|POST /start| API["Express API"]
  API -->|202: instance ID + status URL| Operator
  API --> Parent["launch-sequence"]
  Parent --> Fuel["launch-stage: fuel"]
  Fuel --> Timer1["Durable hold timer"]
  Timer1 --> Gyros["launch-stage: align-gyros"]
  Gyros --> Timer2["Durable hold timer"]
  Timer2 --> Engines["launch-stage: warm-engines"]
  Engines --> Decision{{"wait for go-no-go"}}
  Decision -->|no-go| Scrubbed["scrubbed"]
  Decision -->|go| Ignite["launch-stage: ignite"]
  Ignite --> Launched["launched"]
  Operator -->|status, pause, resume, event, terminate, rerun, purge| API
```

## Prerequisites

- Node.js 24 and npm
- Dapr CLI and Dapr Runtime 1.19+
- Docker with the local Redis and Dapr placement/scheduler services available
- Dapr Dev Dashboard for the required screenshots

## Install and validate

```sh
cd challenge-08
npm install
npm run build
npm run lint
npm run format
npm run test:unit
```

## Run against Dapr OSS

From `challenge-08/`, start the application and its Dapr sidecar:

```sh
dapr run -f dapr.yaml
```

The app listens on port `5108`; its sidecar uses HTTP port `35108` and gRPC port `45108`.

## HTTP API

| Method | Endpoint                   | Purpose                                                                              |
| ------ | -------------------------- | ------------------------------------------------------------------------------------ |
| `POST` | `/start`                   | Schedule a launch and return immediately with `instanceId` and `statusUrl`.          |
| `GET`  | `/status/:instanceId`      | Read runtime status, custom status and output.                                       |
| `POST` | `/pause/:instanceId`       | Suspend a running launch.                                                            |
| `POST` | `/resume/:instanceId`      | Resume a suspended launch.                                                           |
| `POST` | `/terminate/:instanceId`   | Terminate a launch.                                                                  |
| `POST` | `/raise-event/:instanceId` | Raise the `go-no-go` event with `{ "decision": "go" }` or `{ "decision": "no-go" }`. |
| `GET`  | `/history/:instanceId`     | Read event IDs and identify valid rerun points.                                      |
| `POST` | `/rerun/:instanceId`       | Rerun a completed launch from an activity, timer or child-workflow event ID.         |
| `POST` | `/purge/:instanceId`       | Purge a terminal workflow instance.                                                  |

Start the official launch. Use a hold long enough to pause during a timer:

```sh
curl -sS -X POST http://127.0.0.1:5108/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"mission-control-xmas-26","missionId":"XMAS-26","stages":["fuel","align-gyros","warm-engines"],"holdSeconds":30}'
```

Use the returned status URL, then pause and resume the instance while its status is `hold`:

```sh
curl -sS http://127.0.0.1:5108/status/mission-control-xmas-26
curl -sS -X POST http://127.0.0.1:5108/pause/mission-control-xmas-26
curl -sS -X POST http://127.0.0.1:5108/resume/mission-control-xmas-26
```

Wait until `customStatus.phase` is `awaiting-go-no-go`, then send the decision:

```sh
curl -sS -X POST http://127.0.0.1:5108/raise-event/mission-control-xmas-26 \
  -H 'content-type: application/json' \
  -d '{"decision":"go"}'
```

When the original completes, find the `childWorkflowInstanceCreated` event whose input stage is `ignite`:

```sh
curl -sS http://127.0.0.1:5108/history/mission-control-xmas-26
```

Pass that event's `eventId` to the rerun endpoint. The SDK creates a new instance; the explicit ID below makes it easy to find:

```sh
curl -sS -X POST http://127.0.0.1:5108/rerun/mission-control-xmas-26 \
  -H 'content-type: application/json' \
  -d '{"eventId":<IGNITE_EVENT_ID>,"newInstanceId":"mission-control-xmas-26-rerun"}'
curl -sS http://127.0.0.1:5108/status/mission-control-xmas-26-rerun
```

## Integration test

Keep the app and Dapr sidecar running, then run:

```sh
npm run test:integration
```

The tests run against the real Dapr sidecar and exercise asynchronous start, status, suspend/resume, external events, child workflows, durable timers, rerun, terminate and purge. The integration test only purges its uniquely named test instances.

## Capture the required evidence

Two screenshots are required, one for the original launch and one for its rerun. Both must be captured **before purging either instance**.

1. Keep the app and Dapr Dev Dashboard running. Open [http://localhost:9090](http://localhost:9090), select **Workflows**, and open `mission-control-xmas-26`.
2. Scroll to **Event History** and capture the three `launch-stage` children, the timer events, the suspend and resume events, and the `go-no-go` event.
3. Open `mission-control-xmas-26-rerun` and capture its **Event History**, including the rerun child-workflow event and launch result.
4. After both screenshots are saved, call `POST /purge/:instanceId` for the original and rerun instances.

Keep the original and rerun instances available until the screenshots have been taken. Do not run the optional Diagrid bonus.

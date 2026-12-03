# Challenge 02: Assembly Bay Seven

## Challenge overview

This application implements the official Advent of Workflow 2026 fan-out/fan-in challenge. It schedules one real Dapr activity per toy and aggregates every activity result into a crate manifest.

## Workflow pattern

```mermaid
flowchart LR
  Input["Crate"] --> FanOut{{"Schedule all manufacture tasks"}}
  FanOut --> M1["manufacture: TRAIN"]
  FanOut --> M2["manufacture: DOLL"]
  FanOut --> M3["manufacture: KITE"]
  FanOut --> M4["manufacture: ROBOT"]
  FanOut --> M5["manufacture: YOYO"]
  FanOut --> M6["manufacture: DRUM"]
  M1 --> All{{"whenAll"}}
  M2 --> All
  M3 --> All
  M4 --> All
  M5 --> All
  M6 --> All
  All --> Manifest["Crate manifest"]
```

All tasks are scheduled before `ctx.whenAll(tasks)` yields control.

## Architecture

- Node.js 24 and strict TypeScript
- `@dapr/dapr@3.19.0`
- Express management endpoints
- Redis-backed Dapr state store component
- Independent Dapr app ID `advent-challenge-02`

## Prerequisites

- Dapr CLI and runtime 1.19+
- Docker
- Node.js 22+
- Redis and the placement/scheduler services available to Dapr
- Diagrid Dev Dashboard 0.0.32 or newer

## Installation

```sh
cd challenge-02
npm install
```

## Build instructions

```sh
npm run build
npm run lint
npm run format
```

## Running the workflow

```sh
dapr run -f dapr.yaml
```

Start with a unique instance ID:

```sh
curl -sS -X POST http://127.0.0.1:5102/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"crate-CR7-1","crateId":"CR-7","toys":["TRAIN","DOLL","KITE","ROBOT","YOYO","DRUM"]}'
```

Wait and obtain the JSON output:

```sh
curl -sS -X POST http://127.0.0.1:5102/wait/crate-CR7-1 \
  -H 'content-type: application/json' \
  -d '{"timeout":30}'
```

You can also use the Dapr CLI:

```sh
dapr workflow run assemble-crate -a advent-challenge-02 \
  -i crate-CR7-cli \
  -x '{"crateId":"CR-7","toys":["TRAIN","DOLL","KITE","ROBOT","YOYO","DRUM"]}'
dapr workflow history -a advent-challenge-02 crate-CR7-cli -o json
```

## Running tests

```sh
npm run test:unit
CHALLENGE_02_URL=http://127.0.0.1:5102 npm run test:integration
npm test
```

Integration tests require the Dapr app to be running.

## Official input

```json
{
  "crateId": "CR-7",
  "toys": ["TRAIN", "DOLL", "KITE", "ROBOT", "YOYO", "DRUM"]
}
```

## Expected output

```json
{
  "crateId": "CR-7",
  "totalToys": 6,
  "successfullyBuilt": 5,
  "defectiveToys": ["YOYO"],
  "totalWeightGrams": 5000
}
```

## Evidence instructions

1. Start `diagrid-dev-dashboard --port 9090`.
2. Open `http://127.0.0.1:9090`.
3. Open **Workflows** and select the unique instance ID.
4. Capture the Event History section showing all six `manufacture` schedules before the first completion.
5. Capture the completed status and paste the JSON output in the submission.

In GitHub Codespaces, keep the dashboard private through the Codespaces Ports panel; do not make port 9090 public.

## Known limitations

The optional Diagrid Cloud bonus is not configured. No external credentials or paid resources are required for the Dapr OSS implementation.

# Challenge 01: The Pneumatic Letter Tube

## Challenge overview

This application implements the official Advent of Workflow 2026 task-chaining challenge. It processes one letter through three real Dapr Workflow activities.

## Workflow pattern

```mermaid
flowchart LR
  Input["Letter"] --> Extract["extract-wishes"]
  Extract -->|"WishesResult"| Nice["check-nice-list"]
  Nice -->|"NiceListResult"| Gift["assign-gift"]
  Gift --> Output["Gift assignment"]
```

The orchestrator yields each activity before scheduling the next activity.

## Architecture

- Node.js 24 and strict TypeScript
- `@dapr/dapr@3.19.0`
- Express management endpoints
- Redis-backed Dapr state store component
- Independent Dapr app ID `advent-challenge-01`

## Prerequisites

- Dapr CLI and runtime 1.19+
- Docker
- Node.js 22+
- Redis and the placement/scheduler services available to Dapr
- Diagrid Dev Dashboard 0.0.32 or newer

## Installation

```sh
cd challenge-01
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
curl -sS -X POST http://127.0.0.1:5101/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"letter-L0042-1","letterId":"L-0042","child":"Ada","text":"Dear Santa, I would like a Bicycle, a Chemistry Set and a puppy. Love, Ada"}'
```

Wait and obtain the JSON output:

```sh
curl -sS -X POST http://127.0.0.1:5101/wait/letter-L0042-1 \
  -H 'content-type: application/json' \
  -d '{"timeout":30}'
```

You can also use the Dapr CLI:

```sh
dapr workflow run process-letter -a advent-challenge-01 \
  -i letter-L0042-cli \
  -x '{"letterId":"L-0042","child":"Ada","text":"Dear Santa, I would like a Bicycle, a Chemistry Set and a puppy. Love, Ada"}'
dapr workflow history -a advent-challenge-01 letter-L0042-cli -o json
```

## Running tests

```sh
npm run test:unit
CHALLENGE_01_URL=http://127.0.0.1:5101 npm run test:integration
npm test
```

Integration tests require the Dapr app to be running.

## Official input

```json
{
  "letterId": "L-0042",
  "child": "Ada",
  "text": "Dear Santa, I would like a Bicycle, a Chemistry Set and a puppy. Love, Ada"
}
```

## Expected output

```json
{
  "letterId": "L-0042",
  "child": "Ada",
  "wishes": ["BIK", "CHM", "PUP"],
  "niceScore": 92,
  "giftCode": "GIFT-BIK-0042"
}
```

## Evidence instructions

1. Start `diagrid-dev-dashboard --port 9090`.
2. Open `http://127.0.0.1:9090`.
3. Open **Workflows** and select the unique instance ID.
4. Capture the Event History showing `extract-wishes`, `check-nice-list`, and `assign-gift` in execution order.
5. Capture the final instance status and paste the JSON output in the submission.

In GitHub Codespaces, keep the dashboard private through the Codespaces Ports panel; do not make port 9090 public.

## Known limitations

The optional Diagrid Cloud bonus is not configured. No external credentials or paid resources are required for the Dapr OSS implementation.

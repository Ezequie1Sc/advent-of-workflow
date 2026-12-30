# Challenge 03: The Nice List Terminal

This application implements the official [Challenge 03](https://github.com/diagrid-labs/advent-of-workflow/issues/10). The `score-conduct` activity sums deed points from the workflow input. The `nice-list-terminal` workflow classifies the score; only the grey band waits for the `verdict` external event. The event wait races a durable timer through the `waitForExternalEvent` timeout option in `@dapr/dapr@3.19.0`. An operator event uses its verdict; when the timer expires, the workflow defaults to nice.

## Architecture

- Node.js 24 and strict TypeScript
- `@dapr/dapr@3.19.0` and Express management endpoints
- Dapr Workflow with Redis-backed workflow state
- The 10-second grey-band timeout is a Dapr durable timer, not a Node.js timer. A non-grey score goes straight to its matching verdict.
- Verdicts of `nice` and `naughty` produce gift budgets of 100 and 0, respectively.

```mermaid
flowchart TD
  Input["Child + deeds"] --> Score["score-conduct activity"]
  Score --> Band{"Score band"}
  Band -- "below 40" --> Naughty["naughty; budget 0"]
  Band -- "above 60" --> Nice["nice; budget 100"]
  Band -- "40 to 60" --> Wait{"Wait for verdict event or durable timeout"}
  Wait -- "verdict event first" --> Operator["Use operator verdict"]
  Wait -- "timer first" --> Default["Default to nice"]
  Operator --> Result["Return score, band, verdict, decider and gift budget"]
  Default --> Result
  Naughty --> Result
  Nice --> Result
```

## Prerequisites

- Node.js 24
- Dapr CLI and Dapr Runtime 1.19+
- Docker
- Diagrid Dapr Dev Dashboard (optional, for screenshots)

## Install and validate

```sh
cd challenge-03
npm install
npm run build
npm run lint
npm run format
npm run test:unit
```

Integration tests run against the live Dapr app. Start the app as described below, then run:

```sh
npm run test:integration
```

## Run the application

From `challenge-03/`, start the app and its Dapr sidecar:

```sh
dapr run -f dapr.yaml
```

The app listens on `http://127.0.0.1:5103`. Start the Dev Dashboard in another terminal:

```sh
diagrid-dev-dashboard --port 9090
```

Open [http://localhost:9090](http://localhost:9090).

## Reproduce both official runs

Use the official input for both runs. Run A's event request should be sent immediately after starting the instance and before the 10-second durable timer expires.

### Run A: operator verdict

```sh
curl -sS -X POST http://127.0.0.1:5103/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"nice-list-run-a","childId":"C-104","child":"Bo","deeds":[{"deed":"shared sledge","points":20},{"deed":"fed reindeer","points":15},{"deed":"snowball at elf","points":-10},{"deed":"tidied workshop","points":25}]}'

curl -sS -X POST http://127.0.0.1:5103/raise-event/nice-list-run-a \
  -H 'content-type: application/json' \
  -d '{"verdict":"naughty"}'

curl -sS -X POST http://127.0.0.1:5103/wait/nice-list-run-a \
  -H 'content-type: application/json' \
  -d '{"timeout":30}'
```

### Run B: timer verdict

Do not raise any event for this instance. The wait endpoint allows enough time for the 10-second workflow timer to expire.

```sh
curl -sS -X POST http://127.0.0.1:5103/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"nice-list-run-b","childId":"C-104","child":"Bo","deeds":[{"deed":"shared sledge","points":20},{"deed":"fed reindeer","points":15},{"deed":"snowball at elf","points":-10},{"deed":"tidied workshop","points":25}]}'

curl -sS -X POST http://127.0.0.1:5103/wait/nice-list-run-b \
  -H 'content-type: application/json' \
  -d '{"timeout":30}'
```

Each wait response includes the completed workflow output and runtime status. `GET /status/:instanceId` retrieves the current status and output; `POST /start` starts an instance; `POST /raise-event/:instanceId` raises the `verdict` event; and `POST /wait/:instanceId` waits for completion. The instance IDs above must be unique if you repeat the runs.

## Capture the required evidence

1. Keep the Dapr app and Dashboard running, then open [http://localhost:9090](http://localhost:9090).
2. Select **Workflows**, open `nice-list-run-a`, and scroll to **Event History**. Capture the entries showing the external `verdict` event ending the wait.
3. Return to the workflows list, open `nice-list-run-b`, and capture **Event History** showing the durable timer firing.
4. Keep both instances; do not purge them. The screenshots should show the instance IDs and the history of the event that ended the wait.

In GitHub Codespaces, keep port 9090 private through the Ports panel.

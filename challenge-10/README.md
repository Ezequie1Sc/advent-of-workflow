# Challenge 10: Power Rationing on Deck Four

This TypeScript application implements the official [Challenge 10](https://github.com/diagrid-labs/advent-of-workflow/issues/17) using Dapr Workflow and `@dapr/dapr` 3.19.0.

## Workflow design

- `batch-assembly` starts one `crate-assembly` child workflow per crate and waits for all three.
- Each `crate-assembly` child schedules every `assemble` activity before waiting for their combined results.
- The SDK retry policy retries the transient first-attempt ROBOT failures.
- Each activity stores its attempt counter in the Dapr Redis-backed `statestore`, scoped to the child workflow instance and toy. The instance portion of the state key uses base64url so Dapr's HTTP state API does not decode URL escape sequences differently on reads.
- The Dapr Configuration resource—not workflow code—limits concurrent `assemble` executions to three.

`resources/config.yaml` uses the Dapr 1.19.3 per-activity-name schema:

```yaml
spec:
  workflow:
    activityConcurrencyLimits:
      - name: assemble
        maxConcurrent: 3
```

`dapr.yaml` loads this Configuration through `configFilePath: ./resources/config.yaml`. Dapr 1.19.3 started the sidecar, logged **Application configuration loaded**, connected to Scheduler and Placement, and reported the Redis `statestore` component in sidecar metadata.

## Run locally

Prerequisites: Node.js 24, Dapr CLI/runtime 1.19.3, Docker, and the local Dapr Redis, Placement, and Scheduler services.

```sh
cd challenge-10
npm install
npm run build
npm run lint
npm run format
npm run test:unit
dapr run -f dapr.yaml
```

The app listens on port `5110`; its sidecar uses HTTP `35110` and gRPC `45110`.

## Official BATCH-19 execution

The completed run used the official input with the unique instance ID `batch-19-20270101-234400`:

```sh
curl -sS -X POST http://127.0.0.1:5110/start \
  -H 'content-type: application/json' \
  -d '{"instanceId":"batch-19-20270101-234400","batchId":"BATCH-19","crates":[{"crateId":"C1","toys":["TRAIN","DOLL","KITE","ROBOT"]},{"crateId":"C2","toys":["DRUM","BLOCKS","PUZZLE","DOLL"]},{"crateId":"C3","toys":["ROBOT","TRAIN","BLOCKS","KITE"]}]}'
```

The actual completed workflow output:

```json
{
  "batchId": "BATCH-19",
  "crates": [
    {
      "crateId": "C1",
      "itemCount": 4,
      "totalWeightGrams": 4050
    },
    {
      "crateId": "C2",
      "itemCount": 4,
      "totalWeightGrams": 2350
    },
    {
      "crateId": "C3",
      "itemCount": 4,
      "totalWeightGrams": 4200
    }
  ],
  "totalItemCount": 12,
  "totalWeightGrams": 10600
}
```

The parent history records three `crate-assembly` child workflows. Their child instance IDs and real results are:

| Crate | Child workflow instance         | Result          |
| ----- | ------------------------------- | --------------- |
| C1    | `batch-19-20270101-234400:0001` | 4 items, 4050 g |
| C2    | `batch-19-20270101-234400:0002` | 4 items, 2350 g |
| C3    | `batch-19-20270101-234400:0003` | 4 items, 4200 g |

The three child histories contain 12 initial `assemble` tasks in total. The two ROBOT tasks each failed once, created a durable retry timer, and succeeded on retry. The persisted Redis attempt count is `2` for each ROBOT and `1` for each other toy; the two retries account for 14 scheduled activity attempts in the histories.

The verified capture histories contain 11 events for parent `batch-19-20270101-234400` and 19 events for child C1 `batch-19-20270101-234400:0001`. C1's history shows four replays, its four-activity fan-out, and the successful ROBOT retry after the durable timer. Two screenshots were captured and verified: the parent history and C1's child history.

The earlier diagnostic instance `batch-19-20270101-234000` remains in Dapr history as `FAILED`; it exposed an incorrectly URL-escaped state key before the base64url fix. It was not purged. Use the completed ID above for evidence.

## Inspect and capture evidence

Keep the Dapr app and local Dashboard running at [http://localhost:9090](http://localhost:9090). Open **Workflows** and select `batch-19-20270101-234400`; its parent Event History shows the three child workflows. The verified evidence also includes the Event History for child C1 `batch-19-20270101-234400:0001`, which shows the `assemble` fan-out and ROBOT retry.

The matching Dapr CLI histories are available while the runtime is running:

```sh
dapr workflow history batch-19-20270101-234400 --app-id advent-challenge-10 --output json
dapr workflow history batch-19-20270101-234400:0001 --app-id advent-challenge-10 --output json
dapr workflow history batch-19-20270101-234400:0002 --app-id advent-challenge-10 --output json
dapr workflow history batch-19-20270101-234400:0003 --app-id advent-challenge-10 --output json
```

The final run passed TypeScript build, ESLint, Prettier and all six unit tests. The Dashboard and completed workflow instances are retained for manual capture; no histories were purged.

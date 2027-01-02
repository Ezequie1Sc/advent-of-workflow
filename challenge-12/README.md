# Challenge 12 — Christmas Eve Launch

The capstone launch workflow runs on Dapr OSS across two independent Node.js/TypeScript applications. `station` owns the launch and district workflows plus district activities. `hangar` registers only the `fuel-sleigh` activity. Both run as separate Dapr sidecars in the same namespace and use the shared Redis-backed `statestore` as their workflow state store.

## Workflow patterns

- **Fan-out/fan-in:** the launch workflow starts one district child workflow for each input district and awaits all three together.
- **Child workflows:** each district is processed by a separate `district-workflow`.
- **Task chaining:** each child calls `plan-district`, then passes its result to `create-manifest`.
- **Cross-app activity and retry policy:** `station` schedules `fuel-sleigh` on app ID `hangar` using the Dapr Workflow activity target option and a real SDK retry policy.
- **External event:** the parent waits for `go-no-go` after planning and fueling; only a valid `{"decision":"go"}` completes the workflow with business status `launched`.
- **Management operations:** HTTP endpoints expose the SDK's workflow start, status, suspend, resume, and event-raise operations.

The district activity computes `Math.ceil(households / 50)` and builds `MAN-<district>` manifests from input. The hangar activity calculates `totalSleighLoads * 90`; expected values are not hardcoded.

## Run locally

Prerequisites: Node.js 24, Dapr CLI/runtime 1.19.3, Docker, and the existing Dapr Redis, Placement, and Scheduler infrastructure.

```sh
npm ci
npm run build
npm run lint
npm run format
npm run test:unit
dapr run -f dapr.yaml
```

The multi-app run file starts:

| App       | App port | Dapr HTTP | Dapr gRPC |
| --------- | -------: | --------: | --------: |
| `station` |     5121 |     35121 |     45121 |
| `hangar`  |     5122 |     35122 |     45122 |

## Workflow management API

Start with the official input; the station returns a unique instance ID:

```sh
curl -X POST http://localhost:5121/start \
  -H 'content-type: application/json' \
  -d '{"launchId":"XMAS-EVE-26","districts":[{"district":"north-ridge","households":120},{"district":"glacier-bay","households":75},{"district":"aurora-flats","households":210}]}'
```

Inspect status until `customStatus.phase` is `awaiting-go-no-go`. While it is waiting, suspension and resumption are available:

```sh
curl http://localhost:5121/status/<instance-id>
curl -X POST http://localhost:5121/pause/<instance-id>
curl http://localhost:5121/status/<instance-id>
curl -X POST http://localhost:5121/resume/<instance-id>
curl http://localhost:5121/status/<instance-id>
```

Then raise the external decision through the management endpoint and inspect final status:

```sh
curl -X POST http://localhost:5121/raise-event/<instance-id> \
  -H 'content-type: application/json' \
  -d '{"decision":"go"}'
curl http://localhost:5121/status/<instance-id>
```

## Verified Dapr OSS execution

The official input completed on Dapr Runtime 1.19.3 under instance ID `launch-xmas-eve-26-1798858330048`. Both app sidecars reported `statestore`; Dapr metadata and process logs verified that only `hangar` received the `fuel-sleigh` activity. The parent history contains three child workflow creations and completions, the cross-app fuel task, the `go-no-go` event, suspend/resume operations, and `ExecutionCompleted`.

The management sequence was:

1. `POST /start` with the official input.
2. `GET /status/launch-xmas-eve-26-1798858330048` until `awaiting-go-no-go`.
3. `POST /pause/launch-xmas-eve-26-1798858330048`, then `GET /status` reported suspended.
4. `POST /resume/launch-xmas-eve-26-1798858330048`, then `GET /status` reported running and still waiting for the event.
5. `POST /raise-event/launch-xmas-eve-26-1798858330048` with `{"decision":"go"}`.
6. `GET /status/launch-xmas-eve-26-1798858330048` confirmed completion and the output below.

Actual completed workflow output:

```json
{
  "launchId": "XMAS-EVE-26",
  "districts": [
    {
      "district": "north-ridge",
      "sleighLoads": 3,
      "manifestId": "MAN-north-ridge"
    },
    {
      "district": "glacier-bay",
      "sleighLoads": 2,
      "manifestId": "MAN-glacier-bay"
    },
    {
      "district": "aurora-flats",
      "sleighLoads": 5,
      "manifestId": "MAN-aurora-flats"
    }
  ],
  "totalSleighLoads": 10,
  "fuelKg": 900,
  "fueledBy": "hangar",
  "status": "launched"
}
```

The parent workflow history contains **19 events**. It has six `WorkflowStarted` markers: the initial orchestration plus **5 replays**.

## Evidence screenshots

Keep both apps running. The Dapr Dev Dashboard is available at [http://localhost:9090](http://localhost:9090).

1. **Completed workflow history:** open Workflows, select app `station`, open instance `launch-xmas-eve-26-1798858330048`, and capture Event History. Show the three `district-workflow` child completions, the `fuel-sleigh` task routed `station->hangar`, suspend/resume and the `go-no-go` event, ending at `ExecutionCompleted`. A partial history screenshot is accepted by the official challenge if the full history does not fit on screen.
2. **Applications:** open Applications and capture `station` and `hangar` simultaneously in healthy state.

Do not purge the workflow instance before capturing the history. No screenshots are generated by this project.

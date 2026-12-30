import { DaprWorkflowClient, WorkflowRuntime } from "@dapr/dapr";
import { createApp } from "./api";
import { launchSequenceWorkflow } from "./workflows/launch-sequence";
import { launchStageWorkflow } from "./workflows/launch-stage";

async function start(): Promise<void> {
  const workflowRuntime = new WorkflowRuntime();
  workflowRuntime
    .registerWorkflowByName("launch-sequence", launchSequenceWorkflow)
    .registerWorkflowByName("launch-stage", launchStageWorkflow);

  let runtimeReady = false;
  for (let attempt = 1; attempt <= 30 && !runtimeReady; attempt += 1) {
    try {
      await workflowRuntime.start();
      runtimeReady = true;
    } catch (error) {
      if (attempt === 30) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  const app = createApp(new DaprWorkflowClient());
  const port = Number(process.env.APP_PORT ?? 5108);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Challenge 08 listening on ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});

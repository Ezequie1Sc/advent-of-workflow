import express from "express";
import { WorkflowRuntime } from "@dapr/dapr";
import { paint, qualityCheck } from "../activities";

async function start(): Promise<void> {
  const workflowRuntime = new WorkflowRuntime();
  workflowRuntime
    .registerActivityWithName("paint", paint)
    .registerActivityWithName("quality-check", qualityCheck);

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

  const app = express();
  app.get("/health", (_req, res) => {
    res.json({ status: "ready", appId: "southern-workshop" });
  });
  app.listen(5112, "0.0.0.0", () => {
    console.log("Southern Workshop listening on 5112");
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});

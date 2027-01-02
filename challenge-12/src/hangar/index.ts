import express from "express";
import { WorkflowRuntime } from "@dapr/dapr";
import { fuelSleigh } from "../activities";

async function start(): Promise<void> {
  const workflowRuntime = new WorkflowRuntime();
  workflowRuntime.registerActivityWithName("fuel-sleigh", fuelSleigh);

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
    res.json({ status: "ready", appId: "hangar" });
  });
  app.listen(5122, "0.0.0.0", () => {
    console.log("Hangar listening on 5122");
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});

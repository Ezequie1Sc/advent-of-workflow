export interface LaunchInput {
  missionId: string;
  stages: string[];
  holdSeconds: number;
}

export interface LaunchStageInput {
  stage: string;
}

export interface LaunchStageResult {
  stage: string;
  status: "complete";
}

export interface GoNoGoDecision {
  decision: "go" | "no-go";
}

export interface LaunchResult {
  missionId: string;
  status: "launched" | "scrubbed";
  stagesCompleted: number;
}

export interface LaunchProgress {
  phase: "stage" | "hold" | "awaiting-go-no-go" | "igniting" | "completed";
  stage?: string;
}

export interface StartLaunchRequest extends LaunchInput {
  instanceId?: string;
}

export interface RerunRequest {
  eventId: number;
  newInstanceId?: string;
}

export interface TubeDefinition {
  tubeId: string;
  failFirst: number;
}

export interface BankInput {
  bankId: string;
  tubes: TubeDefinition[];
  supplier: string;
}

export interface TestTubeInput {
  tubeId: string;
  failFirst: number;
}

export interface TubeTestResult {
  tubeId: string;
  attempts: number;
}

export interface ReplacementInput {
  wornTubes: string[];
  supplier: string;
}

export type ReplacementOrderResult =
  { status: "ordered" } | { status: "failed"; reason: string };

export interface BankReport {
  bankId: string;
  tubes: TubeTestResult[];
  totalAttempts: number;
  wornTubes: string[];
  wornCount: number;
  replacementOrder: ReplacementOrderResult;
}

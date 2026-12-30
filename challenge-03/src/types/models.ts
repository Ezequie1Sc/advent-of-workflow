export interface Deed {
  deed: string;
  points: number;
}

export interface ConductInput {
  childId: string;
  child: string;
  deeds: Deed[];
}

export type ConductBand = "naughty" | "grey" | "nice";
export type Verdict = "nice" | "naughty";
export type DecisionSource = "score" | "operator" | "timeout";

export interface VerdictEvent {
  verdict: Verdict;
}

export interface NiceListResult {
  childId: string;
  child: string;
  score: number;
  band: ConductBand;
  verdict: Verdict;
  decidedBy: DecisionSource;
  giftBudget: number;
}

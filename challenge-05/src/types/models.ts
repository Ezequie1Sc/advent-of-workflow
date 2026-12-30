export interface DistrictInput {
  district: string;
  households: number;
}

export interface StationPlanInput {
  planId: string;
  districts: DistrictInput[];
}

export interface DistrictPlan {
  district: string;
  households: number;
  sleighLoads: number;
  manifestId: string;
}

export interface StationPlan {
  planId: string;
  districts: DistrictPlan[];
  totalHouseholds: number;
  totalSleighLoads: number;
}

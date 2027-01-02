export interface DistrictInput {
  district: string;
  households: number;
}

export interface LaunchInput {
  launchId: string;
  districts: DistrictInput[];
}

export interface SleighPlan {
  district: string;
  households: number;
  sleighLoads: number;
}

export interface DistrictResult {
  district: string;
  sleighLoads: number;
  manifestId: string;
}

export interface FuelSleighInput {
  totalSleighLoads: number;
}

export interface FuelSleighResult {
  fuelKg: number;
  fueledBy: "hangar";
}

export interface GoNoGoEvent {
  decision: "go";
}

export interface LaunchResult {
  launchId: string;
  districts: DistrictResult[];
  totalSleighLoads: number;
  fuelKg: number;
  fueledBy: "hangar";
  status: "launched";
}

export function isLaunchInput(value: unknown): value is LaunchInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const input = value as Record<string, unknown>;
  return (
    typeof input.launchId === "string" &&
    input.launchId.trim().length > 0 &&
    Array.isArray(input.districts) &&
    input.districts.length > 0 &&
    input.districts.every(isDistrictInput)
  );
}

function isDistrictInput(value: unknown): value is DistrictInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const district = value as Record<string, unknown>;
  return (
    typeof district.district === "string" &&
    district.district.trim().length > 0 &&
    typeof district.households === "number" &&
    Number.isInteger(district.households) &&
    district.households > 0
  );
}

export function isGoNoGoEvent(value: unknown): value is GoNoGoEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    (value as Record<string, unknown>).decision === "go"
  );
}

export function calculateSleighPlan(input: DistrictInput): SleighPlan {
  if (!isDistrictInput(input)) {
    throw new Error("Invalid district input");
  }

  return {
    district: input.district,
    households: input.households,
    sleighLoads: Math.ceil(input.households / 50),
  };
}

export function createDistrictManifest(plan: SleighPlan): DistrictResult {
  return {
    district: plan.district,
    sleighLoads: plan.sleighLoads,
    manifestId: `MAN-${plan.district}`,
  };
}

export function calculateFuel(input: FuelSleighInput): FuelSleighResult {
  if (!Number.isInteger(input.totalSleighLoads) || input.totalSleighLoads < 0) {
    throw new Error("totalSleighLoads must be a non-negative integer");
  }

  return {
    fuelKg: input.totalSleighLoads * 90,
    fueledBy: "hangar",
  };
}

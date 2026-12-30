export const REGION_LEGS = {
  north: 4,
  east: 3,
  south: 5,
  west: 2,
} as const;

export type Region = keyof typeof REGION_LEGS;

export interface RouteInput {
  routeId: string;
  regions: Region[];
}

export interface RegionPlan {
  region: Region;
  legs: number;
}

export function getRegionPlan(region: Region): RegionPlan {
  return { region, legs: REGION_LEGS[region] };
}

export function buildRouteResult(
  input: RouteInput,
  version: "v1" | "v2",
  regions: RegionPlan[],
) {
  return {
    routeId: input.routeId,
    version,
    regions,
    totalLegs: regions.reduce((sum, region) => sum + region.legs, 0),
  };
}

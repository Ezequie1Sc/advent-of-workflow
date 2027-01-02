export const TOYS = ["TRAIN", "DOLL", "KITE"] as const;

export type Toy = (typeof TOYS)[number];

export interface ShipmentInput {
  shipmentId: string;
  toys: Toy[];
  colour: string;
}

export interface PaintInput {
  toy: Toy;
  colour: string;
}

export interface PaintedToy extends PaintInput {
  paintedBy: "southern-workshop";
  attempts: number;
}

export interface QualityCheckInput {
  toys: PaintedToy[];
  requestedColour: string;
}

export interface QualityCheckResult {
  passed: boolean;
  checkedBy: "southern-workshop";
}

export interface ShipmentConfirmedEvent {
  carrier: string;
}

export interface ShipmentResult {
  shipmentId: string;
  toys: PaintedToy[];
  paintAttempts: number;
  carrier: string;
  passed: boolean;
  checkedBy: "southern-workshop";
}

export interface ShipmentProgress {
  phase: "painting" | "awaiting-shipment-confirmed" | "quality-check";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isToy(value: unknown): value is Toy {
  return typeof value === "string" && TOYS.includes(value as Toy);
}

export function isShipmentInput(value: unknown): value is ShipmentInput {
  if (!isRecord(value)) return false;
  return (
    typeof value.shipmentId === "string" &&
    value.shipmentId.trim().length > 0 &&
    Array.isArray(value.toys) &&
    value.toys.length > 0 &&
    value.toys.every(isToy) &&
    typeof value.colour === "string" &&
    value.colour.trim().length > 0
  );
}

export function isShipmentConfirmedEvent(
  value: unknown,
): value is ShipmentConfirmedEvent {
  if (!isRecord(value)) return false;
  return typeof value.carrier === "string" && value.carrier.trim().length > 0;
}

export function parseAttemptCount(value: unknown): number {
  if (value === undefined || value === null || value === "") return 0;
  const count =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : Number.NaN;
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error("Stored paint attempt count is not a non-negative integer");
  }
  return count;
}

export function paintAttemptKey(instanceId: string, toy: Toy): string {
  const instanceKey = Buffer.from(instanceId, "utf8").toString("base64url");
  return `paint-attempt:${instanceKey}:${toy}`;
}

export function runQualityCheck(
  toys: PaintedToy[],
  requestedColour: string,
): QualityCheckResult {
  return {
    passed: toys.every((toy) => toy.colour === requestedColour),
    checkedBy: "southern-workshop",
  };
}

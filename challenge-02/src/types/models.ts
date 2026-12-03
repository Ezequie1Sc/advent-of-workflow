export interface CrateInput {
  crateId: string;
  toys: string[];
}

export interface ManufactureResult {
  toy: string;
  weightGrams: number;
  defective: boolean;
}

export interface CrateManifest {
  crateId: string;
  totalToys: number;
  successfullyBuilt: number;
  defectiveToys: string[];
  totalWeightGrams: number;
}

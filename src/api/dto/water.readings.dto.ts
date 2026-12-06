/* =====================================
   Water Reading DTOs
===================================== */

export interface CreateWaterReadingRequest {
  unitId: number;
  meterId: string;

  currentReading: number;

  ratePerUnit: number;

  readingDate: string;
  billingPeriod: string;
}

export interface WaterReadingResponse {
  id: number;

  unitId: number;
  unitNumber: string;

  meterId: string;

  tenantName: string;

  property: string;
  propertyName?: string;

  previousReading: number;
  currentReading: number;

  consumption: number;

  ratePerUnit: number;
  amount: number;

  billingPeriod: string;
  readingDate: string;

  status: "PENDING" | "APPROVED" | "REJECTED";

  recordedBy: string;
  recordedByRole: string;
  createdAt?: string

  rejectionReason?: string;
  propertyId?:number;
  recordedByUserId?:number;
  validationComment?:string|null;
  validationOutcome?:'VALIDATED'|'ISSUE_REPORTED'|null;
  validatedByUserId?:number;
  validatedAt?:string;
  approvedByUserId?:number;
  approvedAt?:string;
  returnedByUserId?:number;
  returnedAt?:string;
  correctionOfId?:number;
  readingKind?:'MONTHLY'|'REPLACEMENT'|'MOVE_IN'|'MOVE_OUT';
  allocationType?:'TENANT'|'VACANT'|'REVIEW'|null;
  allocationNote?:string|null;
  allocatedLeaseId?:number|null;
  boundaryLeaseId?:number|null;
  replacementMeterId?:number|null;
  replacementOpening?:number|null;
  specialReason?:string|null;
  workflowStatus?:'PENDING_VALIDATION'|'PENDING_APPROVAL'|'RETURNED_FOR_CORRECTION'|'APPROVED';
}

export interface WaterStatsResponse {
  totalConsumption: number;
  totalRevenue: number;
  avgConsumption: number;
  totalReadings: number;
  pendingCount: number;
}

export interface MonthlyWaterStats {
  month: string;
  consumption: number;
  revenue: number;
  count: number;
}

export interface HighUsageResponse {
  unitId: number;
  property: string;
  consumption: number;
  billingPeriod: string;
}
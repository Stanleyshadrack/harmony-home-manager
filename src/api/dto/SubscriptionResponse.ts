export type SubscriptionPlan = "BASIC" | "PREMIUM" | "ENTERPRISE";

export type SubscriptionStatus = "ACTIVE" | "SUSPENDED" | "EXPIRED" | "PENDING";


export interface SubscriptionResponse {
  id: number;
  companyId: number;
  companyName: string;
  landlordId?: number;
  trial?: boolean;
  complimentary?: boolean;
  inGrace?: boolean;
  graceEndDate?: string;
  overCapacity?: boolean;
  daysRemaining?: number;
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
  status: SubscriptionStatus;
  maxProperties: number;
  maxUnits: number;
  currentProperties: number;
  currentUnits: number;
  startDate: string;
  endDate: string;
  createdAt: string;
  updatedAt: string;
}

export type BillingCycle = "MONTHLY" | "ANNUAL";

export interface UpdateSubscriptionRequest {
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
}
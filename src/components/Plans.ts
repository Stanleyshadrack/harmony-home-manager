export type SubscriptionPlan = "BASIC" | "PREMIUM" | "ENTERPRISE";
export interface SubscriptionPlanDetails {
  id: SubscriptionPlan; name: string; price: number; maxProperties: number; maxUnits: number; features: string[];
}
/** Compatibility metadata for legacy components only. Never use this to charge or authorize.
 * The subscription page obtains its prices and capacities from /api/subscriptions/catalogue.
 * Enterprise zero values are unspecified placeholders, not entitlements or a free price.
 */
export const SUBSCRIPTION_PLANS: SubscriptionPlanDetails[] = [
 {id:"BASIC",name:"Basic",price:1000,maxProperties:1,maxUnits:10,features:["1 property","10 units","Core property management"]},
 {id:"PREMIUM",name:"Premium",price:1500,maxProperties:3,maxUnits:30,features:["3 properties","30 units","Core property management","Secure messaging","Reminders","Financial reports"]},
 {id:"ENTERPRISE",name:"Enterprise",price:0,maxProperties:0,maxUnits:0,features:["Custom property capacity","Custom unit capacity","Custom quotation","Secure messaging","Reminders","Financial reports"]},
];

import {apiRequest} from '@/api/https';
import type {SubscriptionPlan,BillingCycle} from '@/api/dto/SubscriptionResponse';
export type CataloguePlan={id:SubscriptionPlan;name:string;maxProperties:number|null;maxUnits:number|null;monthlyPrice:number|null;annualPrice:number|null;currency:'KES';annualDiscountPercent:number;secureMessaging:boolean;reminders:boolean;financialReports:boolean};
export type EnterpriseQuote={companyId:number;maxProperties:number;maxUnits:number;monthlyPrice:number;annualPrice:number;currency:'KES'};
export type EnterpriseRequest={maxProperties:number;maxUnits:number;monthlyPrice:number};
const ROOT='/api/subscriptions';
export const subscriptionCatalogue={
 fetch:()=>apiRequest<null,CataloguePlan[]>({path:ROOT+'/catalogue',method:'GET'}),
 setPrice:(plan:'BASIC'|'PREMIUM',monthlyPrice:number)=>apiRequest<{monthlyPrice:number},CataloguePlan[]>({path:ROOT+'/catalogue/'+plan,method:'PUT',body:{monthlyPrice},retry:false}),
 myQuote:()=>apiRequest<null,EnterpriseQuote|null>({path:ROOT+'/me/enterprise-quote',method:'GET'}),
 quote:(companyId:number)=>apiRequest<null,EnterpriseQuote|null>({path:ROOT+'/'+companyId+'/enterprise-quote',method:'GET'}),
 setQuote:(companyId:number,body:EnterpriseRequest)=>apiRequest<EnterpriseRequest,EnterpriseQuote>({path:ROOT+'/'+companyId+'/enterprise-quote',method:'PUT',body,retry:false}),
};
export function priceForCycle(plan:Pick<CataloguePlan,'monthlyPrice'|'annualPrice'>,cycle:BillingCycle):number|null{return cycle==='ANNUAL'?plan.annualPrice:plan.monthlyPrice;}
export function kes(amount:number){return new Intl.NumberFormat('en-KE',{style:'currency',currency:'KES',minimumFractionDigits:0,maximumFractionDigits:2}).format(amount);}
export function remaining(used:number,limit:number){return Math.max(0,limit-used);}

import {apiRequest} from '@/api/https';
import type {SubscriptionPlan} from '@/api/dto/SubscriptionResponse';
import type {CataloguePlan,EnterpriseQuote} from '@/api/service/subscriptionCatalogue';
export type PortfolioCompany={companyId:number;companyName:string;plan:SubscriptionPlan|null;billingCycle:string|null;status:string|null;lifecycle:string;trial:boolean;complimentary:boolean;startDate:string|null;endDate:string|null;maxProperties:number|null;maxUnits:number|null;currentProperties:number;currentUnits:number;landlords:number;lastPayment:string|null};
export type AdminEvent={id:number;companyId:number|null;actorId:number;action:string;reason:string;beforeState:string|null;afterState:string|null;createdAt:string};
export type Features={plan:SubscriptionPlan;secureMessaging:boolean;reminders:boolean;financialReports:boolean};
export type Reconciliation={id:number;companyId:number;companyName:string;plan:SubscriptionPlan;status:string;amountDue:number;paidAmount:number|null;receiptNumber:string|null;reviewReason:string|null;createdAt:string;noteCount:number};
export type ReviewNote={id:number;actorId:number;evidenceReference:string;note:string;createdAt:string};
export type Promotion={code:string;plan:SubscriptionPlan;discountPercent:number;startsOn:string;endsOn:string;enabled:boolean};
export type Dashboard={companies:PortfolioCompany[];metrics:{collectionsMonth:number;pendingAmount:number;reviewCount:number;pendingCount:number;mrr:number;arr:number;verifiedPaidCompanies:number;forecastNextThreeMonths:number};collectionHistory:{month:string;amount:number}[];retention:{priorCohort:number;retained:number};asOf:string};
const ROOT='/api/subscriptions/admin';
const get=<T,>(suffix:string)=>apiRequest<null,T>({path:ROOT+suffix,method:'GET'});
const write=<T,B,>(suffix:string,body:B,method:'PUT'|'POST'='PUT')=>apiRequest<B,T>({path:ROOT+suffix,method,body,retry:false});
export type GrantPreview={eligible:boolean;blockers:{code:string;message:string}[];minimumDays:number;proposedEndDate:string|null;existingEndDate:string|null;maxProperties:number|null;maxUnits:number|null;currentProperties:number;currentUnits:number};
export const subscriptionAdmin={
 grantPreview:(id:number,plan:SubscriptionPlan,days:number)=>get<GrantPreview>('/companies/'+id+'/grant-preview?plan='+encodeURIComponent(plan)+'&days='+days),
 portfolio:()=>get<PortfolioCompany[]>('/portfolio'),dashboard:()=>get<Dashboard>('/dashboard'),
 history:(id?:number)=>get<AdminEvent[]>('/history'+(id==null?'':'?companyId='+id)),
 act:(id:number,body:{action:string;reason:string;plan?:SubscriptionPlan;days?:number})=>write<unknown,typeof body>('/companies/'+id+'/action',body,'POST'),
 price:(plan:SubscriptionPlan,body:{monthlyPrice:number;reason:string})=>write<CataloguePlan[],typeof body>('/prices/'+plan,body),
 quote:(id:number,body:{maxProperties:number;maxUnits:number;monthlyPrice:number;reason:string})=>write<EnterpriseQuote,typeof body>('/companies/'+id+'/quotation',body),
 features:()=>get<Features[]>('/features'),
 saveFeatures:(plan:SubscriptionPlan,body:Omit<Features,'plan'>&{reason:string})=>write<Features[],typeof body>('/features/'+plan,body),
 reconciliation:()=>get<Reconciliation[]>('/reconciliation'),notes:(id:number)=>get<ReviewNote[]>('/reconciliation/'+id+'/notes'),
 verify:(id:number,reason:string)=>write<{outcome:string;verified:boolean},{reason:string}>('/reconciliation/'+id+'/verify',{reason},'POST'),
 note:(id:number,body:{evidenceReference:string;note:string})=>write<unknown,typeof body>('/reconciliation/'+id+'/notes',body,'POST'),
 promotions:()=>get<Promotion[]>('/promotions'),
 promotion:(body:Promotion&{reason:string})=>write<Promotion[],typeof body>('/promotions',body),
};

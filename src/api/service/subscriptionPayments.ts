import {apiRequest} from '@/api/https';
import type {SubscriptionPlan,BillingCycle} from '@/api/dto/SubscriptionResponse';
export type CompanySubscriptionInvoice={id:number;companyId:number;plan:SubscriptionPlan;billingCycle:BillingCycle;maxProperties:number;maxUnits:number;monthlyPrice:number;amountDue:number;status:'INITIATING'|'PENDING'|'PAID'|'FAILED'|'REVIEW';receiptNumber:string|null;paidAmount:number|null;createdAt:string;paidAt:string|null;periodStart:string|null;periodEnd:string|null;reviewReason:string|null};
export type SubscriptionCheckoutRequest={plan:SubscriptionPlan;billingCycle:BillingCycle;phone:string;requestId:string;expectedAmount:number;expectedProperties:number;expectedUnits:number;expectedProrated:boolean;expectedPaidThrough:string|null;expectedSourceInvoiceId:number|null;expectedQuotedOn:string|null;promotionCode:string|null;expectedPromotionPercent:number|null};
export type SubscriptionPaymentQuote={plan:SubscriptionPlan;billingCycle:BillingCycle;maxProperties:number;maxUnits:number;monthlyPrice:number;amountDue:number;prorated:boolean;unusedCredit:number;targetRemaining:number;paidThrough:string|null;sourceInvoiceId:number|null;quotedOn:string;promotionCode:string|null;promotionPercent:number|null;promotionDiscount:number};
export const subscriptionPayments={
 quote:(plan:SubscriptionPlan,cycle:BillingCycle,promotionCode?:string)=>apiRequest<null,SubscriptionPaymentQuote>({path:'/api/subscriptions/me/quote?plan='+encodeURIComponent(plan)+'&billingCycle='+encodeURIComponent(cycle)+(promotionCode?'&promotionCode='+encodeURIComponent(promotionCode.trim()):''),method:'GET'}),
 config:()=>apiRequest<null,{enabled:boolean}>({path:'/api/subscriptions/payments/config',method:'GET'}),
 history:(companyId?:number)=>apiRequest<null,CompanySubscriptionInvoice[]>({path:companyId==null?'/api/subscriptions/me/invoices':'/api/subscriptions/'+companyId+'/invoices',method:'GET'}),
 pay:(body:SubscriptionCheckoutRequest)=>apiRequest<SubscriptionCheckoutRequest,CompanySubscriptionInvoice>({path:'/api/subscriptions/me/pay',method:'POST',body,retry:false,timeout:45000}),
};

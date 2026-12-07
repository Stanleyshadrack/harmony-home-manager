import type {SubscriptionResponse} from '@/api/dto/SubscriptionResponse';
export type CapacityKind='units'|'properties';
export function capacityUsage(s:SubscriptionResponse,kind:CapacityKind){
 const used=kind==='units'?s.currentUnits:s.currentProperties;
 const limit=kind==='units'?s.maxUnits:s.maxProperties;
 return {used,limit,remaining:Math.max(0,limit-used),blocked:s.status!=='ACTIVE'||used>=limit};
}
export function isSubscriptionLimit(error:unknown){return error instanceof Error&&/company has reached its subscription (?:unit|property) limit|company subscription is not active/i.test(error.message);}

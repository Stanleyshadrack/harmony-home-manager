import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import type {SubscriptionResponse} from '@/api/dto/SubscriptionResponse';
export type CapacityKind='units'|'properties';
export function capacityUsage(s:SubscriptionResponse,kind:CapacityKind){
 const used=kind==='units'?s.currentUnits:s.currentProperties;
 const limit=kind==='units'?s.maxUnits:s.maxProperties;
 return {used,limit,remaining:Math.max(0,limit-used),blocked:s.status!=='ACTIVE'||used>=limit};
}
export function isSubscriptionLimit(error:unknown){return error instanceof Error&&/company has reached its subscription (?:unit|property) limit|company subscription is not active/i.test(error.message);}
export function useSubscriptionCapacity(companyId?:number|null){
 const {user,isLoading}=useAuth();
 const landlord=user?.role==='landlord',admin=user?.role==='super_admin';
 const enabled=!!user&&!isLoading&&(landlord||(admin&&!!companyId));
 const q=useQuery({queryKey:['subscription-capacity',user?.id,admin?companyId:'me'],queryFn:()=>apiRequest<null,SubscriptionResponse>({path:landlord?'/api/subscriptions/me/capacity':'/api/subscriptions/'+companyId+'/capacity',method:'GET'}),enabled,retry:false,staleTime:0,refetchOnMount:'always',refetchOnWindowFocus:true,refetchInterval:30000});
 return {...q,enabled,landlord,admin};
}

import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import type {SubscriptionResponse} from '@/api/dto/SubscriptionResponse';
export {capacityUsage,isSubscriptionLimit,type CapacityKind} from '@/utils/subscriptionCapacityPolicy';
export function useSubscriptionCapacity(companyId?:number|null){
 const {user,isLoading}=useAuth();
 const landlord=user?.role==='landlord',admin=user?.role==='super_admin';
 const enabled=!!user&&!isLoading&&(landlord||(admin&&!!companyId));
 const q=useQuery({queryKey:['subscription-capacity',user?.id,admin?companyId:'me'],queryFn:()=>apiRequest<null,SubscriptionResponse>({path:landlord?'/api/subscriptions/me/capacity':'/api/subscriptions/'+companyId+'/capacity',method:'GET'}),enabled,retry:false,staleTime:0,refetchOnMount:'always',refetchOnWindowFocus:true,refetchInterval:30000});
 return {...q,enabled,landlord,admin};
}

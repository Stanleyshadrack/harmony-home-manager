import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
export type PaidFeature='secureMessaging'|'reminders'|'financialReports';
export type SubscriptionFeatures=Record<PaidFeature,boolean>;
export function featureForPath(path:string):PaidFeature|null{
 const first=path.split('/').filter(Boolean)[0];
 return first==='messages'?'secureMessaging':first==='notifications'?'reminders':first==='reports'?'financialReports':null;
}
export function useSubscriptionFeatures(){
 const {user,isLoading}=useAuth();
 const query=useQuery({queryKey:['subscription-features',user?.id],queryFn:()=>apiRequest<null,SubscriptionFeatures>({path:'/api/subscriptions/features',method:'GET'}),enabled:!!user&&!isLoading&&!user.settlementOnly,staleTime:0,refetchOnMount:'always',refetchOnWindowFocus:true,refetchInterval:30000,retry:false});
 return {allowed:(feature:PaidFeature)=>!!user&&!user.settlementOnly&&(user.role==='super_admin'||(!query.isError&&query.data?.[feature]===true)),loading:!!user&&user.role!=='super_admin'&&query.isPending&&!user.settlementOnly,error:query.isError,refresh:query.refetch};
}

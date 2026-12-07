import type {PortfolioCompany} from '@/api/service/subscriptionAdministration';
export function capacityState(c:PortfolioCompany){
 if(c.maxProperties==null||c.maxUnits==null||c.maxProperties<=0||c.maxUnits<=0)return 'Unassigned';
 if(c.currentProperties>c.maxProperties||c.currentUnits>c.maxUnits)return 'Over capacity';
 const utilization=Math.max(c.currentProperties/c.maxProperties,c.currentUnits/c.maxUnits);
 return utilization>=1?'Limit reached':utilization>=.9?'90% or more':utilization>=.8?'80% or more':'Available';
}

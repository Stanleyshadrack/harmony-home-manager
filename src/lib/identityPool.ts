import { apiRequest } from '@/api/https';

export const identityPoolEnabled = process.env.NEXT_PUBLIC_IAM_POOL_ENABLED === 'true';
export const identityStatuses = ['AVAILABLE','RESERVED','ACTIVE','SUSPENDED','QUARANTINED','RETIRED'] as const;
export type IdentityStatus = typeof identityStatuses[number];
export type IdentityScope = {landlordId:number;companyId:number;label:string};
export type PoolIdentity = {id:number;email:string;role:string;status:IdentityStatus;landlordId:number|null;companyId:number|null};
export type PoolPage = {items:PoolIdentity[];counts:Record<IdentityStatus,number>;total:number;page:number;size:number};
export type GenerateIdentities = {landlordId:number;role:'EMPLOYEE'|'TENANT';count:number};
export function listIdentityScopes() {
  return apiRequest<never,IdentityScope[]>({path:'/api/identity-pool/scopes',method:'GET'});
}
export function listIdentities(query:string,status:string,page:number,size=20) {
  const params = new URLSearchParams({query,status,page:String(page),size:String(size)});
  return apiRequest<never,PoolPage>({path:'/api/identity-pool?'+params.toString(),method:'GET'});
}
export function generateIdentities(body:GenerateIdentities) {
  return apiRequest<GenerateIdentities,PoolIdentity[]>({path:'/api/identity-pool/generate',method:'POST',body,retry:false});
}

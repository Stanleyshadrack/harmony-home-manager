import { apiRequest } from '@/api/https';

export const identityPoolEnabled = process.env.NEXT_PUBLIC_IAM_POOL_ENABLED === 'true';
export const identityStatuses = ['AVAILABLE','RESERVED','ACTIVE','SUSPENDED','QUARANTINED','RETIRED'] as const;
export type IdentityStatus = typeof identityStatuses[number];
export type IdentityScope = {landlordId:number;companyId:number;label:string;propertyIds?:number[];landlordName?:string;companyName?:string};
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

export type Reservation = {identity:PoolIdentity;expiresAt:string};
export type IdentityHistory = {action:string;previousStatus:string|null;newStatus:string;actorId:number;at:string};
export function reserveIdentity(body:Pick<GenerateIdentities,'landlordId'|'role'>) {
  return apiRequest<typeof body,Reservation>({path:'/api/identity-pool/reserve',method:'POST',body,retry:false});
}
export function changeUnassignedIdentity(id:number,action:'release-reservation'|'retire') {
  return apiRequest<never,void>({path:'/api/identity-pool/'+id+'/'+action,method:'POST',retry:false});
}
export function identityHistory(id:number) {
  return apiRequest<never,IdentityHistory[]>({path:'/api/identity-pool/'+id+'/history',method:'GET'});
}

export type MigrationPreview = {
  userCounts:{role:string;count:number}[];
  categoryCounts:{category_code:string;count:number}[];
  employeeTitlesNeedingReview:number;
  unmappedCurrentIdentities:number;
  existingDomainAddresses:number;
};
export function getMigrationPreview() {
  return apiRequest<never,MigrationPreview>({path:'/api/identity-pool/migration-preview',method:'GET'});
}

export type StagedOwner = {userId:number;name:string;role:string};
export type Ownership = {userId:number;assignedAt:string;releasedAt:string|null};
export function migrationCandidates(id:number,query:string) {
  return apiRequest<never,StagedOwner[]>({path:'/api/identity-pool/'+id+'/candidates?'+new URLSearchParams({query}),method:'GET'});
}
export function getOwnership(id:number) {
  return apiRequest<never,Ownership[]>({path:'/api/identity-pool/'+id+'/ownership',method:'GET'});
}
export function stageAssignment(id:number,userId:number) {
  return apiRequest<{userId:number},void>({path:'/api/identity-pool/'+id+'/stage-assignment',method:'POST',body:{userId},retry:false});
}
export function cancelStagedAssignment(id:number) {
  return apiRequest<never,void>({path:'/api/identity-pool/'+id+'/cancel-staged-assignment',method:'POST',retry:false});
}

import { apiRequest } from '@/api/https';
import type { AuthTokens } from '@/services/tokenService';

export const managedAuthEnabled=process.env.NEXT_PUBLIC_IAM_MANAGED_AUTH_ENABLED==='true';
export type IssuedActivation={email:string;activationId:number;credential:string;expiresAt:string};
export type ActivationRequest={email:string;activationId:number;credential:string};
export type Enrollment={secret:string;qrImage:string};
export function issueActivation(id:number){
  return apiRequest<never,IssuedActivation>({path:'/api/auth/managed/issue/'+id,method:'POST',retry:false});
}
export function beginActivation(body:ActivationRequest){
  return apiRequest<ActivationRequest,Enrollment>({path:'/api/auth/managed/activation/begin',method:'POST',body,retry:false});
}
export function finishActivation(body:ActivationRequest&{password:string;code:string}){
  return apiRequest<typeof body,{recoveryCodes:string[]}>({path:'/api/auth/managed/activation/finish',method:'POST',body,retry:false});
}
export function managedLogin(body:{email:string;password:string;factor:string;recovery:boolean;trustDevice?:boolean}){
  return apiRequest<typeof body,AuthTokens & {mfaRequired?:boolean}>({path:'/api/auth/managed/login',method:'POST',body,retry:false});
}

export function recoverAccount(id:number,reason:string,identityVerified:boolean){
  return apiRequest<{reason:string;identityVerified:boolean},IssuedActivation>({path:'/api/auth/managed/recover/'+id,method:'POST',body:{reason,identityVerified},retry:false});
}
export function quarantineAccount(id:number,reason:string){
  return apiRequest<{reason:string},void>({path:'/api/auth/managed/quarantine/'+id,method:'POST',body:{reason},retry:false});
}
export function releaseQuarantine(id:number,reason:string,obligationsReviewed:boolean){
  return apiRequest<{reason:string;obligationsReviewed:boolean},void>({path:'/api/auth/managed/release-quarantine/'+id,method:'POST',body:{reason,obligationsReviewed},retry:false});
}

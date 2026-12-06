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
export function managedLogin(body:{email:string;password:string;factor:string;recovery:boolean}){
  return apiRequest<typeof body,AuthTokens>({path:'/api/auth/managed/login',method:'POST',body,retry:false});
}

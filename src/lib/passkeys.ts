import {apiRequest} from '@/api/https';
import type {AuthTokens} from '@/services/tokenService';
export const passkeysEnabled=process.env.NEXT_PUBLIC_IAM_PASSKEYS_ENABLED==='true';
type Options={challengeId:string;optionsJson:string};
type JsonDescriptor=Omit<PublicKeyCredentialDescriptor,'id'>&{id:string};
type CreationJson=Omit<PublicKeyCredentialCreationOptions,'challenge'|'user'|'excludeCredentials'>&{challenge:string;user:Omit<PublicKeyCredentialUserEntity,'id'>&{id:string};excludeCredentials?:JsonDescriptor[]};
type RequestJson=Omit<PublicKeyCredentialRequestOptions,'challenge'|'allowCredentials'>&{challenge:string;allowCredentials?:JsonDescriptor[]};
export type PasskeyInfo={credentialId:string;createdAt:string;lastUsedAt:string|null};
function bytes(value:string):ArrayBuffer{
 const normalized=value.replace(/-/g,'+').replace(/_/g,'/');
 const decoded=atob(normalized.padEnd(Math.ceil(normalized.length/4)*4,'='));
 const out=new Uint8Array(decoded.length);for(let i=0;i<decoded.length;i++)out[i]=decoded.charCodeAt(i);return out.buffer;
}
function encode(value:ArrayBuffer):string{
 let binary='';for(const b of new Uint8Array(value))binary+=String.fromCharCode(b);
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function descriptors(values?:JsonDescriptor[]){return values?.map(v=>({...v,id:bytes(v.id)}));}
function available(){if(!window.isSecureContext||!window.PublicKeyCredential||!navigator.credentials)throw new Error('Passkeys are unavailable in this browser or insecure context');}
function response(credential:PublicKeyCredential,registration:boolean):string{
 const r=credential.response;
 const common={clientDataJSON:encode(r.clientDataJSON)};
 const body=registration?{...common,attestationObject:encode((r as AuthenticatorAttestationResponse).attestationObject),
   transports:(r as AuthenticatorAttestationResponse).getTransports?.()??[]}:
   {...common,authenticatorData:encode((r as AuthenticatorAssertionResponse).authenticatorData),signature:encode((r as AuthenticatorAssertionResponse).signature),
   userHandle:(r as AuthenticatorAssertionResponse).userHandle?encode((r as AuthenticatorAssertionResponse).userHandle!):null};
 return JSON.stringify({id:credential.id,rawId:encode(credential.rawId),type:credential.type,response:body,clientExtensionResults:credential.getClientExtensionResults(),authenticatorAttachment:credential.authenticatorAttachment});
}
const path='/api/auth/managed/passkeys';
export function sendPasskeyManagementCode(password:string){return apiRequest<{password:string},boolean>({path:path+'/management-code',method:'POST',body:{password},retry:false});}
export async function registerPasskey(password:string,totp:string){
 available();
 const options=await apiRequest<{password:string;totp:string},Options>({path:path+'/register/begin',method:'POST',body:{password,totp},retry:false});
 const p=(JSON.parse(options.optionsJson) as {publicKey:CreationJson}).publicKey;
 const publicKey:PublicKeyCredentialCreationOptions={...p,challenge:bytes(p.challenge),user:{...p.user,id:bytes(p.user.id)},excludeCredentials:descriptors(p.excludeCredentials)};
 const credential=await navigator.credentials.create({publicKey});
 if(!(credential instanceof PublicKeyCredential))throw new Error('Registration cancelled');
 return apiRequest<{challengeId:string;response:string},boolean>({path:path+'/register/finish',method:'POST',body:{challengeId:options.challengeId,response:response(credential,true)},retry:false});
}
export function supportsPasskeys(){
 return typeof window!=='undefined'&&window.isSecureContext&&!!window.PublicKeyCredential&&!!navigator.credentials;
}
export async function createInvitationPasskey(token:string){
 available();
 const options=await apiRequest<{token:string},Options>({path:'/api/auth/managed/onboarding/passkey',method:'POST',body:{token},retry:false});
 const p=(JSON.parse(options.optionsJson) as {publicKey:CreationJson}).publicKey;
 const publicKey:PublicKeyCredentialCreationOptions={...p,challenge:bytes(p.challenge),user:{...p.user,id:bytes(p.user.id)},excludeCredentials:descriptors(p.excludeCredentials)};
 const credential=await navigator.credentials.create({publicKey});
 if(!(credential instanceof PublicKeyCredential))throw new Error('Passkey creation cancelled');
 return {challengeId:options.challengeId,response:response(credential,true)};
}
export async function signInWithPasskey(email:string,password:string){
 available();
 const options=await apiRequest<{email:string;password:string},Options>({path:path+'/assert/begin',method:'POST',body:{email,password},retry:false});
 const p=(JSON.parse(options.optionsJson) as {publicKey:RequestJson}).publicKey;
 const publicKey:PublicKeyCredentialRequestOptions={...p,challenge:bytes(p.challenge),allowCredentials:descriptors(p.allowCredentials)};
 const credential=await navigator.credentials.get({publicKey});
 if(!(credential instanceof PublicKeyCredential))throw new Error('Authentication cancelled');
 return apiRequest<{challengeId:string;response:string},AuthTokens>({path:path+'/assert/finish',method:'POST',body:{challengeId:options.challengeId,response:response(credential,false)},retry:false});
}
export async function signInPasswordless(){
 available();
 const options=await apiRequest<never,Options>({path:path+'/passwordless/begin',method:'POST',retry:false});
 const p=(JSON.parse(options.optionsJson) as {publicKey:RequestJson}).publicKey;
 const publicKey:PublicKeyCredentialRequestOptions={...p,challenge:bytes(p.challenge),allowCredentials:descriptors(p.allowCredentials)};
 const credential=await navigator.credentials.get({publicKey});
 if(!(credential instanceof PublicKeyCredential))throw new Error('Authentication cancelled');
 return apiRequest<{challengeId:string;response:string},AuthTokens>({path:path+'/passwordless/finish',method:'POST',body:{challengeId:options.challengeId,response:response(credential,false)},retry:false});
}
export function listPasskeys(){return apiRequest<never,PasskeyInfo[]>({path,method:'GET'});}
export function removePasskey(credentialId:string,password:string,totp:string){return apiRequest<{credentialId:string;password:string;totp:string},boolean>({path:path+'/remove',method:'POST',body:{credentialId,password,totp},retry:false});}

/** Obtain a fresh user-verified assertion for a server-issued sensitive action. No login or token replacement. */
export async function sensitivePasskeyAssertion(optionsJson:string):Promise<string>{
 available();
 const p=(JSON.parse(optionsJson) as {publicKey:RequestJson}).publicKey;
 const publicKey:PublicKeyCredentialRequestOptions={...p,challenge:bytes(p.challenge),allowCredentials:descriptors(p.allowCredentials),userVerification:'required'};
 const credential=await navigator.credentials.get({publicKey});
 if(!(credential instanceof PublicKeyCredential))throw new Error('Authorization cancelled');
 return response(credential,false);
}

import {apiRequest} from '@/api/https';
import type {CompleteOnboardingPayload} from '@/api/service/completeOnboardingService';
export type EnrollmentMethod='TOTP'|'PASSKEY';
export type ApplicationState='UNSUBMITTED'|'PENDING'|'AWAITING_LEASE'|'READY'|'REJECTED'|'INACTIVE';
export type PasskeyProof={challengeId:string;response:string};
const path='/api/auth/managed/onboarding';
export const onboardingSecurity={
 options:(token:string)=>apiRequest<{token:string},{passkeysEnabled:boolean}>({path:path+'/options',method:'POST',body:{token},retry:false}),
 totp:(token:string)=>apiRequest<{token:string},{secret:string;qrImage:string}>({path:path+'/totp',method:'POST',body:{token},retry:false}),
 status:(token:string)=>apiRequest<{token:string},{state:ApplicationState}>({path:path+'/status',method:'POST',body:{token},retry:false}),
 submit:(profile:CompleteOnboardingPayload,password:string,method:EnrollmentMethod,code?:string,proof?:PasskeyProof)=>
  apiRequest<{profile:CompleteOnboardingPayload;password:string;method:EnrollmentMethod;code?:string;challengeId?:string;response?:string},{recoveryCodes:string[]}>({
   path:path+'/submit',method:'POST',body:{profile,password,method,code,...proof},retry:false,timeout:120000,
  }),
};

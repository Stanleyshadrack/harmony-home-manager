import {useRef,useState,useEffect} from 'react';
import {apiRequest} from '@/api/https';
import {sensitivePasskeyAssertion,supportsPasskeys} from '@/lib/passkeys';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {ShieldCheck,KeyRound} from 'lucide-react';
export const merchantStepUpEnabled=process.env.NEXT_PUBLIC_COLLECTIONS_STEP_UP_ENABLED==='true';
export type SensitiveProof={challengeId:string;response?:string;password?:string;totp?:string};
export type SensitivePurpose='PRODUCTION_CREDENTIALS'|'OWNERSHIP_DECISION'|'CREDENTIAL_APPROVAL'|'MERCHANT_SUSPENSION'|'ACTIVATION_REQUEST'|'ACTIVATION_DECISION'|'ELIGIBILITY_SUBMISSION'|'ELIGIBILITY_DECISION'|'APPLICATION_SUBMISSION'|'APPLICATION_REVIEW'|'RECOVERY_RESUME'|'DEFAULT_REQUEST'|'DEFAULT_DECISION'|'APPLICATION_AMENDMENT'|'ACTIVATION_PLAN'|'FINAL_ACTIVATION_DECISION'|'INVOICE_RECOVERY_REQUEST'|'INVOICE_RECOVERY_APPROVAL'|'APPLICATION_REMOVAL';
export type MerchantAmendmentDetails={displayName:string;businessName:string;accountType:string;receivingNumber:string;businessShortcode:string;storeNumber:string|null;headOfficeNumber:string|null;referenceStrategy:string;manualAccountReference:string|null;description:string|null;propertyIds:number[]};
export type ActivationPlan={propertyIds:number[];reason:string};
export type FinalReview={requestId:string;decision:string;reason:string};
type Options={challengeId:string;method:'PASSKEY'|'TOTP';optionsJson:string|null;expiresInSeconds:number};
export function MerchantStepUp({merchantId,purpose,propertyId,routeRequestId,proposedShortcode,proposedDetails,activationPlan,finalReview,disabled,onAuthorize,onBusy,label}:{merchantId:number;purpose:SensitivePurpose;propertyId?:number;routeRequestId?:string;proposedShortcode?:string;proposedDetails?:MerchantAmendmentDetails;activationPlan?:ActivationPlan;finalReview?:FinalReview;disabled?:boolean;onAuthorize:(proof:SensitiveProof)=>Promise<void>;onBusy?:(busy:boolean)=>void;label:string}){
 const [method,setMethod]=useState<'PASSKEY'|'TOTP'>('PASSKEY'),[password,setPassword]=useState(''),[totp,setTotp]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;}},[]);
 async function authorize(){
  if(lock.current||disabled||!merchantStepUpEnabled)return;
  lock.current=true;setBusy(true);onBusy?.(true);setError('');
  try{
   const opt=await apiRequest<{purpose:SensitivePurpose;method:string;propertyId?:number;routeRequestId?:string;proposedShortcode?:string;proposedDetails?:MerchantAmendmentDetails;activationPlan?:ActivationPlan;finalReview?:FinalReview},Options>({path:'/api/collections/step-up/'+merchantId+'/begin',method:'POST',body:{purpose,method,propertyId,routeRequestId,proposedShortcode,proposedDetails,activationPlan,finalReview},retry:false});
   if(opt.method!==method||!opt.challengeId)throw Error('Authorization unavailable');
   let proof:SensitiveProof;
   if(method==='PASSKEY'){
    if(!opt.optionsJson)throw Error('Passkey unavailable');
    proof={challengeId:opt.challengeId,response:await sensitivePasskeyAssertion(opt.optionsJson)};
   }else proof={challengeId:opt.challengeId,password,totp};
   if(!active.current)return;
   await onAuthorize(proof);
  }catch(e){if(active.current){
    const message=e instanceof Error?e.message:'';
    const guidance:Record<string,string>={
      AMENDMENT_NOT_PENDING:'This application is no longer awaiting ownership or credential approval. Reopen it and check its current status.',
      AMENDMENT_SELECTED_ROUTE:'This merchant is a selected payment destination. Use the controlled payment-route workflow before editing it.',
      AMENDMENT_PREVIOUSLY_ACTIVE:'This merchant was previously active. Contact the Super Admin to use controlled recovery.',
      AMENDMENT_EMERGENCY_HOLD:'An emergency security review is outstanding. The Super Admin must resolve it before an amendment.',
      AMENDMENT_RECOVERY_REQUIRED:'A previous suspension has not been cleared through the authorized return-to-verification workflow. Contact the Super Admin.',
      REMOVAL_NOT_UNSUCCESSFUL:'This application no longer has a current unsuccessful verification. Refresh the merchant list.',
      REMOVAL_PAYMENT_ROUTE_HISTORY:'This merchant has payment destination history. Contact the Super Admin for controlled retirement.',
      REMOVAL_PAYMENT_HISTORY:'Payment history exists. Contact your administrator for controlled retirement.',
      REMOVAL_PREVIOUSLY_ACTIVE:'Previously active merchants cannot be deleted through self-service.',
      REMOVAL_SECURITY_HOLD:'An independent security review must be completed first.',
      REMOVAL_ACTIVATION_REVIEW:'An activation authorization is recorded or pending. Contact your administrator.',
      REMOVAL_CHECK_IN_PROGRESS:'A verification check is running. Refresh after it finishes.',
      STEP_UP_RATE_LIMIT:'Wait at least ten seconds before requesting another authorization.',
      STEP_UP_ACCOUNT_NOT_READY:'Your Harmony account is not ready for sensitive changes. Check email verification, onboarding and password setup; sign in again. Contact your administrator if the issue persists.',
      STEP_UP_PASSKEY_NOT_ENROLLED:'No registered Harmony passkey was found. Enroll a passkey in account Settings or use your enrolled authenticator.',
      STEP_UP_PASSKEY_UNAVAILABLE:'The passkey service is currently unavailable. Use your enrolled authenticator or retry later.',
      STEP_UP_SESSION_CHANGED:'Your security session changed. Sign in again and reopen this form.',
      STEP_UP_AUTHENTICATOR_NOT_ENROLLED:'No enrolled Harmony authenticator was found. Set up an authenticator in account Settings or use a registered passkey.'
    };
    const code=Object.keys(guidance).find(k=>message.includes(k));
    setError(code?guidance[code]:message.includes('[HTTP 409]')?'The server rejected the current application state. Reopen merchant details and check its approval and recovery status. If this persists, contact the Super Admin.': 'Authorization was not completed. Verify your enrolled factor and current session, then retry after ten seconds. If the issue persists, contact your administrator.');
   }}
  finally{lock.current=false;if(active.current){setPassword('');setTotp('');setBusy(false);onBusy?.(false);}}
 }
 if(!merchantStepUpEnabled)return <p role="status" className="text-sm text-muted-foreground">Sensitive changes are disabled in this environment.</p>;
 return <div className="space-y-3 rounded-lg border p-3"><div className="flex items-center gap-2 font-medium"><ShieldCheck className="h-4 w-4 shrink-0"/>Authorize this change</div><p className="text-sm text-muted-foreground">Use a registered Harmony passkey or your current password and an enrolled authenticator app. Email codes and ordinary login sessions do not authorize this action.</p><Label htmlFor="merchant-stepup-method">Verification method</Label><select id="merchant-stepup-method" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring" disabled={busy||disabled} value={method} onChange={e=>{setMethod(e.target.value as 'PASSKEY'|'TOTP');setError('');setPassword('');setTotp('');}}><option value="PASSKEY">Registered passkey</option><option value="TOTP">Password + authenticator code</option></select>{method==='PASSKEY'?<p className="text-xs text-muted-foreground">Use your device's fingerprint, face recognition or security key. If unavailable, enroll a passkey in Settings.</p>:<><Label htmlFor="merchant-stepup-password">Current Harmony password</Label><Input id="merchant-stepup-password" type="password" autoComplete="current-password" maxLength={72} value={password} disabled={busy||disabled} onChange={e=>setPassword(e.target.value)}/><Label htmlFor="merchant-stepup-totp">Authenticator code</Label><Input id="merchant-stepup-totp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={totp} disabled={busy||disabled} onChange={e=>setTotp(e.target.value.replace(/\D/g,''))}/><p className="text-xs text-muted-foreground">Use a fresh six-digit code from an enrolled Harmony authenticator. Never enter an M-Pesa PIN or Safaricom OTP.</p></>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<Button className="h-auto min-h-10 w-full whitespace-normal" disabled={busy||disabled||(method==='TOTP'?(!password||!/^\d{6}$/.test(totp)):!supportsPasskeys())} onClick={()=>void authorize()}><KeyRound className="mr-2 h-4 w-4 shrink-0"/>{busy?'Authorizing…':label}</Button></div>;
}

'use client';
import {useState,useEffect,useRef} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {apiRequest,ApiHttpError} from '@/api/https';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Card,CardHeader,CardTitle,CardContent,CardDescription} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Input} from '@/components/ui/input';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {MerchantStepUp,merchantStepUpEnabled,type SensitiveProof,type SensitivePurpose} from './MerchantStepUp';
import {toast} from 'sonner';
import {MerchantDefaultRoutes} from './MerchantDefaultRoutes';
import {CheckCircle2, Circle, ArrowRight, RefreshCw, ShieldAlert, Clock3} from 'lucide-react';
const base='/api/collections/step-up';
const human=(s:string)=>s.replaceAll('_',' ');
type Target={id:number;displayName:string;accountType?:string;receivingNumber?:string;businessShortcode?:string|null;initialAction?:string};
type RequestRow={proposed_property_count?:number;proposed_property_names?:string|null;request_id:string;maker_user_id:number;reason:string;approval_status:string;decision_reason:string|null;checker_user_id:number|null;created_at:string};
type EventRow={id:number;actor_user_id:number;previous_status:string;next_status:string;reason:string;created_at:string};
type Lifecycle={recoveryReady?:boolean;readiness:{status:string;emergency_review_clear?:boolean;property_scope_valid?:boolean;ownership_verified:boolean;current_credentials_approved:boolean;provider_eligibility_verified:boolean;production_activation_enabled:boolean};history:EventRow[];requests:RequestRow[]};
type OAuthStatus={probeEnabled:boolean;canTest:boolean;retryAfterSeconds?:number;testBlockReason?:string;outcome:string;oauthVerified:boolean;checkedAt?:string|null;attemptedAt?:string|null;attemptId?:string;category?:string;httpStatus?:number|null;durationMs?:number;vaultStatus?:string};
const oauthMessages:Record<string,[string,string]>={
 OAUTH_OK:['Connection verified','Safaricom accepted the approved Consumer Key and Secret. Merchant eligibility and STK passkey verification are still required.'],
 AUTH_REJECTED:['Authentication rejected','Safaricom did not accept the credentials. Confirm the production application and access with Safaricom before replacing approved credentials.'],
 CREDENTIAL_DECRYPTION_FAILED:['Credential vault unavailable','Harmony could not unlock the approved credentials. Contact your administrator with the verification reference.'],
 INVALID_CREDENTIAL_PAYLOAD:['Stored credentials could not be read','Ask your administrator to review the approved credential record.'],
 CONNECTION_TIMEOUT:['Safaricom response timed out','Try again after one minute. Contact support if this continues.'],
 DNS_FAILURE:['Provider address could not be resolved','Ask your administrator to check backend network and DNS connectivity.'],
 TLS_FAILURE:['Secure connection failed','Ask your administrator to check TLS connectivity to Safaricom.'],
 CONNECTION_FAILED:['Unable to reach Safaricom','Try again after one minute. If the issue persists, contact support.'],
 PROVIDER_RATE_LIMITED:['Provider rate limit reached','Allow the provider time to recover before retrying.'],
 PROVIDER_SERVER_ERROR:['Safaricom service error','Try again later. No credential changes are required based on this result alone.'],
 PROVIDER_HTTP_ERROR:['Unexpected provider HTTP response','Share the verification reference and HTTP status with support.'],
 INVALID_PROVIDER_RESPONSE:['Unexpected provider response','Contact support with the verification reference.'],
 ACCESS_TOKEN_MISSING:['Access token not received','Ask support to investigate the provider authentication response.'],
 RESPONSE_TOO_LARGE:['Provider response could not be processed','Contact support with the verification reference.'],
 INTERRUPTED:['Verification interrupted','Refresh the status and retry after one minute.'],
 INTERNAL_ERROR:['Verification could not be completed','Contact support with the verification reference.'],
 PROVIDER_UNAVAILABLE:['Connection not verified','The previous check has no detailed diagnosis. Run a new verification to identify the cause.'],
 NOT_TESTED:['Connection not yet tested','Run a verification using the approved production credentials.'],
 IN_PROGRESS:['Verification in progress','Refresh to see the result.'],
 INCOMPLETE:['Verification incomplete','Refresh and retry after one minute.'],
 SUPERSEDED:['Verification no longer current','The merchant configuration changed. Verify the current approved credentials.']
};
function oauthMessage(value:OAuthStatus){return oauthMessages[value.category==='LEGACY_RESULT'?value.outcome:value.category??value.outcome]??oauthMessages.PROVIDER_UNAVAILABLE;}

type EligibilityRow={id:string;provider_reference:string;account_type:string;receiving_number:string;business_shortcode:string;created_at:string;expires_at:string;recorded_by:number;decision:string|null;reason:string|null;status:string};
type EligibilityStatus={eligibilityEvidenceCurrent:boolean;productionActivationEnabled:boolean;history:EligibilityRow[]};
type PlanProperty={id:number;name:string;default_account_name:string|null;selected:boolean;pending_change:boolean};
type FinalReviewProperty={property_id:number;property_name:string;current_default_name:string|null;previous_request_id:string|null;current_request_id:string|null;live_default_conflict:boolean;pending_default_conflict:boolean;maker_reason:string};
type FinalReviewDetails={properties:FinalReviewProperty[];readiness:{ownership_verified:boolean;current_credentials_approved:boolean;property_scope_valid:boolean;emergency_review_clear:boolean;production_activation_enabled:boolean}};
type QueueRow={id:number;display_name:string;business_name:string;status:string;environment:string;account_type:string;receiving_number:string};
export function MerchantLifecycleDialog({target,onClose,onChanged,onOwnership,onCredentials}:{target:Target;onClose:()=>void;onChanged:()=>void;onOwnership?:()=>void;onCredentials?:()=>void}){
 const {user}=useAuth(),qc=useQueryClient(),admin=user?.role==='super_admin';
 const [action,setAction]=useState<SensitivePurpose|null>(null),[reason,setReason]=useState(''),[decision,setDecision]=useState(''),[requestId,setRequestId]=useState(''),[busy,setBusy]=useState(false);
 const q=useQuery({queryKey:['merchant-lifecycle',user?.id,target.id],queryFn:()=>apiRequest<never,Lifecycle>({path:base+'/'+target.id+'/lifecycle',method:'GET',retry:false}),retry:false,enabled:merchantStepUpEnabled,refetchInterval:15000});
 const data=q.data,r=data?.readiness;
 const [planProperties,setPlanProperties]=useState<number[]>([]),[planConfirmed,setPlanConfirmed]=useState(false);
 const planAction=action==='ACTIVATION_PLAN',finalReviewAction=action==='FINAL_ACTIVATION_DECISION';
 const [reviewConfirmed,setReviewConfirmed]=useState(false);
 const finalQuery=useQuery({queryKey:['merchant-final-review',user?.id,target.id,requestId],queryFn:()=>apiRequest<never,FinalReviewDetails>({path:base+'/'+target.id+'/final-activation-review/'+requestId,method:'GET',retry:false}),enabled:finalReviewAction&&admin&&!!requestId,retry:false});
 const finalReview={requestId,decision,reason:reason.trim()};
 const reviewCurrent=!!finalQuery.data&&!finalQuery.isError&&!finalQuery.isFetching&&finalQuery.data.properties.length>0;
 const approvalReady=reviewCurrent&&finalQuery.data?.readiness.ownership_verified===true&&finalQuery.data?.readiness.current_credentials_approved===true&&finalQuery.data?.readiness.property_scope_valid===true&&finalQuery.data?.readiness.emergency_review_clear===true&&finalQuery.data?.properties.every(p=>p.previous_request_id===p.current_request_id&&!p.live_default_conflict&&!p.pending_default_conflict)===true;
 const finalValid=reviewCurrent&&reviewConfirmed&&!!reason.trim()&&(decision==='REJECTED'||decision==='APPROVED'&&approvalReady);
 const planQuery=useQuery({queryKey:['merchant-activation-plan-properties',user?.id,target.id],queryFn:()=>apiRequest<never,{properties:PlanProperty[]}>({path:base+'/'+target.id+'/default-routes',method:'GET',retry:false}),enabled:planAction&&!admin,retry:false});
 const plan={propertyIds:[...planProperties].sort((a,b)=>a-b),reason:reason.trim()};
 const planValid=!!planQuery.data&&!planQuery.isError&&plan.propertyIds.length>0&&plan.propertyIds.every(id=>planQuery.data?.properties.some(p=>p.id===id&&!p.pending_change)===true)&&planConfirmed&&!!plan.reason;
 const [testing,setTesting]=useState(false),[oauthError,setOAuthError]=useState('');
 const oq=useQuery({queryKey:['merchant-production-oauth',user?.id,target.id],queryFn:()=>apiRequest<never,OAuthStatus>({path:base+'/'+target.id+'/production-oauth-status',method:'GET',retry:false}),enabled:merchantStepUpEnabled&&!!user?.id&&!!r,retry:false,refetchInterval:q=>Number(q.state.data?.retryAfterSeconds??0)>0?3000:15000});
 const eq=useQuery({queryKey:['merchant-eligibility',user?.id,target.id],queryFn:()=>apiRequest<never,EligibilityStatus>({path:base+'/'+target.id+'/eligibility',method:'GET',retry:false}),enabled:merchantStepUpEnabled&&!!user?.id&&!!r,retry:false,refetchInterval:15000});
 const [providerReference,setProviderReference]=useState(''),[accountType,setAccountType]=useState(''),[receivingNumber,setReceivingNumber]=useState(''),[businessShortcode,setBusinessShortcode]=useState(''),[providerMatched,setProviderMatched]=useState(false);
 const eligibilitySubmission=action==='ELIGIBILITY_SUBMISSION',eligibilityDecision=action==='ELIGIBILITY_DECISION';
 const eligibilityReady=!!r&&r.status==='PENDING_VERIFICATION'&&r.ownership_verified&&r.current_credentials_approved&&oq.data?.oauthVerified===true;
 const testOAuth=async()=>{
  if(testing||busy||action||!oq.data?.canTest)return;
  setTesting(true);setOAuthError('');
  try{
   await apiRequest({path:base+'/'+target.id+'/production-oauth-test',method:'POST',retry:false,timeout:25000});
   const refreshed=await oq.refetch();await Promise.all([eq.refetch(),q.refetch()]);onChanged();
   if(refreshed.data){const [title,description]=oauthMessage(refreshed.data);if(refreshed.data.oauthVerified)toast.success(title,{description});else toast.warning(title,{description});}
  }catch(error){
   const refreshed=await oq.refetch();onChanged();
   const remaining=refreshed.data?.retryAfterSeconds??0;
   if(refreshed.data?.oauthVerified)setOAuthError('');
   else if(remaining>0||error instanceof ApiHttpError&&error.message.includes('OAUTH_COOLDOWN'))setOAuthError('');
   else if(error instanceof ApiHttpError&&error.status===401)setOAuthError('Your session needs to be refreshed. Sign in again if required. No payment was initiated.');
   else if(error instanceof ApiHttpError&&error.status===409)setOAuthError('The current merchant configuration cannot be verified. Review the status and administrator checks. No payment was initiated.');
   else setOAuthError('Unable to complete verification. Refresh the status before retrying. No payment was initiated.');
  }
  finally{setTesting(false);}
 };

 const choose=(a:SensitivePurpose,id='')=>{setAction(a==='ACTIVATION_REQUEST'&&!suspended?'ACTIVATION_PLAN':a);setPlanProperties([]);setPlanConfirmed(false);setReviewConfirmed(false);setReason(a==='ACTIVATION_REQUEST'&&!suspended?'Request activation of the independently verified merchant and approved configuration.':'');setDecision('');setRequestId(id);setProviderReference('');setAccountType(target.accountType??'');setReceivingNumber(target.receivingNumber??'');setBusinessShortcode(target.businessShortcode??'');setProviderMatched(false);};
 const submit=async(proof:SensitiveProof)=>{
  if(!action)return;
  const suffix=finalReviewAction?'final-activation-decision':planAction?'activation-plan':eligibilitySubmission?'eligibility-submission':eligibilityDecision?'eligibility-decision':action==='RECOVERY_RESUME'?'resume-verification':action==='MERCHANT_SUSPENSION'?'suspend':action==='ACTIVATION_REQUEST'?'activation-request':'activation-decision';
  const body=finalReviewAction?{proof,review:finalReview}:planAction?{proof,plan}:eligibilitySubmission?{proof,providerReference:providerReference.trim(),accountType,receivingNumber:receivingNumber.trim(),businessShortcode:businessShortcode.trim()}:eligibilityDecision?{proof,evidenceId:requestId,decision,reason:reason.trim()}:{proof,reason:reason.trim(),...(action==='ACTIVATION_DECISION'?{requestId,decision}:{})};
  await apiRequest({path:base+'/'+target.id+'/'+suffix,method:'POST',body,retry:false});
  await Promise.all([q.refetch(),oq.refetch(),eq.refetch()]);
  setAction(null);setReason('');setDecision('');setRequestId('');
  void qc.invalidateQueries({queryKey:['merchant-lifecycle',user?.id]});
  void qc.invalidateQueries({queryKey:['merchant-lifecycle-queue',user?.id]});
  onChanged();
  toast.success(action==='RECOVERY_RESUME'?'Merchant returned to verification. Next: landlord verifies Safaricom connection.':action==='MERCHANT_SUSPENSION'?'Merchant suspended within Harmony.':'Authorization recorded. Follow the next action shown.');
 };

 const nextActionRef=useRef<HTMLElement>(null);
 const actionFormRef=useRef<HTMLDivElement>(null);
 const detailsRef=useRef<HTMLDetailsElement>(null);
 const focusSection=(element:HTMLElement|null)=>{if(element){element.focus({preventScroll:true});element.scrollIntoView({block:'start',behavior:'auto'});}};
 useEffect(()=>{if(action){actionFormRef.current?.focus({preventScroll:true});actionFormRef.current?.scrollIntoView({block:'start',behavior:'auto'});}},[action]);
 const activeRequest=data?.requests.find(x=>x.approval_status!=='SUPERSEDED');
 const pendingEvidence=eq.data?.history.find(x=>x.status==='PENDING_REVIEW');
 const suspended=r?.status==='SUSPENDED';
 const oauthOK=oq.data?.oauthVerified===true;
 const evidenceOK=eq.data?.eligibilityEvidenceCurrent===true;
 const stages=[
  {label:'Ownership & property assignment',done:!!r?.ownership_verified&&r.property_scope_valid!==false},
  {label:'Credential approval',done:!!r?.current_credentials_approved},
  ...(suspended?[{label:'Suspension recovery',done:false}]:[]),
  {label:'Safaricom connection',done:oauthOK},
  {label:'Provider eligibility',done:evidenceOK},
  {label:'Activation authorization',done:!suspended&&activeRequest?.approval_status==='APPROVED'},
  {label:'Live collections',done:!!r?.production_activation_enabled&&r.status==='ACTIVE'}
 ];
 let step=stages.findIndex(x=>!x.done);if(step<0)step=stages.length-1;
 type Next={title:string;description:string;owner:string;button?:string;run?:()=>void};
 let next:Next={title:'Checking progress',description:'Loading current verification requirements.',owner:'Harmony'};
 if(r){
  if(r.property_scope_valid===false)next={title:'Resolve property assignment',description:'Ask your administrator to verify the assigned properties belong to this landlord and company.',owner:'Landlord / Super Admin'};
  else if(!r.ownership_verified)next={title:'Complete ownership verification',description:admin?'Review the submitted ownership evidence.':'Submit ownership evidence or wait for independent review.',owner:admin?'Super Admin':'Landlord / Super Admin',button:onOwnership?'Open ownership review':undefined,run:onOwnership};
  else if(!r.current_credentials_approved)next={title:'Complete credential approval',description:admin?'Open the credential approvals in the unified workspace.':'If credentials are already submitted, wait for Super Admin approval. Only configure or repair credentials if required.',owner:admin?'Super Admin':'Landlord / Super Admin',button:onCredentials?'Open credentials':undefined,run:onCredentials};
  else if(r.emergency_review_clear===false)next={title:'Resolve emergency hold',description:'An independent emergency review is outstanding. Do not retry verification until this is cleared.',owner:'Super Admin'};
  else if(suspended){
   if(data?.recoveryReady)next=admin?{title:'Return merchant to verification',description:'A current independent recovery approval exists. Review the suspension reason, then authorize return to pending verification. Payments remain disabled.',owner:'Super Admin',button:'Resume verification',run:()=>choose('RECOVERY_RESUME')}:{title:'Recovery approved — administrator action required',description:'Your Super Admin must authorize return to verification. No new credentials or duplicate request are needed.',owner:'Super Admin'};
   else if(activeRequest?.approval_status==='PENDING_APPROVAL')next=admin&&String(activeRequest.maker_user_id)!==String(user?.id)?{title:'Review recovery request',description:'Confirm the suspension reason has been resolved before recording your independent decision.',owner:'Super Admin',button:'Review recovery request',run:()=>choose('ACTIVATION_DECISION',activeRequest.request_id)}:{title:'Waiting for recovery review',description:'Your request is submitted. The Super Admin must independently review it.',owner:'Super Admin'};
   else if(activeRequest)next={title:'Recovery requires administrator attention',description:'The recorded request is '+human(activeRequest.approval_status).toLowerCase()+'. Review the decision and contact your administrator if it is not current. Do not submit duplicates.',owner:'Super Admin'};
   else next=admin?{title:'Waiting for landlord recovery request',description:'The landlord must request recovery and complete MFA before independent review.',owner:'Landlord'}:{title:'Request return to verification',description:'Review the suspension reason below and request recovery using MFA. This does not activate collections.',owner:'Landlord',button:'Request recovery',run:()=>choose('ACTIVATION_REQUEST')};
  }else if(r.status==='ACTIVE'&&r.production_activation_enabled)next={title:'Merchant active',description:'All recorded activation requirements are complete.',owner:'Harmony'};
  else if(r.status!=='PENDING_VERIFICATION')next={title:'Merchant status requires review',description:'The current status is '+human(r.status).toLowerCase()+'. Complete the corresponding registry workflow before proceeding.',owner:'Landlord / Super Admin'};
  else if(oq.isError||eq.isError||!oq.data||!eq.data)next={title:'Refresh verification progress',description:'The current provider status could not be confirmed. Refresh before performing another action.',owner:'Harmony',button:'Refresh progress',run:()=>void Promise.all([q.refetch(),oq.refetch(),eq.refetch()])};
  else if(!oauthOK)next=admin?{title:'Waiting for Safaricom connection check',description:'The landlord must verify the approved production credentials. OAuth alone does not activate payments.',owner:'Landlord'}:{title:oauthMessage(oq.data)[0],description:oq.data.testBlockReason==='OAUTH_SCOPE_OR_HOLD'?'An administrator must resolve the merchant property scope or security hold before verification.':oq.data.testBlockReason==='OAUTH_CONFIGURATION_NOT_READY'?'The current ownership and credential approval must be confirmed before verification.':oauthMessage(oq.data)[1],owner:'Landlord',button:(oq.data.retryAfterSeconds??0)>0?'Retry in '+oq.data.retryAfterSeconds+'s':oq.data.canTest&&oq.data.outcome!=='IN_PROGRESS'?'Verify Safaricom connection':undefined,run:()=>void testOAuth()};
  else if(!evidenceOK){
   if(pendingEvidence)next=admin&&String(pendingEvidence.recorded_by)!==String(user?.id)?{title:'Review provider eligibility',description:'Independently confirm the Safaricom reference and registered receiving details.',owner:'Super Admin',button:'Review provider evidence',run:()=>choose('ELIGIBILITY_DECISION',pendingEvidence.id)}:{title:'Waiting for provider eligibility review',description:'Your evidence has been submitted. The Super Admin must independently verify it.',owner:'Super Admin'};
   else next=admin?{title:'Waiting for provider confirmation',description:'The landlord must submit a genuine Safaricom confirmation reference.',owner:'Landlord'}:{title:'Submit provider confirmation',description:'Enter a genuine Safaricom confirmation for the registered account and business shortcode. Do not enter secrets.',owner:'Landlord',button:'Submit provider confirmation',run:()=>choose('ELIGIBILITY_SUBMISSION')};
  }else if(activeRequest?.approval_status==='APPROVED')next={title:'Select the property default',description:'Activation authorization is recorded. Request or independently approve the default destination below. Live collection execution remains a separate release gate.',owner:admin?'Super Admin':'Landlord'};
  else if(activeRequest?.approval_status==='PENDING_APPROVAL')next=admin&&String(activeRequest.maker_user_id)!==String(user?.id)?{title:activeRequest.proposed_property_count?'Review final activation and destinations':'Review activation authorization',description:'Verify the current configuration, independent provider evidence and proposed payment destinations before approving.',owner:'Super Admin',button:activeRequest.proposed_property_count?'Review final activation':'Review activation request',run:()=>choose(activeRequest.proposed_property_count?'FINAL_ACTIVATION_DECISION':'ACTIVATION_DECISION',activeRequest.request_id)}:{title:'Waiting for activation approval',description:'The Super Admin must independently review the activation request.',owner:'Super Admin'};
  else if(activeRequest)next={title:'Activation decision requires review',description:'Review the rejected or unresolved authorization with your administrator before requesting another.',owner:'Super Admin'};
  else next=admin?{title:'Waiting for landlord activation request',description:'All verification stages are complete. The landlord must request activation with MFA.',owner:'Landlord'}:{title:'Request activation authorization',description:'Complete MFA to request independent activation authorization. This does not send or enable payments.',owner:'Landlord',button:'Request activation',run:()=>choose('ACTIVATION_REQUEST')};
 }

 // A direct navigation may open a currently permitted form, never submit or authorize it.
 const openedDirectAction=useRef(false);
 useEffect(()=>{
  if(openedDirectAction.current||!r||!oq.data||!eq.data||q.isFetching||oq.isFetching||eq.isFetching)return;
  if(admin&&target.initialAction!=='FINAL_ADMIN_REVIEW')return;
  if(!target.initialAction)return;
  openedDirectAction.current=true;
  if(admin&&target.initialAction==='FINAL_ADMIN_REVIEW'&&next.button==='Review final activation')next.run?.();
  else if((target.initialAction==='PROVIDER_CONFIRMATION_REQUIRED'||target.initialAction==='PROVIDER_CORRECTION_REQUIRED')&&next.button==='Submit provider confirmation')choose('ELIGIBILITY_SUBMISSION');
  else if(target.initialAction==='READY_FOR_ACTIVATION'&&next.button==='Request activation')choose('ACTIVATION_REQUEST');
  else if(target.initialAction==='DEFAULT_DESTINATION_REQUIRED'||target.initialAction==='DEFAULT_APPROVAL_PENDING')document.getElementById('merchant-default-destinations-'+target.id)?.scrollIntoView({block:'start'});
 // The server-backed next action is checked again before opening any form.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[target.initialAction,r,oq.data,eq.data,q.isFetching,oq.isFetching,eq.isFetching,next.button,admin]);
 const navigateStage=(i:number)=>{
  if(busy||testing||action)return;
  if(i===step&&!stages[i].done){focusSection(nextActionRef.current);return;}
  if(!stages[i].done)return;
  const label=stages[i].label;
  if(label==='Ownership & property assignment'&&onOwnership){onOwnership();return;}
  if(label==='Credential approval'&&onCredentials){onCredentials();return;}
  if(detailsRef.current){detailsRef.current.open=true;const section=Array.from(detailsRef.current.querySelectorAll<HTMLElement>('[data-stage-review]')).find(el=>el.dataset.stageReview===label);focusSection(section??detailsRef.current);}
 };
 return <Dialog open onOpenChange={v=>{if(!v&&!busy&&!testing)onClose();}}><DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl min-h-0 flex-col gap-0 overflow-hidden p-0" onEscapeKeyDown={e=>{if(busy||testing)e.preventDefault();}} onInteractOutside={e=>{if(busy||testing)e.preventDefault();}}>
 <DialogHeader className="border-b p-4 pr-12"><DialogTitle>Merchant activation</DialogTitle><DialogDescription className="break-words">{target.displayName} · Follow the next action below</DialogDescription></DialogHeader>
 <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
 {q.isPending?<p role="status">Loading lifecycle…</p>:q.isError||!r?<p role="alert" className="text-sm text-destructive">Lifecycle unavailable. Refresh and check your permissions.</p>:<>
 <div className="flex flex-wrap items-center justify-between gap-2"><Badge variant="outline">{human(r.status)}</Badge><span className="text-xs text-muted-foreground">{r.status==='ACTIVE'&&r.production_activation_enabled?'Active':!r.ownership_verified||!r.current_credentials_approved||!oauthOK||!evidenceOK?'Phase 2 of 3 · Verification':'Phase 3 of 3 · Activation'}</span></div>
 <details className="rounded-xl border p-3"><summary className="cursor-pointer text-sm font-medium">All verification checks · {stages.filter(x=>x.done).length} of {stages.length} complete</summary><div className="mt-2 space-y-2" aria-label="Verification progress">{stages.map((item,i)=><button type="button" key={item.label} disabled={busy||testing||!!action||(!item.done&&i!==step)} aria-current={i===step&&!item.done?'step':undefined} onClick={()=>navigateStage(i)} className={'flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary enabled:cursor-pointer enabled:hover:bg-muted disabled:cursor-not-allowed '+(i===step?'bg-primary/10 text-primary':'')} >{item.done?<CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500"/>:i===step?<ArrowRight className="h-4 w-4 shrink-0"/>:<Circle className="h-4 w-4 shrink-0 text-muted-foreground"/>}<span className="flex-1">{i+1}. {item.label}</span><span className="text-xs">{item.done?'Complete':i===step?'Next':'Pending'}</span></button>)}</div></details>
 <section ref={nextActionRef} tabIndex={-1} className="scroll-mt-2 space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4 focus:outline focus:outline-2 focus:outline-primary" aria-label="Next action" aria-live="polite"><p className="text-xs font-medium uppercase tracking-wide text-primary">Next action · {next.owner}</p><h3 className="text-lg font-semibold">{next.title}</h3><p className="text-sm text-muted-foreground">{next.description}</p>{suspended&&data?.history[0]&&<p className="rounded-md border p-2 text-sm break-words">Suspension reason: {data.history[0].reason}</p>}{!action&&next.button&&<Button className="w-full whitespace-normal" disabled={busy||testing||q.isFetching||next.button.startsWith('Retry in ')} onClick={next.run}>{testing?'Verifying…':next.button}<ArrowRight className="ml-2 h-4 w-4 shrink-0"/></Button>}{!oauthOK&&oq.data?.attemptId&&<div className="rounded-md border p-3 text-xs space-y-1 break-all" aria-label="Latest verification diagnosis"><p className="font-medium">{oauthMessage(oq.data)[0]}</p>{oq.data.httpStatus!=null&&<p>Safaricom HTTP status: {oq.data.httpStatus}</p>}<p>Verification reference: {oq.data.attemptId}</p><p>No payment was initiated.</p>{Number(oq.data.retryAfterSeconds??0)>0&&<p>Retry available in approximately {oq.data.retryAfterSeconds} seconds.</p>}</div>}{oauthError&&<p role="alert" className="text-sm text-destructive">{oauthError}</p>}</section>
 {action&&<div ref={actionFormRef} tabIndex={-1} className="scroll-mt-2 space-y-3 rounded-lg border p-3"><h3 className="font-medium">{eligibilitySubmission?'Submit provider confirmation':eligibilityDecision?'Independent provider eligibility decision':action==='RECOVERY_RESUME'?'Authorize return to verification':action==='MERCHANT_SUSPENSION'?'Confirm suspension':finalReviewAction?'Final activation and payment destination review':planAction?'Confirm activation and payment destinations':action==='ACTIVATION_REQUEST'?'Request activation authorization':'Independent activation decision'}</h3>{action==='RECOVERY_RESUME'&&<p className="text-sm text-muted-foreground">Confirm the suspension reason has been resolved. This returns the merchant to verification, invalidates previous lifecycle approval and does not enable payments.</p>}{action==='MERCHANT_SUSPENSION'&&<p className="text-sm">This places the merchant on hold and supersedes earlier activation requests. Reactivation needs a new approval. Existing payment routes are not changed by this validation increment.</p>}{planAction&&<div className="space-y-3"><p className="text-sm text-muted-foreground">Choose the properties that should use this merchant as their default payment destination. The proposed default will not be selected until independent approval. Live collections remain subject to all release checks.</p>{planQuery.isPending?<p role="status">Loading assigned properties…</p>:planQuery.isError?<Button variant="outline" onClick={()=>void planQuery.refetch()}>Retry loading properties</Button>:planQuery.data?.properties.map(p=><label key={p.id} className="flex gap-3 rounded-lg border p-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" disabled={busy||p.pending_change} checked={planProperties.includes(p.id)} onChange={e=>{setPlanProperties(old=>e.target.checked?[...old,p.id]:old.filter(id=>id!==p.id));setPlanConfirmed(false);}}/><span><span className="block font-medium">{p.name}</span><span className="block text-muted-foreground">Current default: {p.default_account_name??'None selected'}</span>{p.pending_change&&<span className="block text-muted-foreground">Another default change is awaiting review.</span>}</span></label>)}<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={planConfirmed} disabled={busy||!planProperties.length} onChange={e=>setPlanConfirmed(e.target.checked)}/><span>I authorize the proposed default destinations and request activation, subject to independent approval.</span></label></div>}{finalReviewAction&&<section className="space-y-3"><p className="text-sm text-muted-foreground">Review the exact destinations authorized by the landlord. Approve all or reject the combined request. Approval records separate activation and destination decisions; live payment release remains a separate gate.</p>{finalQuery.isPending?<p role="status">Loading final review…</p>:finalQuery.isError?<Button variant="outline" onClick={()=>void finalQuery.refetch()}>Retry review details</Button>:<><div className="grid gap-2 text-sm sm:grid-cols-2">{([['Ownership',finalQuery.data?.readiness.ownership_verified],['Credentials',finalQuery.data?.readiness.current_credentials_approved],['Property scope',finalQuery.data?.readiness.property_scope_valid],['Emergency review clear',finalQuery.data?.readiness.emergency_review_clear],['Safaricom connection',oauthOK],['Provider eligibility',evidenceOK]] as [string,boolean|undefined][]).map(([label,ok])=><div className="flex justify-between gap-2 rounded-md border p-2" key={label}><span>{label}</span><span className={ok?'text-emerald-600 dark:text-emerald-400':'text-muted-foreground'}>{ok?'Verified':'Not verified'}</span></div>)}</div><p className="text-sm font-medium">Proposed default destinations</p>{finalQuery.data?.properties.map(p=><div key={p.property_id} className="rounded-lg border p-3 text-sm"><p className="font-medium">{p.property_name}</p><p className="text-muted-foreground">Current default: {p.current_default_name??'None selected'}</p><p className="break-words">Proposed default: {target.displayName}</p>{p.previous_request_id!==p.current_request_id&&<p className="text-destructive">The current default changed. Reject this stale proposal.</p>}{p.live_default_conflict&&<p className="text-destructive">Existing default is live. Controlled cutover is required to avoid interrupting collections.</p>}{p.pending_default_conflict&&<p className="text-destructive">Another default change is awaiting review.</p>}</div>)}{!approvalReady&&<p role="alert" className="text-sm text-destructive">The approval prerequisites are not current. Do not approve.</p>}<p className="text-sm">Landlord request: {finalQuery.data?.properties[0]?.maker_reason}</p><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={reviewConfirmed} disabled={busy} onChange={e=>setReviewConfirmed(e.target.checked)}/><span>I independently reviewed the merchant evidence, proposed destinations and current default accounts.</span></label><p className="text-xs text-muted-foreground">An already live default cannot be replaced by an unreleased merchant. Existing release checks remain mandatory.</p></>}</section>}{(action==='ACTIVATION_DECISION'||finalReviewAction||eligibilityDecision)&&<><Label htmlFor="lifecycle-decision">Decision</Label><select id="lifecycle-decision" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={busy} value={decision} onChange={e=>{setDecision(e.target.value);setReviewConfirmed(false);}}><option value="">Select decision</option><option value="APPROVED">Approve authorization</option><option value="REJECTED">Reject authorization</option></select></>}{eligibilitySubmission?<><Label htmlFor="eligibility-reference">Safaricom confirmation reference</Label><Input id="eligibility-reference" maxLength={120} value={providerReference} disabled={busy} onChange={e=>setProviderReference(e.target.value)}/><p className="text-xs text-muted-foreground">Compare the prefilled registration details with your genuine provider confirmation.</p><Label htmlFor="eligibility-type">Confirmed account type</Label><select id="eligibility-type" className="h-10 w-full rounded-md border border-input bg-background px-3" value={accountType} disabled={busy||!!target.accountType} onChange={e=>{setAccountType(e.target.value);setProviderMatched(false);}}><option value="">Select type</option><option value="PAYBILL">Paybill</option><option value="TILL">Business Till</option></select><Label htmlFor="eligibility-number">Confirmed receiving number</Label><Input id="eligibility-number" inputMode="numeric" maxLength={15} disabled={busy||!!target.receivingNumber} value={receivingNumber} onChange={e=>{setReceivingNumber(e.target.value.replace(/\D/g,''));setProviderMatched(false);}}/><Label htmlFor="eligibility-shortcode">Confirmed business shortcode</Label><Input id="eligibility-shortcode" inputMode="numeric" maxLength={15} disabled={busy||!!target.businessShortcode} value={businessShortcode} onChange={e=>{setBusinessShortcode(e.target.value.replace(/\D/g,''));setProviderMatched(false);}}/><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={providerMatched} disabled={busy} onChange={e=>setProviderMatched(e.target.checked)}/><span>I confirm these details match the Safaricom confirmation.</span></label></>:<>{eligibilityDecision&&<p className="text-sm text-muted-foreground">Approve only after independently confirming the provider reference, account and shortcode with Safaricom. Record the basis of your decision.</p>}<Label htmlFor="lifecycle-reason">Reason (no secrets or personal identifiers)</Label><Textarea id="lifecycle-reason" maxLength={500} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></>}<MerchantStepUp key={action} merchantId={target.id} purpose={action} activationPlan={planAction?plan:undefined} finalReview={finalReviewAction?finalReview:undefined} disabled={finalReviewAction?(!finalValid||decision==='APPROVED'&&(!oauthOK||!evidenceOK)):planAction?!planValid:eligibilitySubmission?(!providerMatched||!providerReference.trim()||!accountType||!/^\d{5,15}$/.test(receivingNumber)||!/^\d{5,15}$/.test(businessShortcode)):!reason.trim()||(action==='ACTIVATION_DECISION'||eligibilityDecision)&&!decision} onAuthorize={submit} onBusy={setBusy} label={finalReviewAction?'Authorize final decision':planAction?'Authorize activation and destinations':action==='RECOVERY_RESUME'?'Authorize return to verification':'Authorize and continue'}/><Button size="sm" variant="ghost" disabled={busy} onClick={()=>setAction(null)}>Cancel action</Button></div>}

 {!action&&!suspended&&(activeRequest?.approval_status==='APPROVED'||r.status==='ACTIVE')&&oauthOK&&evidenceOK&&r.emergency_review_clear!==false&&<div id={'merchant-default-destinations-'+target.id}><MerchantDefaultRoutes merchantId={target.id} onChanged={()=>{void q.refetch();onChanged();}} onBusy={setBusy}/></div>}
 <details ref={detailsRef} tabIndex={-1} className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Verification details and audit history</summary><div className="mt-3 space-y-3">
 <section tabIndex={-1} data-stage-review="Safaricom connection" className="space-y-3 rounded-lg border p-3 text-sm">
 <h3 className="font-medium">Safaricom connection verification</h3>
 <p className="text-muted-foreground">Tests the approved Consumer Key and Secret only. This does not verify the STK passkey, Till or Paybill eligibility, or activate payments.</p>
 {oq.isPending?<p role="status">Loading verification status…</p>:oq.isError?<p role="alert">Verification status unavailable.</p>:oq.data&&<>
 <div role="status" className={`space-y-2 rounded-lg border p-3 ${oq.data.oauthVerified?'border-emerald-500/40 bg-emerald-500/5':'border-amber-500/30 bg-muted/30'}`}>
 <p className="font-semibold">{oauthMessage(oq.data)[0]}</p>
 <p className="text-muted-foreground leading-relaxed">{oauthMessage(oq.data)[1]}</p>
 <p className="text-xs text-muted-foreground">No payment was initiated.</p>
 {oq.data.attemptId&&<details className="text-xs"><summary className="cursor-pointer font-medium">Verification details</summary><dl className="mt-2 space-y-1 break-all">
 <div>Environment: Production</div><div>Provider: api.safaricom.co.ke</div>
 {oq.data.vaultStatus&&<div>Credential vault: {oq.data.vaultStatus==='DECRYPTED'?'Unlocked':oq.data.vaultStatus==='DECRYPTION_FAILED'?'Could not unlock':oq.data.vaultStatus==='INVALID_PAYLOAD'?'Invalid record':'Not checked'}</div>}
 {oq.data.httpStatus!=null&&<div>Provider HTTP status: {oq.data.httpStatus}</div>}
 {oq.data.durationMs!=null&&<div>Check duration: {oq.data.durationMs} ms</div>}
 <div>Reference: {oq.data.attemptId}</div></dl></details>}
 </div>
 {oq.data.checkedAt&&<p className="text-xs text-muted-foreground">Last checked: {new Date(oq.data.checkedAt).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'})+' EAT'}</p>}
 {!oq.data.probeEnabled&&<p className="text-muted-foreground">Provider connection testing is disabled in this environment.</p>}
 </>}
 {oauthError&&<p role="alert" className="text-destructive">{oauthError}</p>}
 </section>
 <section tabIndex={-1} data-stage-review="Provider eligibility" className="space-y-3 rounded-lg border p-3 text-sm">
 <h3 className="font-medium">Provider eligibility evidence</h3>
 <p className="text-muted-foreground">Submit a genuine Safaricom confirmation reference for the registered account and shortcode. Independent review is required. OAuth success is not proof of eligibility. Never enter credentials or an OTP here.</p>
 {eq.isPending?<p role="status">Loading eligibility…</p>:eq.isError?<p role="alert">Eligibility service unavailable.</p>:eq.data&&<>
 <Badge variant="outline">{eq.data.eligibilityEvidenceCurrent?'Current independently approved evidence':'Not verified'}</Badge>
 {eq.data.history.map(e=><div key={e.id} className="space-y-2 rounded-md border p-3"><Badge variant="outline">{human(e.status)}</Badge><p className="break-all">Reference: {e.provider_reference}</p><p>{e.account_type} {e.receiving_number} · Shortcode {e.business_shortcode}</p><p className="text-xs text-muted-foreground">Expires {new Date(e.expires_at).toLocaleString()}</p>{e.reason&&<p className="break-words">Decision reason: {e.reason}</p>}</div>)}
 </>}
 </section>
 <div tabIndex={-1} data-stage-review="Activation authorization" className="space-y-2"><h3 className="font-medium">Activation requests</h3>{!data?.requests.length?<p className="text-sm text-muted-foreground">No requests recorded.</p>:data.requests.map(x=><div key={x.request_id} className="space-y-2 rounded-lg border p-3 text-sm"><Badge variant="outline">{human(x.approval_status)}</Badge><p className="break-words">{x.reason}</p>{!!x.proposed_property_count&&<p className="break-words">Proposed payment destinations: {x.proposed_property_names}</p>}{x.decision_reason&&<p className="break-words">Decision: {x.decision_reason}</p>}<p className="text-xs text-muted-foreground">Maker #{x.maker_user_id} · {new Date(x.created_at).toLocaleString()}</p></div>)}</div>
 <div className="space-y-2"><h3 className="font-medium">Lifecycle history</h3>{!data?.history.length?<p className="text-sm text-muted-foreground">No status changes recorded.</p>:data.history.map(e=><div key={e.id} className="rounded-lg border p-3 text-sm"><p>{human(e.previous_status)} → {human(e.next_status)}</p><p className="break-words">{e.reason}</p><p className="text-xs text-muted-foreground">Actor #{e.actor_user_id} · {new Date(e.created_at).toLocaleString()}</p></div>)}</div></div></details>
 {!action&&!testing&&(r.status==='ACTIVE'||r.status==='PENDING_VERIFICATION'&&r.ownership_verified)&&<Button variant="outline" size="sm" onClick={()=>choose('MERCHANT_SUSPENSION')}><ShieldAlert className="mr-2 h-4 w-4"/>Suspend merchant</Button>}

 </>}
 </div><DialogFooter className="border-t p-4"><Button variant="ghost" disabled={busy||testing} onClick={()=>void Promise.all([q.refetch(),oq.refetch(),eq.refetch()])}><RefreshCw className="mr-2 h-4 w-4"/>Refresh progress</Button><Button variant="outline" disabled={busy||testing} onClick={onClose}>Close</Button></DialogFooter></DialogContent></Dialog>;
}
export function MerchantLifecycleQueue({onChanged}:{onChanged:()=>void}){
 const {user}=useAuth(),qc=useQueryClient();
 const [page,setPage]=useState(0),[target,setTarget]=useState<Target|null>(null);
 useEffect(()=>{setPage(0);setTarget(null);},[user?.id]);
 const q=useQuery({queryKey:['merchant-lifecycle-queue',user?.id,page],queryFn:()=>apiRequest<never,QueueRow[]>({path:base+'/lifecycle-queue?page='+page,method:'GET',retry:false}),enabled:merchantStepUpEnabled&&user?.role==='super_admin',retry:false});
 if(!merchantStepUpEnabled||user?.role!=='super_admin')return null;
 const refresh=()=>{void qc.invalidateQueries({queryKey:['merchant-lifecycle-queue',user?.id]});onChanged();};
 return <Card><CardHeader><CardTitle>Merchant lifecycle review</CardTitle><CardDescription>Independent activation authorization and merchant suspension.</CardDescription></CardHeader><CardContent className="space-y-3"><Button variant="outline" size="sm" onClick={refresh}>Refresh</Button>{q.isPending?<p role="status">Loading merchants…</p>:q.isError?<p role="alert">Unable to load merchant lifecycle queue.</p>:!q.data?.length?<p>No merchants on this page.</p>:q.data.map(m=><div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><div className="min-w-0"><p className="break-words font-medium">{m.display_name}</p><p className="text-xs text-muted-foreground">{m.account_type} {m.receiving_number} · {m.environment}</p><Badge variant="outline">{human(m.status)}</Badge></div><Button size="sm" variant="outline" onClick={()=>setTarget({id:m.id,displayName:m.display_name})}>Manage lifecycle</Button></div>)}<div className="flex justify-between gap-2"><Button size="sm" variant="outline" disabled={!page||q.isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button size="sm" variant="outline" disabled={(q.data?.length??0)<20||q.isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button></div>{target&&<MerchantLifecycleDialog key={target.id} target={target} onClose={()=>setTarget(null)} onChanged={refresh}/>}</CardContent></Card>;
}

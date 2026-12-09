'use client';
import {useState,useEffect} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {apiRequest} from '@/api/https';
import {useAuth} from '@/contexts/AuthContext';
import {Button} from '@/components/ui/button';
import {Card,CardHeader,CardTitle,CardContent,CardDescription} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {MerchantStepUp,merchantStepUpEnabled,type SensitiveProof,type SensitivePurpose} from './MerchantStepUp';
import {toast} from 'sonner';
const base='/api/collections/step-up';
const human=(s:string)=>s.replaceAll('_',' ');
type Target={id:number;displayName:string};
type RequestRow={request_id:string;maker_user_id:number;reason:string;approval_status:string;decision_reason:string|null;checker_user_id:number|null;created_at:string};
type EventRow={id:number;actor_user_id:number;previous_status:string;next_status:string;reason:string;created_at:string};
type Lifecycle={readiness:{status:string;ownership_verified:boolean;current_credentials_approved:boolean;provider_eligibility_verified:boolean;production_activation_enabled:boolean};history:EventRow[];requests:RequestRow[]};
type OAuthStatus={probeEnabled:boolean;canTest:boolean;outcome:string;oauthVerified:boolean;checkedAt?:string|null;attemptedAt?:string|null};
type QueueRow={id:number;display_name:string;business_name:string;status:string;environment:string;account_type:string;receiving_number:string};
export function MerchantLifecycleDialog({target,onClose,onChanged}:{target:Target;onClose:()=>void;onChanged:()=>void}){
 const {user}=useAuth(),qc=useQueryClient(),admin=user?.role==='super_admin';
 const [action,setAction]=useState<SensitivePurpose|null>(null),[reason,setReason]=useState(''),[decision,setDecision]=useState(''),[requestId,setRequestId]=useState(''),[busy,setBusy]=useState(false);
 const q=useQuery({queryKey:['merchant-lifecycle',user?.id,target.id],queryFn:()=>apiRequest<never,Lifecycle>({path:base+'/'+target.id+'/lifecycle',method:'GET',retry:false}),retry:false,enabled:merchantStepUpEnabled});
 const data=q.data,r=data?.readiness;
 const [testing,setTesting]=useState(false),[oauthError,setOAuthError]=useState('');
 const oq=useQuery({queryKey:['merchant-production-oauth',user?.id,target.id],queryFn:()=>apiRequest<never,OAuthStatus>({path:base+'/'+target.id+'/production-oauth-status',method:'GET',retry:false}),enabled:merchantStepUpEnabled&&!!user?.id&&!!r,retry:false});
 const testOAuth=async()=>{
  if(testing||busy||action||!oq.data?.canTest)return;
  setTesting(true);setOAuthError('');
  try{
   await apiRequest({path:base+'/'+target.id+'/production-oauth-test',method:'POST',retry:false,timeout:25000});
   await oq.refetch();
  }catch{setOAuthError('Unable to complete verification. Refresh the status and retry after one minute. No payment was initiated.');await oq.refetch();}
  finally{setTesting(false);}
 };

 const choose=(a:SensitivePurpose,id='')=>{setAction(a);setReason('');setDecision('');setRequestId(id);};
 const submit=async(proof:SensitiveProof)=>{
  if(!action)return;
  const suffix=action==='MERCHANT_SUSPENSION'?'suspend':action==='ACTIVATION_REQUEST'?'activation-request':'activation-decision';
  await apiRequest({path:base+'/'+target.id+'/'+suffix,method:'POST',body:{proof,reason:reason.trim(),...(action==='ACTIVATION_DECISION'?{requestId,decision}:{})},retry:false});
  setAction(null);setReason('');setDecision('');setRequestId('');
  void qc.invalidateQueries({queryKey:['merchant-lifecycle',user?.id]});
  void qc.invalidateQueries({queryKey:['merchant-lifecycle-queue',user?.id]});
  onChanged();
  toast.success(action==='MERCHANT_SUSPENSION'?'Merchant suspended within Harmony.':'Authorization recorded. Live collections remain disabled.');
 };
 const eligible=!!r&&r.ownership_verified&&r.current_credentials_approved&&['PENDING_VERIFICATION','SUSPENDED'].includes(r.status);
 const current=data?.requests.some(x=>x.approval_status!=='SUPERSEDED');
 return <Dialog open onOpenChange={v=>{if(!v&&!busy&&!testing)onClose();}}><DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl min-h-0 flex-col gap-0 overflow-hidden p-0" onEscapeKeyDown={e=>{if(busy||testing)e.preventDefault();}} onInteractOutside={e=>{if(busy||testing)e.preventDefault();}}>
 <DialogHeader className="border-b p-4 pr-12"><DialogTitle>Merchant lifecycle</DialogTitle><DialogDescription className="break-words">{target.displayName} · Activation and suspension</DialogDescription></DialogHeader>
 <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
 {q.isPending?<p role="status">Loading lifecycle…</p>:q.isError||!r?<p role="alert" className="text-sm text-destructive">Lifecycle unavailable. Refresh and check your permissions.</p>:<>
 <Badge variant="outline">{human(r.status)}</Badge>
 <div className="space-y-2 rounded-lg border p-3 text-sm">{Object.entries({'Ownership verified':r.ownership_verified,'Current credential approval':r.current_credentials_approved,'Provider eligibility verified':r.provider_eligibility_verified,'Production activation enabled':r.production_activation_enabled}).map(([label,ok])=><div key={label} className="flex flex-wrap justify-between gap-2"><span>{label}</span><Badge variant="outline">{ok?'Verified':'Not ready'}</Badge></div>)}</div>
 <section className="space-y-3 rounded-lg border p-3 text-sm">
 <h3 className="font-medium">Safaricom connection verification</h3>
 <p className="text-muted-foreground">Tests the approved Consumer Key and Secret only. This does not verify the STK passkey, Till or Paybill eligibility, or activate payments.</p>
 {oq.isPending?<p role="status">Loading verification status…</p>:oq.isError?<p role="alert">Verification status unavailable.</p>:oq.data&&<>
 <div className="flex flex-wrap justify-between gap-2"><span>OAuth authentication</span><Badge variant="outline">{human(oq.data.outcome)}</Badge></div>
 {oq.data.checkedAt&&<p className="text-xs text-muted-foreground">Last checked: {new Date(oq.data.checkedAt).toLocaleString()}</p>}
 {!oq.data.probeEnabled&&<p className="text-muted-foreground">Provider connection testing is disabled in this environment.</p>}
 {oq.data.canTest&&!admin&&<Button className="whitespace-normal" disabled={testing||busy||!!action||oq.data.outcome==='IN_PROGRESS'} onClick={()=>void testOAuth()}>{testing?'Verifying…':'Verify Safaricom connection'}</Button>}
 </>}
 {oauthError&&<p role="alert" className="text-destructive">{oauthError}</p>}
 <Button size="sm" variant="outline" disabled={testing||oq.isFetching} onClick={()=>void oq.refetch()}>Refresh verification status</Button>
 </section>
 <p className="text-sm text-muted-foreground">Activation approval records authorization only. Provider eligibility, recovery and financial release checks are still required. Suspension does not disable the Paybill or Till at Safaricom.</p>
 {!action&&!testing&&<div className="flex flex-wrap gap-2">{(r.status==='ACTIVE'||r.status==='PENDING_VERIFICATION'&&r.ownership_verified)&&<Button variant="destructive" size="sm" onClick={()=>choose('MERCHANT_SUSPENSION')}>Suspend merchant</Button>}{!admin&&eligible&&!current&&<Button size="sm" onClick={()=>choose('ACTIVATION_REQUEST')}>{r.status==='SUSPENDED'?'Request reactivation':'Request activation'}</Button>}</div>}
 <div className="space-y-2"><h3 className="font-medium">Activation requests</h3>{!data?.requests.length?<p className="text-sm text-muted-foreground">No requests recorded.</p>:data.requests.map(x=><div key={x.request_id} className="space-y-2 rounded-lg border p-3 text-sm"><Badge variant="outline">{human(x.approval_status)}</Badge><p className="break-words">{x.reason}</p>{x.decision_reason&&<p className="break-words">Decision: {x.decision_reason}</p>}<p className="text-xs text-muted-foreground">Maker #{x.maker_user_id} · {new Date(x.created_at).toLocaleString()}</p>{admin&&eligible&&!action&&!testing&&x.approval_status==='PENDING_APPROVAL'&&String(x.maker_user_id)!==String(user?.id)&&<Button size="sm" variant="outline" onClick={()=>choose('ACTIVATION_DECISION',x.request_id)}>Review activation request</Button>}</div>)}</div>
 {action&&<div className="space-y-3 rounded-lg border p-3"><h3 className="font-medium">{action==='MERCHANT_SUSPENSION'?'Confirm suspension':action==='ACTIVATION_REQUEST'?'Request activation authorization':'Independent activation decision'}</h3>{action==='MERCHANT_SUSPENSION'&&<p className="text-sm">This places the merchant on hold and supersedes earlier activation requests. Reactivation needs a new approval. Existing payment routes are not changed by this validation increment.</p>}{action==='ACTIVATION_DECISION'&&<><Label htmlFor="lifecycle-decision">Decision</Label><select id="lifecycle-decision" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={busy} value={decision} onChange={e=>setDecision(e.target.value)}><option value="">Select decision</option><option value="APPROVED">Approve authorization</option><option value="REJECTED">Reject authorization</option></select></>}<Label htmlFor="lifecycle-reason">Reason (no secrets or personal identifiers)</Label><Textarea id="lifecycle-reason" maxLength={500} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/><MerchantStepUp key={action} merchantId={target.id} purpose={action} disabled={!reason.trim()||action==='ACTIVATION_DECISION'&&!decision} onAuthorize={submit} onBusy={setBusy} label="Authorize lifecycle action"/><Button size="sm" variant="ghost" disabled={busy} onClick={()=>setAction(null)}>Cancel action</Button></div>}
 <div className="space-y-2"><h3 className="font-medium">Lifecycle history</h3>{!data?.history.length?<p className="text-sm text-muted-foreground">No status changes recorded.</p>:data.history.map(e=><div key={e.id} className="rounded-lg border p-3 text-sm"><p>{human(e.previous_status)} → {human(e.next_status)}</p><p className="break-words">{e.reason}</p><p className="text-xs text-muted-foreground">Actor #{e.actor_user_id} · {new Date(e.created_at).toLocaleString()}</p></div>)}</div>
 </>}
 </div><DialogFooter className="border-t p-4"><Button variant="outline" disabled={busy||testing} onClick={onClose}>Close</Button></DialogFooter></DialogContent></Dialog>;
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

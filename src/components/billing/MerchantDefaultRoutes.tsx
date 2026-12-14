'use client';
import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {MerchantStepUp,type SensitiveProof} from './MerchantStepUp';
import {toast} from 'sonner';
type Property={id:number;name:string;default_merchant_id:number|null;default_account_name:string|null;selectable:boolean;selected:boolean;payment_enabled:boolean;pending_change:boolean};
type Request={request_id:string;property_id:number;property_name:string;maker_user_id:number;reason:string;status:string;decision_reason:string|null};
type Routes={properties:Property[];requests:Request[]};
type Action={kind:'request';property:Property}|{kind:'decision';request:Request};
export function MerchantDefaultRoutes({merchantId,onChanged,onBusy}:{merchantId:number;onChanged:()=>void;onBusy:(v:boolean)=>void}){
 const {user}=useAuth(),qc=useQueryClient(),admin=user?.role==='super_admin';
 const [action,setAction]=useState<Action|null>(null),[reason,setReason]=useState(''),[decision,setDecision]=useState(''),[busy,setBusy]=useState(false);
 const base='/api/collections/step-up/'+merchantId;
 const q=useQuery({queryKey:['merchant-default-routes',user?.id,merchantId],queryFn:()=>apiRequest<never,Routes>({path:base+'/default-routes',method:'GET',retry:false}),retry:false,refetchInterval:15000});
 function choose(next:Action){setReason('');setDecision('');setAction(next);}
 function busyState(value:boolean){setBusy(value);onBusy(value);}
 async function submit(proof:SensitiveProof){
  if(!action)return;
  const body=action.kind==='request'?{proof,propertyId:action.property.id,reason:reason.trim()}:{proof,requestId:action.request.request_id,decision,reason:reason.trim()};
  await apiRequest({path:base+(action.kind==='request'?'/default-request':'/default-decision'),method:'POST',body,retry:false});
  setAction(null);setReason('');setDecision('');await q.refetch();
  void qc.invalidateQueries({queryKey:['merchant-default-routes']});
  onChanged();toast.success('Default route authorization recorded',{description:'Only an approved selected default can be eligible for new payments. Live release requirements still apply.'});
 }
 return <section className="space-y-3 rounded-xl border p-3" aria-label="Default payment destination"><h3 className="font-semibold">Default payment destination</h3><p className="text-sm text-muted-foreground">Each property can have several registered accounts. Only one approved default can be used for new payments. No automatic fallback to another account.</p>
 {q.isPending?<p role="status">Loading property destinations…</p>:q.isError?<div role="alert" className="text-sm">Unable to load default destinations. <Button variant="outline" size="sm" onClick={()=>void q.refetch()}>Retry</Button></div>:<>
 {q.data.properties.map(p=><div key={p.id} className="space-y-2 rounded-lg border p-3"><div className="flex flex-wrap justify-between gap-2"><p className="break-words font-medium">{p.name}</p><Badge variant="outline">{p.selected?(p.payment_enabled?'Active default':'Selected — payments disabled'):'Not default'}</Badge></div><p className="text-sm text-muted-foreground">Current default: {p.default_account_name??'None selected'}</p>{p.pending_change?<p className="text-sm">A default change is awaiting independent review.</p>:!p.selectable?<p className="text-sm text-muted-foreground">Complete current provider verification and activation authorization first.</p>:!admin&&!action&&<Button size="sm" disabled={busy||q.isFetching} onClick={()=>choose({kind:'request',property:p})}>{p.selected?'Reauthorize default':'Request as default'}</Button>}</div>)}
 {!q.data.properties.length&&<p className="text-sm text-muted-foreground">No assigned properties in the current authorized scope.</p>}
 {q.data.requests.filter(r=>r.status==='PENDING_APPROVAL').map(r=><div key={r.request_id} className="space-y-2 rounded-lg border p-3 text-sm"><p className="font-medium">{r.property_name} — pending default approval</p><p className="break-words">{r.reason}</p>{admin&&!action&&String(r.maker_user_id)!==String(user?.id)&&<Button size="sm" disabled={busy} onClick={()=>choose({kind:'decision',request:r})}>Review default request</Button>}</div>)}
 {action&&<div className="space-y-3 rounded-lg border p-3"><h4 className="font-medium">{action.kind==='request'?'Request default for '+action.property.name:'Review default for '+action.request.property_name}</h4><p className="text-sm text-muted-foreground">An approval replaces the previous selected destination for this property only. Existing payment records and references stay unchanged. Confirm the new account is authorized.</p>{action.kind==='decision'&&<><Label htmlFor="route-decision">Decision</Label><select id="route-decision" className="h-10 w-full rounded-md border bg-background px-3" value={decision} disabled={busy} onChange={e=>setDecision(e.target.value)}><option value="">Select decision</option><option value="APPROVED">Approve default selection</option><option value="REJECTED">Reject selection</option></select></>}<Label htmlFor="route-reason">Reason for default change</Label><Textarea id="route-reason" maxLength={500} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)}/><MerchantStepUp key={action.kind==='request'?action.property.id:action.request.request_id} merchantId={merchantId} purpose={action.kind==='request'?'DEFAULT_REQUEST':'DEFAULT_DECISION'} propertyId={action.kind==='request'?action.property.id:undefined} routeRequestId={action.kind==='decision'?action.request.request_id:undefined} disabled={!reason.trim()||(action.kind==='decision'&&!decision)} onAuthorize={submit} onBusy={busyState} label={action.kind==='request'?'Authorize default request':'Authorize default decision'}/><Button size="sm" variant="ghost" disabled={busy} onClick={()=>setAction(null)}>Cancel</Button></div>}
 {q.data.requests.some(r=>r.status!=='PENDING_APPROVAL')&&<details className="text-sm"><summary className="cursor-pointer">Default selection history</summary>{q.data.requests.filter(r=>r.status!=='PENDING_APPROVAL').map(r=><div key={r.request_id} className="mt-2 rounded-md border p-2"><p>{r.property_name} · {r.status}</p><p className="break-words text-muted-foreground">{r.decision_reason}</p></div>)}</details>}
 </>}
 </section>;
}

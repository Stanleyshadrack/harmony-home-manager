'use client';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {MerchantStepUp,merchantStepUpEnabled,type SensitiveProof} from './MerchantStepUp';
type Row={attempt_id:string;invoice_id:number;merchant_id:number;property_id:number;amount:number;status:string;reason:string;recoverable:boolean;recovery_requested:boolean};
export function MerchantInvoiceRecovery(){
 const {user}=useAuth();
 const admin=user?.role==='super_admin';
 const [open,setOpen]=useState(false),[page,setPage]=useState(0),[target,setTarget]=useState<Row|null>(null),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false);
 const q=useQuery({queryKey:['merchant-invoice-recovery',user?.id,page],queryFn:()=>apiRequest<never,Row[]>({path:'/api/collections/invoice-recovery?page='+page,method:'GET',retry:false}),enabled:open&&merchantStepUpEnabled&&!!user?.id,retry:false});
 const authorize=async(proof:SensitiveProof)=>{
  if(!target)return;
  await apiRequest<object,unknown>({path:'/api/collections/step-up/'+target.merchant_id+(admin?'/invoice-recovery-approval':'/invoice-recovery-request'),method:'POST',body:{proof,attemptId:target.attempt_id},retry:false});
  setTarget(null);setConfirmed(false);await q.refetch();
 };
 if(!merchantStepUpEnabled||!(admin||user?.role==='landlord'))return null;
 return <section className="rounded-xl border p-4 space-y-3"><button type="button" className="text-sm font-semibold" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>Payment recovery and exceptions {open?'−':'+'}</button>{open&&<><p className="text-sm text-muted-foreground">Review uncertain payment outcomes. Recovery does not resend a payment or mark an invoice paid. Only independently confirmed payments can settle.</p><Button size="sm" variant="outline" onClick={()=>void q.refetch()} disabled={q.isFetching}>Refresh exceptions</Button>{q.isError?<p role="alert">Unable to load recovery queue.</p>:q.isPending?<p role="status">Loading payment exceptions…</p>:q.data?.length?q.data.map(r=><div key={r.attempt_id} className="rounded-lg border p-3 space-y-2 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>Invoice #{r.invoice_id} · MPA-{r.merchant_id}</strong><span>{r.status}</span></div><p>KES {Number(r.amount).toLocaleString('en-KE')} · Property #{r.property_id}</p><p className="break-words text-muted-foreground">{r.reason.replaceAll('_',' ')}</p><p className="text-xs break-all text-muted-foreground">Attempt: {r.attempt_id}</p>{r.recoverable&&(admin?r.recovery_requested:!r.recovery_requested)?<Button size="sm" onClick={()=>{setConfirmed(false);setTarget(r);}}>{admin?'Authorize recovery':'Request recovery'}</Button>:<p className="text-xs text-muted-foreground">{r.recoverable&&r.recovery_requested?'Waiting for independent Super Admin review.':'Awaiting reliable provider evidence or reconciliation.'}</p>}</div>):<p className="text-sm text-muted-foreground">No unresolved payments on this page.</p>}<div className="flex justify-between"><Button size="sm" variant="outline" disabled={!page||q.isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button size="sm" variant="outline" disabled={(q.data?.length??0)<50||q.isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button></div></>}
 {target&&<Dialog open onOpenChange={v=>{if(!v&&!busy)setTarget(null);}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{admin?'Authorize invoice recovery':'Request invoice recovery'}</DialogTitle><DialogDescription>Invoice #{target.invoice_id} · KES {target.amount}. This links authenticated callback evidence to an unknown send. It cannot post money or send another STK Push.</DialogDescription></DialogHeader><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>I reviewed this payment exception and authorize recovery for this exact attempt.</label><MerchantStepUp merchantId={target.merchant_id} routeRequestId={target.attempt_id} purpose={admin?'INVOICE_RECOVERY_APPROVAL':'INVOICE_RECOVERY_REQUEST'} disabled={!confirmed} onAuthorize={authorize} onBusy={setBusy} label={admin?'Authorize recovery':'Submit recovery request'}/></DialogContent></Dialog>}
 </section>;
}

import {useState,useEffect} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {apiRequest} from '@/api/https';
import {useAuth} from '@/contexts/AuthContext';
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from '@/components/ui/card';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {MerchantStepUp,merchantStepUpEnabled,type SensitiveProof} from './MerchantStepUp';
import {ShieldCheck,RefreshCw} from 'lucide-react';
import {toast} from 'sonner';

type Approval={request_id:string;merchant_id:number;landlord_id:number;company_id:number;maker_user_id:number;checker_user_id:number|null;ownership_round:number;credential_version:number;created_at:string;decided_at:string|null;display_name:string;business_name:string;account_type:string;receiving_number:string;business_shortcode:string|null;store_number:string|null;head_office_number:string|null;decision:string|null;reason:string|null;approval_status:string};
const human=(s:string)=>s.replaceAll('_',' ');
const date=(s:string)=>new Date(s).toLocaleString();
function ApprovalDialog({item,canReview,onClose,onChanged}:{item:Approval;canReview:boolean;onClose:()=>void;onChanged:()=>void}){
 const [decision,setDecision]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false);
 const submit=async(proof:SensitiveProof)=>{
  await apiRequest({path:'/api/collections/step-up/'+item.merchant_id+'/credential-approval',method:'POST',body:{proof,requestId:item.request_id,decision,reason:reason.trim()},retry:false});
  onChanged();toast.success('Independent approval decision recorded. Payments remain disabled.');onClose();
 };
 return <Dialog open onOpenChange={v=>{if(!v&&!busy)onClose();}}><DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl min-h-0 flex-col gap-0 overflow-hidden p-0" onEscapeKeyDown={e=>{if(busy)e.preventDefault();}} onInteractOutside={e=>{if(busy)e.preventDefault();}}>
 <DialogHeader className="shrink-0 border-b p-4 pr-12"><DialogTitle className="break-words">Credential approval request</DialogTitle><DialogDescription className="break-words">{item.business_name} · Version {item.credential_version}</DialogDescription></DialogHeader>
 <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"><Badge variant="outline">{human(item.approval_status)}</Badge><div className="grid gap-3 rounded-lg border p-3 text-sm sm:grid-cols-2">{Object.entries({'Receiving number':item.receiving_number,'Account type':item.account_type,'Business shortcode':item.business_shortcode,'Store number':item.store_number,'Head office':item.head_office_number,'Environment':'PRODUCTION','Landlord ID':item.landlord_id,'Company ID':item.company_id,'Maker user ID':item.maker_user_id,'Ownership round':item.ownership_round,'Credential version':item.credential_version,'Submitted':date(item.created_at)}).map(([label,value])=><div key={label} className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="break-words font-medium">{value??'—'}</p></div>)}</div>
 <p className="text-xs text-muted-foreground break-all">Request {item.request_id}</p>
 {item.decision&&<div className="space-y-1 rounded-lg border p-3 text-sm"><p className="font-medium">Recorded decision: {human(item.decision)}</p><p className="break-words">{item.reason}</p><p className="text-xs text-muted-foreground">Checker #{item.checker_user_id} · {item.decided_at?date(item.decided_at):'—'}</p></div>}
 {canReview&&item.approval_status==='PENDING_APPROVAL'&&<div className="space-y-3"><p className="text-sm text-muted-foreground">Review the merchant configuration independently. Approving this version is not proof of Safaricom connectivity, does not expose credentials, and cannot activate payments. Do not approve a request you made.</p><Label htmlFor="credential-decision">Approval decision</Label><select id="credential-decision" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={decision} disabled={busy} onChange={e=>setDecision(e.target.value)}><option value="">Select decision</option><option value="APPROVED">Approve configuration</option><option value="REJECTED">Reject configuration</option></select><Label htmlFor="credential-review-reason">Decision reason</Label><Textarea id="credential-review-reason" value={reason} maxLength={500} disabled={busy} onChange={e=>setReason(e.target.value)}/><p className="text-xs text-muted-foreground">Visible to the landlord. Never include credentials or personal identifiers.</p><MerchantStepUp merchantId={item.merchant_id} purpose="CREDENTIAL_APPROVAL" disabled={!decision||!reason.trim()} onAuthorize={submit} onBusy={setBusy} label="Authorize approval decision"/></div>}
 </div><DialogFooter className="shrink-0 border-t p-4"><Button variant="outline" disabled={busy} onClick={onClose}>Close</Button></DialogFooter></DialogContent></Dialog>;
}
export function MerchantCredentialApprovals({merchantId}:{merchantId?:number}){
 const {user}=useAuth(),qc=useQueryClient(),admin=user?.role==='super_admin';
 const [page,setPage]=useState(0),[item,setItem]=useState<Approval|null>(null);
 const q=useQuery({queryKey:['merchant-credential-approvals',user?.id,merchantId??0,page],queryFn:()=>apiRequest<never,Approval[]>({path:'/api/collections/step-up/approvals?page='+page+(merchantId?'&merchantId='+merchantId:''),method:'GET',retry:false}),enabled:merchantStepUpEnabled&&(admin||!!merchantId&&user?.role==='landlord'),retry:false});
 useEffect(()=>{setPage(0);setItem(null);},[user?.id,merchantId]);
 const refresh=()=>{void qc.invalidateQueries({queryKey:['merchant-credential-approvals',user?.id]});void qc.invalidateQueries({queryKey:['merchant-accounts',user?.id]});};
 if(!merchantStepUpEnabled)return null;
 return <Card className="min-w-0"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-5 w-5 shrink-0"/>{admin?'Credential approval queue':'Credential approval history'}</CardTitle><CardDescription>Independent review of exact credential versions. No payment activation.</CardDescription></CardHeader><CardContent className="space-y-3"><Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="mr-2 h-4 w-4"/>Refresh approvals</Button>{q.isPending?<p role="status">Loading approvals…</p>:q.isError?<p role="alert" className="text-sm text-destructive">Unable to load approval records.</p>:!q.data?.length?<p className="text-sm text-muted-foreground">No credential approval records on this page.</p>:q.data.map(a=><div key={a.request_id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><div className="min-w-0 space-y-1"><p className="break-words font-medium text-sm">{a.business_name}</p><p className="text-xs text-muted-foreground">{a.account_type} {a.receiving_number} · Version {a.credential_version}</p><Badge variant="outline">{human(a.approval_status)}</Badge></div><Button variant="outline" size="sm" onClick={()=>setItem(a)}>{admin&&a.approval_status==='PENDING_APPROVAL'?'Review request':'View decision'}</Button></div>)}<div className="flex items-center justify-between gap-2"><Button variant="outline" size="sm" disabled={!page||q.isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><span className="text-xs">Page {page+1}</span><Button variant="outline" size="sm" disabled={(q.data?.length??0)<20||q.isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button></div></CardContent>{item&&<ApprovalDialog key={item.request_id} item={item} canReview={admin&&String(item.maker_user_id)!==String(user?.id)} onClose={()=>setItem(null)} onChanged={refresh}/>}</Card>;
}

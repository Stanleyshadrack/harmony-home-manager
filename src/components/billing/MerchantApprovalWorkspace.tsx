'use client';
import {useEffect,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Badge} from '@/components/ui/badge';
import {ShieldCheck,RefreshCw,Search} from 'lucide-react';
import {MerchantOwnershipDialog,type OwnershipTarget} from './MerchantOwnership';
import {MerchantCredentialApprovals} from './MerchantCredentialApprovals';
import {MerchantLifecycleDialog} from './MerchantLifecycle';
import {merchantStepUpEnabled} from './MerchantStepUp';

type Row={id:number;landlord_id:number;company_id:number;display_name:string;business_name:string;account_type:string;receiving_number:string;business_shortcode:string|null;store_number:string|null;head_office_number:string|null;environment:string;integration_mode:string;status:string;ownership_status:string;ownership_round:number;reference_strategy?:string;manual_account_reference?:string|null;description?:string|null;ownership_verified:boolean;current_credentials_approved:boolean;property_scope_valid:boolean;emergency_review_clear:boolean;production_activation_enabled:boolean;property_count:number;eligibility_current:boolean;credential_review_pending:boolean;activation_review_pending:boolean};
type Progress={oauthOutcome:string;oauthVerified:boolean;eligibilityCurrent:boolean;productionActivationEnabled:boolean};
const status=(m:Row)=>m.status==='SUSPENDED'?'Suspended':m.status==='FAILED'?'Rejected':m.status==='ACTIVE'&&m.production_activation_enabled?'Active':m.ownership_status==='UNDER_REVIEW'?'Ownership review required':m.credential_review_pending?'Credential review required':m.activation_review_pending?'Activation review required':m.eligibility_current?'Provider evidence approved':'Verification pending';
const dateLabel=(v:string)=>v==='PRODUCTION'?'Production':v==='SANDBOX'?'Sandbox':'Manual';
export function MerchantApprovalWorkspace({onChanged}:{onChanged:()=>void}){
 const {user}=useAuth(),qc=useQueryClient();
 const [search,setSearch]=useState(''),[applied,setApplied]=useState(''),[page,setPage]=useState(0),[selected,setSelected]=useState<number|null>(null);
 const [ownership,setOwnership]=useState<OwnershipTarget|null>(null),[lifecycle,setLifecycle]=useState<{id:number;displayName:string}|null>(null);
 const enabled=merchantStepUpEnabled&&user?.role==='super_admin';
 const q=useQuery({queryKey:['merchant-application-review-queue',user?.id,page,applied],queryFn:()=>apiRequest<never,Row[]>({path:'/api/collections/step-up/application-review-queue?page='+page+'&search='+encodeURIComponent(applied),method:'GET',retry:false}),enabled,retry:false});
 const m=q.data?.find(row=>row.id===selected);
 const p=useQuery({queryKey:['merchant-application-progress',user?.id,m?.id],queryFn:()=>apiRequest<never,Progress>({path:'/api/collections/step-up/'+m!.id+'/application-progress',method:'GET',retry:false}),enabled:enabled&&!!m,retry:false});
 useEffect(()=>{setSelected(null);setOwnership(null);setLifecycle(null);setPage(0);setSearch('');setApplied('');},[user?.id]);
 const refresh=()=>{void qc.invalidateQueries({queryKey:['merchant-application-review-queue',user?.id]});void qc.invalidateQueries({queryKey:['merchant-application-progress',user?.id]});void qc.invalidateQueries({queryKey:['merchant-credential-approvals',user?.id]});onChanged();};
 const navigate=(next:number)=>{setSelected(null);setPage(next);};
 if(!enabled)return null;
 return <Card className="min-w-0">
 <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 shrink-0"/>Merchant approval workspace</CardTitle><CardDescription>One application per merchant. Review the evidence and verification stages in order. Approval does not release live payments.</CardDescription></CardHeader>
 <CardContent className="space-y-4">
 <form className="flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();setSelected(null);setPage(0);setApplied(search.trim());}}><Input className="min-w-0 flex-1" aria-label="Search merchant applications" placeholder="Business, shortcode, Till, Paybill or application reference" maxLength={160} value={search} onChange={e=>setSearch(e.target.value)}/><Button type="submit" variant="outline" size="sm"><Search className="mr-2 h-4 w-4"/>Search</Button><Button type="button" variant="outline" size="sm" onClick={refresh}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button></form>
 {q.isPending?<p role="status">Loading merchant applications…</p>:q.isError?<div role="alert" className="rounded-lg border p-3 text-sm"><p className="font-medium">Unable to load the approval workspace</p><p className="text-muted-foreground">Refresh the queue or contact your administrator. No approvals have changed.</p></div>:!q.data?.length?<p className="text-sm text-muted-foreground">No submitted merchant applications match this search.</p>:<div className="grid min-w-0 gap-3 lg:grid-cols-2"><div className="space-y-2">{q.data.map(row=><button type="button" key={row.id} aria-pressed={selected===row.id} onClick={()=>setSelected(row.id)} className={'w-full rounded-lg border p-3 text-left transition-colors hover:bg-muted/60 '+(selected===row.id?'border-primary bg-muted/40':'')}><div className="flex flex-wrap justify-between gap-2"><span className="break-words font-medium">{row.display_name}</span><Badge variant="outline">{status(row)}</Badge></div><p className="break-words text-sm text-muted-foreground">{row.business_name} · {row.account_type==='TILL'?'Till':'Paybill'} {row.receiving_number}</p><p className="mt-1 text-xs text-muted-foreground">MPA-{row.id} · {dateLabel(row.environment)} · {row.property_count} properties</p></button>)}</div>
 <div className="min-w-0 space-y-3">{!m?<div className="rounded-lg border p-4 text-sm text-muted-foreground">Select an application to review all of its verification stages.</div>:<>
 <div className="space-y-2 rounded-lg border p-4"><h3 className="break-words font-semibold">{m.business_name}</h3><p className="text-xs text-muted-foreground">MPA-{m.id} · Landlord #{m.landlord_id} · Company #{m.company_id}</p><Badge variant="outline">{status(m)}</Badge><div className="grid gap-2 text-sm sm:grid-cols-2">{Object.entries({'Display name':m.display_name,'Account type':m.account_type,'Reference strategy':m.reference_strategy,'Manual reference':m.manual_account_reference,'Description':m.description,'Receiving number':m.receiving_number,'Business shortcode':m.business_shortcode,'Store number':m.store_number,'Head office':m.head_office_number,'Environment':dateLabel(m.environment),'Property count':m.property_count,'Review round':m.ownership_round}).map(([label,value])=><div key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="break-words font-medium">{value??'—'}</p></div>)}</div></div>
 <div className="space-y-2 rounded-lg border p-4 text-sm"><h3 className="font-semibold">Verification checklist</h3>{([['Property scope',m.property_scope_valid],['Ownership',m.ownership_verified],['Current credentials',m.current_credentials_approved],['Safaricom OAuth',p.data?.oauthVerified],['Provider eligibility',m.eligibility_current],['Emergency review clear',m.emergency_review_clear],['Production activation',m.production_activation_enabled]] as [string,boolean|undefined][]).map(([label,ok])=><div key={label} className="flex justify-between gap-2"><span>{label}</span><span className={ok?'font-medium text-emerald-600 dark:text-emerald-400':'text-muted-foreground'}>{ok===undefined?'Not checked':ok?'Complete':'Pending'}</span></div>)}{p.isError&&<p className="text-xs text-muted-foreground">Live connection status is temporarily unavailable.</p>}<p className="border-t pt-2 text-xs text-muted-foreground">Only current independent decisions count. Review all current merchant details against independent merchant confirmation; prior approval requests for amended details are superseded. A completed OAuth check is not proof of payment eligibility.</p></div>
 <div className="flex flex-wrap gap-2"><Button size="sm" variant={m.ownership_status==='UNDER_REVIEW'?'default':'outline'} onClick={()=>setOwnership({id:m.id,displayName:m.display_name,status:m.status,review:m})}>{m.ownership_status==='UNDER_REVIEW'?'Review ownership':'View ownership history'}</Button><Button size="sm" variant="outline" onClick={()=>setLifecycle({id:m.id,displayName:m.display_name})}>Continue verification</Button></div>
 <MerchantCredentialApprovals key={m.id} merchantId={m.id} onChanged={refresh}/>
 </>}</div></div>}
 <div className="flex items-center justify-between gap-2"><Button size="sm" variant="outline" disabled={!page||q.isFetching} onClick={()=>navigate(page-1)}>Previous</Button><span className="text-xs text-muted-foreground">Page {page+1}</span><Button size="sm" variant="outline" disabled={(q.data?.length??0)<20||q.isFetching} onClick={()=>navigate(page+1)}>Next</Button></div>
 {ownership&&<MerchantOwnershipDialog key={ownership.id} target={ownership} onClose={()=>setOwnership(null)} onChanged={refresh}/>}
 {lifecycle&&<MerchantLifecycleDialog key={lifecycle.id} target={lifecycle} onClose={()=>setLifecycle(null)} onChanged={refresh}/>}
 </CardContent></Card>;
}

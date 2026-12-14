"use client";
import {useEffect,useState} from "react";
import {DashboardLayout} from "@/components/layout/DashboardLayout";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Pick} from "@/pages/Expenses";
import {apiRequest} from "@/api/https";
import {ShieldCheck} from "lucide-react";

export const oversightEnabled=process.env.NEXT_PUBLIC_FINANCE_EXPENSES_ENABLED==="true"&&process.env.NEXT_PUBLIC_FINANCE_OVERSIGHT_ENABLED==="true";
type Scope={landlord_id:number;company_name:string;landlord_name:string};
type Item={reference?:string;expense_date?:string;status?:string;classification?:string;method?:string;created_at?:string;id?:number;actor_user_id?:number;entity_type?:string;entity_id?:number;action?:string};
type Result={items:Item[];counts:{status:string;count:number}[];total:number;readOnly:boolean};
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const get=<T,>(path:string)=>apiRequest<never,T>({path,method:"GET"});
const err=(e:unknown)=>e instanceof Error?e.message:"Unable to load financial oversight.";
export default function FinanceOversight({payments=false}:{payments?:boolean}){
 const [scopes,setScopes]=useState<Scope[]>([]),[scope,setScope]=useState(""),[from,setFrom]=useState(today().slice(0,7)+"-01"),[to,setTo]=useState(today()),[page,setPage]=useState(0),[audit,setAudit]=useState(false),[data,setData]=useState<Result|null>(null),[scopeError,setScopeError]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0);
 const section=audit?"audit":payments?"payment-plans":"expenses";
 useEffect(()=>{let current=true;setScopeError("");get<Scope[]>("/api/finance-oversight/scopes").then(v=>{if(current)setScopes(v);}).catch(e=>{if(current)setScopeError(err(e));});return()=>{current=false;};},[retry]);
 useEffect(()=>{setData(null);setError("");if(!scope){setLoading(false);return;}let current=true;setLoading(true);get<Result>("/api/finance-oversight/"+scope+"/"+section+"?"+new URLSearchParams({from,to,page:String(page),size:"25"})).then(v=>{if(current)setData(v);}).catch(e=>{if(current)setError(err(e));}).finally(()=>{if(current)setLoading(false);});return()=>{current=false;};},[scope,section,from,to,page,retry]);
 const title=payments?"Payment Centre":"Expenses";
 return <DashboardLayout title={title} breadcrumbs={[{label:title}]}><div className="mx-auto min-w-0 max-w-6xl space-y-4">
 <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">{title} oversight</h1><p className="text-sm text-muted-foreground">Platform monitoring and financial audit metadata.</p></div><span className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><ShieldCheck className="h-4 w-4 text-primary"/> Read only</span></div>
 <p className="rounded-lg border p-3 text-sm text-muted-foreground">Select a landlord to review record statuses and audit events. Sensitive amounts, salary details, supplier information and attachments are excluded. No approval, payment or modification actions are available.</p>
 {payments&&<p className="text-sm text-muted-foreground">Payment plans are drafts only. Outgoing payment execution is unavailable.</p>}
 <div className="grid min-w-0 gap-3 sm:grid-cols-3"><Pick id="oversight-landlord" label="Landlord" items={scopes.map(s=>({id:s.landlord_id,name:s.landlord_name,detail:s.company_name}))} value={scope} onChange={v=>{setScope(v);setPage(0);}}/><div className="space-y-1"><Label htmlFor="oversight-from">From</Label><Input id="oversight-from" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}}/></div><div className="space-y-1"><Label htmlFor="oversight-to">To</Label><Input id="oversight-to" type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(0);}}/></div></div>
 <div className="flex flex-wrap gap-2"><Button variant={!audit?"secondary":"outline"} onClick={()=>{setAudit(false);setPage(0);}}>Records</Button><Button variant={audit?"secondary":"outline"} onClick={()=>{setAudit(true);setPage(0);}}>Audit events</Button></div>
 {(scopeError||error)&&<div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm">{scopeError||error} <Button size="sm" variant="outline" onClick={()=>setRetry(v=>v+1)}>Retry</Button></div>}
 {loading?<p role="status" className="text-sm">Loading oversight records…</p>:!scope?<p className="text-sm text-muted-foreground">Select a landlord to view records.</p>:data&&<>
 <div className="flex flex-wrap gap-2">{data.counts.map(c=><div key={c.status} className="min-w-0 rounded-lg border p-3"><p className="text-xs text-muted-foreground">{c.status.replaceAll("_"," ")}</p><p className="text-lg font-semibold">{c.count}</p></div>)}</div>
 <p className="text-sm text-muted-foreground">{data.total} records</p>
 {data.items.length===0?<p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">No records for this period.</p>:data.items.map(i=><div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3" key={i.reference||i.id}><div className="min-w-0"><p className="break-words font-medium">{audit?i.action?.replaceAll("_"," "):i.status?.replaceAll("_"," ")}</p><p className="break-all text-xs text-muted-foreground">{audit?i.entity_type+" #"+i.entity_id+" · Actor #"+i.actor_user_id:i.reference}</p></div><div className="text-xs text-muted-foreground">{i.expense_date||i.created_at}{i.classification?" · "+i.classification:i.method?" · "+i.method.replaceAll("_"," "):""}</div></div>)}
 {data.total>25&&<div className="flex items-center justify-end gap-2"><Button variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</Button><span className="text-sm">Page {page+1}</span><Button variant="outline" disabled={(page+1)*25>=data.total} onClick={()=>setPage(p=>p+1)}>Next</Button></div>}
 </>}
 </div></DashboardLayout>;
}

"use client";
import {useEffect,useRef,useState} from "react";
import {apiRequest} from "@/api/https";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Shell} from "@/pages/Expenses";
type Account={id:number;display_name:string;shortcode:string;environment:string;status:"UNVERIFIED"|"RETIRED"};
type Readiness={accounts:Account[];executionEnabled:false;sandboxExecutionEnabled:false;blockers:string[]};
const blockerLabels:Record<string,string>={
 PROVIDER_DISBURSEMENT_CONTRACT_REQUIRED:"Confirm the provider disbursement API contract",
 VERIFIED_FUNDING_ACCOUNT_REQUIRED:"Verify ownership and disbursement rights for the funding account",
 DEDICATED_CREDENTIAL_VAULT_REQUIRED:"Configure dedicated outgoing credentials securely",
 VERIFIED_BENEFICIARY_REQUIRED:"Register and verify beneficiaries",
 PAYMENT_SPECIFIC_MFA_AND_CHECKER_REQUIRED:"Implement payment-specific MFA and independent authorization",
 DISPATCH_AND_SETTLEMENT_RECONCILIATION_REQUIRED:"Validate dispatch, transaction status and reconciliation"
};
export function OutgoingFunding({scope}:{scope:string}){
 const [version,setVersion]=useState(0),[data,setData]=useState<Readiness|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [open,setOpen]=useState(false),[retire,setRetire]=useState<Account|null>(null),[name,setName]=useState(""),[code,setCode]=useState(""),[environment,setEnvironment]=useState("SANDBOX"),[busy,setBusy]=useState(false),[formError,setFormError]=useState("");
 const key=useRef(""),lock=useRef(false);
 const path="/api/expenses/"+scope;
 useEffect(()=>{setData(null);setError("");setNotice("");setOpen(false);setRetire(null);if(!scope)return;let active=true;apiRequest<null,Readiness>({path:path+"/outgoing-readiness",method:"GET",retry:false}).then(r=>{if(active)setData(r);}).catch(()=>{if(active)setError("Unable to load outgoing funding readiness.");});return()=>{active=false;};},[scope,version,path]);
 const begin=()=>{key.current=crypto.randomUUID();setName("");setCode("");setEnvironment("SANDBOX");setFormError("");setOpen(true);};
 const save=async()=>{if(lock.current||!scope||!name.trim()||!/^\d{5,10}$/.test(code))return;lock.current=true;setBusy(true);setFormError("");try{await apiRequest({path:path+"/funding-accounts",method:"POST",body:{requestKey:key.current,displayName:name.trim(),shortcode:code,environment},retry:false});setOpen(false);setVersion(v=>v+1);}catch(e){setFormError(e instanceof Error?e.message:"Unable to register account.");}finally{lock.current=false;setBusy(false);}};
 const doRetire=async()=>{if(!retire||lock.current)return;lock.current=true;setBusy(true);setFormError("");try{await apiRequest({path:path+"/funding-accounts/"+retire.id+"/retire",method:"POST",body:{},retry:false});setRetire(null);setVersion(v=>v+1);}catch(e){setFormError(e instanceof Error?e.message:"Unable to retire registration.");}finally{lock.current=false;setBusy(false);}};
 if(!scope)return null;
 return <section className="space-y-3 rounded-xl border p-4" aria-label="Outgoing funding accounts">
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Outgoing funding accounts</h2><p className="text-sm text-muted-foreground">Register a separate M-Pesa B2C funding account. Registration does not authorize transfers.</p></div><Button disabled={!data||busy} onClick={begin}>Register funding account</Button></div>
 <p className="rounded-lg border p-3 text-sm">Live and sandbox outgoing execution are disabled. No credentials are requested or stored by this registration.</p>
 {error?<p role="alert">{error} <Button size="sm" variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry</Button></p>:!data?<p role="status">Loading outgoing readiness…</p>:<>
 <div className="grid gap-2">{data.accounts.length===0?<p className="text-sm text-muted-foreground">No funding accounts registered.</p>:data.accounts.map(a=><div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3" key={a.id}><div className="min-w-0"><p className="break-words font-medium">{a.display_name}</p><p className="text-sm text-muted-foreground">B2C · {a.shortcode} · {a.environment} · {a.status}</p></div>{a.status==="UNVERIFIED"&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>{setFormError("");setRetire(a);}}>Retire registration</Button>}</div>)}</div>
 <h3 className="font-medium">Activation prerequisites</h3><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{data.blockers.map(b=><li key={b}>{blockerLabels[b]||b}</li>)}</ul></>}
 {notice&&<p role="status">{notice}</p>}
 <Shell open={open} onClose={()=>{if(!busy)setOpen(false);}} title="Register B2C funding account" description="Metadata only — separate from incoming M-Pesa collections." footer={<><Button variant="outline" disabled={busy} onClick={()=>setOpen(false)}>Cancel</Button><Button disabled={busy||!name.trim()||!/^\d{5,10}$/.test(code)} onClick={()=>void save()}>{busy?"Registering…":"Register account"}</Button></>}>
 <div className="space-y-1"><Label htmlFor="out-funding-name">Account display name</Label><Input id="out-funding-name" value={name} maxLength={120} onChange={e=>setName(e.target.value)}/></div>
 <div className="space-y-1"><Label htmlFor="out-funding-code">B2C shortcode</Label><Input id="out-funding-code" inputMode="numeric" value={code} maxLength={10} onChange={e=>setCode(e.target.value)}/></div>
 <div className="space-y-1"><Label htmlFor="out-funding-env">Environment</Label><select id="out-funding-env" value={environment} onChange={e=>setEnvironment(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3"><option value="SANDBOX">Sandbox</option><option value="PRODUCTION">Production registration (unverified)</option></select></div>
 <p className="text-sm text-muted-foreground">No funds can move from this registration. Provider verification and independent authorization are required.</p>{formError&&<p role="alert" className="text-sm text-destructive">{formError}</p>}
 </Shell>
 <Shell open={!!retire} onClose={()=>{if(!busy)setRetire(null);}} title="Retire funding registration" description="The registration is retained in the audit history." footer={<><Button variant="outline" disabled={busy} onClick={()=>setRetire(null)}>Back</Button><Button disabled={busy} onClick={()=>void doRetire()}>Retire registration</Button></>}><p>{retire?.display_name}</p>{formError&&<p role="alert">{formError}</p>}</Shell>
 </section>;
}

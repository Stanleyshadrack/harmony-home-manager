"use client";
import {useEffect,useRef,useState} from "react";
import {DashboardLayout} from "@/components/layout/DashboardLayout";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Pick,Shell,money,validAmount} from "@/pages/Expenses";
import {apiRequest} from "@/api/https";
import {FinanceBalances} from "@/components/finance/FinanceMetrics";
import {OutgoingFunding} from "@/components/finance/OutgoingFunding";
export const paymentPlansEnabled=process.env.NEXT_PUBLIC_FINANCE_EXPENSES_ENABLED==="true"&&process.env.NEXT_PUBLIC_FINANCE_PAYMENT_PLANS_ENABLED==="true";
type Scope={landlord_id:number;company_name:string};
type Expense={id:number;reference:string;description:string;approved_amount:string;approval_status:string;property_name:string};
type Plan={id:number;reference:string;expense_reference:string;description:string;method:string;amount:string;status:string};
const methods=["MPESA_B2C","MPESA_B2B","PAYBILL","TILL","BANK","CASH","CHEQUE","EXTERNAL_MPESA","EXTERNAL_BANK"];
const date=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const err=(e:unknown)=>e instanceof Error?e.message:"Unable to complete request";
const get=<T,>(path:string)=>apiRequest<never,T>({path,method:"GET"});
const post=<T,>(path:string,body:unknown)=>apiRequest<unknown,T>({path,method:"POST",body,retry:false});
export default function PaymentPlans(){
 const [scopes,setScopes]=useState<Scope[]>([]),[scope,setScope]=useState(""),[plans,setPlans]=useState<Plan[]>([]),[expenses,setExpenses]=useState<Expense[]>([]),[total,setTotal]=useState(0),[expenseTotal,setExpenseTotal]=useState(0);
 const [page,setPage]=useState(0),[expensePage,setExpensePage]=useState(0),[from,setFrom]=useState(date().slice(0,4)+"-01-01"),[to,setTo]=useState(date()),[version,setVersion]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [open,setOpen]=useState(false),[step,setStep]=useState(1),[expense,setExpense]=useState(""),[amount,setAmount]=useState(""),[method,setMethod]=useState(""),[description,setDescription]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[modalError,setModalError]=useState(""),[notice,setNotice]=useState(""),[cancel,setCancel]=useState<Plan|null>(null);
 const lock=useRef(false),key=useRef("");
 const selected=expenses.find(e=>String(e.id)===expense);
 useEffect(()=>{let active=true;get<Scope[]>("/api/expenses/scopes").then(s=>{if(active){setScopes(s);setScope(s.length===1?String(s[0].landlord_id):"");}}).catch(e=>{if(active)setError(err(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 useEffect(()=>{if(!scope){setPlans([]);return;}let active=true;setLoading(true);get<{items:Plan[];total:number}>("/api/payment-plans/"+scope+"?page="+page+"&size=25").then(r=>{if(active){setPlans(r.items);setTotal(r.total);setError("");}}).catch(e=>{if(active)setError(err(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[scope,page,version]);
 useEffect(()=>{if(!scope||!open)return;let active=true;setExpenses([]);get<{items:Expense[];summary:{total:number}}>("/api/expenses/"+scope+"?"+new URLSearchParams({from,to,page:String(expensePage),size:"100"})).then(r=>{if(active){setExpenses(r.items.filter(e=>["APPROVED","PARTIALLY_APPROVED"].includes(e.approval_status)));setExpenseTotal(r.summary.total);}}).catch(e=>{if(active)setModalError(err(e));});return()=>{active=false;};},[scope,open,from,to,expensePage]);
 function start(){setStep(1);setExpense("");setExpensePage(0);setAmount("");setMethod("");setDescription("");setConfirmed(false);setModalError("");key.current=crypto.randomUUID();setOpen(true);}
 async function save(){if(lock.current||!confirmed||!selected||!validAmount(amount)||!methods.includes(method)||!description.trim())return;lock.current=true;setBusy(true);setModalError("");try{await post("/api/payment-plans/"+scope,{requestKey:key.current,expenseId:Number(expense),amount,method,description});setNotice("Payment draft saved. No funds transferred or reserved at the provider.");setOpen(false);setVersion(v=>v+1);}catch(e){setModalError(err(e));}finally{lock.current=false;setBusy(false);}}
 async function cancelPlan(){if(!cancel||lock.current)return;lock.current=true;setBusy(true);setModalError("");try{await post("/api/payment-plans/"+scope+"/"+cancel.id+"/cancel",{});setCancel(null);setNotice("Payment draft cancelled. No funds moved.");setVersion(v=>v+1);}catch(e){setModalError(err(e));}finally{lock.current=false;setBusy(false);}}
 return <DashboardLayout title="Payment Centre" breadcrumbs={[{label:"Payment Centre"}]}><div className="mx-auto min-w-0 max-w-6xl space-y-5">
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Payment plans</h1><p className="text-sm text-muted-foreground">Prepare non-executable drafts against approved expenses.</p></div><Button disabled={!scope||loading} onClick={start}>New payment draft</Button></div>
 <p className="rounded-xl border p-4 text-sm">Authorization, verified funding accounts, beneficiaries, provider execution and manual payment posting are unavailable. Drafts do not transfer money, confirm payments or update paid balances.</p>
 {error&&<p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" size="sm" onClick={()=>setVersion(v=>v+1)}>Retry</Button></p>}
 {notice&&<p role="status" className="text-sm text-primary">{notice}</p>}
 <Pick id="payment-scope" label="Landlord company" items={scopes.map(s=>({id:s.landlord_id,name:s.company_name}))} value={scope} onChange={v=>{setScope(v);setPage(0);}}/>
 <FinanceBalances scope={scope} version={version}/>
 <OutgoingFunding scope={scope} key={scope}/>
 {loading?<p role="status" className="text-sm">Loading payment plans…</p>:!scope?<p className="text-sm text-muted-foreground">Select an authorized landlord company.</p>:plans.length===0?<p className="rounded-xl border p-6 text-center text-sm text-muted-foreground">No payment drafts.</p>:plans.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div className="min-w-0"><p className="break-words font-medium">{p.description}</p><p className="text-xs text-muted-foreground">{p.method.replaceAll("_"," ")} · {p.status}</p><p className="break-all text-xs text-muted-foreground">{p.reference}</p></div><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{money(p.amount)}</span>{p.status==="DRAFT"&&<Button variant="outline" size="sm" onClick={()=>{setModalError("");setCancel(p);}}>Cancel draft</Button>}</div></div>)}
 {scope&&<div className="flex justify-end gap-3"><Button variant="outline" disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous</Button><span className="self-center text-sm">Page {page+1}</span><Button variant="outline" disabled={(page+1)*25>=total} onClick={()=>setPage(p=>p+1)}>Next</Button></div>}
 </div>
 <Shell open={open} onClose={()=>{if(!busy)setOpen(false);}} title="Prepare payment draft" description={step===1?"Step 1 of 2 · Draft details":"Step 2 of 2 · Review draft"} footer={<><Button variant="outline" disabled={busy} onClick={()=>step===2?setStep(1):setOpen(false)}>{step===2?"Back":"Cancel"}</Button>{step===1?<Button disabled={!selected||!validAmount(amount)||!method||!description.trim()} onClick={()=>{setConfirmed(false);setStep(2);}}>Continue</Button>:<Button disabled={!confirmed||busy} onClick={()=>void save()}>{busy?"Saving…":"Save draft"}</Button>}</>}>
 {modalError&&<p role="alert" className="text-sm text-destructive">{modalError}</p>}
 {step===1?<><div className="grid grid-cols-2 gap-2"><div><Label htmlFor="plan-from">Expense from</Label><Input id="plan-from" type="date" value={from} onChange={e=>{setFrom(e.target.value);setExpense("");setExpensePage(0);}}/></div><div><Label htmlFor="plan-to">Expense to</Label><Input id="plan-to" type="date" value={to} onChange={e=>{setTo(e.target.value);setExpense("");setExpensePage(0);}}/></div></div>
 <Pick id="plan-expense" label="Approved expense" items={expenses.map(e=>({id:e.id,name:e.description,detail:e.property_name+" · "+money(e.approved_amount)}))} value={expense} onChange={v=>{setExpense(v);setAmount(expenses.find(e=>String(e.id)===v)?.approved_amount||"");}}/>
 <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={!expensePage} onClick={()=>{setExpense("");setExpensePage(p=>p-1);}}>Previous expenses</Button><Button size="sm" variant="outline" disabled={(expensePage+1)*100>=expenseTotal} onClick={()=>{setExpense("");setExpensePage(p=>p+1);}}>More expenses</Button></div>
 <Pick id="plan-method" label="Proposed method" items={methods.map((m,i)=>({id:i+1,name:m.replaceAll("_"," ")}))} value={method?String(methods.indexOf(method)+1):""} onChange={v=>setMethod(methods[Number(v)-1]||"")}/>
 <div className="space-y-1"><Label htmlFor="plan-amount">Amount (KES)</Label><Input id="plan-amount" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></div><div className="space-y-1"><Label htmlFor="plan-description">Description</Label><Input id="plan-description" maxLength={500} value={description} onChange={e=>setDescription(e.target.value)}/></div></>:<><p className="font-semibold">{selected?.description}</p><p className="text-xl font-semibold">{money(amount)}</p><p className="text-sm">{method.replaceAll("_"," ")}</p><p className="text-sm text-muted-foreground">This is not a payment authorization. It creates a draft only.</p><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I confirm the details for planning purposes only.</label></>}
 </Shell>
 <Shell open={!!cancel} onClose={()=>{if(!busy)setCancel(null);}} title="Cancel payment draft" description="No transfer has been made." footer={<><Button variant="outline" disabled={busy} onClick={()=>setCancel(null)}>Back</Button><Button disabled={busy} onClick={()=>void cancelPlan()}>Cancel draft</Button></>}><p>{cancel?.description}</p>{cancel&&<p>{money(cancel.amount)}</p>}{modalError&&<p role="alert" className="text-sm text-destructive">{modalError}</p>}</Shell>
 </DashboardLayout>;
}

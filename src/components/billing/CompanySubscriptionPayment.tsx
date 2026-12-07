import {useEffect,useRef,useState} from 'react';
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {Input} from '@/components/ui/input';
import {Badge} from '@/components/ui/badge';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {OperationFeedbackDialog,type OperationFeedback} from '@/components/ui/OperationFeedbackDialog';
import {RecordListTable} from '@/components/ui/record-list-table';
import {subscriptionPayments,type CompanySubscriptionInvoice} from '@/api/service/subscriptionPayments';
import {kes,type CataloguePlan,type EnterpriseQuote} from '@/api/service/subscriptionCatalogue';
import type {BillingCycle,SubscriptionPlan} from '@/api/dto/SubscriptionResponse';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export type CheckoutSelection={plan:SubscriptionPlan;cycle:BillingCycle;price:number;properties:number;units:number;prorated?:boolean;unusedCredit?:number;targetRemaining?:number;paidThrough?:string|null;sourceInvoiceId?:number|null;quotedOn?:string|null;promotionCode?:string|null;promotionPercent?:number|null;promotionDiscount?:number};
const pending=(i:CompanySubscriptionInvoice)=>['INITIATING','PENDING','REVIEW'].includes(i.status);
function receipt(i:CompanySubscriptionInvoice,companyName:string){
 if(i.status!=='PAID'||!i.receiptNumber||i.paidAmount==null||!i.paidAt||!i.periodStart||!i.periodEnd)return;
 const doc=new jsPDF();doc.setFontSize(19);doc.text('Harmony Property Manager',15,20);doc.setFontSize(13);doc.text('Company subscription payment receipt',15,31);
 autoTable(doc,{startY:40,head:[['Description','Verified record']],body:[
  ['Company',companyName+' (#'+i.companyId+')'],['Invoice','SUB-'+i.id],['M-Pesa receipt',i.receiptNumber],['Plan',i.plan],['Billing cycle',i.billingCycle],
  ['Properties / units',i.maxProperties+' / '+i.maxUnits],['Service period',i.periodStart+' to '+i.periodEnd],['Confirmed at',new Date(i.paidAt).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'})],['Amount paid',kes(i.paidAmount)],['Status','PAID']
 ],theme:'striped'});
 doc.save('Harmony-Subscription-'+i.id+'.pdf');
}
function HistoryTable({records,companyName}:{records:CompanySubscriptionInvoice[];companyName:string}){
 return <RecordListTable records={records} getKey={i=>i.id} columns={[
 {key:'invoice',header:'Invoice',render:i=>'SUB-'+i.id},{key:'plan',header:'Plan',render:i=>i.plan},{key:'cycle',header:'Cycle',render:i=>i.billingCycle},
 {key:'amount',header:'Amount',render:i=>kes(i.amountDue)},{key:'date',header:'Created',render:i=>i.createdAt?.slice(0,10)??'—'},
 {key:'status',header:'Status',render:i=><Badge variant={i.status==='PAID'?'secondary':i.status==='REVIEW'?'destructive':'outline'}>{i.status==='REVIEW'?'Needs review':i.status}</Badge>},
 {key:'receipt',header:'Receipt',render:i=>i.receiptNumber??'—'},{key:'period',header:'Service period',render:i=>i.periodStart&&i.periodEnd?i.periodStart+' – '+i.periodEnd:'—'},
 {key:'reason',header:'Review note',render:i=>i.reviewReason??'—'}
 ]} actions={i=>i.status==='PAID'?[{label:'Download payment receipt',onSelect:()=>receipt(i,companyName)}]:[]}/>;
}
export function AdminSubscriptionInvoices({company,onClose}:{company:{companyId:number;companyName:string}|null;onClose:()=>void}){
 const [records,setRecords]=useState<CompanySubscriptionInvoice[]>([]),[error,setError]=useState(false),[loading,setLoading]=useState(false);
 useEffect(()=>{let live=true;setRecords([]);setError(false);if(!company)return;setLoading(true);void subscriptionPayments.history(company.companyId).then(r=>{if(live)setRecords(r);}).catch(()=>{if(live)setError(true);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[company?.companyId]);
 return <Dialog open={!!company} onOpenChange={v=>{if(!v)onClose();}}><DialogContent className="max-h-[85dvh] max-w-5xl overflow-auto"><DialogHeader><DialogTitle>Subscription invoices · {company?.companyName}</DialogTitle><DialogDescription>Company subscription transactions only. Tenant rent and water payments are excluded.</DialogDescription></DialogHeader>{loading?<p>Loading invoices…</p>:error?<p role="alert" className="text-sm text-destructive">Unable to load invoices.</p>:records.length?<HistoryTable records={records} companyName={company?.companyName??''}/>:<p className="text-sm text-muted-foreground">No subscription invoices recorded.</p>}<DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter></DialogContent></Dialog>;
}
export function CompanySubscriptionPayment({companyName,selection,onClose,onRefresh,onAvailability}:{companyName:string;selection:CheckoutSelection|null;onClose:()=>void;onRefresh:()=>void;onAvailability:(enabled:boolean,blocked:boolean)=>void}){
 const [records,setRecords]=useState<CompanySubscriptionInvoice[]>([]),[loading,setLoading]=useState(true),[enabled,setEnabled]=useState(false),[error,setError]=useState(false);
 const [phone,setPhone]=useState(''),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState<OperationFeedback|null>(null),[revision,setRevision]=useState(0);
 const id=useRef(''),submitting=useRef(false),knownPaid=useRef<Set<number>|null>(null);
 const blocked=records.some(pending);
 useEffect(()=>{if(!records.some(i=>i.status==='PENDING'||i.status==='INITIATING'))return;const timer=window.setInterval(()=>{if(document.visibilityState==='visible')setRevision(n=>n+1);},15000);return()=>window.clearInterval(timer);},[records]);
 useEffect(()=>{onAvailability(enabled&&!loading&&!error,blocked);},[enabled,loading,error,blocked]);
 useEffect(()=>{if(selection){setPhone('');id.current=globalThis.crypto.randomUUID();}},[selection]);
 useEffect(()=>{
  let active=true;setLoading(true);setError(false);
  void Promise.all([subscriptionPayments.config(),subscriptionPayments.history()]).then(([c,r])=>{
   if(!active)return;setEnabled(c.enabled);setRecords(r);
   const paid=new Set(r.filter(i=>i.status==='PAID').map(i=>i.id));
   if(knownPaid.current&&[...paid].some(k=>!knownPaid.current!.has(k)))onRefresh();
   knownPaid.current=paid;
  }).catch(()=>{if(active){setError(true);setEnabled(false);}}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[revision]);
 async function submit(){
  if(!selection||!enabled||blocked||submitting.current||!id.current)return;
  if(!/^(?:0[17][0-9]{8}|[+]?254[17][0-9]{8})$/.test(phone.trim())){setFeedback({kind:'warning',title:'Check M-Pesa number',message:'Enter a valid Kenyan mobile number.'});return;}
  submitting.current=true;setBusy(true);
  try{
   const invoice=await subscriptionPayments.pay({plan:selection.plan,billingCycle:selection.cycle,phone:phone.trim(),requestId:id.current,expectedAmount:selection.price,expectedProperties:selection.properties,expectedUnits:selection.units,expectedProrated:!!selection.prorated,expectedPaidThrough:selection.paidThrough??null,expectedSourceInvoiceId:selection.sourceInvoiceId??null,expectedQuotedOn:selection.quotedOn??null,promotionCode:selection.promotionCode??null,expectedPromotionPercent:selection.promotionPercent??null});
   onClose();setRevision(n=>n+1);
   setFeedback(invoice.status==='PAID'?{kind:'success',title:'Subscription payment confirmed',message:'The server has verified the payment.',guidance:'Review the subscription and download your receipt.'}:invoice.status==='PENDING'?{kind:'info',title:'Check your phone',message:'The payment request was submitted. Approve the M-Pesa prompt on your phone.',guidance:'Your subscription changes only after server verification. Refresh payment history to check the result.'}:{kind:'warning',title:'Payment needs confirmation',message:'The payment could not be confirmed yet.',guidance:'Check your payment history and contact the administrator if the status requires review. Do not pay again while it is pending.'});
  }catch{onClose();setRevision(n=>n+1);setFeedback({kind:'error',title:'Payment request could not be confirmed',message:'No subscription activation has been confirmed.',guidance:'Refresh payment history before retrying. Contact the administrator if a payment is pending or requires review.'});}
  finally{submitting.current=false;setBusy(false);}
 }
 return <>
  <Card><CardHeader><div className="flex items-center justify-between gap-3"><div><CardTitle>Subscription payment history</CardTitle><CardDescription>Verified company subscription invoices and receipts.</CardDescription></div><Button size="sm" variant="outline" disabled={loading||busy} onClick={()=>setRevision(n=>n+1)}>Refresh</Button></div></CardHeader><CardContent className="space-y-3">
   {!enabled&&!loading&&!error&&<p className="text-sm text-muted-foreground">Subscription payment service is not enabled. No payment will be collected.</p>}
   {blocked&&<p className="text-sm text-amber-500">A payment is pending or requires reconciliation. Do not start another payment until it is resolved.</p>}
   {error?<p role="alert" className="text-sm text-destructive">Unable to load payment history. Refresh to retry.</p>:loading?<p>Loading…</p>:records.length?<HistoryTable records={records} companyName={companyName}/>:<p className="text-sm text-muted-foreground">No subscription invoices recorded.</p>}
  </CardContent></Card>
  <Dialog open={!!selection} onOpenChange={v=>{if(!v&&!busy&&!feedback)onClose();}}><DialogContent><DialogHeader><DialogTitle>{enabled?'Pay company subscription':'Subscription quotation'}</DialogTitle><DialogDescription>{enabled?'Pay through M-Pesa. No card information or M-Pesa PIN is collected by this application.':'Review the quotation. Payment collection is currently disabled; no plan changes will be made.'}</DialogDescription></DialogHeader>
   {selection&&<div className="space-y-3"><div className="rounded-lg border p-3 space-y-1 text-sm"><p>{selection.plan} · {selection.cycle==='ANNUAL'?'Yearly (5% discount)':'Monthly'}</p><p>{selection.properties} properties / {selection.units} units</p>{selection.prorated&&<div className="space-y-1 text-xs"><p>New plan remaining value: {kes(selection.targetRemaining??0)}</p><p>Unused paid credit: −{kes(selection.unusedCredit??0)}</p><p>Existing expiry retained: {selection.paidThrough}</p><p>Rounded to the nearest whole KES for M-Pesa.</p></div>}{selection.promotionCode&&<p className="text-sm text-emerald-500">Promotion {selection.promotionCode} · {selection.promotionPercent}% · save {kes(selection.promotionDiscount??0)}</p>}<p className="text-lg font-semibold">{kes(selection.price)}</p><p className="text-xs text-muted-foreground">The server calculates the payable amount from the current catalogue.</p></div>{enabled&&<><Label htmlFor="subscription-phone">M-Pesa mobile number</Label><Input id="subscription-phone" type="tel" placeholder="07XXXXXXXX" autoComplete="tel" value={phone} disabled={busy} onChange={e=>setPhone(e.target.value)}/><p className="text-xs text-muted-foreground">Approve the payment only on your mobile phone. The subscription activates only after verification.</p></>}</div>}
   <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy||!enabled||blocked||!phone.trim()} onClick={()=>void submit()}>{busy?'Requesting payment…':enabled?'Send M-Pesa request':'Payments disabled'}</Button></DialogFooter></DialogContent></Dialog>
  <OperationFeedbackDialog feedback={feedback} onClose={()=>setFeedback(null)}/>
 </>;
}

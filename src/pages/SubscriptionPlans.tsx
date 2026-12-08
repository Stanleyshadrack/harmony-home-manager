import {Navigate} from 'react-router-dom';
import {useQueryClient} from '@tanstack/react-query';
import {subscriptionPayments} from '@/api/service/subscriptionPayments';
import {useEffect,useState} from 'react';
import {DashboardLayout} from '@/components/layout/DashboardLayout';
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {OperationFeedbackDialog,type OperationFeedback} from '@/components/ui/OperationFeedbackDialog';
import {Building2,Check,RefreshCw,Lock} from 'lucide-react';
import {apiRequest} from '@/api/https';
import {useAuth} from '@/contexts/AuthContext';
import {useSubscriptionFeatures} from '@/hooks/useSubscriptionFeatures';
import {subscriptionCatalogue,priceForCycle,kes,remaining,type CataloguePlan,type EnterpriseQuote} from '@/api/service/subscriptionCatalogue';
import type {SubscriptionResponse,BillingCycle} from '@/api/dto/SubscriptionResponse';
import {RecordListTable} from '@/components/ui/record-list-table';
import {CompanySubscriptionPayment,AdminSubscriptionInvoices,type CheckoutSelection} from '@/components/billing/CompanySubscriptionPayment';

const coreFeatures=['Property and tenant management','Rent and water billing','Maintenance and employee management'];
function Usage({label,used,limit}:{label:string;used:number;limit:number}){
 const percent=limit>0?Math.min(100,100*used/limit):100;
 return <div className="rounded-lg border p-4 space-y-2"><div className="flex justify-between text-sm"><span>{label}</span><strong>{used} / {limit}</strong></div>
 <div className="h-2 rounded-full bg-muted overflow-hidden" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><div className={used>=limit?'h-full bg-amber-500':'h-full bg-primary'} style={{width:percent+'%'}}/></div>
 <p className="text-xs text-muted-foreground">{remaining(used,limit)} remaining{used>limit?' · Existing records retained; above plan capacity':''}</p></div>;
}
function statusLabel(s:SubscriptionResponse){return s.status==='ACTIVE'&&s.inGrace?'Grace period':s.status==='ACTIVE'&&s.trial?'Free trial':s.status==='ACTIVE'&&s.complimentary?'Complimentary':s.status.charAt(0)+s.status.slice(1).toLowerCase();}
export default function SubscriptionPlans(){
 const {user}=useAuth();
 const queryClient=useQueryClient();
 const features=useSubscriptionFeatures();
 const admin=user?.role==='super_admin',landlord=user?.role==='landlord';
 const [cycle,setCycle]=useState<BillingCycle>('MONTHLY');
 const [promotionCode,setPromotionCode]=useState('');
 const [plans,setPlans]=useState<CataloguePlan[]>([]);
 const [subscription,setSubscription]=useState<SubscriptionResponse|null>(null);
 const [companies,setCompanies]=useState<SubscriptionResponse[]>([]);
 const [quote,setQuote]=useState<EnterpriseQuote|null>(null);
 const [loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 const [error,setError]=useState('');
 const [feedback,setFeedback]=useState<OperationFeedback|null>(null);
 const [pricePlan,setPricePlan]=useState<CataloguePlan|null>(null),[price,setPrice]=useState('');
 const [quoteCompany,setQuoteCompany]=useState<SubscriptionResponse|null>(null),[qProperties,setQProperties]=useState(''),[qUnits,setQUnits]=useState(''),[qPrice,setQPrice]=useState('');
 const [busy,setBusy]=useState(false),[search,setSearch]=useState('');
 const [paymentEnabled,setPaymentEnabled]=useState(false),[paymentBlocked,setPaymentBlocked]=useState(false);
 const [checkout,setCheckout]=useState<CheckoutSelection|null>(null),[historyCompany,setHistoryCompany]=useState<SubscriptionResponse|null>(null);
 useEffect(()=>{
  let active=true;setLoading(true);setError('');setPlans([]);setSubscription(null);setCompanies([]);setQuote(null);
  if(!admin&&!landlord){setLoading(false);return;}
  const request=admin?Promise.all([subscriptionCatalogue.fetch(),apiRequest<null,SubscriptionResponse[]>({path:'/api/subscriptions',method:'GET'})]):Promise.all([subscriptionCatalogue.fetch(),apiRequest<null,SubscriptionResponse>({path:'/api/subscriptions/me',method:'GET'}),subscriptionCatalogue.myQuote()]);
  void request.then(result=>{
   if(!active)return;setPlans(result[0] as CataloguePlan[]);
   if(admin)setCompanies(result[1] as SubscriptionResponse[]);else{const sub=result[1] as SubscriptionResponse;setSubscription(sub);setCycle(sub.billingCycle??'MONTHLY');setQuote((result[2]??null) as EnterpriseQuote|null);}
  }).catch(()=>{if(active)setError('Unable to load subscription information. Please refresh and try again.');}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[user?.id,user?.role,revision]);
 function fail(title:string){setFeedback({kind:'error',title,message:'The operation could not be confirmed.',guidance:'Refresh and check the current settings before trying again.'});}
 async function savePrice(){
  if(!pricePlan||pricePlan.id==='ENTERPRISE'||busy||!Number.isFinite(Number(price))||Number(price)<=0)return;
  setBusy(true);try{setPlans(await subscriptionCatalogue.setPrice(pricePlan.id,Number(price)));setPricePlan(null);setFeedback({kind:'success',title:'Plan price updated',message:'The new price applies to future quotations. Existing subscription dates and payments are unchanged.'});}catch{fail('Unable to update plan price');}finally{setBusy(false);}
 }
 async function openQuote(c:SubscriptionResponse){
  if(busy)return;setBusy(true);try{const q=await subscriptionCatalogue.quote(c.companyId);setQProperties(q?String(q.maxProperties):'');setQUnits(q?String(q.maxUnits):'');setQPrice(q?String(q.monthlyPrice):'');setQuoteCompany(c);}catch{fail('Unable to load Enterprise quotation');}finally{setBusy(false);}
 }
 const validQuote=Number.isSafeInteger(Number(qProperties))&&Number(qProperties)>0&&Number.isSafeInteger(Number(qUnits))&&Number(qUnits)>0&&Number.isFinite(Number(qPrice))&&Number(qPrice)>0;
 async function saveQuote(){
  if(!quoteCompany||busy||!validQuote)return;setBusy(true);
  try{await subscriptionCatalogue.setQuote(quoteCompany.companyId,{maxProperties:Number(qProperties),maxUnits:Number(qUnits),monthlyPrice:Number(qPrice)});setQuoteCompany(null);setFeedback({kind:'success',title:'Enterprise quotation saved',message:'The company can view the agreed quotation. Its active plan and entitlements have not changed.',guidance:'Activation requires a verified subscription payment.'});}
  catch{fail('Unable to save Enterprise quotation');}finally{setBusy(false);}
 }
 if(admin)return <Navigate to="/admin-portal?tab=subscriptions" replace/>;
 return <DashboardLayout title={admin?'Company Subscriptions':'Subscription Plans'} breadcrumbs={[{label:'Dashboard',href:'/dashboard'},{label:'Subscriptions'}]}>
  {!admin&&!landlord?<p>Subscription management is available to landlords and administrators.</p>:<div className="space-y-6">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">{admin?'Subscription administration':'Manage your subscription'}</h2><p className="text-sm text-muted-foreground">One plan per company. Limits apply across all its properties.</p></div><Button size="sm" variant="outline" disabled={loading||busy} onClick={()=>setRevision(n=>n+1)}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</Button></div>
   {loading&&<p role="status" className="text-sm text-muted-foreground">Loading subscriptions…</p>}
   {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
   {landlord&&subscription&&!loading&&<Card><CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5"/>{subscription.companyName}</CardTitle><CardDescription>Current company subscription</CardDescription></CardHeader><CardContent className="space-y-4">
    <div className="flex flex-wrap items-center gap-2"><h3 className="text-xl font-semibold">{subscription.plan.charAt(0)+subscription.plan.slice(1).toLowerCase()}</h3><Badge variant={subscription.status==='ACTIVE'?'secondary':'destructive'}>{statusLabel(subscription)}</Badge><span className="text-sm text-muted-foreground">{subscription.trial?'30-day free trial':subscription.billingCycle==='ANNUAL'?'Yearly billing':'Monthly billing'}</span></div>
    <div className="grid gap-3 sm:grid-cols-2"><Usage label="Properties registered" used={subscription.currentProperties??0} limit={subscription.maxProperties}/><Usage label="Units registered" used={subscription.currentUnits??0} limit={subscription.maxUnits}/></div>
    <p className="text-sm">Subscription expiry: <strong>{subscription.endDate||'Not set'}</strong> · {subscription.daysRemaining??0} days remaining</p>
    {subscription.inGrace&&<p className="text-sm text-amber-500">Renew during your grace period, ending {subscription.graceEndDate}.</p>}
    {subscription.overCapacity&&<p className="text-sm text-amber-500">Your current portfolio exceeds this plan. Existing records are preserved, but additional registration is restricted.</p>}
    {subscription.status!=='ACTIVE'&&<p className="text-sm text-muted-foreground">New property and unit registration is restricted. Existing records remain available subject to account permissions.</p>}
    <p className="text-xs text-muted-foreground">Select the current plan below to renew. Early same-plan renewal extends the current expiry. Eligible mid-term upgrades retain the expiry and charge only the remaining price difference.</p>
   </CardContent></Card>}
   {admin&&!loading&&<Card><CardHeader><CardTitle>Companies</CardTitle><CardDescription>View current entitlements and configure Enterprise quotations.</CardDescription></CardHeader><CardContent className="space-y-3"><Input placeholder="Search company" value={search} onChange={e=>setSearch(e.target.value)}/>
    <RecordListTable records={companies.filter(c=>c.companyName?.toLowerCase().includes(search.toLowerCase()))} getKey={c=>c.companyId} columns={[
     {key:'name',header:'Company',render:c=>c.companyName},{key:'plan',header:'Plan',render:c=>c.plan},{key:'status',header:'Status',render:c=><Badge variant={c.status==='ACTIVE'?'secondary':'destructive'}>{statusLabel(c)}</Badge>},{key:'cycle',header:'Cycle',render:c=>c.trial?'Trial':c.billingCycle},{key:'properties',header:'Properties',render:c=>(c.currentProperties??0)+' / '+c.maxProperties},{key:'units',header:'Units',render:c=>(c.currentUnits??0)+' / '+c.maxUnits},{key:'expiry',header:'Expiry',render:c=>c.endDate||'—'}
    ]} actions={c=>[{label:'Configure Enterprise quotation',onSelect:()=>void openQuote(c)},{label:'View subscription invoices',onSelect:()=>setHistoryCompany(c)}]}/></CardContent></Card>}
   <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-semibold">{admin?'Subscription catalogue':'Choose your plan'}</h3><p className="text-sm text-muted-foreground">All plans include core property management. No percentage of rental income.</p></div><div className="flex rounded-md border p-1 gap-1"><Button size="sm" variant={cycle==='MONTHLY'?'default':'ghost'} onClick={()=>setCycle('MONTHLY')}>Monthly</Button><Button size="sm" variant={cycle==='ANNUAL'?'default':'ghost'} onClick={()=>setCycle('ANNUAL')}>Yearly · Save 5%</Button></div></div>
   {landlord&&<div className="max-w-sm space-y-1"><Label htmlFor="promotion-code">Promotion code (optional)</Label><Input id="promotion-code" placeholder="Enter promotion code" maxLength={30} value={promotionCode} onChange={e=>setPromotionCode(e.target.value.toUpperCase())}/><p className="text-xs text-muted-foreground">Valid codes apply to eligible new paid terms. Review the final server quotation before payment.</p></div>}
   <div className="grid gap-4 lg:grid-cols-3">{plans.map(p=>{
    const isEnterprise=p.id==='ENTERPRISE',amount=priceForCycle(isEnterprise&&quote?quote:p,cycle),monthly=isEnterprise&&quote?quote.monthlyPrice:p.monthlyPrice;
    const cap=isEnterprise&&quote?quote:p;
    const canPay=landlord&&!paymentBlocked&&!!subscription&&subscription.status!=='SUSPENDED'&&(subscription.trial||subscription.complimentary||subscription.plan===p.id||subscription.status==='EXPIRED'||subscription.inGrace||(cycle===subscription.billingCycle&&['BASIC','PREMIUM','ENTERPRISE'].indexOf(p.id)>['BASIC','PREMIUM','ENTERPRISE'].indexOf(subscription.plan)))&&amount!=null&&Number.isSafeInteger(amount)&&amount>0&&cap.maxProperties!=null&&cap.maxUnits!=null&&(subscription.currentProperties??0)<=cap.maxProperties&&(subscription.currentUnits??0)<=cap.maxUnits;
    const select=async()=>{if(!canPay||busy)return;setBusy(true);try{const q=await subscriptionPayments.quote(p.id,cycle,promotionCode);setCheckout({plan:q.plan,cycle:q.billingCycle,price:q.amountDue,properties:q.maxProperties,units:q.maxUnits,prorated:q.prorated,unusedCredit:q.unusedCredit,targetRemaining:q.targetRemaining,paidThrough:q.paidThrough,sourceInvoiceId:q.sourceInvoiceId,quotedOn:q.quotedOn,promotionCode:q.promotionCode,promotionPercent:q.promotionPercent,promotionDiscount:q.promotionDiscount});}catch{setFeedback({kind:'warning',title:'Upgrade quotation unavailable',message:'Your plan, paid term or promotion could not be quoted.',guidance:'Check the promotion code and eligible plan, or clear the code. Mid-term upgrades must keep the existing billing cycle.'});}finally{setBusy(false);}};
    return <Card key={p.id} className={subscription?.plan===p.id?'border-primary':''}><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>{p.name}</CardTitle>{subscription?.plan===p.id&&<Badge>Current plan</Badge>}</div><CardDescription>{p.id==='BASIC'?'For individual landlords':p.id==='PREMIUM'?'For growing portfolios':'Tailored to larger portfolios'}</CardDescription></CardHeader><CardContent className="space-y-4">
     <div><div className="text-2xl font-semibold">{amount==null?'Custom pricing':kes(amount)}</div><p className="text-sm text-muted-foreground">{amount==null?'Contact your administrator':cycle==='ANNUAL'?'Per year':'Per month'}</p>{cycle==='ANNUAL'&&amount!=null&&monthly!=null&&<p className="text-xs text-success">Save {kes(Math.round((monthly*12-amount)*100)/100)} yearly</p>}</div>
     <div className="space-y-2 text-sm">{[cap.maxProperties==null?'Custom property capacity':cap.maxProperties+' '+(cap.maxProperties===1?'property':'properties'),cap.maxUnits==null?'Custom unit capacity':cap.maxUnits+' units',...coreFeatures].map(feature=><div key={feature} className="flex gap-2 items-start"><Check className="h-4 w-4 shrink-0 text-success"/><span>{feature}</span></div>)}{([{name:'Secure messaging',enabled:p.secureMessaging},{name:'Reminders',enabled:p.reminders},{name:'Financial reports',enabled:p.financialReports}]).map(feature=><div key={feature.name} className={'flex gap-2 items-start '+(!feature.enabled?'text-muted-foreground':'')}>{feature.enabled?<Check className="h-4 w-4 shrink-0 text-success"/>:<Lock className="h-4 w-4 shrink-0"/>}<span>{feature.name}{!feature.enabled?' · Premium / Enterprise only':''}</span></div>)}</div>
     {admin&&!isEnterprise?<Button className="w-full" variant="outline" disabled={busy} onClick={()=>{setPricePlan(p);setPrice(String(p.monthlyPrice??''));}}>Edit monthly price</Button>:<Button className="w-full" variant="outline" disabled={!canPay||busy} onClick={()=>void select()}>{paymentBlocked?'Payment pending':!canPay?(isEnterprise?'Custom quotation':'Not available for this portfolio'):!paymentEnabled?'View quotation':subscription?.plan===p.id?'Renew plan':'Select plan'}</Button>}
    </CardContent></Card>;
   })}</div></section>
   <p className="text-xs text-muted-foreground">Prices are future subscription quotations in KES. Annual billing includes a 5% discount. Standard plans have no setup fee. New companies receive a 30-day Basic trial, followed by a seven-day grace period. Subscription payments use a separate verified M-Pesa service when enabled. No card details are collected.</p>
   {landlord&&subscription&&<CompanySubscriptionPayment key={subscription.companyId} companyName={subscription.companyName} selection={checkout} onClose={()=>setCheckout(null)} onRefresh={()=>{setRevision(n=>n+1);void features.refresh();void queryClient.invalidateQueries({queryKey:['subscription-capacity']});}} onAvailability={(enabled,blocked)=>{setPaymentEnabled(enabled);setPaymentBlocked(blocked);}}/>}
  </div>}
  <AdminSubscriptionInvoices company={historyCompany} onClose={()=>setHistoryCompany(null)}/>
  <Dialog open={!!pricePlan} onOpenChange={v=>{if(!v&&!busy)setPricePlan(null);}}><DialogContent><DialogHeader><DialogTitle>Edit {pricePlan?.name} price</DialogTitle><DialogDescription>Future monthly quotation in KES. Existing payments remain unchanged.</DialogDescription></DialogHeader><Label htmlFor="monthly-price">Monthly price (KES)</Label><Input id="monthly-price" type="number" min="0.01" step="0.01" value={price} disabled={busy} onChange={e=>setPrice(e.target.value)}/><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setPricePlan(null)}>Cancel</Button><Button disabled={busy||!Number.isFinite(Number(price))||Number(price)<=0} onClick={()=>void savePrice()}>Save price</Button></DialogFooter></DialogContent></Dialog>
  <Dialog open={!!quoteCompany} onOpenChange={v=>{if(!v&&!busy)setQuoteCompany(null);}}><DialogContent><DialogHeader><DialogTitle>Enterprise quotation</DialogTitle><DialogDescription>{quoteCompany?.companyName} · Configure proposed capacity and pricing. This does not activate a subscription.</DialogDescription></DialogHeader><div className="space-y-3"><Label htmlFor="q-properties">Property limit</Label><Input id="q-properties" type="number" min={1} step={1} value={qProperties} disabled={busy} onChange={e=>setQProperties(e.target.value)}/><Label htmlFor="q-units">Unit limit</Label><Input id="q-units" type="number" min={1} step={1} value={qUnits} disabled={busy} onChange={e=>setQUnits(e.target.value)}/><Label htmlFor="q-price">Monthly price (KES)</Label><Input id="q-price" type="number" min="0.01" step="0.01" value={qPrice} disabled={busy} onChange={e=>setQPrice(e.target.value)}/></div><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setQuoteCompany(null)}>Cancel</Button><Button disabled={busy||!validQuote} onClick={()=>void saveQuote()}>Save quotation</Button></DialogFooter></DialogContent></Dialog>
  <OperationFeedbackDialog feedback={feedback} onClose={()=>setFeedback(null)}/>
 </DashboardLayout>;
}

import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import {TenantStatementPanel} from '@/components/billing/TenantStatementPanel';
import {TenantDepositStatement} from '@/components/billing/TenantDepositStatement';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
import {toast} from 'sonner';

type Bill={id:number;invoiceNumber:string;type:string;status:string;balance:number;amount:number};
const money=(v:number)=>new Intl.NumberFormat('en-KE',{style:'currency',currency:'KES'}).format(v);
export function SettlementAccount({tenantId}:{tenantId?:number}){
 const {user}=useAuth();
 const bills=useQuery({queryKey:['settlement-invoices',user?.id],queryFn:()=>apiRequest<null,Bill[]>({path:'/api/billing/invoice/my',method:'GET'}),enabled:!!user?.id,retry:false});
 const [selected,setSelected]=useState<number|null>(null);
 const [amount,setAmount]=useState('');
 const [phone,setPhone]=useState('');
 const [checkout,setCheckout]=useState('');
 const [busy,setBusy]=useState(false);
 const bill=bills.data?.find(i=>i.id===selected);
 async function pay(){
  if(!bill||busy||!Number.isInteger(Number(amount))||Number(amount)<=0||Number(amount)>bill.balance||!phone.trim())return;
  setBusy(true);
  try{const q=new URLSearchParams({invoiceId:String(bill.id),amount,phone:phone.trim()});const r=await apiRequest<null,{checkoutRequestId:string}>({path:'/api/billing/pay/mpesa?'+q,method:'POST',retry:false});setCheckout(r.checkoutRequestId);toast.success('STK request sent. Confirm on your phone. Payment is not yet confirmed.');}
  catch(e){toast.error(e instanceof Error?e.message:'Payment request failed');}finally{setBusy(false);}
 }
 async function check(){
  if(!checkout||busy)return;setBusy(true);
  try{const r=await apiRequest<null,{status:string}>({path:'/api/billing/payment/status/'+encodeURIComponent(checkout),method:'GET'});toast.info('Payment status: '+r.status);if(r.status.toLowerCase()!=='pending'){setCheckout('');setSelected(null);await bills.refetch();}}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to verify payment');}finally{setBusy(false);}
 }
 return <div className="space-y-4">
  <Card><CardHeader><CardTitle>Final invoices</CardTitle></CardHeader><CardContent className="space-y-3">
   <p className="text-sm text-muted-foreground">Your tenancy has ended. Access is limited to statements, final invoices and deposit settlement. New advance payments are disabled.</p>
   <Button variant="outline" onClick={()=>void bills.refetch()}>Refresh invoices</Button>
   {bills.isError&&<p role="alert" className="text-destructive text-sm">Unable to load invoices.</p>}
   {bills.data?.map(i=><div key={i.id} className="rounded-md border p-3 flex flex-wrap items-center justify-between gap-3"><div><strong>{i.invoiceNumber}</strong><p className="text-xs text-muted-foreground">{i.type} · {i.status}</p><p className="text-sm">Balance {money(i.balance)}</p></div>
    {i.balance>0&&!['PAID','CANCELLED'].includes(i.status.toUpperCase())&&<Button size="sm" disabled={!!checkout||busy} onClick={()=>{setSelected(i.id);setAmount(String(Math.floor(i.balance)));}}>Pay invoice</Button>}</div>)}
   {bills.data?.length===0&&<p className="text-sm text-muted-foreground">No invoices available.</p>}
   {bill&&!checkout&&<div className="space-y-2 rounded-md border p-3"><p className="font-medium">{bill.invoiceNumber}</p><Label>Amount (whole KES)</Label><Input type="number" min={1} max={bill.balance} step={1} value={amount} onChange={e=>setAmount(e.target.value)}/><Label>M-Pesa phone</Label><Input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="07XXXXXXXX"/><Button disabled={busy||!phone.trim()||!Number.isInteger(Number(amount))||Number(amount)<=0||Number(amount)>bill.balance} onClick={()=>void pay()}>Send M-Pesa request</Button></div>}
   {checkout&&<div className="rounded-md border p-3 space-y-2"><p className="text-sm">Payment pending provider confirmation.</p><Button disabled={busy} onClick={()=>void check()}>Check payment status</Button></div>}
  </CardContent></Card>
  <TenantStatementPanel tenantId={tenantId}/><TenantDepositStatement/>
 </div>;
}

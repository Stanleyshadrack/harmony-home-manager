import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/api/https';
import { tokenService } from '@/services/tokenService';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Download, Eye, Loader2, RefreshCw, Search, SlidersHorizontal, CreditCard } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

type AdvanceRow = {
  id:number; tenantId:number; tenantName:string; propertyId:number|null;
  propertyName:string; receipt:string|null; checkoutRequestId:string;
  expectedAmount:number; settledAmount:number; remainingAmount:number;
  allocatedAmount:number; status:'SUCCESS'|'PENDING'|'FAILED';
  createdAt:string; settledAt:string|null;
};
type Summary = {totalReceived:number; unallocated:number; allocated:number;
  pending:number; failed:number; successful:number; unassigned:number};
type Page = {content:AdvanceRow[]; totalElements:number; totalPages:number; number:number};
type Allocation = {invoiceId:number;invoiceNumber:string;amount:number;allocatedAt:string};
type Detail = {payment:AdvanceRow;allocations:Allocation[]};
const cash = (value:number) => new Intl.NumberFormat('en-KE', {
  style:'currency', currency:'KES',
}).format(Number(value||0));
const date = (value:string|null) => value
  ? new Date(value).toLocaleString('en-KE', {dateStyle:'medium', timeStyle:'short'}) : '—';
const badge = (status:AdvanceRow['status']) => status === 'SUCCESS'
  ? 'Confirmed' : status === 'PENDING' ? 'Pending' : 'Failed';

export function AdvancePaymentsRegister() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [filtersOpen,setFiltersOpen] = useState(false);
  const activeFilters=Number(status!=='ALL')+Number(!!from)+Number(!!to);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<Page|null>(null);
  const [summary, setSummary] = useState<Summary|null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<number|null>(null);
  const [detail, setDetail] = useState<Detail|null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useMemo(() => {
    const q = new URLSearchParams({page:String(page),size:'20'});
    if (search) q.set('search',search);
    if (status !== 'ALL') q.set('status',status);
    if (from) q.set('from',from);
    if (to) q.set('to',to);
    return q;
  },[page,search,status,from,to]);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [next, totals] = await Promise.all([
        apiRequest<null,Page>({path:`/api/billing/advances?${query.toString()}`,method:'GET'}),
        apiRequest<null,Summary>({path:'/api/billing/advances/summary',method:'GET'}),
      ]);
      setData(next); setSummary(totals);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load advance payments');
      setData(null);
    } finally { setLoading(false); }
  },[query]);
  useEffect(() => { void load(); },[load]);

  useEffect(() => {
    if (selected == null) { setDetail(null); return; }
    let alive = true;
    setDetail(null);setDetailLoading(true);
    void apiRequest<null,Detail>({path:`/api/billing/advances/${selected}`,method:'GET'})
      .then(result => {if (alive) setDetail(result);})
      .catch(e => {if (alive) toast({title:'Unable to open payment', description:
        e instanceof Error?e.message:'Please try again',variant:'destructive'});})
      .finally(() => {if (alive) setDetailLoading(false);});
    return () => {alive = false;};
  },[selected,toast]);

  async function download() {
    setExporting(true);
    try {
      const token = tokenService.getAccessToken();
      if (!token) throw new Error('Sign in to export the register');
      const q = new URLSearchParams(query);
      q.delete('page');q.delete('size');
      const response = await fetch(`/api/billing/advances/export?${q.toString()}`,{
        headers:{Authorization:`Bearer ${token}`},
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message || 'Could not export advance payments');
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'tenant-advance-payments.csv';
      document.body.appendChild(link);link.click();link.remove();
      URL.revokeObjectURL(objectUrl);
      toast({title:'Advance payments exported'});
    } catch(e) {
      toast({title:'Export failed',description:e instanceof Error?e.message:'Try again',
        variant:'destructive'});
    } finally {setExporting(false);}
  }

  return <div className="min-w-0 space-y-4">
    <div>
      <h2 className="text-xl font-semibold">Advance payments</h2>
      <p className="text-sm text-muted-foreground">
        {user?.role === 'super_admin'
          ? 'Tenant prepayments and credits requiring reconciliation.'
          : 'Track tenant prepayments and available credits.'}
      </p>
    </div>
    <div className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card divide-x divide-y sm:grid-cols-4 sm:divide-y-0">
      {([
        ['Confirmed funds', summary?.totalReceived],
        ['Available credit',summary?.unallocated],
        ['Applied to invoices',summary?.allocated],
        ['Pending requests',summary?.pending],
      ] as const).map(([name,value]) => <div key={name} className="min-w-0 p-3 sm:p-4">
          <p className="text-xs text-muted-foreground">{name}</p>
          <p className="mt-1 break-words text-base font-semibold tabular-nums sm:text-lg">
            {name === 'Pending requests' ? String(value??'—') : value == null?'—':cash(value)}
          </p>
      </div>)}
    </div>
    {user?.role === 'super_admin' && summary && summary.unassigned > 0 &&
      <p role="status" className="rounded-md border p-3 text-sm">
        {summary.unassigned} unassigned payment record(s) need review. Unassigned credit
        is never allocated across landlords automatically.
      </p>}
    <section aria-label="Advance payment register" className="min-w-0 space-y-3 rounded-xl border bg-card p-3 sm:p-4">
      <form onSubmit={e=>{e.preventDefault();setPage(0);setSearch(searchText.trim());}} className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 basis-full gap-2 sm:basis-56">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/>
            <Input aria-label="Search tenant or M-Pesa receipt" className="pl-9" value={searchText}
              onChange={e=>setSearchText(e.target.value)} placeholder="Tenant name or receipt"/>
          </div>
          <Button type="submit" variant="secondary" className="shrink-0">Search</Button>
        </div>
        <Button type="button" variant={activeFilters?'secondary':'outline'} aria-expanded={filtersOpen} aria-controls="advance-filters" onClick={()=>setFiltersOpen(v=>!v)}>
          <SlidersHorizontal className="h-4 w-4"/> Filters{activeFilters?' ('+activeFilters+')':''}
        </Button>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label="Refresh payments" title="Refresh payments" onClick={()=>void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading?'animate-spin':''}`}/>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={()=>void download()} disabled={exporting||loading}>
            {exporting?<Loader2 className="h-4 w-4 animate-spin"/>:<Download className="h-4 w-4"/>} Export CSV
          </Button>
        </div>
      </form>
      {filtersOpen&&<div id="advance-filters" className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-3">
        <div className="min-w-0 space-y-1"><label htmlFor="advance-status" className="text-xs font-medium">Status</label>
          <Select value={status} onValueChange={v=>{setStatus(v);setPage(0);}}>
            <SelectTrigger id="advance-status"><SelectValue/></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All statuses</SelectItem><SelectItem value="SUCCESS">Confirmed</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem><SelectItem value="FAILED">Failed</SelectItem>
            </SelectContent>
          </Select></div>
        <div className="min-w-0 space-y-1"><label htmlFor="advance-from" className="text-xs font-medium">From</label><Input id="advance-from" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}}/></div>
        <div className="min-w-0 space-y-1"><label htmlFor="advance-to" className="text-xs font-medium">To</label><Input id="advance-to" type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(0);}}/></div>
        <div className="sm:col-span-3 flex justify-end"><Button type="button" size="sm" variant="ghost" onClick={()=>{setStatus('ALL');setFrom('');setTo('');setPage(0);}}>Clear filters</Button></div>
      </div>}
      <p role="status" className="text-xs text-muted-foreground">{loading?'Loading payments…':error?'Unable to load payments':data?data.totalElements+' payment'+(data.totalElements===1?'':'s'):'No results available'}{activeFilters>0?' · '+activeFilters+' active filter'+(activeFilters===1?'':'s'):''}</p>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {!loading&&!error&&data?.content.length===0?<div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center">
        <CreditCard className="h-8 w-8 text-muted-foreground"/><p className="font-medium">No advance payments</p><p className="text-sm text-muted-foreground">{search||activeFilters?'Try clearing your search or filters.':'Tenant prepayments will appear here once recorded.'}</p>
      </div>:<>
      {data&&data.content.length>0&&<><div className="hidden min-w-0 overflow-x-auto rounded-lg border xl:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/40"><tr>{['Date / receipt','Tenant / property','Received','Allocated','Available','Status',''].map((h,i)=><th key={i} scope="col" className="px-3 py-2.5 text-left text-xs font-medium">{h}</th>)}</tr></thead>
          <tbody>{data.content.map(row=><tr className="border-t" key={row.id}>
            <td className="p-3"><p>{date(row.settledAt||row.createdAt)}</p><p className="break-all text-xs text-muted-foreground">{row.receipt||'Awaiting confirmation'}</p></td>
            <td className="p-3"><p className="font-medium">{row.tenantName}</p><p className="text-xs text-muted-foreground">{row.propertyName} · #{row.tenantId}</p></td>
            <td className="p-3 tabular-nums">{cash(row.settledAmount)}</td><td className="p-3 tabular-nums">{cash(row.allocatedAmount)}</td><td className="p-3 font-medium tabular-nums">{cash(row.remainingAmount)}</td>
            <td className="p-3"><Badge variant={row.status==='FAILED'?'destructive':'secondary'}>{badge(row.status)}</Badge></td>
            <td className="p-2"><Button variant="ghost" size="icon" aria-label={'View payment for '+row.tenantName} title="View payment" onClick={()=>setSelected(row.id)}><Eye className="h-4 w-4"/></Button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="grid gap-2 xl:hidden">{data.content.map(row=><div key={row.id} className="min-w-0 space-y-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-medium">{row.tenantName}</p><p className="break-words text-xs text-muted-foreground">{row.propertyName} · #{row.tenantId}</p></div><Badge variant={row.status==='FAILED'?'destructive':'secondary'}>{badge(row.status)}</Badge></div>
        <div className="grid grid-cols-3 gap-2 text-xs">{[['Received',row.settledAmount],['Allocated',row.allocatedAmount],['Available',row.remainingAmount]].map(([label,value])=><div key={label} className="min-w-0"><p className="text-muted-foreground">{label}</p><p className="break-words font-medium tabular-nums">{cash(Number(value))}</p></div>)}</div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"><div className="min-w-0 flex-1 break-words text-xs text-muted-foreground">{date(row.settledAt||row.createdAt)}<br/>{row.receipt||'Awaiting confirmation'}</div><Button variant="outline" size="sm" onClick={()=>setSelected(row.id)}><Eye className="h-4 w-4"/> View</Button></div>
      </div>)}</div></>}
      </>}
      {data&&data.totalPages>1&&<div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-xs text-muted-foreground">Page {page+1} of {data.totalPages}</span>
        <Button variant="outline" size="sm" disabled={loading||page===0} onClick={()=>setPage(x=>x-1)}>Previous</Button>
        <Button variant="outline" size="sm" disabled={loading||page+1>=data.totalPages} onClick={()=>setPage(x=>x+1)}>Next</Button>
      </div>}
    </section>
    <Dialog open={selected!=null} onOpenChange={open=>{if(!open)setSelected(null);}}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Advance payment details</DialogTitle>
          <DialogDescription>Trace a confirmed M-Pesa receipt to invoice allocations.</DialogDescription>
        </DialogHeader>
        {detailLoading && <div className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin"/>Loading…</div>}
        {detail && <div className="space-y-4 text-sm">
          <dl className="grid grid-cols-2 gap-3">
            {([
              ['Tenant',detail.payment.tenantName],
              ['Property',detail.payment.propertyName],
              ['M-Pesa receipt',detail.payment.receipt||'Not confirmed'],
              ['Checkout request',detail.payment.checkoutRequestId],
              ['Expected amount',cash(detail.payment.expectedAmount)],
              ['Received',cash(detail.payment.settledAmount)],
              ['Applied',cash(detail.payment.allocatedAmount)],
              ['Available credit',cash(detail.payment.remainingAmount)],
              ['Status',badge(detail.payment.status)],
              ['Created',date(detail.payment.createdAt)],
            ] as const).map(([label,value])=><div key={label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-all font-medium">{value}</dd>
            </div>)}
          </dl>
          <h3 className="font-semibold">Invoice allocations</h3>
          {detail.allocations.length===0
            ? <p className="text-muted-foreground">No funds have been applied to an invoice yet.</p>
            : <div className="space-y-2">{detail.allocations.map(a=>
                <div className="flex justify-between gap-3 rounded-md border p-3" key={a.invoiceId}>
                  <div><p>{a.invoiceNumber}</p><p className="text-xs text-muted-foreground">{date(a.allocatedAt)}</p></div>
                  <p className="font-medium">{cash(a.amount)}</p>
                </div>)}</div>}
        </div>}
      </DialogContent>
    </Dialog>
  </div>;
}

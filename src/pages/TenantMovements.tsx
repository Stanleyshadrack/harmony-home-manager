import {useState,useEffect} from 'react';
import {useParams,Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {DashboardLayout} from '@/components/layout/DashboardLayout';
import {useAuth} from '@/contexts/AuthContext';
import {tenantMovements,type Kind,type MovementView,type Workspace,type Decision} from '@/lib/tenantMovements';
import {TenantMoveInClearancePanel} from '@/components/tenants/TenantMoveInClearancePanel';
import {SettlementAccount} from '@/components/tenants/SettlementAccount';
import {MovementExtras} from '@/components/tenants/MovementExtras';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Checkbox} from '@/components/ui/checkbox';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {toast} from 'sonner';

const titles:Record<string,string>={'move-in':'Move-in','move-out':'Move-out',transfers:'Transfers',renewals:'Lease Renewals',inspections:'Inspections',history:'Movement History'};
const kinds:Record<string,Kind>={'move-out':'MOVE_OUT',transfers:'TRANSFER',renewals:'RENEWAL'};
const kindLabel:Record<Kind,string>={MOVE_OUT:'Move-out',TRANSFER:'Transfer',RENEWAL:'Lease renewal'};
const label=(s:string)=>s.replaceAll('_',' ').toLowerCase().replace(/^./,x=>x.toUpperCase());
const money=(v:number)=>new Intl.NumberFormat('en-KE',{style:'currency',currency:'KES'}).format(v);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const descriptions:Record<string,string>={'move-in':'Review the existing lease, initial payments and approved opening reading before confirming possession.','move-out':'Give notice, inspect the unit, confirm final water and keys, then settle the tenancy.','transfers':'Preserve the tenant account and close the old lease before clearing the new unit. Transfers currently use month-boundary dates.','renewals':'Extend an existing lease with signed agreement evidence. Rent and deposit remain unchanged.','inspections':'Record unit condition and evidence for approved departure or transfer requests.','history':'Lease history, movement decisions and financial closure.'};
function RequestDialog({data,kind,open,onClose,onSaved}:{data:Workspace;kind:Kind;open:boolean;onClose:()=>void;onSaved:()=>Promise<unknown>}){
 const [leaseId,setLeaseId]=useState('');const [date,setDate]=useState('');const [end,setEnd]=useState('');const [destination,setDestination]=useState('');const [reason,setReason]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{if(open){setLeaseId('');setDate('');setEnd('');setDestination('');setReason('');}},[open,kind]);
 const eligible=data.leases.filter(l=>l.status==='ACTIVE'&&l.occupancy==='OCCUPIED'&&!data.movements.some(v=>v.movement.tenantId===l.tenantId&&!['COMPLETED','CANCELLED'].includes(v.movement.status)));
 const l=eligible.find(x=>String(x.leaseId)===leaseId);
 const valid=!!l&&date!==''&&reason.trim()!==''&&(kind!=='TRANSFER'||(!!destination&&date.endsWith('-01')&&end>=date))&&(kind!=='RENEWAL'||(!!l.end&&end>l.end&&date<=l.end));
 async function submit(){
  if(!valid||busy||!l)return;setBusy(true);
  try{await tenantMovements.request({leaseId:l.leaseId,kind,requestedDate:date,destinationUnitId:kind==='TRANSFER'?Number(destination):undefined,proposedLeaseEnd:kind!=='MOVE_OUT'?end:undefined,reason:reason.trim()});toast.success('Movement request recorded');onClose();await onSaved();}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to submit movement');}finally{setBusy(false);}
 }
 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy)onClose();}}><DialogContent className="max-h-[85dvh] overflow-y-auto w-[calc(100%-2rem)]"><DialogHeader><DialogTitle>Request {kindLabel[kind].toLowerCase()}</DialogTitle><DialogDescription>The existing lease and unit remain unchanged until an authorized decision.</DialogDescription></DialogHeader>
 <Label>Occupied lease</Label><Select value={leaseId} onValueChange={setLeaseId}><SelectTrigger><SelectValue placeholder="Choose lease"/></SelectTrigger><SelectContent>{eligible.map(x=><SelectItem key={x.leaseId} value={String(x.leaseId)}>{x.tenant} · {x.property} / {x.unit}</SelectItem>)}</SelectContent></Select>
 {!eligible.length&&<p className="text-sm text-muted-foreground">No eligible occupied lease without an open movement.</p>}
 <Label>{kind==='RENEWAL'?'Review / effective date':'Requested departure date'}</Label><Input type="date" min={today()} value={date} onChange={e=>setDate(e.target.value)}/>
 {kind==='TRANSFER'&&<><Label>Destination unit</Label><Select value={destination} onValueChange={setDestination}><SelectTrigger><SelectValue placeholder="Choose vacant unit"/></SelectTrigger><SelectContent>{data.destinations.filter(u=>u.id!==l?.unitId).map(u=><SelectItem key={u.id} value={String(u.id)}>{u.property} / {u.unit} · {money(u.rent)}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">First day of a month only. Destination is rechecked at handover; request does not reserve it.</p></>}
 {kind!=='MOVE_OUT'&&<><Label>Proposed lease end</Label><Input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></>}
 <Label>Reason / notice details</Label><Textarea maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/>
 <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy||!valid} onClick={()=>void submit()}>{busy?'Submitting…':'Submit request'}</Button></DialogFooter></DialogContent></Dialog>;
}
const actionTitle:Record<string,string>={APPROVE:'Approve request',INSPECT:'Record inspection',HANDOVER:'Confirm physical handover',CLOSE:'Close tenancy',RENEW:'Confirm unchanged-terms renewal',FINISH_TRANSFER:'Complete transfer',CANCEL:'Cancel request'};
const actionHelp:Record<string,string>={APPROVE:'Verify the notice or signed agreement and date. Approval does not release the unit.',INSPECT:'Record condition, damage, maintenance and a reference to retained inspection evidence.',HANDOVER:'Final water approval and keys returned are required. Confirm final rent and financial review. No automatic deposit deduction or rent proration.',CLOSE:'All invoices, deposits, advance credit and pending payments must be resolved. This archives the tenancy and disables login.',RENEW:'Confirm signed extension with unchanged rent and deposit. The previous end date is retained in history.',FINISH_TRANSFER:'Complete the destination move-in clearance first. The original account remains active.',CANCEL:'Record why the movement is being cancelled.'};
export default function TenantMovements(){
 const {section='history'}=useParams();const {user}=useAuth();
 const data=useQuery({queryKey:['tenant-movements',user?.id],queryFn:tenantMovements.workspace,enabled:!!user?.id,retry:false});
 const [requestOpen,setRequestOpen]=useState(false);const [search,setSearch]=useState('');const [selectedLease,setSelectedLease]=useState('');
 const [decision,setDecision]=useState<{view:MovementView;action:string}|null>(null);
 const [notes,setNotes]=useState('');const [evidence,setEvidence]=useState('');const [keys,setKeys]=useState(false);const [busy,setBusy]=useState(false);
 useEffect(()=>{setDecision(null);setRequestOpen(false);setSearch('');setSelectedLease('');},[section,user?.id]);
 const ws=data.data;const kind=kinds[section];const tenant=user?.role==='tenant';
 const rows=(ws?.movements??[]).filter(v=>(section==='history'||(section==='inspections'&&v.movement.kind!=='RENEWAL'&&['APPROVED','INSPECTED'].includes(v.movement.status))||v.movement.kind===kind)&&[v.tenant,v.source,v.destination??'',v.movement.status].some(x=>x.toLowerCase().includes(search.toLowerCase())));
 const moveIn=(ws?.leases??[]).filter(l=>['ACTIVE','PENDING'].includes(l.status)&&!l.actualMoveOut);
 const chosen=moveIn.find(l=>String(l.leaseId)===selectedLease);
 const title=titles[section]??titles.history;
 function open(v:MovementView,action:string){setDecision({view:v,action});setNotes('');setEvidence('');setKeys(false);}
 const evidenceNeeded=decision?.action==='APPROVE'||decision?.action==='INSPECT';
 const notesNeeded=decision?.action!=='APPROVE'&&decision?.action!=='FINISH_TRANSFER';
 async function submit(){
  if(!decision||busy)return;setBusy(true);
  try{const body:Decision={action:decision.action,notes:notes.trim(),evidenceReference:evidence.trim(),keysReturned:keys};await tenantMovements.decide(decision.view.movement.id,body);toast.success('Movement updated');setDecision(null);await data.refetch();}
  catch(e){toast.error(e instanceof Error?e.message:'Movement update failed');}finally{setBusy(false);}
 }
 return <DashboardLayout title={title} breadcrumbs={[{label:'Movements',href:'/movements/history'},{label:title}]}>
 <div className="space-y-5 min-w-0">
  <div className="flex flex-wrap justify-between items-start gap-3"><div><h1 className="text-xl font-semibold">{title}</h1><p className="text-sm text-muted-foreground">{descriptions[section]}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>void data.refetch()}>Refresh</Button>{kind&&ws&&!ws.settlementOnly&&(ws.manager||tenant)&&<Button onClick={()=>setRequestOpen(true)}>New request</Button>}</div></div>
  {data.isLoading&&<p role="status">Loading movements…</p>}{data.isError&&<p role="alert" className="text-sm text-destructive">{data.error instanceof Error?data.error.message:'Unable to load movements'}</p>}
  {ws&&<>
   {ws.settlementOnly&&tenant&&<SettlementAccount tenantId={ws.leases[0]?.tenantId??ws.movements[0]?.movement.tenantId}/>}
   {section==='move-in'?<Card><CardHeader><CardTitle>Move-in clearance</CardTitle></CardHeader><CardContent className="space-y-3">
    <Select value={selectedLease} onValueChange={setSelectedLease}><SelectTrigger><SelectValue placeholder="Select tenant and lease"/></SelectTrigger><SelectContent>{moveIn.map(l=><SelectItem key={l.leaseId} value={String(l.leaseId)}>{l.tenant} · {l.property} / {l.unit}</SelectItem>)}</SelectContent></Select>
    {chosen&&<TenantMoveInClearancePanel key={chosen.leaseId} tenantId={chosen.tenantId} tenantView={tenant}/>}
    {!moveIn.length&&<p className="text-sm text-muted-foreground">No pending or active leases in your scope.</p>}
   </CardContent></Card>:<>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[['Requested',rows.filter(v=>v.movement.status==='REQUESTED').length],['Approved / inspected',rows.filter(v=>['APPROVED','INSPECTED'].includes(v.movement.status)).length],['Handover / settlement',rows.filter(v=>['VACATED','AWAITING_MOVE_IN'].includes(v.movement.status)).length],['Completed',rows.filter(v=>v.movement.status==='COMPLETED').length]].map(([k,v])=><Card key={k}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{k}</p><p className="text-2xl font-semibold">{v}</p></CardContent></Card>)}</div>
    <Input placeholder="Search tenant, unit or status" value={search} onChange={e=>setSearch(e.target.value)}/>
    {rows.map(v=>{const m=v.movement;const s=v.settlement;return <Card key={m.id}><CardHeader><div className="flex flex-wrap items-start justify-between gap-2"><div><CardTitle className="text-base">{v.tenant} · {kindLabel[m.kind]}</CardTitle><p className="text-sm text-muted-foreground">{v.source}{v.destination?' → '+v.destination:''} · {m.requestedDate}</p></div><Badge variant="outline">{label(m.status)}</Badge></div></CardHeader>
    <CardContent className="space-y-3 text-sm"><p>{m.reason}</p>{m.proposedLeaseEnd&&<p>Proposed lease end: {m.proposedLeaseEnd}</p>}{m.agreementReference&&<p>Agreement / notice reference: {m.agreementReference}</p>}{m.inspectionNotes&&<div className="rounded-md border p-3"><strong>Inspection</strong><p className="whitespace-pre-wrap break-words">{m.inspectionNotes}</p><p className="break-all text-muted-foreground">Evidence: {m.inspectionEvidence}</p></div>}
     {s&&m.kind!=='RENEWAL'&&<div className="rounded-md border p-3 space-y-2"><h3 className="font-semibold">Live settlement summary</h3><div className="grid grid-cols-2 md:grid-cols-4 gap-2">{[['Invoice balances',s.outstanding],['Deposit held',s.depositHeld],['Advance credit',s.advanceCredit],['Legacy balance',s.legacyBalance]].map(([k,n])=><div key={k}><p className="text-xs text-muted-foreground">{k}</p><strong>{money(Number(n))}</strong></div>)}</div><p>Final water: {s.waterReady?'Ready / completed':'Awaiting approved closing reading'}</p>{s.pendingPayments&&<p className="text-warning">Payment confirmation pending</p>}{s.depositRecordMissing&&<p className="text-warning">Deposit history requires reconciliation</p>}<p className="text-xs text-muted-foreground">Amounts are posted ledger balances, not a new settlement charge. Final water is invoiced at handover. No automatic deposit offset or refund.</p></div>}
     <div className="flex flex-wrap gap-2">
     {v.manage&&m.status==='REQUESTED'&&<Button size="sm" onClick={()=>open(v,'APPROVE')}>Approve request</Button>}
     {(v.manage||v.inspect)&&['APPROVED','INSPECTED'].includes(m.status)&&m.kind!=='RENEWAL'&&<Button size="sm" variant="outline" onClick={()=>open(v,'INSPECT')}>{m.status==='INSPECTED'?'Update inspection':'Record inspection'}</Button>}
     {v.manage&&m.status==='INSPECTED'&&m.kind!=='RENEWAL'&&<><Button size="sm" asChild variant="outline"><Link to="/water-workflow">Water readings</Link></Button><Button size="sm" disabled={!s?.waterReady} onClick={()=>open(v,'HANDOVER')}>Confirm handover</Button></>}
     {v.manage&&m.kind==='MOVE_OUT'&&m.status==='VACATED'&&<><Button size="sm" asChild variant="outline"><Link to="/billing">Settle in Billing</Link></Button><Button size="sm" disabled={!s?.financiallyClear} onClick={()=>open(v,'CLOSE')}>Close tenancy</Button></>}
     {v.manage&&m.kind==='RENEWAL'&&m.status==='APPROVED'&&<Button size="sm" onClick={()=>open(v,'RENEW')}>Confirm renewal</Button>}
     {v.manage&&m.status==='AWAITING_MOVE_IN'&&<><Button asChild size="sm" variant="outline"><Link to="/movements/move-in">Destination move-in</Link></Button><Button size="sm" onClick={()=>open(v,'FINISH_TRANSFER')}>Complete transfer</Button></>}
     {((v.manage&&['REQUESTED','APPROVED','INSPECTED'].includes(m.status))||(tenant&&m.status==='REQUESTED'))&&<Button size="sm" variant="outline" onClick={()=>open(v,'CANCEL')}>Cancel</Button>}
     </div>
     <MovementExtras view={v} onSaved={data.refetch}/>
     {section==='history'&&<div className="space-y-2"><h3 className="font-semibold">Audit history</h3>{v.history.map((e,i)=><div key={i} className="border-l-2 pl-3"><p>{label(e.action)} · User #{e.actorId}</p><p className="text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleString()} {e.notes?' · '+e.notes:''}</p></div>)}</div>}
    </CardContent></Card>;})}
    {!rows.length&&<p className="rounded-md border p-4 text-sm text-muted-foreground">No matching movements.</p>}
    {section==='history'&&ws.leases.length>0&&<Card><CardHeader><CardTitle className="text-base">Lease history</CardTitle></CardHeader><CardContent className="space-y-2">{ws.leases.filter(l=>[l.tenant,l.property,l.unit].some(v=>v.toLowerCase().includes(search.toLowerCase()))).map(l=><div key={l.leaseId} className="rounded-md border p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{l.tenant} · {l.property} / {l.unit}</strong><Badge variant="outline">{label(l.status)}</Badge></div><p>Lease #{l.leaseId} · {l.start??'—'} to {l.end??'—'} · Rent {money(l.rent)}</p><p>Move-in: {l.clearedAt?new Date(l.clearedAt).toLocaleString():'Not recorded'} · Move-out: {l.actualMoveOut??'Not recorded'}</p></div>)}</CardContent></Card>}
   </>}
   {kind&&<RequestDialog data={ws} kind={kind} open={requestOpen} onClose={()=>setRequestOpen(false)} onSaved={data.refetch}/>}
  </>}
  <Dialog open={!!decision} onOpenChange={v=>{if(!v&&!busy)setDecision(null);}}><DialogContent className="max-h-[85dvh] overflow-y-auto w-[calc(100%-2rem)]"><DialogHeader><DialogTitle>{decision?actionTitle[decision.action]:''}</DialogTitle><DialogDescription>{decision?actionHelp[decision.action]:''}</DialogDescription></DialogHeader>
   {evidenceNeeded&&<><Label>{decision?.action==='INSPECT'?'Evidence reference':'Reviewed notice / signed agreement reference'}</Label><Input maxLength={500} value={evidence} onChange={e=>setEvidence(e.target.value)}/></>}
   {notesNeeded&&<><Label>{decision?.action==='HANDOVER'?'Final rent / financial reconciliation reference':'Notes / confirmation'}</Label><Textarea maxLength={decision?.action==='INSPECT'?2000:1000} value={notes} onChange={e=>setNotes(e.target.value)}/></>}
   {decision?.action==='HANDOVER'&&<label className="flex items-center gap-2 text-sm"><Checkbox checked={keys} onCheckedChange={v=>setKeys(v===true)}/> Keys returned and unit physically vacated</label>}
   <DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setDecision(null)}>Cancel</Button><Button disabled={busy||!decision||(evidenceNeeded&&!evidence.trim())||(notesNeeded&&!notes.trim())||(decision?.action==='HANDOVER'&&!keys)} onClick={()=>void submit()}>{busy?'Processing…':'Confirm'}</Button></DialogFooter>
  </DialogContent></Dialog>
 </div></DashboardLayout>;
}

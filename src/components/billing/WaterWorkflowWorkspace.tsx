"use client";
import {useEffect,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {waterWorkflow,type Decision,type MeterRow,type WaterGrant,type ReviewRow} from '@/lib/waterWorkflow';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card,CardContent,CardHeader,CardTitle} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Checkbox} from '@/components/ui/checkbox';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Textarea} from '@/components/ui/textarea';
import {Droplets,ClipboardCheck,RefreshCw,Settings2,AlertTriangle,Loader2} from 'lucide-react';
import {toast} from 'sonner';
import {SpecialWaterReadingDialog} from '@/components/billing/SpecialWaterReadingDialog';
const money=(value:number)=>new Intl.NumberFormat('en-KE',{style:'currency',currency:'KES'}).format(value);
const number=(value:number)=>new Intl.NumberFormat('en-KE',{maximumFractionDigits:4}).format(value);
const statusText:Record<string,string>={PENDING:'Awaiting landlord approval',PENDING_VALIDATION:'Awaiting landlord approval',PENDING_APPROVAL:'Awaiting landlord approval',APPROVED:'Finally approved',REJECTED:'Returned for correction',RETURNED_FOR_CORRECTION:'Returned for correction',BILLED:'Billed',SUBMITTED:'Submitted',MISSING:'Awaiting current reading',RETURNED:'Returned'};
function status(r:ReviewRow){return r.billed?'BILLED':r.reading.workflowStatus??r.reading.status;}
const editable=(m:MeterRow)=>m.captureOpen===true&&m.rate!=null&&(m.state==='MISSING'||(m.state==='RETURNED'&&m.returnedId!==null));
function valid(raw:string|undefined,baseline:number){return !!raw?.trim()&&Number.isFinite(Number(raw))&&Number(raw)>=baseline;}

export function WaterWorkflowWorkspace(){
 const {user}=useAuth();
 const [propertyId,setPropertyId]=useState<number|null>(null);
 const scopes=useQuery({queryKey:['water-workflow-properties',user?.id],queryFn:waterWorkflow.properties,enabled:!!user?.id,retry:false});
 const property=scopes.data?.find(p=>p.id===propertyId);
 useEffect(()=>{if(scopes.data&&!scopes.data.some(p=>p.id===propertyId))setPropertyId(scopes.data[0]?.id??null);},[scopes.data,propertyId]);
 const workspace=useQuery({queryKey:['water-workflow',user?.id,propertyId],queryFn:()=>waterWorkflow.workspace(propertyId!),enabled:!!user?.id&&!!property,retry:false});
 const data=workspace.data;
 const [tab,setTab]=useState<'capture'|'review'|'history'>('capture');
 const [search,setSearch]=useState('');
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const [selected,setSelected]=useState<number[]>([]);
 const [busy,setBusy]=useState(false);
 const [confirmation,setConfirmation]=useState<{action:Decision;ids:number[]}|null>(null);
 const [reason,setReason]=useState('');
 const [settings,setSettings]=useState(false);
 const [specialOpen,setSpecialOpen]=useState(false);
 const [ownerTarget,setOwnerTarget]=useState<number|null>(null);
 const [ownerNote,setOwnerNote]=useState('');
 const [tariffPeriod,setTariffPeriod]=useState('');
 const [rate,setRate]=useState('');
 const [readingDay,setReadingDay]=useState('');
 const [earlyMeter,setEarlyMeter]=useState('');
 const [earlyReason,setEarlyReason]=useState('');
 const inputRefs=useRef<Record<number,HTMLInputElement|null>>({});
 const scope=data?.scope;
 const draftKey=(m:MeterRow)=>`${user?.id}:${propertyId}:${data?.period}:${m.meterId}:${m.returnedId??'new'}`;
 useEffect(()=>{setDrafts({});setSelected([]);setConfirmation(null);setSettings(false);setSpecialOpen(false);setOwnerTarget(null);setOwnerNote('');},[user?.id]);
 useEffect(()=>{setSelected([]);setSearch('');setConfirmation(null);setSettings(false);setSpecialOpen(false);setOwnerTarget(null);setOwnerNote('');},[propertyId]);
 useEffect(()=>{if(scope){setTab(scope.capture?'capture':scope.validate||scope.approve?'review':'history');}},[scope?.id,scope?.capture,scope?.validate,scope?.approve]);
 const meterRows=(data?.meters??[]).filter(m=>[m.unitNumber,m.meterName].some(s=>s.toLowerCase().includes(search.toLowerCase())));
 const ready=(data?.meters??[]).filter(m=>editable(m)&&valid(drafts[draftKey(m)],m.previousReading));
 const invalid=(data?.meters??[]).some(m=>editable(m)&&!!drafts[draftKey(m)]?.trim()&&!valid(drafts[draftKey(m)],m.previousReading));
 const pending=(data?.readings??[]).filter(r=>r.reading.status==='PENDING');
 const awaitingReview=(data?.readings??[]).filter(r=>!r.reading.validatedAt&&(r.reading.status==='PENDING'||(r.reading.status==='APPROVED'&&r.reading.approvedByUserId!=null)));
 const rows=(tab==='review'?(scope?.approve?pending:awaitingReview.filter(r=>r.canValidate)):data?.readings??[]).filter(r=>[r.reading.unitNumber,r.reading.tenantName,r.reading.recordedBy,r.reading.billingPeriod].some(v=>(v??'').toLowerCase().includes(search.toLowerCase())));
 const actionable=rows.filter(r=>scope?.approve?r.canApprove:r.canValidate);
 const byId=(id:number)=>data?.readings.find(r=>r.reading.id===id);
 const chosen=selected.map(byId).filter((r):r is ReviewRow=>!!r);
 const canValidate=chosen.length>0&&chosen.every(r=>r.canValidate);
 const canApprove=chosen.length>0&&chosen.every(r=>r.canApprove);
 const canReturn=chosen.length>0&&chosen.every(r=>r.canReturn);
 const unvalidatedApproval=confirmation?.action==='APPROVE'&&confirmation.ids.some(id=>!byId(id)?.reading.validatedAt);
 async function reload(){await Promise.all([workspace.refetch(),scopes.refetch()]);}
 async function submit(){
  if(!data||!scope?.capture||busy||invalid||!ready.length)return;
  setBusy(true);
  try{
   const items=ready.slice(0,200);
   await waterWorkflow.capture(scope.id,items.map(m=>({meterId:m.meterId,currentReading:Number(drafts[draftKey(m)]),returnedId:m.returnedId})));
   setDrafts(old=>{const next={...old};items.forEach(m=>delete next[draftKey(m)]);return next;});
   toast.success(`${items.length} reading(s) submitted for independent validation`);
   await reload();
  }catch(e){toast.error(e instanceof Error?e.message:'Unable to submit readings');await reload();}
  finally{setBusy(false);}
 }
 async function decide(){
  if(!scope||!confirmation||busy)return;
  setBusy(true);
  try{
   await waterWorkflow.decide(scope.id,confirmation.ids,confirmation.action,reason.trim()||undefined);
   toast.success(confirmation.action==='VALIDATE'?'Independent validation saved':confirmation.action==='FLAG'?'Discrepancy reported to landlord; approved charges unchanged':confirmation.action==='APPROVE'?'Approved for billing':'Returned for correction');
   setSelected([]);setConfirmation(null);setReason('');await reload();
  }catch(e){toast.error(e instanceof Error?e.message:'Unable to update readings');await reload();}
  finally{setBusy(false);}
 }
 async function saveTariff(){
  if(!scope?.configure||busy||!tariffPeriod||!Number.isFinite(Number(rate))||Number(rate)<=0)return;
  setBusy(true);try{await waterWorkflow.tariff(scope.id,tariffPeriod,Number(rate));toast.success('Water tariff saved');await reload();}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to save tariff');}finally{setBusy(false);}
 }
 async function saveGrant(g:WaterGrant,capture:boolean,validate:boolean){
  if(!scope?.configure||busy)return;
  setBusy(true);try{await waterWorkflow.grant(scope.id,g.employeeId,capture,validate);toast.success('Water permission updated');await reload();}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to update permission');}finally{setBusy(false);}
 }
 function openDecision(action:Decision,ids:number[]){setReason('');setConfirmation({action,ids});}
 function toggle(id:number,checked:boolean){setSelected(old=>checked?Array.from(new Set([...old,id])):old.filter(x=>x!==id));}
 async function absorbOwner(){
  if(!scope?.approve||ownerTarget===null||busy||!ownerNote.trim())return;
  setBusy(true);try{await waterWorkflow.ownerAllocation(scope.id,ownerTarget,ownerNote.trim());toast.success('Owner allocation recorded; tenant will not be charged for this reading');setOwnerTarget(null);setOwnerNote('');await reload();}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to reconcile allocation');}finally{setBusy(false);}
 }
 async function saveSchedule(){
  if(!scope?.configure||busy||!readingDay)return;
  setBusy(true);
  try{await waterWorkflow.schedule(scope.id,Number(readingDay));toast.success('Monthly reading schedule saved');await reload();}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to save schedule');}finally{setBusy(false);}
 }
 async function saveEarly(authorize:boolean){
  if(!scope?.configure||busy||!earlyMeter||(authorize&&!earlyReason.trim()))return;
  setBusy(true);
  try{await waterWorkflow.early(scope.id,Number(earlyMeter),authorize,earlyReason.trim());toast.success(authorize?'Early monthly reading authorized':'Early authorization revoked');setEarlyMeter('');setEarlyReason('');await reload();}
  catch(e){toast.error(e instanceof Error?e.message:'Unable to update authorization');}finally{setBusy(false);}
 }
 function openSettings(){setTariffPeriod(data?.period??'');setRate(data?.rate==null?'':String(data.rate));setReadingDay(data?.readingDay==null?'':String(data.readingDay));setEarlyMeter('');setEarlyReason('');setSettings(true);}
 return <div className="space-y-5 min-w-0">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div><h2 className="text-xl font-semibold">Water meter readings</h2><p className="text-sm text-muted-foreground">Capture → Landlord approval → Billing · Independent validation before or after approval</p></div>
   <div className="flex gap-2"><Button variant="outline" size="sm" disabled={busy||workspace.isFetching} onClick={()=>void reload()}><RefreshCw className="h-4 w-4 mr-2"/>Refresh</Button>
    {scope?.configure&&<Button variant="outline" size="sm" disabled={busy} onClick={openSettings}><Settings2 className="h-4 w-4 mr-2"/>Tariffs, schedule & access</Button>}</div>
  </div>
  {scopes.isError&&<p role="alert" className="text-sm text-destructive">{scopes.error instanceof Error?scopes.error.message:'Unable to load properties'}</p>}
  <div className="grid gap-3 sm:grid-cols-2">
   <div className="space-y-1"><Label>Property</Label><Select value={propertyId===null?'':String(propertyId)} disabled={busy||scopes.isLoading} onValueChange={v=>setPropertyId(Number(v))}>
    <SelectTrigger><SelectValue placeholder="Choose property"/></SelectTrigger><SelectContent>{scopes.data?.map(p=><SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent></Select></div>
   {data&&<div className="rounded-lg border p-3 text-sm"><p className="text-muted-foreground">Reading period (system selected)</p><p className="font-semibold">{data.period} · {data.rate==null?'Tariff not configured':money(data.rate)+' / m³'}</p><p className="mt-1 text-xs text-muted-foreground">{data.scheduledDate?'Monthly reading date: '+data.scheduledDate+(data.scheduleOpen?' · Capture open':' · Not yet due'):'Monthly reading date not configured — ordinary capture remains open'}</p></div>}
  </div>
  {!scopes.isLoading&&!scopes.isError&&!scopes.data?.length&&<p className="rounded-lg border p-4 text-sm text-muted-foreground">No assigned properties.</p>}
  {workspace.isLoading&&property&&<div className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin h-4 w-4"/>Loading meters and readings…</div>}
  {workspace.isError&&<p role="alert" className="text-sm text-destructive">{workspace.error instanceof Error?workspace.error.message:'Unable to load water workspace'}</p>}
  {data&&scope&&<>
   <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
    {[['Active meters',data.meters.length],['Not captured / returned',data.meters.filter(m=>m.state==='MISSING'||m.state==='RETURNED').length],['Awaiting employee check',awaitingReview.length],['Awaiting landlord',pending.length]].map(([label,value])=>
      <Card key={label}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-2xl font-semibold">{value}</p></CardContent></Card>)}
   </div>
   {!scope.capture&&!scope.validate&&!scope.approve&&!scope.configure&&<p className="rounded-md border p-3 text-sm text-muted-foreground">Read-only access. Ask your landlord to grant capture or validation permission if needed.</p>}
   <div className="flex flex-wrap gap-2" aria-label="Water workspace view">
    {scope.capture&&<Button variant="outline" disabled={busy} onClick={()=>setSpecialOpen(true)}>Special reading</Button>}
    {scope.capture&&<Button variant={tab==='capture'?'default':'outline'} onClick={()=>{setTab('capture');setSelected([]);setSearch('');}}><Droplets className="h-4 w-4 mr-2"/>Capture readings</Button>}
    {(scope.validate||scope.approve)&&<Button variant={tab==='review'?'default':'outline'} onClick={()=>{setTab('review');setSelected([]);setSearch('');}}><ClipboardCheck className="h-4 w-4 mr-2"/>{scope.approve?'Final approval':'Validate readings'}</Button>}
    <Button variant={tab==='history'?'default':'outline'} onClick={()=>{setTab('history');setSelected([]);setSearch('');}}>Reading history</Button>
   </div>
   <Input aria-label="Search meters or readings" placeholder="Search unit, meter or reading…" value={search} onChange={e=>setSearch(e.target.value)}/>
   {tab==='capture'&&scope.capture?<Card><CardHeader><CardTitle className="text-base">Enter current readings only</CardTitle>
    <p className="text-sm text-muted-foreground">The last approved balance, reading period and water rate are supplied by the system. Press Enter to move to the next meter. Blank entries are not submitted.</p>
    {data.scheduledDate&&!data.scheduleOpen&&<p className="rounded-md border p-3 text-sm">Monthly capture opens on {data.scheduledDate}. Only individually authorized early monthly readings and returned corrections can be submitted before that date.</p>}</CardHeader>
    <CardContent className="space-y-3">
     {data.rate==null&&<p role="alert" className="rounded-md border border-warning/40 p-3 text-sm">Ask the landlord to set the current month's tariff. Earlier returned readings require their original period's tariff.</p>}
     {meterRows.map((m,i)=>{
      const raw=drafts[draftKey(m)]??'';
      const ok=valid(raw,m.previousReading);
      const entryAllowed=editable(m);
      return <div key={m.meterId} className="grid grid-cols-2 items-center gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.7fr)]">
       <div className="min-w-0"><p className="font-semibold">Unit {m.unitNumber}</p><p className="text-xs text-muted-foreground truncate">{m.meterName}</p><Badge variant="outline" className="mt-1 text-xs">{m.state==='MISSING'&&!m.captureOpen?'Not yet due':statusText[m.state]}</Badge></div>
       <div><p className="text-xs text-muted-foreground">Previous</p><p className="font-medium tabular-nums">{number(m.previousReading)}</p><p className="text-xs text-muted-foreground">{m.lastReadingDate??'Opening balance'}</p></div>
       <div><Label htmlFor={'meter-'+m.meterId} className="text-xs">Current reading</Label><Input id={'meter-'+m.meterId} ref={el=>{inputRefs.current[m.meterId]=el;}} type="number" inputMode="decimal" min={m.previousReading} step="any" disabled={!entryAllowed||busy} value={raw} placeholder="Enter reading" aria-invalid={!!raw&&!ok}
        onChange={e=>setDrafts(old=>({...old,[draftKey(m)]:e.target.value}))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();const next=meterRows.slice(i+1).find(item=>editable(item));if(next)inputRefs.current[next.meterId]?.focus();}}}/></div>
       <div><p className="text-xs text-muted-foreground">Usage (m³)</p><p className="font-semibold tabular-nums">{ok?number(Number(raw)-m.previousReading):'—'}</p>{ok&&m.rate!=null&&<p className="text-xs text-muted-foreground">{money((Number(raw)-m.previousReading)*m.rate)}</p>}{ok&&Number(raw)-m.previousReading>60&&<p className="text-xs text-warning flex gap-1 items-center"><AlertTriangle className="h-3 w-3"/>High usage</p>}</div>
       {m.state==='MISSING'&&m.earlyReason&&!data.scheduleOpen&&<p className="col-span-full text-xs text-muted-foreground">Early monthly reading authorized: {m.earlyReason}. This counts as the month's ordinary reading.</p>}
       {raw&&!ok&&<p className="col-span-full text-xs text-destructive">Reading must be at least the previous balance.</p>}
       {m.rate==null&&(m.state==='MISSING'||m.state==='RETURNED')&&<p className="col-span-full text-xs text-warning">Tariff not configured for {m.returnedPeriod??data.period}. Contact the landlord.</p>}
       {m.state==='RETURNED'&&<p className="col-span-full text-xs text-warning">Returned {m.returnedPeriod}: {m.reason??'Correction required'}{m.returnedReading!=null?` (prior entry: ${m.returnedReading})`:''}{!m.returnedId?' — original maker must correct.':''}</p>}
      </div>;
     })}
     {!meterRows.length&&<p className="text-sm text-muted-foreground py-6 text-center">No matching active assigned meters.</p>}
     <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"><p className="text-sm text-muted-foreground">{ready.length} ready to submit · {number(ready.reduce((sum,m)=>sum+Number(drafts[draftKey(m)])-m.previousReading,0))} m³</p>
      <Button disabled={busy||invalid||!ready.length} onClick={()=>void submit()}>{busy?'Submitting…':`Submit ${Math.min(ready.length,200)} readings for validation`}</Button></div>
     <p className="text-xs text-muted-foreground">Unsubmitted values are retained while this workspace is open. Submit in batches of up to 200; leaving the page clears unsaved values.</p>
    </CardContent></Card>:<Card><CardHeader><CardTitle className="text-base">{tab==='review'?(scope.approve?'Awaiting landlord approval':'Independent review — before or after approval'):'Reading history'}</CardTitle></CardHeader><CardContent className="space-y-3">
     {tab==='review'&&(actionable.length>0||selected.length>0)&&<div className="flex flex-wrap items-center gap-2">
      <Checkbox aria-label="Select all actionable readings" checked={actionable.length>0&&actionable.slice(0,200).every(r=>selected.includes(r.reading.id))} onCheckedChange={v=>setSelected(v===true?actionable.slice(0,200).map(r=>r.reading.id):[])}/>
      <span className="text-sm">{selected.length} selected</span>
      {scope.validate&&<Button size="sm" disabled={!canValidate||busy||selected.length>200} onClick={()=>openDecision('VALIDATE',selected)}>Validate selected</Button>}
      {scope.approve&&<Button size="sm" disabled={!canApprove||busy||selected.length>200} onClick={()=>openDecision('APPROVE',selected)}>Approve selected</Button>}
      {(scope.validate||scope.approve)&&<Button size="sm" variant="outline" disabled={!canReturn||busy||selected.length>200} onClick={()=>openDecision('RETURN',selected)}>Return selected</Button>}
     </div>}
     {rows.map(r=>{const w=r.reading;const state=status(r);return <div key={w.id} className="rounded-lg border p-3 space-y-2">
      <div className="flex flex-wrap gap-2 items-start justify-between"><div className="flex gap-2 items-start">{tab==='review'&&(r.canValidate||r.canApprove||r.canReturn)&&<Checkbox aria-label={'Select unit '+w.unitNumber} checked={selected.includes(w.id)} onCheckedChange={v=>toggle(w.id,v===true)}/>}<div><p className="font-semibold">Unit {w.unitNumber} · {w.tenantName}</p><p className="text-xs text-muted-foreground">{w.billingPeriod} · {w.readingKind==='REPLACEMENT'?'Meter replacement':w.readingKind==='MOVE_IN'?'Move-in opening':w.readingKind==='MOVE_OUT'?'Move-out closing':'Monthly reading'} · captured by {w.recordedBy}</p></div></div><div className="flex flex-wrap gap-1 justify-end"><Badge variant="outline">{statusText[state]??state}</Badge>{w.validationOutcome==='ISSUE_REPORTED'?<Badge variant="outline" className="text-destructive">Discrepancy reported</Badge>:w.validatedAt?<Badge variant="outline">Employee validated</Badge>:(w.status==='PENDING'||(w.status==='APPROVED'&&w.approvedByUserId!=null))?<Badge variant="outline" className="text-warning">Awaiting employee validation</Badge>:null}</div></div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">{[['Previous',number(w.previousReading)],['Current',number(w.currentReading)],['Usage',number(w.consumption)+' m³'],['Water charge',money(w.amount)]].map(([label,value])=><div key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium">{value}</p></div>)}</div>
      {w.consumption>60&&<p className="text-xs text-warning">High usage — verify the physical reading and report any discrepancy.</p>}
      {r.validator&&<p className="text-xs text-muted-foreground">{w.validationOutcome==='ISSUE_REPORTED'?'Issue reported by':'Validated by'} {r.validator}{w.validatedAt?' · '+new Date(w.validatedAt).toLocaleString():''}</p>}
      {w.validationComment&&<p className="text-sm rounded-md border p-2 whitespace-pre-wrap break-words">Review comment: {w.validationComment}</p>}
      {w.validationOutcome==='ISSUE_REPORTED'&&<p className="text-xs text-warning">Landlord reconciliation required. Approved amounts and invoices have not been changed.</p>}
      {r.approver&&<p className="text-xs text-muted-foreground">Approved by {r.approver}{w.approvedAt?' · '+new Date(w.approvedAt).toLocaleString():''}</p>}
      {w.specialReason&&<p className="text-sm">Special reading reason: {w.specialReason}</p>}
      {w.readingKind==='REPLACEMENT'&&<p className="text-sm rounded-md border p-2">Old meter {w.meterId} closes at {number(w.currentReading)}; new meter {w.replacementMeterId} opens at {number(w.replacementOpening??0)} m³.</p>}
      {w.allocationType==='VACANT'&&<p className="text-xs text-muted-foreground">Owner / vacancy consumption — not charged to a tenant.</p>}
      {w.allocationType==='REVIEW'&&<p className="text-xs text-warning">Occupancy allocation needs reconciliation. Approval is blocked until resolved.</p>}
      {w.allocationNote&&<p className="text-xs text-muted-foreground">Owner allocation reason: {w.allocationNote}</p>}
      {scope.approve&&!r.billed&&w.status!=='REJECTED'&&(w.allocationType==='REVIEW'||(w.allocationType==null&&w.status==='APPROVED'))&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>{setOwnerTarget(w.id);setOwnerNote('');}}>Reconcile to owner</Button>}
      {w.rejectionReason&&<p className="text-xs text-warning">Return reason: {w.rejectionReason}</p>}
      {(tab==='review'||(tab==='history'&&w.status==='APPROVED'))&&<div className="flex flex-wrap gap-2">
       {r.canValidate&&<Button size="sm" disabled={busy} onClick={()=>openDecision('VALIDATE',[w.id])}>Validate</Button>}
       {r.canFlag&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>openDecision('FLAG',[w.id])}>Report discrepancy</Button>}
       {r.canApprove&&<Button size="sm" disabled={busy} onClick={()=>openDecision('APPROVE',[w.id])}>Approve</Button>}
       {r.canReturn&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>openDecision('RETURN',[w.id])}>Return</Button>}
      </div>}
     </div>})}
     {!rows.length&&<p className="text-center text-muted-foreground text-sm py-6">No matching readings.</p>}
    </CardContent></Card>}
  </>}
  {data&&scope?.capture&&<SpecialWaterReadingDialog data={data} open={specialOpen} onOpenChange={setSpecialOpen} onSaved={reload}/>}
  <Dialog open={ownerTarget!==null} onOpenChange={v=>{if(!v&&!busy)setOwnerTarget(null);}}><DialogContent>
   <DialogHeader><DialogTitle>Allocate unbilled water to property owner?</DialogTitle><DialogDescription>Use only when the landlord agrees to absorb the entire measured charge. This will exclude the reading from tenant invoices. It does not alter consumption or existing invoices. An actual split between occupants requires separate reconciliation.</DialogDescription></DialogHeader>
   <Label htmlFor="owner-allocation-note">Documented reason</Label><Textarea id="owner-allocation-note" value={ownerNote} maxLength={500} onChange={e=>setOwnerNote(e.target.value)}/>
   <DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setOwnerTarget(null)}>Cancel</Button><Button disabled={busy||!ownerNote.trim()} onClick={()=>void absorbOwner()}>Confirm owner allocation</Button></DialogFooter>
  </DialogContent></Dialog>
  <Dialog open={settings} onOpenChange={v=>{if(!busy)setSettings(v);}}><DialogContent className="max-w-xl max-h-[85dvh] overflow-y-auto w-[calc(100%-2rem)]">
   <DialogHeader><DialogTitle>Water settings</DialogTitle><DialogDescription>Landlord settings for this property. Rates are locked after readings are submitted. Independent employee validation may occur before or after approval.</DialogDescription></DialogHeader>
   <div className="rounded-md border p-3 text-sm"><span className="text-muted-foreground">Configuring property: </span><strong>{scope?.name}</strong></div>
   <div className="space-y-2 rounded-md border p-3">
    <h3 className="font-semibold text-sm">Monthly reading schedule</h3>
    <Label>Read meters every month on</Label>
    <Select value={readingDay} onValueChange={setReadingDay}><SelectTrigger><SelectValue placeholder="Select day"/></SelectTrigger><SelectContent>{Array.from({length:31},(_,i)=><SelectItem key={i+1} value={String(i+1)}>Day {i+1}</SelectItem>)}</SelectContent></Select>
    <p className="text-xs text-muted-foreground">In-app reminders are automatically sent to assigned makers and the landlord up to three days before, on, and after the due date if work is outstanding.</p>
    <p className="text-xs text-muted-foreground">For shorter months the last calendar day is used. Changes apply to outstanding ordinary readings immediately. Existing submissions remain unchanged.</p>
    <Button disabled={busy||!readingDay} onClick={()=>void saveSchedule()}>Save reading schedule</Button>
    {data?.scheduledDate&&<p className="text-xs text-muted-foreground">Saved reading date this month: {data.scheduledDate}</p>}
   </div>
   {data?.scheduledDate&&!data.scheduleOpen&&<div className="space-y-2 rounded-md border p-3">
    <h3 className="font-semibold text-sm">Authorize an early monthly reading</h3>
    <p className="text-xs text-muted-foreground">Use only when an early reading will replace this month's normal reading. Do not use for meter replacement or tenancy settlement.</p>
    <Label>Unit / meter</Label>
    <Select value={earlyMeter} onValueChange={v=>{setEarlyMeter(v);setEarlyReason(data.meters.find(m=>String(m.meterId)===v)?.earlyReason??'');}}><SelectTrigger><SelectValue placeholder="Select outstanding meter"/></SelectTrigger><SelectContent>{data.meters.filter(m=>m.state==='MISSING').map(m=><SelectItem key={m.meterId} value={String(m.meterId)}>{m.unitNumber} · {m.meterName}{m.earlyReason?' (authorized)':''}</SelectItem>)}</SelectContent></Select>
    <Label htmlFor="early-monthly-reason">Reason</Label><Textarea id="early-monthly-reason" maxLength={500} value={earlyReason} onChange={e=>setEarlyReason(e.target.value)}/>
    <div className="flex flex-wrap gap-2"><Button disabled={busy||!earlyMeter||!earlyReason.trim()} onClick={()=>void saveEarly(true)}>Authorize early reading</Button>{data.meters.some(m=>String(m.meterId)===earlyMeter&&m.earlyReason)&&<Button variant="outline" disabled={busy} onClick={()=>void saveEarly(false)}>Revoke authorization</Button>}</div>
   </div>}
   <div className="grid grid-cols-2 gap-2"><div><Label>Reading month</Label><Input type="month" max={data?.period} value={tariffPeriod} onChange={e=>{setTariffPeriod(e.target.value);setRate(e.target.value===data?.period&&data?.rate!=null?String(data.rate):'');}}/></div><div><Label>KES per m³</Label><Input type="number" step="0.0001" min="0.0001" value={rate} onChange={e=>setRate(e.target.value)}/></div></div>
   <Button disabled={busy||!rate||Number(rate)<=0||!tariffPeriod} onClick={()=>void saveTariff()}>Save tariff</Button>
   <div className="space-y-2"><h3 className="font-semibold text-sm">Assigned employees</h3>
    {data?.grants.map(g=><div key={g.employeeId} className="border rounded-md p-3 space-y-2"><p className="font-medium">{g.name||'Employee '+g.employeeId}</p><div className="flex flex-wrap gap-4 text-sm"><label className="flex gap-2 items-center"><Checkbox disabled={busy} checked={g.capture} onCheckedChange={v=>void saveGrant(g,v===true,g.validate)}/>Capture</label><label className="flex gap-2 items-center"><Checkbox disabled={busy} checked={g.validate} onCheckedChange={v=>void saveGrant(g,g.capture,v===true)}/>Validate</label></div></div>)}
    {!data?.grants.length&&<p className="text-sm text-muted-foreground">No active approved employees assigned.</p>}
    <p className="text-xs text-muted-foreground">Even with both permissions, an employee cannot validate their own reading.</p>
   </div><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setSettings(false)}>Done</Button></DialogFooter>
  </DialogContent></Dialog>
  <Dialog open={!!confirmation} onOpenChange={v=>{if(!v&&!busy)setConfirmation(null);}}><DialogContent>
   <DialogHeader><DialogTitle>{confirmation?.action==='VALIDATE'?'Validate readings?':confirmation?.action==='FLAG'?'Report discrepancy?':confirmation?.action==='APPROVE'?'Approve readings?':'Return for correction?'}</DialogTitle>
    <DialogDescription>{confirmation?.ids.length} reading(s). {confirmation?.action==='APPROVE'?'This authorizes billing and updates the meter balance.':confirmation?.action==='VALIDATE'?'This records your independent check. It does not change approval, meter balances or invoices.':confirmation?.action==='FLAG'?'The landlord will be notified. Approval, meter balance and any invoice remain unchanged.':'The maker must correct and resubmit the reading.'}</DialogDescription></DialogHeader>
   {unvalidatedApproval&&<p className="rounded-md border p-3 text-sm text-warning">Some selected readings have not been independently validated. You can approve now; another employee may validate afterward.</p>}
   {confirmation&&confirmation.action!=='APPROVE'&&<div className="space-y-1"><Label htmlFor="water-return-reason">{confirmation.action==='VALIDATE'?'Validation comment (optional)':confirmation.action==='FLAG'?'Discrepancy details (required)':'Correction reason (required)'}</Label><Textarea id="water-return-reason" maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Add a comment where needed"/><p className="text-xs text-muted-foreground">{reason.length}/500</p></div>}
   <DialogFooter><Button variant="outline" disabled={busy} onClick={()=>setConfirmation(null)}>Cancel</Button><Button disabled={busy||((confirmation?.action==='RETURN'||confirmation?.action==='FLAG')&&!reason.trim())} onClick={()=>void decide()}>{busy?'Processing…':'Confirm'}</Button></DialogFooter>
  </DialogContent></Dialog>
 </div>;
}

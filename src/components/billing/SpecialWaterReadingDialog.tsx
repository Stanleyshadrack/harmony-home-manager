"use client";
import {useEffect,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {waterWorkflow,type WaterWorkspace,type SpecialKind} from '@/lib/waterWorkflow';
import {toast} from 'sonner';

export function SpecialWaterReadingDialog({data,open,onOpenChange,onSaved}:{data:WaterWorkspace;open:boolean;onOpenChange:(value:boolean)=>void;onSaved:()=>Promise<void>}){
 const [kind,setKind]=useState<SpecialKind>('REPLACEMENT');
 const [meterId,setMeterId]=useState('');
 const [leaseId,setLeaseId]=useState('');
 const [newId,setNewId]=useState('');
 const [reading,setReading]=useState('');
 const [reason,setReason]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{if(open){setKind('REPLACEMENT');setMeterId('');setLeaseId('');setNewId('');setReading('');setReason('');}},[open,data.scope.id]);
 const candidates=data.meters.filter(m=>m.state!=='SUBMITTED'&&(kind==='REPLACEMENT'||(data.handovers??[]).some(l=>l.unitId===m.unitId&&l.kind===kind)));
 const meter=candidates.find(m=>String(m.meterId)===meterId);
 const leaseChoices=(data.handovers??[]).filter(l=>l.kind===kind&&l.unitId===meter?.unitId);
 const next=(data.replacementMeters??[]).find(m=>String(m.id)===newId);
 const usage=meter&&reading.trim()!==''&&Number.isFinite(Number(reading))?Number(reading)-meter.previousReading:null;
 const valid=!!meter&&usage!==null&&usage>=0&&!!reason.trim()&&data.rate!=null&&
   (kind==='REPLACEMENT'?!!next:leaseChoices.some(l=>String(l.id)===leaseId));
 async function submit(){
  if(!valid||busy||!meter)return;
  setBusy(true);
  try{
   await waterWorkflow.special({propertyId:data.scope.id,meterId:meter.meterId,kind,currentReading:Number(reading),
    leaseId:kind==='REPLACEMENT'?undefined:Number(leaseId),replacementMeterId:kind==='REPLACEMENT'?Number(newId):undefined,reason:reason.trim()});
   toast.success('Special reading submitted for landlord approval');onOpenChange(false);await onSaved();
  }catch(e){toast.error(e instanceof Error?e.message:'Unable to submit special reading');}finally{setBusy(false);}
 }
 return <Dialog open={open} onOpenChange={v=>{if(!busy)onOpenChange(v);}}>
  <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto">
   <DialogHeader><DialogTitle>Special water reading</DialogTitle><DialogDescription>{data.scope.name} · {data.period}. A special reading is separate from monthly capture and requires landlord approval.</DialogDescription></DialogHeader>
   <div className="space-y-3">
    <Label>Reading type</Label>
    <Select value={kind} disabled={busy} onValueChange={v=>{setKind(v as SpecialKind);setMeterId('');setLeaseId('');setNewId('');setReading('');}}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>
     <SelectItem value="REPLACEMENT">Meter replacement</SelectItem><SelectItem value="MOVE_IN">Move-in opening reading</SelectItem><SelectItem value="MOVE_OUT">Move-out final reading</SelectItem>
    </SelectContent></Select>
    <Label>Unit / active meter</Label><Select value={meterId} disabled={busy} onValueChange={v=>{setMeterId(v);setLeaseId('');setReading('');}}>
     <SelectTrigger><SelectValue placeholder="Choose meter"/></SelectTrigger><SelectContent>{candidates.map(m=><SelectItem key={m.meterId} value={String(m.meterId)}>{m.unitNumber} · {m.meterName}</SelectItem>)}</SelectContent></Select>
    {!candidates.length&&<p className="text-sm text-muted-foreground">No eligible assigned meter. Resolve pending readings or check the lease status.</p>}
    {kind!=='REPLACEMENT'&&<><Label>Tenancy</Label><Select value={leaseId} onValueChange={setLeaseId} disabled={busy||!meter}><SelectTrigger><SelectValue placeholder="Select lease"/></SelectTrigger><SelectContent>{leaseChoices.map(l=><SelectItem key={l.id} value={String(l.id)}>{l.tenant} · Lease {l.id}</SelectItem>)}</SelectContent></Select></>}
    {kind==='REPLACEMENT'&&<><Label>New registered meter</Label><Select value={newId} onValueChange={setNewId} disabled={busy}><SelectTrigger><SelectValue placeholder="Select unused meter"/></SelectTrigger><SelectContent>{(data.replacementMeters??[]).map(m=><SelectItem key={m.id} value={String(m.id)}>{m.name} · opening {m.opening}</SelectItem>)}</SelectContent></Select>
      <p className="text-xs text-muted-foreground">Ask your landlord to register the new meter with its actual opening reading in My Water Meters. Leave it unassigned until the replacement is approved.</p></>}
    {meter&&<div className="grid grid-cols-2 gap-2 rounded-md border p-3 text-sm"><div><p className="text-muted-foreground">Previous approved reading</p><p className="font-semibold">{meter.previousReading} m³</p></div>{kind==='REPLACEMENT'&&next&&<div><p className="text-muted-foreground">New opening reading</p><p className="font-semibold">{next.opening} m³</p></div>}</div>}
    <Label htmlFor="special-meter-reading">{kind==='REPLACEMENT'?'Old meter closing reading':kind==='MOVE_IN'?'Physical opening reading':'Physical final reading'}</Label>
    <Input id="special-meter-reading" type="number" inputMode="decimal" step="any" min={meter?.previousReading??0} disabled={busy||!meter} value={reading} onChange={e=>setReading(e.target.value)} placeholder="Enter actual reading"/>
    {usage!==null&&<p className={usage<0?'text-sm text-destructive':'text-sm'}>{usage<0?'Reading cannot be below the previous balance.':`Measured consumption: ${usage.toFixed(4).replace(/\.?0+$/,'')} m³`}</p>}
    <Label htmlFor="special-reading-reason">Reason / handover notes</Label><Textarea id="special-reading-reason" maxLength={500} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Record the reason and confirm the physical reading."/>
    <p className="text-sm text-muted-foreground">{kind==='REPLACEMENT'?'Approval closes the old meter and activates the registered replacement. Its opening balance is preserved. If the old display cannot be read, do not guess; contact the landlord for reconciliation.':kind==='MOVE_IN'?'Capture on the actual handover day. Prior vacancy consumption is not billed to the incoming tenant. Approve the opening reading before move-in clearance.':'Capture on the actual departure day. Landlord approval is required before departure; unbilled attributable water is included in a final settlement invoice.'}</p>
    {data.rate==null&&<p role="alert" className="text-sm text-warning">Configure this month's tariff before recording a special reading.</p>}
   </div>
   <DialogFooter><Button variant="outline" disabled={busy} onClick={()=>onOpenChange(false)}>Cancel</Button><Button disabled={busy||!valid} onClick={()=>void submit()}>{busy?'Submitting…':'Submit special reading'}</Button></DialogFooter>
  </DialogContent>
 </Dialog>;
}

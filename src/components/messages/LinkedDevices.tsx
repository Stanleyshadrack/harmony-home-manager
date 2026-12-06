import {useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {Checkbox} from '@/components/ui/checkbox';
import {Badge} from '@/components/ui/badge';
import {chatDeviceState,confirmChatDevice,deviceVerificationCode,requestChatDevice,encryptionSupported} from '@/services/chatE2EE';
import type {ChatDevice} from '@/api/service/chatApi';
import {toast} from 'sonner';

export function LinkedDevices({userId,onChanged}:{userId:number;onChanged:()=>void}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const [devices,setDevices]=useState<ChatDevice[]>([]),[current,setCurrent]=useState<string|null>(null);
 const [codes,setCodes]=useState<Record<string,string>>({}),[label,setLabel]=useState('');
 const [target,setTarget]=useState<ChatDevice|null>(null),[confirmed,setConfirmed]=useState(false);
 const [operation,setOperation]=useState<'APPROVE'|'REVOKE'>('APPROVE');
 const [error,setError]=useState('');
 async function refresh(){
  setBusy(true);setError('');
  try{
   const state=await chatDeviceState(userId);
   setDevices(state.devices);setCurrent(state.currentId);
   const pairs=await Promise.all(state.devices.map(async d=>[d.deviceId,await deviceVerificationCode(d.publicKey)] as const));
   setCodes(Object.fromEntries(pairs));onChanged();
  }catch(e){setError(e instanceof Error?e.message:'Unable to load linked devices');}
  finally{setBusy(false);}
 }
 useEffect(()=>{setOpen(false);setDevices([]);setCurrent(null);setTarget(null);setConfirmed(false);setCodes({});setLabel('');},[userId]);
 const own=devices.find(d=>d.deviceId===current);
 const trusted=own?.status==='ACTIVE';
 async function request(){
  if(busy||!label.trim())return;setBusy(true);setError('');
  try{await requestChatDevice(userId,label.trim());toast.success('Device request submitted. Approve from your trusted browser.');await refresh();}
  catch(e){setError(e instanceof Error?e.message:'Unable to request device');}
  finally{setBusy(false);}
 }
 async function action(){
  if(!target||!confirmed||busy)return;setBusy(true);setError('');
  try{await confirmChatDevice(userId,target,operation);toast.success(operation==='APPROVE'?'Device linked':'Device revoked');setTarget(null);setConfirmed(false);await refresh();}
  catch(e){setError(e instanceof Error?e.message:'Device action failed');}
  finally{setBusy(false);}
 }
 return <>
  <Button size="sm" variant="outline" disabled={!encryptionSupported()} onClick={()=>{setOpen(true);void refresh();}}>Linked devices</Button>
  <Dialog open={open} onOpenChange={v=>{if(!v&&!busy){setOpen(false);setTarget(null);setConfirmed(false);}}}>
   <DialogContent className="w-[calc(100%-2rem)] max-h-[85dvh] overflow-y-auto">
    <DialogHeader><DialogTitle>Secure messaging devices</DialogTitle><DialogDescription>Each trusted browser has an independent private key. New messages are encrypted for all approved devices. Existing encrypted history remains on the devices that received it.</DialogDescription></DialogHeader>
    {error&&<p role="alert" className="text-sm text-destructive break-words">{error}</p>}
    <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">{trusted?'This browser is trusted':own?.status==='PENDING'?'Waiting for approval':'This browser is not linked'}</p><Button size="sm" variant="outline" disabled={busy} onClick={()=>void refresh()}>Refresh</Button></div>
    {!trusted&&(!own||own.status==='EXPIRED')&&<div className="space-y-2 rounded-md border p-3">
     <Label>Device name</Label><Input maxLength={80} value={label} onChange={e=>setLabel(e.target.value)} placeholder="e.g. Android Chrome"/>
     <Button disabled={busy||!label.trim()} onClick={()=>void request()}>Request device link</Button>
     <p className="text-xs text-muted-foreground">Open Linked devices on a trusted browser, compare the verification code shown here, and approve. Requests expire after 15 minutes.</p>
    </div>}
    {own?.status==='PENDING'&&<div className="rounded-md border p-3"><p className="text-sm">Compare this code on the trusted browser:</p><p className="font-mono text-lg">{codes[own.deviceId]}</p><p className="text-xs text-muted-foreground">Refresh after approval.</p></div>}
    {own?.status==='REVOKED'&&<p className="text-sm text-muted-foreground">This device was revoked. It will not receive new encrypted messages. Preserve this browser's existing keys.</p>}
    <div className="space-y-2">
     {devices.filter(d=>d.status!=='EXPIRED'||d.deviceId===current).map(d=><div key={d.deviceId} className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap justify-between gap-2"><strong className="break-all text-sm">{d.label}{d.deviceId===current?' (this browser)':''}</strong><Badge variant="outline">{d.status}</Badge></div>
      <p className="font-mono text-xs">{codes[d.deviceId]}</p>
      {trusted&&d.deviceId!==current&&d.deviceId!=='legacy'&&['PENDING','ACTIVE'].includes(d.status)&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>{setTarget(d);setOperation(d.status==='PENDING'?'APPROVE':'REVOKE');setConfirmed(false);}}>{d.status==='PENDING'?'Approve device':'Revoke device'}</Button>}
     </div>)}
    </div>
    {target&&<div className="space-y-2 rounded-md border p-3">
     <p className="font-medium">{operation==='APPROVE'?'Approve':'Revoke'} {target.label}</p>
     {operation==='APPROVE'?<><p className="text-sm">Compare the code in person or via a trusted channel with the new browser: <strong className="font-mono">{codes[target.deviceId]}</strong></p><label className="flex items-start gap-2 text-sm"><Checkbox checked={confirmed} onCheckedChange={v=>setConfirmed(v===true)}/> I recognize this device and independently matched its code.</label></>:<><p className="text-sm">This prevents new encrypted messages from being addressed to the device. It does not erase old messages or end its login session.</p><label className="flex items-start gap-2 text-sm"><Checkbox checked={confirmed} onCheckedChange={v=>setConfirmed(v===true)}/> I confirm revocation.</label></>}
     <div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setTarget(null);setConfirmed(false);}}>Cancel</Button><Button disabled={busy||!confirmed} onClick={()=>void action()}>Confirm</Button></div>
    </div>}
    <p className="text-xs text-muted-foreground">Do not clear browser storage. The original key cannot be exported or recovered by the server. The original browser cannot yet be revoked here.</p>
   </DialogContent>
  </Dialog>
 </>;
}

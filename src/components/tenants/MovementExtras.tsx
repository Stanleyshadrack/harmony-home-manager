import {useState} from 'react';
import {apiRequest} from '@/api/https';
import type {MovementView} from '@/lib/tenantMovements';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Textarea} from '@/components/ui/textarea';
import {Checkbox} from '@/components/ui/checkbox';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {toast} from 'sonner';

type Photo={id:number;caption:string;mediaType:string;uploadedBy:number;createdAt:string};
type PhotoContent={mediaType:string;base64:string};
const MAX_BYTES=1572864;
const errorText=(e:unknown)=>e instanceof Error?e.message:'Request failed';
function readBase64(file:File):Promise<string>{
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(new Error('Unable to read photo'));
  reader.onload=()=>{const data=String(reader.result);resolve(data.slice(data.indexOf(',')+1));};
  reader.readAsDataURL(file);
 });
}

export function MovementExtras({view,onSaved}:{view:MovementView;onSaved:()=>Promise<unknown>}){
 const m=view.movement,s=view.settlement;
 const photoAllowed=view.manage||view.inspect&&['APPROVED','INSPECTED'].includes(m.status);
 const uploadAllowed=photoAllowed&&['APPROVED','INSPECTED'].includes(m.status)&&m.kind!=='RENEWAL';
 const refundAllowed=view.manage&&m.kind==='MOVE_OUT'&&m.status==='VACATED'&&!!s&&s.advanceCredit>0;
 const path='/api/tenant-movements/'+m.id;
 const [photosOpen,setPhotosOpen]=useState(false);
 const [photos,setPhotos]=useState<Photo[]>([]);
 const [preview,setPreview]=useState<{url:string;caption:string}|null>(null);
 const [file,setFile]=useState<File|null>(null);
 const [caption,setCaption]=useState('');
 const [photoBusy,setPhotoBusy]=useState(false);
 const [refundOpen,setRefundOpen]=useState(false);
 const [amount,setAmount]=useState('');
 const [reference,setReference]=useState('');
 const [reason,setReason]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [refundBusy,setRefundBusy]=useState(false);
 const [photoInputKey,setPhotoInputKey]=useState(0);
 async function loadPhotos(){
  setPhotoBusy(true);setPreview(null);
  try{setPhotos(await apiRequest<null,Photo[]>({path:path+'/photos',method:'GET'}));setPhotosOpen(true);}
  catch(e){toast.error(errorText(e));}finally{setPhotoBusy(false);}
 }
 async function upload(){
  if(!file||!caption.trim()||photoBusy)return;
  if(!['image/jpeg','image/png'].includes(file.type)||file.size>MAX_BYTES||file.size===0){toast.error('Select a JPEG or PNG up to 1.5 MiB');return;}
  setPhotoBusy(true);
  try{
   const base64=await readBase64(file);
   setPhotos(await apiRequest<{caption:string;mediaType:string;base64:string},Photo[]>({path:path+'/photos',method:'POST',body:{caption:caption.trim(),mediaType:file.type,base64},retry:false,timeout:30000}));
   setFile(null);setCaption('');setPhotoInputKey(k=>k+1);toast.success('Inspection photo recorded');await onSaved();
  }catch(e){toast.error(errorText(e));}finally{setPhotoBusy(false);}
 }
 async function showPhoto(photo:Photo){
  setPhotoBusy(true);setPreview(null);
  try{
   const result=await apiRequest<null,PhotoContent>({path:path+'/photos/'+photo.id,method:'GET'});
   if(!['image/jpeg','image/png'].includes(result.mediaType))throw new Error('Unsupported image type');
   setPreview({url:'data:'+result.mediaType+';base64,'+result.base64,caption:photo.caption});
  }catch(e){toast.error(errorText(e));}finally{setPhotoBusy(false);}
 }
 const validAmount=/^\d{1,14}(\.\d{1,2})?$/.test(amount)&&Number(amount)>0&&Number(amount)<=(s?.advanceCredit??0);
 async function recordRefund(){
  if(!validAmount||!reference.trim()||!reason.trim()||!confirmed||refundBusy)return;
  setRefundBusy(true);
  try{
   await apiRequest({path:path+'/advance-refunds',method:'POST',body:{amount,payoutReference:reference.trim(),reason:reason.trim()},retry:false});
   toast.success('Confirmed advance refund recorded');setRefundOpen(false);await onSaved();
  }catch(e){toast.error(errorText(e));}finally{setRefundBusy(false);}
 }
 if(!photoAllowed&&!refundAllowed)return null;
 return <div className="space-y-3">
  {photoAllowed&&m.kind!=='RENEWAL'&&<div className="rounded-md border p-3 space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><strong>Inspection photos</strong><Button size="sm" variant="outline" disabled={photoBusy} onClick={()=>{if(photosOpen){setPhotosOpen(false);setPreview(null);}else void loadPhotos();}}>{photosOpen?'Hide photos':'View / manage photos'}</Button></div>
   {photosOpen&&<>
    {photos.length===0&&<p className="text-xs text-muted-foreground">No uploaded evidence yet.</p>}
    {photos.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"><div className="min-w-0"><p className="break-words">{p.caption}</p><p className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleString()}</p></div><Button size="sm" variant="outline" disabled={photoBusy} onClick={()=>void showPhoto(p)}>View photo</Button></div>)}
    {uploadAllowed&&photos.length<5&&<div className="space-y-2">
     <Label>Inspection photo (JPEG or PNG, max 1.5 MiB)</Label><Input key={photoInputKey} type="file" accept="image/jpeg,image/png" disabled={photoBusy} onChange={e=>setFile(e.target.files?.[0]??null)}/>
     <Label>Photo caption / condition</Label><Input maxLength={200} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="e.g. Kitchen sink condition"/>
     <Button size="sm" disabled={photoBusy||!file||!caption.trim()} onClick={()=>void upload()}>{photoBusy?'Processing…':'Upload evidence'}</Button>
     <p className="text-xs text-muted-foreground">Photos are private to authorized staff. Upload only necessary unit-condition evidence.</p>
    </div>}
   </>}
  </div>}
  {refundAllowed&&<Button size="sm" variant="outline" onClick={()=>{setAmount('');setReference('');setReason('');setConfirmed(false);setRefundOpen(true);}}>Record advance credit refund</Button>}
  <Dialog open={!!preview} onOpenChange={open=>{if(!open)setPreview(null);}}><DialogContent className="w-[calc(100%-2rem)] max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Inspection photo</DialogTitle><DialogDescription>{preview?.caption}</DialogDescription></DialogHeader>{preview&&<img className="max-h-[65dvh] w-full object-contain rounded-md" src={preview.url} alt={preview.caption}/>}</DialogContent></Dialog>
  <Dialog open={refundOpen} onOpenChange={open=>{if(!open&&!refundBusy)setRefundOpen(false);}}><DialogContent className="w-[calc(100%-2rem)] max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>Record confirmed credit refund</DialogTitle><DialogDescription>This records an already completed external payout against eligible advance credit. It does not send money. Outstanding invoices and pending payments must be resolved first.</DialogDescription></DialogHeader>
   <p className="text-sm">Total available credit shown: KES {(s?.advanceCredit??0).toLocaleString('en-KE')}. The server verifies the eligible property balance.</p>
   <Label>Refund amount (KES)</Label><Input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/>
   <Label>Confirmed payout reference</Label><Input maxLength={150} value={reference} onChange={e=>setReference(e.target.value)}/>
   <Label>Reason</Label><Textarea maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/>
   <label className="flex items-center gap-2 text-sm"><Checkbox checked={confirmed} onCheckedChange={v=>setConfirmed(v===true)}/> I have verified the external payout was completed.</label>
   <DialogFooter><Button variant="outline" disabled={refundBusy} onClick={()=>setRefundOpen(false)}>Cancel</Button><Button disabled={refundBusy||!validAmount||!reference.trim()||!reason.trim()||!confirmed} onClick={()=>void recordRefund()}>{refundBusy?'Recording…':'Record refund'}</Button></DialogFooter>
  </DialogContent></Dialog>
 </div>;
}

import {useState,useEffect} from 'react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from '@/components/ui/select';
import {metersApi,type MeterImportRow,type MeterInstallation} from '@/api/service/metersApi.service';
import type {WaterMeter} from '@/api/dto/WaterMeterDTO';
import {OperationFeedbackDialog,type OperationFeedback} from '@/components/ui/OperationFeedbackDialog';
import {meterImportFailure,type MeterImportAction} from '@/utils/meterImportFeedback';

export const meterPurposeLabel=(value?:string)=>value==='MAIN'?'Main meter':value==='COMMON_AREA'?'Common-area meter':'Individual meter';
export const nairobiToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).filter(p=>['year','month','day'].includes(p.type)).reduce((a,p)=>({...a,[p.type]:p.value}),{} as Record<string,string>);
export function meterToday(){const {year,month,day}=nairobiToday();return year+'-'+month+'-'+day;}
function readFile(file:File):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Unable to read file'));reader.readAsDataURL(file);});}
export function MeterEvidenceInput({id,label,value,onChange,onBusy}:{id:string;label:string;value?:string;onChange:(value:string)=>void;onBusy:(busy:boolean)=>void}){
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function choose(file?:File){
  if(!file)return;
  setError('');setBusy(true);onBusy(true);
  try{
   if(!['image/jpeg','image/png'].includes(file.type)||file.size>1048576)throw new Error('Select a JPEG or PNG image of at most 1 MB.');
   onChange(await readFile(file));
  }catch(e){setError(e instanceof Error?e.message:'Unable to read image');}
  finally{setBusy(false);onBusy(false);}
 }
 return <div className="space-y-2"><Label htmlFor={id}>{label} (optional)</Label><Input id={id} type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e=>{void choose(e.target.files?.[0]);e.target.value='';}}/>
  {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
  {value&&<div className="flex items-center gap-3"><img src={value} alt={label} className="h-24 w-24 rounded border object-contain"/><Button type="button" size="sm" variant="outline" onClick={()=>onChange('')}>Remove</Button></div>}
 </div>;
}
function downloadTemplate(filename:string,base64:string){
 const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function MeterImportDialog({open,onOpenChange,properties,onImported}:{open:boolean;onOpenChange:(open:boolean)=>void;properties:{id:string|number;name:string}[];onImported:()=>void}){
 const [propertyId,setProperty]=useState(''),[file,setFile]=useState(''),[filename,setFilename]=useState(''),[rows,setRows]=useState<MeterImportRow[]|null>(null),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState<OperationFeedback|null>(null);
 const [registered,setRegistered]=useState(false);
 useEffect(()=>{if(!open){setProperty('');setFile('');setFilename('');setRows(null);setFeedback(null);setRegistered(false);}},[open]);
 const fail=(e:unknown,action:MeterImportAction)=>setFeedback(meterImportFailure(e,action));
 const acknowledge=()=>{setFeedback(null);if(registered){setRegistered(false);onOpenChange(false);onImported();}};
 async function template(){setBusy(true);setFeedback(null);try{const x=await metersApi.importTemplate(propertyId);downloadTemplate(x.filename,x.base64);}catch(e){fail(e,'template');}finally{setBusy(false);}}
 async function pick(f?:File){
  setRows(null);setFile('');setFilename('');setFeedback(null);
  if(!f)return;
  if(!f.name.toLowerCase().endsWith('.xlsx')||f.size>1048576){fail(new Error('Choose an .xlsx workbook of at most 1 MB.'),'file');return;}
  setBusy(true);try{const data=await readFile(f);setFile(data.slice(data.indexOf(',')+1));setFilename(f.name);}catch(e){fail(e,'file');}finally{setBusy(false);}
 }
 async function preview(){setBusy(true);setFeedback(null);setRows(null);try{const x=await metersApi.previewImport({propertyId,workbookBase64:file});setRows(x.rows);setFeedback({kind:'success',title:'Workbook validated',message:x.rows.length+' meter records passed validation. No meters have been registered yet.',guidance:'Review the preview, then select Register meters to save the batch.'});}catch(e){fail(e,'preview');}finally{setBusy(false);}}
 async function submit(){if(!rows||!rows.length||busy||registered)return;setBusy(true);setFeedback(null);try{const x=await metersApi.importWorkbook({propertyId,workbookBase64:file});setRows(null);setRegistered(true);setFeedback({kind:'success',title:'Meters registered successfully',message:x.created+' meter records were added to the selected property.',guidance:'Open Water Meters to view the new records and installation history.'});}catch(e){fail(e,'register');setRows(null);}finally{setBusy(false);}}
 return <><Dialog open={open} onOpenChange={v=>{if(!busy&&!feedback)onOpenChange(v);}}><DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-3xl">
 <DialogHeader><DialogTitle>Import water meters</DialogTitle><DialogDescription>Register up to 100 meters for one property from an Excel workbook. Invalid rows prevent the entire batch from being saved.</DialogDescription></DialogHeader>
 <div className="space-y-3"><Label>Property</Label><Select value={propertyId} disabled={busy} onValueChange={v=>{setProperty(v);setRows(null);setFeedback(null);}}><SelectTrigger><SelectValue placeholder="Select property"/></SelectTrigger><SelectContent>{properties.map(p=><SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent></Select>
 <Button variant="outline" disabled={busy||!propertyId} onClick={()=>void template()}>Download Excel template</Button>
 <p className="text-sm text-muted-foreground">Leave meter code blank to generate one. Unit number, manufacturer, model and serial number are optional. Use INDIVIDUAL, MAIN or COMMON_AREA; ANALOG, DIGITAL or SMART. Dates: YYYY-MM-DD. Blank dates default to today, opening reading defaults to zero. Photos can be attached only during individual registration.</p>
 <Label htmlFor="meter-workbook">Excel workbook</Label><Input id="meter-workbook" type="file" accept=".xlsx" disabled={busy||!propertyId} onChange={e=>{void pick(e.target.files?.[0]);e.target.value='';}}/>
 {filename&&<p className="text-sm">{filename}</p>}
 {rows&&<div className="space-y-2"><p className="font-medium">{rows.length} records passed preview. Review before registering.</p><div className="max-h-64 overflow-auto rounded border"><table className="w-full text-left text-sm"><thead><tr>{['Row','Meter code','Unit','Purpose','Type','Opening','Date'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.row} className="border-t"><td className="p-2">{r.row}</td><td className="p-2">{r.meterCode||'Auto'}</td><td className="p-2">{r.unitNumber||'—'}</td><td className="p-2">{meterPurposeLabel(r.purpose)}</td><td className="p-2">{r.meterType}</td><td className="p-2">{r.openingReading}</td><td className="p-2 whitespace-nowrap">{r.openingReadingDate}</td></tr>)}</tbody></table></div></div>}
 </div><DialogFooter><Button variant="outline" disabled={busy} onClick={()=>onOpenChange(false)}>Cancel</Button><Button variant="outline" disabled={busy||!propertyId||!file} onClick={()=>void preview()}>Validate & preview</Button><Button disabled={busy||!rows?.length} onClick={()=>void submit()}>{busy?'Processing…':'Register meters'}</Button></DialogFooter></DialogContent></Dialog><OperationFeedbackDialog feedback={feedback} onClose={acknowledge}/></>;
}
export function MeterInstallationDialog({meter,onClose}:{meter:WaterMeter|null;onClose:()=>void}){
 const [history,setHistory]=useState<MeterInstallation[]>([]),[image,setImage]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 useEffect(()=>{let active=true;setHistory([]);setImage('');setError('');if(!meter?.id)return;setLoading(true);void metersApi.installationHistory(meter.id).then(v=>{if(active)setHistory(v);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Cannot load installation history');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[meter?.id]);
 async function view(event:number,kind:'photo'|'evidence'){if(!meter?.id)return;try{setError('');const x=await metersApi.installationEvidence(meter.id,event,kind);if(x.mediaType!=='image/jpeg')throw new Error('Unsupported evidence type');setImage('data:image/jpeg;base64,'+x.base64);}catch(e){setError(e instanceof Error?e.message:'Cannot load evidence');}}
 return <Dialog open={!!meter} onOpenChange={v=>{if(!v)onClose();}}><DialogContent className="max-h-[85dvh] w-[calc(100vw-2rem)] overflow-auto"><DialogHeader><DialogTitle>Installation history · {meter?.meterName}</DialogTitle><DialogDescription>Original registration details and private evidence. This does not modify approved water readings.</DialogDescription></DialogHeader>
 {error&&<p role="alert" className="text-destructive text-sm">{error}</p>}
 {loading?<p>Loading…</p>:history.length?history.map(r=><div key={r.id} className="space-y-2 rounded border p-3 text-sm"><p className="font-semibold">{r.meterCode} · {meterPurposeLabel(r.purpose)}</p><p>Installed: {r.installationDate}</p><p>Opening: {r.openingReading} m³ on {r.openingReadingDate}</p><p>Registered: {new Date(r.registeredAt).toLocaleString('en-KE',{timeZone:'Africa/Nairobi'})}</p><p>Registered by account #{r.registeredBy}</p><div className="flex flex-wrap gap-2">{r.hasPhoto&&<Button variant="outline" size="sm" onClick={()=>void view(r.id,'photo')}>Meter photo</Button>}{r.hasEvidence&&<Button variant="outline" size="sm" onClick={()=>void view(r.id,'evidence')}>Installation evidence</Button>}</div></div>):<p className="text-sm text-muted-foreground">No registration audit is available for this legacy meter.</p>}
 {image&&<img src={image} alt="Installation evidence" className="max-h-72 w-full rounded object-contain"/>}<DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter></DialogContent></Dialog>;
}

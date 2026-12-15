'use client';
import {useState} from 'react';
import {apiRequest} from '@/api/https';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Checkbox} from '@/components/ui/checkbox';
import {MerchantStepUp,type SensitiveProof} from './MerchantStepUp';
import {toast} from 'sonner';
import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
export type ApplicationTarget={id:number;displayName:string;businessName:string;receivingNumber:string;businessShortcode:string|null;accountType:string};
const kinds=[['MERCHANT_CONFIRMATION','Merchant confirmation'],['BUSINESS_AUTHORIZATION','Business authorization (optional)'],['OTHER_SUPPORT','Other evidence (optional)']] as const;
const valid=(f:File)=>f.size>0&&f.size<=1048576&&['image/jpeg','image/png'].includes(f.type);
const encode=(f:File)=>new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]||'');r.onerror=reject;r.readAsDataURL(f);});
export function ProductionApplicationDialog({target,initialEvidence,onClose,onChanged}:{target:ApplicationTarget;initialEvidence?:Record<string,File>;onClose:()=>void;onChanged:()=>void}){
 const {user}=useAuth();
 const [files,setFiles]=useState<Record<string,File>>(initialEvidence??{}),[secrets,setSecrets]=useState({consumerKey:'',consumerSecret:'',passkey:''}),[declaration,setDeclaration]=useState(false),[busy,setBusy]=useState(false);
 const q=useQuery({queryKey:['merchant-ownership',user?.id,target.id],queryFn:()=>apiRequest<never,{ownershipStatus:string;evidence:{evidence_kind:string}[]}>({path:'/api/collections/ownership/'+target.id,method:'GET',retry:false}),retry:false});
 const existing=q.data?.evidence.some(e=>e.evidence_kind==='MERCHANT_CONFIRMATION')===true;
 const ready=q.isSuccess&&declaration&&(existing||!!files.MERCHANT_CONFIRMATION)&&Object.values(files).every(valid)&&Object.values(secrets).every(v=>v.trim());
 const close=()=>{if(!busy){setSecrets({consumerKey:'',consumerSecret:'',passkey:''});setFiles({});onClose();}};
 const submit=async(proof:SensitiveProof)=>{
  if(!ready)throw Error('Application incomplete');
  const evidence=await Promise.all(Object.entries(files).map(async([kind,file])=>({kind,base64:await encode(file)})));
  await apiRequest({path:'/api/collections/step-up/'+target.id+'/application-submission',method:'POST',body:{proof,credentials:secrets,evidence,declarationAccepted:true},retry:false,timeout:45000});
  setSecrets({consumerKey:'',consumerSecret:'',passkey:''});setFiles({});onChanged();toast.success('Application submitted',{description:'Credentials are encrypted and awaiting independent review. No payment was initiated.'});onClose();
 };
 return <Dialog open onOpenChange={v=>{if(!v)close();}}><DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl min-h-0 flex-col gap-0 overflow-hidden p-0" onEscapeKeyDown={e=>{if(busy)e.preventDefault();}} onInteractOutside={e=>{if(busy)e.preventDefault();}}>
 <DialogHeader className="border-b p-4 pr-12"><DialogTitle>Evidence, credentials & authorization</DialogTitle><DialogDescription>{target.displayName} · {target.accountType} {target.receivingNumber} · Final application step</DialogDescription></DialogHeader>
 <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
 <div className="rounded-lg border p-3 text-sm"><p className="font-medium">{target.businessName}</p><p>Production shortcode: {target.businessShortcode}</p><p className="text-muted-foreground">Credentials are encrypted on final submission. Independent ownership and configuration review is required before the provider connection can be tested.</p></div>
 {q.isError&&<p role="alert" className="text-sm text-destructive">Unable to check existing evidence. Refresh before submitting.</p>}
 {kinds.map(([kind,label])=><div key={kind} className="space-y-1"><Label htmlFor={'final-'+kind}>{label}</Label><Input id={'final-'+kind} type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e=>{const file=e.target.files?.[0];setFiles(old=>{const next={...old};if(file)next[kind]=file;else delete next[kind];return next;});}}/>{files[kind]&&<p className="text-xs text-muted-foreground">{valid(files[kind])?files[kind].name:'Use PNG or JPEG up to 1 MiB'}</p>}{kind==='MERCHANT_CONFIRMATION'&&existing&&<p className="text-xs text-muted-foreground">Existing confirmation on file. Add updated evidence if corrections were requested.</p>}</div>)}
 {(['consumerKey','consumerSecret','passkey'] as const).map(k=><div key={k} className="space-y-1"><Label htmlFor={'application-secret-'+k}>{k==='consumerKey'?'Consumer Key':k==='consumerSecret'?'Consumer Secret':'STK passkey'}</Label><Input id={'application-secret-'+k} type="password" autoComplete="off" maxLength={512} disabled={busy} value={secrets[k]} onChange={e=>setSecrets(old=>({...old,[k]:e.target.value}))}/></div>)}
 <label className="flex items-start gap-2 text-sm"><Checkbox checked={declaration} disabled={busy} onCheckedChange={v=>setDeclaration(v===true)}/>I confirm that the details are correct and I am authorized to use this merchant account.</label>
 <MerchantStepUp merchantId={target.id} purpose="APPLICATION_SUBMISSION" disabled={!ready} onAuthorize={submit} onBusy={setBusy} label="Authorize and submit application"/>
 <p className="text-xs text-muted-foreground">Draft configuration can be resumed later. Unsubmitted secrets and selected files are not saved on this device.</p></div>
 <DialogFooter className="border-t p-4"><Button variant="outline" disabled={busy} onClick={close}>Close</Button></DialogFooter></DialogContent></Dialog>;
}

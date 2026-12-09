import {useState} from 'react';
import {apiRequest} from '@/api/https';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {Input} from '@/components/ui/input';
import {Checkbox} from '@/components/ui/checkbox';
import {MerchantStepUp,type SensitiveProof} from './MerchantStepUp';
import {toast} from 'sonner';
export type ProductionTarget={id:number;displayName:string;businessName:string;accountType:string;receivingNumber:string;credentialsConfigured:boolean};
export function ProductionCredentialsDialog({target,onClose,onChanged}:{target:ProductionTarget;onClose:()=>void;onChanged:()=>void}){
 const [secrets,setSecrets]=useState({consumerKey:'',consumerSecret:'',passkey:''}),[show,setShow]=useState(false),[busy,setBusy]=useState(false);
 const close=()=>{if(!busy){setSecrets({consumerKey:'',consumerSecret:'',passkey:''});setShow(false);onClose();}};
 const save=async(proof:SensitiveProof)=>{
  await apiRequest({path:'/api/collections/step-up/'+target.id+'/production-credentials',method:'POST',body:{proof,credentials:secrets},retry:false,timeout:30000});
  setSecrets({consumerKey:'',consumerSecret:'',passkey:''});setShow(false);onChanged();toast.success('Credentials encrypted and submitted for independent approval. Payments remain disabled.');onClose();
 };
 return <Dialog open onOpenChange={v=>{if(!v)close();}}><DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-xl min-h-0 flex-col gap-0 overflow-hidden p-0" onEscapeKeyDown={e=>{if(busy)e.preventDefault();}} onInteractOutside={e=>{if(busy)e.preventDefault();}}><DialogHeader className="shrink-0 border-b p-4 pr-12"><DialogTitle>{target.credentialsConfigured?'Replace production credentials':'Connect production credentials'}</DialogTitle><DialogDescription>Authorize this merchant to submit a new credential version for independent approval. Live payments remain disabled.</DialogDescription></DialogHeader><div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"><div className="rounded-lg border p-3 text-sm"><p className="break-words font-medium">{target.businessName}</p><p>{target.accountType} {target.receivingNumber} · PRODUCTION</p><p className="text-xs text-muted-foreground">Previously stored credentials are never returned. Replacement requires the complete new credential set.</p></div>{(['consumerKey','consumerSecret','passkey'] as const).map(k=><div key={k} className="space-y-1"><Label htmlFor={'prod-'+k}>{k==='consumerKey'?'Consumer Key':k==='consumerSecret'?'Consumer Secret':'M-Pesa Online Passkey'}</Label><Input id={'prod-'+k} type={show?'text':'password'} autoComplete="off" value={secrets[k]} maxLength={512} disabled={busy} onChange={e=>setSecrets(old=>({...old,[k]:e.target.value}))}/></div>)}<label className="flex items-center gap-2 text-sm"><Checkbox checked={show} disabled={busy} onCheckedChange={v=>setShow(v===true)}/>Show entered credentials</label><MerchantStepUp merchantId={target.id} purpose="PRODUCTION_CREDENTIALS" disabled={!Object.values(secrets).every(v=>v.trim())} onAuthorize={save} onBusy={setBusy} label="Authorize and save credentials"/></div><DialogFooter className="shrink-0 border-t p-4"><Button variant="outline" disabled={busy} onClick={close}>Cancel</Button></DialogFooter></DialogContent></Dialog>;
}

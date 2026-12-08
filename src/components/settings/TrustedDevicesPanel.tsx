import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
import {Card,CardContent,CardHeader,CardTitle,CardDescription} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {ShieldCheck,Monitor,Smartphone,Loader2,Trash2} from 'lucide-react';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel} from '@/components/ui/alert-dialog';
import {toast} from 'sonner';
type Device={id:string;label:string;createdAt:string;lastUsedAt:string;expiresAt:string;current:boolean};
const path='/api/auth/trusted-devices';
function friendlyAgent(agent:string){
 const browser=/Edg\//.test(agent)?'Edge':/Firefox\//.test(agent)?'Firefox':/Chrome\//.test(agent)?'Chrome':/Safari\//.test(agent)?'Safari':'Browser';
 const os=/Android/.test(agent)?'Android':/iPhone|iPad/.test(agent)?'iOS':/Windows/.test(agent)?'Windows':/Macintosh/.test(agent)?'macOS':/Linux/.test(agent)?'Linux':'Unknown device';
 return browser+' · '+os;
}
export function TrustedDevicesPanel(){
 const {user}=useAuth(),qc=useQueryClient();
 const key=['trusted-devices',user?.id];
 const q=useQuery({queryKey:key,queryFn:()=>apiRequest<never,Device[]>({path,method:'GET',retry:false}),enabled:!!user?.id,retry:false});
 const [busy,setBusy]=useState(false);
 const [confirm,setConfirm]=useState<string|null>(null);
 const revoke=async(id?:string)=>{
   if(busy)return;setBusy(true);
   try{await apiRequest<never,void>({path:id?path+'/'+id:path,method:'DELETE',retry:false});toast.success('Device trust revoked. Future sign-ins require verification.');setConfirm(null);await qc.invalidateQueries({queryKey:key});}
   catch{toast.error('Could not revoke device trust. Try again.');}finally{setBusy(false);}
 };
 return <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5"/>Trusted devices</CardTitle><CardDescription>Private browsers trusted after a successful verification. Trust lasts up to 30 days. Removing trust does not terminate an existing login session.</CardDescription></CardHeader><CardContent className="space-y-3">
 {user?.role==='super_admin'?<p className="text-sm text-muted-foreground">Super administrators always require fresh MFA.</p>:q.isPending?<p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/>Loading devices…</p>:q.isError?<p role="alert" className="text-sm text-destructive">Unable to load trusted devices.</p>:q.data?.length===0?<p className="text-sm text-muted-foreground">No trusted browsers. You can trust a private browser after your next full verification.</p>:q.data?.map(d=><div className="flex flex-wrap items-center gap-3 rounded-xl border p-4" key={d.id}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">{/Android|iPhone|iPad/.test(d.label)?<Smartphone className="h-5 w-5"/>:<Monitor className="h-5 w-5"/>}</span><div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{friendlyAgent(d.label)} {d.current&&<Badge variant="secondary">This browser</Badge>}</p><p className="text-xs text-muted-foreground">Last used {new Date(d.lastUsedAt).toLocaleString()} · Expires {new Date(d.expiresAt).toLocaleDateString()}</p></div><Button disabled={busy} variant="outline" size="sm" className="ml-auto" onClick={()=>setConfirm(d.id)}>Remove trust</Button></div>)}
 {!!q.data?.length&&<Button variant="destructive" size="sm" disabled={busy} onClick={()=>setConfirm("all")}><Trash2/> Remove all device trust</Button>}
 <AlertDialog open={confirm!==null} onOpenChange={v=>{if(!v&&!busy)setConfirm(null);}}><AlertDialogContent className="w-[calc(100%-2rem)] rounded-xl"><AlertDialogHeader><AlertDialogTitle>{confirm==='all'?'Remove all device trust?':'Remove trust from this browser?'}</AlertDialogTitle><AlertDialogDescription>Future sign-ins will require extra verification. Existing active sessions are not individually terminated by this action.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><Button variant="destructive" disabled={busy} onClick={()=>void revoke(confirm==='all'?undefined:confirm??undefined)}>{busy?'Removing…':'Remove trust'}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
 </CardContent></Card>;
}

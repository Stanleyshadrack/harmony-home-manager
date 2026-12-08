import {useState,useRef} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {passkeysEnabled,listPasskeys,registerPasskey,removePasskey,sendPasskeyManagementCode,supportsPasskeys} from '@/lib/passkeys';
import {Fingerprint,KeyRound,Loader2} from 'lucide-react';
import {toast} from 'sonner';

export function PasskeyPanel(){
 const {user}=useAuth(),qc=useQueryClient();
 const visible=passkeysEnabled&&!!user&&!user.settlementOnly;
 const managed=user?.managedAuth===true;
 const query=useQuery({queryKey:['passkeys',user?.id],queryFn:listPasskeys,enabled:visible,retry:false});
 const [action,setAction]=useState<{kind:'register'}|{kind:'remove';id:string}|null>(null);
 const [password,setPassword]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const clear=()=>{if(lock.current)return;setPassword('');setCode('');setAction(null);setSent(false);setError('');};
 const begin=(next:NonNullable<typeof action>)=>{clear();setAction(next);};
 const send=async()=>{if(lock.current||!password||managed)return;lock.current=true;setBusy(true);setError('');
  try{if(!await sendPasskeyManagementCode(password))throw new Error('Verification unavailable');setSent(true);setCode('');toast.success('Verification email accepted by the mail service.');}
  catch{setError('The server did not confirm delivery. If you received a code, enter it below. Otherwise check your password and retry after one minute.');}
  finally{lock.current=false;setBusy(false);}
 };
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!action||lock.current||!password||!/^\d{6}$/.test(code))return;lock.current=true;setBusy(true);setError('');
  try{
   const ok=action.kind==='register'?await registerPasskey(password,code):await removePasskey(action.id,password,code);
   if(!ok)throw new Error('Operation not verified');
   toast.success(action.kind==='register'?'Passkey registered.':'Passkey removed.');
   setPassword('');setCode('');setSent(false);setAction(null);void qc.invalidateQueries({queryKey:['passkeys',user?.id]});
  }catch{setError(managed?'Verification failed or device prompt was cancelled. Use a fresh authenticator code. An enrolled authenticator is required for this management flow.':'Verification failed or device prompt was cancelled. Request a fresh email code before retrying.');setCode('');setSent(false);}
  finally{setPassword('');setBusy(false);lock.current=false;}
 };
 if(!user||user.settlementOnly)return null;
 return <Card><CardHeader><CardTitle className="flex items-center gap-2"><Fingerprint className="h-5 w-5 shrink-0"/>Passkeys</CardTitle><CardDescription>Set up a secure device credential for sign-in and unlocking your session. {managed?'Discoverable passkeys can sign in without a password.':'Personal-email accounts use a password plus a registered passkey instead of a sign-in email code.'} Your fingerprint, face or device PIN stays on your device.</CardDescription></CardHeader><CardContent className="space-y-4">
 {!passkeysEnabled?<p className="text-sm text-muted-foreground">Passkey setup is unavailable on this deployment. Contact your administrator.</p>:<>
 {query.isPending?<p role="status" className="text-sm text-muted-foreground">Loading registered passkeys…</p>:query.isError?<div role="alert" className="space-y-2 text-sm"><p>Unable to retrieve passkeys.</p><Button size="sm" variant="outline" onClick={()=>void query.refetch()}>Retry</Button></div>:query.data?.length===0?<p className="text-sm text-muted-foreground">No registered passkeys.</p>:query.data?.map((k,i)=><div key={k.credentialId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"><div className="min-w-0"><p className="flex items-center gap-2 font-medium"><KeyRound className="h-4 w-4 shrink-0"/>Passkey {i+1}</p><p className="text-xs text-muted-foreground">Created {new Date(k.createdAt).toLocaleDateString()} · {k.lastUsedAt?'Last used '+new Date(k.lastUsedAt).toLocaleString():'Not yet used'}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={()=>begin({kind:'remove',id:k.credentialId})}>Remove</Button></div>)}
 <Button disabled={busy||query.isPending||query.isError} onClick={()=>{if(!supportsPasskeys()){toast.error('Use a compatible browser on the secure Harmony website.');return;}begin({kind:'register'});}}><Fingerprint className="mr-2 h-4 w-4"/>Set up a passkey</Button>
 </>}
 <Dialog open={!!action} onOpenChange={v=>{if(!v)clear();}}><DialogContent className="flex w-[calc(100%-1rem)] max-w-md max-h-[calc(100dvh-1rem)] min-h-0 flex-col gap-0 overflow-hidden rounded-2xl p-0" onEscapeKeyDown={e=>{if(busy)e.preventDefault();}} onInteractOutside={e=>{if(busy)e.preventDefault();}}>
 <DialogHeader className="shrink-0 border-b p-4 pr-12"><DialogTitle>{action?.kind==='remove'?'Remove passkey':'Set up a passkey'}</DialogTitle><DialogDescription>{managed?'Confirm your password and authenticator code.':'Verify your password and a fresh code sent to your registered email address.'}</DialogDescription></DialogHeader>
 <form className="flex min-h-0 flex-col overflow-hidden" onSubmit={submit}><div className="min-h-0 space-y-3 overflow-y-auto p-4">
 <div className="space-y-1.5"><Label htmlFor="passkey-password">Current password</Label><Input id="passkey-password" type="password" required value={password} disabled={busy} onChange={e=>{setPassword(e.target.value);setCode('');setSent(false);}} autoComplete="current-password"/></div>
 {!managed&&<Button type="button" variant="outline" disabled={busy||!password||sent} onClick={()=>void send()}>{busy&&!sent?'Requesting…':sent?'Code requested':'Send verification code'}</Button>}
 {(managed||!!password)&&<div className="space-y-1.5"><Label htmlFor="passkey-code">{managed?'Authenticator code':'Email verification code'}</Label><Input id="passkey-code" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6} disabled={busy} value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,''))} autoComplete="one-time-code"/>{!managed&&<p className="text-xs text-muted-foreground">Enter the code from your email. The code expires after three minutes. <button className="text-primary underline" type="button" disabled={busy} onClick={()=>{setSent(false);setCode('');}}>Request another code</button></p>}</div>}
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 {busy&&<p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/>Verifying. Complete the device prompt if shown.</p>}
 </div><DialogFooter className="shrink-0 flex-row justify-end gap-2 border-t p-4 sm:space-x-0"><Button type="button" variant="outline" disabled={busy} onClick={clear}>Cancel</Button><Button type="submit" disabled={busy||!password||code.length!==6}>{action?.kind==='remove'?'Remove passkey':'Continue securely'}</Button></DialogFooter></form>
 </DialogContent></Dialog>
 </CardContent></Card>;
}

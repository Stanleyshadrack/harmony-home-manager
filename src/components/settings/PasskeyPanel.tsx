import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {Card,CardHeader,CardTitle,CardDescription,CardContent} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {passkeysEnabled,listPasskeys,registerPasskey,removePasskey} from '@/lib/passkeys';
import {toast} from 'sonner';
export function PasskeyPanel(){
 const {user}=useAuth(),qc=useQueryClient();
 const visible=passkeysEnabled&&user?.managedAuth===true;
 const query=useQuery({queryKey:['passkeys',user?.id],queryFn:listPasskeys,enabled:visible,retry:false});
 const [action,setAction]=useState<{kind:'register'}|{kind:'remove';id:string}|null>(null);
 const [password,setPassword]=useState(''),[code,setCode]=useState(''),[busy,setBusy]=useState(false);
 const clear=()=>{setPassword('');setCode('');setAction(null)};
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!action||busy)return;setBusy(true);
  try{
   const ok=action.kind==='register'?await registerPasskey(password,code):await removePasskey(action.id,password,code);
   if(!ok)throw new Error('Operation not verified');
   toast.success(action.kind==='register'?'Passkey registered.':'Passkey removed.');
   clear();void qc.invalidateQueries({queryKey:['passkeys',user?.id]});
  }catch{toast.error('Passkey action could not be verified. Check your credentials, device support and secure website address. Use a new authenticator code before retrying.');setCode('');}
  finally{setPassword('');setBusy(false)}
 };
 if(!visible)return null;
 return <Card><CardHeader><CardTitle>Passkeys</CardTitle><CardDescription>Sign in without a password using a discoverable passkey on a compatible device. Older security keys can still be used with a password. Device biometrics remain on the device. Authenticator enrollment remains available for recovery.</CardDescription></CardHeader><CardContent className="space-y-4">
 {query.isPending?<p>Loading registered passkeys…</p>:query.isError?<p role="alert">Unable to retrieve passkeys.</p>:query.data?.length===0?<p className="text-sm text-muted-foreground">No registered passkeys.</p>:query.data?.map((k,i)=><div key={k.credentialId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div><p className="font-medium">Passkey {i+1}</p><p className="text-sm text-muted-foreground">Created {new Date(k.createdAt).toLocaleDateString()} · {k.lastUsedAt?'Last used '+new Date(k.lastUsedAt).toLocaleString():'Not yet used'}</p></div><Button variant="outline" disabled={busy} onClick={()=>{clear();setAction({kind:'remove',id:k.credentialId})}}>Remove</Button></div>)}
 <Button disabled={busy} onClick={()=>{clear();setAction({kind:'register'})}}>Register a passkey</Button>
 {action&&<form onSubmit={submit} className="space-y-3 rounded-md border p-3"><h3 className="font-medium">{action.kind==='register'?'Confirm registration':'Confirm removal'}</h3><Label htmlFor="passkey-password">Current password</Label><Input id="passkey-password" type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/><Label htmlFor="passkey-totp">Current authenticator code</Label><Input id="passkey-totp" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6} value={code} onChange={e=>setCode(e.target.value)} autoComplete="one-time-code"/><div className="flex gap-2"><Button type="submit" disabled={busy}>{busy?'Verifying…':'Confirm'}</Button><Button type="button" variant="outline" disabled={busy} onClick={clear}>Cancel</Button></div></form>}
 </CardContent></Card>;
}

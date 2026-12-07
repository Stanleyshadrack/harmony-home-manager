import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useAuth } from '@/contexts/AuthContext';
import { tokenService } from '@/services/tokenService';
import { consumeUnlockDestination } from '@/services/sessionLock';
import type { JwtPayload } from '@/types/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { beginActivation,finishActivation,managedLogin,type Enrollment } from '@/lib/managedAuth';
import { Building2 } from 'lucide-react';
import { passkeysEnabled, signInWithPasskey } from '@/lib/passkeys';

export default function ManagedAccess({activation=false}:{activation?:boolean}){
  const [email,setEmail]=useState('');
  const [activationId,setActivationId]=useState('');
  const [credential,setCredential]=useState('');
  const [password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [factor,setFactor]=useState('');
  const [recovery,setRecovery]=useState(false);
  const [rememberMe,setRememberMe]=useState(false);
  const [passkey,setPasskey]=useState(false);
  const [enrollment,setEnrollment]=useState<Enrollment|null>(null);
  const [codes,setCodes]=useState<string[]|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const navigate=useNavigate();
  const {completeLogin}=useAuth();
  const request={email:email.trim().toLowerCase(),activationId:Number(activationId),credential};
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();if(busy)return;
    setError('');setBusy(true);
    try{
      if(activation){
        if(!enrollment){setEnrollment(await beginActivation(request));return;}
        if(password!==confirmation||password.length<12||new TextEncoder().encode(password).length>72){setError('Choose matching passwords with at least 12 characters and no more than 72 UTF-8 bytes.');return;}
        const result=await finishActivation({...request,password,code:factor});
        setCodes(result.recoveryCodes);setEnrollment(null);setCredential('');setPassword('');setConfirmation('');setFactor('');
      }else{
        const tokens=passkey?await signInWithPasskey(request.email,password):await managedLogin({email:request.email,password,factor,recovery});
        const claims=jwtDecode<JwtPayload>(tokens.accessToken);
        const homes:Record<string,string>={super_admin:'/admin-portal',landlord:'/dashboard',employee:'/employee-portal',tenant:'/tenant-portal'};
        if(!homes[String(claims.role).toLowerCase()])throw new Error('Invalid login');
        tokenService.setTokens(tokens,rememberMe);
        completeLogin(tokens.accessToken);
        navigate(consumeUnlockDestination(claims.email||claims.sub,homes[String(claims.role).toLowerCase()]),{replace:true});
      }
    }catch{setError(activation?'Activation could not be verified. Check the credential and authenticator code, or request a new credential.':'Sign-in could not be verified. Check your assigned identity and credentials, or contact your administrator.');}
    finally{setBusy(false);}
  };
  return <div className="min-h-screen flex items-center justify-center bg-background p-4">
    <Card className="w-full max-w-lg"><CardHeader className="space-y-3"><div className="flex items-center gap-2 text-primary"><Building2 className="h-6 w-6"/>Harmony Property Manager</div><CardTitle>{activation?'Activate your account':'Managed account sign-in'}</CardTitle><CardDescription>{activation?'Use the private activation credential issued by your administrator.':'Use your assigned identity, password and your enrolled authenticator, passkey or recovery code.'}</CardDescription></CardHeader><CardContent className="space-y-4">
      {codes?<div className="space-y-4"><h2 className="font-semibold">Save your recovery codes</h2><p className="text-sm">These codes are displayed once. Keep them offline and private. Each code can be used once.</p><div className="grid gap-2 rounded-md border p-3 font-mono text-sm">{codes.map(c=><span className="break-all select-all" key={c}>{c}</span>)}</div><Button className="w-full" onClick={()=>{setCodes(null);navigate('/managed-sign-in',{replace:true})}}>I have saved my codes</Button><p className="text-xs text-muted-foreground">When signing in, wait for a fresh authenticator code or use one of your recovery codes. The enrollment code cannot be reused.</p></div>:<form className="space-y-4" onSubmit={submit}>
        <div className="space-y-1"><Label htmlFor="system-email">System identity</Label><Input id="system-email" type="email" autoComplete="username" required maxLength={255} value={email} disabled={!!enrollment||busy} onChange={e=>setEmail(e.target.value)} /></div>
        {activation&&<>
          <div className="space-y-1"><Label htmlFor="activation-id">Activation ID</Label><Input id="activation-id" type="number" min="1" required value={activationId} disabled={!!enrollment||busy} onChange={e=>setActivationId(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="activation-code">Activation credential</Label><Input id="activation-code" type="password" autoComplete="off" required maxLength={128} value={credential} disabled={!!enrollment||busy} onChange={e=>setCredential(e.target.value)} /></div>
        </>}
        {(!activation||enrollment)&&<>
          <div className="space-y-1"><Label htmlFor="managed-password">{activation?'New password':'Password'}</Label><Input id="managed-password" type="password" autoComplete={activation?'new-password':'current-password'} required minLength={activation?12:undefined} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)}/></div>
          {activation&&<><div className="space-y-1"><Label htmlFor="password-confirm">Confirm password</Label><Input id="password-confirm" type="password" required autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></div>
          {enrollment&&<div className="space-y-2 rounded-md border p-3"><p className="text-sm">Scan this QR code with your authenticator application, or enter the setup key manually.</p><img className="mx-auto w-48 h-48 bg-white" alt="Authenticator enrollment QR code" src={enrollment.qrImage}/><p className="break-all font-mono text-sm select-all">{enrollment.secret}</p></div>}</>}
          {!activation&&passkeysEnabled&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={passkey} onChange={e=>{setPasskey(e.target.checked);setRecovery(false);setFactor('')}}/>Use a registered passkey</label>}
          {!activation&&!passkey&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={recovery} onChange={e=>{setRecovery(e.target.checked);setFactor('')}}/>Use a recovery code</label>}
          {!passkey&&<div className="space-y-1"><Label htmlFor="factor">{recovery?'Recovery code':'Six-digit authenticator code'}</Label><Input id="factor" required autoComplete="one-time-code" inputMode={recovery?'text':'numeric'} pattern={recovery?undefined:'[0-9]{6}'} maxLength={recovery?128:6} value={factor} onChange={e=>setFactor(e.target.value)} /></div>}
        </>}
        {!activation&&<div className="space-y-1"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rememberMe} disabled={busy} onChange={e=>setRememberMe(e.target.checked)}/>Remember me</label><p className="text-xs text-muted-foreground">Keep this browser signed in after closing it. Use only on a private device. Authentication, screen lock and expiry still apply.</p></div>}
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" disabled={busy} type="submit">{busy?'Verifying…':activation?(enrollment?'Complete activation':'Verify activation credential'):'Sign in'}</Button>
        {enrollment&&<Button type="button" variant="outline" disabled={busy} onClick={()=>{setEnrollment(null);setPassword('');setConfirmation('');setFactor('')}}>Restart enrollment</Button>}
      </form>}
      <div className="flex flex-wrap gap-3 text-sm"><Link className="text-primary underline" to="/auth">Other sign-in options</Link>{!activation&&<Link className="text-primary underline" to="/activate-account">Activate or recover account</Link>}</div>
    </CardContent></Card>
  </div>;
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useAuth } from '@/contexts/AuthContext';
import { tokenService, type AuthTokens } from '@/services/tokenService';
import { consumeUnlockDestination } from '@/services/sessionLock';
import type { JwtPayload } from '@/types/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { beginActivation,finishActivation,managedLogin,type Enrollment } from '@/lib/managedAuth';
import { Eye,EyeOff,Fingerprint } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { passkeysEnabled, signInWithPasskey, signInPasswordless } from '@/lib/passkeys';

export default function ManagedAccess({activation=false}:{activation?:boolean}){
  const [email,setEmail]=useState('');
  const [activationId,setActivationId]=useState('');
  const [credential,setCredential]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [confirmation,setConfirmation]=useState('');
  const [factor,setFactor]=useState('');
  const [recovery,setRecovery]=useState(false);
  const [rememberMe,setRememberMe]=useState(false);
  const [passkey,setPasskey]=useState(false);
  const [needsFactor,setNeedsFactor]=useState(false);
  const [trustDevice,setTrustDevice]=useState(false);
  const [enrollment,setEnrollment]=useState<Enrollment|null>(null);
  const [codes,setCodes]=useState<string[]|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const navigate=useNavigate();
  const {completeLogin}=useAuth();
  const request={email:email.trim().toLowerCase(),activationId:Number(activationId),credential};
  const finishLogin=(tokens:AuthTokens)=>{
    const claims=jwtDecode<JwtPayload>(tokens.accessToken);
    const homes:Record<string,string>={super_admin:'/admin-portal',landlord:'/dashboard',employee:'/employee-portal',tenant:'/tenant-portal'};
    const home=homes[String(claims.role).toLowerCase()];
    if(!home)throw new Error('Invalid login');
    tokenService.setTokens(tokens,rememberMe);
    completeLogin(tokens.accessToken);
    navigate(consumeUnlockDestination(claims.email||claims.sub,home),{replace:true});
  };
  const passwordless=async()=>{
    if(busy)return;setBusy(true);setError('');
    try{finishLogin(await signInPasswordless());}
    catch{setError('Passkey sign-in was not completed. Try again, or use your password and enrolled authenticator, recovery code or registered security key.');}
    finally{setBusy(false);}
  };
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
        if(passkey){finishLogin(await signInWithPasskey(request.email,password));}
        else{
          const result=await managedLogin({email:request.email,password,factor:needsFactor||recovery?factor:'',recovery,trustDevice});
          if(result.mfaRequired){setNeedsFactor(true);setFactor('');return;}
          finishLogin(result);
        }
      }
    }catch{setError(activation?'Activation could not be verified. Check the credential and authenticator code, or request a new credential.':'Sign-in could not be verified. Check your assigned identity and credentials, or contact your administrator.');}
    finally{setBusy(false);}
  };
  return <AuthShell wide={activation}>
    <Card className="w-full rounded-2xl shadow-sm"><CardHeader className="space-y-3"><CardTitle className="text-2xl">{activation?'Activate your account':'Managed account sign-in'}</CardTitle><CardDescription>{activation?'Use the private activation credential issued by your administrator.':'Use your assigned identity and password, or a registered passkey. We request extra verification when your browser is not trusted.'}</CardDescription></CardHeader><CardContent className="space-y-4">
      {codes?<div className="space-y-4"><h2 className="font-semibold">Save your recovery codes</h2><p className="text-sm">These codes are displayed once. Keep them offline and private. Each code can be used once.</p><div className="grid gap-2 rounded-md border p-3 font-mono text-sm">{codes.map(c=><span className="break-all select-all" key={c}>{c}</span>)}</div><Button className="w-full" onClick={()=>{setCodes(null);navigate('/managed-sign-in',{replace:true})}}>I have saved my codes</Button><p className="text-xs text-muted-foreground">When signing in, wait for a fresh authenticator code or use one of your recovery codes. The enrollment code cannot be reused.</p></div>:<form className="space-y-4" onSubmit={submit}>
        <div className="space-y-1"><Label htmlFor="system-email">System identity</Label><Input id="system-email" type="email" autoComplete="username" required maxLength={255} value={email} disabled={!!enrollment||busy} onChange={e=>{setEmail(e.target.value);setNeedsFactor(false);setFactor('');setTrustDevice(false)}} /></div>
        {activation&&<>
          <div className="space-y-1"><Label htmlFor="activation-id">Activation ID</Label><Input id="activation-id" type="number" min="1" required value={activationId} disabled={!!enrollment||busy} onChange={e=>setActivationId(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="activation-code">Activation credential</Label><Input id="activation-code" type="password" autoComplete="off" required maxLength={128} value={credential} disabled={!!enrollment||busy} onChange={e=>setCredential(e.target.value)} /></div>
        </>}
        {(!activation||enrollment)&&<>
          <div className="space-y-1"><Label htmlFor="managed-password">{activation?'New password':'Password'}</Label><div className="relative"><Input className="pr-12" id="managed-password" type={showPassword?"text":"password"} autoComplete={activation?'new-password':'current-password'} required minLength={activation?12:undefined} maxLength={72} value={password} onChange={e=>{setPassword(e.target.value);if(!activation){setNeedsFactor(false);setFactor('');setTrustDevice(false)}}}/><Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff/>:<Eye/>}</Button></div></div>
          {activation&&<><div className="space-y-1"><Label htmlFor="password-confirm">Confirm password</Label><Input id="password-confirm" type="password" required autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></div>
          {enrollment&&<div className="space-y-2 rounded-md border p-3"><p className="text-sm">Scan this QR code with your authenticator application, or enter the setup key manually.</p><img className="mx-auto w-48 h-48 bg-white" alt="Authenticator enrollment QR code" src={enrollment.qrImage}/><p className="break-all font-mono text-sm select-all">{enrollment.secret}</p></div>}</>}
          {!activation&&passkeysEnabled&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={passkey} onChange={e=>{setPasskey(e.target.checked);setRecovery(false);setFactor('');setNeedsFactor(false);setTrustDevice(false)}}/>Use password + registered security key (fallback)</label>}
          {!activation&&!passkey&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={recovery} onChange={e=>{setRecovery(e.target.checked);setFactor('');setTrustDevice(false)}}/>Use a recovery code</label>}
          {!passkey&&(activation||needsFactor||recovery)&&<div className="space-y-1"><Label htmlFor="factor">{recovery?'Recovery code':'Six-digit authenticator code'}</Label><Input id="factor" required autoComplete="one-time-code" inputMode={recovery?'text':'numeric'} pattern={recovery?undefined:'[0-9]{6}'} maxLength={recovery?128:6} value={factor} onChange={e=>setFactor(e.target.value)} /></div>}
        </>}
        {!activation&&needsFactor&&!passkey&&!recovery&&<label className="flex items-start gap-2 rounded-md border p-3 text-sm"><input type="checkbox" checked={trustDevice} disabled={busy} onChange={e=>setTrustDevice(e.target.checked)}/><span>Trust this private browser for 30 days<span className="block text-xs text-muted-foreground">Requires a verified authenticator code. Changing credentials or removing device trust requires verification again.</span></span></label>}
        {!activation&&<div className="space-y-1"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rememberMe} disabled={busy} onChange={e=>setRememberMe(e.target.checked)}/>Remember me</label><p className="text-xs text-muted-foreground">Keep this browser signed in after closing it. Use only on a private device. Authentication, screen lock and expiry still apply.</p></div>}
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" disabled={busy} type="submit">{busy?'Verifying…':activation?(enrollment?'Complete activation':'Verify activation credential'):'Sign in'}</Button>
        {enrollment&&<Button type="button" variant="outline" disabled={busy} onClick={()=>{setEnrollment(null);setPassword('');setConfirmation('');setFactor('')}}>Restart enrollment</Button>}
      </form>}
      {!activation&&passkeysEnabled&&<Button type="button" variant="outline" className="w-full" disabled={busy} onClick={passwordless}><Fingerprint className="h-5 w-5"/> Sign in with a passkey</Button>}
      <div className="flex flex-wrap gap-3 text-sm"><Link className="text-primary underline" to="/auth">Other sign-in options</Link>{!activation&&<Link className="text-primary underline" to="/activate-account">Activate or recover account</Link>}</div>
    </CardContent></Card>
  </AuthShell>;
}

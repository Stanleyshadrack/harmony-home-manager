import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {jwtDecode} from 'jwt-decode';
import {LockKeyhole,UnlockKeyhole,ShieldCheck,ShieldAlert,Fingerprint,Eye,EyeOff,Loader2,UserRound,ArrowRightLeft} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {HarmonyBrand} from '@/components/auth/AuthShell';
import {EmailOTPVerification} from '@/components/auth/EmailOTPVerification';
import {ThemeSwitcher} from '@/components/ThemeSwitcher';
import {readLockInfo,discardLockInfo,consumeUnlockDestination,maskIdentity,SESSION_LOCK_STATE_EVENT,retryServerLock,canRetryServerLock,lockSession} from '@/services/sessionLock';
import {useAuth} from '@/contexts/AuthContext';
import {tokenService,type AuthTokens} from '@/services/tokenService';
import {loginService} from '@/api/service/login.service';
import {managedLogin} from '@/lib/managedAuth';
import {passkeysEnabled,signInPasswordless,signInWithPasskey} from '@/lib/passkeys';
import {apiRequest} from '@/api/https';
import type {JwtPayload} from '@/types/auth';
const homes:Record<string,string>={super_admin:'/admin-portal',landlord:'/dashboard',employee:'/employee-portal',tenant:'/tenant-portal'};
export default function Locked(){
 const navigate=useNavigate();const {completeLogin,user}=useAuth();
 const [info,setInfo]=useState(readLockInfo),[now,setNow]=useState(()=>new Date()),[password,setPassword]=useState(''),[show,setShow]=useState(false),[factor,setFactor]=useState(''),[recovery,setRecovery]=useState(false),[needsFactor,setNeedsFactor]=useState(false),[emailOtp,setEmailOtp]=useState(false),[trust,setTrust]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const tick=window.setInterval(()=>setNow(new Date()),1000);const update=()=>setInfo(readLockInfo());window.addEventListener(SESSION_LOCK_STATE_EVENT,update);update();return()=>{window.clearInterval(tick);window.removeEventListener(SESSION_LOCK_STATE_EVENT,update);};},[]);
 useEffect(()=>{if(user&&!info)lockSession('manual',true,undefined,user);},[user,info]);
 const identity=info?.loginIdentity||info?.email||'';
 const managed=info?.managedAuth===true;
 const pending=info?.status==='pending';
 const usable=!!identity&&(!managed||!!info?.loginIdentity||!identity.endsWith('@managed.harmony.invalid'));
 const finish=async(tokens:AuthTokens)=>{
   const claims=jwtDecode<JwtPayload>(tokens.accessToken),role=String(claims.role).toLowerCase();
   if(!info||!homes[role]||(info.id?String(claims.userId)!==info.id:String(claims.email||claims.sub).toLowerCase()!==info.email.toLowerCase()))throw new Error('Use the account that was locked, or choose Switch account.');
   tokenService.setTokens(tokens,false);
   try{
     const actual=await apiRequest<never,{id:number;role:string}>({path:'/api/auth/me',method:'GET',retry:false});
     if(String(actual.id)!==String(claims.userId)||actual.role.toLowerCase()!==role)throw new Error('Account identity could not be verified.');
   }catch(err){tokenService.clearTokens();throw err;}
   const destination=consumeUnlockDestination(claims.email||claims.sub,homes[role],String(claims.userId));
   setPassword('');setFactor('');completeLogin(tokens.accessToken);navigate(destination,{replace:true});
 };
 const submit=async(e:React.FormEvent)=>{
   e.preventDefault();if(busy||pending||!usable)return;setBusy(true);setError('');
   try{
     if(managed){
       const result=await managedLogin({email:identity,password,factor:needsFactor||recovery?factor:'',recovery,trustDevice:trust&&!recovery});
       if(result.mfaRequired){setNeedsFactor(true);return;}
       await finish(result);
     }else{
       const result=await loginService({email:identity,password});
       if(result.mfaRequired){setPassword('');setEmailOtp(true);return;}
       await finish(result);
     }
   }catch(e){setError(e instanceof Error&&e.message.startsWith('Use the account')?e.message:'Unable to unlock. Check your credentials or use account recovery.');setFactor('');}
   finally{setBusy(false);}
 };
 const passkey=async(fallback=false)=>{
   if(busy||pending)return;setBusy(true);setError('');
   try{await finish(fallback?await signInWithPasskey(identity,password):await signInPasswordless());}
   catch(e){setError(e instanceof Error&&e.message.startsWith('Use the account')?e.message:'Passkey verification was not completed. Try your password or account recovery.');}
   finally{setBusy(false);}
 };
 const switchAccount=(recover=false)=>{if(pending)return;discardLockInfo();navigate(recover&&managed?'/activate-account':'/auth',{replace:true,state:recover?{recover:true}:undefined});};
 return <main className="relative flex min-h-[100dvh] min-w-0 flex-col overflow-x-hidden bg-background">
   <style>{`
     @keyframes harmony-lock-drift-a {
       0%, 100% { transform: translate3d(-7%, -5%, 0) scale(1); }
       50% { transform: translate3d(12%, 10%, 0) scale(1.12); }
     }
     @keyframes harmony-lock-drift-b {
       0%, 100% { transform: translate3d(8%, 8%, 0) scale(1.05); }
       50% { transform: translate3d(-12%, -9%, 0) scale(.94); }
     }
     @media (prefers-reduced-motion: no-preference) {
       .harmony-lock-glow-a { animation: harmony-lock-drift-a 28s ease-in-out infinite; }
       .harmony-lock-glow-b { animation: harmony-lock-drift-b 36s ease-in-out infinite; }
     }
   `}</style>
   <div aria-hidden="true" data-testid="lock-ambient-background" className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,.10),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,.12),transparent_55%)]">
     <div className="harmony-lock-glow-a absolute -inset-[18%] bg-[radial-gradient(ellipse_at_25%_35%,rgba(20,184,166,.18),transparent_46%)] dark:bg-[radial-gradient(ellipse_at_25%_35%,rgba(20,184,166,.23),transparent_46%)]"/>
     <div className="harmony-lock-glow-b absolute -inset-[18%] bg-[radial-gradient(ellipse_at_75%_65%,rgba(59,130,246,.12),transparent_45%)] dark:bg-[radial-gradient(ellipse_at_75%_65%,rgba(59,130,246,.20),transparent_45%)]"/>
   </div>
   <header className="relative flex items-center justify-between gap-3 px-4 py-2.5 sm:px-8"><HarmonyBrand/><ThemeSwitcher/></header>
   <div className="relative flex flex-1 flex-col items-center justify-center gap-3 px-4 py-2 sm:px-6 min-[761px]:gap-4">
    <div className="text-center"><p className="text-5xl font-semibold leading-none tracking-tight tabular-nums [@media(max-height:760px)]:text-4xl">{new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hour12:false}).format(now)}</p><p className="mt-1 text-sm text-muted-foreground">{new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(now)}</p></div>
    <section aria-labelledby="locked-title" className="flex w-full max-w-md min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 shadow-lg sm:p-6 [@media(max-height:760px)]:gap-3 [@media(max-height:760px)]:p-4">
     <div className="flex flex-col items-center gap-2 text-center"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary [@media(max-height:760px)]:h-10 [@media(max-height:760px)]:w-10"><LockKeyhole className="h-7 w-7" aria-hidden="true"/></span><h1 id="locked-title" className="text-2xl font-semibold tracking-tight [@media(max-height:760px)]:text-xl">Your session is locked</h1><p className="text-sm leading-relaxed text-muted-foreground">{info?.reason==='idle'?'Your screen locked after '+(info.idleMinutes??5)+' minute'+(info.idleMinutes===1?'':'s')+' of inactivity.':'Authenticate to return to your workspace.'}</p></div>
     {identity&&<div className="flex min-w-0 items-center gap-3 rounded-xl border bg-muted/40 p-2.5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-background text-muted-foreground"><UserRound className="h-5 w-5"/></span><div className="min-w-0"><p className="text-sm font-medium">Welcome back</p><p className="break-all text-xs text-muted-foreground">{maskIdentity(identity)}</p></div></div>}
     {pending?<p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/> Securing your previous session…</p>:info?.status==='unconfirmed'?<div role="alert" className="space-y-2 rounded-xl border border-amber-500/40 p-3 text-sm"><p className="flex items-start gap-2"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"/>Screen locked locally. Server revocation could not be confirmed. Reconnect and retry if available.</p>{canRetryServerLock()&&<Button variant="outline" size="sm" type="button" onClick={()=>void retryServerLock()}>Retry secure lock</Button>}</div>:null}
     {emailOtp?<EmailOTPVerification email={identity} maskEmail lockedAccountId={info?.id} allowTrust={info?.role!=='super_admin'} onBack={()=>setEmailOtp(false)} onSuccess={finish}/>:
     usable?<form className="space-y-3" onSubmit={submit}><div className="space-y-2"><Label htmlFor="unlock-password">Password</Label><div className="relative"><Input id="unlock-password" className="pr-12" type={show?'text':'password'} autoComplete="current-password" value={password} required disabled={pending||busy} onChange={e=>{setPassword(e.target.value);setNeedsFactor(false);setFactor('');setTrust(false)}}/><Button type="button" size="icon" variant="ghost" className="absolute right-0 top-0" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(v=>!v)}>{show?<EyeOff/>:<Eye/>}</Button></div></div>
     {managed&&<><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={recovery} disabled={busy||pending} onChange={e=>{setRecovery(e.target.checked);setFactor('');setTrust(false)}}/>Use recovery code</label>{(needsFactor||recovery)&&<div className="space-y-2"><Label htmlFor="unlock-factor">{recovery?'Recovery code':'Authenticator code'}</Label><Input id="unlock-factor" required autoComplete="one-time-code" inputMode={recovery?'text':'numeric'} pattern={recovery?undefined:'[0-9]{6}'} maxLength={recovery?128:6} value={factor} disabled={busy||pending} onChange={e=>setFactor(e.target.value)}/></div>}{needsFactor&&!recovery&&info?.role!=='super_admin'&&<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={trust} onChange={e=>setTrust(e.target.checked)}/>Trust this private browser for 30 days</label>}</>}
     <Button className="w-full" type="submit" disabled={busy||pending}>{busy?<Loader2 className="animate-spin"/>:<UnlockKeyhole/>}{busy?'Verifying…':'Unlock session'}</Button>
     {managed&&passkeysEnabled&&needsFactor&&<Button variant="ghost" className="w-full whitespace-normal" type="button" disabled={busy||pending||!password} onClick={()=>void passkey(true)}>Use password + registered security key</Button>}
     </form>:<Button className="w-full" disabled={pending||busy} onClick={()=>navigate(managed?'/managed-sign-in':'/auth',{replace:true})}>Sign in to unlock</Button>}
     {!emailOtp&&passkeysEnabled&&usable&&<Button variant="outline" className="w-full" disabled={pending||busy||(!managed&&!password)} onClick={()=>void passkey(!managed)}><Fingerprint/>{managed?'Unlock with passkey':'Unlock with password + passkey'}</Button>}
     {error&&<p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
     <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 border-t pt-2"><Button variant="link" className="h-auto min-h-11 px-0" disabled={pending||busy||emailOtp} onClick={()=>switchAccount()}><ArrowRightLeft/>Switch account</Button><Button variant="link" className="h-auto min-h-11 px-0" disabled={pending||busy||emailOtp} onClick={()=>switchAccount(true)}>Account recovery</Button></div>
    </section>
    <div className="flex items-center justify-center gap-2 text-center text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0 text-primary"/> Protected information stays hidden until you sign in.</div>
   </div>
   <footer className="relative shrink-0 pb-2 pt-1 text-center text-xs text-muted-foreground">Harmony Property Manager</footer>
 </main>;
}

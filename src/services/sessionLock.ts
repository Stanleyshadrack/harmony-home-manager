import { tokenService } from '@/services/tokenService';
import { jwtDecode } from 'jwt-decode';
import type {JwtPayload} from '@/types/auth';
const LOCK_KEY='apartment:session-lock';
const LOCK_EVENT='apartment:lock-event';
export const SESSION_LOCK_EVENT='apartment:request-lock';
export const SESSION_LOCK_CAPTURE_EVENT='apartment:capture-safe-drafts';
export const SESSION_LOCK_STATE_EVENT='apartment:lock-state';
export const SESSION_IDLE_MINUTES=5;
export const IDLE_LOCK_OPTIONS=[1,5,10,15,30,60] as const;
export type IdleLockMinutes=typeof IDLE_LOCK_OPTIONS[number];
export const SESSION_LOCK_PREFERENCE_EVENT='apartment:idle-lock-preference-changed';
const PREFIX='apartment:idle-lock-minutes:';
export function getIdleLockMax(role?:string,serverMax?:number){
 const roleMax=role==='super_admin'?15:role==='landlord'?30:60;
 return Math.max(1,Math.min(roleMax,Number.isFinite(serverMax)?Number(serverMax):60));
}
export function getIdleLockMinutes(userId:string|number,role?:string,serverMax?:number):IdleLockMinutes{
 const max=getIdleLockMax(role,serverMax);
 let value:number=SESSION_IDLE_MINUTES;
 try{const raw=localStorage.getItem(PREFIX+String(userId));if(raw!==null&&IDLE_LOCK_OPTIONS.includes(Number(raw) as IdleLockMinutes))value=Number(raw);}catch{}
 return [...IDLE_LOCK_OPTIONS].reverse().find(m=>m<=Math.min(value,max))??1;
}
export function setIdleLockMinutes(userId:string|number,minutes:IdleLockMinutes,role?:string,serverMax?:number){
 if(!IDLE_LOCK_OPTIONS.includes(minutes)||minutes>getIdleLockMax(role,serverMax))throw new Error('Invalid lock interval');
 localStorage.setItem(PREFIX+String(userId),String(minutes));window.dispatchEvent(new Event(SESSION_LOCK_PREFERENCE_EVENT));
}
export function isIdleLockPreferenceKey(key:string|null){return !!key?.startsWith(PREFIX);}
export type LockStatus='pending'|'confirmed'|'unconfirmed';
export type LockAccount={id:string;email:string;loginIdentity?:string;managedAuth?:boolean;role?:string};
export type LockInfo={id?:string;email:string;loginIdentity?:string;managedAuth?:boolean;role?:string;path:string;at:number;reason:'manual'|'idle'|'other-tab';idleMinutes?:number;lockId:string;status:LockStatus};
export type LockBroadcast={accountId:string;lockId:string;at:number;status:LockStatus};
let memoryLock:LockInfo|null=null;
let pendingCredentials:{accessToken:string|null;refreshToken:string|null;lockId:string}|null=null;
let inFlight:Promise<void>|null=null;
function readStored():LockInfo|null{
 try{const raw=sessionStorage.getItem(LOCK_KEY);return raw?JSON.parse(raw):null;}catch{return null;}
}
export function readLockInfo():LockInfo|null{
 const v=memoryLock??readStored();
 if(!v||(!v.email&&!v.id)||!v.path)return null;
 return {...v,status:v.status==='pending'&&!inFlight&&memoryLock===null?'unconfirmed':v.status??'unconfirmed',lockId:v.lockId??'legacy'};
}
function writeLock(info:LockInfo){
 memoryLock=info;try{sessionStorage.setItem(LOCK_KEY,JSON.stringify(info));}catch{}
 window.dispatchEvent(new Event(SESSION_LOCK_STATE_EVENT));
}
function broadcast(info:LockInfo){
 if(!info.id)return;
 try{localStorage.setItem(LOCK_EVENT,JSON.stringify({accountId:info.id,lockId:info.lockId,at:info.at,status:info.status} satisfies LockBroadcast));}catch{}
}
export function parseLockBroadcast(value:string|null):LockBroadcast|null{
 try{const v=JSON.parse(value??'null');return v&&typeof v.accountId==='string'&&typeof v.lockId==='string'&&Number.isFinite(v.at)&&['pending','confirmed','unconfirmed'].includes(v.status)?v:null;}catch{return null;}
}
export function isLockBroadcastKey(key:string|null){return key===LOCK_EVENT;}
export function accountFromToken(token:string|null):LockAccount|null{
 if(!token)return null;
 try{const c=jwtDecode<JwtPayload>(token);if(c.userId==null)return null;
 return {id:String(c.userId),email:c.email||c.sub,loginIdentity:c.loginIdentity,managedAuth:c.managedMfa===true,role:String(c.role).toLowerCase()};}catch{return null;}
}
export function maskIdentity(email:string){
 const [local,domain]=email.split('@');
 if(!local||!domain)return 'Your account';
 const maskedDomain=domain==='harmony-property-manager.co.ke'?domain:domain.slice(0,1)+'•••'+(domain.includes('.')?'.'+domain.split('.').pop():'');
 return local.slice(0,1)+'•••@'+maskedDomain;
}
function safePath(path:string,defaultPath:string){
 if(!path.startsWith('/')||path.startsWith('//')||path.includes('\\')||path.startsWith('/auth')||path.startsWith('/locked')||path.startsWith('/managed-sign-in')||path.startsWith('/activate-account'))return defaultPath;
 return path.split(/[?#]/,1)[0];
}
function finishStatus(lockId:string,status:LockStatus){
 const info=readLockInfo();if(!info||info.lockId!==lockId)return;
 const next={...info,status};writeLock(next);broadcast(next);
 if(status==='confirmed')pendingCredentials=null;
}
export function retryServerLock():Promise<void>{
 if(inFlight)return inFlight;
 const credentials=pendingCredentials;
 if(!credentials)return Promise.resolve();
 const info=readLockInfo();if(!info||info.lockId!==credentials.lockId)return Promise.resolve();
 finishStatus(credentials.lockId,'pending');
 inFlight=(async()=>{
   let result:LockStatus='unconfirmed';
   try{
     const response=await fetch('/api/auth/session-lock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accessToken:credentials.accessToken,refreshToken:credentials.refreshToken}),credentials:'same-origin',keepalive:true,signal:AbortSignal.timeout(10000),cache:'no-store'});
     const body=response.ok?await response.json():null;
     if(body?.revoked===true)result='confirmed';
   }catch{}finally{inFlight=null;finishStatus(credentials.lockId,result);}
 })();
 return inFlight;
}
export function canRetryServerLock(){return !!pendingCredentials&&!inFlight;}
export function applyRemoteLockStatus(event:LockBroadcast){
 const info=readLockInfo();if(info&&info.id===event.accountId&&info.lockId===event.lockId&&info.status!==event.status)writeLock({...info,status:event.status});
}
/** Capture permitted in-memory drafts, request server revocation, then erase usable browser tokens. */
export function lockSession(reason:LockInfo['reason']='manual',announce=true,idleMinutes?:number,account?:LockAccount,remote?:LockBroadcast){
 if(typeof window==='undefined'||readLockInfo())return;
 const accessToken=tokenService.getAccessToken(),refreshToken=tokenService.getRefreshToken();
 const signed=accountFromToken(accessToken);
 const owner=account??signed;
 if(!owner)return;
 const sameCredential=!signed||signed.id===owner.id;
 const info:LockInfo={id:owner.id,email:owner.email,loginIdentity:owner.loginIdentity,managedAuth:owner.managedAuth,role:owner.role,path:safePath(window.location.pathname,'/dashboard'),at:remote?.at??Date.now(),reason,idleMinutes,
 lockId:remote?.lockId??(typeof globalThis.crypto?.randomUUID==='function'?crypto.randomUUID():String(Date.now())+'-'+Math.random()),status:remote?.status??(sameCredential&&(accessToken||refreshToken)?'pending':'unconfirmed')};
 window.dispatchEvent(new CustomEvent(SESSION_LOCK_CAPTURE_EVENT,{detail:{accountId:owner.id,path:info.path}}));
 writeLock(info);
 if(announce)broadcast(info);
 if(!remote&&sameCredential&&(accessToken||refreshToken)){pendingCredentials={accessToken,refreshToken,lockId:info.lockId};void retryServerLock();}
 if(!sameCredential||(remote&&signed?.id!==owner.id))tokenService.detachTab();else tokenService.clearTokens();
 window.dispatchEvent(new Event(SESSION_LOCK_EVENT));
 // A remote tab may close before the revocation result arrives.
 if(remote?.status==='pending')window.setTimeout(()=>{const current=readLockInfo();if(current?.lockId===remote.lockId&&current.status==='pending')writeLock({...current,status:'unconfirmed'});},12000);
}
export function consumeUnlockDestination(email:string,defaultPath:string,userId?:string):string{
 const info=readLockInfo(),signed=accountFromToken(tokenService.getAccessToken());
 const same=!!info&&(info.id?info.id===String(userId??signed?.id??''):info.email.toLowerCase()===email.toLowerCase());
 clearLockMetadata();
 if(!same){window.dispatchEvent(new Event('apartment:discard-lock-drafts'));return defaultPath;}
 return safePath(info!.path,defaultPath);
}
function clearLockMetadata(){memoryLock=null;pendingCredentials=null;try{sessionStorage.removeItem(LOCK_KEY);}catch{}}
export function discardLockInfo(){clearLockMetadata();window.dispatchEvent(new Event('apartment:discard-lock-drafts'));}

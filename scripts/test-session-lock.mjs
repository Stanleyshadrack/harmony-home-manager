import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64');
const tokenUrl=asModule(await read('src/services/tokenService.ts'));
const {tokenService}=await import(tokenUrl);
const lockSource=(await read('src/services/sessionLock.ts')).replace("'@/services/tokenService'",JSON.stringify(tokenUrl)).replace("'jwt-decode'",JSON.stringify(import.meta.resolve('jwt-decode')));
const lock=await import(asModule(lockSource));
const drafts=await import(asModule(await read('src/services/safeLockDrafts.ts')));
class Storage{#map=new Map();getItem(k){return this.#map.get(k)??null;}setItem(k,v){this.#map.set(k,String(v));}removeItem(k){this.#map.delete(k);}}
const jwt=(id,email='owner@example.test')=>['e30',Buffer.from(JSON.stringify({sub:String(id),userId:id,email,role:'LANDLORD',iat:1,exp:9999999999})).toString('base64url'),'stub'].join('.');
function browser(){
 const w=new EventTarget();w.localStorage=new Storage();w.sessionStorage=new Storage();w.location={pathname:'/properties',search:'?private=value'};w.setTimeout=()=>0;
 globalThis.window=w;globalThis.localStorage=w.localStorage;globalThis.sessionStorage=w.sessionStorage;lock.discardLockInfo();drafts.clearSafeDrafts();return w;
}
test('five-minute default and role-specific caps preserve eligible preferences',()=>{
 browser();assert.equal(lock.getIdleLockMinutes(1,'tenant'),5);
 lock.setIdleLockMinutes(1,60,'tenant');assert.equal(lock.getIdleLockMinutes(1,'tenant'),60);
 assert.equal(lock.getIdleLockMinutes(1,'super_admin'),15);assert.equal(lock.getIdleLockMinutes(1,'landlord'),30);
 assert.equal(lock.getIdleLockMinutes(1,'tenant',10),10);assert.throws(()=>lock.setIdleLockMinutes(1,30,'super_admin'));assert.equal(lock.getIdleLockMax('super_admin',5),5);lock.setIdleLockMinutes(2,10,'super_admin');assert.equal(lock.getIdleLockMinutes(2,'super_admin'),10);
});
test('revocation starts before erasing tokens, metadata is minimal and only same user resumes',async()=>{
 const w=browser();const tokens={accessToken:jwt(1),refreshToken:'refresh-a'};tokenService.setTokens(tokens,true);
 let resolve;globalThis.fetch=(url,opts)=>{assert.equal(url,'/api/auth/session-lock');assert.equal(tokenService.getAccessToken(),tokens.accessToken);assert.deepEqual(JSON.parse(opts.body),tokens);return new Promise(r=>resolve=r);};
 lock.lockSession('idle',true,5,{id:'1',email:'owner@example.test',role:'landlord',firstName:'PRIVATE',phone:'PRIVATE'});
 assert.equal(tokenService.getAccessToken(),null);assert.equal(lock.readLockInfo().status,'pending');
 assert.equal(lock.readLockInfo().path,'/properties');assert.doesNotMatch(w.sessionStorage.getItem('apartment:session-lock'),/PRIVATE|refresh-a|private=value/);
 assert.equal(JSON.parse(w.localStorage.getItem('apartment:lock-event')).accountId,'1');
 const pending=lock.retryServerLock();resolve({ok:true,json:async()=>({revoked:true})});await pending;
 assert.equal(lock.readLockInfo().status,'confirmed');assert.equal(lock.canRetryServerLock(),false);
 tokenService.setTokens({accessToken:jwt(1),refreshToken:'fresh'},false);assert.equal(lock.consumeUnlockDestination('owner@example.test','/dashboard','1'),'/properties');
 assert.equal(lock.readLockInfo(),null);
});
test('offline revocation remains unconfirmed and retry is available',async()=>{
 browser();tokenService.setTokens({accessToken:jwt(2),refreshToken:'refresh-b'},false);
 globalThis.fetch=async()=>{throw new Error('offline');};
 lock.lockSession('manual');await lock.retryServerLock();
 assert.equal(lock.readLockInfo().status,'unconfirmed');assert.equal(lock.canRetryServerLock(),true);
 globalThis.fetch=async()=>({ok:true,json:async()=>({revoked:true})});await lock.retryServerLock();
 assert.equal(lock.readLockInfo().status,'confirmed');assert.equal(lock.canRetryServerLock(),false);
});
test('different account cannot restore previous workspace or erase persistent credentials',()=>{
 const w=browser();tokenService.setTokens({accessToken:jwt(9),refreshToken:'current'},true);
 lock.lockSession('other-tab',false,undefined,{id:'2',email:'old@example.test'}, {accountId:'2',lockId:'remote',at:Date.now(),status:'confirmed'});
 assert.equal(w.localStorage.getItem('refreshToken'),'current');
 assert.equal(lock.consumeUnlockDestination('owner@example.test','/dashboard','9'),'/dashboard');
});
test('masking and draft allowlists exclude credentials and financial values',()=>{
 browser();assert.equal(lock.maskIdentity('l001@harmony-property-manager.co.ke'),'l•••@harmony-property-manager.co.ke');
 assert.notEqual(lock.maskIdentity('alice@example.test'),'alice@example.test');
 drafts.saveSafeDraft('property-layout','1','/properties',{propertyType:'house',unitCapacity:'10',name:'private',password:'secret',address:'private'});
 assert.deepEqual(drafts.readSafeDraft('property-layout','1','/properties'),{propertyType:'house',unitCapacity:10});
 assert.equal(drafts.readSafeDraft('property-layout','2','/properties'),null);
 assert.equal(drafts.readSafeDraft('property-layout','1','/units'),null);
 assert.deepEqual(drafts.sanitizeLayoutDraft('unit-layout',{unitType:'studio',bedrooms:0,bathrooms:1,unitFloor:0,monthlyRent:9000,deposit:10000,unitNumber:'private'}),{unitType:'studio',bedrooms:0,bathrooms:1,unitFloor:0});
 assert.equal(drafts.sanitizeLayoutDraft('unit-layout',{unitType:'custom',customUnitType:'secret',bedrooms:1,bathrooms:1}),null);
 drafts.clearSafeDrafts();assert.equal(drafts.readSafeDraft('property-layout','1','/properties'),null);
});

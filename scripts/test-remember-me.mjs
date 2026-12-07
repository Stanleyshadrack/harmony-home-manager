import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../src/services/tokenService.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {tokenService}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
class MemoryStorage{
  #values=new Map();
  getItem(k){return this.#values.get(k)??null;}
  setItem(k,v){this.#values.set(k,String(v));}
  removeItem(k){this.#values.delete(k);}
}
const initial={accessToken:'access-a',refreshToken:'refresh-a'};
const rotated={accessToken:'access-b',refreshToken:'refresh-b'};
function browser(localStorage=new MemoryStorage(),sessionStorage=new MemoryStorage()){
  globalThis.window={localStorage,sessionStorage};return window;
}
test('unchecked session survives page reload but not a fresh browser session',()=>{
 const w=browser();tokenService.setTokens(initial,false);
 assert.equal(w.localStorage.getItem('accessToken'),null);
 assert.equal(tokenService.getAccessToken(),initial.accessToken);
 browser(w.localStorage,w.sessionStorage);assert.equal(tokenService.getRefreshToken(),initial.refreshToken);
 browser(w.localStorage);assert.equal(tokenService.getAccessToken(),null);
});
test('checked session survives fresh browser session and refresh',()=>{
 const w=browser();tokenService.setTokens(initial,true);
 browser(w.localStorage);assert.equal(tokenService.getAccessToken(),initial.accessToken);
 assert.equal(tokenService.rotateTokens(rotated,initial.refreshToken),true);
 assert.equal(window.localStorage.getItem('accessToken'),rotated.accessToken);
});
test('unchecked login clears previous persistent session and stays tab-only during refresh',()=>{
 const w=browser();tokenService.setTokens(initial,true);tokenService.setTokens(initial,false);
 assert.equal(tokenService.rotateTokens(rotated,initial.refreshToken),true);
 assert.equal(w.localStorage.getItem('refreshToken'),null);
 assert.equal(w.sessionStorage.getItem('refreshToken'),rotated.refreshToken);
});
test('logout clears remembered credentials and rejects late refresh',()=>{
 const w=browser();tokenService.setTokens(initial,true);tokenService.setActiveEmail('a@example.test');
 tokenService.clearTokens();assert.equal(tokenService.getAccessToken(),null);
 assert.equal(w.localStorage.getItem('refreshToken'),null);
 assert.equal(tokenService.getActiveEmail(),null);
 assert.equal(tokenService.rotateTokens(rotated,initial.refreshToken),false);
});
test('tab logout does not adopt another account or erase its later persistent login',()=>{
 const w=browser();tokenService.setTokens(initial,false);
 browser(w.localStorage);tokenService.setTokens(rotated,true);
 browser(w.localStorage,w.sessionStorage);assert.equal(tokenService.getAccessToken(),initial.accessToken);
 tokenService.clearTokens();assert.equal(tokenService.getAccessToken(),null);
 assert.equal(w.localStorage.getItem('accessToken'),rotated.accessToken);
});
test('existing legacy persistent tokens continue until explicit login or logout',()=>{
 const w=browser();w.localStorage.setItem('accessToken',initial.accessToken);w.localStorage.setItem('refreshToken',initial.refreshToken);
 assert.equal(tokenService.getAccessToken(),initial.accessToken);
 tokenService.setTokens(rotated,false);assert.equal(w.localStorage.getItem('accessToken'),null);
});

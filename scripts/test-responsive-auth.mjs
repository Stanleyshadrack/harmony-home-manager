// Local UI smoke test only, with mock APIs. No production account/data.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.AUTH_QA_URL||'http://127.0.0.1:3100';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw new Error('Use a local test server');
const browser=await chromium.launch({headless:true});
try{
 for(const width of [320,360,390,768,1024,1440])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:width<768?720:900},colorScheme:theme});
  await context.addInitScript(({theme})=>{localStorage.setItem('theme',theme);if(location.pathname==='/locked')sessionStorage.setItem('apartment:session-lock',JSON.stringify({id:'91',email:'owner@example.test',loginIdentity:'l001.emp001@harmony-property-manager.co.ke',managedAuth:false,role:'employee',path:'/properties',at:Date.now(),reason:'idle',idleMinutes:5,lockId:'qa-lock',status:'confirmed'}));},{theme});
  const page=await context.newPage();
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/system-maintenance/status')return route.fulfill({json:{enabled:false,message:'',enabledAt:null,updatedAt:null}});
    if(path==='/api/auth/login')return route.fulfill({json:{mfaRequired:true,accessToken:null,refreshToken:null}});
    return route.fulfill({status:401,json:{message:'Local test mock'}});
  });
  await page.goto(base+'/locked');await page.getByRole('heading',{name:'Your session is locked'}).waitFor();
  assert.equal(await page.locator('body').innerText().then(t=>t.includes('l001.emp001@')),false);
  const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
  assert.equal(await overflow(),false,'lock screen overflow '+width+' '+theme);
  await page.getByLabel('Password',{exact:true}).fill('mock-password');
  await page.getByRole('button',{name:'Unlock session'}).click();
  await page.getByRole('heading',{name:'Verify your sign-in'}).waitFor();
  assert.equal(await overflow(),false,'OTP overflow '+width+' '+theme);
  await page.evaluate(()=>sessionStorage.removeItem('apartment:session-lock'));
  await page.goto(base+'/auth');await page.locator('#email').waitFor();
  assert.equal(await overflow(),false,'login overflow '+width+' '+theme);
  if(process.env.NEXT_PUBLIC_IAM_MANAGED_AUTH_ENABLED==='true'){
   await page.goto(base+'/managed-sign-in');await page.locator('#system-email').waitFor();
   assert.equal(await overflow(),false,'managed login overflow '+width+' '+theme);
  }
  await context.close();console.log('PASS',width,theme);
 }
}finally{await browser.close();}

// Mock-only browser verification. No production account, credential or payment.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const base=process.env.COLLECTIONS_QA_URL||'http://127.0.0.1:3100';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw new Error('Use a local test server');
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:'owner@example.test',role:'LANDLORD',userId:91,exp:Math.floor(Date.now()/1000)+3600})+'.mock';
await mkdir('collections-qa-screenshots',{recursive:true});
const browser=await chromium.launch({headless:true});
try{
 for(const width of [320,360,390,768,1024,1366,1440,1920])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:width<768?720:900},colorScheme:theme,serviceWorkers:'block'});
  await context.addInitScript(({token,theme})=>{sessionStorage.setItem('accessToken',token);sessionStorage.setItem('refreshToken','mock-refresh');sessionStorage.setItem('apartment:tab-only-auth','true');localStorage.setItem('theme',theme);},{token,theme});
  const page=await context.newPage();
  const properties=[{id:11,name:'Heights',merchant_id:null,reserved_by_other_scope:false},{id:12,name:'LCM Apartments',merchant_id:null,reserved_by_other_scope:false},{id:13,name:'Example Property',merchant_id:null,reserved_by_other_scope:false}];
  const accounts=[];
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin!==new URL(base).origin)return route.abort();
   const p=url.pathname;
   if(!p.startsWith('/api/'))return route.continue();
   if(p==='/api/auth/me')return route.fulfill({json:{id:91,email:'owner@example.test',role:'LANDLORD',settlementOnly:false}});
   if(p==='/api/users/me')return route.fulfill({json:{id:91,firstName:'Example',lastName:'Owner'}});
   if(p==='/api/system-maintenance/status'||p==='/api/system-maintenance/me')return route.fulfill({json:{enabled:false,message:'',enabledAt:null,updatedAt:null}});
   if(p==='/api/subscriptions/features')return route.fulfill({json:{secureMessaging:false,reminders:false,financialReports:false}});
   if(p==='/api/collections/merchants/options')return route.fulfill({json:{properties,productionActivationEnabled:false}});
   if(p==='/api/collections/merchants'&&route.request().method()==='GET')return route.fulfill({json:{content:accounts,totalElements:accounts.length}});
   if(p==='/api/collections/merchants'&&route.request().method()==='POST'){
    const r=route.request().postDataJSON();assert.equal(r.integrationMode,'MANUAL');assert.equal(r.environment,'MANUAL');assert.deepEqual(r.propertyIds,[11,12]);assert.equal('consumerSecret' in r,false);
    const m={...r,id:21,status:'DRAFT',credentialsConfigured:false};accounts.push(m);properties.filter(p=>r.propertyIds.includes(p.id)).forEach(p=>p.merchant_id=21);return route.fulfill({json:m});
   }
   return route.fulfill({status:404,json:{message:'Mock endpoint not supplied'}});
  });
  try{
   await page.goto(base+'/settings');
   await page.getByRole('tab',{name:'Payment Integrations'}).click({timeout:30000});
   await page.getByRole('heading',{name:'M-Pesa collection accounts'}).waitFor();
   await page.getByRole('button',{name:'Add account'}).click();
   const dialog=page.getByRole('dialog');
   await dialog.getByLabel('Display name').fill('Example merchant');
   await dialog.getByLabel('Registered business name').fill('Example business');
   await dialog.getByLabel('Account type').selectOption('TILL');
   await dialog.getByLabel('Customer-facing Till number').fill('1234567');
   await dialog.getByLabel('Store number (optional)').fill('234567');
   await dialog.getByRole('button',{name:'Continue'}).click();
   await dialog.getByLabel('Search properties').fill('Heights');await dialog.getByRole('checkbox',{name:'Heights'}).check();
   await dialog.getByLabel('Search properties').fill('LCM');await dialog.getByRole('checkbox',{name:'LCM Apartments'}).check();
   await dialog.getByRole('button',{name:'Continue'}).click();
   const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   assert.equal(await overflow(),false,'wizard page overflow');
   await page.screenshot({path:'collections-qa-screenshots/review-'+width+'-'+theme+'.png'});
   await dialog.getByRole('button',{name:'Save draft'}).click();
   await page.getByText('Till 1234567',{exact:true}).waitFor();
   assert.equal(await overflow(),false,'registry page overflow');
   await page.screenshot({path:'collections-qa-screenshots/registry-'+width+'-'+theme+'.png'});
   console.log('PASS',width,theme);
  }catch(e){await page.screenshot({path:'collections-qa-screenshots/failure-'+width+'-'+theme+'.png'});console.log('Failure route:',new URL(page.url()).pathname);throw e;}
  finally{await context.close();}
 }
}finally{await browser.close();}

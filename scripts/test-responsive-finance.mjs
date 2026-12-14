// Isolated UI-only regression. Never contact production or use real financial data.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const base=process.env.FINANCE_QA_URL||'http://127.0.0.1:3100';
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Only local test server is allowed');
const browser=await chromium.launch({headless:true});
await mkdir('finance-qa-screenshots',{recursive:true});
const base64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const token=base64({alg:'HS256',typ:'JWT'})+'.'+base64({sub:'owner@example.test',userId:91,role:'LANDLORD',exp:Math.floor(Date.now()/1000)+7200})+'.test';
const fixture={id:10,reference:'00000000-0000-4000-8000-000000000010',description:'QA water pump repair',expense_date:'2026-12-08',due_date:null,amount:'2000.00',approved_amount:'1800.00',approval_status:'PARTIALLY_APPROVED',classification:'OPERATING',property_name:'QA Property A',category_name:'Repairs and maintenance',supplier_name:'QA supplier'};
const summary={total:1,submitted_amount:'2000.00',approved_amount:'1800.00',awaiting_review:0};
try{
 for(const width of [320,360,390,768,1024,1366,1440,1920])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:width<768?568:768},colorScheme:theme,serviceWorkers:'block'});
  await context.addInitScript(({theme,token})=>{localStorage.setItem('theme',theme);sessionStorage.setItem('accessToken',token);sessionStorage.setItem('refreshToken','test-refresh');sessionStorage.setItem('apartment:tab-only-auth','true');},{theme,token});
  let created=0,planned=0,funding=[];
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==new URL(base).origin)return route.abort();
   const p=u.pathname,m=route.request().method();
   if(!p.startsWith('/api/'))return route.continue();
   if(p==='/api/auth/me')return route.fulfill({json:{id:91,email:'owner@example.test',role:'LANDLORD',settlementOnly:false}});
   if(p==='/api/users/me')return route.fulfill({json:{id:91,firstName:'Example',lastName:'Owner'}});
   if(p==='/api/system-maintenance/status'||p==='/api/system-maintenance/me')return route.fulfill({json:{enabled:false,message:'',enabledAt:null,updatedAt:null}});
   if(p==='/api/subscriptions/features')return route.fulfill({json:{secureMessaging:false,financialReports:false,reminders:false}});
   if(p==='/api/expenses/scopes')return route.fulfill({json:[{landlord_id:1,company_name:'QA Company'}]});
   if(p==='/api/billing/summary')return route.fulfill({json:{outstanding:2000,unallocatedCredit:50,creditOffset:50,netOutstanding:1950,collected:100}});
   if(p==='/api/billing/invoice/my'||p==='/api/units')return route.fulfill({json:[]});
   if(p==='/api/expenses/1/outgoing-readiness')return route.fulfill({json:{accounts:funding,executionEnabled:false,sandboxExecutionEnabled:false,blockers:['VERIFIED_FUNDING_ACCOUNT_REQUIRED']}});
   if(p==='/api/expenses/1/funding-accounts'&&m==='POST'){const b=route.request().postDataJSON();assert.equal(b.shortcode,'123456');assert.equal(b.environment,'SANDBOX');assert.equal('consumerSecret' in b,false);funding=[{id:14,display_name:b.displayName,shortcode:b.shortcode,environment:b.environment,status:'UNVERIFIED'}];return route.fulfill({json:{id:14,status:'UNVERIFIED',executionEnabled:false}});}
   if(p==='/api/expenses/1/obligation-balances')return route.fulfill({json:{approved_obligations:'1800.00',planned_amount:'100.00',unplanned_amount:'1700.00',confirmed_paid_amount:null,confirmed_outstanding_amount:null,settlementTrackingEnabled:false}});
   if(p==='/api/expenses/1/operating-margin')return route.fulfill({json:{summary:{billed_revenue:'5000.00',approved_operating_expenses:'1800.00',approved_capital_expenses:'0.00',preliminary_margin:'3200.00',unapproved_expenses:0},properties:[],finalProfitAvailable:false}});
   if(p==='/api/expenses/1/options')return route.fulfill({json:{properties:[{id:1,name:'QA Property A'},{id:2,name:'QA Property B'}],units:[{id:3,property_id:1,unit_number:'A3'}],categories:[{id:1,name:'Repairs and maintenance',active:true,evidence_required:false,system_default:true}],suppliers:[{id:1,name:'QA supplier',active:true}],electronicPaymentsEnabled:false}});
   if(p==='/api/expenses/1'&&m==='GET')return route.fulfill({json:{items:[fixture],summary,page:0,size:25}});
   if(p==='/api/expenses/1'&&m==='POST'){created++;const b=route.request().postDataJSON();assert.equal(b.amount,'123.45');assert.equal(b.propertyId,1);assert.equal(b.categoryId,1);return route.fulfill({json:{id:11}});}
   if(p==='/api/payment-plans/1'&&m==='GET')return route.fulfill({json:{items:[],total:0,executionEnabled:false}});
   if(p==='/api/payment-plans/1'&&m==='POST'){planned++;const b=route.request().postDataJSON();assert.equal(b.expenseId,10);assert.equal(b.amount,'100.00');return route.fulfill({json:{id:12,status:'DRAFT',executionEnabled:false}});}
   return route.fulfill({status:404,json:{message:'No mock for this API'}});
  });
  const page=await context.newPage();
  const fit=async()=>{const d=page.getByRole('dialog').first();const b=await d.boundingBox();assert.ok(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=width+1&&b.y+b.height<=page.viewportSize().height+1,'Dialog exceeds viewport');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Page horizontal overflow');};
  const pick=async(label,query,option)=>{await page.getByRole('combobox',{name:label,exact:true}).click();const s=page.getByRole('combobox',{name:'Search '+label,exact:true});await s.fill(query);await page.getByRole('option',{name:option}).click();};
  await page.goto(base+'/billing');
  await page.getByRole('heading',{name:'Billing operations'}).waitFor();
  await page.getByText('KES 1,950',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Billing page horizontal overflow');
  if(width>=768){const tabs=page.getByRole('tablist',{name:'Billing sections'});assert.equal(await tabs.evaluate(el=>el.scrollWidth>el.clientWidth+1),false,'Billing navigation overflow');await page.getByRole('tab',{name:'Invoices',exact:true}).click();await page.getByRole('tab',{name:'Overview',exact:true}).click();}
  if([390,1366].includes(width))await page.screenshot({path:'finance-qa-screenshots/billing-'+width+'-'+theme+'.png'});
  await page.goto(base+'/expenses');
  try{await page.getByRole('heading',{name:'Expense register'}).waitFor();}
  catch(error){console.error('Finance register navigation failed',{path:new URL(page.url()).pathname,screen:(await page.locator('body').innerText()).slice(0,1200)});throw error;}
  assert.equal(new URL(page.url()).pathname,'/expenses');
  await page.getByText('KES 3,200.00',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Record expense',exact:true}).click();
  await pick('Property','Property A','QA Property A');
  await pick('Category','Repairs','Repairs and maintenance');
  await page.getByLabel('Description',{exact:true}).fill('QA test expense');
  await page.getByLabel('Amount (KES)',{exact:true}).fill('123.45');
  await fit();
  if([390,1366].includes(width))await page.screenshot({path:'finance-qa-screenshots/expense-step1-'+width+'-'+theme+'.png'});
  await page.getByRole('button',{name:'Continue',exact:true}).click();await fit();
  await page.getByRole('button',{name:'Back',exact:true}).click();
  assert.equal(await page.getByLabel('Amount (KES)',{exact:true}).inputValue(),'123.45');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  if([390,1366].includes(width))await page.screenshot({path:'finance-qa-screenshots/expense-step2-'+width+'-'+theme+'.png'});
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await page.getByText('Draft saved.',{exact:true}).waitFor();assert.equal(created,1);
  await page.goto(base+'/payment-centre');await page.getByRole('heading',{name:'Payment plans'}).waitFor();await page.getByText('KES 1,700.00',{exact:true}).waitFor();assert.equal(await page.getByText('Not tracked',{exact:true}).count(),2);
  await page.getByRole('button',{name:'Register funding account',exact:true}).click();
  await page.getByLabel('Account display name').fill('QA B2C account');await page.getByLabel('B2C shortcode').fill('123456');
  await page.getByRole('button',{name:'Register account',exact:true}).click();await page.getByText('QA B2C account',{exact:true}).waitFor();assert.equal(funding.length,1);
  await page.getByRole('button',{name:'New payment draft'}).click();
  await pick('Approved expense','water pump','QA water pump repair QA Property A · KES 1,800.00');
  await pick('Proposed method','CASH','CASH');
  await page.getByLabel('Amount (KES)',{exact:true}).fill('100.00');
  await page.getByLabel('Description',{exact:true}).fill('QA planning only');
  await page.getByRole('button',{name:'Continue',exact:true}).click();await fit();
  await page.getByRole('checkbox',{name:'I confirm the details for planning purposes only.'}).check();
  if([390,1366].includes(width))await page.screenshot({path:'finance-qa-screenshots/payment-review-'+width+'-'+theme+'.png'});
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await page.getByText('Payment draft saved. No funds transferred or reserved at the provider.',{exact:true}).waitFor();assert.equal(planned,1);
  await context.close();console.log('PASS finance browser',width,theme);
 }
}finally{await browser.close();}

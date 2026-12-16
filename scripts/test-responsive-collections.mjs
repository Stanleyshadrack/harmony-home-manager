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
  const properties=[{id:11,name:'Heights',merchant_id:99,reserved_by_other_scope:false,registered_count:1,default_account_name:'Existing synthetic default'},{id:12,name:'LCM Apartments',merchant_id:null,reserved_by_other_scope:false},{id:13,name:'Example Property',merchant_id:null,reserved_by_other_scope:false}];
  const accounts=[{id:22,displayName:'Synthetic production merchant',businessName:'Example verified business',accountType:'PAYBILL',receivingNumber:'987654',businessShortcode:'987654',storeNumber:null,headOfficeNumber:null,integrationMode:'DARAJA',environment:'PRODUCTION',referenceStrategy:'TENANT',status:'PENDING_VERIFICATION',credentialsConfigured:false,propertyIds:[13],ownershipStatus:'VERIFIED'},{id:24,displayName:'Draft deletion test',businessName:'Draft business',accountType:'PAYBILL',receivingNumber:'765432',businessShortcode:'765432',storeNumber:null,headOfficeNumber:null,integrationMode:'DARAJA',environment:'PRODUCTION',referenceStrategy:'INVOICE',status:'DRAFT',credentialsConfigured:false,propertyIds:[13],ownershipStatus:'NOT_SUBMITTED'},{id:25,displayName:'Failed connection deletion test',businessName:'Failed business',accountType:'PAYBILL',receivingNumber:'765433',businessShortcode:'765433',integrationMode:'DARAJA',environment:'PRODUCTION',referenceStrategy:'INVOICE',status:'PENDING_VERIFICATION',credentialsConfigured:true,credentialApprovalStatus:'APPROVED',propertyIds:[13],ownershipStatus:'VERIFIED'}], evidence=[];let pendingAmendment;let removeCalls=0;let failedRemoveCalls=0;
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin!==new URL(base).origin)return route.abort();
   const p=url.pathname;
   if(!p.startsWith('/api/'))return route.continue();
   if(p==='/api/auth/me')return route.fulfill({json:{id:91,email:'owner@example.test',role:'LANDLORD',settlementOnly:false}});
   if(p==='/api/users/me')return route.fulfill({json:{id:91,firstName:'Example',lastName:'Owner'}});
   if(p==='/api/system-maintenance/status'||p==='/api/system-maintenance/me')return route.fulfill({json:{enabled:false,message:'',enabledAt:null,updatedAt:null}});
   if(p==='/api/subscriptions/features')return route.fulfill({json:{secureMessaging:false,reminders:false,financialReports:false}});
   if(/^\/api\/collections\/step-up\/\d+\/application-progress$/.test(p)){
    const id=Number(p.split('/')[4]);const m=accounts.find(m=>m.id===id);
    if(!m)return route.fulfill({status:404,json:{}});
    return route.fulfill({json:{status:m.status,ownershipStatus:m.ownershipStatus??'NOT_SUBMITTED',ownershipVerified:m.ownershipStatus==='VERIFIED',credentialApproved:id===25,propertyScopeValid:true,oauthOutcome:id===25?'AUTH_REJECTED':'NOT_TESTED',unsuccessfulRemovalAllowed:id===25,oauthVerified:false,eligibilityCurrent:false,productionActivationEnabled:false,emergencyReviewClear:true,amendmentAllowed:m.environment==='PRODUCTION'&&m.status==='PENDING_VERIFICATION'&&(m.ownershipStatus==='UNDER_REVIEW'||m.credentialApprovalStatus==='PENDING_APPROVAL'),activationApprovalStatus:'NOT_REQUESTED',providerEvidenceStatus:'NOT_SUBMITTED',selectedDestinationCount:0,enabledDestinationCount:0,pendingDestinationCount:0,selectableDestinationCount:0}});
   }
   if(p==='/api/collections/merchants/options')return route.fulfill({json:{properties,productionActivationEnabled:false,productionCredentialSubmissionEnabled:true}});
   if(p==='/api/collections/merchants'&&route.request().method()==='GET')return route.fulfill({json:{content:accounts,totalElements:accounts.length}});
   if(p==='/api/collections/step-up/25/begin'&&route.request().method()==='POST'){const body=route.request().postDataJSON();assert.equal(body.purpose,'APPLICATION_REMOVAL');assert.equal(body.method,'TOTP');return route.fulfill({json:{challengeId:'a0000000-0000-4000-8000-000000000025',method:'TOTP',optionsJson:null,expiresInSeconds:180}});}
   if(p==='/api/collections/step-up/25/application-removal'&&route.request().method()==='POST'){const body=route.request().postDataJSON();assert.equal(body.confirmed,true);assert.equal(body.proof.challengeId,'a0000000-0000-4000-8000-000000000025');assert.equal(body.proof.totp,'123456');failedRemoveCalls++;accounts.splice(accounts.findIndex(m=>m.id===25),1);return route.fulfill({json:{removed:true,status:'RETIRED'}});}
   if(p==='/api/collections/merchants/24/remove'&&route.request().method()==='POST'){removeCalls++;const index=accounts.findIndex(m=>m.id===24&&m.status==='DRAFT');assert.ok(index>=0);accounts.splice(index,1);return route.fulfill({json:{removed:true}});}
   if(p==='/api/collections/merchants'&&route.request().method()==='POST'){
    const r=route.request().postDataJSON();if(r.environment==='PRODUCTION'){assert.equal(r.integrationMode,'DARAJA');assert.equal(r.businessShortcode,'887766');assert.deepEqual(r.propertyIds,[13]);assert.equal('consumerSecret' in r,false);const m={...r,id:23,status:'DRAFT',ownershipStatus:'NOT_SUBMITTED',credentialsConfigured:false};accounts.push(m);return route.fulfill({json:m});}assert.equal(r.integrationMode,'MANUAL');assert.equal(r.environment,'MANUAL');assert.deepEqual(r.propertyIds,[11,12]);assert.equal('consumerSecret' in r,false);
    const m={...r,id:21,status:'DRAFT',credentialsConfigured:false};accounts.push(m);properties.filter(p=>r.propertyIds.includes(p.id)).forEach(p=>p.merchant_id=21);return route.fulfill({json:m});
   }
   if(p==='/api/collections/step-up/approvals')return route.fulfill({json:[{request_id:'a0000000-0000-4000-8000-000000000031',merchant_id:22,landlord_id:11,company_id:10,maker_user_id:91,ownership_round:1,credential_version:1,created_at:'2026-12-09T00:00:00Z',business_name:'Example verified business',account_type:'PAYBILL',receiving_number:'987654',approval_status:'PENDING_APPROVAL'}]});
   if(p==='/api/collections/ownership/23')return route.fulfill({json:{ownershipStatus:'NOT_SUBMITTED',reviewRound:0,evidence:[],reviews:[]}});
   if(p==='/api/collections/step-up/23/begin'&&route.request().method()==='POST'){const body=route.request().postDataJSON();assert.equal(body.purpose,'APPLICATION_SUBMISSION');assert.equal(body.method,'TOTP');return route.fulfill({json:{challengeId:'a0000000-0000-4000-8000-000000000024',method:'TOTP',optionsJson:null,expiresInSeconds:180}});}
   if(p==='/api/collections/step-up/23/application-submission'&&route.request().method()==='POST'){const body=route.request().postDataJSON();assert.equal(body.proof.challengeId,'a0000000-0000-4000-8000-000000000024');assert.equal(body.proof.totp,'123456');assert.equal(body.evidence.length,1);assert.equal(body.evidence[0].kind,'MERCHANT_CONFIRMATION');assert.equal(body.declarationAccepted,true);const m=accounts.find(m=>m.id===23);Object.assign(m,{status:'PENDING_VERIFICATION',ownershipStatus:'UNDER_REVIEW',credentialsConfigured:true,credentialApprovalStatus:'STAGED_PENDING_OWNERSHIP'});return route.fulfill({json:m});}
   if(p==='/api/collections/step-up/22/begin'&&route.request().method()==='POST'){
    const body=route.request().postDataJSON();
    if(body.purpose==='APPLICATION_AMENDMENT'){
     assert.equal(body.method,'TOTP');assert.equal(body.proposedDetails.displayName,'Corrected merchant label');assert.equal(body.proposedDetails.businessName,'Corrected business name');assert.equal(body.proposedDetails.receivingNumber,'987655');assert.equal(body.proposedDetails.businessShortcode,'987655');assert.equal(body.proposedDetails.manualAccountReference,'ABC123');assert.deepEqual(body.proposedDetails.propertyIds,[12]);
     pendingAmendment=body.proposedDetails;
     return route.fulfill({json:{challengeId:'a0000000-0000-4000-8000-000000000023',method:'TOTP',optionsJson:null,expiresInSeconds:180}});
    }
    assert.equal(body.purpose,'PRODUCTION_CREDENTIALS');assert.equal(body.method,'TOTP');
    assert.equal('credentials' in body,false);return route.fulfill({json:{challengeId:'a0000000-0000-4000-8000-000000000022',method:'TOTP',optionsJson:null,expiresInSeconds:180}});
   }
   if(p==='/api/collections/step-up/22/production-credentials'&&route.request().method()==='POST'){
    const body=route.request().postDataJSON();assert.equal(body.proof.challengeId,'a0000000-0000-4000-8000-000000000022');assert.equal(body.proof.totp,'123456');assert.equal(body.credentials.consumerSecret,'synthetic-secret');
    const m=accounts.find(m=>m.id===22);m.credentialsConfigured=true;m.credentialApprovalStatus='PENDING_APPROVAL';return route.fulfill({json:m});
   }
   if(p==='/api/collections/step-up/22/application-amendment'&&route.request().method()==='POST'){
    const body=route.request().postDataJSON();assert.equal(body.proof.challengeId,'a0000000-0000-4000-8000-000000000023');assert.equal(body.proof.totp,'123456');assert.deepEqual(body.details,pendingAmendment);assert.equal(body.declarationAccepted,true);
    const m=accounts.find(m=>m.id===22);Object.assign(m,body.details,{ownershipStatus:'UNDER_REVIEW',credentialApprovalStatus:'STAGED_PENDING_OWNERSHIP'});return route.fulfill({json:m});
   }
   if(p==='/api/collections/ownership/21')return route.fulfill({json:{ownershipStatus:accounts.find(m=>m.id===21)?.ownershipStatus??'NOT_SUBMITTED',reviewRound:accounts.find(m=>m.id===21)?.status==='PENDING_VERIFICATION'?1:0,evidence,reviews:[]}});
   if(p==='/api/collections/ownership/21/evidence'&&route.request().method()==='POST'){
    const r=route.request().postDataJSON();assert.equal(r.kind,'MERCHANT_CONFIRMATION');assert.ok(r.base64.length>20);
    const e={id:'a0000000-0000-4000-8000-000000000001',evidence_kind:r.kind,byte_size:100,created_at:'2026-12-09T00:00:00Z'};
    evidence.push(e);return route.fulfill({json:{id:e.id,kind:r.kind}});
   }
   if(p==='/api/collections/merchants/21/submit'&&route.request().method()==='POST'){
    assert.equal(evidence.length,1);const m=accounts.find(m=>m.id===21);m.status='PENDING_VERIFICATION';m.ownershipStatus='UNDER_REVIEW';return route.fulfill({json:m});
   }
   return route.fulfill({status:404,json:{message:'Mock endpoint not supplied'}});
  });
  try{
   await page.goto(base+'/settings');
   await page.getByRole('tab',{name:'Payment Integrations'}).click({timeout:30000});
   await page.getByRole('heading',{name:'M-Pesa collection accounts'}).waitFor();
   const draftCard=page.getByRole('article',{name:'Merchant application MPA-24'});
   await draftCard.getByRole('button',{name:'Delete application',exact:true}).click();
   const deletion=page.getByRole('dialog',{name:'Delete application?'});
   await deletion.getByText(/Draft deletion test/).waitFor();
   await deletion.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(removeCalls,0);
   await draftCard.getByRole('button',{name:'Delete application',exact:true}).click();
   await deletion.getByRole('button',{name:'Delete application',exact:true}).click();
   await draftCard.waitFor({state:'detached'});
   assert.equal(removeCalls,1);
   const failedCard=page.getByRole('article',{name:'Merchant application MPA-25'});
   await failedCard.getByRole('button',{name:'Delete application',exact:true}).click();
   await deletion.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(failedRemoveCalls,0);
   await failedCard.getByRole('button',{name:'Delete application',exact:true}).click();
   await deletion.getByRole('checkbox').check();
   await deletion.getByLabel('Verification method').selectOption('TOTP');
   await deletion.getByLabel('Current Harmony password').fill('synthetic-password');
   await deletion.getByLabel('Authenticator code').fill('123456');
   await deletion.getByRole('button',{name:'Authorize deletion',exact:true}).click();
   await failedCard.waitFor({state:'detached'});
   assert.equal(failedRemoveCalls,1);
   assert.equal(await page.getByRole('article',{name:'Merchant application MPA-22'}).getByRole('button',{name:'Delete application',exact:true}).count(),0);
   await page.getByRole('button',{name:'Add account'}).click();
   const dialog=page.getByRole('dialog');
   await dialog.getByLabel('Display name').fill('Example merchant');
   await dialog.getByLabel('Registered business name').fill('Example business');
   await dialog.getByLabel('Account type').selectOption('TILL');
   await dialog.getByLabel('Customer-facing Till number').fill('1234567');
   await dialog.getByLabel('Store number (optional)').fill('234567');
   await dialog.getByRole('button',{name:'Continue'}).click();
   await dialog.getByLabel('Search properties').fill('Heights');await dialog.getByText('1 registered account(s) · Default: Existing synthetic default',{exact:true}).waitFor();await dialog.getByRole('checkbox',{name:'Heights'}).check();
   await dialog.getByLabel('Search properties').fill('LCM');await dialog.getByRole('checkbox',{name:'LCM Apartments'}).check();
   await dialog.getByRole('button',{name:'Continue'}).click();
   const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   assert.equal(await overflow(),false,'wizard page overflow');
   await page.screenshot({path:'collections-qa-screenshots/review-'+width+'-'+theme+'.png'});
   await dialog.getByRole('button',{name:'Save draft'}).click();
   await page.getByText('Till 1234567',{exact:true}).waitFor();
   assert.equal(await overflow(),false,'registry page overflow');
   await page.screenshot({path:'collections-qa-screenshots/registry-'+width+'-'+theme+'.png'});
   await page.getByRole('button',{name:'Ownership evidence',exact:true}).filter({visible:true}).last().click();
   await dialog.getByLabel('Evidence image (PNG or JPEG, max 1 MiB)').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/hI0AAAAASUVORK5CYII=','base64')});
   await dialog.getByRole('button',{name:'Upload evidence'}).click();
   await dialog.getByRole('button',{name:'Download',exact:true}).waitFor();
   assert.equal(await overflow(),false,'ownership page overflow');
   await page.screenshot({path:'collections-qa-screenshots/ownership-'+width+'-'+theme+'.png'});
   await dialog.getByRole('button',{name:'Close',exact:true}).last().click();
   await page.getByRole('button',{name:'Submit for verification'}).click();
   await dialog.getByRole('button',{name:'Submit',exact:true}).click();
   await page.getByText('Ownership: UNDER REVIEW',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Connect production credentials'}).click();
   await dialog.getByLabel('Consumer Key',{exact:true}).fill('synthetic-key');
   await dialog.getByLabel('Consumer Secret',{exact:true}).fill('synthetic-secret');
   await dialog.getByLabel('M-Pesa Online Passkey',{exact:true}).fill('synthetic-pass');
   await dialog.getByLabel('Verification method').selectOption('TOTP');
   await dialog.getByLabel('Current Harmony password').fill('synthetic-password');
   await dialog.getByLabel('Authenticator code').fill('123456');
   assert.equal(await overflow(),false,'credential authorization page overflow');
   // Do not capture credentials/factor inputs, even synthetic ones.
   await dialog.getByRole('button',{name:'Authorize and save credentials'}).click();
   const productionCard=page.getByRole('article',{name:'Merchant application MPA-22'});
   await productionCard.getByRole('heading',{name:'Waiting for Super Admin'}).waitFor();
   assert.equal(await productionCard.getByRole('button',{name:'Edit merchant details',exact:true}).count(),1);
   assert.equal(await productionCard.getByRole('button',{name:'View application',exact:true}).count(),1);
   await productionCard.getByText('Advanced verification details and audit history',{exact:true}).click();
   await page.getByText('Approval: PENDING APPROVAL',{exact:true}).waitFor({state:'attached'});
   await page.getByText('Production credential vault & history',{exact:true}).click();
   await page.getByRole('button',{name:'Replace production credentials'}).waitFor();
   await page.getByText('Approval: PENDING APPROVAL',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Approval history',exact:true}).click();
   await page.getByRole('button',{name:'View decision',exact:true}).click();
   await dialog.getByText('Request a0000000-0000-4000-8000-000000000031',{exact:true}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Authorize approval decision'}).count(),0);
   assert.equal(await overflow(),false,'approval history overflow');
   await dialog.getByRole('button',{name:'Close',exact:true}).last().click();
   await page.getByRole('button',{name:'Edit merchant details',exact:true}).click();
   await dialog.getByLabel('Display name',{exact:true}).fill('Corrected merchant label');
   await dialog.getByLabel('Registered business name').fill('Corrected business name');
   await dialog.getByLabel('Paybill receiving number').fill('987655');
   await dialog.getByLabel('Approved business shortcode').fill('987655');
   await dialog.getByLabel('Proposed reference strategy').selectOption('MANUAL');
   await dialog.getByLabel('Manual account reference').fill('ABC123');
   await dialog.getByLabel('Description (optional)').fill('Corrected description');
   await dialog.getByRole('button',{name:'Continue'}).click();
   await dialog.getByRole('checkbox',{name:'Example Property'}).uncheck();
   await dialog.getByRole('checkbox',{name:'LCM Apartments'}).check();
   await dialog.getByRole('button',{name:'Continue'}).click();
   await dialog.getByText('After: Corrected business name',{exact:true}).waitFor();
   await dialog.getByRole('checkbox',{name:/I confirm all corrected details/}).check();
   await dialog.getByLabel('Verification method').selectOption('TOTP');
   await dialog.getByLabel('Current Harmony password').fill('synthetic-password');
   await dialog.getByLabel('Authenticator code').fill('123456');
   await dialog.getByRole('button',{name:'Authorize and resubmit for approval'}).click();
   await page.getByText('Corrected merchant label',{exact:true}).waitFor();
   await productionCard.getByRole('button',{name:'View application',exact:true}).click();
   await dialog.getByText('987655',{exact:true}).first().waitFor();
   await dialog.getByRole('button',{name:'Close',exact:true}).click();
   assert.equal(await overflow(),false,'full amendment page overflow');
   // Production registration now has only two identification screens and one secure submission.
   if(width===320||width===1440){
    await page.getByRole('button',{name:'Connect M-Pesa',exact:true}).click();
    await dialog.getByLabel('Display name').fill('Short journey merchant');
    await dialog.getByLabel('Registered business name').fill('Short journey business');
    await dialog.getByLabel('Integration mode').selectOption('DARAJA');
    await dialog.getByLabel('Paybill number',{exact:true}).fill('887766');
    await dialog.getByLabel('Approved business shortcode').fill('887766');
    await dialog.getByLabel('Environment',{exact:true}).selectOption('PRODUCTION');
    await dialog.getByRole('button',{name:'Continue',exact:true}).click();
    await dialog.getByRole('checkbox',{name:'Example Property'}).check();
    await dialog.getByRole('button',{name:'Continue to evidence & authorization'}).click();
    await dialog.getByRole('heading',{name:'Evidence, credentials & authorization'}).waitFor();
    await dialog.getByLabel('Merchant confirmation',{exact:true}).setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/hI0AAAAASUVORK5CYII=','base64')});
    await dialog.getByLabel('Consumer Key',{exact:true}).fill('synthetic-key');
    await dialog.getByLabel('Consumer Secret',{exact:true}).fill('synthetic-secret');
    await dialog.getByLabel('STK passkey',{exact:true}).fill('synthetic-pass');
    await dialog.getByRole('checkbox',{name:/I confirm that the details are correct/}).check();
    await dialog.getByLabel('Verification method').selectOption('TOTP');
    await dialog.getByLabel('Current Harmony password').fill('synthetic-password');
    await dialog.getByLabel('Authenticator code').fill('123456');
    await dialog.getByRole('button',{name:'Authorize and submit application'}).click();
    await dialog.waitFor({state:'hidden'});
    await page.getByText('Short journey merchant',{exact:true}).waitFor();
    assert.equal(accounts.find(m=>m.id===23).ownershipStatus,'UNDER_REVIEW');
   }
   console.log('PASS',width,theme);
  }catch(e){await page.screenshot({path:'collections-qa-screenshots/failure-'+width+'-'+theme+'.png'});console.log('Failure route:',new URL(page.url()).pathname);throw e;}
  finally{await context.close();}
 }
 for(const width of [320,1440])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme,serviceWorkers:'block'});
  const adminToken=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:'admin@example.test',role:'SUPER_ADMIN',userId:92,exp:Math.floor(Date.now()/1000)+3600})+'.mock';
  await context.addInitScript(({token,theme})=>{sessionStorage.setItem('accessToken',token);sessionStorage.setItem('refreshToken','mock-refresh');sessionStorage.setItem('apartment:tab-only-auth','true');localStorage.setItem('theme',theme);},{token:adminToken,theme});
  const page=await context.newPage();let reviewed=false,credentialReviewed=false,recovered=false;
  const merchant={id:21,landlord_id:11,company_id:10,display_name:'Example merchant',business_name:'Example business',account_type:'TILL',receiving_number:'1234567',business_shortcode:null,store_number:'234567',head_office_number:null,environment:'MANUAL',ownership_round:1};
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!==new URL(base).origin)return route.abort();
   if(!u.pathname.startsWith('/api/'))return route.continue();
   const p=u.pathname;
   if(p==='/api/auth/me')return route.fulfill({json:{id:92,email:'admin@example.test',role:'SUPER_ADMIN',settlementOnly:false}});
   if(p==='/api/users/me')return route.fulfill({json:{id:92,firstName:'Example',lastName:'Reviewer'}});
   if(p==='/api/system-maintenance/status'||p==='/api/system-maintenance/me')return route.fulfill({json:{enabled:false}});
   if(p==='/api/collections/merchants/oversight')return route.fulfill({json:[]});
   if(p==='/api/collections/step-up/application-review-queue')return route.fulfill({json:[
    {...merchant,status:'PENDING_VERIFICATION',ownership_status:reviewed?'VERIFIED':'UNDER_REVIEW',ownership_verified:reviewed,property_scope_valid:true,property_count:2,current_credentials_approved:false,eligibility_current:false,production_activation_enabled:false,emergency_review_clear:true,credential_review_pending:false,activation_review_pending:false},
    {...merchant,id:22,display_name:'Synthetic production merchant',business_name:'Example verified business',account_type:'PAYBILL',receiving_number:'987654',environment:'PRODUCTION',status:recovered?'PENDING_VERIFICATION':'SUSPENDED',ownership_status:'VERIFIED',ownership_verified:true,property_scope_valid:true,property_count:1,current_credentials_approved:credentialReviewed,eligibility_current:false,production_activation_enabled:false,emergency_review_clear:true,credential_review_pending:!credentialReviewed,activation_review_pending:false}
   ]});
   if(/^\/api\/collections\/step-up\/\d+\/application-progress$/.test(p))return route.fulfill({json:{oauthVerified:false,eligibilityCurrent:false,productionActivationEnabled:false}});
   if(p==='/api/collections/step-up/approvals')return route.fulfill({json:[{request_id:'a0000000-0000-4000-8000-000000000031',merchant_id:22,landlord_id:11,company_id:10,maker_user_id:91,ownership_round:1,credential_version:1,created_at:'2026-12-09T00:00:00Z',business_name:'Example verified business',account_type:'PAYBILL',receiving_number:'987654',approval_status:credentialReviewed?'APPROVED':'PENDING_APPROVAL',decision:credentialReviewed?'APPROVED':null,reason:credentialReviewed?'Independent configuration review':null,checker_user_id:credentialReviewed?92:null}]});
   if(p==='/api/collections/step-up/22/default-routes')return route.fulfill({json:{properties:[{id:13,name:'Example Property',default_merchant_id:null,default_account_name:null,selectable:false,selected:false,payment_enabled:false,pending_change:false}],requests:[]}});
   if(p==='/api/collections/step-up/22/lifecycle')return route.fulfill({json:{recoveryReady:credentialReviewed&&!recovered,readiness:{status:recovered?'PENDING_VERIFICATION':'SUSPENDED',ownership_verified:true,current_credentials_approved:credentialReviewed,property_scope_valid:true,emergency_review_clear:true,provider_eligibility_verified:false,production_activation_enabled:false},history:[{id:1,actor_user_id:92,previous_status:'PENDING_VERIFICATION',next_status:'SUSPENDED',reason:'Synthetic suspension review',created_at:'2026-12-09T00:00:00Z'}],requests:recovered?[]:[{request_id:'a0000000-0000-4000-8000-000000000041',maker_user_id:91,reason:'Recovery requested',approval_status:'APPROVED',created_at:'2026-12-09T00:00:00Z'}]}});
   if(p==='/api/collections/step-up/22/production-oauth-status')return route.fulfill({json:{probeEnabled:true,canTest:false,outcome:'NOT_TESTED',oauthVerified:false}});
   if(p==='/api/collections/step-up/22/eligibility')return route.fulfill({json:{eligibilityEvidenceCurrent:false,productionActivationEnabled:false,history:[]}});
   if(p==='/api/collections/step-up/22/resume-verification'&&route.request().method()==='POST'){assert.equal(route.request().postDataJSON().proof.totp,'123456');assert.ok(route.request().postDataJSON().reason);recovered=true;return route.fulfill({json:{status:'PENDING_VERIFICATION',productionActivationEnabled:false}});}
   if(p==='/api/collections/step-up/22/begin'&&route.request().method()==='POST'){
    assert.equal(route.request().postDataJSON().purpose,credentialReviewed?'RECOVERY_RESUME':'CREDENTIAL_APPROVAL');return route.fulfill({json:{challengeId:'a0000000-0000-4000-8000-000000000032',method:'TOTP',optionsJson:null,expiresInSeconds:180}});
   }
   if(p==='/api/collections/step-up/22/credential-approval'&&route.request().method()==='POST'){
    const body=route.request().postDataJSON();assert.equal(body.proof.challengeId,'a0000000-0000-4000-8000-000000000032');assert.equal(body.requestId,'a0000000-0000-4000-8000-000000000031');assert.equal(body.decision,'APPROVED');assert.ok(body.reason);credentialReviewed=true;return route.fulfill({json:{approvalStatus:'APPROVED',productionActivationEnabled:false}});
   }
   if(p==='/api/collections/ownership/queue')return route.fulfill({json:reviewed?[]:[merchant]});
   if(p==='/api/collections/ownership/21')return route.fulfill({json:{ownershipStatus:reviewed?'VERIFIED':'UNDER_REVIEW',reviewRound:1,evidence:[{id:'a0000000-0000-4000-8000-000000000001',evidence_kind:'MERCHANT_CONFIRMATION',byte_size:100,created_at:'2026-12-09T00:00:00Z'}],reviews:[]}});
   if(p==='/api/collections/step-up/21/begin'&&route.request().method()==='POST'){
    const r=route.request().postDataJSON();assert.equal(r.purpose,'OWNERSHIP_DECISION');assert.equal(r.method,'TOTP');return route.fulfill({json:{challengeId:'a0000000-0000-4000-8000-000000000009',method:'TOTP',optionsJson:null,expiresInSeconds:180}});
   }
   if(p==='/api/collections/step-up/21/ownership-decision'&&route.request().method()==='POST'){
    const body=route.request().postDataJSON();assert.equal(body.proof.challengeId,'a0000000-0000-4000-8000-000000000009');assert.equal(body.proof.totp,'123456');const r=body.decision;assert.equal(r.decision,'VERIFIED');assert.equal(r.reviewRound,1);assert.equal(r.merchantDetailsMatched,true);assert.equal(r.authorityConfirmed,true);assert.equal(r.independentConfirmation,true);assert.ok(r.reference);reviewed=true;
    return route.fulfill({json:{ownershipStatus:'VERIFIED',merchantStatus:'PENDING_VERIFICATION',productionActivationEnabled:false}});
   }
   return route.fulfill({status:404,json:{message:'Mock endpoint not supplied'}});
  });
  try{
   await page.goto(base+'/settings');await page.getByRole('tab',{name:'Payment Integrations'}).click({timeout:30000});
   await page.getByRole('button',{name:/Example merchant/}).click();
   await page.getByRole('button',{name:'Review ownership',exact:true}).click();
   const dialog=page.getByRole('dialog');
   await dialog.getByLabel('Decision',{exact:true}).selectOption('VERIFIED');
   await dialog.getByLabel('Review explanation').fill('Synthetic independent confirmation');
   assert.equal(await dialog.getByRole('button',{name:'Authorize and record decision'}).isDisabled(),true);
   await dialog.getByText('Business name and receiving number match independently confirmed records',{exact:true}).click();
   await dialog.getByText('Landlord is authorized to use this account',{exact:true}).click();
   await dialog.getByText('Independent confirmation obtained, not just uploaded evidence',{exact:true}).click();
   await dialog.getByLabel('Non-secret confirmation reference').fill('TEST-CASE-123');
   await dialog.getByLabel('Verification method').selectOption('TOTP');
   await dialog.getByLabel('Current Harmony password').fill('synthetic-password');
   await dialog.getByLabel('Authenticator code').fill('123456');
   await page.screenshot({path:'collections-qa-screenshots/admin-review-'+width+'-'+theme+'.png'});
   await dialog.getByRole('button',{name:'Authorize and record decision'}).click();await page.getByRole('button',{name:'View ownership history',exact:true}).waitFor();
   assert.equal(reviewed,true);
   await page.getByRole('button',{name:/Synthetic production merchant/}).click();
   await page.getByRole('button',{name:'Review request',exact:true}).click();
   await dialog.getByLabel('Approval decision',{exact:true}).selectOption('APPROVED');
   assert.equal(await dialog.getByRole('button',{name:'Authorize approval decision'}).isDisabled(),true);
   await dialog.getByLabel('Decision reason').fill('Independent configuration review');
   await dialog.getByLabel('Verification method').selectOption('TOTP');
   await page.screenshot({path:'collections-qa-screenshots/checker-'+width+'-'+theme+'.png'});
   await dialog.getByLabel('Current Harmony password').fill('synthetic-password');
   await dialog.getByLabel('Authenticator code').fill('123456');
   await dialog.getByRole('button',{name:'Authorize approval decision'}).click();
   await page.getByRole('button',{name:'View decision',exact:true}).waitFor();
   assert.equal(credentialReviewed,true);
   await dialog.waitFor({state:'hidden'});
   await page.getByRole('button',{name:'Continue verification',exact:true}).click();
   await dialog.getByRole('heading',{name:'Return merchant to verification'}).waitFor();
   assert.equal(await dialog.getByRole('button',{name:'Verify Safaricom connection',exact:true}).count(),0);
   await dialog.getByRole('button',{name:'Resume verification',exact:true}).click();
   await dialog.getByLabel('Reason (no secrets or personal identifiers)').fill('Synthetic recovery review');
   await dialog.getByLabel('Verification method').selectOption('TOTP');
   await dialog.getByLabel('Current Harmony password').fill('synthetic-password');
   await dialog.getByLabel('Authenticator code').fill('123456');
   await dialog.getByRole('button',{name:'Authorize return to verification',exact:true}).click();
   await dialog.getByRole('heading',{name:'Waiting for Safaricom connection check'}).waitFor();
   assert.equal(recovered,true);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   console.log('REVIEW AND GUIDED RECOVERY PASS',width,theme);
  }catch(e){await page.screenshot({path:'collections-qa-screenshots/admin-failure-'+width+'-'+theme+'.png'});throw e;}
  finally{await context.close();}
 }
}finally{await browser.close();}

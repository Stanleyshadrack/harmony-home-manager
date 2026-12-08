import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../src/utils/meterImportFeedback.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {meterImportFailure}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const api=(status,message)=>Object.assign(new Error(message),{status});
test('reported Excel row error is human readable and actionable',()=>{
 const result=meterImportFailure(api(400,'[HTTP 400] POST /api/water-meters/import/preview: Excel row 2: Invalid numeric value or date; use YYYY-MM-DD [INVALID_REQUEST] (Reference: sample-id)'),'preview');
 assert.match(result.message,/Excel row 2/);
 assert.match(result.guidance,/OPENING_READING/);
 assert.match(result.guidance,/YYYY-MM-DD/);
 assert.doesNotMatch(JSON.stringify(result),/HTTP 400|\/api\/|INVALID_REQUEST|sample-id/);
});
test('duplicate and unit validation explain corrective action',()=>{
 assert.equal(meterImportFailure(api(400,'Excel row 3: Duplicate serial number'),'preview').title,'Duplicate serial number');
 assert.equal(meterImportFailure(api(400,'Excel row 4: Unit already has a meter'),'register').title,'Unit already has a meter');
});
test('unknown registration outcome does not promise rollback',()=>{
 const result=meterImportFailure(api(503,'internal backend error with private path'),'register');
 assert.match(result.guidance,/confirm whether/);
 assert.doesNotMatch(JSON.stringify(result),/private path|No meters were registered/);
});
test('unauthorized and invalid file errors receive safe notifications',()=>{
 assert.equal(meterImportFailure(api(403,'secret diagnostic'),'preview').title,'Permission required');
 assert.equal(meterImportFailure(new Error('Choose an .xlsx workbook of at most 1 MB.'),'file').title,'Check your Excel file');
});

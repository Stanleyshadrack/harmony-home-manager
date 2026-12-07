import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../src/utils/unitMeterAvailability.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {availableUnitMeters,unitSaveFailure}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const meter={id:1,propertyId:3,status:'ACTIVE',meterPurpose:'INDIVIDUAL',unitId:null};
test('new unit can only use unassigned active individual meters of the property',()=>{
 assert.deepEqual(availableUnitMeters([meter,{...meter,id:2,unitId:7},{...meter,id:3,unitNumber:'A01'},{...meter,id:4,status:'INACTIVE'},{...meter,id:5,meterPurpose:'MAIN'},{...meter,id:6,propertyId:4}], '3').map(m=>m.id),[1]);
});
test('fresh assignment removes a meter from available options immediately',()=>{
 assert.equal(availableUnitMeters([meter],3).length,1);
 assert.equal(availableUnitMeters([{...meter,unitId:7}],3).length,0);
});
test('edit retains existing meter, normalizing numeric and string identifiers',()=>{
 assert.deepEqual(availableUnitMeters([{...meter,unitId:7,status:'INACTIVE'},{...meter,id:2}],3,'7','1').map(m=>m.id),[1]);
});
test('assigned meter error does not expose raw API path or reference',()=>{
 const result=unitSaveFailure(new Error('[HTTP 400] POST /api/units: Meter already assigned [INVALID_REQUEST] (Reference: secret-id)'));
 assert.equal(result.title,'Water meter already assigned');assert.doesNotMatch(JSON.stringify(result),/HTTP|\/api\/|secret-id/);
});

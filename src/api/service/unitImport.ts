import {apiRequest} from '@/api/https';
export type ImportCapacity={propertyRemaining:number;subscriptionRemaining:number;subscriptionActive:boolean;plan:string;meterCodes:string[]};
export type UnitImportRow={row:number;unitNumber:string;type:string;bedrooms:number|null;bathrooms:number|null;floor:number|null;rent:number|null;deposit:number|null;status:string;meterCode:string;errors:string[]};
export type UnitImportPreview={rows:UnitImportRow[];blockers:string[];capacity:ImportCapacity;valid:boolean};
export type UnitImportUpload={propertyId:string;workbookBase64:string};
const ROOT='/api/units/import';
export const unitImport={
 options:(id:string)=>apiRequest<null,ImportCapacity>({path:ROOT+'/options?propertyId='+encodeURIComponent(id),method:'GET',retry:false}),
 template:(id:string)=>apiRequest<null,{filename:string;base64:string}>({path:ROOT+'/template?propertyId='+encodeURIComponent(id),method:'GET',retry:false}),
 preview:(body:UnitImportUpload)=>apiRequest<UnitImportUpload,UnitImportPreview>({path:ROOT+'/preview',method:'POST',body,retry:false,timeout:45000}),
 register:(body:UnitImportUpload)=>apiRequest<UnitImportUpload,{created:number}>({path:ROOT,method:'POST',body,retry:false,timeout:60000}),
};

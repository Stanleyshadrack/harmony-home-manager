import type {ImportCapacity,UnitImportPreview} from '@/api/service/unitImport';
export function importLimit(c:ImportCapacity){return c.subscriptionActive?Math.max(0,Math.min(100,c.propertyRemaining,c.subscriptionRemaining,c.meterCodes.length)):0;}
export function canRegister(p:UnitImportPreview|null){return !!p&&p.valid&&p.rows.length>0&&p.blockers.length===0&&p.rows.every(r=>r.errors.length===0)&&p.rows.length<=importLimit(p.capacity);}
export function validWorkbook(name:string,size:number){return /[.]xlsx$/i.test(name)&&size>0&&size<=1048576;}

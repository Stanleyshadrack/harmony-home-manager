import {apiRequest} from '@/api/https';
import type {WaterReadingResponse} from '@/api/dto/water.readings.dto';
export type WaterScope={id:number;name:string;capture:boolean;validate:boolean;approve:boolean;configure:boolean};
export type WaterGrant={employeeId:number;userId:number;name:string;capture:boolean;validate:boolean};
export type MeterRow={meterId:number;unitId:number;unitNumber:string;meterName:string;previousReading:number;lastReadingDate:string|null;state:'SUBMITTED'|'APPROVED'|'RETURNED'|'MISSING';returnedId:number|null;returnedPeriod:string|null;reason:string|null;returnedReading:number|null;rate:number|null;captureOpen:boolean;earlyReason:string|null};
export type ReviewRow={reading:WaterReadingResponse;validator:string|null;approver:string|null;billed:boolean;canValidate:boolean;canApprove:boolean;canReturn:boolean;canFlag:boolean};
export type SpecialKind='REPLACEMENT'|'MOVE_IN'|'MOVE_OUT';
export type LeaseChoice={id:number;unitId:number;tenant:string;kind:'MOVE_IN'|'MOVE_OUT'};
export type ReplacementChoice={id:number;name:string;opening:number};
export type SpecialRequest={propertyId:number;meterId:number;kind:SpecialKind;currentReading:number;leaseId?:number;replacementMeterId?:number;reason:string};
export type WaterWorkspace={scope:WaterScope;period:string;rate:number|null;meters:MeterRow[];readings:ReviewRow[];grants:WaterGrant[];readingDay:number|null;scheduledDate:string|null;scheduleOpen:boolean;handovers:LeaseChoice[];replacementMeters:ReplacementChoice[]};
export type Entry={meterId:number;currentReading:number;returnedId?:number|null};
export type Decision='VALIDATE'|'APPROVE'|'RETURN'|'FLAG';
const path='/api/water-workflow';
export const waterWorkflow={
 properties:()=>apiRequest<null,WaterScope[]>({path:path+'/properties',method:'GET'}),
 workspace:(id:number)=>apiRequest<null,WaterWorkspace>({path:path+'/'+id,method:'GET'}),
 capture:(propertyId:number,entries:Entry[])=>apiRequest<{propertyId:number;entries:Entry[]},WaterReadingResponse[]>({path:path+'/capture',method:'POST',body:{propertyId,entries},retry:false}),
 ownerAllocation:(propertyId:number,readingId:number,reason:string)=>apiRequest<{reason:string},void>({path:path+'/'+propertyId+'/owner-allocation/'+readingId,method:'PUT',body:{reason},retry:false}),
 special:(request:SpecialRequest)=>apiRequest<SpecialRequest,WaterReadingResponse>({path:path+'/special',method:'POST',body:request,retry:false}),
 decide:(propertyId:number,readingIds:number[],action:Decision,reason?:string)=>apiRequest<{propertyId:number;readingIds:number[];action:Decision;reason?:string},void>({path:path+'/decision',method:'POST',body:{propertyId,readingIds,action,reason},retry:false}),
 schedule:(propertyId:number,day:number)=>apiRequest<{day:number},void>({path:path+'/'+propertyId+'/schedule',method:'PUT',body:{day},retry:false}),
 early:(propertyId:number,meterId:number,authorize:boolean,reason:string)=>apiRequest<{authorize:boolean;reason:string},void>({path:path+'/'+propertyId+'/early/'+meterId,method:'PUT',body:{authorize,reason},retry:false}),
 tariff:(propertyId:number,period:string,rate:number)=>apiRequest<{period:string;rate:number},void>({path:path+'/'+propertyId+'/tariff',method:'PUT',body:{period,rate},retry:false}),
 grant:(propertyId:number,employeeId:number,capture:boolean,validate:boolean)=>apiRequest<{capture:boolean;validate:boolean},void>({path:path+'/'+propertyId+'/access/'+employeeId,method:'PUT',body:{capture,validate},retry:false})
};

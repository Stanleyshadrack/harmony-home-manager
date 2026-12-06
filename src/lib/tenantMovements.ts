import {apiRequest} from '@/api/https';
export type Kind='MOVE_OUT'|'TRANSFER'|'RENEWAL';
export type Movement={id:number;leaseId:number;tenantId:number;sourceUnitId:number;destinationUnitId?:number;destinationLeaseId?:number;kind:Kind;status:string;requestedDate:string;proposedLeaseEnd?:string;previousLeaseEnd?:string;reason?:string;agreementReference?:string;inspectionNotes?:string;inspectionEvidence?:string;inspectionAt?:string;handoverAt?:string;settlementReview?:string;createdAt?:string;closedAt?:string};
export type LeaseRow={leaseId:number;tenantId:number;tenant:string;unitId:number;unit:string;property:string;status:string;occupancy:string;start?:string;end?:string;actualMoveOut?:string;clearedAt?:string;rent:number};
export type Settlement={outstanding:number;depositHeld:number;advanceCredit:number;legacyBalance:number;pendingPayments:boolean;depositRecordMissing:boolean;waterReady:boolean;financiallyClear:boolean};
export type MovementView={movement:Movement;tenant:string;source:string;destination?:string;settlement?:Settlement;history:{action:string;actorId:number;notes?:string;createdAt:string}[];manage:boolean;inspect:boolean};
export type Workspace={leases:LeaseRow[];destinations:{id:number;unit:string;property:string;rent:number;deposit:number}[];movements:MovementView[];manager:boolean;settlementOnly:boolean};
export type Request={leaseId:number;kind:Kind;requestedDate:string;destinationUnitId?:number;proposedLeaseEnd?:string;reason:string};
export type Decision={action:string;notes?:string;evidenceReference?:string;keysReturned?:boolean};
export const tenantMovements={
 workspace:()=>apiRequest<null,Workspace>({path:'/api/tenant-movements',method:'GET'}),
 request:(body:Request)=>apiRequest<Request,MovementView>({path:'/api/tenant-movements',method:'POST',body,retry:false}),
 decide:(id:number,body:Decision)=>apiRequest<Decision,MovementView>({path:'/api/tenant-movements/'+id+'/decision',method:'POST',body,retry:false}),
};

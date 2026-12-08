import { API_PATHS } from "../constants/constants";
import { WaterMeter, WaterMeterStats } from "../dto/WaterMeterDTO";
import { apiRequest } from "../https";



export type MeterImportRow={row:number;meterCode:string;unitNumber:string;purpose:string;meterType:string;serialNumber:string;installationDate:string;openingReading:number;openingReadingDate:string};
export type MeterInstallation={id:number;unitId:number|null;meterCode:string;purpose:string;installationDate:string;openingReading:number;openingReadingDate:string;registeredBy:number;registeredAt:string;hasPhoto:boolean;hasEvidence:boolean};
export const metersApi = {

  /* =========================
     📄 Fetch ALL meters
  ========================= */
  importTemplate:(propertyId:string)=>apiRequest<null,{filename:string;base64:string}>({path:'/api/water-meters/import/template?propertyId='+encodeURIComponent(propertyId),method:'GET'}),
  previewImport:(body:{propertyId:string;workbookBase64:string})=>apiRequest<typeof body,{rows:MeterImportRow[]}>({path:'/api/water-meters/import/preview',method:'POST',body,timeout:45000,retry:false}),
  importWorkbook:(body:{propertyId:string;workbookBase64:string})=>apiRequest<typeof body,{created:number;meters:WaterMeter[]}>({path:'/api/water-meters/import',method:'POST',body,timeout:60000,retry:false}),
  installationHistory:(id:number)=>apiRequest<null,MeterInstallation[]>({path:'/api/water-meters/'+id+'/installations',method:'GET'}),
  installationEvidence:(id:number,event:number,kind:'photo'|'evidence')=>apiRequest<null,{mediaType:string;base64:string}>({path:'/api/water-meters/'+id+'/installations/'+event+'/'+kind,method:'GET'}),
  fetchAll: () =>
    apiRequest<null, WaterMeter[]>({
      path: API_PATHS.METERS,
      method: "GET",
    }),

  /* =========================
     🔍 Fetch meters by property
  ========================= */
  fetchByProperty: (propertyId: number | string) =>
    apiRequest<null, WaterMeter[]>({
      path: API_PATHS.METERS_BY_PROPERTY(propertyId),
      method: "GET",
    }),

  /* =========================
     🔍 Fetch meters by unit
  ========================= */
  fetchByUnit: (unitId: number | string) =>
    apiRequest<null, WaterMeter[]>({
      path: API_PATHS.METERS_BY_UNIT(unitId),
      method: "GET",
    }),

  /* =========================
     ➕ Create meter
  ========================= */
  create: (meter: WaterMeter) =>
    apiRequest<WaterMeter, WaterMeter>({
      path: API_PATHS.CREATE_METER,
      method: "POST",
      body: meter,
    }),

  /* =========================
     ✏️ Update meter
  ========================= */
  update: (id: number, meter: WaterMeter) =>
    apiRequest<WaterMeter, WaterMeter>({
      path: API_PATHS.UPDATE_METER(id),
      method: "PUT",
      body: meter,
    }),

    /* =========================
   🔗 Assign meter to unit
========================= */
assignUnit: (meterId: number | string, unitId: number | string) =>
  apiRequest<null, WaterMeter>({
    path: API_PATHS.ASSIGN_METER(meterId, unitId),
    method: "PUT",
  }),

  unassign: (meterId: number) =>
    apiRequest<null, WaterMeter>({
      path: `/api/water-meters/${meterId}/unassign`,
      method: "PUT",
    }),

  /* =========================
     ❌ Delete meter
  ========================= */
  delete: (id: number) =>
    apiRequest<null, void>({
      path: API_PATHS.DELETE_METER(id),
      method: "DELETE",
    }),

  /* =========================
     📊 Dashboard stats
  ========================= */
  getStats: () =>
    apiRequest<null, WaterMeterStats>({
      path: API_PATHS.METERS_STATS,
      method: "GET",
    }),
};
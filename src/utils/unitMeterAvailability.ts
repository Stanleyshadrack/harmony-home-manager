import type { WaterMeter } from '@/api/dto/WaterMeterDTO';
import type { OperationFeedback } from '@/components/ui/OperationFeedbackDialog';

export function availableUnitMeters(meters:WaterMeter[],propertyId:string|number,unitId?:string,existingMeterId?:string|number|null):WaterMeter[]{
  return meters.filter(m=>{
    if(m.id==null||String(m.propertyId)!==String(propertyId))return false;
    // Existing meter is retained during edit, even if it is inactive.
    if(unitId)return String(m.unitId??'')===String(unitId)&&String(m.id)===String(existingMeterId??'');
    return !m.unitId&&!m.unitNumber&&m.status==='ACTIVE'&&(m.meterPurpose??'INDIVIDUAL')==='INDIVIDUAL';
  });
}
export function unitSaveFailure(error:unknown):OperationFeedback{
  const raw=error instanceof Error?error.message:'';
  const status=typeof error==='object'&&error!==null&&'status' in error?Number(error.status):undefined;
  if(/meter already assigned|meter.*no longer available/i.test(raw))return {kind:'warning',title:'Water meter already assigned',message:'The selected water meter is no longer available for this unit.',guidance:'Select another available meter and save again. If the list could not be refreshed, use Retry first.'};
  if(/meter does not belong|only.*active meter|only individual meter|historical meters/i.test(raw))return {kind:'warning',title:'Water meter is not eligible',message:'The selected meter cannot be assigned to this unit.',guidance:'Choose an active, unassigned individual meter belonging to this property.'};
  if(/unit number .*already exists/i.test(raw))return {kind:'warning',title:'Unit number already exists',message:'A unit with this number is already registered in the selected property.',guidance:'Check the unit list and enter a different unit number if needed.'};
  if(/capacity|total number of units/i.test(raw))return {kind:'warning',title:'Property capacity reached or not configured',message:'The property cannot accept another unit right now.',guidance:'Refresh the property details and check its configured total number of units.'};
  if(status===401)return {kind:'warning',title:'Sign in required',message:'Your session could not be verified.',guidance:'Sign in again and check the unit list before retrying.'};
  if(status===403)return {kind:'error',title:'Permission required',message:'Your account cannot manage units in this property.'};
  if(status===423)return {kind:'warning',title:'System temporarily locked',message:'Maintenance mode is preventing this operation.'};
  if(status===400||status===409)return {kind:'warning',title:'Unit details not accepted',message:'The unit could not be saved because its details did not pass validation.',guidance:'Review the property, unit number and meter assignment.'};
  return {kind:'error',title:'Unable to confirm unit save',message:'A connection or service problem prevented confirmation.',guidance:'Check the refreshed unit list before trying again to avoid duplicate registration.'};
}

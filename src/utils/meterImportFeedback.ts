import type { OperationFeedback } from '@/components/ui/OperationFeedbackDialog';

export type MeterImportAction = 'template' | 'file' | 'preview' | 'register';

/** Only render recognized validation messages; never expose HTTP paths, codes or request IDs. */
export function meterImportFailure(error: unknown, action: MeterImportAction): OperationFeedback {
  const raw = error instanceof Error ? error.message : '';
  const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : undefined;
  const row = raw.match(/Excel row (\d+):/i)?.[1];
  const at = row ? 'Excel row ' + row + ': ' : '';
  const rejected = action === 'register' ? 'No meters were registered by this rejected batch.' : 'No meters have been registered.';
  const warning = (title:string,message:string,guidance:string):OperationFeedback => ({kind:'warning',title,message:at+message+' '+rejected,guidance});
  if(status===401) return {kind:'warning',title:'Sign in required',message:'Your session could not be verified.',guidance:'Sign in again before continuing. If registration was attempted, check your meter list before retrying.'};
  if(status===403) return {kind:'error',title:'Permission required',message:'You do not have permission to perform this operation for the selected property.',guidance:'Choose a property you manage or contact your administrator.'};
  if(status===423) return {kind:'warning',title:'System temporarily locked',message:'Maintenance mode is preventing this operation.',guidance:'Retry after maintenance ends.'};
  if(status===429) return {kind:'warning',title:'Too many requests',message:'Please allow a short interval before trying again.'};
  if(status===404) return {kind:'warning',title:'Property or unit not found',message:'The selected property or unit is no longer available.',guidance:'Refresh the page and check the workbook against the current unit list.'};
  if(action==='file' || status===400 || status===409 || (!status && /choose an \.xlsx|unable to read file/i.test(raw))){
    if(/invalid numeric value or date|invalid opening reading or dates/i.test(raw))return warning('Check the Excel workbook','An opening reading or date is invalid.','Enter a nonnegative number in OPENING_READING. Use YYYY-MM-DD (for example, 2026-12-07) in INSTALLATION_DATE and OPENING_READING_DATE. Neither date may be in the future; the opening date must be on or after installation. Save the workbook and upload it again.');
    if(/duplicate meter code|meter code already exists/i.test(raw))return warning('Duplicate meter code','A meter code is already in use.','Enter a unique code or leave METER_CODE blank for automatic generation.');
    if(/duplicate serial number|serial number already registered/i.test(raw))return warning('Duplicate serial number','A serial number is already registered or appears more than once.','Check SERIAL_NUMBER and correct duplicates. This field is optional.');
    if(/unit already has a meter|appears twice/i.test(raw))return warning('Unit already has a meter','The unit already has a registered meter or appears more than once.','Check UNIT_NUMBER or leave it blank. Use the meter replacement workflow for an existing meter.');
    if(/unit is invalid|same property|only individual meters/i.test(raw))return warning('Check the unit assignment','The unit does not belong to this property or cannot be assigned to this meter purpose.','Use a valid unit number for an INDIVIDUAL meter; leave UNIT_NUMBER blank for MAIN or COMMON_AREA.');
    if(/already imported/i.test(raw))return {kind:'info',title:'Workbook already imported',message:'This workbook has already been registered for the selected property.',guidance:'Review the existing meter list before preparing a new import.'};
    if(/invalid purpose or meter type|invalid meter purpose|invalid meter type/i.test(raw))return warning('Check meter type and purpose','The meter type or purpose is invalid.','Use INDIVIDUAL, MAIN or COMMON_AREA for purpose and ANALOG, DIGITAL or SMART for type.');
    if(/formulas|boolean values/i.test(raw))return warning('Excel formulas not supported','Use plain values instead of formulas, errors or boolean cells.','Paste values only and save the workbook.');
    if(/header|unexpected columns|single meters worksheet/i.test(raw))return warning('Incorrect Excel template','The workbook does not match the required template.','Download a fresh template and keep the column headings and single worksheet unchanged.');
    if(/no meter records/i.test(raw))return warning('Workbook is empty','There are no meter records to import.','Enter at least one meter record below the header.');
    if(/100 meters/i.test(raw))return warning('Too many meter records','The workbook exceeds the 100-meter limit.','Split the records into smaller workbooks.');
    if(/too long|exceeds 500 characters/i.test(raw))return warning('Check field length','A cell contains too many characters.','Shorten the meter code, identification details or notes.');
    if(/xlsx|workbook|file|oversized/i.test(raw))return warning('Check your Excel file','The selected file could not be read or does not meet the import requirements.','Use the downloaded .xlsx template, maximum 1 MB, and save it again.');
    return warning('Workbook not accepted','The submitted information did not pass validation.','Check the template, property, unit numbers, meter codes, dates and readings, then try again.');
  }
  return {kind:'error',title:action==='template'?'Unable to download template':action==='register'?'Registration could not be confirmed':'Unable to validate workbook',message:'A connection or service problem prevented the operation from completing.',guidance:action==='register'?'Refresh the meter list and confirm whether the batch was registered before retrying.':'Check your connection and try again.'};
}

import { UnitFormData } from "@/types/property";
import { CreatePropertyUnitFormData } from "../dto/CreatePropertyUnitFormData";
import { UnitType, UnitStatus } from "@/types/enums";

/* =========================
   UI → API enum mapping
========================= */
const UNIT_TYPE_MAP: Record<UnitType, CreatePropertyUnitFormData["type"]> = {
  studio: "STUDIO",
  one_bedroom: "ONE_BEDROOM",
  two_bedroom: "TWO_BEDROOM",
  three_bedroom: "THREE_BEDROOM",
  penthouse: "PENTHOUSE",
  custom: "CUSTOM",
};

const STATUS_MAP: Record<
  UnitStatus,
  Exclude<CreatePropertyUnitFormData["status"], null>
> = {
  vacant: "VACANT",
  occupied: "OCCUPIED",
  maintenance: "MAINTENANCE",
};

export function mapUnitFormToApi(
  form: UnitFormData
): CreatePropertyUnitFormData {

  return {
    propertyId: Number(form.propertyId),

    unitNumber: form.unitNumber,

    type: UNIT_TYPE_MAP[form.unitType],
    customUnitType: form.unitType === 'custom' ? form.customUnitType?.trim() : null,

    status: STATUS_MAP[form.status],

    bedrooms: form.bedrooms,
    bathrooms: form.bathrooms,

    unitFloor: form.unitFloor,

    monthlyRent: form.monthlyRent,
    deposit: form.deposit,

    meterId: form.meterId ? Number(form.meterId) : null,
  };
}



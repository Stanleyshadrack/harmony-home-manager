import { UnitFormData } from "@/types/property"
import { CreatePropertyUnitFormData } from "../dto/CreatePropertyUnitFormData"

/* =========================
   UI → API enum mapping
========================= */

const UNIT_TYPE_MAP: Record<
  UnitFormData["unitType"],
  CreatePropertyUnitFormData["type"]
> = {
  studio: "STUDIO",
  one_bedroom: "ONE_BEDROOM",
  two_bedroom: "TWO_BEDROOM",
  three_bedroom: "THREE_BEDROOM",
  penthouse: "PENTHOUSE",
  custom: "CUSTOM",
}

const STATUS_MAP: Record<
  UnitFormData["status"],
  NonNullable<CreatePropertyUnitFormData["status"]>
> = {
  vacant: "VACANT",
  occupied: "OCCUPIED",
  maintenance: "MAINTENANCE",
}

export function mapUnitFormToApi(
  form: UnitFormData
): CreatePropertyUnitFormData {

  return {
    propertyId: Number(form.propertyId),

    unitNumber: form.unitNumber,

    type: UNIT_TYPE_MAP[form.unitType],
    customUnitType: form.unitType === 'custom' ? form.customUnitType?.trim() : null,

    status: form.status ? STATUS_MAP[form.status] : "VACANT",

    bedrooms: form.bedrooms,
    bathrooms: form.bathrooms,

    unitFloor: form.unitFloor,

    monthlyRent: form.monthlyRent,
    deposit: form.deposit,

    meterId: form.meterId ? Number(form.meterId) : null,
  }
}

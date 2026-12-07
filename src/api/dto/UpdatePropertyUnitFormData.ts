export interface UpdatePropertyUnitFormData {
  propertyId: string

  unitNumber: string

  type:
    | "STUDIO"
    | "ONE_BEDROOM"
    | "TWO_BEDROOM"
    | "THREE_BEDROOM"
    | "PENTHOUSE"
    | "CUSTOM"

  customUnitType?: string | null

  bedrooms: number
  bathrooms: number

  squareFeet?: number;
  unitFloor?: number | null;

  monthlyRent: number
  deposit: number

  status: "VACANT" | "OCCUPIED" | "MAINTENANCE"

  meterId?: number | null
}

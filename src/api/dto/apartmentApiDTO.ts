import { CreatePropertyUnitFormData } from "./CreatePropertyUnitFormData";

// Matches PropertyDTO (backend)
export interface PropertyApiResponse {
  id: number;

  name: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;

  /** apartment | house | commercial | mixed */
  propertyType: PropertyType;

  amenities: string[];

  totalUnits: number;
  unitCapacity?: number | null;
  registeredUnits?: number;
  remainingUnits?: number | null;
  occupiedUnits: number;

  landlordId: number;
  landlordIds?: number[];
  companyId?: number | null;
  companyName?: string | null;

  createdAt: string;
  updatedAt: string;
}

// Matches PropertyStatsDTO
export interface PropertyStatsResponse {
  propertyId: number;
  totalUnits: number;
  unitCapacity?: number | null;
  registeredUnits?: number;
  remainingUnits?: number | null;
  vacantUnits: number;
  occupiedUnits: number;
  maintenanceUnits: number;
}

// Matches CreatePropertyWithUnitsRequest
export interface CreatePropertyFormData {
  unitCapacity?: number;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  propertyType: string;
  companyId?: number;
  amenities?: string[];
  units?: CreatePropertyUnitFormData[]; // ✅ OPTIONAL
}


// Minimal frontend version of UnitCreateDTO
export interface UnitCreateFormData {
  unitNumber: string;
  unitType: string;
  rentAmount: number;
}

export type PropertyType =
  | "APARTMENT"
  | "HOUSE"
  | "COMMERCIAL"
  | "MIXED";

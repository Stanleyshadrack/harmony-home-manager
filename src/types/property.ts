import { UnitStatus, UnitType } from "./enums";

export interface Property {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  propertyType: 'apartment' | 'house' | 'commercial' | 'mixed';
  totalUnits: number;
  unitCapacity?: number | null;
  registeredUnits?: number;
  remainingUnits?: number | null;
  occupiedUnits: number;
  amenities: string[];
  photos: string[];
  companyId?: number | null;
  companyName?: string | null;
  landlordId: string;
  landlordIds?: number[];
  createdAt: string;
  updatedAt: string;
}

export interface Unit {
  id: string;
  propertyId: string;

  unitNumber: string;
  unitType: UnitType;
  customUnitType?: string | null;

  bedrooms: number;
  bathrooms: number;
  squareFeet?: number;
  unitFloor?: number | null;

    lastReading?: number
  lastReadingDate?: string


  monthlyRent: number;
  deposit: number;

  status: UnitStatus;

  currentTenantId?: string | null;

  meterId?: string | null;
  meterName?: string | null;

  photos: string[];

  createdAt: string;
  updatedAt: string;
}

export interface PropertyFormData {
  unitCapacity?: number;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  propertyType: Property['propertyType'];
  companyId?: number;
  amenities?: string[];
}

export interface UnitFormData {
  propertyId: string;
  unitNumber: string;

  unitType: UnitType;
  customUnitType?: string | null;

  bedrooms: number;
  bathrooms: number;
  squareFeet?: number;
  unitFloor?: number | null;

   lastReading: string,
 lastReadingDate: string,

  monthlyRent: number;
  deposit: number;

  status: UnitStatus;

  meterId?: string;
}

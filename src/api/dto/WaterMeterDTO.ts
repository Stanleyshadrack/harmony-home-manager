export interface WaterMeter {
  id?: number;
  meterName: string;
  propertyName?: string 
  unitNumber?: string | null 
  propertyId: string;
  unitId: string;
  installationDate: string;
  meterPurpose?: 'INDIVIDUAL' | 'MAIN' | 'COMMON_AREA';
  meterPhoto?: string;
  installationEvidence?: string;
  lastReadingDate?: string | null;
  lastReading?: number;
  status: "ACTIVE" | "INACTIVE" | "MAINTENANCE";
  meterType: "ANALOG" | "DIGITAL" | "SMART";
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  notes?: string;
}

export interface WaterMeterStats {
  total: number;
  active: number;
  inactive: number;
  maintenance: number;
}
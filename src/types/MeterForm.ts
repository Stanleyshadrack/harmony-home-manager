import { WaterMeter } from "@/api/dto/WaterMeterDTO"


export type MeterForm = {
  meterName: string
  propertyId: string
  unitId?: string
  meterPurpose?: WaterMeter['meterPurpose']
  installationDate?: string
  meterPhoto?: string
  installationEvidence?: string
  meterType: WaterMeter["meterType"]
  manufacturer: string
  model: string
  serialNumber: string
  notes: string
  lastReading: number
  lastReadingDate?: string
  status?: WaterMeter["status"]
}
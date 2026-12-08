import {useSafeLockDraft} from '@/hooks/useSafeLockDraft';
import {SafeDraftNotice} from '@/components/auth/SafeDraftNotice';
import {formatUnitFloor} from '@/utils/formatUnitFloor';
import {useSubscriptionCapacity,capacityUsage,isSubscriptionLimit} from '@/hooks/useSubscriptionCapacity';
import {CapacityIndicator,CapacityUpgradeDialog} from '@/components/billing/SubscriptionCapacity';
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { metersApi } from "@/api/service/metersApi.service";
import { OperationFeedbackDialog, type OperationFeedback } from "@/components/ui/OperationFeedbackDialog";
import { availableUnitMeters,unitSaveFailure } from "@/utils/unitMeterAvailability";

import { Unit, UnitFormData, Property  } from "@/types/property";


import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Loader2 } from "lucide-react";

/* =========================
   Validation Schema
========================= */

const unitSchema = z.object({
  propertyId: z.coerce.number().min(1, "Property is required"),
  unitNumber: z.string().min(1, "Unit number is required"),
  unitType: z.enum([
    "studio",
    "one_bedroom",
    "two_bedroom",
    "three_bedroom",
    "penthouse",
    "custom",
  ]),
  customUnitType: z.string().trim().max(100).optional().nullable(),
  bedrooms: z.coerce.number().min(0),
  bathrooms: z.coerce.number().min(1),
  unitFloor: z.preprocess(v => v === '' || v == null || Number.isNaN(v) ? null : Number(v), z.number().int().min(-2147483648).max(2147483647).nullable()),
  monthlyRent: z.coerce.number().min(1),
  deposit: z.coerce.number().min(0),
  status: z.enum(["vacant", "occupied", "maintenance"]),
  meterId: z.coerce.number().min(1, "Water meter ID is required"),
}).superRefine((data, ctx) => {
  if (data.unitType === "custom" && (!data.customUnitType || /[\u0000-\u001f\u007f-\u009f]/.test(data.customUnitType))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customUnitType"], message: "Enter a valid custom unit type" });
  }
});

interface UnitFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit?: Unit | null;
  properties: Property[];
  defaultPropertyId?: number;
  onSubmit: (data: UnitFormData) => Promise<void>;
  isLoading?: boolean;
}

export function UnitForm({
  open,
  onOpenChange,
  unit,
  properties,
  defaultPropertyId,
  onSubmit,
  isLoading,
}: UnitFormProps) {

  const { t } = useTranslation();

  /* =========================
     METERS
  ========================= */

  const {user,isLoading:authLoading}=useAuth();
  const [feedback,setFeedback]=useState<OperationFeedback|null>(null);
  const savingRef=useRef(false);
  const [saving,setSaving]=useState(false);

  /* =========================
     FORM
  ========================= */

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    getValues,
    reset,
    formState: { errors },
  } = useForm<UnitFormData>({
    resolver: zodResolver(unitSchema),
    defaultValues: {
      propertyId: unit?.propertyId ?? (defaultPropertyId ? String(defaultPropertyId) : ""),
      unitNumber: unit?.unitNumber ?? "",
      unitType: unit?.unitType ?? "one_bedroom",
      customUnitType: unit?.customUnitType ?? "",
      bedrooms: unit?.bedrooms ?? 1,
      bathrooms: unit?.bathrooms ?? 1,
      unitFloor: unit?.unitFloor ?? null,
      monthlyRent: unit?.monthlyRent ?? 0,
      deposit: unit?.deposit ?? 0,
      status: unit?.status ?? "vacant",
      meterId: unit?.meterId ?? ""
    },
  });

  /* =========================
     WATCHERS
  ========================= */

  const propertyId = watch("propertyId");
  const selectedProperty = properties.find(p => String(p.id) === String(propertyId));
  const subscriptionCapacity=useSubscriptionCapacity(selectedProperty?.companyId);
  const [upgradeOpen,setUpgradeOpen]=useState(false);
  const capacityBlocked = !unit && (!selectedProperty || selectedProperty.unitCapacity == null || selectedProperty.remainingUnits == null || selectedProperty.remainingUnits <= 0);
  const unitType = watch("unitType");
  const status = watch("status");
  const draft=useSafeLockDraft("unit-layout",user?.id,open&&!unit,()=>{if(savingRef.current)return null;const v=getValues();return v.unitType!=="one_bedroom"||Number(v.bedrooms)!==1||Number(v.bathrooms)!==1||v.unitFloor!=null?{unitType:v.unitType,bedrooms:v.bedrooms,bathrooms:v.bathrooms,unitFloor:v.unitFloor}:null;});
  const restoreDraft=()=>{const v=draft.restore();if(!v)return;setValue("unitType",v.unitType,{shouldDirty:true,shouldValidate:true});setValue("bedrooms",v.bedrooms,{shouldDirty:true,shouldValidate:true});setValue("bathrooms",v.bathrooms,{shouldDirty:true,shouldValidate:true});setValue("unitFloor",v.unitFloor,{shouldDirty:true,shouldValidate:true});};

  /* =========================
     FILTER METERS
  ========================= */

  const meterQuery=useQuery({
    queryKey:['unit-meter-options',user?.id,String(propertyId??'')],
    queryFn:()=>metersApi.fetchByProperty(String(propertyId)),
    enabled:open&&!authLoading&&!!user&&!!propertyId,
    retry:false,staleTime:0,refetchOnMount:'always',refetchOnWindowFocus:true,
  });
  const metersLoading=meterQuery.isFetching||meterQuery.isPending;
  const availableMeters=availableUnitMeters(meterQuery.data??[],propertyId,unit?.id,unit?.meterId);
  const selectedMeterId=watch("meterId");
  useEffect(()=>{
    if(!open||unit||meterQuery.isFetching||!meterQuery.isSuccess||!selectedMeterId)return;
    if(!availableMeters.some(m=>String(m.id)===String(selectedMeterId)))setValue("meterId","",{shouldValidate:true});
  },[open,unit,selectedMeterId,meterQuery.data,meterQuery.isFetching,meterQuery.isSuccess,setValue]);
  /* =========================
     RESET FORM
  ========================= */

  useEffect(() => {
    if (!open) return;
    setFeedback(null);setUpgradeOpen(false);
    reset({
      propertyId: unit?.propertyId ?? (defaultPropertyId ? String(defaultPropertyId) : ""),
      unitNumber: unit?.unitNumber ?? "",
      unitType: unit?.unitType ?? "one_bedroom",
      customUnitType: unit?.customUnitType ?? "",
      bedrooms: unit?.bedrooms ?? 1,
      bathrooms: unit?.bathrooms ?? 1,
      unitFloor: unit?.unitFloor ?? null,
      monthlyRent: unit?.monthlyRent ?? 0,
      deposit: unit?.deposit ?? 0,
      status: unit?.status ?? "vacant",
      meterId: unit?.meterId ?? "",
    });

  }, [open, unit, defaultPropertyId, reset]);

  /* =========================
     SUBMIT
  ========================= */

  const handleFormSubmit=async(data:UnitFormData)=>{
    if(savingRef.current||feedback||capacityBlocked||(!unit&&data.unitFloor==null)||metersLoading||meterQuery.isError)return;
    savingRef.current=true;setSaving(true);
    try{
      if(!unit){
        const cap=await subscriptionCapacity.refetch();
        if(cap.isError||!cap.data){setFeedback({kind:'error',title:'Unable to verify subscription',message:'Refresh company capacity and try again.'});return;}
        if(capacityUsage(cap.data,'units').blocked){setUpgradeOpen(true);return;}
        const fresh=await meterQuery.refetch();
        if(fresh.isError||!fresh.data){
          setFeedback({kind:'error',title:'Unable to refresh water meters',message:'Current water meter availability could not be verified.',guidance:'Check your connection and try again.'});return;
        }
        if(!availableUnitMeters(fresh.data,data.propertyId).some(m=>String(m.id)===String(data.meterId))){
          setValue("meterId","",{shouldValidate:true});
          setFeedback(unitSaveFailure(new Error("Meter already assigned")));return;
        }
      }
      await onSubmit(data);
      draft.discard();
      reset();
      onOpenChange(false);
    }catch(error){
      if(!unit&&isSubscriptionLimit(error)){await subscriptionCapacity.refetch();setUpgradeOpen(true);return;}
      if(!unit){
        const fresh=await meterQuery.refetch();
        if(fresh.data&&!availableUnitMeters(fresh.data,data.propertyId).some(m=>String(m.id)===String(data.meterId)))setValue("meterId","",{shouldValidate:true});
      }
      setFeedback(unitSaveFailure(error));
    }finally{savingRef.current=false;setSaving(false);}
  };

  /* =========================
     UNIT TYPE LOGIC
  ========================= */

  const handleUnitTypeChange = (type: UnitFormData["unitType"]) => {

    setValue("unitType", type, { shouldValidate: true });

    const bedroomMap: Partial<Record<UnitFormData["unitType"], number>> = {
      studio: 0,
      one_bedroom: 1,
      two_bedroom: 2,
      three_bedroom: 3,
      penthouse: 4,
    };

    const bedrooms = bedroomMap[type];
    if (bedrooms !== undefined) {
      setValue("bedrooms", bedrooms, { shouldValidate: true });
      setValue("customUnitType", "", { shouldValidate: true });
    }
  };

  /* =========================
     UI
  ========================= */

  return (
    <><Dialog open={open} onOpenChange={v=>{if(!saving&&!feedback&&!upgradeOpen)onOpenChange(v);}}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">

        <DialogHeader>
          <DialogTitle>
            {unit ? t("units.editUnit") : t("units.addUnit")}
          </DialogTitle>

          <DialogDescription>
            {unit
              ? "Update the unit details below."
              : "Fill in the details to add a new unit."}
          </DialogDescription>
        </DialogHeader>

        {!unit&&draft.available&&<SafeDraftNotice onRestore={restoreDraft} onDiscard={draft.discard}/>}
        {!unit&&subscriptionCapacity.data&&<CapacityIndicator subscription={subscriptionCapacity.data} kind="units" onUpgrade={()=>setUpgradeOpen(true)}/>}
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">

  {/* PROPERTY */}
  <div className="space-y-2">
    <Label>Property *</Label>

    <Select
      disabled={!!unit||saving}
      value={propertyId ? String(propertyId) : ""}
      onValueChange={(value) => {
        setValue("propertyId", value, { shouldValidate: true });
        setValue("meterId","",{shouldValidate:true});
      }}
    >
      <SelectTrigger>
        <SelectValue placeholder="Select a property" />
      </SelectTrigger>

      <SelectContent>
        {properties.map((property) => (
          <SelectItem key={property.id} value={String(property.id)} disabled={!unit && (property.unitCapacity == null || property.remainingUnits == null || property.remainingUnits <= 0)}>
            {property.name} — {property.unitCapacity == null ? 'Configure capacity' : `${property.remainingUnits ?? '—'} remaining`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>

    {selectedProperty && <p className={capacityBlocked ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
      {selectedProperty.unitCapacity == null ? 'Configure total units in the property settings first.' : `${selectedProperty.registeredUnits ?? '—'} of ${selectedProperty.unitCapacity} registered; ${selectedProperty.remainingUnits ?? '—'} remaining.`}
    </p>}
    {errors.propertyId && (
      <p className="text-sm text-destructive">
        {errors.propertyId.message}
      </p>
    )}
  </div>

  {/* MAIN GRID */}
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

    {/* UNIT NUMBER */}
    <div className="space-y-2">
      <Label>Unit Number *</Label>
      <Input {...register("unitNumber")} placeholder="A101" />
    </div>

    {/* UNIT TYPE */}
    <div className="space-y-2">
      <Label>Unit Type *</Label>

      <Select value={unitType} onValueChange={handleUnitTypeChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="studio">Studio</SelectItem>
          <SelectItem value="one_bedroom">1 Bedroom</SelectItem>
          <SelectItem value="two_bedroom">2 Bedroom</SelectItem>
          <SelectItem value="three_bedroom">3 Bedroom</SelectItem>
          <SelectItem value="penthouse">Penthouse</SelectItem>
          <SelectItem value="custom">Other / Custom Type</SelectItem>
        </SelectContent>
      </Select>
      {unitType === "custom" && (
        <div className="space-y-2">
          <Label htmlFor="customUnitType">Custom Unit Type *</Label>
          <Input id="customUnitType" {...register("customUnitType")} placeholder="e.g. Bedsitter, Shop, Duplex" maxLength={100} required />
          {errors.customUnitType && <p className="text-sm text-destructive">{errors.customUnitType.message}</p>}
        </div>
      )}
    </div>

    {/* BEDROOMS */}
    <div className="space-y-2">
      <Label>Bedrooms</Label>
      <Input type="number" {...register("bedrooms")} />
    </div>

    {/* BATHROOMS */}
    <div className="space-y-2">
      <Label>Bathrooms</Label>
      <Input type="number" {...register("bathrooms")} />
    </div>

    {/* UNIT FLOOR */}
    <div className="space-y-2">
      <Label>Unit Floor {!unit && "*"}</Label>
      <Input type="number" step={1} required={!unit} placeholder="0 = Ground Floor" {...register("unitFloor")} />
      <p className="text-xs text-muted-foreground">0 = Ground Floor, 1 = First Floor, 2 = Second Floor, -1 = First Basement.</p>
      <p className="text-sm font-medium" aria-live="polite">{formatUnitFloor(watch("unitFloor"))}</p>
      {errors.unitFloor && <p className="text-sm text-destructive">{errors.unitFloor.message}</p>}
    </div>

    {/* STATUS */}
    <div className="space-y-2">
      <Label>Status *</Label>

      <Select
        value={status}
        onValueChange={(value) =>
          setValue("status", value as UnitFormData["status"], {
            shouldValidate: true,
          })
        }
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value="vacant">Vacant</SelectItem>
          <SelectItem value="occupied">Occupied</SelectItem>
          <SelectItem value="maintenance">Maintenance</SelectItem>
        </SelectContent>
      </Select>
    </div>

    {/* MONTHLY RENT */}
    <div className="space-y-2">
      <Label>Monthly Rent</Label>
      <Input type="number" {...register("monthlyRent")} />
    </div>

    {/* DEPOSIT */}
    <div className="space-y-2">
      <Label>Deposit</Label>
      <Input type="number" {...register("deposit")} />
    </div>

  </div>

  {/* WATER METER */}
<div className="space-y-2">
  <Label>Water Meter *</Label>

  <Select
    disabled={saving||metersLoading||meterQuery.isError||!!unit||!propertyId}
    value={watch("meterId") ? String(watch("meterId")) : ""}
    onValueChange={(value) =>
      setValue("meterId", value, { shouldValidate: true })
    }
  >
    <SelectTrigger>
      <SelectValue placeholder="Select water meter" />
    </SelectTrigger>

   <SelectContent>
  {metersLoading ? (
    <SelectItem key="loading" value="loading" disabled>
      Loading meters...
    </SelectItem>
  ) : availableMeters.length === 0 ? (
    <SelectItem key="no-meters" value="none" disabled>
      No available meters
    </SelectItem>
  ) : (
   availableMeters.map((meter) => (
  <SelectItem
    key={meter.id}
    value={String(meter.id)}
  >
    {meter.meterName} ({meter.meterType})
  </SelectItem>
))
  )}
</SelectContent>
  </Select>

  {meterQuery.isError&&<div className="flex items-center gap-2 text-sm text-destructive"><span>Unable to load current water meters.</span><Button type="button" size="sm" variant="outline" onClick={()=>void meterQuery.refetch()}>Retry</Button></div>}
  {unit&&<p className="text-xs text-muted-foreground">Use Water Meters to change an existing meter assignment.</p>}
  {errors.meterId && (
    <p className="text-sm text-destructive">
      {errors.meterId.message}
    </p>
  )}
</div>

  {/* FOOTER */}
  <DialogFooter>

    <Button
      variant="outline"
      type="button"
      disabled={saving}
      onClick={() => onOpenChange(false)}
    >
      Cancel
    </Button>

    <Button type="submit" disabled={isLoading || saving || capacityBlocked || metersLoading || meterQuery.isError}>
      {isLoading || saving ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Saving...
        </>
      ) : (
        "Save"
      )}
    </Button>

  </DialogFooter>

</form>
      </DialogContent>
    </Dialog><OperationFeedbackDialog feedback={feedback} onClose={()=>setFeedback(null)}/><CapacityUpgradeDialog open={upgradeOpen} onClose={()=>setUpgradeOpen(false)} subscription={subscriptionCapacity.data??null} kind="units" admin={subscriptionCapacity.admin}/></>
  );
}
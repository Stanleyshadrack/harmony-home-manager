import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PropertyApi } from '@/api/service/add.apartments.service.api';
import { Property, PropertyFormData, Unit, UnitFormData } from '@/types/property';
import { toast } from '@/components/ui/use-toast';
import { mapPropertyFormToApi } from '@/api/mapper/mapPropertyFormToApi';
import { PropertyUnitsApi } from '@/api/service/PropertyUnitsApi';
import { mapUnitFormToApi } from '@/api/mapper/mapPropertyFormToCreateDTO';
import { PropertyUnitApiResponse } from '@/api/dto/CreatePropertyUnitFormData';
import { mapUnitFormToUpdateApi } from '@/api/mapper/mapUnitFormToUpdateApi';

/* =========================
   API → UI mapper
========================= */
const safe = (v?: string | null) => v ?? '';

const mapApiProperty = (p: any): Property => ({
  id: String(p.id),
  name: safe(p.name),
  address: safe(p.address),
  city: safe(p.city),
  state: safe(p.state),
  country: safe(p.country),
  postalCode: safe(p.postalCode),
  propertyType: p.propertyType?.toLowerCase() ?? 'apartment',
  totalUnits: p.totalUnits ?? 0,
  unitCapacity: p.unitCapacity ?? null,
  registeredUnits: p.registeredUnits,
  remainingUnits: p.remainingUnits ?? null,
  occupiedUnits: p.occupiedUnits ?? 0,
  amenities: p.amenities ?? [],
  photos: [],
  companyId: p.companyId ?? null,
  companyName: p.companyName ?? null,
  landlordId: String(p.landlordId ?? ''),
  landlordIds: Array.isArray(p.landlordIds) ? p.landlordIds.map(Number) : [],
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});


export function useProperties() {
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading } = useAuth();

  /* =========================
     FETCH PROPERTIES
  ========================= */
  const propertiesQuery = useQuery({
    queryKey: ['properties', user?.id],
    enabled: !authLoading && !!user,
    queryFn: PropertyApi.fetchAll,
    select: (data) => data.map(mapApiProperty),
    retry: false,
  });

  useEffect(() => {
    if (propertiesQuery.isError) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description:
          (propertiesQuery.error as any)?.message ??
          'Failed to fetch properties',
      });
    }
  }, [propertiesQuery.isError]);

  /* =========================
     CREATE PROPERTY
  ========================= */
  const createMutation = useMutation({
    mutationFn: (data: PropertyFormData) =>
      PropertyApi.create(mapPropertyFormToApi(data)),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({queryKey:['subscription-capacity']});

      toast({
        title: 'Success',
        description: 'Property created successfully',
      });
    },

    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: err?.message ?? 'Failed to create property',
      });
    },
  });

  /* =========================
     UPDATE PROPERTY
  ========================= */
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: PropertyFormData }) =>
      PropertyApi.update(Number(id), data),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({queryKey:['subscription-capacity']});

      toast({
        title: 'Success',
        description: 'Property updated successfully',
      });
    },

    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: err?.message ?? 'Failed to update property',
      });
    },
  });

  /* =========================
     DELETE PROPERTY
  ========================= */
  const deleteMutation = useMutation({
    mutationFn: (id: string) => PropertyApi.delete(Number(id)),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({queryKey:['subscription-capacity']});

      toast({
        title: 'Success',
        description: 'Property deleted successfully',
      });
    },

    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: err?.message ?? 'Failed to delete property',
      });
    },
  });

  /* =========================
     ASSIGN LANDLORD
  ========================= */
  const assignLandlordMutation = useMutation({
    mutationFn: ({
      propertyId,
      landlordId,
    }: {
      propertyId: number;
      landlordId: number;
    }) => PropertyApi.assignLandlord(propertyId, landlordId),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({queryKey:['subscription-capacity']});

      toast({
        title: 'Success',
        description: 'Landlord assigned successfully',
      });
    },

    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: err?.message ?? 'Failed to assign landlord',
      });
    },
  });

  /* =========================
     UNASSIGN LANDLORD
  ========================= */
  const unassignLandlordMutation = useMutation({
    mutationFn: ({ propertyId, landlordId }: { propertyId: number; landlordId: number }) =>
      PropertyApi.unassignLandlord(propertyId, landlordId),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['properties'] });
      queryClient.invalidateQueries({queryKey:['subscription-capacity']});

      toast({
        title: 'Success',
        description: 'Landlord unassigned successfully',
      });
    },

    onError: (err: any) => {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: err?.message ?? 'Failed to unassign landlord',
      });
    },
  });

  return {
    properties: propertiesQuery.data ?? [],
    isLoading: propertiesQuery.isLoading,
    loadError: propertiesQuery.isError ? (propertiesQuery.error instanceof Error ? propertiesQuery.error.message : 'Unable to load properties') : null,

    /* CRUD */
    addProperty: createMutation.mutateAsync,

    updateProperty: (id: string, data: PropertyFormData) =>
      updateMutation.mutateAsync({ id, data }),

    deleteProperty: deleteMutation.mutateAsync,

    /* Landlord assignment */
    assignLandlord: (propertyId: number, landlordId: number) =>
      assignLandlordMutation.mutateAsync({ propertyId, landlordId }),

    unassignLandlord: (propertyId: number, landlordId: number) =>
      unassignLandlordMutation.mutateAsync({ propertyId, landlordId }),
  };
}


// units mapper

export function mapUnitFromApi(api: PropertyUnitApiResponse): Unit {
  return {
    id: String(api.id),
    propertyId: String(api.propertyId),

    unitNumber: api.unitNumber,
    unitType: api.unitType.toLowerCase() as Unit["unitType"],
    customUnitType: api.customUnitType ?? null,


    bedrooms: api.bedrooms,
    bathrooms: api.bathrooms,

    monthlyRent: api.monthlyRent,
    deposit: api.deposit,

    squareFeet: api.squareFeet ?? 0,
    unitFloor: api.unitFloor ?? null,

    status: api.status.toLowerCase() as Unit["status"],

    meterId: api.meterId ?? "",
    meterName: api.meterName ?? "",

    photos: [],
    currentTenantId: undefined,

    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/* ======================================================
   🔒 KEEP useUnits EXACTLY AS YOU HAVE IT
====================================================== */

const EMPTY_UNITS:Unit[]=[];
export function useUnits() {
  const queryClient=useQueryClient();
  const {user,isLoading:authLoading}=useAuth();
  const key=['units',user?.id] as const;
  const [saving,setSaving]=useState(false);
  const unitsQuery=useQuery({
    queryKey:key,
    enabled:!authLoading&&!!user,
    queryFn:async()=> (await PropertyUnitsApi.fetchAll()).map(mapUnitFromApi),
    retry:false,
    staleTime:0,
    refetchOnMount:'always',
  });
  // A successful write remains successful even if a subsequent read fails.
  // Invalidation refetches mounted consumers without a full page reload.
  const refresh=async()=>{
    await Promise.all([
      queryClient.invalidateQueries({queryKey:['units',user?.id]}),
      queryClient.invalidateQueries({queryKey:['properties',user?.id]}),
      queryClient.invalidateQueries({queryKey:['propertyStats']}),
      queryClient.invalidateQueries({queryKey:['unit-meter-options',user?.id]}),
      queryClient.invalidateQueries({queryKey:['subscription-capacity']}),
    ]);
  };
  const addUnit=async(data:UnitFormData)=>{
    setSaving(true);
    try{
      const unit=mapUnitFromApi(await PropertyUnitsApi.create(mapUnitFormToApi(data)));
      await queryClient.cancelQueries({queryKey:key});
      queryClient.setQueryData<Unit[]>(key,prev=>[...(prev??[]).filter(u=>u.id!==unit.id),unit]);
      await refresh();
      return unit;
    }finally{setSaving(false);}
  };
  const updateUnit=async(id:string,data:UnitFormData)=>{
    setSaving(true);
    try{
      const updated=mapUnitFromApi(await PropertyUnitsApi.update(id,mapUnitFormToUpdateApi(data)));
      await queryClient.cancelQueries({queryKey:key});
      queryClient.setQueryData<Unit[]>(key,prev=>[...(prev??[]).filter(u=>u.id!==id),updated]);
      await refresh();
      return updated;
    }finally{setSaving(false);}
  };
  const deleteUnit=async(id:string)=>{
    setSaving(true);
    try{
      await PropertyUnitsApi.delete(id);
      await queryClient.cancelQueries({queryKey:key});
      queryClient.setQueryData<Unit[]>(key,prev=>(prev??[]).filter(u=>u.id!==id));
      await refresh();
    }finally{setSaving(false);}
  };
  return {units:unitsQuery.data??EMPTY_UNITS,isLoading:authLoading||unitsQuery.isLoading||saving,loadError:unitsQuery.error instanceof Error?unitsQuery.error.message:null,addUnit,updateUnit,deleteUnit,refresh};
}

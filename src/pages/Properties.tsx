import {useSubscriptionCapacity,capacityUsage} from '@/hooks/useSubscriptionCapacity';
import {CapacityIndicator,CapacityUpgradeDialog} from '@/components/billing/SubscriptionCapacity';
import { ViewModeToggle, useViewMode } from '@/components/ui/view-mode-toggle';
import { useEffect, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { PropertyApi } from '@/api/service/add.apartments.service.api';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PropertyCard } from '@/components/properties/PropertyCard';
import { RecordListTable } from '@/components/ui/record-list-table';
import { useNavigate } from 'react-router-dom';
import { PropertyForm } from '@/components/properties/PropertyForm';
import { useLandlords } from "@/hooks/useLandlords";
import { useProperties } from '@/hooks/useProperties';
import { Property, PropertyFormData } from '@/types/property';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Plus, Search, Building2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Properties() {
  const [viewMode, setViewMode] = useViewMode('properties');
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { properties, isLoading, loadError, addProperty, updateProperty, deleteProperty } = useProperties();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const capacity=useSubscriptionCapacity();
  const [upgradeOpen,setUpgradeOpen]=useState(false);
  const [checkingCapacity,setCheckingCapacity]=useState(false);
  const requestAdd=async()=>{
    if(checkingCapacity)return;
    if(capacity.landlord){setCheckingCapacity(true);try{const result=await capacity.refetch();if(result.isError||!result.data){toast.error('Unable to verify company subscription. Please try again.');return;}if(capacityUsage(result.data,'properties').blocked){setUpgradeOpen(true);return;}}finally{setCheckingCapacity(false);}}
    
    setIsFormOpen(true);
  };
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [deletingProperty, setDeletingProperty] = useState<Property | null>(null);
  const { getLandlordById } = useLandlords();
  useEffect(()=>{
    const editId=searchParams.get('edit');
    if(!editId || isLoading || loadError)return;
    const selected=properties.find(p=>p.id===editId);
    if(selected){setEditingProperty(selected);setIsFormOpen(true);}
    else toast.error('Property could not be found or is not accessible.');
    setSearchParams(current=>{const next=new URLSearchParams(current);next.delete('edit');return next;},{replace:true});
  },[searchParams,properties,isLoading,loadError,setSearchParams]);
  

  const q = searchQuery.toLowerCase();

const filteredProperties = properties.filter((property) => {
  const matchesSearch =
    property.name.toLowerCase().includes(q) ||
    property.address.toLowerCase().includes(q) ||
    property.city.toLowerCase().includes(q);

  const matchesType =
    filterType === 'all' || property.propertyType === filterType;

  return matchesSearch && matchesType;


  });

  // Use the same authoritative property-statistics endpoint and React Query cache as
  // PropertyCard. List view must never interpret missing DTO counters as zero.
  const propertyStats = useQueries({
    queries: filteredProperties.map(property=>({
      queryKey: ['propertyStats',property.id],
      queryFn:()=>PropertyApi.fetchStats(Number(property.id)),
      staleTime: 30_000,
      retry: false,
    })),
  });
  const propertyStatsById = new Map(filteredProperties.map((property,index)=>[
    property.id,propertyStats[index]
  ] as const));


  const handleUpdateProperty = async (data: PropertyFormData) => {
    if (!editingProperty) return;
    try {
      await updateProperty(editingProperty.id, data);
      toast.success('Property updated successfully');
      setEditingProperty(null);
    } catch (error) {
      toast.error('Failed to update property');
    }
  };

  const handleDeleteProperty = async () => {
    if (!deletingProperty) return;
    try {
      await deleteProperty(deletingProperty.id);
      toast.success('Property deleted successfully');
      setDeletingProperty(null);
    } catch (error) {
      toast.error('Failed to delete property');
    }
  };

  const handleEdit = (property: Property) => {
    setEditingProperty(property);
    setIsFormOpen(true);
  };

  const handleCloseForm = (open: boolean) => {
    setIsFormOpen(open);
    if (!open) setEditingProperty(null);
  };

  return (
    
    <DashboardLayout
      title={t('properties.title')}
      breadcrumbs={[
        { label: t('navigation.dashboard'), href: '/dashboard' },
        { label: t('properties.title') },
      ]}
    >
      {loadError && <div role="alert" className="rounded-lg border border-destructive/50 p-3 mb-4 text-sm text-destructive">Property data could not be refreshed: {loadError}</div>}
      {capacity.landlord&&capacity.data&&<CapacityIndicator subscription={capacity.data} kind="properties" onUpgrade={()=>setUpgradeOpen(true)}/>}
      {capacity.landlord&&capacity.isError&&<div className="mb-4 text-sm text-destructive">Company capacity could not be loaded. <Button variant="outline" size="sm" onClick={()=>void capacity.refetch()}>Retry</Button></div>}
      <CapacityUpgradeDialog open={upgradeOpen} onClose={()=>setUpgradeOpen(false)} subscription={capacity.data??null} kind="properties"/>
      {/* Actions Bar */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={`${t('common.search')} ${t('properties.title').toLowerCase()}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder={t('common.filter')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')} Types</SelectItem>
            <SelectItem value="apartment">Apartment</SelectItem>
            <SelectItem value="house">House</SelectItem>
            <SelectItem value="commercial">Commercial</SelectItem>
            <SelectItem value="mixed">Mixed Use</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={()=>void requestAdd()} disabled={checkingCapacity} className="gap-2">
          <Plus className="h-4 w-4" />
          {t('properties.addProperty')}
        </Button>
      </div>

      <div className="flex justify-end mb-3"><ViewModeToggle value={viewMode} onChange={setViewMode} /></div>
      {/* Properties Grid */}
      {isLoading ? (
        <div role="status" className="py-16 text-center text-muted-foreground">Loading your properties…</div>
      ) : loadError ? (
        <div role="alert" className="py-16 text-center text-destructive">Unable to display properties until the backend connection is restored.</div>
      ) : filteredProperties.length > 0 ? (
        viewMode === 'list' ? (
          <RecordListTable
            records={filteredProperties}
            getKey={property=>property.id}
            columns={[
              {key:'name',header:'Property',render:property=><span className="font-medium">{property.name}</span>},
              {key:'address',header:'Address',render:property=>property.address||'—'},
              {key:'postal',header:'Postal Code',render:property=>property.postalCode||'—'},
              {key:'location',header:'City / Country',render:property=>[property.city,property.country].filter(Boolean).join(', ')||'—'},
              {key:'type',header:'Type',render:property=>property.propertyType},
              {key:'company',header:'Company',render:property=>property.companyName||'—'},
              {key:'units',header:'Units',render:property=>{
                const result=propertyStatsById.get(property.id);
                if(!result||result.isPending)return <span className="text-muted-foreground">Loading…</span>;
                if(result.isError)return <span className="text-destructive" title="Unable to load unit statistics">Unavailable</span>;
                return result.data?.totalUnits??'—';
              }},
              {key:'occupied',header:'Occupied',render:property=>{
                const result=propertyStatsById.get(property.id);
                return result?.isSuccess?result.data?.occupiedUnits??'—':'—';
              }},
            ]}
            actions={property=>[
              {label:'View details',onSelect:()=>navigate(`/properties/${property.id}`)},
              {label:'Manage units',onSelect:()=>navigate(`/units?property=${property.id}`)},
              {label:'Edit property',onSelect:()=>handleEdit(property)},
              {label:'Delete property',destructive:true,separatorBefore:true,onSelect:()=>setDeletingProperty(property)}
            ]}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredProperties.map(property=>{
              const landlord=getLandlordById(Number(property.landlordId));
              return <PropertyCard key={property.id} property={property}
                owner={landlord?{firstName:landlord.firstName,lastName:landlord.lastName,email:landlord.email,phone:landlord.phone}:undefined}
                onEdit={handleEdit} onDelete={setDeletingProperty}/>;
            })}
          </div>
        )
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 bg-muted rounded-full mb-4">
            <Building2 className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium mb-2">No properties found</h3>
          <p className="text-muted-foreground mb-4">
            {searchQuery || filterType !== 'all'
              ? 'Try adjusting your search or filter criteria'
              : 'Get started by adding your first property'}
          </p>
          {!searchQuery && filterType === 'all' && (
            <Button onClick={()=>void requestAdd()} disabled={checkingCapacity} className="gap-2">
              <Plus className="h-4 w-4" />
              {t('properties.addProperty')}
            </Button>
          )}
        </div>
      )}

      {/* Property Form Dialog */}
     <PropertyForm
  open={isFormOpen}
  onOpenChange={handleCloseForm}
  property={editingProperty}
/>


      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingProperty} onOpenChange={() => setDeletingProperty(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Property</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingProperty?.name}"? This action cannot be undone
              and will also delete all associated units.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteProperty}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}

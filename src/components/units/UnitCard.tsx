import { useTranslation } from 'react-i18next';
import { Unit } from '@/types/property';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Home, Bed, Bath, Square, MoreVertical, Edit, Trash2, User, Droplets } from 'lucide-react';

interface UnitCardProps {
  unit: Unit;
  propertyName?: string;
  onEdit: (unit: Unit) => void;
  onDelete: (unit: Unit) => void;
}

export function UnitCard({ unit, propertyName, onEdit, onDelete }: UnitCardProps) {
  const { t } = useTranslation();

  const getStatusBadge = (status: Unit['status']) => {
    switch (status) {
case 'occupied':
  return <Badge className="bg-green-500 text-white">Occupied</Badge>

case 'vacant':
  return <Badge className="bg-blue-500 text-white">Vacant</Badge>

case 'maintenance':
  return <Badge className="bg-yellow-500 text-black">Maintenance</Badge>
    }
  };

  const getUnitTypeLabel = (type: Unit['unitType']) => {
    const labels: Record<Unit['unitType'], string> = {
      studio: 'Studio',
      one_bedroom: '1 Bedroom',
      two_bedroom: '2 Bedroom',
      three_bedroom: '3 Bedroom',
      penthouse: 'Penthouse',
      custom: unit.customUnitType || 'Custom',
    };
    return labels[type];
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Card className="min-w-0 h-full hover:shadow-md transition-shadow">
      <CardHeader className="p-4 pb-3">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <div className={`p-2 shrink-0 rounded-lg ${
              unit.status === 'occupied' ? 'bg-success/10' :
              unit.status === 'vacant' ? 'bg-info/10' : 'bg-warning/10'
            }`}>
              <Home className={`h-5 w-5 ${
                unit.status === 'occupied' ? 'text-success' :
                unit.status === 'vacant' ? 'text-info' : 'text-warning'
              }`} />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-lg break-words">{unit.unitNumber}</h3>
              {propertyName && (
                <p className="text-sm text-muted-foreground break-words">{propertyName}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {getStatusBadge(unit.status)}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={'Actions for unit '+unit.unitNumber}>
                  <MoreVertical className="h-4 w-4 shrink-0" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(unit)}>
                  <Edit className="mr-2 h-4 w-4" />
                  {t('common.edit')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => onDelete(unit)}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('common.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardHeader>
      <CardContent className="min-w-0 px-4 pb-4">
        <div className="space-y-4">
          <Badge variant="outline">{getUnitTypeLabel(unit.unitType)}</Badge>
          
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
            <div className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-muted-foreground">
              <Bed className="h-4 w-4 shrink-0" />
              <span>{unit.bedrooms} {unit.bedrooms === 1 ? 'Bed' : 'Beds'}</span>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-muted-foreground">
              <Bath className="h-4 w-4 shrink-0" />
              <span>{unit.bathrooms} {unit.bathrooms === 1 ? 'Bath' : 'Baths'}</span>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-muted-foreground">
              <Square className="h-4 w-4 shrink-0" />
              <span>{unit.unitFloor == null ? 'Floor not set' : unit.unitFloor === 0 ? 'Ground floor' : `Floor ${unit.unitFloor}`}</span>
            </div>
          </div>

          <div className="flex min-w-0 items-start gap-2 text-sm text-muted-foreground">
           <Droplets className="h-4 w-4 shrink-0 mt-0.5 text-blue-400" />
<span className="min-w-0 [overflow-wrap:anywhere]">Meter: {unit.meterName || "Not assigned"}</span>
          </div>

          <div className="pt-2 border-t">
            <div className="grid grid-cols-2 items-start gap-2">
              <div>
                <p className="text-sm text-muted-foreground">{t('units.monthlyRent')}</p>
                <p className="text-lg font-bold text-primary break-words tabular-nums">{formatCurrency(unit.monthlyRent)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">{t('units.deposit')}</p>
                <p className="text-sm font-medium break-words tabular-nums">{formatCurrency(unit.deposit)}</p>
              </div>
            </div>
          </div>

          {unit.currentTenantId && (
            <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">Tenant assigned</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

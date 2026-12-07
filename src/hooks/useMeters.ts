import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ApiHttpError } from "@/api/https";
import { useToast } from "@/hooks/use-toast";
import { metersApi } from "@/api/service/metersApi.service";
import { WaterMeter } from "@/api/dto/WaterMeterDTO";
import { WaterMeterStats } from "@/api/dto/WaterMeterDTO";

export function useMeters() {
  const { toast } = useToast();
  const { user, isLoading: authLoading } = useAuth();

  const [meters, setMeters] = useState<WaterMeter[]>([]);
  const [stats, setStats] = useState<WaterMeterStats | null>(null);
  const [loading, setLoading] = useState(false);

  const loadMeters = async () => {
    try {
      setLoading(true);
      const data = await metersApi.fetchAll();
      setMeters(data);
    } catch (error) {
      if (error instanceof ApiHttpError && [401, 403, 423].includes(error.status)) return;
      toast({
        title: "Error",
        description: "Failed to load water meters",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const data = await metersApi.getStats();
      setStats(data);
    } catch (error) {
      if (!(error instanceof ApiHttpError && [401, 403, 423].includes(error.status))) {
        console.warn("Failed to load meter stats", error);
      }
    }
  };

  const createMeter = async (meter: WaterMeter) => {
    try {
      const created = await metersApi.create(meter);

      setMeters((prev) => [...prev, created]);

      toast({
        title: "Meter Added",
        description: `Water meter ${created.meterName} created successfully`,
      });

      await loadStats();
      return true;
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create water meter",
        variant: "destructive",
      });
    }
  };

  const updateMeter = async (id: number, meter: WaterMeter) => {
    try {
      const updated = await metersApi.update(id, meter);

      setMeters((prev) =>
        prev.map((m) => (m.id === id ? updated : m))
      );

      toast({
        title: "Meter Updated",
        description: `Water meter ${meter.id} updated successfully`,
      });

      await loadStats();
      return true;
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update meter",
        variant: "destructive",
      });
    }
  };

  const assignMeter = async (meterId: number, unitId: number) => {
  try {
    const updated = await metersApi.assignUnit(meterId, unitId);

    setMeters((prev) =>
      prev.map((m) => (m.id === meterId ? updated : m))
    );

    toast({
      title: "Meter Assigned",
      description: `Meter assigned successfully`,
    });

    // refresh stats and meters
    await loadStats();
    await loadMeters();
    return true;

  } catch (error) {
    console.error(error);

    toast({
      title: "Error",
      description: error instanceof Error ? error.message : "Failed to assign meter",
      variant: "destructive",
    });
  }
};

  const deleteMeter = async (id: number) => {
    try {
      await metersApi.delete(id);

      setMeters((prev) => prev.filter((m) => m.id !== id));

      toast({
        title: "Meter Deleted",
        description: "Water meter removed successfully",
      });

      await loadStats();
      return true;
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete meter",
        variant: "destructive",
      });
    }
  };

  const unassignMeter = async (meterId: number) => {
    try {
      const updated = await metersApi.unassign(meterId);
      setMeters(prev => prev.map(m => m.id === meterId ? updated : m));
      await loadStats();
      await loadMeters();
      toast({title: "Meter unassigned", description: "The meter was retained for audit and made inactive"});
      return true;
    } catch (error) {
      toast({title: "Unassign failed",
        description: error instanceof Error ? error.message : "Unable to unassign",
        variant: "destructive"});
      return false;
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setMeters([]);
      setStats(null);
      setLoading(false);
      return;
    }
    void loadMeters();
    void loadStats();
  }, [authLoading, user?.id]);

  return {
    meters,
    stats,
    loading,
    createMeter,
    updateMeter,
    assignMeter,
    unassignMeter,
    deleteMeter,
    reload: async()=>{await Promise.all([loadMeters(),loadStats()]);},
  };
}
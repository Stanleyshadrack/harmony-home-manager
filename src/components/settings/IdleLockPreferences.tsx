import { useEffect, useState } from 'react';
import { Clock3, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { getIdleLockMinutes, getIdleLockMax, IDLE_LOCK_OPTIONS, IdleLockMinutes, lockSession, setIdleLockMinutes } from '@/services/sessionLock';

export function IdleLockPreferences() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [minutes, setMinutes] = useState<IdleLockMinutes>(5);
  useEffect(() => {
    if (user?.id) setMinutes(getIdleLockMinutes(user.id,user.role,user.idleLockMaxMinutes));
  }, [user?.id,user?.role,user?.idleLockMaxMinutes]);
  const max=getIdleLockMax(user?.role,user?.idleLockMaxMinutes);

  const selectMinutes = (value: string) => {
    if (!user?.id) return;
    const selected = Number(value);
    if (!IDLE_LOCK_OPTIONS.some(option => option === selected)) return;
    const next = selected as IdleLockMinutes;
    try {
      setIdleLockMinutes(user.id, next,user.role,user.idleLockMaxMinutes);
      setMinutes(next);
      toast({ title: 'Auto-lock preference saved', description: `Your screen will lock after ${next} minute${next === 1 ? '' : 's'} of inactivity.` });
    } catch {
      toast({ title: 'Could not save auto-lock preference', variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Clock3 className="h-5 w-5"/>Automatic screen lock</CardTitle>
        <CardDescription>
          Choose when your personal session locks after inactivity. An animated 5-second warning lets you select Continue working before the screen locks. This does not affect Super Admin maintenance locks.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3">
          <Label>Lock after inactivity</Label>
          <RadioGroup value={String(minutes)} onValueChange={selectMinutes} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {IDLE_LOCK_OPTIONS.map(value => (
              <label key={value}
                className={`flex min-h-16 min-w-0 items-start gap-2 rounded-xl border p-3 transition-colors ${value>max?'opacity-45 cursor-not-allowed':'cursor-pointer hover:border-primary/60'} ${minutes===value?'border-primary bg-primary/5':''}`}>
                <RadioGroupItem disabled={value>max} value={String(value)} id={`idle-lock-${value}`}/>
                <span className="min-w-0 font-medium">{value} {value === 1 ? 'minute' : 'minutes'}{value===5&&<span className="block text-xs font-normal text-muted-foreground">Recommended</span>}</span>
              </label>
            ))}
          </RadioGroup>
          <p className="text-xs text-muted-foreground">Maximum permitted by your security policy: {max} minutes. Longer intervals are unavailable for your role. Sign out and sign in after a policy change to refresh your session.</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-4">
          <div className="space-y-1">
            <p className="flex items-center gap-2 text-sm font-medium">
              <LockKeyhole className="h-4 w-4"/> Lock instantly
            </p>
            <p className="text-xs text-muted-foreground">Lock this session now without waiting for the inactivity timer.</p>
          </div>
          <Button variant="outline" onClick={() => lockSession('manual',true,undefined,user??undefined)}>
            <LockKeyhole className="mr-2 h-4 w-4"/> Lock now
          </Button>
        </div>
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0"/>
          Your choice is saved for this account in this browser. Unlock with your password or an enrolled passkey; additional verification may be required.
        </p>
      </CardContent>
    </Card>
  );
}

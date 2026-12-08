"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, CheckCircle2, Loader2, Mail, Search, ShieldCheck, UserPlus, UserRound } from "lucide-react";
import { toast } from "sonner";
import type { UserRole } from "@/contexts/AuthContext";
import { inviteUserService, invitationApi, type InviteOptions, type InviteSummary, type InvitationHistory, type InviteUserPayload, managedInvitationApi, type PrivateInvitation } from "@/api/service/invite.user.service.api";
import { listIdentityScopes, type IdentityScope } from "@/lib/identityPool";

type Role = InviteUserPayload["role"];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inviterRole: UserRole;
  initialRole?: Role;
}

export function InviteUserDialog({ open, onOpenChange, inviterRole, initialRole }: Props) {
  const [email, setEmail] = useState("");
  const [method,setMethod] = useState<"EMAIL"|"MANAGED">("EMAIL");
  const [managedAvailable,setManagedAvailable] = useState(false);
  const [scopes,setScopes] = useState<IdentityScope[]>([]);
  const [landlordId,setLandlordId] = useState<number|null>(null);
  const [landlordSearch,setLandlordSearch] = useState("");
  const [privateInvite,setPrivateInvite] = useState<PrivateInvitation|null>(null);
  const [view,setView] = useState<"create"|"manage"|"success">("create");
  const [step,setStep] = useState<1|2>(1);
  const [choosingLandlord,setChoosingLandlord] = useState(false);
  const managed = method==="MANAGED";
  const managedFlag = process.env.NEXT_PUBLIC_IAM_MANAGED_INVITATIONS_ENABLED==="true"
    && process.env.NEXT_PUBLIC_IAM_POOL_ENABLED==="true"
    && process.env.NEXT_PUBLIC_IAM_MANAGED_AUTH_ENABLED==="true";
  const [role, setRole] = useState<Role>("TENANT");
  const [propertyIds, setPropertyIds] = useState<number[]>([]);
  const [unitId, setUnitId] = useState<number | null>(null);
  const [companyId, setCompanyId] = useState<number | null>(null);
  const [options, setOptions] = useState<InviteOptions>({ properties: [], units: [], companies: [] });
  const [invitations, setInvitations] = useState<InviteSummary[]>([]);
  const [history,setHistory] = useState<InvitationHistory[]>([]);
  const [inviteFilter,setInviteFilter] = useState<"OPEN"|"PENDING"|"EXPIRED"|"COMPLETED"|"HISTORY">("OPEN");
  const [revokeTarget,setRevokeTarget] = useState<InviteSummary|null>(null);
  const visibleInvites = invitations.filter(inv => inviteFilter==="OPEN"
    ? inv.status==="PENDING"||inv.status==="EXPIRED"
    : inviteFilter==="HISTORY"?inv.status==="REVOKED":inv.status===inviteFilter);
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const [available, existing, revoked] = await Promise.all([
        invitationApi.options(), invitationApi.list(), invitationApi.history(),
      ]);
      setOptions(available);
      setInvitations(existing);
      setHistory(revoked);
      if(managedFlag) {
        try {
          const capability=await managedInvitationApi.available();
          const allowed=capability.enabled?await listIdentityScopes():[];
          setScopes(allowed);
          setManagedAvailable(capability.enabled && allowed.length>0);
        } catch {
          setManagedAvailable(false);
          setScopes([]);
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load invitation options");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      setView("create");
      setStep(1);
      setChoosingLandlord(false);
      setRole(initialRole ?? "TENANT");
      setInviteFilter("OPEN");
      setRevokeTarget(null);
      setEmail("");
      setMethod("EMAIL");
      setPrivateInvite(null);
      setLandlordId(null);
      setLandlordSearch("");
      setManagedAvailable(false);
      setScopes([]);
      setCompanyId(null);
      setPropertyIds([]);
      setUnitId(null);
      void refresh();
    } else {
      setPrivateInvite(null);
      setRevokeTarget(null);
    }
  }, [open, initialRole, inviterRole]);

  // Super admins choose a company; landlords automatically use their own.
  const companies = options.companies;
  const ownCompanyId = inviterRole === "landlord" ? companies[0]?.id ?? null : null;
  const effectiveCompanyId = inviterRole === "landlord" && role === "LANDLORD"
    ? ownCompanyId : companyId;

  const selectedScope=scopes.find(scope=>scope.landlordId===landlordId);
  const scopeQuery=landlordSearch.trim().toLocaleLowerCase();
  const matchingScopes=scopes.filter(scope=>!scopeQuery||[scope.landlordName,scope.companyName,scope.label].some(value=>value?.toLocaleLowerCase().includes(scopeQuery)));
  const properties = options.properties.filter(p =>
    managed ? selectedScope!==undefined && p.companyId===selectedScope.companyId && (selectedScope.propertyIds??[]).includes(p.id) :
    role !== "LANDLORD" || effectiveCompanyId === null || p.companyId === effectiveCompanyId
  );

  const selectedProperties=propertyIds.filter(id=>properties.some(p=>p.id===id));
  const availableUnits = options.units.filter(u => selectedProperties.includes(u.propertyId));
  const managedScopeInvalid=managed&&(!selectedScope||!Array.isArray(selectedScope.propertyIds)||selectedProperties.length!==propertyIds.length);
  const selectedUnitValid=unitId!==null&&availableUnits.some(u=>u.id===unitId);

  const canContinue=!loading&&!working&&(managed?managedAvailable&&!!selectedScope&&Array.isArray(selectedScope.propertyIds):/^\S+@\S+\.\S+$/.test(email.trim()))&&(role!=="LANDLORD"||effectiveCompanyId!==null);

  function showView(next:"create"|"manage") {
    setPrivateInvite(null);
    setView(next);
    if(next==="create")setStep(1);
  }

  function selectRole(next: Role) {
    setRole(next);
    if(next==="LANDLORD")setMethod("EMAIL");
    setPropertyIds([]);
    setUnitId(null);
    setCompanyId(null);
  }

  function toggleProperty(id: number, checked: boolean) {
    setPropertyIds(previous => {
      const next = role === "TENANT"
        ? (checked ? [id] : [])
        : (checked ? [...previous, id] : previous.filter(p => p !== id));
      return Array.from(new Set(next));
    });
    setUnitId(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!managed && (!email.trim() || !/^\S+@\S+\.\S+$/.test(email.trim()))) {
      toast.error("Enter a valid email address");
      return;
    }
    if(managedScopeInvalid){
      toast.error("Select properties assigned to the chosen landlord. Refresh invitation options if the assignment has changed.");
      return;
    }
    if (role !== "LANDLORD" && !selectedProperties.length) {
      toast.error("Select an assigned property");
      return;
    }
    if (role === "TENANT" && !selectedUnitValid) {
      toast.error("Select a vacant unit for this tenant");
      return;
    }
    if (role === "LANDLORD" && !effectiveCompanyId) {
      toast.error("Select the landlord's company");
      return;
    }

    if(managed && (!managedAvailable||!landlordId||role==="LANDLORD")){
      toast.error("Choose an authorized landlord for the managed identity");
      return;
    }
    setWorking(true);
    setPrivateInvite(null);
    try {
      if(managed && role!=="LANDLORD" && landlordId!==null) {
        const result=await managedInvitationApi.create({role,landlordId,apartmentIds:selectedProperties,unitId:role==="TENANT"?unitId:undefined});
        setPrivateInvite(result);
        setView("success");
        toast.success("Private invitation created; no email was sent");
      } else {
      await inviteUserService({
        email: email.trim(),
        role,
        apartmentIds: propertyIds,
        companyId: role === "LANDLORD" ? effectiveCompanyId : undefined,
        unitId: role === "TENANT" ? unitId : undefined,
      });
      toast.success("Invitation accepted by email service");
      setView("manage");
      }
      setEmail("");
      setPropertyIds([]);
      setUnitId(null);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Invitation could not be sent");
      if(managed){setPropertyIds([]);setUnitId(null);await refresh();}
    } finally {
      setWorking(false);
    }
  }

  async function action(invitation: InviteSummary, task: "resend" | "revoke") {
    setWorking(true);
    try {
      setPrivateInvite(null);
      if (task === "resend" && invitation.managed) {
        const result=await managedInvitationApi.reissue(invitation.id);
        setPrivateInvite(result);
        setView("success");
        toast.success("New private link issued; the old link is invalid");
      } else if(task==="resend") {
        await invitationApi.resend(invitation.id);
        toast.success("Invitation resent");
      } else {
        const result=await invitationApi.revoke(invitation.id);
        setInvitations(previous=>previous.filter(item=>item.id!==invitation.id));
        setRevokeTarget(null);
        toast.success(result.disposition==="DELETED"
          ?"Invitation revoked and unused account deleted"
          :"Invitation revoked; account archived to preserve history");
      }
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update invitation");
    } finally {
      setWorking(false);
    }
  }

  const roles: { value: Role; label: string }[] = inviterRole === "super_admin"
    ? [{ value: "TENANT", label: "Tenant" }, { value: "EMPLOYEE", label: "Employee" }, { value: "LANDLORD", label: "Landlord" }]
    : [{ value: "TENANT", label: "Tenant" }, { value: "EMPLOYEE", label: "Employee" },
       { value: "LANDLORD", label: "Landlord" }];

  return (
    <>
    <Dialog open={open} onOpenChange={value=>{if(!working)onOpenChange(value);}}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-2xl max-h-[92dvh] overflow-y-auto gap-0 rounded-2xl p-0">
        <div className="sticky top-0 z-20 space-y-4 border-b bg-background px-5 pb-4 pt-6 sm:px-8">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="flex items-center gap-2 text-xl"><UserPlus className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>Invitations</DialogTitle>
            <DialogDescription>Invite users and manage their onboarding.</DialogDescription>
          </DialogHeader>
          {view!=="success"&&<div role="group" aria-label="Invitation view" className="grid grid-cols-2 gap-1 rounded-xl bg-muted/50 p-1">
            <Button type="button" variant={view==="create"?"secondary":"ghost"} className="min-w-0 rounded-lg" aria-pressed={view==="create"} disabled={working} onClick={()=>showView("create")}>New invitation</Button>
            <Button type="button" variant={view==="manage"?"secondary":"ghost"} className="min-w-0 rounded-lg" aria-pressed={view==="manage"} disabled={working} onClick={()=>showView("manage")}>Manage invitations</Button>
          </div>}
        </div>
        {loading && <p role="status" className="px-5 pt-3 text-sm text-muted-foreground sm:px-8">Loading invitation details…</p>}
        {view==="success" && privateInvite && (
          <div className="space-y-6 p-5 sm:p-8">
            <div className="space-y-2 text-center" role="status"><CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden="true"/><h3 className="text-xl font-semibold">Private invitation ready</h3><p className="text-sm text-muted-foreground">Share the secure link with the intended recipient.</p></div>
            <div className="space-y-2 rounded-xl border bg-muted/30 p-4"><p className="text-xs font-medium text-muted-foreground">System identity</p><p className="text-sm font-semibold break-all">{privateInvite.email}</p></div>
            <p className="text-xs text-muted-foreground">Verify the recipient in person or through a trusted private channel before sharing. This link is a credential. It expires {new Date(privateInvite.expiresAt).toLocaleString()}.</p>
            <Input readOnly aria-label="Private onboarding link" value={privateInvite.onboardingUrl} onFocus={e=>e.currentTarget.select()} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(privateInvite.onboardingUrl);toast.success("Private link copied");}catch{toast.error("Select and copy the link manually");}}}>Copy private link</Button>
              <Button type="button" variant="outline" onClick={()=>showView("manage")}>Manage invitations</Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">The recipient sets a password and security method during onboarding, then waits for any required approvals.</p>
            <Button type="button" variant="ghost" className="w-full" onClick={()=>showView("create")}>Create another invitation</Button>
          </div>
        )}
        {view==="create"&&<form onSubmit={event=>{if(step===1){event.preventDefault();if(canContinue)setStep(2);}else void submit(event);}}>
          <div className="space-y-6 p-5 sm:p-8">
          <div className="space-y-2"><p className="text-xs font-medium uppercase tracking-wide text-primary">Step {step} of 2</p><h3 className="text-lg font-semibold">{step===1?"Account details":"Property assignment"}</h3><div className="grid grid-cols-2 gap-2" aria-hidden="true"><span className="h-1 rounded-full bg-primary"/><span className={`h-1 rounded-full ${step===2?"bg-primary":"bg-muted"}`}/></div></div>
          {step===1?<>
          <div className="space-y-2">
            <Label htmlFor="invite-role">User role</Label>
            <Select value={role} onValueChange={value => selectRole(value as Role)} disabled={working||loading}>
              <SelectTrigger id="invite-role"><SelectValue /></SelectTrigger>
              <SelectContent>{roles.map(r => <SelectItem value={r.value} key={r.value}>{r.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {managedAvailable && role!=="LANDLORD" && (
            <div className="space-y-2">
              <Label>Invitation method</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className={`relative flex min-w-0 items-start gap-3 rounded-xl border p-4 text-sm cursor-pointer transition-colors ${!managed?"border-primary bg-primary/5 ring-1 ring-primary/30":"bg-card hover:border-primary/50"}`}>
                  <input className="mt-1 accent-primary" type="radio" name="invitation-method" checked={!managed} disabled={working} onChange={()=>{setMethod("EMAIL");setPropertyIds([]);setUnitId(null);}} />
                  <span className="min-w-0"><Mail className="mb-2 h-5 w-5 text-primary" aria-hidden="true"/><strong>Personal email</strong><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Email invitation and email OTP.</span></span>
                </label>
                <label className={`relative flex min-w-0 items-start gap-3 rounded-xl border p-4 text-sm cursor-pointer transition-colors ${managed?"border-primary bg-primary/5 ring-1 ring-primary/30":"bg-card hover:border-primary/50"}`}>
                  <input className="mt-1 accent-primary" type="radio" name="invitation-method" checked={managed} disabled={working} onChange={()=>{setMethod("MANAGED");setEmail("");setLandlordSearch("");setChoosingLandlord(false);setLandlordId(scopes.length===1?scopes[0].landlordId:null);setPropertyIds([]);setUnitId(null);}} />
                  <span className="min-w-0"><ShieldCheck className="mb-2 h-5 w-5 text-primary" aria-hidden="true"/><strong>System-managed identity</strong><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Private onboarding link. No personal email required. Secure sign-in with password and authenticator or passkey.</span></span>
                </label>
              </div>
            </div>
          )}
          {!managed && <div className="space-y-1">
            <Label htmlFor="invite-email">Email address</Label>
            <Input id="invite-email" type="email" required value={email}
              onChange={e => setEmail(e.target.value)} />
          </div>}
          {managed && <div className="space-y-3 rounded-xl border bg-card p-3 sm:p-4">
            <div><Label htmlFor="invite-landlord-search" className="text-sm font-semibold">Select landlord</Label><p className="mt-1 text-xs text-muted-foreground">Choose the landlord responsible for this invitation.</p></div>
            {selectedScope && <div className="flex min-w-0 items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><UserRound className="h-5 w-5" aria-hidden="true"/></span>
              <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{selectedScope.landlordName||selectedScope.label}</p>{selectedScope.companyName&&<p className="break-words text-xs text-muted-foreground">{selectedScope.companyName}</p>}<p className="text-xs text-muted-foreground">{selectedScope.propertyIds?.length??0} assigned properties</p></div>
              <Button type="button" variant="ghost" size="sm" disabled={working||loading} aria-expanded={choosingLandlord} onClick={()=>{setChoosingLandlord(v=>!v);setLandlordSearch("");}}>{choosingLandlord?"Hide":"Change"}</Button>
            </div>}
            {(!selectedScope||choosingLandlord)&&<><div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden="true"/><Input id="invite-landlord-search" placeholder="Search by landlord or company name" className="pl-9" value={landlordSearch} disabled={working||loading} onChange={e=>setLandlordSearch(e.target.value)}/></div>
            <fieldset className="max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1" disabled={working||loading}>
              <legend className="sr-only">Authorized landlords</legend>
              {matchingScopes.map(scope=><label key={scope.landlordId} className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring ${landlordId===scope.landlordId?"border-primary bg-primary/5":"border-transparent hover:bg-muted/60"}`}>
                <input type="radio" className="shrink-0 accent-primary" name="invite-landlord" checked={landlordId===scope.landlordId} onChange={()=>{setLandlordId(scope.landlordId);setChoosingLandlord(false);setLandlordSearch("");setPropertyIds([]);setUnitId(null);}}/>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><UserRound className="h-4 w-4" aria-hidden="true"/></span>
                <span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{scope.landlordName||scope.label}</span>{scope.companyName&&<span className="mt-0.5 block break-words text-xs text-muted-foreground">{scope.companyName}</span>}<span className="mt-0.5 block text-xs text-muted-foreground">{scope.propertyIds?.length??0} assigned properties</span></span>
              </label>)}
              {!matchingScopes.length&&<p className="px-2 py-3 text-sm text-muted-foreground" role="status">{loading?"Loading landlords…":"No matching landlords."}</p>}
            </fieldset></>}
            <p className="text-xs leading-relaxed text-muted-foreground">Only properties assigned to the selected landlord are available. A system identity is allocated automatically.</p>
          </div>}
          {role === "LANDLORD" && (
            <div className="space-y-1">
              <Label>Company <span className="text-destructive">*</span></Label>
              {inviterRole === "landlord" ? (
                <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  {companies[0]?.name || "Your company is not available"}
                  <p className="text-xs text-muted-foreground">
                    New landlords are automatically attached to your company.
                  </p>
                </div>
              ) : (
                <Select value={companyId === null ? "" : String(companyId)}
                  onValueChange={value => { setCompanyId(Number(value)); setPropertyIds([]); }}>
                  <SelectTrigger><SelectValue placeholder="Select company" /></SelectTrigger>
                  <SelectContent>{companies.map(company => (
                    <SelectItem key={company.id} value={String(company.id)}>{company.name}</SelectItem>
                  ))}</SelectContent>
                </Select>
              )}
              {!companies.length && !loading && (
                <p className="text-sm text-destructive">
                  {inviterRole === "landlord"
                    ? "Your account must be attached to a valid company."
                    : "Create a company in the Companies tab before inviting a landlord."}
                </p>
              )}
            </div>
          )}
          </>:<>
          <div className="space-y-1 rounded-xl border bg-muted/30 p-4"><p className="text-xs font-medium text-muted-foreground">Inviting {role.toLowerCase()} · {managed?"System-managed identity":"Personal email"}</p><p className="break-words text-sm font-semibold">{managed?(selectedScope?.landlordName||selectedScope?.label):email}</p>{managed&&selectedScope?.companyName&&<p className="text-xs text-muted-foreground">{selectedScope.companyName}</p>}</div>
          <fieldset className="space-y-3 rounded-xl border p-4">
            <legend className="px-1 text-sm font-semibold">Assigned {role === "TENANT" ? "property" : "properties"} {role === "LANDLORD" && <span className="font-normal text-muted-foreground">(optional)</span>}</legend>
            {role === "LANDLORD" && (
              <p className="text-xs text-muted-foreground">
                You can invite a landlord without assigning properties. After approval, they can create properties within their company.
              </p>
            )}
            {!properties.length && <p className="text-sm text-muted-foreground">
              {managed ? !selectedScope?"Select a landlord first.":!Array.isArray(selectedScope.propertyIds)?"Update or restart the backend to load landlord property assignments.":"No eligible properties are assigned to this landlord." : role === "LANDLORD" ? "No properties in this company yet. You can still send the invitation." : "No available properties."}
            </p>}
            {properties.map(property => (
              <label key={property.id} className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${propertyIds.includes(property.id)?"border-primary bg-primary/5":"hover:bg-muted/50"}`}>
                <input type="checkbox" checked={propertyIds.includes(property.id)}
                  onChange={e => toggleProperty(property.id, e.target.checked)}
                  disabled={working} />
                <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true"/><span className="min-w-0 break-words">{property.name}</span>
              </label>
            ))}
          </fieldset>
          {role === "TENANT" && (
            <div className="space-y-1">
              <Label>Vacant unit</Label>
              <Select value={unitId === null ? "" : String(unitId)}
                onValueChange={value => setUnitId(Number(value))}>
                <SelectTrigger><SelectValue placeholder="Select a vacant unit" /></SelectTrigger>
                <SelectContent>{availableUnits.map(unit => (
                  <SelectItem key={unit.id} value={String(unit.id)}>{unit.unitNumber}</SelectItem>
                ))}</SelectContent>
              </Select>
            </div>
          )}
          </>}
          </div>
          <DialogFooter className="sticky bottom-0 z-10 gap-2 border-t bg-background px-5 py-4 sm:px-8">
            <Button type="button" variant="outline" disabled={working} onClick={() => step===2?setStep(1):onOpenChange(false)}>{step===2?"Back":"Cancel"}</Button>
            {step===1?<Button type="submit" disabled={!canContinue}>Continue</Button>:<Button type="submit" disabled={working || loading || managedScopeInvalid || (managed && (!managedAvailable || !landlordId)) || (role === "LANDLORD" ? effectiveCompanyId === null : !selectedProperties.length || (role === "TENANT" && !selectedUnitValid))}>
              {working ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}
              {managed?"Create private invitation":"Send invitation"}
            </Button>}
          </DialogFooter>
        </form>}

        {view==="manage"&&<div className="space-y-5 p-5 sm:p-8">
          <h3 className="text-lg font-semibold">Existing invitations</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Invitation status filter">
            {([{value:"OPEN",label:"Open"},{value:"PENDING",label:"Pending"},{value:"EXPIRED",label:"Expired"},{value:"COMPLETED",label:"Completed"},{value:"HISTORY",label:"History"}] as const).map(filter=>
              <Button key={filter.value} type="button" size="sm" variant={inviteFilter===filter.value?"secondary":"ghost"}
                aria-pressed={inviteFilter===filter.value} onClick={()=>setInviteFilter(filter.value)}>{filter.label}</Button>)}
          </div>
          {!loading && !visibleInvites.length && (inviteFilter!=="HISTORY"||!history.length) &&
            <p className="text-sm text-muted-foreground">{inviteFilter==="OPEN"?"No pending or expired invitations.":inviteFilter==="HISTORY"?"No revocation history.":"No invitations in this status."}</p>}
          {visibleInvites.map(inv => (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm" key={inv.id}>
              <div className="min-w-0"><div className="font-medium break-all">{inv.email}</div>
                <div className="text-muted-foreground">{inv.role} · {inv.status==="COMPLETED"?"Onboarding submitted":inv.status==="REVOKED"?"Previously revoked":inv.status}</div>
              </div>
              {inv.status!=="COMPLETED" && <div className="flex gap-2">
                {inv.status!=="REVOKED" && <Button size="sm" variant="outline" disabled={working || (inv.managed&&!managedAvailable)} onClick={() => action(inv, "resend")}>{inv.managed?"Reissue private link":"Resend"}</Button>}
                <Button size="sm" variant="destructive" disabled={working}
                  onClick={()=>setRevokeTarget(inv)}>{inv.status==="REVOKED"?"Remove unused account":"Revoke"}</Button>
              </div>}
            </div>
          ))}
          {inviteFilter==="HISTORY" && history.map(item=>(
            <div className="rounded-xl border p-4 text-sm" key={"history-"+item.originalUserId}>
              <div className="font-medium break-all">{item.email}</div>
              <div className="text-muted-foreground">{item.role} · Revoked · {item.disposition==="DELETED"?"Account deleted":"Account archived"}</div>
              <div className="text-xs text-muted-foreground">{new Date(item.revokedAt).toLocaleString()}{item.managed?" · System-managed identity":""}</div>
            </div>
          ))}
          {inviteFilter==="HISTORY"&&history.length>=200&&<p className="text-xs text-muted-foreground">Showing the latest 200 revocations.</p>}
        </div>}
      </DialogContent>
    </Dialog>
    <AlertDialog open={revokeTarget!==null} onOpenChange={value=>{if(!value&&!working)setRevokeTarget(null);}}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{revokeTarget?.status==="REVOKED"?"Remove previously revoked invitation?":"Revoke invitation?"}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <span className="block font-medium break-all">{revokeTarget?.email}</span>
            <span className="block">This permanently cancels the invitation. The link stops working and the unused account is deleted if it has no dependent records. Accounts with history are archived instead. The revocation is recorded.</span>
            {revokeTarget?.managed&&<span className="block">The reserved system identity returns to the available pool. Its original ownership record is retained.</span>}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={working}>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={working||!revokeTarget} onClick={()=>{if(revokeTarget)void action(revokeTarget,"revoke");}}>
            {working?<Loader2 className="h-4 w-4 mr-2 animate-spin" />:null}
            {revokeTarget?.status==="REVOKED"?"Remove invitation":"Revoke invitation"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}

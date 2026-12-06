"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, UserPlus } from "lucide-react";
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
  const [privateInvite,setPrivateInvite] = useState<PrivateInvitation|null>(null);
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
      setRole(initialRole ?? "TENANT");
      setInviteFilter("OPEN");
      setRevokeTarget(null);
      setEmail("");
      setMethod("EMAIL");
      setPrivateInvite(null);
      setLandlordId(null);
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
  const properties = options.properties.filter(p =>
    managed ? selectedScope!==undefined && p.companyId===selectedScope.companyId && (selectedScope.propertyIds??[]).includes(p.id) :
    role !== "LANDLORD" || effectiveCompanyId === null || p.companyId === effectiveCompanyId
  );

  const selectedProperties=propertyIds.filter(id=>properties.some(p=>p.id===id));
  const availableUnits = options.units.filter(u => selectedProperties.includes(u.propertyId));
  const managedScopeInvalid=managed&&(!selectedScope||!Array.isArray(selectedScope.propertyIds)||selectedProperties.length!==propertyIds.length);
  const selectedUnitValid=unitId!==null&&availableUnits.some(u=>u.id===unitId);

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
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Invite user</DialogTitle>
          <DialogDescription>Invitations expire after 48 hours. Landlords may invite colleagues into their company, employees for assigned properties and tenants for vacant units.</DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Loading available properties and invitations…</p>}
        {privateInvite && (
          <div className="space-y-2 rounded-md border p-3" role="status">
            <h3 className="font-semibold">Private onboarding invitation</h3>
            <p className="text-sm break-all">System identity: {privateInvite.email}</p>
            <p className="text-xs text-muted-foreground">Verify the recipient in person or through a trusted private channel before sharing. This link is a credential. It expires {new Date(privateInvite.expiresAt).toLocaleString()}.</p>
            <Input readOnly aria-label="Private onboarding link" value={privateInvite.onboardingUrl} onFocus={e=>e.currentTarget.select()} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(privateInvite.onboardingUrl);toast.success("Private link copied");}catch{toast.error("Select and copy the link manually");}}}>Copy private link</Button>
              <Button type="button" variant="outline" onClick={()=>setPrivateInvite(null)}>Hide link</Button>
            </div>
            <p className="text-xs text-muted-foreground">The user sets a password and chooses a security method during onboarding. After required approvals, they can sign in without a separate activation credential. They can reopen this private link to check status.</p>
          </div>
        )}
        <form className="space-y-4" onSubmit={submit}>
          {managedAvailable && role!=="LANDLORD" && (
            <div className="space-y-2">
              <Label>Invitation method</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex items-start gap-2 rounded-md border p-3 text-sm cursor-pointer">
                  <input type="radio" name="invitation-method" checked={!managed} disabled={working} onChange={()=>{setMethod("EMAIL");setPropertyIds([]);setUnitId(null);}} />
                  <span><strong>Personal email</strong><span className="block text-xs text-muted-foreground">Email invitation and email OTP.</span></span>
                </label>
                <label className="flex items-start gap-2 rounded-md border p-3 text-sm cursor-pointer">
                  <input type="radio" name="invitation-method" checked={managed} disabled={working} onChange={()=>{setMethod("MANAGED");setEmail("");setLandlordId(scopes.length===1?scopes[0].landlordId:null);setPropertyIds([]);setUnitId(null);}} />
                  <span><strong>System-managed identity</strong><span className="block text-xs text-muted-foreground">No personal email. One private onboarding link and password plus authenticator or passkey.</span></span>
                </label>
              </div>
            </div>
          )}
          {!managed && <div className="space-y-1">
            <Label htmlFor="invite-email">Email address</Label>
            <Input id="invite-email" type="email" required value={email}
              onChange={e => setEmail(e.target.value)} />
          </div>}
          {managed && <div className="space-y-1">
            <Label>Landlord scope</Label>
            <Select value={landlordId===null?"":String(landlordId)} onValueChange={value=>{setLandlordId(Number(value));setPropertyIds([]);setUnitId(null);}}>
              <SelectTrigger><SelectValue placeholder="Select landlord" /></SelectTrigger>
              <SelectContent>{scopes.map(scope=><SelectItem key={scope.landlordId} value={String(scope.landlordId)}>{scope.label}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Only properties assigned to this landlord can be selected. The system allocates the next available identity when you create the invitation.</p>
          </div>}
          <div className="space-y-1">
            <Label>User role</Label>
            <Select value={role} onValueChange={value => selectRole(value as Role)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{roles.map(r => <SelectItem value={r.value} key={r.value}>{r.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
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
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Assigned {role === "TENANT" ? "property" : "properties"} {role === "LANDLORD" && <span className="font-normal text-muted-foreground">(optional)</span>}</legend>
            {role === "LANDLORD" && (
              <p className="text-xs text-muted-foreground">
                You can invite a landlord without assigning properties. After approval, they can create properties within their company.
              </p>
            )}
            {!properties.length && <p className="text-sm text-muted-foreground">
              {managed ? !selectedScope?"Select a landlord first.":!Array.isArray(selectedScope.propertyIds)?"Update or restart the backend to load landlord property assignments.":"No eligible properties are assigned to this landlord." : role === "LANDLORD" ? "No properties in this company yet. You can still send the invitation." : "No available properties."}
            </p>}
            {properties.map(property => (
              <label key={property.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={propertyIds.includes(property.id)}
                  onChange={e => toggleProperty(property.id, e.target.checked)}
                  disabled={working} />
                {property.name}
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
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            <Button type="submit" disabled={working || loading || managedScopeInvalid || (managed && (!managedAvailable || !landlordId)) || (role === "LANDLORD" ? effectiveCompanyId === null : !selectedProperties.length || (role === "TENANT" && !selectedUnitValid))}>
              {working ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}
              {managed?"Create private invitation":"Send invitation"}
            </Button>
          </DialogFooter>
        </form>

        <div className="border-t pt-3 space-y-3">
          <h3 className="text-sm font-semibold">Existing invitations</h3>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Invitation status filter">
            {([{value:"OPEN",label:"Open"},{value:"PENDING",label:"Pending"},{value:"EXPIRED",label:"Expired"},{value:"COMPLETED",label:"Completed"},{value:"HISTORY",label:"History"}] as const).map(filter=>
              <Button key={filter.value} type="button" size="sm" variant={inviteFilter===filter.value?"secondary":"ghost"}
                aria-pressed={inviteFilter===filter.value} onClick={()=>setInviteFilter(filter.value)}>{filter.label}</Button>)}
          </div>
          {!loading && !visibleInvites.length && (inviteFilter!=="HISTORY"||!history.length) &&
            <p className="text-sm text-muted-foreground">{inviteFilter==="OPEN"?"No pending or expired invitations.":inviteFilter==="HISTORY"?"No revocation history.":"No invitations in this status."}</p>}
          {visibleInvites.map(inv => (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border p-2 text-sm" key={inv.id}>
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
            <div className="rounded border p-2 text-sm" key={"history-"+item.originalUserId}>
              <div className="font-medium break-all">{item.email}</div>
              <div className="text-muted-foreground">{item.role} · Revoked · {item.disposition==="DELETED"?"Account deleted":"Account archived"}</div>
              <div className="text-xs text-muted-foreground">{new Date(item.revokedAt).toLocaleString()}{item.managed?" · System-managed identity":""}</div>
            </div>
          ))}
          {inviteFilter==="HISTORY"&&history.length>=200&&<p className="text-xs text-muted-foreground">Showing the latest 200 revocations.</p>}
        </div>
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

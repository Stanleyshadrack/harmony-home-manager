import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { managedAuthEnabled, issueActivation, recoverAccount, quarantineAccount, releaseQuarantine, type IssuedActivation } from '@/lib/managedAuth';
import { identityStatuses, listIdentityScopes, listIdentities, generateIdentities, reserveIdentity, changeUnassignedIdentity, identityHistory, getMigrationPreview, migrationCandidates, getOwnership, stageAssignment, cancelStagedAssignment, type GenerateIdentities, type PoolIdentity } from '@/lib/identityPool';

const readable = (s:string) => s.charAt(0)+s.slice(1).toLowerCase();
const selectStyle = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm';

export default function IdentityPool() {
  const {user} = useAuth();
  const qc=useQueryClient();
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('');
  const [page,setPage]=useState(0);
  const [scope,setScope]=useState('');
  const [role,setRole]=useState<'EMPLOYEE'|'TENANT'>('EMPLOYEE');
  const [count,setCount]=useState('1');
  const [confirm,setConfirm]=useState(false);
  const [action,setAction]=useState<{kind:'reserve'}|{kind:'release-reservation'|'retire';identity:PoolIdentity}|null>(null);
  const [lifecycle,setLifecycle]=useState<{id:number;kind:'recover'|'quarantine'|'release';email:string}|null>(null);
  const [reason,setReason]=useState('');
  const [verified,setVerified]=useState(false);
  const [issued,setIssued]=useState<IssuedActivation|null>(null);
  const [issueConfirm,setIssueConfirm]=useState(false);
  const issue=useMutation({mutationFn:issueActivation,onSuccess:setIssued,onError:()=>toast.error('Unable to issue an activation credential. Check the account eligibility.')});
  const [stageId,setStageId]=useState<number|null>(null);
  const [candidateQuery,setCandidateQuery]=useState('');
  const [candidateId,setCandidateId]=useState('');
  const [assignmentConfirm,setAssignmentConfirm]=useState<'stage'|'cancel'|null>(null);
  const [historyId,setHistoryId]=useState<number|null>(null);
  const [reservation,setReservation]=useState('');
  const key=['identity-pool',user?.id] as const;
  const identities=useQuery({queryKey:[...key,search,status,page],queryFn:()=>listIdentities(search,status,page),enabled:!!user,retry:false});
  const scopes=useQuery({queryKey:[...key,'scopes'],queryFn:listIdentityScopes,enabled:!!user,retry:false});
  const mutation=useMutation({mutationFn:generateIdentities,onSuccess:(items)=>{
    toast.success(items.length+' available identities generated.');
    setPage(0);
    void qc.invalidateQueries({queryKey:key});
  },onError:()=>toast.error('Could not confirm identity generation. Refresh the list before trying again.')});
  const valid=Number.isInteger(Number(count))&&Number(count)>=1&&Number(count)<=50&&!!scopes.data?.some(s=>String(s.landlordId)===scope);
  const payload:GenerateIdentities={landlordId:Number(scope),role,count:Number(count)};
  const changeLifecycle=useMutation({mutationFn:async (a:NonNullable<typeof lifecycle>)=>{
    if(a.kind==='recover')return await recoverAccount(a.id,reason.trim(),verified);
    if(a.kind==='quarantine')await quarantineAccount(a.id,reason.trim());
    else await releaseQuarantine(a.id,reason.trim(),verified);
    return null;
  },onSuccess:(value)=>{setLifecycle(null);setReason('');setVerified(false);setIssued(value);void qc.invalidateQueries({queryKey:key});toast.success('Account lifecycle updated.');},onError:()=>toast.error('Action not confirmed. Verify departure, scope or reviewer requirements before retrying.')});
  const openLifecycle=(id:number,email:string,kind:'recover'|'quarantine'|'release')=>{setReason('');setVerified(false);setLifecycle({id,email,kind});};
  const transition=useMutation({mutationFn:async (a:NonNullable<typeof action>)=>{
    if(a.kind==='reserve'){
      const result=await reserveIdentity({landlordId:Number(scope),role});
      setReservation(result.identity.email+' · reserved until '+new Date(result.expiresAt).toLocaleString());
    }else await changeUnassignedIdentity(a.identity.id,a.kind);
  },onSuccess:()=>{toast.success('Identity pool updated.');void qc.invalidateQueries({queryKey:key});},onError:()=>toast.error('Unable to confirm the change. Refresh the identity register before retrying.')});
  const history=useQuery({queryKey:[...key,'history',historyId],queryFn:()=>identityHistory(historyId!),enabled:historyId!==null,retry:false});
  const ownership=useQuery({queryKey:[...key,'ownership',stageId],queryFn:()=>getOwnership(stageId!),enabled:stageId!==null,retry:false});
  const currentOwner=ownership.data?.find(o=>!o.releasedAt);
  const candidates=useQuery({queryKey:[...key,'candidates',stageId,candidateQuery],queryFn:()=>migrationCandidates(stageId!,candidateQuery),enabled:stageId!==null&&ownership.isSuccess&&!currentOwner,retry:false});
  const assignment=useMutation({mutationFn:async (kind:'stage'|'cancel')=>{
    if(stageId===null)throw new Error('No identity selected');
    if(kind==='stage')await stageAssignment(stageId,Number(candidateId));else await cancelStagedAssignment(stageId);
  },onSuccess:()=>{toast.success('Migration assignment updated. Existing sign-in is unchanged.');setStageId(null);setCandidateId('');void qc.invalidateQueries({queryKey:key});},onError:()=>toast.error('Unable to confirm the assignment. Refresh before retrying.')});
  const preview=useQuery({queryKey:[...key,'migration-preview'],queryFn:getMigrationPreview,enabled:user?.role==='super_admin',retry:false});
  const data=identities.data;
  return <DashboardLayout title="Identity Management">
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">Manage the pool of system-generated addresses. This validation release manages unassigned identities only; it does not change user login or create external mailboxes.</p>
      {identities.isError ? <div role="alert" className="rounded-md border p-4">
        <p>Identity management is unavailable or you do not have access.</p>
        <Button variant="outline" onClick={()=>void identities.refetch()}>Retry</Button>
      </div> : <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><CardHeader><CardTitle className="text-sm">Total identities</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data?Object.values(data.counts).reduce((a,b)=>a+b,0):'—'}</CardContent></Card>
        {identityStatuses.map(s=><Card key={s}><CardHeader><CardTitle className="text-sm">{readable(s)}</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data?data.counts[s]:'—'}</CardContent></Card>)}
      </div>}
      {user?.role==='super_admin'&&<Card><CardHeader><CardTitle>Migration preview</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Read-only assessment. Existing sign-in and permissions are unchanged.</p>
        {preview.isPending?<p>Loading migration assessment…</p>:preview.isError?<p role="alert">Unable to load migration assessment.</p>:preview.data&&<>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{[
            ['Users without assigned identities',preview.data.unmappedCurrentIdentities],
            ['Existing business-domain addresses',preview.data.existingDomainAddresses],
            ['Employee titles needing review',preview.data.employeeTitlesNeedingReview]
          ].map(([name,value])=><div key={String(name)} className="rounded-md border p-3"><p className="text-sm text-muted-foreground">{name}</p><p className="text-xl font-semibold">{value}</p></div>)}</div>
          <div className="grid gap-4 sm:grid-cols-2"><div><h3 className="font-medium">Existing users by role</h3>{preview.data.userCounts.map(u=><p key={u.role} className="text-sm">{u.role.replaceAll('_',' ')}: {u.count}</p>)}</div>
          <div><h3 className="font-medium">Recognized employee categories</h3>{preview.data.categoryCounts.map(c=><p key={c.category_code} className="text-sm">{c.category_code.replaceAll('_',' ')}: {c.count}</p>)}</div></div>
          <Button variant="outline" disabled={preview.isFetching} onClick={()=>void preview.refetch()}>Refresh assessment</Button>
        </>}
      </CardContent></Card>}
      <Card><CardHeader><CardTitle>Generate available identities</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1"><Label htmlFor="identity-scope">Landlord</Label><select id="identity-scope" className={selectStyle} value={scope} onChange={e=>setScope(e.target.value)} disabled={scopes.isPending||scopes.isError||mutation.isPending}><option value="">Select landlord</option>{scopes.data?.map(s=><option key={s.landlordId} value={s.landlordId}>{s.label}</option>)}</select></div>
          <div className="space-y-1"><Label htmlFor="identity-role">User type</Label><select id="identity-role" className={selectStyle} value={role} onChange={e=>setRole(e.target.value==='TENANT'?'TENANT':'EMPLOYEE')} disabled={mutation.isPending}><option value="EMPLOYEE">Employee</option><option value="TENANT">Tenant</option></select></div>
          <div className="space-y-1"><Label htmlFor="identity-count">Quantity (1–50)</Label><Input id="identity-count" type="number" min={1} max={50} value={count} onChange={e=>setCount(e.target.value)} disabled={mutation.isPending}/></div>
        </div>
        {scopes.isError&&<p role="alert" className="text-sm text-destructive">Unable to load authorized landlords.</p>}
        {scopes.data?.length===0&&<p className="text-sm text-muted-foreground">No authorized landlord scope is available.</p>}
        <Button disabled={!valid||mutation.isPending} onClick={()=>setConfirm(true)}>{mutation.isPending?'Generating…':'Generate identities'}</Button>
        <Button className="ml-2" variant="outline" disabled={!scope||scopes.isError||transition.isPending||mutation.isPending} onClick={()=>setAction({kind:'reserve'})}>Reserve next available</Button>
        {reservation&&<p role="status" className="break-all text-sm">{reservation}</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Identity register</CardTitle></CardHeader><CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input aria-label="Search identities" placeholder="Search email address" maxLength={255} value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/>
          <select className={selectStyle} aria-label="Filter by status" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">All statuses</option>{identityStatuses.map(s=><option key={s} value={s}>{readable(s)}</option>)}</select>
        </div>
        {identities.isPending?<p role="status">Loading identities…</p>:data?.items.length===0?<p className="text-muted-foreground">No identities match your filters.</p>:<div className="space-y-2">{data?.items.map(i=><div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div className="min-w-0"><p className="break-all font-medium">{i.email}</p><p className="text-xs text-muted-foreground">{readable(i.role)} · Landlord {i.landlordId??'Platform'}</p></div><span className="rounded-full border px-2 py-1 text-xs">{readable(i.status)}</span><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>setHistoryId(i.id)}>History</Button>{managedAuthEnabled&&(i.role==='EMPLOYEE'||i.role==='TENANT')&&<>{(i.status==='ACTIVE'||i.status==='SUSPENDED')&&<><Button size="sm" variant="outline" disabled={changeLifecycle.isPending} onClick={()=>openLifecycle(i.id,i.email,'recover')}>Recover account</Button><Button size="sm" variant="outline" disabled={changeLifecycle.isPending} onClick={()=>openLifecycle(i.id,i.email,'quarantine')}>Quarantine</Button></>}{i.status==='QUARANTINED'&&user?.role==='super_admin'&&<Button size="sm" variant="outline" disabled={changeLifecycle.isPending} onClick={()=>openLifecycle(i.id,i.email,'release')}>Review release</Button>}</>}{(i.role==='EMPLOYEE'||i.role==='TENANT')&&i.status==='RESERVED'&&<><Button size="sm" variant="outline" disabled={transition.isPending} onClick={()=>{setStageId(i.id);setCandidateQuery('');setCandidateId('')}}>Migration assignment</Button><Button size="sm" variant="outline" disabled={transition.isPending} onClick={()=>setAction({kind:'release-reservation',identity:i})}>Release</Button></>}{(i.role==='EMPLOYEE'||i.role==='TENANT')&&i.status==='AVAILABLE'&&<Button size="sm" variant="outline" disabled={transition.isPending} onClick={()=>setAction({kind:'retire',identity:i})}>Retire</Button>}</div></div>)}</div>}
        {data&&<div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted-foreground">{data.total} identities · Page {page+1}</span><div className="flex gap-2"><Button variant="outline" disabled={page===0||identities.isFetching} onClick={()=>setPage(p=>p-1)}>Previous</Button><Button variant="outline" disabled={(page+1)*data.size>=data.total||identities.isFetching} onClick={()=>setPage(p=>p+1)}>Next</Button></div></div>}
      </CardContent></Card>
      {stageId!==null&&<Card><CardHeader><CardTitle>Stage identity assignment</CardTitle></CardHeader><CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">This operation associates a reserved identity with an eligible existing user for migration. It does not activate the new login address or change credentials.</p>
        <Button variant="outline" disabled={assignment.isPending} onClick={()=>setStageId(null)}>Close</Button>
        {ownership.isPending?<p>Loading ownership…</p>:ownership.isError?<p role="alert">Unable to verify ownership.</p>:<>
          {currentOwner?<div className="space-y-2"><p>Staged for user ID {currentOwner.userId}</p>{managedAuthEnabled&&<Button disabled={issue.isPending} onClick={()=>{setIssued(null);setIssueConfirm(true)}}>Issue activation credential</Button>}<Button variant="outline" disabled={assignment.isPending} onClick={()=>setAssignmentConfirm('cancel')}>Cancel staged assignment</Button></div>:<>
            <Input aria-label="Find eligible accounts" placeholder="Search by name or user ID" maxLength={100} value={candidateQuery} onChange={e=>{setCandidateQuery(e.target.value);setCandidateId('')}}/>
            {candidates.isPending?<p>Loading eligible users…</p>:candidates.isError?<p role="alert">Unable to load eligible users.</p>:<>
              <select aria-label="Eligible account" className={selectStyle} value={candidateId} onChange={e=>setCandidateId(e.target.value)}><option value="">Choose eligible existing account</option>{candidates.data?.map(c=><option value={c.userId} key={c.userId}>{c.name||'User'} (ID {c.userId})</option>)}</select>
              <Button disabled={!candidates.data?.some(c=>String(c.userId)===candidateId)||assignment.isPending} onClick={()=>setAssignmentConfirm('stage')}>Stage assignment</Button>
            </>}
          </>}
          <h3 className="font-medium">Ownership history</h3>
          {ownership.data?.length===0?<p className="text-sm text-muted-foreground">No previous assignments.</p>:ownership.data?.map((o,index)=><p key={index} className="text-sm">User {o.userId} · {new Date(o.assignedAt).toLocaleString()} · {o.releasedAt?'Released '+new Date(o.releasedAt).toLocaleString():'Current staging'}</p>)}
        </>}
      </CardContent></Card>}
      {historyId!==null&&<Card><CardHeader><CardTitle>Identity history</CardTitle></CardHeader><CardContent className="space-y-2"><Button variant="outline" onClick={()=>setHistoryId(null)}>Close history</Button>{history.isPending?<p>Loading…</p>:history.isError?<p role="alert">Unable to load identity history.</p>:history.data?.map((h,index)=><p className="text-sm" key={index}>{h.action.replaceAll('_',' ')} · {new Date(h.at).toLocaleString()} · Actor {h.actorId}</p>)}</CardContent></Card>}
    </div>
    <AlertDialog open={lifecycle!==null} onOpenChange={open=>{if(!open&&!changeLifecycle.isPending)setLifecycle(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{lifecycle?.kind==='recover'?'Recover managed account':lifecycle?.kind==='release'?'Approve quarantine release':'Quarantine departed account'}</AlertDialogTitle><AlertDialogDescription className="break-all">{lifecycle?.email}. {lifecycle?.kind==='recover'?'This revokes current login credentials and requires the account owner to enroll again.':lifecycle?.kind==='release'?'A different platform administrator must review release. Financial and personal history is retained.':'Complete the existing business departure workflow first. This disables account access and revokes credentials.'}</AlertDialogDescription></AlertDialogHeader><div className="space-y-3"><Label htmlFor="lifecycle-reason">Reason (do not include secrets)</Label><Input id="lifecycle-reason" maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} disabled={changeLifecycle.isPending}/>{lifecycle?.kind!=='quarantine'&&<label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>{lifecycle?.kind==='recover'?'I verified the account owner using the approved offline identity procedure.':'I reviewed outstanding responsibilities, deposits and financial obligations.'}</label>}</div><AlertDialogFooter><AlertDialogCancel disabled={changeLifecycle.isPending}>Cancel</AlertDialogCancel><Button disabled={reason.trim().length<10||changeLifecycle.isPending||(lifecycle?.kind!=='quarantine'&&!verified)} onClick={()=>{if(lifecycle)changeLifecycle.mutate(lifecycle)}}>{changeLifecycle.isPending?'Processing…':'Confirm'}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={issueConfirm} onOpenChange={setIssueConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Issue activation credential?</AlertDialogTitle><AlertDialogDescription>Verify the intended person's identity first. Deliver the credential through a private trusted channel. Issuing a new credential revokes the previous one.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={issue.isPending||stageId===null} onClick={()=>{if(stageId!==null)issue.mutate(stageId);setIssueConfirm(false)}}>Issue</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={issued!==null} onOpenChange={open=>{if(!open)setIssued(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Private activation credential</AlertDialogTitle><AlertDialogDescription>This is displayed once. Give it only to the verified account owner. Do not send it through ordinary notifications.</AlertDialogDescription></AlertDialogHeader>{issued&&<div className="space-y-2 text-sm break-all"><p>System identity: {issued.email}</p><p>Activation ID: {issued.activationId}</p><p className="select-all rounded-md border p-3 font-mono">{issued.credential}</p><p>Expires: {new Date(issued.expiresAt).toLocaleString()}</p></div>}<AlertDialogFooter><AlertDialogAction onClick={()=>setIssued(null)}>Close securely</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={assignmentConfirm!==null} onOpenChange={open=>{if(!open)setAssignmentConfirm(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Confirm migration assignment</AlertDialogTitle><AlertDialogDescription>{assignmentConfirm==='stage'?'Record a pending assignment for the selected existing user, without enabling a new login.':'Cancel the staged assignment and return the unused address to the pool. Historical ownership remains recorded.'}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={assignment.isPending} onClick={()=>{if(assignmentConfirm)assignment.mutate(assignmentConfirm);setAssignmentConfirm(null)}}>Confirm</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={action!==null} onOpenChange={open=>{if(!open)setAction(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Confirm identity change</AlertDialogTitle><AlertDialogDescription>{action?.kind==='reserve'?'Reserve the next available identity for 24 hours. No user account or login will be changed.':action?.kind==='retire'?'Permanently retire this unused identity.':'Return this unassigned reservation to the available pool.'}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={transition.isPending} onClick={()=>{if(action)transition.mutate(action);setAction(null)}}>Confirm</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={confirm} onOpenChange={setConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Generate available identities?</AlertDialogTitle><AlertDialogDescription>Generate {count} {role.toLowerCase()} identities for the selected landlord. These addresses will not be assigned to users or enabled for sign-in.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={!valid||mutation.isPending} onClick={()=>{if(valid)mutation.mutate(payload);setConfirm(false)}}>Generate</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </DashboardLayout>;
}

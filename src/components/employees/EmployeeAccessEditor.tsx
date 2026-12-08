import {useState,useEffect} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {categories,permissions,getEmployeeAccess,saveEmployeeAccess} from '@/lib/employeeAccess';
import {useAuth} from '@/contexts/AuthContext';
import {toast} from 'sonner';
export function EmployeeAccessEditor({employeeId,onClose}:{employeeId:number|null;onClose:()=>void}){
 const {user}=useAuth();const qc=useQueryClient();
 const query=useQuery({queryKey:['employee-access',user?.id,employeeId],queryFn:()=>getEmployeeAccess(employeeId!),enabled:employeeId!==null,retry:false});
 const [selected,setSelected]=useState<string[]>([]);const [overrides,setOverrides]=useState<Record<string,boolean>>({});
 useEffect(()=>{setSelected(query.data?.categories??[]);setOverrides(query.data?.overrides??{})},[query.data,employeeId]);
 const save=useMutation({mutationFn:()=>saveEmployeeAccess(employeeId!,{categories:selected,overrides}),onSuccess:()=>{toast.success('Employee categories and permissions saved.');void qc.invalidateQueries({queryKey:['employee-access']});onClose();},onError:()=>toast.error('Unable to save access configuration.')});
 return <Dialog open={employeeId!==null} onOpenChange={open=>{if(!open&&!save.isPending)onClose()}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Employee categories and permissions</DialogTitle><DialogDescription>Choose one or more categories. Overrides apply only to the two currently supported capabilities. Existing resource ownership restrictions still apply.</DialogDescription></DialogHeader>
 {query.isPending?<p>Loading access…</p>:query.isError?<p role="alert">Unable to retrieve authorized employee access.</p>:<div className="space-y-4">
 {query.data?.reviewRequired&&<p role="alert" className="text-sm text-muted-foreground">This employee's previous job title requires review.</p>}
 <div className="grid gap-2 sm:grid-cols-2">{categories.map(c=><label className="flex gap-2 items-center text-sm" key={c}><input type="checkbox" checked={selected.includes(c)} onChange={e=>setSelected(old=>e.target.checked?[...old,c]:old.filter(x=>x!==c))}/>{c.replaceAll('_',' ')}</label>)}</div>
 <div className="space-y-3">{permissions.map(p=><label key={p} className="grid gap-1 text-sm">{p==='WATER_RECORD'?'Record water readings':'Work on assigned maintenance'}<select className="rounded-md border bg-background p-2" value={overrides[p]===undefined?'default':overrides[p]?'allow':'deny'} onChange={e=>{const value=e.target.value;setOverrides(old=>{const next={...old};if(value==='default')delete next[p];else next[p]=value==='allow';return next;});}}><option value="default">Use category defaults</option><option value="allow">Allow</option><option value="deny">Deny</option></select></label>)}</div>
 </div>}
 <DialogFooter><Button variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button><Button disabled={!query.isSuccess||!selected.length||save.isPending} onClick={()=>save.mutate()}>{save.isPending?'Saving…':'Save access'}</Button></DialogFooter>
 </DialogContent></Dialog>;
}

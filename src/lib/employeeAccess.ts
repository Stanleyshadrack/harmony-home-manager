import {useQuery} from '@tanstack/react-query';
import {useAuth} from '@/contexts/AuthContext';
import {apiRequest} from '@/api/https';
export const employeeAccessEnabled=process.env.NEXT_PUBLIC_IAM_PERMISSIONS_ENABLED==='true';
export const categories=['CARETAKER','PLUMBER','ELECTRICIAN','WELDER','SECURITY','REAL_ESTATE_AGENT'] as const;
export const permissions=['WATER_RECORD','MAINTENANCE_WORK'] as const;
export type EmployeeAccess={employeeId:number;categories:string[];overrides:Record<string,boolean>;effectivePermissions:string[];reviewRequired:boolean;enforcementEnabled:boolean};
export function getEmployeeAccess(id:number){return apiRequest<never,EmployeeAccess>({path:'/api/employee-access/'+id,method:'GET'});}
export function saveEmployeeAccess(id:number,body:{categories:string[];overrides:Record<string,boolean>}){return apiRequest<typeof body,EmployeeAccess>({path:'/api/employee-access/'+id,method:'PUT',body,retry:false});}
export function useEmployeeAccess(){
 const {user}=useAuth();
 const query=useQuery({queryKey:['employee-access-me',user?.id],queryFn:()=>apiRequest<never,EmployeeAccess>({path:'/api/employee-access/me',method:'GET'}),enabled:employeeAccessEnabled&&user?.role==='employee',retry:false,refetchInterval:30000});
 const allowed=(p:string)=>!employeeAccessEnabled||user?.role!=='employee'||!!query.data?.effectivePermissions.includes(p);
 return {query,allowed};
}

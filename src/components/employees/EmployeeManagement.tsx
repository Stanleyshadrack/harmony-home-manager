import { useState, useRef } from 'react';
import { employeeAccessEnabled } from '@/lib/employeeAccess';
import { EmployeeAccessEditor } from './EmployeeAccessEditor';
import { Employee } from '@/hooks/useEmployees';
import { useMaintenance } from '@/hooks/useMaintenance';
import { useAuth } from '@/contexts/AuthContext';
import { InviteUserDialog } from '@/components/admin/InviteUserDialog';
import { useInAppNotifications } from '@/hooks/useInAppNotifications';
import { useNotifications } from '@/hooks/useNotifications';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import {
  Users,
  UserPlus,
  Search,
  MoreHorizontal,
  Building2,
  CheckCircle,
  XCircle,
  UserCheck,
  UserX,
  Mail,
  Phone,
  Clock,
  Wrench,
  AlertTriangle,
  Home,
  ClipboardList,
  CreditCard,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useAllEmployeesData } from '@/hooks/use.employees.hook';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/https';

/**
 * Employee hireDate is nullable in the backend. Never pass an invalid Date
 * into date-fns during rendering, particularly for pending registrations.
 */
function validHireDate(value: string | null | undefined): Date | null {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function relativeHireDate(value: string | null | undefined): string {
  const date = validHireDate(value);
  return date ? formatDistanceToNow(date, { addSuffix: true }) : 'Not provided';
}

function displayHireDate(value: string | null | undefined): string {
  const date = validHireDate(value);
  return date ? date.toLocaleDateString() : 'Not provided';
}

export function EmployeeManagement() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [accessEmployeeId,setAccessEmployeeId]=useState<number|null>(null);
  const { requests, assignRequest } = useMaintenance();
  const { sendQuickNotification } = useNotifications();
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [showInviteUserDialog, setShowInviteUserDialog] = useState(false);
  const canInvite = user?.role === 'landlord' || user?.role === 'super_admin';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [showTaskAssignDialog, setShowTaskAssignDialog] = useState(false);
  const [assignmentChoices,setAssignmentChoices]=useState<{id:number;name:string}[]>([]);
  const [selectedPropertyIds,setSelectedPropertyIds]=useState<number[]>([]);
  const [assignmentSearch,setAssignmentSearch]=useState('');
  const [assignmentLoading,setAssignmentLoading]=useState(false);
  const [assignmentSaving,setAssignmentSaving]=useState(false);
  const [assignmentError,setAssignmentError]=useState('');
  const assignmentGeneration=useRef(0);
  const assignmentLock=useRef(false);
  const visibleAssignmentChoices=assignmentChoices.filter(p=>p.name.toLowerCase().includes(assignmentSearch.trim().toLowerCase()));
  
  // Rejection dialog for pending registrations
  const [selectedRegistration, setSelectedRegistration] = useState<Employee | null>(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [taskScheduledDate, setTaskScheduledDate] = useState('');
  const [taskEstimatedCost, setTaskEstimatedCost] = useState('');
  const [taskNotes, setTaskNotes] = useState('');


 const { data: employeeData, isLoading } = useQuery(
     useAllEmployeesData()
  );
  const allEmployees = employeeData?.employees || [];
  const totalActiveEmployees = employeeData?.totalActiveEmployees || 0;
  const totalPendingEmployees = employeeData?.totalPendingEmployees || 0;
  const totalEmployees = employeeData?.totalEmployees || 0;
  const pendingRegistration = employeeData?.pendingRegistration || [];
  // Filter employee registrations only (tenant approvals moved to Tenants module)
  
  // Get pending/unassigned maintenance tasks
  const pendingTasks = requests.filter(r => r.status === 'pending');

  const filteredEmployees = allEmployees.filter(emp =>
    emp.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleActivate = async (employee: Employee) => {
    try {
      await apiRequest<null, unknown>({ path: `/api/employees/${employee.id}/activate`, method: 'PATCH' });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      toast.success('Employee activated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Activation failed');
    }
  };

  const handleDeactivate = async (employee: Employee) => {
    try {
      await apiRequest<null, unknown>({ path: `/api/employees/${employee.id}/deactivate`, method: 'PATCH' });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      toast.success('Employee deactivated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Deactivation failed');
    }
  };

  const openAssignment=async(employee:Employee)=>{
    const generation=++assignmentGeneration.current;
    setSelectedEmployee(employee);
    setAssignmentChoices([]);setSelectedPropertyIds([]);setAssignmentSearch('');setAssignmentError('');
    setAssignmentLoading(true);setShowAssignDialog(true);
    try{
      const result=await apiRequest<null,{properties:{id:number;name:string}[];assignedPropertyIds:number[]}>({path:`/api/employees/${employee.id}/property-options`,method:'GET'});
      if(generation!==assignmentGeneration.current)return;
      if(!Array.isArray(result.properties)||!Array.isArray(result.assignedPropertyIds)||result.assignedPropertyIds.some(id=>!result.properties.some(p=>p.id===id)))throw new Error('Existing property scope could not be verified. No assignments were changed.');
      setAssignmentChoices(result.properties);
      setSelectedPropertyIds([...new Set(result.assignedPropertyIds)]);
    }catch(error){if(generation===assignmentGeneration.current)setAssignmentError(error instanceof Error?error.message:'Unable to load authorized properties');}
    finally{if(generation===assignmentGeneration.current)setAssignmentLoading(false);}
  };
  const closeAssignment=()=>{
    if(assignmentLock.current)return;
    assignmentGeneration.current++;setShowAssignDialog(false);setAssignmentLoading(false);
  };
  const handleAssignProperty = async () => {
    if (!selectedEmployee||assignmentLoading||assignmentLock.current||!selectedPropertyIds.length) return;
    assignmentLock.current=true;setAssignmentSaving(true);setAssignmentError('');
    try {
      await apiRequest<number[], unknown>({
        path: `/api/employees/${selectedEmployee.id}/properties`,
        method: 'PATCH',
        body: selectedPropertyIds,
        retry:false,
      });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      toast.success('Employee property assignments saved');
      setShowAssignDialog(false);setSelectedEmployee(null);
    } catch (error) {
      setAssignmentError(error instanceof Error?error.message:'Property assignment failed');
    } finally {assignmentLock.current=false;setAssignmentSaving(false);}
  };

  const handleRemove = async (employee: Employee) => {
    if (user?.role !== 'super_admin') {
      toast.error('Only a Super Admin can permanently delete employees. Deactivate the employee instead.');
      return;
    }
    try {
      await apiRequest<null, void>({path: `/api/employees/${employee.id}`, method: 'DELETE'});
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      toast.success('Employee removed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Employee removal failed');
    }
  };

  const handleAssignTask = async () => {
    if (!selectedEmployee || !selectedTaskId) return;
    
    assignRequest({
      requestId: selectedTaskId,
      assignedTo: selectedEmployee.id,
      scheduledDate: taskScheduledDate || undefined,
      estimatedCost: taskEstimatedCost ? parseFloat(taskEstimatedCost) : undefined,
      notes: taskNotes || undefined,
    });

    // Send notification to employee
    if (selectedEmployee.phone) {
      await sendQuickNotification(
        selectedEmployee.phone,
        `${selectedEmployee.firstName} ${selectedEmployee.lastName}`,
        'maintenance_update',
        'sms',
        {
          tenantName: selectedEmployee.firstName,
          requestId: selectedTaskId,
          title: 'New task assigned',
          status: 'assigned',
          notes: taskNotes || 'Please check your dashboard for details.',
        }
      );
    }

    toast.success(`Task assigned to ${selectedEmployee.firstName} ${selectedEmployee.lastName}`);
    setShowTaskAssignDialog(false);
    setSelectedEmployee(null);
    setSelectedTaskId('');
    setTaskScheduledDate('');
    setTaskEstimatedCost('');
    setTaskNotes('');
  };

  const handleApproveRegistration = async (registration: Employee) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      // Cached registrations can be stale after a successful approval whose
      // previous HTTP response failed. Check the source-of-truth first.
      const current = await apiRequest<null, { status: string }>({
        path: `/api/employees/${registration.id}`, method: 'GET',
      });
      if (current.status?.toUpperCase() !== 'PENDING') {
        toast.info(`${registration.firstName} is already ${(current.status || 'not pending').toLowerCase()}. The list is being refreshed.`);
        return;
      }

      await apiRequest<null, void>({
        path: `/api/landlords/employees/${registration.id}/approve`,
        method: 'POST',
      });

      toast.success(`${registration.firstName} ${registration.lastName}'s employee account approved.`);

      // An optional SMS must not turn a completed backend approval into an
      // apparent failure or encourage the landlord to approve twice.
      if (registration.phone) {
        try {
          await sendQuickNotification(
            registration.phone,
            `${registration.firstName} ${registration.lastName}`,
            'registration_approved',
            'sms',
            { name: registration.firstName, role: 'employee' }
          );
        } catch (notificationError) {
          toast.warning('Employee approved, but the optional SMS could not be sent.');
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Employee approval failed.');
    } finally {
      // Refresh even after a 400/500; previous requests may have already
      // committed the approval before their HTTP response failed.
      try {
        await queryClient.invalidateQueries({ queryKey: ['employees'] });
      } catch {
        toast.warning('Refresh the employee list to verify the updated status.');
      }
      setIsProcessing(false);
    }
  };

  const handleRejectRegistration = async () => {
    if (isProcessing || !selectedRegistration) return;
    if (!rejectionReason.trim()) {
      toast.error('Please provide a rejection reason');
      return;
    }

    setIsProcessing(true);
    try {
      const current = await apiRequest<null, { status: string }>({
        path: `/api/employees/${selectedRegistration.id}`, method: 'GET',
      });
      if (current.status?.toUpperCase() !== 'PENDING') {
        toast.info('This employee is no longer pending. Refreshing the approvals list.');
        setShowRejectDialog(false);
        setSelectedRegistration(null);
        return;
      }

      await apiRequest<null, void>({
        path: `/api/landlords/employees/${selectedRegistration.id}/reject`,
        method: 'POST',
      });

      toast.success('Employee registration rejected.');
      setShowRejectDialog(false);
      setSelectedRegistration(null);
      setRejectionReason('');

      if (selectedRegistration.phone) {
        try {
          await sendQuickNotification(
            selectedRegistration.phone,
            `${selectedRegistration.firstName} ${selectedRegistration.lastName}`,
            'registration_rejected',
            'sms',
            { name: selectedRegistration.firstName, role: 'employee',
              reason: rejectionReason.trim() }
          );
        } catch {
          toast.warning('Registration rejected, but the optional SMS could not be sent.');
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Employee rejection failed.');
    } finally {
      try {
        await queryClient.invalidateQueries({ queryKey: ['employees'] });
      } catch {
        toast.warning('Refresh the employee list to verify the updated status.');
      }
      setIsProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-success/10 text-success border-success/20">Active</Badge>;
      case 'inactive':
        return <Badge variant="secondary">Inactive</Badge>;
      case 'pending':
        return <Badge className="bg-warning/10 text-warning border-warning/20">Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Employees</p>
                <p className="text-2xl font-bold">{totalEmployees}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-success/10">
                <UserCheck className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">{totalActiveEmployees}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-warning/10">
                <Clock className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Employees</p>
                <p className="text-2xl font-bold">{totalPendingEmployees}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="employees" className="space-y-4">
        <TabsList>
          <TabsTrigger value="employees" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            My Employees
          </TabsTrigger>
          <TabsTrigger value="tasks" className="flex items-center gap-2 relative">
            <ClipboardList className="h-4 w-4" />
            Task Assignment
            {pendingTasks.length > 0 && (
              <span className="ml-1 h-5 w-5 rounded-full bg-warning text-warning-foreground text-xs flex items-center justify-center">
                {pendingTasks.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="approvals" className="flex items-center gap-2 relative">
            <UserPlus className="h-4 w-4" />
            Employee Approvals
            {totalPendingEmployees > 0 && (
              <span className="ml-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center">
                {totalPendingEmployees}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Employees Tab */}
        <TabsContent value="employees" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle>Employee Directory</CardTitle>
                  <CardDescription>Manage your property employees and assignments</CardDescription>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  {canInvite && <Button onClick={() => setShowInviteUserDialog(true)} className="gap-2">
                    <UserPlus className="h-4 w-4" />Invite User
                  </Button>}
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search employees..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredEmployees.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No employees found</h3>
                  <p className="text-sm text-muted-foreground">
                    {searchQuery ? 'Try a different search term' : 'Employees will appear here once approved'}
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Assigned properties</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEmployees.map((employee) => (
                      <TableRow key={employee.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
                              {employee.firstName[0]}{employee.lastName[0]}
                            </div>
                            <div>
                              <p className="font-medium">{employee.firstName} {employee.lastName}</p>
                              <p className="text-sm text-muted-foreground">{employee.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {employee.phone && (
                            <span className="flex items-center gap-1 text-sm">
                              <Phone className="h-3 w-3" />
                              {employee.phone}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {(employee.assignedPropertyNames??(employee.assignedPropertyName?[employee.assignedPropertyName]:[])).length>0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {(employee.assignedPropertyNames??[employee.assignedPropertyName!]).map((name,index)=><Badge key={index} variant="outline" className="max-w-full gap-1 whitespace-normal break-words"><Building2 className="h-3.5 w-3.5 shrink-0"/>{name}</Badge>)}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">Not assigned</span>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge(employee.status)}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => {
                                setSelectedEmployee(employee);
                                setShowDetailDialog(true);
                              }}>
                                <Users className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              {canInvite&&<DropdownMenuItem onClick={()=>void openAssignment(employee)}>
                                <Building2 className="h-4 w-4 mr-2" />
                                Assign properties
                              </DropdownMenuItem>}
                              {employeeAccessEnabled&&canInvite&&<DropdownMenuItem onClick={()=>setAccessEmployeeId(Number(employee.id))}>Categories &amp; permissions</DropdownMenuItem>}
                              <DropdownMenuSeparator />
                              {employee.status === 'active' ? (
                                <DropdownMenuItem onClick={() => handleDeactivate(employee)}>
                                  <UserX className="h-4 w-4 mr-2" />
                                  Deactivate
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => handleActivate(employee)}>
                                  <UserCheck className="h-4 w-4 mr-2" />
                                  Activate
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => handleRemove(employee)}
                              >
                                <XCircle className="h-4 w-4 mr-2" />
                                Remove
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tasks Tab */}
        <TabsContent value="tasks" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Pending Maintenance Tasks
              </CardTitle>
              <CardDescription>
                Assign pending maintenance requests to your employees
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingTasks.length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-12 w-12 mx-auto text-success mb-4" />
                  <h3 className="font-semibold mb-2">No pending tasks</h3>
                  <p className="text-sm text-muted-foreground">
                    All maintenance requests have been assigned
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div className="p-2 rounded-full bg-warning/10">
                          <Wrench className="h-5 w-5 text-warning" />
                        </div>
                        <div>
                          <p className="font-medium">{task.title}</p>
                          <p className="text-sm text-muted-foreground">{task.ticketNumber}</p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-1">
                            <span className="flex items-center gap-1">
                              <Building2 className="h-3 w-3" />
                              {task.propertyName}
                            </span>
                            <span className="flex items-center gap-1">
                              <Home className="h-3 w-3" />
                              Unit {task.unitNumber}
                            </span>
                            <Badge variant="outline" className="capitalize text-xs">
                              {task.category}
                            </Badge>
                            <Badge 
                              variant="outline" 
                              className={`capitalize text-xs ${
                                task.priority === 'urgent' ? 'border-destructive text-destructive' :
                                task.priority === 'high' ? 'border-warning text-warning' :
                                ''
                              }`}
                            >
                              {task.priority}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 sm:flex-shrink-0">
                        <Select
                          onValueChange={(employeeId) => {
                            const emp = allEmployees.find(e => e.id === employeeId);
                            if (emp) {
                              setSelectedEmployee(emp);
                              setSelectedTaskId(task.id);
                              setShowTaskAssignDialog(true);
                            }
                          }}
                        >
                          <SelectTrigger className="w-48">
                            <SelectValue placeholder="Assign to employee" />
                          </SelectTrigger>
                          <SelectContent>
                            {allEmployees.filter(e => e.status === 'active').map((emp) => (
                              <SelectItem key={emp.id} value={emp.id}>
                                {emp.firstName} {emp.lastName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Approvals Tab */}
        <TabsContent value="approvals" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                Pending Employee Registrations
              </CardTitle>
              <CardDescription>
                Review and approve employee registration requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              {totalPendingEmployees === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-12 w-12 mx-auto text-success mb-4" />
                  <h3 className="font-semibold mb-2">All caught up!</h3>
                  <p className="text-sm text-muted-foreground">
                    No pending employee registrations to review
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingRegistration.map((registration) => (
                    <div
                      key={registration.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-card gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div className="p-2 rounded-full bg-warning/10">
                          <Wrench className="h-5 w-5 text-warning" />
                        </div>
                        <div>
                          <p className="font-medium">
                            {registration.firstName} {registration.lastName}
                          </p>
                          <div className="flex flex-col gap-1 mt-1 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {registration.phone}
                            </span>
                            <span className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              Email: {registration.email}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Hire date: {relativeHireDate(registration.hiredAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 sm:flex-shrink-0">
                        <Button
                          size="sm"
                          onClick={() => void handleApproveRegistration(registration)}
                          disabled={isProcessing}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isProcessing}
                          onClick={() => {
                            setSelectedRegistration(registration);
                            setShowRejectDialog(true);
                          }}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>

      {canInvite && <InviteUserDialog
        open={showInviteUserDialog}
        onOpenChange={setShowInviteUserDialog}
        inviterRole={user?.role || 'landlord'}
        initialRole="EMPLOYEE"
      />}

      {employeeAccessEnabled&&<EmployeeAccessEditor employeeId={accessEmployeeId} onClose={()=>setAccessEmployeeId(null)}/>}
      {/* Multi-property assignment */}
      <Dialog open={showAssignDialog} onOpenChange={open=>{if(!open)closeAssignment();}}>
        <DialogContent className="flex w-[calc(100%-1rem)] max-w-xl max-h-[calc(100dvh-1rem)] min-h-0 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-h-[calc(100dvh-2rem)]">
          <DialogHeader className="shrink-0 border-b p-4 pr-12 sm:p-6 sm:pr-12">
            <DialogTitle>Assign properties</DialogTitle>
            <DialogDescription>Choose all properties {selectedEmployee?.firstName} {selectedEmployee?.lastName} is authorized to manage.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:p-6">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Search properties" placeholder="Search properties..." value={assignmentSearch} onChange={e=>setAssignmentSearch(e.target.value)} className="pl-9" disabled={assignmentLoading||assignmentSaving}/></div>
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">{selectedPropertyIds.length} selected</span><div className="flex gap-1"><Button type="button" size="sm" variant="ghost" disabled={assignmentLoading||assignmentSaving||!assignmentChoices.length} onClick={()=>setSelectedPropertyIds(assignmentChoices.map(p=>p.id))}>Select all</Button><Button type="button" size="sm" variant="ghost" disabled={assignmentLoading||assignmentSaving||!selectedPropertyIds.length} onClick={()=>setSelectedPropertyIds([])}>Clear</Button></div></div>
            {assignmentLoading&&<p role="status" className="text-sm text-muted-foreground">Loading authorized properties...</p>}
            {assignmentError&&<div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{assignmentError}{!assignmentChoices.length&&selectedEmployee&&<Button size="sm" variant="outline" className="ml-2" onClick={()=>void openAssignment(selectedEmployee)}>Retry</Button>}</div>}
            {!assignmentLoading&&!assignmentError&&!visibleAssignmentChoices.length&&<p className="rounded-lg border p-4 text-sm text-muted-foreground">No matching authorized properties.</p>}
            <fieldset className="space-y-2" aria-label="Assigned properties" disabled={assignmentLoading||assignmentSaving}>
              {visibleAssignmentChoices.map(p=><label key={p.id} className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-3 ${selectedPropertyIds.includes(p.id)?'border-primary/60 bg-primary/5':'hover:bg-muted/50'}`}>
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={selectedPropertyIds.includes(p.id)} onChange={e=>setSelectedPropertyIds(old=>e.target.checked?[...new Set([...old,p.id])]:old.filter(id=>id!==p.id))}/>
                <Building2 className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden="true"/>
                <span className="min-w-0 break-words text-sm font-medium">{p.name}</span>
              </label>)}
            </fieldset>
            {!selectedPropertyIds.length&&!assignmentLoading&&assignmentChoices.length>0&&<p className="text-xs text-muted-foreground">Select at least one property to keep the employee within an authorized scope.</p>}
          </div>
          <DialogFooter className="shrink-0 flex-row flex-wrap items-center justify-end gap-2 border-t p-3 sm:px-6 sm:space-x-0">
            <span className="mr-auto text-xs text-muted-foreground">{selectedPropertyIds.length} assigned properties</span>
            <Button variant="outline" disabled={assignmentSaving} onClick={closeAssignment}>Cancel</Button>
            <Button onClick={()=>void handleAssignProperty()} disabled={assignmentLoading||assignmentSaving||!selectedPropertyIds.length||!assignmentChoices.length}>{assignmentSaving?'Saving...':'Save assignments'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Employee Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Employee Details</DialogTitle>
          </DialogHeader>
          {selectedEmployee && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-semibold">
                  {selectedEmployee.firstName[0]}{selectedEmployee.lastName[0]}
                </div>
                <div>
                  <h3 className="text-lg font-semibold">
                    {selectedEmployee.firstName} {selectedEmployee.lastName}
                  </h3>
                  {getStatusBadge(selectedEmployee.status)}
                </div>
              </div>
              
              <div className="grid gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  {selectedEmployee.email}
                </div>
                {selectedEmployee.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    {selectedEmployee.phone}
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  {(selectedEmployee.assignedPropertyNames??(selectedEmployee.assignedPropertyName?[selectedEmployee.assignedPropertyName]:[])).join(', ') || 'No property assigned'}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  Hire date: {displayHireDate(selectedEmployee.hiredAt)}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetailDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Registration Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Reject Registration
            </DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting {selectedRegistration?.firstName}'s registration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Rejection Reason</Label>
              <Textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Enter reason for rejection..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowRejectDialog(false);
              setSelectedRegistration(null);
              setRejectionReason('');
            }}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleRejectRegistration}>
              Reject Registration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Task Assignment Dialog */}
      <Dialog open={showTaskAssignDialog} onOpenChange={setShowTaskAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5" />
              Assign Task to {selectedEmployee?.firstName} {selectedEmployee?.lastName}
            </DialogTitle>
            <DialogDescription>
              Set the schedule and details for this maintenance task assignment.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Scheduled Date</Label>
              <Input
                type="date"
                value={taskScheduledDate}
                onChange={(e) => setTaskScheduledDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Estimated Cost (KES)</Label>
              <Input
                type="number"
                placeholder="0.00"
                value={taskEstimatedCost}
                onChange={(e) => setTaskEstimatedCost(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes for Employee</Label>
              <Textarea
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Add any instructions or notes..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowTaskAssignDialog(false);
              setSelectedEmployee(null);
              setSelectedTaskId('');
              setTaskScheduledDate('');
              setTaskEstimatedCost('');
              setTaskNotes('');
            }}>
              Cancel
            </Button>
            <Button onClick={handleAssignTask} disabled={isProcessing}>
              {isProcessing ? 'Assigning...' : 'Assign Task'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

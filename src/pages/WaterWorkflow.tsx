import {DashboardLayout} from '@/components/layout/DashboardLayout';
import {WaterWorkflowWorkspace} from '@/components/billing/WaterWorkflowWorkspace';
export default function WaterWorkflow(){
 return <DashboardLayout title="Water Management" breadcrumbs={[{label:'Water Management'}]}><WaterWorkflowWorkspace/></DashboardLayout>;
}

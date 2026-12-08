import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Link} from 'react-router-dom';
import type {Landlord,SubscriptionPlanDetails} from '@/hooks/useLandlords';
/** Legacy prop retained for callers; this component no longer collects card details. */
export interface PaymentData {cardNumber:string;expiryDate:string;cvv:string;cardholderName:string;}
interface SubscriptionRenewalDialogProps {open:boolean;onOpenChange:(open:boolean)=>void;landlord:Landlord;subscriptionPlans:SubscriptionPlanDetails[];onRenew:(landlordId:string,plan:string,paymentData:PaymentData)=>Promise<void>;}
export function SubscriptionRenewalDialog({open,onOpenChange}:SubscriptionRenewalDialogProps){
 return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Company subscription</DialogTitle><DialogDescription>Subscriptions belong to companies, not individual landlord accounts.</DialogDescription></DialogHeader><p className="text-sm text-muted-foreground">Review the company subscription and current catalogue. Renewal and upgrades require verified subscription payment; no card information is collected.</p><DialogFooter><Button variant="outline" onClick={()=>onOpenChange(false)}>Close</Button><Button asChild><Link to="/subscription-plans" onClick={()=>onOpenChange(false)}>View subscriptions</Link></Button></DialogFooter></DialogContent></Dialog>;
}

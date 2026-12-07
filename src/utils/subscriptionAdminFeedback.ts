import type {OperationFeedback} from '@/components/ui/OperationFeedbackDialog';
export function subscriptionAdminFailure(error:unknown):OperationFeedback{
 const raw=error instanceof Error?error.message:'';
 const status=typeof error==='object'&&error!==null&&'status' in error?Number(error.status):undefined;
 const warning=(title:string,message:string,guidance:string):OperationFeedback=>({kind:'warning',title,message,guidance});
 if(status===401)return warning('Sign in required','Your session could not be verified.','Sign in again and refresh the subscription records.');
 if(status===403)return warning('Permission required','This operation requires authorized Super Admin access.','Check your account permissions.');
 if(status===423)return warning('Maintenance mode','The system is temporarily locked.','Try again when maintenance ends.');
 if(/Configure an Enterprise quotation/i.test(raw))return warning('Enterprise quotation required','This company does not have configured Enterprise capacity.','Open Quote, set the custom property and unit limits and monthly price, save, then return to Actions.');
 if(/proposed expiry is before the existing expiry|cannot shorten an existing active term/i.test(raw))return warning('Existing subscription term protected','The requested complimentary period would shorten the existing subscription.','Choose a duration that retains the current expiry date. The eligibility preview shows the minimum required days.');
 if(/verified paid term must be preserved/i.test(raw))return warning('Paid subscription protected','The company has verified remaining paid coverage.','Use the verified upgrade workflow rather than replacing the existing paid term.');
 if(/awaiting confirmation or reconciliation/i.test(raw))return warning('Payment awaiting review','A subscription payment is unresolved.','Review the company invoices in Reconciliation before granting complimentary access.');
 if(/reactivate the suspended subscription|only a suspended subscription/i.test(raw))return warning('Subscription status prevents change','The current suspension or expiry prevents this operation.','Review the company status and valid term before proceeding.');
 if(/selected plan allows|below actual portfolio usage/i.test(raw))return warning('Plan capacity is too small','The selected plan cannot accommodate the registered properties or units.','Choose a larger plan or configure adequate Enterprise limits.');
 if(/duration between 1 and 365|1–365 days/i.test(raw))return warning('Check subscription duration','Complimentary access must be between 1 and 365 days.','Enter a valid number of days and review the eligibility result.');
 if(/eligible unpaid trial|only an unpaid trial/i.test(raw))return warning('Trial change not permitted','This account is not eligible for the requested trial change.','Review the subscription status and verified payment history.');
 if(/enter a reason between/i.test(raw))return warning('Reason required','A reason between 5 and 500 characters is required.','Enter the reason and confirm again.');
 if(/enter a positive KES price|positive custom property and unit limits/i.test(raw))return warning('Check quotation details','The quotation requires positive limits and a valid KES price.','Correct the property and unit limits or monthly price.');
 return {kind:'error',title:'Change could not be confirmed',message:'The request was rejected or the service was unavailable.',guidance:'Refresh the records and check the current subscription before retrying. No payment is assumed successful.'};
}

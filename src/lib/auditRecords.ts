export interface AuditRecord {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string | null;
  severity: string | null;
  ipAddress: string | null;
  userId?: number | null;
  userEmail: string | null;
  username?: string | null;
  displayName?: string | null;
  userRole?: string | null;
  actorKind?: string | null;
  createdAt: string;
}
export function actorLabel(log: AuditRecord): string {
  if (log.actorKind === 'SYSTEM') return 'System';
  if (log.actorKind === 'ANONYMOUS') return 'Anonymous / unverified';
  if (log.actorKind === 'VERIFIED_INVITATION') return 'Verified invitation';
  if (log.actorKind === 'VERIFIED_CREDENTIAL') return 'Verified credential';
  if (log.actorKind === 'ACCOUNT_IDENTIFIED') return 'Account identified (authentication not established)';
  if (log.actorKind === 'AUTHENTICATED') return 'Authenticated user';
  return 'Historical actor (not verified at event time)';
}
export const actionLabel=(action:string)=>action.replace(/_/g,' ');
export const auditIdentity=(log:AuditRecord)=>log.displayName||log.username||log.userEmail||actorLabel(log);

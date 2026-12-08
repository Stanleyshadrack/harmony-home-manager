import type { UserRole } from '@/contexts/AuthContext';
import i18n from '@/i18n';

/** Shared labels for navigation, page titles and breadcrumbs. Never grants access. */
const labels: Record<string,string> = {
  '/admin-portal':'adminConsole',
  '/identity-management':'identityAccess',
  '/dashboard':'dashboard',
  '/employee-portal':'dashboard',
  '/tenant-portal':'dashboard',
  '/properties':'properties',
  '/assigned-properties':'properties',
  '/units':'units',
  '/tenants':'tenants',
  '/movements/move-in':'moveIn',
  '/movements/move-out':'moveOut',
  '/movements/transfers':'transfers',
  '/movements/renewals':'leaseRenewals',
  '/movements/inspections':'inspections',
  '/movements/history':'movementHistory',
  '/employees':'employees',
  '/billing':'billingPayments',
  '/subscription-plans':'subscription',
  '/water-workflow':'meterReadings',
  '/water-data':'waterAnalytics',
  '/water-meters':'waterMeters',
  '/maintenance':'maintenance',
  '/reports':'reports',
  '/notifications':'notifications',
  '/user-notifications':'notifications',
  '/notification-logs':'notificationLogs',
  '/audit-logs':'auditLogs',
  '/recent-activities':'activity',
  '/email-templates':'emailTemplates',
  '/messages':'messages',
  '/settings':'settings',
  '/help':'help',
};

export function getRoleModuleLabel(path: string, role: UserRole, fallback: string): string {
  const key=role==='tenant'&&path==='/billing'?'invoices':role==='tenant'&&path==='/water-data'?'waterUsage':labels[path];
  return key ? i18n.t('navigation.'+key) : fallback;
}

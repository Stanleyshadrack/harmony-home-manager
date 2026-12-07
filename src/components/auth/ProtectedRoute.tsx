import { readLockInfo } from '@/services/sessionLock';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth, UserRole } from '@/contexts/AuthContext';
import { useSubscriptionFeatures,featureForPath } from '@/hooks/useSubscriptionFeatures';
import { Button } from '@/components/ui/button';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
}

// Default redirect paths for each role
const roleDefaultPaths: Record<UserRole, string> = {
  super_admin: '/admin-portal',
  landlord: '/dashboard',
  employee: '/employee-portal',
  tenant: '/tenant-portal',
};

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const features=useSubscriptionFeatures();

  if (readLockInfo()) return <Navigate to="/locked" replace />;

  // Show nothing while loading auth state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect to auth if not authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  if(user.role==='tenant'&&user.settlementOnly&&location.pathname!=='/movements/history')return <Navigate to="/movements/history" replace />;
  // Check if user's role is allowed for this route
  if (!allowedRoles.includes(user.role)) {
    // Redirect to user's default portal
    const defaultPath = roleDefaultPaths[user.role];
    return <Navigate to={defaultPath} replace />;
  }

  const feature=featureForPath(location.pathname);
  if(feature&&features.loading)return <div className="min-h-screen flex items-center justify-center" role="status">Checking subscription…</div>;
  if(feature&&!features.allowed(feature))return <div className="min-h-screen flex items-center justify-center p-6"><div className="max-w-md space-y-4 rounded-lg border p-6"><h1 className="text-xl font-semibold">{features.error?'Unable to verify subscription':'Premium or Enterprise required'}</h1><p className="text-sm text-muted-foreground">{features.error?'Try again to verify access.': 'This feature requires an active Premium or Enterprise company subscription. Existing records are retained.'}</p><div className="flex flex-wrap gap-2">{features.error&&<Button onClick={()=>void features.refresh()}>Retry</Button>}<Button asChild variant="outline"><Link to={roleDefaultPaths[user.role]}>Back to dashboard</Link></Button>{user.role==='landlord'&&<Button asChild><Link to="/subscription-plans">View plans</Link></Button>}</div></div></div>;
  return <>{children}</>;
}

// Higher-order component for convenience
export function withRoleProtection(Component: React.ComponentType, allowedRoles: UserRole[]) {
  return function ProtectedComponent(props: any) {
    return (
      <ProtectedRoute allowedRoles={allowedRoles}>
        <Component {...props} />
      </ProtectedRoute>
    );
  };
}

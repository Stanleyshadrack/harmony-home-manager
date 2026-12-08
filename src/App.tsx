import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SubscriptionPlans from "./pages/SubscriptionPlans";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { PersonalPaletteSync } from "@/components/settings/PersonalPaletteSync";
import { AuthProvider } from "@/contexts/AuthContext";
import { RBACProvider } from "@/contexts/RBACContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import "@/i18n";

import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Locked from "./pages/Locked";
import { SessionLockManager } from "@/components/auth/SessionLockManager";
import { PresenceTracker } from "@/components/presence/PresenceTracker";
import { SystemMaintenanceGate } from "@/components/auth/SystemMaintenanceGate";
import Dashboard from "./pages/Dashboard";
import RecentActivities from "./pages/RecentActivities";
import Properties from "./pages/Properties";
import Units from "./pages/Units";
import Tenants from "./pages/Tenants";
import TenantMovements from "./pages/TenantMovements";
import Billing from "./pages/Billing";
import Expenses, {expensesEnabled} from "./pages/Expenses";
import PaymentPlans, {paymentPlansEnabled} from "./pages/PaymentPlans";
import FinanceOversight, {oversightEnabled} from "./pages/FinanceOversight";
import Maintenance from "./pages/Maintenance";
import Messages from "./pages/Messages";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import Help from "./pages/Help";
import Notifications from "./pages/Notifications";
import AuditLogs from "./pages/AuditLogs";
import TenantPortal from "./pages/TenantPortal";
import EmployeePortal from "./pages/EmployeePortal";
import AssignedProperties from "./pages/AssignedProperties";
import AdminPortal from "./pages/AdminPortal";
import UserNotifications from "./pages/UserNotifications";
import WaterData from "./pages/WaterData";
import WaterWorkflow from "./pages/WaterWorkflow";
import Employees from "./pages/Employees";
import NotificationLogs from "./pages/NotificationLogs";
import PropertyDetail from "./pages/PropertyDetail";
import Onboarding from "./pages/Onboarding";
import EmailTemplates from "./pages/EmailTemplates";
import NotFound from "./pages/NotFound";
import SetPasswordPage from "./pages/SetPassword";
import WaterMeters from "./pages/WaterMeters";
import IdentityPool from "./pages/IdentityPool";
import { identityPoolEnabled } from "@/lib/identityPool";
import ManagedAccess from "./pages/ManagedAccess";
import { managedAuthEnabled } from "@/lib/managedAuth";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <PersonalPaletteSync />
        <RBACProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <SessionLockManager />
              <PresenceTracker />
              <SystemMaintenanceGate>
              <Routes>
                {/* Public routes */}
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                {managedAuthEnabled && <><Route path="/activate-account" element={<ManagedAccess activation />} /><Route path="/managed-sign-in" element={<ManagedAccess />} /></>}
                <Route path="/locked" element={<Locked />} />
                <Route path="/onboarding" element={<Onboarding />} />
                <Route path="/set-password" element={<SetPasswordPage />} />

                {/* Super Admin only routes */}
                <Route
                  path="/admin-portal"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin"]}>
                      <AdminPortal />
                    </ProtectedRoute>
                  }
                />

                {/* Landlord and Super Admin routes */}
                {expensesEnabled && <Route path="/expenses" element={<ProtectedRoute allowedRoles={["landlord"]}><Expenses /></ProtectedRoute>} />}
                {oversightEnabled && <Route path="/finance-oversight/expenses" element={<ProtectedRoute allowedRoles={["super_admin"]}><FinanceOversight /></ProtectedRoute>} />}
                {paymentPlansEnabled && <Route path="/payment-centre" element={<ProtectedRoute allowedRoles={["landlord"]}><PaymentPlans /></ProtectedRoute>} />}
                {oversightEnabled && <Route path="/finance-oversight/payment-centre" element={<ProtectedRoute allowedRoles={["super_admin"]}><FinanceOversight payments /></ProtectedRoute>} />}
                {identityPoolEnabled && <Route path="/identity-management" element={<ProtectedRoute allowedRoles={["super_admin","landlord"]}><IdentityPool /></ProtectedRoute>} />}
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <Dashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/recent-activities" element={<ProtectedRoute allowedRoles={["super_admin","landlord"]}><RecentActivities /></ProtectedRoute>} />
                <Route path="/subscription-plans" element={<ProtectedRoute allowedRoles={["super_admin","landlord"]}><SubscriptionPlans /></ProtectedRoute>} />
                <Route
                  path="/properties"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <Properties />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/properties/:id"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <PropertyDetail />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/water-meters"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <WaterMeters />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/units"
                  element={
                    <ProtectedRoute
                      allowedRoles={["super_admin", "landlord"]}
                    >
                      <Units />
                    </ProtectedRoute>
                  }
                />
                <Route path="/movements/:section" element={<ProtectedRoute allowedRoles={["super_admin","landlord","employee","tenant"]}><TenantMovements/></ProtectedRoute>}/>
                <Route
                  path="/tenants"
                  element={
                    <ProtectedRoute
                      allowedRoles={["super_admin", "landlord"]}
                    >
                      <Tenants />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/billing"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <Billing />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/employees"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <Employees />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/water-workflow"
                  element={<ProtectedRoute allowedRoles={["super_admin","landlord","employee"]}><WaterWorkflow /></ProtectedRoute>}
                />
                <Route
                  path="/water-data"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <WaterData />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <Reports />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <Notifications />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/audit-logs"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <AuditLogs />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notification-logs"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <NotificationLogs />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/email-templates"
                  element={
                    <ProtectedRoute allowedRoles={["super_admin", "landlord"]}>
                      <EmailTemplates />
                    </ProtectedRoute>
                  }
                />

                {/* Landlord, Employee routes */}
                <Route
                  path="/maintenance"
                  element={
                    <ProtectedRoute
                      allowedRoles={["super_admin", "landlord", "employee"]}
                    >
                      <Maintenance />
                    </ProtectedRoute>
                  }
                />

                {/* All authenticated users */}
                <Route
                  path="/messages"
                  element={
                    <ProtectedRoute
                      allowedRoles={[
                        "super_admin",
                        "landlord",
                        "employee",
                        "tenant",
                      ]}
                    >
                      <Messages />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute
                      allowedRoles={[
                        "super_admin",
                        "landlord",
                        "employee",
                        "tenant",
                      ]}
                    >
                      <Settings />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/help"
                  element={
                    <ProtectedRoute
                      allowedRoles={[
                        "super_admin",
                        "landlord",
                        "employee",
                        "tenant",
                      ]}
                    >
                      <Help />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/user-notifications"
                  element={
                    <ProtectedRoute
                      allowedRoles={[
                        "super_admin",
                        "landlord",
                        "employee",
                        "tenant",
                      ]}
                    >
                      <UserNotifications />
                    </ProtectedRoute>
                  }
                />

                {/* Employee only routes */}
                <Route
                  path="/employee-portal"
                  element={
                    <ProtectedRoute allowedRoles={["employee"]}>
                      <EmployeePortal />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/assigned-properties"
                  element={
                    <ProtectedRoute allowedRoles={["employee"]}>
                      <AssignedProperties />
                    </ProtectedRoute>
                  }
                />

                {/* Tenant only routes */}
                <Route
                  path="/tenant-portal"
                  element={
                    <ProtectedRoute allowedRoles={["tenant"]}>
                      <TenantPortal />
                    </ProtectedRoute>
                  }
                />

                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
              </SystemMaintenanceGate>
            </BrowserRouter>
          </TooltipProvider>
        </RBACProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;

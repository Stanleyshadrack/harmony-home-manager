import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { managedAuthEnabled } from '@/lib/managedAuth';
import { useAuth } from '@/contexts/AuthContext';
import { LoginForm } from '@/components/auth/LoginForm';
import { ForcePasswordChangeForm } from '@/components/auth/ForcePasswordChangeForm';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { EmailOTPVerification } from '@/components/auth/EmailOTPVerification';
import { AwaitingApproval } from '@/components/auth/AwaitingApproval';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { Button } from '@/components/ui/button';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthTokens } from '@/services/tokenService';
import { consumeUnlockDestination } from '@/services/sessionLock';
import { jwtDecode } from 'jwt-decode';
import type { JwtPayload } from '@/types/auth';
import { useNavigate } from 'react-router-dom';



type AuthView = 'login' | 'register' | 'force-password' | 'forgot-password' | 'reset-password' | 'email-otp' | 'awaiting-approval';

export default function Auth() {
  const { t } = useTranslation();
  const { user, isAuthenticated, completeLogin, isLoading } = useAuth();
  const location=useLocation();
  const [authView, setAuthView] = useState<AuthView>(()=>location.state?.recover?'forgot-password':'login');
  const [resetEmail, setResetEmail] = useState('');
  const [forcePasswordEmail, setForcePasswordEmail] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpRememberMe, setOtpRememberMe] = useState(false);
  const [otpUserId, setOtpUserId] = useState('');
  const [pendingLoginRedirect, setPendingLoginRedirect] = useState<string | null>(null);
  const [pendingApprovalData, setPendingApprovalData] = useState<{ email: string; role: string } | null>(null);
  const navigate = useNavigate();


if (isLoading) {
  return (
    <div className="flex h-screen items-center justify-center">
      <span className="text-muted-foreground">Loading…</span>
    </div>
  );
}


const homeByRole: Record<string, string> = {
    super_admin: '/admin-portal',
    landlord: '/dashboard',
    employee: '/employee-portal',
    tenant: '/tenant-portal',
  };

  if (isAuthenticated && user && authView !== 'email-otp') {
    return <Navigate to={homeByRole[user.role] || '/'} replace />;
  }


  return (
    <AuthShell>
            {(authView === 'login' || authView === 'register') && (
              <div className="text-center">
                <h2 className="text-2xl font-bold tracking-tight">
                  {authView === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {authView === 'login' ? t('auth.loginSubtitle') : t('auth.registerSubtitle')}
                </p>
              </div>
            )}

            <div className="min-w-0 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
              {authView === 'login' && (
                <LoginForm 
                  onSwitchToRegister={() => setAuthView('register')} 
                  onForgotPassword={() => setAuthView('forgot-password')}
                  onRequireOTP={(email, redirect, rememberMe) => {
                    setOtpRememberMe(rememberMe === true);
                    setOtpEmail(email);
                    setPendingLoginRedirect(redirect);
                    setAuthView('email-otp');
                  }}
                  onForcePasswordChange={(email) => {
                    setForcePasswordEmail(email);
                    setAuthView('force-password');
                  }}
                  onAwaitingApproval={(email, role) => {
                    setPendingApprovalData({ email, role });
                    setAuthView('awaiting-approval');
                  }}
                />
              )}
              {authView === 'login' && managedAuthEnabled && <div className="mt-5 border-t pt-4 flex flex-col gap-2 text-sm"><Link className="text-primary underline" to="/managed-sign-in">Sign in with your assigned system identity</Link><Link className="text-primary underline" to="/activate-account">Activate your assigned account</Link></div>}
              {authView === 'register' && (
                <RegisterForm 
                  onSwitchToLogin={() => setAuthView('login')}
                />
              )}
              {authView === 'force-password' && (
                <ForcePasswordChangeForm
                  email={forcePasswordEmail}
                  onBack={() => setAuthView('login')}
                  onSuccess={() => setAuthView('login')}
                />
              )}
              {authView === 'forgot-password' && (
                <ForgotPasswordForm 
                  onBack={() => setAuthView('login')}
                  onCodeSent={(email) => {
                    setResetEmail(email);
                    setAuthView('reset-password');
                  }}
                />
              )}
              {authView === 'reset-password' && (
                <ResetPasswordForm 
                  email={resetEmail}
                  onBack={() => setAuthView('forgot-password')}
                  onSuccess={() => setAuthView('login')}
                />
              )}
              {authView === 'email-otp' && (
                <EmailOTPVerification
                  email={otpEmail}
                  rememberMe={otpRememberMe}
                
                  onBack={() => {setOtpRememberMe(false);setAuthView('login');}}
                  onSuccess={(tokens: AuthTokens) => {
                    // Only an authenticated matching account can return to the locked page.
                    const payload = jwtDecode<JwtPayload>(tokens.accessToken);
                    const role = String(payload.role || '').toLowerCase();
                    const destination = consumeUnlockDestination(
                      String(payload.email || payload.sub || otpEmail),
                      pendingLoginRedirect || homeByRole[role] || '/auth'
                    );
                    completeLogin(tokens.accessToken);
                    navigate(destination, { replace: true });
                  }}
                />
              )}
              {authView === 'awaiting-approval' && pendingApprovalData && (
                <AwaitingApproval
                  email={pendingApprovalData.email}
                  role={pendingApprovalData.role}
                  onBack={() => setAuthView('login')}
                />
              )}
            </div>
    </AuthShell>
  );
}

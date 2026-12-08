import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { toast } from "sonner";
import { Mail, Loader2, ArrowLeft, RefreshCw } from "lucide-react";
import { tokenService, AuthTokens } from "@/services/tokenService";
import { verifyMfaService } from "@/api/service/verifyMfaService";
import { apiRequest } from "@/api/https";
import { resendOtpService } from "@/api/service/resendOtpService";
import { maskIdentity } from "@/services/sessionLock";
import { jwtDecode } from "jwt-decode";
import type {JwtPayload} from "@/types/auth";

interface EmailOTPVerificationProps {
  email: string;
  rememberMe?: boolean;
  lockedAccountId?: string;
  maskEmail?: boolean;
  allowTrust?: boolean;
  onSuccess: (tokens: AuthTokens) => void|Promise<void>;
  onBack: () => void;
}

export function EmailOTPVerification({
  email,
  rememberMe = false,
  lockedAccountId,maskEmail=false,allowTrust=true,
  onSuccess,
  onBack,
}: EmailOTPVerificationProps) {
  const { t } = useTranslation();

  const [code, setCode] = useState("");
  const [trustDevice,setTrustDevice]=useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [canResend, setCanResend] = useState(false);

  /** --------------------------------------------------
   * Enable resend after 30s (UX only)
   * -------------------------------------------------- */
  useEffect(() => {
    const timer = setTimeout(() => setCanResend(true), 30_000);
    return () => clearTimeout(timer);
  }, []);

  /** --------------------------------------------------
   * VERIFY OTP (EXPLICIT ACTION ONLY)
   * -------------------------------------------------- */
 const verify = async () => {
  if (code.length !== 6 || isVerifying) return;

  setIsVerifying(true);

  try {
    const res = await verifyMfaService({
      email,
      otp: code,
      trustDevice:allowTrust&&trustDevice,
    });

    const tokens: AuthTokens = {
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
    };

    // Confirm the issued Bearer token is accepted by Spring Security
    // before mounting any protected dashboard hooks. Avoid a refresh attempt
    // during the first validation: a newly issued token must already work.
    if(lockedAccountId&&String(jwtDecode<JwtPayload>(tokens.accessToken).userId)!==lockedAccountId)throw new Error('Please verify the locked account.');
    tokenService.setTokens(tokens,false);
    try {
      const identity = await apiRequest<null, { id: number; email: string; role: string }>({
        path: "/api/auth/me", method: "GET", retry: false,
      });
      if (identity.email.toLowerCase() !== email.trim().toLowerCase()) {
        throw new Error("Authenticated account does not match the requested login.");
      }
    } catch (validationError) {
      tokenService.clearTokens();
      throw new Error(
        "MFA accepted, but the backend rejected the new access token: " +
        (validationError instanceof Error ? validationError.message : "Unknown error")
      );
    }

    // Persist only after the server has accepted the fully authenticated identity.
    if(rememberMe)tokenService.setTokens(tokens,true);
    toast.success("Verification successful", {
      description: "You are now logged in.",
    });

    await onSuccess(tokens);
  } catch (err: any) {
    toast.error(
      typeof err?.message === "string"
        ? err.message
        : "Invalid verification code"
    );
    setCode("");
  } finally {
    setIsVerifying(false);
  }
};


  /** --------------------------------------------------
   * RESEND OTP
   * -------------------------------------------------- */
  const handleResend = async () => {
    setIsResending(true);

    try {
      await resendOtpService({ email });

      toast.success("Verification code resent", {
        description: "Please check your email.",
      });

      setCode("");
      setCanResend(false);
      setTimeout(() => setCanResend(true), 30_000);
    } catch (err: any) {
      toast.error(
        typeof err?.message === "string"
          ? err.message
          : "Unable to resend code"
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
          <Mail className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-2xl font-bold">
          Verify your sign-in
        </h2>
        <p className="text-muted-foreground text-sm mt-2">
          We've sent a 6-digit code to
        </p>
        <p className="break-words font-medium">{maskEmail?maskIdentity(email):email}</p>
      </div>

      <div className="flex justify-center">
        <InputOTP
          maxLength={6}
          value={code}
          onChange={setCode}
          disabled={isVerifying}
        >
          <InputOTPGroup>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <InputOTPSlot key={i} index={i} />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>

      {allowTrust&&<label className="flex items-start gap-2 rounded-md border p-3 text-sm">
        <input type="checkbox" className="mt-1" checked={trustDevice} disabled={isVerifying} onChange={e=>setTrustDevice(e.target.checked)}/>
        <span>Trust this private browser for 30 days<span className="block text-xs text-muted-foreground">A trusted browser can skip repeated email codes. Administrators with the highest privileges still require verification. Changing credentials or removing device trust requires verification again.</span></span>
      </label>}
      <Button
        onClick={verify}
        className="w-full"
        disabled={code.length !== 6 || isVerifying}
      >
        {isVerifying ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Verifying...
          </>
        ) : (
          "Verify & Login"
        )}
      </Button>

      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={handleResend}
          disabled={!canResend || isResending || isVerifying}
        >
          {isResending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4 mr-2" />
              {canResend ? "Resend Code" : "Resend available soon"}
            </>
          )}
        </Button>

        <Button type="button" variant="ghost" className="w-full" disabled={isVerifying||isResending} onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t("auth.backToLogin", "Back to Login")}
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Check your spam folder if you don’t see the email
      </p>
    </div>
  );
}

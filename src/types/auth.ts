import { UserRole } from "@/contexts/AuthContext";

export interface JwtPayload {
  sub: string;        // immutable user ID in v2; email in legacy tokens
  identityVersion?: number;
  managedMfa?: boolean;
  loginIdentity?: string;
  idleLockMaxMinutes?: number;
  settlementOnly?: boolean;
  email?: string;
  userId: number;
  role: UserRole | string;
  iat: number;
  exp: number;
}

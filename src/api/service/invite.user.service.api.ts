import { API_PATHS } from "../constants/constants";
import { apiRequest } from "../https";

export type InviteUserPayload = {
  email: string;
  role: "LANDLORD" | "TENANT" | "EMPLOYEE";
  apartmentIds: number[];
  companyId?: number | null;
  unitId?: number | null;
};

export type InvitePropertyOption = {
  id: number;
  name: string;
  companyId: number;
  companyName: string;
};

export type InviteUnitOption = {
  id: number;
  propertyId: number;
  unitNumber: string;
};

export type InviteOptions = {
  properties: InvitePropertyOption[];
  units: InviteUnitOption[];
  companies: { id: number; name: string }[];
};

export type InviteSummary = {
  id: number;
  email: string;
  role: InviteUserPayload["role"];
  expiresAt: string | null;
  status: "PENDING" | "EXPIRED" | "REVOKED" | "COMPLETED";
  managed?: boolean;
};

export type InvitationHistory = {
  originalUserId:number;
  email:string;
  role:InviteUserPayload["role"];
  managed:boolean;
  revokedAt:string;
  disposition:"DELETED"|"ARCHIVED";
};
export type RevocationResult = { disposition:"DELETED"|"ARCHIVED" };
type ApiSuccess = { status: number; message: string; timestamp: string };

export const inviteUserService = (payload: InviteUserPayload) =>
  apiRequest<InviteUserPayload, ApiSuccess>({
    path: API_PATHS.AUTH_INVITE,
    method: "POST",
    body: payload,
  });

export const invitationApi = {
  options: () => apiRequest<null, InviteOptions>({
    path: "/api/auth/invite/options", method: "GET",
  }),
  list: () => apiRequest<null, InviteSummary[]>({
    path: "/api/auth/invitations", method: "GET",
  }),
  resend: (id: number) => apiRequest<null, ApiSuccess>({
    path: `/api/auth/invitations/${id}/resend`, method: "POST",
  }),
  history: () => apiRequest<null, InvitationHistory[]>({
    path:"/api/auth/invitations/history",method:"GET",
  }),
  revoke: (id: number) => apiRequest<null, RevocationResult>({
    path: `/api/auth/invitations/${id}`, method: "DELETE",retry:false,
  }),
};

export type ManagedInvitationPayload = {
  role: "EMPLOYEE" | "TENANT";
  apartmentIds: number[];
  landlordId: number;
  unitId?: number | null;
};
export type PrivateInvitation = { email: string; onboardingUrl: string; expiresAt: string };
export const managedInvitationApi = {
  available: () => apiRequest<never,{enabled:boolean}>({path:"/api/auth/invite/managed/available",method:"GET"}),
  create: (body:ManagedInvitationPayload) => apiRequest<ManagedInvitationPayload,PrivateInvitation>({
    path:"/api/auth/invite/managed",method:"POST",body,retry:false,
  }),
  reissue: (id:number) => apiRequest<never,PrivateInvitation>({
    path:`/api/auth/invitations/${id}/managed-reissue`,method:"POST",retry:false,
  }),
};

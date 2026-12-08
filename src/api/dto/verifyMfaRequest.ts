export type VerifyMfaRequest = {
  email: string;
  otp: string;
  trustDevice?: boolean;
};

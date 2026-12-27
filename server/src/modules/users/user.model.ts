export type OtpPurpose = "verify" | "reset";

type OneTimeCode = {
  nonce: string;
  hash: string;
  issuedAt: Date;
  expiresAt: Date;
  attempts: number;
};

export type User = {
  _id: string;
  name: string;
  email: string;
  hash: string;
  registration?: string;
  epoch: string;
  verified: boolean;
  verifiedAt?: Date;
  organizationSetup?: { tokenHash: string; expiresAt: Date };
  createdAt: Date;
  otp?: Partial<Record<OtpPurpose, OneTimeCode>>;
};

export function publicUser(user: User) {
  return { id: user._id, name: user.name, email: user.email };
}

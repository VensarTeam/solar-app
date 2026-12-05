import type { Session, Verification } from '@/services/auth';

export type FaceVerificationScreenProps = {
  verification: Verification;
  verifiedUser?: Session['user'];
  onContinue: () => void;
  onBack: () => void;
  onVerified: (session: Session) => void;
};

// Browser sign-in uses the separate email-OTP sheet.
export function FaceVerificationScreen(_props: FaceVerificationScreenProps) {
  return null;
}

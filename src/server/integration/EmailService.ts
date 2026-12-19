/** INTEGRATION — Email Service (C-08). FitForMe does not run its own mail server. */
import type { VerificationEmail } from '../../shared/types';

export interface EmailService {
  sendVerification(mail: VerificationEmail): void;
}

/**
 * Demo adapter: nothing leaves the browser. The in-app demo inbox on the sign-in page lists the
 * verification records saved by AccountRepository, so the "sent" message appears there.
 * A real adapter would call the e-mail provider's API with a link containing mail.token.
 */
export const emailService: EmailService = {
  sendVerification: () => {},
};

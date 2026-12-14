/** Account input rules (FR-02, FR-03). The browser uses them for live feedback; the server enforces them. */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function passwordRules(pw: string) {
  return {
    length: pw.length >= 8,
    letter: /[A-Za-zÀ-ỹ]/.test(pw),
    digit: /\d/.test(pw),
  };
}

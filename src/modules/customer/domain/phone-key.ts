/**
 * The same phone number however it was typed: digits only, without the
 * leading 0 or Pakistan's country code (0399-1234567 = +92 399 1234567).
 * The customer repository repeats these rules in SQL; keep both the same.
 */
export function phoneKey(phone: string): string {
  return phone.replace(/[^0-9]/g, "").replace(/^(0092(?=[0-9]{10}$)|92(?=[0-9]{10}$)|0(?=[1-9]))/, "");
}

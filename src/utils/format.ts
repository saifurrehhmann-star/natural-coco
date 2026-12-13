export const rs = (amount: number): string =>
  'Rs. ' + Math.round(amount).toLocaleString('en-PK');

export const rsCompact = (amount: number): string => 'Rs. ' + Math.round(amount);

/** wa.me link for a Pakistani number ("0322…" or "+92 322…"), optionally with a ready message. */
export function whatsappLink(number: string, message?: string): string {
  let digits = (number || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '92' + digits.slice(1);
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

import { onlyDigits } from './format';

export function whatsappLink(phone: string | null | undefined, message: string) {
  const digits = onlyDigits(phone ?? '');
  const full = digits.length <= 11 && digits.length > 0 ? `55${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

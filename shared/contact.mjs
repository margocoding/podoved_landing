export const CONSENT_VERSION = '2026-12-02';

/** @param {string} value */
export function normalizePhone(value) {
  if (!/^\+?[\d\s()\-]+$/.test(value.trim())) return '';
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return `+7${digits}`;
  if (digits.length === 11 && /^[78]/.test(digits)) return `+7${digits.slice(1)}`;
  return '';
}

/** @param {unknown} input */
export function validateContact(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Проверьте данные формы.' };
  const data = /** @type {Record<string, unknown>} */ (input);
  if (typeof data.name !== 'string' || !/^[\p{L}\p{M}][\p{L}\p{M} .’'\-]{0,79}$/u.test(data.name.trim())) return { error: 'Укажите имя: от 1 до 80 символов.' };
  const phone = typeof data.phone === 'string' && data.phone.length <= 30 ? normalizePhone(data.phone) : '';
  if (!phone) return { error: 'Укажите телефон в формате +7 (999) 123-45-67.' };
  if (data.consent !== true || data.consentVersion !== CONSENT_VERSION) return { error: 'Для отправки заявки нужно согласие на обработку персональных данных.' };
  if (data.website) return { error: 'Не удалось отправить форму. Попробуйте ещё раз.' };
  if (typeof data.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId)) return { error: 'Обновите страницу и попробуйте ещё раз.' };
  return { value: { name: data.name.trim(), phone, requestId: data.requestId, consentVersion: CONSENT_VERSION } };
}

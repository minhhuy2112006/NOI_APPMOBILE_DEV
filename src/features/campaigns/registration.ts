/** phone = null nghĩa là người dùng chưa sửa, dùng số trong hồ sơ. */
export type RegistrationForm = { phone: string | null; positionId: string; skills: string[]; message: string };
export type RegistrationErrors = Partial<Record<'phone' | 'position' | 'message' | 'consent' | 'submit', string>>;
export const emptyRegistration: RegistrationForm = { phone: null, positionId: '', skills: [], message: '' };

export const normalizePhone = (value: string) => value.trim().replace(/[\s().-]/g, '').replace(/^\+84/, '0');

export const validatePhone = (value: string) =>
  /^0[35789]\d{8}$/.test(normalizePhone(value)) ? null : 'Nhập số di động Việt Nam hợp lệ (10 số hoặc +84).';

export function validateRegistration(form: RegistrationForm & { phone: string }, consent: boolean): RegistrationErrors {
  const phone = validatePhone(form.phone);
  return {
    ...(phone ? { phone } : {}),
    ...(form.positionId ? {} : { position: 'Chọn vị trí bạn muốn tham gia.' }),
    ...(form.message.length <= 300 ? {} : { message: 'Lời nhắn tối đa 300 ký tự.' }),
    ...(consent ? {} : { consent: 'Vui lòng xác nhận thời gian và quy định trước khi đăng ký.' }),
  };
}

export const MIN_PASSWORD = 8;
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export function validateLogin(email: string, password: string) {
  if (!isEmail(email)) return 'Nhập email hợp lệ.';
  if (!password) return 'Nhập mật khẩu.';
  return null;
}

export function validateNewPassword(password: string, confirm: string) {
  if (password.length < MIN_PASSWORD) return `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`;
  if (password.length > 128) return 'Mật khẩu tối đa 128 ký tự.';
  if (password !== confirm) return 'Hai mật khẩu chưa khớp.';
  return null;
}

export function validateRegister(form: { name: string; email: string; password: string; confirm: string; accepted: boolean }) {
  if (form.name.trim().length < 2) return 'Nhập họ tên từ 2 ký tự.';
  if (!isEmail(form.email)) return 'Nhập email hợp lệ.';
  return validateNewPassword(form.password, form.confirm) ?? (form.accepted ? null : 'Bạn cần đồng ý với điều khoản và chính sách bảo mật.');
}

/** Chỉ cho quay lại đường dẫn nội bộ, tránh bị deep link lừa mở nơi khác. */
export const safeNext = (value: unknown) =>
  typeof value === 'string' && /^\/(?!\/|auth\b)[^\\]*$/.test(value) ? value : '/account';

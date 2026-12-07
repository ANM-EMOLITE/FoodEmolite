export const PASSWORD_RULES = [
  { label: '6 đến 100 ký tự', test: (value: string) => value.length >= 6 && value.length <= 100 },
  { label: '1 chữ hoa', test: (value: string) => /[A-Z]/.test(value) },
  { label: '1 chữ thường', test: (value: string) => /[a-z]/.test(value) },
  { label: '1 số', test: (value: string) => /[0-9]/.test(value) },
  { label: '1 ký tự đặc biệt', test: (value: string) => /[^a-zA-Z0-9\s]/.test(value) }
];

export const STRONG_PASSWORD_MESSAGE = 'Mật khẩu phải từ 6 đến 100 ký tự, có ít nhất 1 chữ hoa, 1 chữ thường, 1 số và 1 ký tự đặc biệt';

export function isStrongPassword(value: string): boolean {
  return PASSWORD_RULES.every(rule => rule.test(value));
}

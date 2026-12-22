export type ProfileDraft = Record<
  'name' | 'birthday' | 'gender' | 'city' | 'phone' | 'emergencyName' | 'emergencyRelationship' | 'emergencyPhone'
  | 'bio' | 'skills' | 'interests' | 'volunteerPurpose' | 'goalHours' | 'goalYear', string>;

export function validateProfileContact(profile: Pick<ProfileDraft, 'name' | 'birthday' | 'phone' | 'emergencyPhone'>, now = new Date()): string | null {
  if (!profile.name.trim()) return 'Vui lòng nhập họ và tên.';
  for (const [label, value] of [['Số điện thoại', profile.phone], ['Số điện thoại khẩn cấp', profile.emergencyPhone]]) {
    if (value.trim() && !/^(?:0\d{9}|\+84\d{9})$/.test(value.replace(/[\s.()-]/g, ''))) return `${label} chưa hợp lệ. Nhập 10 chữ số hoặc định dạng +84.`;
  }
  if (profile.birthday.trim()) {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(profile.birthday.trim());
    if (!match) return 'Nhập ngày sinh theo định dạng DD/MM/YYYY.';
    const [, day, month, year] = match.map(Number);
    const date = new Date(year, month - 1, day);
    if (year < 1900 || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date > now) return 'Ngày sinh không hợp lệ hoặc nằm trong tương lai.';
  }
  return null;
}

const tagCount = (value: string) => value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);

export function validateProfile(draft: ProfileDraft, now = new Date()): string | null {
  const contact = validateProfileContact(draft, now);
  if (contact) return contact;
  for (const [label, value] of [['Kỹ năng', draft.skills], ['Lĩnh vực quan tâm', draft.interests]]) {
    const items = tagCount(value);
    if (items.length > 30 || items.some((item) => item.length > 60)) return `${label}: tối đa 30 mục, mỗi mục không quá 60 ký tự.`;
  }
  if (draft.goalHours && (!/^\d+$/.test(draft.goalHours) || Number(draft.goalHours) < 1 || Number(draft.goalHours) > 8760)) return 'Mục tiêu số giờ phải từ 1 đến 8.760.';
  if (draft.goalYear && (!/^\d{4}$/.test(draft.goalYear) || Number(draft.goalYear) < 2020 || Number(draft.goalYear) > 2100)) return 'Năm mục tiêu phải từ 2020 đến 2100.';
  return null;
}

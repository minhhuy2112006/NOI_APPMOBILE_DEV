import type { ValidationError } from 'class-validator';

/** Tên trường theo cách người dùng nhìn thấy trên ứng dụng. */
const LABELS: Record<string, string> = {
  amountVnd: 'Số tiền',
  assignmentNote: 'Ghi chú riêng',
  applicationDeadline: 'Hạn đăng ký',
  audience: 'Đối tượng tham gia',
  bankConnectionId: 'Tài khoản nhận tiền',
  beneficiary: 'Người được hỗ trợ',
  benefits: 'Quyền lợi',
  bio: 'Giới thiệu',
  birthday: 'Ngày sinh',
  body: 'Nội dung',
  capacity: 'Số lượng',
  category: 'Lĩnh vực',
  checkInClosesAt: 'Giờ đóng check-in',
  checkInOpensAt: 'Giờ mở check-in',
  checkOutClosesAt: 'Giờ đóng check-out',
  city: 'Tỉnh, thành phố',
  closesAt: 'Ngày đóng',
  code: 'Mã',
  contactEmail: 'Email liên hệ',
  contactName: 'Người liên hệ',
  contactPhone: 'Số điện thoại liên hệ',
  currentPassword: 'Mật khẩu hiện tại',
  description: 'Mô tả',
  documentType: 'Loại giấy tờ',
  dueAt: 'Hạn hoàn thành',
  email: 'Email',
  emergencyName: 'Người liên hệ khẩn cấp',
  emergencyPhone: 'Số điện thoại khẩn cấp',
  endAt: 'Thời gian kết thúc',
  gender: 'Giới tính',
  goalAmountVnd: 'Mục tiêu',
  goalHours: 'Mục tiêu giờ tình nguyện',
  goalYear: 'Năm mục tiêu',
  imageUrls: 'Ảnh',
  instructions: 'Hướng dẫn',
  interests: 'Sở thích',
  latitude: 'Vĩ độ',
  legalName: 'Tên trên giấy tờ',
  locationName: 'Địa điểm',
  longitude: 'Kinh độ',
  maxAmountVnd: 'Mức tối đa',
  message: 'Lời nhắn',
  minAmountVnd: 'Mức tối thiểu',
  motivation: 'Lời nhắn',
  name: 'Tên',
  newPassword: 'Mật khẩu mới',
  note: 'Ghi chú',
  password: 'Mật khẩu',
  phone: 'Số điện thoại',
  positionId: 'Vị trí',
  preparation: 'Phần chuẩn bị',
  radiusMeters: 'Bán kính',
  receiptUrls: 'Ảnh chứng từ',
  recipientAddress: 'Địa chỉ nhận',
  recipientName: 'Tên người nhận',
  recipientPhone: 'Số điện thoại nhận',
  reference: 'Mã quyên góp',
  reply: 'Phản hồi',
  reviewNote: 'Nhận xét',
  skills: 'Kỹ năng',
  startAt: 'Thời gian bắt đầu',
  subject: 'Chủ đề',
  submissionNote: 'Ghi chú khi nộp',
  summary: 'Tóm tắt',
  title: 'Tiêu đề',
  workLocation: 'Khu vực làm việc',
};

const DEFAULT_MESSAGE = 'chưa hợp lệ.';

/** Phần sau tên trường; `limit` là con số trong thông báo gốc. */
const TEMPLATES: Record<string, (limit: string) => string> = {
  arrayMaxSize: (limit) => `chỉ được tối đa ${limit} mục.`,
  arrayMinSize: (limit) => `cần ít nhất ${limit} mục.`,
  isDateString: () => 'cần là ngày giờ hợp lệ.',
  isEmail: () => 'chưa đúng định dạng email.',
  isInt: () => 'phải là số nguyên.',
  isIso8601: () => 'cần là ngày giờ hợp lệ.',
  isNotEmpty: () => 'không được để trống.',
  isNumber: () => 'phải là số.',
  max: (limit) => `không được lớn hơn ${limit}.`,
  maxLength: (limit) => `chỉ được tối đa ${limit} ký tự.`,
  min: (limit) => `không được nhỏ hơn ${limit}.`,
  minLength: (limit) =>
    limit === '1' ? 'không được để trống.' : `cần ít nhất ${limit} ký tự.`,
};

function translate(property: string, rule: string, message: string): string {
  // Thông báo do NOI viết luôn có dấu tiếng Việt, giữ nguyên.
  if (/[^\p{ASCII}]/u.test(message)) {
    return message;
  }

  if (rule === 'whitelistValidation') {
    return `Trường "${property}" không được hỗ trợ.`;
  }

  const limit = /(-?\d+(?:\.\d+)?)(?!.*\d)/.exec(message)?.[1] ?? '';
  const text = TEMPLATES[rule]?.(
    limit ? Number(limit).toLocaleString('vi-VN') : limit,
  );
  return `${LABELS[property] ?? `Trường "${property}"`} ${text ?? DEFAULT_MESSAGE}`;
}

/** Đổi lỗi của class-validator thành câu tiếng Việt hiển thị được ngay. */
export function validationMessages(errors: ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.entries(error.constraints ?? {}).map(([rule, message]) =>
      translate(error.property, rule, message),
    ),
    ...validationMessages(error.children ?? []),
  ]);
}

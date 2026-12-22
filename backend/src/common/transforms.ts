import { Transform } from 'class-transformer';

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.normalize('NFC').trim() : value,
  );

/**
 * Ảnh hợp lệ: https, ảnh đã tải lên hệ thống, hoặc ảnh đóng gói sẵn trong app.
 */
export const IMAGE_REFERENCE_PATTERN =
  /^(https:\/\/\S{1,1000}|\/media\/[0-9a-f-]{36}|asset:[a-z0-9-]{1,60})$/;

export const IMAGE_REFERENCE_MESSAGE =
  'Ảnh phải là liên kết https hoặc ảnh đã tải lên hệ thống NOI.';

/** Số điện thoại Việt Nam: 0xxxxxxxxx hoặc +84xxxxxxxxx. */
export const VN_PHONE_PATTERN = /^(0|\+84)\d{9,10}$/;

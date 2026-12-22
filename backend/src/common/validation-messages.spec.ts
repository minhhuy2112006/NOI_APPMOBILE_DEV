import {
  IsEmail,
  IsInt,
  MaxLength,
  Matches,
  Min,
  validate,
} from 'class-validator';

import { validationMessages } from './validation-messages';

class Sample {
  @IsEmail()
  contactEmail = 'sai';

  @IsInt()
  @Min(1)
  capacity = 0;

  @MaxLength(3, { each: true })
  skills = ['quá dài'];

  @Matches(/^\d+$/, { message: 'Số điện thoại chưa hợp lệ.' })
  phone = 'abc';
}

describe('validationMessages', () => {
  it('đổi thông báo mặc định sang tiếng Việt và giữ thông báo riêng', async () => {
    expect(validationMessages(await validate(new Sample()))).toEqual([
      'Email liên hệ chưa đúng định dạng email.',
      'Số lượng không được nhỏ hơn 1.',
      'Kỹ năng chỉ được tối đa 3 ký tự.',
      'Số điện thoại chưa hợp lệ.',
    ]);
  });

  it('nêu tên trường lạ', async () => {
    const errors = await validate(Object.assign(new Sample(), { role: 'x' }), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(validationMessages(errors)).toContain(
      'Trường "role" không được hỗ trợ.',
    );
  });
});

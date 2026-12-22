import { describe, expect, it } from '@jest/globals';

import { detectImageType } from './image-signature';

const pad = (head: number[]) =>
  Buffer.concat([Buffer.from(head), Buffer.alloc(16)]);

describe('detectImageType', () => {
  it('nhận diện theo nội dung', () => {
    expect(detectImageType(pad([0xff, 0xd8, 0xff]))).toBe('image/jpeg');
    expect(
      detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe('image/png');
    expect(detectImageType(Buffer.from('RIFF0000WEBPVP8 '))).toBe('image/webp');
  });

  it('từ chối file giả ảnh, file cụt và SVG', () => {
    for (const text of [
      '',
      'GIF89a..........',
      '<svg onload=alert(1)>',
      'RIFF0000WAVEfmt ',
      '<html></html>',
    ]) {
      expect(detectImageType(Buffer.from(text))).toBeNull();
    }
    expect(detectImageType(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});

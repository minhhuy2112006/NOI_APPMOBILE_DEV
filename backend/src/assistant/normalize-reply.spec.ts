import { describe, expect, it } from '@jest/globals';

import { normalizeReply } from './assistant.module';

const facts = { campaign: { title: 'Trồng cây' } };

describe('normalizeReply', () => {
  it('giữ dẫn chứng có thật và bỏ dẫn chứng bịa', () => {
    expect(
      normalizeReply(
        {
          answer: ' Có ',
          evidenceKeys: ['campaign', 'campaign', 'bank', 'toString'],
          handoff: 'none',
        },
        facts,
      ),
    ).toEqual({ answer: 'Có', evidenceKeys: ['campaign'] });
  });

  it('chuyển cho người thật khi không còn dẫn chứng', () => {
    expect(
      normalizeReply({ answer: 'Có', evidenceKeys: ['bank'] }, facts).handoff,
    ).toBe('noi-support');
    expect(
      normalizeReply({ answer: 'Có', handoff: 'leader' }, facts).handoff,
    ).toBe('leader');
    expect(
      normalizeReply(
        { answer: 'Có', evidenceKeys: [], handoff: 'approve' },
        facts,
      ).handoff,
    ).toBe('noi-support');
  });

  it('không trả câu trống', () => {
    expect(() => normalizeReply({ answer: '  ' }, facts)).toThrow();
  });
});

import { describe, expect, it } from '@jest/globals';

import { levelFor, participationPoints } from './point-rules';

describe('Điểm Phước', () => {
  it('chỉ tính giờ tròn và có mức trần', () => {
    expect(participationPoints(0)).toBe(50);
    expect(participationPoints(59)).toBe(50);
    expect(participationPoints(180)).toBe(80);
    expect(participationPoints(12 * 60)).toBe(170);
    expect(participationPoints(100 * 60)).toBe(170);
    expect(participationPoints(-30)).toBe(50);
  });

  it('lên cấp đúng tại mốc điểm', () => {
    expect(levelFor(0).current.key).toBe('mam-xanh');
    expect(levelFor(499).current.key).toBe('mam-xanh');
    expect(levelFor(500)).toMatchObject({
      current: { key: 'choi-non' },
      next: { key: 'la-biec' },
    });
    expect(levelFor(1_000_000)).toMatchObject({
      current: { key: 'co-thu' },
      next: null,
    });
  });
});

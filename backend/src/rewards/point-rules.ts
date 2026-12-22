/**
 * Quy tắc Điểm Phước. Điểm ghi nhận công sức, không quy đổi thành tiền,
 * vì vậy quyên góp tiền không được cộng điểm.
 */
export const POINT_RULES = {
  participationBase: 50,
  perServiceHour: 10,
  maxServiceHours: 12,
  completedTask: 20,
} as const;

export const POINT_LEVELS = [
  { key: 'mam-xanh', name: 'Mầm xanh', minPoints: 0 },
  { key: 'choi-non', name: 'Chồi non', minPoints: 500 },
  { key: 'la-biec', name: 'Lá biếc', minPoints: 1500 },
  { key: 'hoa-no', name: 'Hoa nở', minPoints: 4000 },
  { key: 'co-thu', name: 'Cổ thụ', minPoints: 10_000 },
] as const;

export function participationPoints(serviceMinutes: number): number {
  const hours = Math.min(
    Math.max(Math.floor(serviceMinutes / 60), 0),
    POINT_RULES.maxServiceHours,
  );

  return POINT_RULES.participationBase + hours * POINT_RULES.perServiceHour;
}

export function levelFor(earnedPoints: number) {
  const index = POINT_LEVELS.findLastIndex(
    (level) => earnedPoints >= level.minPoints,
  );
  const current = POINT_LEVELS[Math.max(index, 0)];
  const next = POINT_LEVELS[Math.max(index, 0) + 1] ?? null;

  return { current, next };
}

import type { Milestone } from '../../lib/api/types';
import { dayKey } from '../../lib/format';

export type MilestoneStatus = 'UPCOMING' | 'ONGOING' | 'ENDED';
export const statusLabels: Record<MilestoneStatus, string> = { UPCOMING: 'Sắp diễn ra', ONGOING: 'Đang diễn ra', ENDED: 'Đã kết thúc' };

/** Mốc không có giờ kết thúc được coi là kéo dài một giờ. */
export function milestoneStatus(item: Pick<Milestone, 'startAt' | 'endAt'>, now = Date.now()): MilestoneStatus {
  const start = Date.parse(item.startAt);
  if (now < start) return 'UPCOMING';
  return now < (item.endAt ? Date.parse(item.endAt) : start + 3_600_000) ? 'ONGOING' : 'ENDED';
}

export function byDay(items: Milestone[]) {
  const days: { date: string; items: Milestone[] }[] = [];
  for (const item of [...items].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt) || a.id.localeCompare(b.id))) {
    const date = dayKey(item.startAt);
    const last = days[days.length - 1];
    if (last?.date === date) last.items.push(item);
    else days.push({ date, items: [item] });
  }
  return days;
}

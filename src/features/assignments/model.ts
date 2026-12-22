import type { AssignmentStatus, MyAssignment } from '../../lib/api/types';

export type DisplayStatus = AssignmentStatus | 'OVERDUE';
export const labels: Record<DisplayStatus, string> = {
  ASSIGNED: 'Đã phân công',
  IN_PROGRESS: 'Đang thực hiện',
  PENDING_REVIEW: 'Chờ xác nhận',
  NEEDS_REWORK: 'Cần thực hiện lại',
  COMPLETED: 'Hoàn thành',
  OVERDUE: 'Quá hạn',
};

/** Việc đã nộp hoặc đã xong thì không còn bị coi là quá hạn. */
export function displayStatus(item: Pick<MyAssignment, 'assignmentStatus' | 'dueAt'>, now = Date.now()): DisplayStatus {
  const open = !['PENDING_REVIEW', 'COMPLETED'].includes(item.assignmentStatus);
  return open && item.dueAt && Date.parse(item.dueAt) < now ? 'OVERDUE' : item.assignmentStatus;
}

/** Chỉ làm và nộp được khi chiến dịch còn hoạt động và người dùng vẫn đang tham gia. */
export const isWorkable = (item: Pick<MyAssignment, 'campaignStatus' | 'applicationStatus'>) =>
  (item.campaignStatus === 'PUBLISHED' || item.campaignStatus === 'ONGOING') && item.applicationStatus === 'CONFIRMED';

export function nextAction(item: Pick<MyAssignment, 'assignmentStatus' | 'campaignStatus' | 'applicationStatus'>): 'start' | 'submit' | null {
  if (!isWorkable(item)) return null;
  if (item.assignmentStatus === 'ASSIGNED' || item.assignmentStatus === 'NEEDS_REWORK') return 'start';
  return item.assignmentStatus === 'IN_PROGRESS' ? 'submit' : null;
}

const ORDER: DisplayStatus[] = ['OVERDUE', 'NEEDS_REWORK', 'IN_PROGRESS', 'ASSIGNED', 'PENDING_REVIEW', 'COMPLETED'];
/** Việc cần làm trước nằm trên cùng, trong cùng nhóm thì hạn gần hơn đứng trước. */
export const sortAssignments = (items: MyAssignment[], now = Date.now()) => [...items].sort((a, b) =>
  ORDER.indexOf(displayStatus(a, now)) - ORDER.indexOf(displayStatus(b, now))
  || (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity) || 0);

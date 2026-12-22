import type { ScreenContext } from './context';

const scopes: Record<string, string> = { '/': 'Chiến dịch', '/contributions': 'Đóng góp', '/about': 'Về NOI', '/store': 'Cửa hàng', '/account': 'Tài khoản', '/assignments': 'Công việc', '/attendance': 'Điểm danh' };

/**
 * Bối cảnh tối thiểu suy ra từ đường dẫn. Dữ liệu cụ thể do từng màn hình tự công bố
 * qua useAssistantContext, nên trợ lý chỉ thấy đúng những gì người dùng đang xem.
 */
export function routeContext(route: string): ScreenContext {
  const [first, second] = route.split('/').filter(Boolean);
  const scope = first === 'campaigns' ? 'Chiến dịch'
    : first === 'contributions' && second ? (second === 'donate' ? 'Quyên góp' : 'Chi tiết đóng góp')
    : scopes[route] ?? 'NOI';
  return { route, scope, facts: {} };
}

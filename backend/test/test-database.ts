/** Mỗi tiến trình test dùng một database riêng, sao từ database gốc đã migrate. */
export const WORKERS = 3;

export function baseTestDatabaseUrl(): string {
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://noi:noi@127.0.0.1:5432/noi_test';

  // Test xóa sạch dữ liệu nên chỉ được chạy trên database dành riêng cho test.
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error(
      'TEST_DATABASE_URL phải trỏ tới database có tên kết thúc bằng "_test".',
    );
  }

  return url;
}

export function workerDatabaseUrl(worker: number | string): string {
  const url = new URL(baseTestDatabaseUrl());
  url.pathname += `_${worker}`;
  return url.toString();
}

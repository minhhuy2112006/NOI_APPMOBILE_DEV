export const PG_UNIQUE_VIOLATION = '23505';
export const PG_SERIALIZATION_FAILURE = '40001';

/**
 * Lấy mã lỗi PostgreSQL.
 *
 * Từ drizzle-orm 0.44, lỗi của driver `pg` được bọc trong DrizzleQueryError
 * và nằm ở `cause`, nên phải đi hết chuỗi `cause` thay vì chỉ đọc `error.code`.
 */
export function getDatabaseErrorCode(error: unknown): string | undefined {
  let current: unknown = error;

  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }

    const { code, cause } = current as { code?: unknown; cause?: unknown };

    if (typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code)) {
      return code;
    }

    current = cause;
  }

  return undefined;
}

export function isUniqueViolation(error: unknown): boolean {
  return getDatabaseErrorCode(error) === PG_UNIQUE_VIOLATION;
}

export function isSerializationFailure(error: unknown): boolean {
  return getDatabaseErrorCode(error) === PG_SERIALIZATION_FAILURE;
}

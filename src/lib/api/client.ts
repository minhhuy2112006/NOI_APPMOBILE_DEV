/**
 * Lớp gọi API duy nhất của ứng dụng.
 * Không import gì từ React Native để có thể kiểm thử trực tiếp bằng Node.
 */
export type Tokens = { accessToken: string; refreshToken: string };

export type TokenStore = {
  read: () => Promise<Tokens | null>;
  write: (tokens: Tokens) => Promise<void>;
  clear: () => Promise<void>;
};

export type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Dùng cho tải tệp; không đặt Content-Type để fetch tự thêm boundary. */
  form?: FormData;
  query?: Record<string, QueryValue>;
  /** false = không gửi token kể cả khi đã đăng nhập (đăng nhập, đăng ký...). */
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
};

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

const NETWORK_MESSAGE = 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.';
const TIMEOUT_MESSAGE = 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
const FALLBACK_MESSAGE = 'Đã có lỗi xảy ra. Vui lòng thử lại.';

export class ApiError extends Error {
  status: number;
  code: string;
  details: string[];
  requestId: string | null;

  constructor(status: number, code: string, message: string, details: string[] = [], requestId: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }

  /** Lỗi do mạng hoặc máy chủ tạm thời, thử lại có thể thành công. */
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

/** Câu thông báo an toàn để hiển thị cho người dùng. */
export function errorMessage(error: unknown, fallback = FALLBACK_MESSAGE) {
  if (error instanceof ApiError) return error.details[0] ?? error.message;
  return fallback;
}

export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>) {
  const pairs = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return `${baseUrl.replace(/\/+$/, '')}${path}${pairs.length ? `?${pairs.join('&')}` : ''}`;
}

/** Phản hồi đã tải xong toàn bộ nội dung. */
type Reply = { status: number; ok: boolean; type: string | null; text: string; bytes: Uint8Array | null };

function toError(response: Reply) {
  let body: { code?: unknown; message?: unknown; details?: unknown; requestId?: unknown } = {};
  try {
    body = (JSON.parse(response.text) ?? {}) as typeof body;
  } catch {
    // Proxy hoặc máy chủ có thể trả về HTML; dùng thông báo mặc định.
  }
  const details = Array.isArray(body.details) ? body.details.filter((item): item is string => typeof item === 'string') : [];
  return new ApiError(
    response.status,
    typeof body.code === 'string' ? body.code : 'UNKNOWN',
    typeof body.message === 'string' ? body.message : response.status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng đợi một lát.' : FALLBACK_MESSAGE,
    details,
    typeof body.requestId === 'string' ? body.requestId : null,
  );
}

/** Chủ tài khoản ghi trong access token; chỉ để so sánh, máy chủ mới là nơi xác thực. */
function subjectOf({ accessToken }: Tokens): string | null {
  try {
    const payload = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { sub } = JSON.parse(atob(payload)) as { sub?: unknown };
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

export function createApiClient(config: {
  baseUrl: string;
  fetch: FetchLike;
  store: TokenStore;
  /** Gọi khi phiên không còn dùng được nữa. */
  onSessionExpired: () => void;
  /**
   * Chỉ dùng khi nhiều nơi chung một kho token (các tab trình duyệt):
   * chạy lần lượt từng nơi để không ai dùng lại token đã được thay.
   */
  exclusive?: <T>(run: () => Promise<T>) => Promise<T>;
}) {
  let tokens: Tokens | null = null;
  let loaded: Promise<void> | null = null;
  let refreshing: Promise<Tokens | null> | null = null;
  /** Tăng mỗi lần đăng nhập hoặc đăng xuất, để yêu cầu cũ không chạy bằng tài khoản mới. */
  let session = 0;

  const load = () => {
    loaded ??= config.store.read().then(
      (saved) => { tokens = saved; },
      () => { tokens = null; },
    );
    return loaded;
  };

  const save = async (next: Tokens | null) => {
    await load();
    tokens = next;
    if (next) await config.store.write(next);
    else await config.store.clear();
  };

  const setTokens = (next: Tokens | null) => {
    session += 1;
    return save(next);
  };

  const send = async (path: string, options: RequestOptions, accessToken: string | null, binary = false): Promise<Reply> => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? 20_000);
    const abort = () => controller.abort();
    if (options.signal?.aborted) abort();
    options.signal?.addEventListener('abort', abort);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      const response = await config.fetch(buildUrl(config.baseUrl, path, options.query), {
        method: options.method ?? 'GET',
        headers,
        body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
        signal: controller.signal,
      });
      // Đọc hết nội dung trong thời hạn, tránh treo khi mạng đứt giữa chừng.
      const bytes = binary && response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
      return { status: response.status, ok: response.ok, type: response.headers.get('content-type'), text: bytes ? '' : await response.text(), bytes };
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiError(0, timedOut ? 'TIMEOUT' : 'NETWORK', timedOut ? TIMEOUT_MESSAGE : NETWORK_MESSAGE);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', abort);
    }
  };

  /**
   * Refresh token chỉ dùng được một lần, nên mọi yêu cầu bị 401 cùng lúc
   * phải chờ chung một lần làm mới.
   */
  const refresh = (used: Tokens) => {
    refreshing ??= (config.exclusive ?? ((run) => run()))(() => renew(used)).finally(() => { refreshing = null; });
    return refreshing;
  };

  const renew = async (used: Tokens): Promise<Tokens | null> => {
    const current = session;
    if (config.exclusive) {
      const stored = await config.store.read().catch(() => used);
      if (session !== current) return null;
      if (stored?.refreshToken !== used.refreshToken) {
        // Tab khác vừa làm mới, đăng xuất hoặc đổi tài khoản.
        if (stored && subjectOf(stored) !== null && subjectOf(stored) === subjectOf(used)) return (tokens = stored);
        tokens = null;
        session += 1;
        config.onSessionExpired();
        return null;
      }
    }
    const response = await send('/auth/refresh', { method: 'POST', body: { refreshToken: used.refreshToken } }, null);
    // Người dùng có thể đã đăng xuất hoặc đổi tài khoản trong lúc chờ.
    if (session !== current) return null;
    if (response.ok) {
      const { data } = JSON.parse(response.text) as { data: { tokens: Tokens } };
      const next = { accessToken: data.tokens.accessToken, refreshToken: data.tokens.refreshToken };
      await save(next);
      return next;
    }
    // Chỉ kết thúc phiên khi máy chủ khẳng định token không hợp lệ.
    if (response.status !== 401 && response.status !== 403) throw toError(response);
    await setTokens(null);
    config.onSessionExpired();
    return null;
  };

  const authorized = async (path: string, options: RequestOptions, binary = false) => {
    await load();
    const used = options.auth === false ? null : tokens;
    const current = session;
    let response = await send(path, options, used?.accessToken ?? null, binary);
    if (response.status === 401 && used) {
      // Nhập sai mật khẩu hiện tại không phải là hết phiên, không cần làm mới token.
      const failure = toError(response);
      if (failure.code === 'INVALID_CURRENT_PASSWORD' || session !== current) throw failure;
      const next = tokens && tokens.accessToken !== used.accessToken ? tokens : await refresh(used);
      if (next && session === current) response = await send(path, options, next.accessToken, binary);
    }
    if (!response.ok) throw toError(response);
    return response;
  };

  const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
    const response = await authorized(path, options);
    if (response.status === 204) return undefined as T;
    return (response.text ? JSON.parse(response.text) : undefined) as T;
  };

  /** Tệp chỉ người có quyền mới xem được (ảnh minh chứng, ảnh điểm danh). */
  const requestFile = async (path: string, signal?: AbortSignal) => {
    const response = await authorized(path, { signal, timeoutMs: 60_000 }, true);
    return { type: response.type ?? 'image/jpeg', bytes: response.bytes ?? new Uint8Array() };
  };

  return {
    request,
    requestFile,
    setTokens,
    hasSession: async () => { await load(); return tokens !== null; },
    refreshToken: () => tokens?.refreshToken ?? null,
  };
}

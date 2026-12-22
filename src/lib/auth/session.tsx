import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import { router, usePathname, useGlobalSearchParams } from 'expo-router';
import { client, onSessionExpired, request } from '../api';
import type { Tokens } from '../api/client';
import { queryClient } from '../queryClient';

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn';
type AuthResult = { user: { id: string; email: string; name: string; role: string }; tokens: Tokens };

type Session = {
  status: SessionStatus;
  signedIn: boolean;
  /** true khi phiên kết thúc vì hết hạn chứ không phải do người dùng đăng xuất. */
  expired: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Xóa phiên trên máy sau khi backend đã thu hồi (đổi mật khẩu, xóa tài khoản). */
  forget: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);
const deviceName = Platform.select({ ios: 'iPhone / iPad', android: 'Điện thoại Android', default: 'Trình duyệt web' });

export function SessionProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    let active = true;
    void client.hasSession().then((has) => { if (active) setStatus(has ? 'signedIn' : 'signedOut'); });
    const off = onSessionExpired(() => {
      queryClient.clear();
      setExpired(true);
      setStatus('signedOut');
    });
    return () => { active = false; off(); };
  }, []);

  const accept = useCallback(async ({ tokens }: AuthResult) => {
    // Không để dữ liệu của tài khoản trước hiện ra cho tài khoản mới.
    queryClient.clear();
    await client.setTokens({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
    setExpired(false);
    setStatus('signedIn');
  }, []);

  const forget = useCallback(async () => {
    await client.setTokens(null);
    queryClient.clear();
    setExpired(false);
    setStatus('signedOut');
  }, []);

  const value = useMemo<Session>(() => ({
    status,
    signedIn: status === 'signedIn',
    expired,
    signIn: async (email, password) => accept(await request<AuthResult>('/auth/login', { method: 'POST', auth: false, body: { email: email.trim(), password, deviceName } })),
    register: async (name, email, password) => accept(await request<AuthResult>('/auth/register', { method: 'POST', auth: false, body: { name: name.trim(), email: email.trim(), password, deviceName } })),
    signOut: async () => {
      const refreshToken = client.refreshToken();
      try {
        // Báo máy chủ thu hồi phiên; mất mạng vẫn phải đăng xuất được trên máy.
        if (refreshToken) await client.request('/auth/logout', { method: 'POST', body: { refreshToken }, timeoutMs: 5000 });
      } catch { /* phiên sẽ tự hết hạn trên máy chủ */ }
      await forget();
    },
    forget,
  }), [status, expired, accept, forget]);

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession phải nằm trong SessionProvider');
  return value;
}

/** Chạy thao tác nếu đã đăng nhập, nếu chưa thì mở trang đăng nhập rồi quay lại đúng trang này. */
export function useRequireSignIn() {
  const { signedIn } = useSession();
  const pathname = usePathname();
  const { id: _id, section: _section, ...params } = useGlobalSearchParams();
  void _id; void _section;
  const query = Object.entries(params).filter(([, value]) => typeof value === 'string' && value).map(([key, value]) => `${key}=${encodeURIComponent(value as string)}`).join('&');
  return useCallback((action: () => void) => {
    if (signedIn) action();
    else router.push({ pathname: '/auth/login', params: { next: query ? `${pathname}?${query}` : pathname } });
  }, [signedIn, pathname, query]);
}

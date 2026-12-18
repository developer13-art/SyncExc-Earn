import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  setTokens,
  clearTokens,
  loadTokens,
  setUnauthorizedHandler,
  getStoredRefreshToken,
} from './api';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  accountStatus: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  membershipTier: string;
  role: 'user' | 'advertiser' | 'admin';
  adminRole?: string;
  referralCode: string;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    acceptedTerms: true;
    referralCode?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    try {
      const res = await api.get('/api/users/profile');
      setUser(res.data.data as AuthUser);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));

    const init = async () => {
      const { accessToken, refreshToken } = loadTokens();
      if (!accessToken || !refreshToken) {
        setLoading(false);
        return;
      }
      await fetchUser();
      setLoading(false);
    };

    void init();
  }, [fetchUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post('/api/auth/login', { email, password });
    const data = res.data.data as {
      accessToken: string;
      refreshToken: string;
      user: AuthUser;
    };
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    setUser(data.user);
  }, []);

  const register = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      acceptedTerms: true;
      referralCode?: string;
    }) => {
      const res = await api.post('/api/auth/register', input);
      const data = res.data.data as {
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
      };
      setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      setUser(data.user);
    },
    []
  );

  const logout = useCallback(async () => {
    const refresh = getStoredRefreshToken();
    try {
      if (refresh) {
        await api.post('/api/auth/logout', { refreshToken: refresh });
      }
    } catch {
      // ignore
    }
    clearTokens();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    await fetchUser();
  }, [fetchUser]);

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, register, logout, refreshUser }),
    [user, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
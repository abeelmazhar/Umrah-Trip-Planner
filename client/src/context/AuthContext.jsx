import { useCallback, useEffect, useState } from 'react';
import { TOKEN_KEY } from '../api/apiConstants';
import useLoginUser from '../api/useLoginUser';
import useRegisterUser from '../api/useRegisterUser';
import useGetMe from '../api/useGetMe';
import i18n from '../i18n';
import { createContext, useContext, useMemo } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [loading, setLoading] = useState(session);
  const loginUser = useLoginUser();
  const registerUser = useRegisterUser();
  const me = useGetMe(session && !user);

  useEffect(() => {
    if (!me.data?.user) return;
    setUser(me.data.user);
    setLoading(false);
  }, [me.data]);

  useEffect(() => {
    if (!me.isError) return;
    localStorage.removeItem(TOKEN_KEY);
    setSession(false);
    setLoading(false);
  }, [me.isError]);

  const handleAuth = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setSession(true);
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await loginUser.mutateAsync({ email, password });
      const next = handleAuth(data);
      if (next.preferredLanguage && next.preferredLanguage !== i18n.language) {
        i18n.changeLanguage(next.preferredLanguage);
      }
      return next;
    },
    [handleAuth, loginUser]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerUser.mutateAsync(payload);
      return handleAuth(data);
    },
    [handleAuth, registerUser]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setSession(false);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, setUser, loading, login, register, logout }),
    [user, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

import { createContext, useContext, useEffect, useState } from 'react';
import { api, setApiToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/me')
      .then((res) => {
        if (active) {
          setUser(res.data?.data?.user || null);
        }
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: nextUser } = res.data.data;
    setApiToken(token);
    setUser(nextUser);
    return nextUser;
  }

  async function signup(name, email, password) {
    const res = await api.post('/auth/register', { name, email, password });
    const { token, user: nextUser } = res.data.data;
    setApiToken(token);
    setUser(nextUser);
    return nextUser;
  }

  async function bootstrapAdmin(name, email, password) {
    const res = await api.post('/auth/bootstrap-admin', { name, email, password });
    const { token, user: nextUser } = res.data.data;
    setApiToken(token);
    setUser(nextUser);
    return nextUser;
  }

  async function logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    }
    setApiToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, authReady, login, signup, bootstrapAdmin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

import { createContext, useContext, useState } from 'react';
import api from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  const login = async (mail, password) => {
    const res = await api.post('/login', { mail, password });
    const { access_token, user_id, mail: email } = res.data;
    localStorage.setItem('token', access_token);
    localStorage.setItem('user', JSON.stringify({ user_id, mail: email }));
    setToken(access_token);
    setUser({ user_id, mail: email });
    return res.data;
  };

  const signup = async (mail, password) => {
    const res = await api.post('/signup', { mail, password });
    const { access_token, user_id, mail: email } = res.data;
    localStorage.setItem('token', access_token);
    localStorage.setItem('user', JSON.stringify({ user_id, mail: email }));
    setToken(access_token);
    setUser({ user_id, mail: email });
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/logout');
    } catch { /* the login is dropped here either way */ }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  const isAuthenticated = !!token;

  return (
    <AuthContext.Provider value={{ user, token, login, signup, logout, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

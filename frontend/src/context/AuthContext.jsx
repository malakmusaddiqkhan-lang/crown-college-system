import React, { createContext, useContext, useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('ccs_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem('ccs_token');
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await axiosClient.get('/auth/me');
        if (res.data?.success) {
          setUser(res.data.user);
          localStorage.setItem('ccs_user', JSON.stringify(res.data.user));
        }
      } catch {
        localStorage.removeItem('ccs_token');
        localStorage.removeItem('ccs_user');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    verifySession();
  }, []);

  const login = async (username, password) => {
    const res = await axiosClient.post('/auth/login', { username, password });
    if (res.data?.success) {
      localStorage.setItem('ccs_token', res.data.token);
      localStorage.setItem('ccs_user', JSON.stringify(res.data.user));
      setUser(res.data.user);
    }
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('ccs_token');
    localStorage.removeItem('ccs_user');
    setUser(null);
  };

  const updateStoredUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('ccs_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateStoredUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
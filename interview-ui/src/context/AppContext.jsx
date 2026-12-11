import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiUrl } from '../services/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState({
    id: 'guest',
    name: 'Student',
    email: 'student@aspirex.local',
    role: 'candidate'
  });

  useEffect(() => {
    fetch(apiUrl('/api/auth/me'), { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data && data.user) {
          setUser({ ...data.user, role: 'candidate' });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <AppContext.Provider value={{ user, setUser }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext) || { user: { id: 'guest', name: 'Student', role: 'candidate' } };
}

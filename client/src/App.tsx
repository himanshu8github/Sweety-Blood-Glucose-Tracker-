import { useEffect, useState } from 'react';
import type { Profile } from '../../shared.ts';
import { api } from './api.ts';
import { Auth } from './components/Auth.tsx';
import { Dashboard } from './components/Dashboard.tsx';

export function App() {
  const [user, setUser] = useState<Profile | null | undefined>(undefined);

  useEffect(() => {
    api<Profile>('me')
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  if (user === undefined) {
    return (
      <div className="boot-screen" aria-busy="true">
        <div className="spinner" />
      </div>
    );
  }

  return user ? (
    <Dashboard user={user} onLogout={() => setUser(null)} />
  ) : (
    <Auth onLogin={setUser} />
  );
}

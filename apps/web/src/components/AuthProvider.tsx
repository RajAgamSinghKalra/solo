import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { onAuthChange } from '@/lib/auth';
import { getUserProfile } from '@/lib/user-profile';

/**
 * Top-level component that listens for Firebase auth state changes
 * and populates the Zustand store. Wraps all routes via <Outlet />.
 */
export const AuthProvider: React.FC = () => {
  const { setUser, setProfile, setLoading } = useAuthStore();

  useEffect(() => {
    const unsubscribe = onAuthChange(async (user) => {
      setUser(user);
      if (user) {
        try {
          const profile = await getUserProfile(user.uid);
          setProfile(profile);
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [setUser, setProfile, setLoading]);

  return <Outlet />;
};

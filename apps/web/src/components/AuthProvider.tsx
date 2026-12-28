import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { initializeAuthBridge, onAuthChange } from '@/lib/auth';
import { getUserProfile } from '@/lib/user-profile';
import {
  captureException,
  setObservabilityUser,
  trackAnalyticsEvent,
  trackPageView,
} from '@/lib/observability';

/**
 * Top-level component that listens for Firebase auth state changes
 * and populates the Zustand store. Wraps all routes via <Outlet />.
 */
export const AuthProvider: React.FC = () => {
  const { setUser, setProfile, setLoading } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    void initializeAuthBridge();
  }, []);

  useEffect(() => {
    trackPageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  useEffect(() => {
    let generation = 0;
    const unsubscribe = onAuthChange(async (user) => {
      const current = ++generation;
      setUser(user);
      setProfile(null);
      void setObservabilityUser(
        user
          ? {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
            }
          : null
      );

      if (user) {
        void trackAnalyticsEvent('login', {
          method: user.providerData[0]?.providerId ?? 'firebase',
        });

        try {
          const profile = await getUserProfile(user.uid);
          if (current !== generation) return;
          setProfile(profile);
        } catch (error) {
          if (current !== generation) return;
          setProfile(null);
          captureException(error, { source: 'auth.profile_load', level: 'warning' });
        }
      } else {
        setProfile(null);
        void trackAnalyticsEvent('logout');
      }

      setLoading(false);
    });

    return () => {
      generation += 1;
      unsubscribe();
    };
  }, [setUser, setProfile, setLoading]);

  return <Outlet />;
};

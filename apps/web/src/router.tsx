import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LoginPage } from '@/pages/LoginPage';
import { AuthGuard } from '@/components/AuthGuard';
import { AuthProvider } from '@/components/AuthProvider';

const AppLayout = React.lazy(() =>
  import('@/layouts/AppLayout').then((m) => ({ default: m.AppLayout }))
);
const ConsolePage = React.lazy(() =>
  import('@/pages/ConsolePage').then((m) => ({ default: m.ConsolePage }))
);
const StatsPage = React.lazy(() =>
  import('@/pages/StatsPage').then((m) => ({ default: m.StatsPage }))
);
const SettingsPage = React.lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const loading = <div role="status">Loading workspace...</div>;

export const router = createBrowserRouter([
  {
    element: <AuthProvider />,
    children: [
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        path: '/app',
        element: (
          <AuthGuard>
            <React.Suspense fallback={loading}>
              <AppLayout />
            </React.Suspense>
          </AuthGuard>
        ),
        children: [
          { index: true, element: <Navigate to="/app/quests" replace /> },
          {
            path: 'quests',
            element: (
              <React.Suspense fallback={loading}>
                <ConsolePage />
              </React.Suspense>
            ),
          },
          {
            path: 'stats',
            element: (
              <React.Suspense fallback={loading}>
                <StatsPage />
              </React.Suspense>
            ),
          },
          {
            path: 'settings',
            element: (
              <React.Suspense fallback={loading}>
                <SettingsPage />
              </React.Suspense>
            ),
          },
        ],
      },
      { path: '*', element: <Navigate to="/app" replace /> },
    ],
  },
]);

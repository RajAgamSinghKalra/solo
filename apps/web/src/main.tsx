import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
import { prepareFirebaseRuntimeForWeb } from './lib/firebase';
import { initObservability } from './lib/observability';
import './index.css';

async function bootstrap(): Promise<void> {
  document.documentElement.classList.add('dark');
  initObservability();

  try {
    await prepareFirebaseRuntimeForWeb();
  } catch (error) {
    console.error('[Solo Console] Firebase runtime initialization failed', error);
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Sentry.ErrorBoundary>
        <RouterProvider router={router} />
      </Sentry.ErrorBoundary>
    </React.StrictMode>
  );
}

void bootstrap();

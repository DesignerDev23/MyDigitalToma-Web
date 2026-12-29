import { createApi } from '@mdt/api';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createQueryClient } from './api/query-client';
import { App, createRouter } from './app';
import { config } from './config';
import { reportError } from './lib/monitoring';
import { Providers } from './providers';
import './styles.css';

window.addEventListener('unhandledrejection', (event) => reportError(event.reason));

async function start() {
  if (import.meta.env.DEV && config.mocks) {
    const { startMocks } = await import('./mocks/browser');
    await startMocks();
  }
  const api = createApi({ baseUrl: config.apiUrl, healthUrl: config.healthUrl });
  const queryClient = createQueryClient();
  const router = createRouter();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Providers api={api} queryClient={queryClient}>
        <App router={router} />
      </Providers>
    </StrictMode>,
  );
}

void start();

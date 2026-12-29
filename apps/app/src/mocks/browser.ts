import { setupWorker } from 'msw/browser';
import { createHandlers, createMockState } from './handlers';

export async function startMocks() {
  const worker = setupWorker(...createHandlers(createMockState({ persisted: true })));
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
}

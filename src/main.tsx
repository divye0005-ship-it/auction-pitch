import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { triggerGuardedChunkReload } from './lib/safeRuntime.ts';
import './index.css';

// Recover gracefully if Vite encounters a stale hashed asset after a fresh deploy
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  triggerGuardedChunkReload();
});

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OptionalAuth0Provider } from './components/Auth0Bridge';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <OptionalAuth0Provider>
        <App />
      </OptionalAuth0Provider>
    </ErrorBoundary>
  </StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/global.css';
import App from './App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.DEV) {
  // Dev-only handle for automated UI checks (never shipped in production builds).
  void import('./store/useNoesis').then(({ useNoesis }) => {
    (window as unknown as { __noesis: typeof useNoesis }).__noesis = useNoesis;
  });
}

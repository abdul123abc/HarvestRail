import { Buffer } from 'buffer';

const g = globalThis as Record<string, unknown>;
if (typeof g.Buffer === 'undefined') {
  g.Buffer = Buffer;
}
if (typeof g.global === 'undefined') {
  g.global = globalThis;
}

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import LandingPage from './components/LandingPage';
import './index.css';

const path = window.location.pathname.replace(/\/+$/, '') || '/';
createRoot(document.getElementById('root')!).render(
  path === '/app' ? <App /> : <LandingPage />
);

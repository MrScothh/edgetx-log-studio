import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'uplot/dist/uPlot.min.css';
import './styles.css';
import { App } from './app/App';
import iconUrl from './assets/icon.svg';
import { registerServiceWorker } from './app/pwa';

const fav = document.querySelector<HTMLLinkElement>('link[rel=icon]');
if (fav) fav.href = iconUrl;
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

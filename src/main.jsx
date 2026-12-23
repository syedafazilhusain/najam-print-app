import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Register Service Worker for installable mobile PWA support
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    navigator.serviceWorker.ready.then((r) => setTimeout(() => r.active?.postMessage({ keep: performance.getEntriesByType('resource').map((e) => e.name.split('#')[0]) }), 3000));
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__najamInstall = e;
  window.dispatchEvent(new Event('najam-install'));
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

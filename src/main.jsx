import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './estilos.css';
import App from './App.jsx';
import { iniciar } from './nucleo/almacen';

// Si salió una versión nueva mientras la app estaba abierta, se recarga una vez.
window.addEventListener('vite:preloadError', () => {
  if (Date.now() - Number(sessionStorage.getItem('recarga') || 0) < 60000) return;
  sessionStorage.setItem('recarga', Date.now());
  location.reload();
});

iniciar();
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');

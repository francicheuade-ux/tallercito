import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './cliente.css';
import Pagina from './Pagina.jsx';

// Página aparte de la app: no carga la base ni nada del taller.
createRoot(document.getElementById('root')).render(<StrictMode><Pagina clave={location.hash.slice(1)} /></StrictMode>);

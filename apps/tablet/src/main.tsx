import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@tabdeck/ui/fonts.css';
import '@tabdeck/ui/tokens.css';
import './app.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

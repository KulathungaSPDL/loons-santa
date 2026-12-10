import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// "Elegant Christmas" type: Playfair Display for headings, Inter for text (self-hosted variable fonts, every weight).
import '@fontsource-variable/playfair-display/wght.css';
import '@fontsource-variable/playfair-display/wght-italic.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './theme/global.css';
import App from './app/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

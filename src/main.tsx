import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { readConversionPreview } from './conversion/preview';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App preview={readConversionPreview(window)} />
  </StrictMode>,
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './ui/router.tsx';
import { applyFontSize, useFontSizeStore } from './state/fontSizeStore.ts';
import { applyTheme, useThemeStore } from './state/themeStore.ts';
import './index.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

applyFontSize(useFontSizeStore.getState().fontSize);
applyTheme(useThemeStore.getState().preference);

createRoot(rootEl).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

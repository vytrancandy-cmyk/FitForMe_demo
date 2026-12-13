import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './views/styles/index.css';
import App from './App';
import { AuthProvider } from './controllers/context/AuthContext';
import { UIProvider } from './controllers/context/UIContext';
import { DesignProvider } from './controllers/context/DesignContext';
import { LanguageProvider } from './i18n';

// A data router is required for useBlocker, which guards every exit from the design studio (FR-28).
// All screens are still declared with <Routes> inside <App />.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <LanguageProvider>
        <UIProvider>
          <AuthProvider>
            <DesignProvider>
              <App />
            </DesignProvider>
          </AuthProvider>
        </UIProvider>
      </LanguageProvider>
    ),
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

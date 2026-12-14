import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './presentation/views/styles/index.css';
import App from './presentation/App';
import { AuthProvider } from './presentation/model/AuthContext';
import { UIProvider } from './presentation/views/context/UIContext';
import { DesignProvider } from './presentation/model/DesignContext';
import { LanguageProvider } from './shared/i18n';
import { startOrderExpiryJob } from './server/business/jobs/orderExpiryJob';

// FR-60: the server's order expiry job. In the demo the "server" runs in this tab, so it starts here.
startOrderExpiryJob();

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

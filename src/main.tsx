import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="top-center"
          theme="dark"
          richColors
          toastOptions={{ style: { background: '#181B20', border: '1px solid rgba(255,255,255,.08)' } }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

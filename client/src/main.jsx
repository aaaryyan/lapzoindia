import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { SiteProvider, DEFAULT_SITE } from './lib/site.jsx';
import { DataProvider } from './lib/data.jsx';
import { HeadProvider } from './lib/head.jsx';
import './styles/main.css';

const readJson = (id) => { try { return JSON.parse(document.getElementById(id)?.textContent || 'null'); } catch { return null; } };
const site = readJson('__SITE__') || DEFAULT_SITE;
const data = readJson('__DATA__'); // present only on server-rendered pages

const tree = (
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <SiteProvider site={site}>
          <DataProvider data={data || {}}>
            <HeadProvider>
              <AuthProvider><CartProvider><App /></CartProvider></AuthProvider>
            </HeadProvider>
          </DataProvider>
        </SiteProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);

const rootEl = document.getElementById('root');
if (data) {
  hydrateRoot(rootEl, tree); // server-rendered page: attach to the existing HTML
  setTimeout(() => { Object.keys(data).forEach((k) => delete data[k]); }, 2000); // later visits fetch fresh data
} else {
  createRoot(rootEl).render(tree);
}

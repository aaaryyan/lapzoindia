import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { SiteProvider } from './lib/site.jsx';
import { DataProvider } from './lib/data.jsx';
import { HeadProvider, serializeHead } from './lib/head.jsx';

// Called by the Express server for every public page. Returns the page HTML and its <head> tags.
export function render(url, { data, site }) {
  const collector = [];
  const html = renderToString(
    <StaticRouter location={url}>
      <SiteProvider site={site}>
        <DataProvider data={data}>
          <HeadProvider collector={collector}>
            <AuthProvider><CartProvider><App /></CartProvider></AuthProvider>
          </HeadProvider>
        </DataProvider>
      </SiteProvider>
    </StaticRouter>,
  );
  return { html, headHtml: serializeHead(collector) };
}

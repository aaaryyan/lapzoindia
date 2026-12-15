import { createContext, useContext } from 'react';

// Public facts about the website (name, URL, optional contact details, Google Analytics ID).
// Server-rendered pages receive them from the server; no secrets ever pass through here.
export const DEFAULT_SITE = {
  name: 'Lapzo India', legalName: 'SPS Laptop Parts Pvt. Ltd.',
  url: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173',
  indexable: false, gaId: null, email: null, phone: null, streetAddress: null, postalCode: null, social: [],
};
const SiteCtx = createContext(DEFAULT_SITE);
export const SiteProvider = ({ site, children }) => <SiteCtx.Provider value={site}>{children}</SiteCtx.Provider>;
export const useSite = () => useContext(SiteCtx);

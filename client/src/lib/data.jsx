import { createContext } from 'react';

// Data the server already fetched for the first page (keyed by API path), so the browser does not ask again.
export const DataCtx = createContext(null);
export const DataProvider = ({ data, children }) => <DataCtx.Provider value={data}>{children}</DataCtx.Provider>;

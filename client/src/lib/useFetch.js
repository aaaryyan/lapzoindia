import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { DataCtx } from './data.jsx';

export function useFetch(path) {
  const preload = useContext(DataCtx);
  const seed = useRef(path && preload ? preload[path] : undefined); // server-rendered data for this exact request
  const [state, setState] = useState(() => (seed.current
    ? { data: seed.current, loading: false, error: null }
    : { data: null, loading: !!path, error: null }));
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    if (seed.current) { seed.current = undefined; if (preload) delete preload[path]; return undefined; } // first render used server data
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.get(path)
      .then((data) => live && setState({ data, loading: false, error: null }))
      .catch((error) => live && setState({ data: null, loading: false, error }));
    return () => { live = false; };
  }, [path, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

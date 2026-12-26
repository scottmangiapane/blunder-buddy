import { createContext, useContext, useEffect } from 'react';

export type Refresh = () => Promise<void>;

/** Tells the page what pulling it down does, or that it does nothing. */
export const PullContext = createContext<(refresh: Refresh | null) => void>(() => {});

/** Refreshes this when the page around it is pulled down. It has to stay the same function between renders. */
export function usePullToRefresh(refresh: Refresh) {
  const setRefresh = useContext(PullContext);
  useEffect(() => {
    setRefresh(refresh);
    return () => setRefresh(null);
  }, [refresh, setRefresh]);
}

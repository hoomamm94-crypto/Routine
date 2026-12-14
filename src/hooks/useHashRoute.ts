import { useCallback, useEffect, useState } from 'react';

export type Route = 'home' | 'settings' | 'history';

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h === 'settings' || h === 'history' ? h : 'home';
}

/** Tiny hash router. Uses browser history, so Android's back gesture returns to the dashboard. */
export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((r: Route) => {
    if (r === 'home') {
      if (window.location.hash && window.history.length > 1 && window.history.state?.routine) window.history.back();
      else window.location.hash = '';
    } else {
      window.history.pushState({ routine: true }, '', `#/${r}`);
      setRoute(r);
    }
    window.scrollTo(0, 0);
  }, []);
  return [route, go];
}

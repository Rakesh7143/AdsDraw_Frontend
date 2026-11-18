// Mounted once in the root layout: starts the timed interstitial manager and tells it
// which screen is open, so ads never interrupt a game. Renders nothing.
// No auto ads while nobody is signed in (e.g. reading Terms before signing up).
import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { setAutoAdBlocked, setAutoAdRoute, startAutoInterstitials, stopAutoInterstitials } from '@/utils/autoInterstitial';
import TokenStorage from '@/utils/token';

export default function AutoInterstitialController() {
  const pathname = usePathname();

  useEffect(() => {
    startAutoInterstitials();
    const offCleared = TokenStorage.onCleared(() => setAutoAdBlocked('signed out', true));
    return () => {
      offCleared();
      stopAutoInterstitials();
    };
  }, []);

  useEffect(() => {
    setAutoAdRoute(pathname);
    TokenStorage.hasRefreshToken().then((signedIn) => setAutoAdBlocked('signed out', !signedIn));
  }, [pathname]);

  return null;
}

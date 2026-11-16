// Mounted once in the root layout: starts the timed interstitial manager and tells it
// which screen is open, so ads never interrupt a game. Renders nothing.
import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { setAutoAdRoute, startAutoInterstitials, stopAutoInterstitials } from '@/utils/autoInterstitial';

export default function AutoInterstitialController() {
  const pathname = usePathname();

  useEffect(() => {
    startAutoInterstitials();
    return stopAutoInterstitials;
  }, []);

  useEffect(() => {
    setAutoAdRoute(pathname);
  }, [pathname]);

  return null;
}

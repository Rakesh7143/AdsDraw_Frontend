// Safe navigation helpers.
//
// goBack(): "back" only when there is a screen to go back to. A screen opened by a deep link
//   or after a reload has no history; plain router.back() then logs
//   "The action 'GO_BACK' was not handled by any navigator".
//
// resetToLogin(): signing out must remove EVERY screen, not just the top one. With
//   router.replace('/auth/login') the dashboard underneath stayed mounted and kept polling the
//   server without a login ("Prize pool fetch error: SESSION_EXPIRED" every 30 s).
//   A single React Navigation reset swaps the whole stack for the login screen in one step
//   (dismissAll() + replace() back-to-back can leave no screen mounted - a black screen).
import { router, type Href } from 'expo-router';

type Reset = (routeName: string) => void;
let resetStack: Reset | null = null;

/** Registered once by the root layout, which owns the navigation container. */
export function registerStackReset(fn: Reset) {
  resetStack = fn;
  return () => {
    if (resetStack === fn) resetStack = null;
  };
}

export function resetToLogin() {
  if (resetStack) {
    try {
      resetStack('auth/login');
      return;
    } catch {}
  }
  router.replace('/auth/login');
}

export function goBack(fallback: Href = '/dashboard') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

// AuthGuard: no screen except the public ones opens without a saved login.
// Screens can be reached by deep link (addrawapp://games) or a tab, so the launch screen's
// check isn't enough. The guard keeps track of whether someone is signed in, and while that
// isn't confirmed it covers any private screen with a plain background - so not even one
// frame of games, wallet etc. is visible - then sends the person to the login screen.
// The server still refuses every private request without a valid token.
import { CommonActions } from '@react-navigation/native';
import { useNavigationContainerRef, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Brand } from '@/constants/brand';
import { registerStackReset, resetToLogin } from '@/utils/navigation';
import TokenStorage from '@/utils/token';

// Screens anyone may open without logging in.
const PUBLIC = new Set([
  '/',
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/profile/privacy-policy',
  '/profile/terms',
  '/settings/about',
  '/settings/fair-play',
]);

export const isPublicPath = (path: string) => PUBLIC.has(path.replace(/\/+$/, '') || '/');

export default function AuthGuard() {
  const pathname = usePathname();
  // null = not checked yet, true = signed in, false = signed out
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const isPrivate = !!pathname && !isPublicPath(pathname);
  const navRef = useNavigationContainerRef();

  // Lets resetToLogin() replace the WHOLE screen stack with the login screen in one step,
  // so no screen is left running underneath after a logout.
  useEffect(
    () =>
      registerStackReset((name) => {
        if (!navRef.isReady()) throw new Error('navigation not ready');
        navRef.dispatch(CommonActions.reset({ index: 0, routes: [{ name }] }));
      }),
    [navRef],
  );

  // Keep the signed-in state current: logins, logouts and rejected sessions.
  useEffect(() => {
    const offSaved = TokenStorage.onSaved(() => setSignedIn(true));
    const offCleared = TokenStorage.onCleared(() => setSignedIn(false));
    return () => {
      offSaved();
      offCleared();
    };
  }, []);

  // Re-check the saved login on every screen change.
  useEffect(() => {
    let cancelled = false;
    TokenStorage.hasRefreshToken().then((ok) => {
      if (!cancelled) setSignedIn(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // Private screen + signed out -> login screen.
  useEffect(() => {
    if (isPrivate && signedIn === false) resetToLogin();
  }, [isPrivate, signedIn]);

  // Cover private screens until the login is confirmed.
  if (isPrivate && signedIn !== true) return <View style={styles.cover} pointerEvents="auto" />;
  return null;
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: Brand.bg, zIndex: 1000, elevation: 1000 },
});

// _layout.tsx
import { useEffect } from 'react';
import { Stack } from "expo-router";
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';

import AppLockGate from '@/components/AppLockGate';
import AuthGuard from '@/components/AuthGuard';
import AutoInterstitialController from '@/components/AutoInterstitialController';
import PresenceTracker from '@/components/PresenceTracker';
import UserTabBar from '@/components/UserTabBar';
import { Brand } from '@/constants/brand';
import { initMobileAds } from '@/utils/autoInterstitial';
import { installFriendlyFetch } from '@/utils/friendlyError';

// Before any screen makes a request: no raw network / server errors ever reach the user.
installFriendlyFetch();

// Dev-only noise: Expo's dev tools try to keep the screen awake and Android refuses
// when the app reloads in the background. Harmless, and absent in release builds.
LogBox.ignoreLogs(['Unable to activate keep awake']);

export default function RootLayout() {
  useEffect(() => {
    initMobileAds();
  }, []);
  return (
    <AppLockGate>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          // dark behind every screen so transitions never flash white
          contentStyle: { backgroundColor: Brand.bg },
          animation: 'fade_from_bottom',
        }}
      />
      <UserTabBar />
      {/* after the tab bar so its cover hides that too */}
      <AuthGuard />
      <AutoInterstitialController />
      <PresenceTracker />
    </AppLockGate>
  );
}

// _layout.tsx
import mobileAds from 'react-native-google-mobile-ads';
import { useEffect } from 'react';
import { Stack } from "expo-router";
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';

import AppLockGate from '@/components/AppLockGate';
import UserTabBar from '@/components/UserTabBar';
import { Brand } from '@/constants/brand';

// Dev-only noise: Expo's dev tools try to keep the screen awake and Android refuses
// when the app reloads in the background. Harmless, and absent in release builds.
LogBox.ignoreLogs(['Unable to activate keep awake']);

export default function RootLayout() {
  useEffect(() => {
    mobileAds().initialize();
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
    </AppLockGate>
  );
}

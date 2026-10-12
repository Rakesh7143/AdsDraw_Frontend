// _layout.tsx
import mobileAds from 'react-native-google-mobile-ads';
import { useEffect } from 'react';
import { Stack } from "expo-router";

export default function RootLayout() {
  useEffect(() => {
    mobileAds().initialize();
  }, []);
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}
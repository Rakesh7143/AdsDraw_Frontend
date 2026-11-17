// Optional fingerprint / face lock. When enabled in Settings, the app asks for
// biometrics on launch and when returning after LOCK_AFTER_MS in the background.
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { LogoImage } from '@/components/ui/AppLogo';
import { useAutoAdBlock } from '@/utils/autoInterstitial';

const KEY = 'app_lock_enabled';

// Loaded lazily: if the installed app was built before this native module was
// added, the app still runs and app lock simply reports "not available".
let LA: typeof import('expo-local-authentication') | null | undefined;
function biometrics() {
  if (LA === undefined) {
    try {
      LA = require('expo-local-authentication');
    } catch {
      LA = null;
    }
  }
  return LA;
}
const LOCK_AFTER_MS = 30_000;

export async function isAppLockEnabled() {
  try {
    return (await SecureStore.getItemAsync(KEY)) === '1';
  } catch {
    return false;
  }
}

/** Turn the lock on (after a successful biometric check) or off. Returns the new state. */
export async function setAppLock(enable: boolean): Promise<{ ok: boolean; message?: string }> {
  if (enable) {
    const LocalAuthentication = biometrics();
    if (!LocalAuthentication) return { ok: false, message: 'App lock needs the latest app build. Rebuild the app (npm run phone:build) and try again.' };
    const hasHw = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHw || !enrolled) return { ok: false, message: 'Set up a fingerprint, face or screen lock on your phone first.' };
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirm to enable app lock', fallbackLabel: 'Use phone PIN' });
    if (!r.success) return { ok: false, message: 'Verification cancelled.' };
  }
  try {
    if (enable) await SecureStore.setItemAsync(KEY, '1');
    else await SecureStore.deleteItemAsync(KEY);
  } catch {}
  return { ok: true };
}

export default function AppLockGate({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const backgroundAt = useRef<number | null>(null);
  // no auto ad on top of the lock screen; it shows after unlock if due
  useAutoAdBlock('app-lock', locked || checking);

  const unlock = useCallback(async () => {
    const LocalAuthentication = biometrics();
    if (!LocalAuthentication) {
      setLocked(false); // module unavailable in this build: never trap the user
      return;
    }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Roz Pick', fallbackLabel: 'Use phone PIN' });
    if (r.success) setLocked(false);
  }, []);

  useEffect(() => {
    (async () => {
      if (await isAppLockEnabled()) {
        setLocked(true);
        setChecking(false);
        unlock();
      } else setChecking(false);
    })();
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'background') backgroundAt.current = Date.now();
      if (state === 'active' && backgroundAt.current && Date.now() - backgroundAt.current > LOCK_AFTER_MS && (await isAppLockEnabled())) {
        setLocked(true);
        unlock();
      }
    });
    return () => sub.remove();
  }, [unlock]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked && !checking ? (
        <LinearGradient colors={['#5E72E4', '#825EE4']} style={StyleSheet.absoluteFill}>
          <View style={styles.center}>
            <LogoImage size={72} />
            <Text style={styles.title}>Roz Pick is locked</Text>
            <Text style={styles.sub}>Verify it’s you to continue</Text>
            <Pressable onPress={unlock} style={styles.btn}>
              <Ionicons name="finger-print" size={22} color="#5E72E4" />
              <Text style={styles.btnText}>Unlock</Text>
            </Pressable>
          </View>
        </LinearGradient>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 14 },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24, paddingHorizontal: 26, paddingVertical: 14, borderRadius: 14, backgroundColor: '#FFFFFF' },
  btnText: { color: '#5E72E4', fontWeight: '900', fontSize: 15 },
});

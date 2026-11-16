// Tells the server this user has the app open, which powers the admin "Live users" view.
//  - "open"       on launch and when the app returns from background
//  - "heartbeat"  every minute while the app is on screen
//  - "background" when the user leaves, so they drop out of "active now" right away
// Signed-out users are skipped. Failures are silent and never log anyone out.
// Renders nothing; mounted once in the root layout.
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { BASE_URL } from '@/constants/config';
import AuthService from '@/utils/auth';
import { deviceHeaders } from '@/utils/device';
import TokenStorage from '@/utils/token';

type PresenceEvent = 'open' | 'heartbeat' | 'background';

const HEARTBEAT_MS = 60_000;
/** Shorter trips away (a full-screen ad, the share sheet, a quick app switch) don't count as a new open. */
const NEW_OPEN_AFTER_MS = 30_000;

export default function PresenceTracker() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let backgroundAt: number | null = null;
    // the next successful ping should count as an "open" (e.g. the launch ping was
    // skipped because the user was still on the login screen)
    let openPending = true;

    const ping = async (event: PresenceEvent) => {
      try {
        // cheap local check first: no stored token = signed out, nothing to send
        if (!(await TokenStorage.getAccessToken())) {
          if (event === 'open') openPending = true;
          return;
        }
        const token = await AuthService.getValidAccessToken();
        if (!token) return;
        const sent: PresenceEvent = event === 'heartbeat' && openPending ? 'open' : event;
        const res = await fetch(`${BASE_URL}/api/presence/ping/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...deviceHeaders, Authorization: `Bearer ${token}` },
          body: JSON.stringify({ event: sent }),
        });
        if (res.ok && sent === 'open') openPending = false;
      } catch {
        // offline or server down: try again on the next beat
      }
    };

    const startHeartbeat = () => {
      if (!timer) timer = setInterval(() => ping('heartbeat'), HEARTBEAT_MS);
    };
    const stopHeartbeat = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    const onChange = (state: AppStateStatus) => {
      if (state === 'active') {
        const away = backgroundAt ? Date.now() - backgroundAt : Infinity;
        backgroundAt = null;
        if (away >= NEW_OPEN_AFTER_MS) openPending = true;
        ping(openPending ? 'open' : 'heartbeat');
        startHeartbeat();
      } else if (state === 'background') {
        if (backgroundAt === null) {
          backgroundAt = Date.now();
          stopHeartbeat();
          ping('background');
        }
      }
      // 'inactive' (iOS control centre, incoming call) is ignored: the app is still open
    };

    if (AppState.currentState === 'active') {
      ping('open');
      startHeartbeat();
    }
    const sub = AppState.addEventListener('change', onChange);
    return () => {
      sub.remove();
      stopHeartbeat();
    };
  }, []);

  return null;
}

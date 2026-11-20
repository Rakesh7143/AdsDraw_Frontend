// App-wide floating tab bar for the user app. Rendered once in the root layout and
// shown only on user screens (hidden on Profile, auth, admin and the launch screen).
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useT } from '@/i18n';
import { Href, router, usePathname } from 'expo-router';
import React from 'react';

import FloatingTabBar from '@/components/dashboard/FloatingTabBar';

/** Space screens should leave at the bottom so content isn't hidden behind the bar. */
export const TAB_BAR_SPACE = 120;

const SHOW_ON = ['/dashboard', '/draw', '/winners', '/wallet', '/referral', '/settings'];

export function isTabBarVisible(path: string) {
  if (path === '/games') return true; // the games hub only, never a running game
  return SHOW_ON.some((p) => path === p || path.startsWith(`${p}/`));
}

const icon = {
  home: (on: boolean) => <Feather name="home" size={20} color={on ? '#FFFFFF' : 'rgba(255,255,255,0.6)'} />,
  ads: () => <MaterialCommunityIcons name="play-circle-outline" size={22} color="rgba(255,255,255,0.6)" />,
  winners: (on: boolean) => <MaterialCommunityIcons name="trophy-outline" size={21} color={on ? '#FFFFFF' : 'rgba(255,255,255,0.6)'} />,
  profile: () => <Feather name="user" size={20} color="rgba(255,255,255,0.6)" />,
};

export default function UserTabBar() {
  const path = usePathname();
  const { t } = useT();
  if (!isTabBarVisible(path)) return null;

  const go = (to: Href) => router.navigate(to);
  const onHome = path === '/dashboard';
  const onWinners = path.startsWith('/winners');

  return (
    <FloatingTabBar
      left={[
        { key: 'home', label: t('tabs.home'), icon: icon.home(onHome), onPress: () => !onHome && go('/dashboard'), active: onHome },
        {
          key: 'ads',
          label: t('tabs.watchAds'),
          icon: icon.ads(),
          // the dashboard owns the rewarded-ad flow; a changing param asks it to start one
          onPress: () => go({ pathname: '/dashboard', params: { watch: String(Date.now()) } }),
        },
      ]}
      right={[
        { key: 'winners', label: t('tabs.winners'), icon: icon.winners(onWinners), onPress: () => !onWinners && go('/winners'), active: onWinners },
        { key: 'profile', label: t('tabs.profile'), icon: icon.profile(), onPress: () => go('/profile') },
      ]}
      onCenter={() => path !== '/draw' && go('/draw')}
      centerLabel={t('tabs.pick')}
    />
  );
}

// Bell with unread badge for the user dashboard header. Refreshes when the screen is focused
// and every minute while it stays open; tapping opens the inbox.
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import ApiService from '@/utils/api';

export default function NotificationBell({ color, style }: { color: string; style?: any }) {
  const [count, setCount] = useState(0);
  const shake = useRef(new Animated.Value(0)).current;
  const prev = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const r = await ApiService.get('/api/notifications/unread-count/');
      if (r.ok) setCount((await r.json()).unread_count || 0);
    } catch {
      /* the badge is optional */
    }
  }, []);

  useFocusEffect(useCallback(() => {
    refresh();
    const t = setInterval(refresh, 60_000);
    return () => clearInterval(t);
  }, [refresh]));

  // a little ring when new notifications arrive
  useEffect(() => {
    if (count > prev.current) {
      shake.setValue(0);
      Animated.timing(shake, { toValue: 1, duration: 700, easing: Easing.linear, useNativeDriver: true }).start();
    }
    prev.current = count;
  }, [count, shake]);

  const rotate = shake.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1], outputRange: ['0deg', '16deg', '-14deg', '10deg', '-8deg', '4deg', '0deg'] });

  return (
    <TouchableOpacity style={style} onPress={() => router.push('/notifications' as any)}
      accessibilityLabel={count ? `Notifications, ${count} unread` : 'Notifications'}>
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Feather name="bell" size={19} color={color} />
      </Animated.View>
      {count ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  badge: {
    position: 'absolute', top: 4, right: 3, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: '#F5365C', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#172B4D',
  },
  badgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
});

// app/index.tsx — branded launch screen shown while we check the saved login
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import AppBackground from "@/components/ui/AppBackground";
import AppLogo from "@/components/ui/AppLogo";
import { Brand } from "@/constants/brand";
import AuthService from "../utils/auth";
import ApiService from "../utils/api";
import { appVersion, getAppConfig, isOlderVersion } from "../utils/appConfig";
import { getLastConsole } from "../utils/consoleMode";

const STORE_URL = "https://play.google.com/store/apps/details?id=com.rakesh.rozona";

const MIN_SPLASH_MS = 1200; // long enough to see the logo, short enough not to annoy

export default function Index() {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;
  const [gate, setGate] = useState<null | { kind: "maintenance" | "update"; message?: string }>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => { setGate(null); setAttempt((a) => a + 1); }, []);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();

    (async () => {
      const started = Date.now();
      let target: "/dashboard" | "/auth/login" | "/admin" = "/auth/login";

      // 1) app config: forced update / maintenance (admins pass maintenance)
      const cfg = await getAppConfig(true);
      if (cfg && isOlderVersion(appVersion, cfg.min_app_version)) {
        setGate({ kind: "update" });
        return;
      }

      try {
        const token = await AuthService.getValidAccessToken();
        if (cfg?.maintenance?.enabled) {
          let admin = false;
          if (token) {
            try {
              const r = await ApiService.get("/api/auth/profile/");
              admin = !!(await r.json())?.user?.is_admin;
            } catch {}
          }
          if (!admin) {
            setGate({ kind: "maintenance", message: cfg.maintenance.message });
            return;
          }
        }
        // the admin screen re-checks the role with the server
        if (token) target = (await getLastConsole()) === "admin" ? "/admin" : "/dashboard";
      } catch (error) {
        console.log("Auth check error:", error);
      }
      const wait = MIN_SPLASH_MS - (Date.now() - started);
      setTimeout(() => router.replace(target), Math.max(0, wait));
    })();
  }, [fade, rise, attempt]);

  return (
    <AppBackground variant="hero">
      {gate ? (
        <View style={styles.center}>
          <View style={styles.gateIcon}>
            <Ionicons name={gate.kind === "update" ? "cloud-download-outline" : "construct-outline"} size={38} color="#5E72E4" />
          </View>
          <Text style={styles.gateTitle}>{gate.kind === "update" ? "Update required" : "We’ll be right back"}</Text>
          <Text style={styles.gateText}>
            {gate.kind === "update"
              ? "A newer version of Roz Pick is available with important security and fairness updates. Please update to continue."
              : gate.message || "Roz Pick is under maintenance. Please try again shortly."}
          </Text>
          <Pressable style={styles.gateBtn} onPress={gate.kind === "update" ? () => Linking.openURL(STORE_URL) : retry}>
            <Text style={styles.gateBtnText}>{gate.kind === "update" ? "Update now" : "Try again"}</Text>
          </Pressable>
        </View>
      ) : (
      <>
      <View style={styles.center}>
        <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }], alignItems: "center" }}>
          <AppLogo size={120} pulse wordmark="below" />
          <Text style={styles.tagline}>Watch · Pick · Win</Text>
        </Animated.View>
      </View>
      <Animated.View style={[styles.bottom, { opacity: fade }]}>
        <View style={styles.dots}>
          <LoadingDot delay={0} />
          <LoadingDot delay={160} />
          <LoadingDot delay={320} />
        </View>
      </Animated.View>
    </>
    )}
    </AppBackground>
  );
}

function LoadingDot({ delay }: { delay: number }) {
  const v = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 420, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.3, duration: 420, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return <Animated.View style={[styles.dot, { opacity: v, transform: [{ scale: v }] }]} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  tagline: { color: Brand.textSecondary, fontSize: 14, letterSpacing: 2, marginTop: 10, fontWeight: "600" },
  bottom: { position: "absolute", bottom: 70, left: 0, right: 0, alignItems: "center" },
  dots: { flexDirection: "row", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.primary },
  gateIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  gateTitle: { color: "#FFFFFF", fontSize: 24, fontWeight: "900", marginTop: 18 },
  gateText: { color: "rgba(255,255,255,0.9)", fontSize: 14.5, textAlign: "center", marginTop: 8, marginHorizontal: 32, lineHeight: 21 },
  gateBtn: { marginTop: 22, backgroundColor: "#FFFFFF", paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12 },
  gateBtnText: { color: "#5E72E4", fontWeight: "900", fontSize: 15 },
});

// components/legal/LegalDocument.tsx — renders a Privacy Policy / Terms JSON document.
// The text comes from constants/legal/*.json, a copy of CODE/app/legal_content/*.json
// (`npm run sync:legal`), the same files that power the public web pages on the website.
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import ScreenHeader, { HeaderChip } from '@/components/ui/ScreenHeader';
import { Brand, Card } from '@/constants/brand';
import { SUPPORT_EMAIL, WEBSITE_URL } from '@/constants/config';
import { getAppConfig } from '@/utils/appConfig';
import { goBack } from '@/utils/navigation';

import { useT } from '@/i18n';
type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type LegalBlock =
  | { type: 'p' | 'sub'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; rows: string[][] }
  | { type: 'note'; tone: 'info' | 'warn'; text: string }
  | { type: 'contact' };

export type LegalDoc = {
  slug: string;
  title: string;
  tagline: string;
  version: string;
  effective: string;
  intro: string;
  highlights?: { icon: string; title: string; text: string }[];
  sections: { id: string; title: string; blocks: LegalBlock[] }[];
};

type Info = { company: string; address: string; support_email: string; grievance_officer: string; website: string };

const DEFAULT_INFO: Info = {
  company: 'the Roz Pick team',
  address: '',
  support_email: SUPPORT_EMAIL,
  grievance_officer: 'Grievance Officer, Roz Pick',
  website: WEBSITE_URL,
};

const HIGHLIGHT_TINTS = [Brand.indigo, Brand.primary, Brand.violet, Brand.warning];

const webPath = (slug: string) => `${WEBSITE_URL}/${slug}/`;
export const openLegalWeb = (slug: 'privacy-policy' | 'terms' | 'delete-account') =>
  WebBrowser.openBrowserAsync(webPath(slug)).catch(() => Linking.openURL(webPath(slug)));

/** Replace {{placeholders}} and render **bold** spans. */
function Rich({ text, info, style }: { text: string; info: Info; style?: object }) {
  const filled = text.replace(/\{\{(\w+)\}\}/g, (_, k: keyof Info) => info[k] ?? '');
  const parts = filled.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <Text style={style}>
      {parts.map((p, i) =>
        p.startsWith('**') ? <Text key={i} style={styles.bold}>{p.slice(2, -2)}</Text> : p,
      )}
    </Text>
  );
}

export default function LegalDocument({ doc, icon }: { doc: LegalDoc; icon: IconName }) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const { t, lang } = useT();
  const [info, setInfo] = useState<Info>(DEFAULT_INFO);
  const [tocOpen, setTocOpen] = useState(true);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    getAppConfig().then((c) => {
      if (!c) return;
      setInfo({
        company: c.company?.name?.trim() || DEFAULT_INFO.company,
        address: c.company?.address?.trim() || '',
        support_email: c.support?.email?.trim() || DEFAULT_INFO.support_email,
        grievance_officer: c.company?.grievance_officer?.trim() || DEFAULT_INFO.grievance_officer,
        website: WEBSITE_URL,
      });
    }).catch(() => {});
  }, []);

  const jumpTo = useCallback((id: string) => {
    const y = offsets.current[id];
    if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
  }, []);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = e.nativeEvent.contentOffset.y > 700;
    setShowTop((prev) => (prev === next ? prev : next));
  }, []);

  const other = doc.slug === 'terms'
    ? { label: 'Privacy Policy', route: '/profile/privacy-policy' as const, icon: 'shield-checkmark-outline' as IconName }
    : { label: 'Terms & Conditions', route: '/profile/terms' as const, icon: 'document-text-outline' as IconName };

  const year = useMemo(() => new Date().getFullYear(), []);

  return (
    <AppBackground>
      <ScreenHeader
        title={doc.title}
        subtitle={t('legalui.effective', { date: doc.effective })}
        onBack={() => goBack('/')}
        right={<HeaderChip label={t('legalui.openWeb')} onPress={() => openLegalWeb(doc.slug as 'terms')} icon={<Ionicons name="globe-outline" size={20} color="#FFFFFF" />} />}
      />

      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={64}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── HERO ─────────────────────────────────────── */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}><Ionicons name={icon} size={28} color="#FFFFFF" /></View>
          <Text style={styles.heroTitle}>{doc.title}</Text>
          <Text style={styles.heroTag}>{doc.tagline}</Text>
          <View style={styles.chips}>
            <Chip icon="calendar-outline" text={doc.effective} />
            <Chip icon="git-branch-outline" text={t('legalui.version', { v: doc.version })} />
            <Chip icon="time-outline" text={t('legalui.sections', { n: doc.sections.length })} />
          </View>
        </View>

        {/* ─── KEY POINTS ───────────────────────────────── */}
        {doc.highlights?.length ? (
          <View style={styles.card}>
            <Text style={styles.kicker}>{t('legalui.glance')}</Text>
            <View style={styles.hlGrid}>
              {doc.highlights.map((h, i) => {
                const tint = HIGHLIGHT_TINTS[i % HIGHLIGHT_TINTS.length];
                return (
                  <View key={h.title} style={styles.hl}>
                    <View style={[styles.hlIcon, { backgroundColor: tint + '1F' }]}>
                      <Ionicons name={h.icon as IconName} size={18} color={tint} />
                    </View>
                    <Text style={styles.hlTitle}>{h.title}</Text>
                    <Rich text={h.text} info={info} style={styles.hlText} />
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {lang !== 'en' ? (
          <View style={[styles.note, styles.noteInfo, { marginBottom: 14 }]}>
            <Ionicons name="language-outline" size={20} color={Brand.indigo} style={{ marginTop: 1 }} />
            <Text style={styles.noteText}>{t('legalui.englishNote')}</Text>
          </View>
        ) : null}

        {/* ─── INTRO ────────────────────────────────────── */}
        <View style={styles.card}>
          <Rich text={doc.intro} info={info} style={styles.intro} />
        </View>

        {/* ─── CONTENTS ─────────────────────────────────── */}
        <View style={styles.card}>
          <Pressable style={styles.tocHead} onPress={() => setTocOpen((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: tocOpen }}>
            <Text style={styles.kicker}>{t('legalui.contents')}</Text>
            <Ionicons name={tocOpen ? 'chevron-up' : 'chevron-down'} size={18} color={Card.muted} />
          </Pressable>
          {tocOpen && doc.sections.map((s, i) => (
            <Pressable
              key={s.id}
              onPress={() => jumpTo(s.id)}
              style={({ pressed }) => [styles.tocRow, i === doc.sections.length - 1 && { borderBottomWidth: 0 }, pressed && { backgroundColor: Card.bgSoft }]}
              accessibilityRole="link"
            >
              <Text style={styles.tocNum}>{i + 1}</Text>
              <Text style={styles.tocText}>{s.title}</Text>
              <Ionicons name="chevron-forward" size={16} color={Card.muted} />
            </Pressable>
          ))}
        </View>

        {/* ─── SECTIONS ─────────────────────────────────── */}
        {doc.sections.map((s, i) => (
          <View key={s.id} style={styles.card} onLayout={(e) => { offsets.current[s.id] = e.nativeEvent.layout.y; }}>
            <View style={styles.secHead}>
              <View style={styles.secNum}><Text style={styles.secNumText}>{i + 1}</Text></View>
              <Text style={styles.secTitle}>{s.title}</Text>
            </View>
            {s.blocks.map((b, j) => <Block key={j} block={b} info={info} />)}
          </View>
        ))}

        {/* ─── FOOTER ───────────────────────────────────── */}
        <View style={styles.card}>
          <FooterLink icon={other.icon} label={other.label} onPress={() => router.push(other.route)} />
          <FooterLink icon="trash-outline" label={t('legalui.howDelete')} onPress={() => openLegalWeb('delete-account')} />
          <FooterLink icon="globe-outline" label={t('legalui.readWeb')} onPress={() => openLegalWeb(doc.slug as 'terms')} last />
        </View>
        <Text style={styles.copy}>© {year} {info.company}. All rights reserved.</Text>
      </ScrollView>

      {showTop ? (
        <Pressable
          style={[styles.toTop, { bottom: insets.bottom + 20 }]}
          onPress={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
          accessibilityLabel={t('legalui.backTop')}
        >
          <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
        </Pressable>
      ) : null}
    </AppBackground>
  );
}

function Block({ block: b, info }: { block: LegalBlock; info: Info }) {
  switch (b.type) {
    case 'p':
      return <Rich text={b.text} info={info} style={styles.body} />;
    case 'sub':
      return <Text style={styles.sub}>{b.text}</Text>;
    case 'list':
      return (
        <View style={{ marginBottom: 8 }}>
          {b.items.map((it, i) => (
            <View key={i} style={styles.li}>
              <View style={styles.dot} />
              <Rich text={it} info={info} style={styles.liText} />
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View style={styles.table}>
          {b.rows.map(([k, v], i) => (
            <View key={i} style={[styles.tRow, i > 0 && styles.tRowLine]}>
              <Text style={styles.tKey}>{k}</Text>
              <Rich text={v} info={info} style={styles.tVal} />
            </View>
          ))}
        </View>
      );
    case 'note': {
      const warn = b.tone === 'warn';
      return (
        <View style={[styles.note, warn ? styles.noteWarn : styles.noteInfo]}>
          <Ionicons name={warn ? 'warning-outline' : 'information-circle-outline'} size={20} color={warn ? '#D97706' : Brand.indigo} style={{ marginTop: 1 }} />
          <Rich text={b.text} info={info} style={styles.noteText} />
        </View>
      );
    }
    case 'contact':
      return <ContactCard info={info} />;
    default:
      return null;
  }
}

function ContactCard({ info }: { info: Info }) {
  const { t } = useT();
  const mail = (subject: string) => Linking.openURL(`mailto:${info.support_email}?subject=${encodeURIComponent(subject)}`);
  return (
    <View style={styles.contact}>
      <ContactRow icon="mail-outline" tint={Brand.indigo} label={t('profile.email')} value={info.support_email} onPress={() => mail('Roz Pick: privacy / terms question')} />
      <ContactRow icon="person-circle-outline" tint={Brand.primary} label={t('legalui.grievance')} value={info.grievance_officer} sub={info.support_email} onPress={() => mail('Grievance')} />
      <ContactRow icon="business-outline" tint={Brand.violet} label={t('legalui.operatedBy')} value={info.company} sub={info.address || undefined} />
      <ContactRow icon="globe-outline" tint={Brand.info} label={t('about.website')} value={info.website.replace(/^https?:\/\//, '')} onPress={() => Linking.openURL(info.website)} last />
    </View>
  );
}

function ContactRow({ icon, tint, label, value, sub, onPress, last }: {
  icon: IconName; tint: string; label: string; value: string; sub?: string; onPress?: () => void; last?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.cRow, !last && styles.cRowLine, pressed && { opacity: 0.6 }]}>
      <View style={[styles.cIcon, { backgroundColor: tint + '1F' }]}><Ionicons name={icon} size={18} color={tint} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.cLabel}>{label}</Text>
        <Text style={[styles.cValue, onPress && { color: Brand.indigo }]} selectable>{value}</Text>
        {sub ? <Text style={styles.cSub} selectable>{sub}</Text> : null}
      </View>
      {onPress ? <Ionicons name="open-outline" size={16} color={Card.muted} /> : null}
    </Pressable>
  );
}

function FooterLink({ icon, label, onPress, last }: { icon: IconName; label: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.fRow, !last && styles.cRowLine, pressed && { opacity: 0.6 }]} accessibilityRole="link">
      <Ionicons name={icon} size={20} color={Brand.indigo} />
      <Text style={styles.fText}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={Card.muted} />
    </Pressable>
  );
}

function Chip({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.chip}>
      <Ionicons name={icon} size={13} color="#FFFFFF" />
      <Text style={styles.chipText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '700', color: Card.title },

  hero: { paddingTop: 6, paddingBottom: 20, alignItems: 'flex-start' },
  heroIcon: {
    width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', marginBottom: 14,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  heroTag: { color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 22, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
  },
  chipText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },

  card: { backgroundColor: Card.bg, borderRadius: Card.radius, padding: 18, marginBottom: 14, ...Card.shadow },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', color: Card.muted },

  hlGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12, rowGap: 10 },
  hl: { width: '48.5%', backgroundColor: Card.bgSoft, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: Card.border },
  hlIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  hlTitle: { fontSize: 14, fontWeight: '800', color: Card.title, marginBottom: 3 },
  hlText: { fontSize: 12.5, lineHeight: 18, color: Card.text },

  intro: { fontSize: 15, lineHeight: 24, color: Card.text },

  tocHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 },
  tocRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 4, borderRadius: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Card.divider,
  },
  tocNum: { width: 22, fontSize: 14, fontWeight: '800', color: Brand.indigo, textAlign: 'center' },
  tocText: { flex: 1, fontSize: 14.5, color: Card.title, fontWeight: '500' },

  secHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  secNum: { width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(94,114,228,0.12)', alignItems: 'center', justifyContent: 'center' },
  secNumText: { color: Brand.indigo, fontWeight: '800', fontSize: 15 },
  secTitle: { flex: 1, fontSize: 18.5, fontWeight: '800', color: Card.title, letterSpacing: -0.2 },

  body: { fontSize: 15, lineHeight: 24, color: Card.text, marginBottom: 10 },
  sub: { fontSize: 15.5, fontWeight: '800', color: Card.title, marginTop: 6, marginBottom: 8 },
  li: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, paddingRight: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Brand.primary, marginTop: 9, marginRight: 11 },
  liText: { flex: 1, fontSize: 15, lineHeight: 23, color: Card.text },

  table: { borderWidth: 1, borderColor: Card.border, borderRadius: 14, overflow: 'hidden', marginBottom: 12 },
  tRow: { paddingVertical: 12, paddingHorizontal: 14, backgroundColor: Card.bg },
  tRowLine: { borderTopWidth: 1, borderTopColor: Card.divider },
  tKey: { fontSize: 13, fontWeight: '800', color: Brand.indigo, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  tVal: { fontSize: 14.5, lineHeight: 22, color: Card.text },

  note: { flexDirection: 'row', gap: 10, borderRadius: 12, padding: 14, marginVertical: 6, borderLeftWidth: 4 },
  noteInfo: { backgroundColor: 'rgba(94,114,228,0.08)', borderLeftColor: Brand.indigo },
  noteWarn: { backgroundColor: 'rgba(245,158,11,0.10)', borderLeftColor: '#F59E0B' },
  noteText: { flex: 1, fontSize: 14.5, lineHeight: 22, color: Card.text },

  contact: { borderWidth: 1, borderColor: Card.border, borderRadius: 14, marginTop: 6, overflow: 'hidden' },
  cRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  cRowLine: { borderBottomWidth: 1, borderBottomColor: Card.divider },
  cIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cLabel: { fontSize: 11.5, fontWeight: '800', color: Card.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  cValue: { fontSize: 15, fontWeight: '600', color: Card.title, marginTop: 1 },
  cSub: { fontSize: 13, color: Card.text, marginTop: 1 },

  fRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  fText: { flex: 1, fontSize: 15, fontWeight: '600', color: Card.title },
  copy: { textAlign: 'center', color: 'rgba(255,255,255,0.75)', fontSize: 12.5, marginTop: 4 },

  toTop: {
    position: 'absolute', right: 18, width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: Brand.indigo, ...Card.shadow,
  },
});

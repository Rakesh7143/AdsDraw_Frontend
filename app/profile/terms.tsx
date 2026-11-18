// app/terms.tsx
import { Feather, Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SUPPORT_EMAIL, WEBSITE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import { goBack } from '@/utils/navigation';

// ─── DESIGN TOKENS (reuse your existing ones) ──────────────
const T = {
  bg: "#172B4D",
  bgCard: '#F7FAFC',
  glass: '#FFFFFF',
  glassBorder: '#E9ECEF',
  green: '#2DCE89',
  greenGlow: '#5BE3A8',
  purple: '#5E72E4',
  orange: '#F59E0B',
  red: '#F5365C',
  white: '#172B4D',
  textSec: '#525F7F',
  textMuted: '#8898AA',
  divider: '#EEF1F6',
};

export default function TermsScreen() {
  return (
    <AppBackground>
    <View style={styles.container}>
      {/* ─── HEADER ───────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => goBack('/')}>
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Terms &amp; Conditions</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── BRAND / META ──────────────────────────────── */}
        <View style={styles.brandBox}>
          <Text style={styles.brand}>Roz Pick</Text>
          <Text style={styles.meta}>Effective Date: July 27, 2026  •  Version 1.0</Text>
        </View>

        {/* ─── INTRO ──────────────────────────────────────── */}
        <Text style={styles.intro}>
          These Terms &amp; Conditions ("Terms") govern your access to and use of the Roz Pick mobile application and related services (the "Service"), operated under the domain adsdraw.in. By creating an account or using the Service, you agree to be bound by these Terms. If you do not agree, please do not use the Service.
        </Text>

        {/* ─── TABLE OF CONTENTS ─────────────────────────── */}
        <View style={styles.tocCard}>
          <Text style={styles.tocTitle}>Contents</Text>
          <View style={styles.tocGrid}>
            {tocItems.map((item, idx) => (
              <TouchableOpacity key={idx} style={styles.tocItem} onPress={() => {}}>
                <Text style={styles.tocLink}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ─── SECTIONS ───────────────────────────────────── */}
        <Section number="1" title="Eligibility">
          <Text style={styles.bodyText}>
            You must be at least 18 years of age and legally capable of entering into a binding agreement under the laws of your jurisdiction to use the Service. By using Roz Pick, you represent and warrant that you meet these requirements. We reserve the right to request proof of age or identity at any time and to suspend or terminate accounts that do not meet this requirement.
          </Text>
        </Section>

        <Section number="2" title="Account Registration">
          <Text style={styles.bodyText}>
            To use the Service, you must register an account by providing accurate and complete information, including a valid email address. You are responsible for maintaining the confidentiality of your login credentials and for all activity that occurs under your account. You agree to notify us promptly of any unauthorized use of your account.
          </Text>
          <Text style={styles.bodyText}>
            We reserve the right to limit the number of accounts associated with a single device, email address, phone number, or household, and to use technical measures such as device fingerprinting to detect and prevent duplicate or fraudulent account creation.
          </Text>
        </Section>

        <Section number="3" title="How the Service Works">
          <Text style={styles.bodyText}>
            Roz Pick allows registered users to view rewarded advertisements in exchange for the opportunity to select a daily number. Each day, a winning number is determined and announced. Users whose selected number matches the announced winning number may receive a monetary reward credited to their in-app wallet, subject to the terms of this Agreement.
          </Text>
          <View style={styles.callout}>
            <Text style={styles.calloutText}>
              The number of advertisements required, daily selection limits, and any bonus or extra-chance mechanics (such as spin-wheel rewards) may be adjusted by us from time to time and are displayed within the Service.
            </Text>
          </View>
          <Text style={styles.bodyText}>
            The daily winning number is determined using a process disclosed within the Service. We do not guarantee that any user will win, and the outcome for any given day depends on this process, which is outside any individual user's control.
          </Text>
        </Section>

        <Section number="4" title="Wallet, Prizes, and Withdrawals">
          <Text style={styles.bodyText}>
            Prize amounts, referral bonuses, and other credits are recorded in your in-app wallet. To withdraw funds, you must provide accurate payment information (such as a UPI ID) and meet any applicable minimum withdrawal threshold displayed within the Service.
          </Text>
          <BulletList items={[
            'Withdrawal requests are subject to manual or automated review and approval before funds are disbursed.',
            'We reserve the right to request additional verification before processing a withdrawal, including proof of identity or payment ownership.',
            'We reserve the right to delay, withhold, or reverse credits or withdrawals in cases of suspected fraud, abuse, technical error, or violation of these Terms.',
            'Wallet balances do not accrue interest and have no cash value except as redeemable through the Service\'s withdrawal process.',
          ]} />
        </Section>

        <Section number="5" title="Referral Program">
          <Text style={styles.bodyText}>
            Roz Pick may offer bonuses for referring new users, subject to the terms displayed within the Service at the time of referral. We reserve the right to modify, suspend, or discontinue the referral program, or to void referral bonuses obtained through fraudulent means (including self-referral, fake accounts, or automated signups), at our sole discretion.
          </Text>
        </Section>

        <Section number="6" title="Prohibited Conduct">
          <Text style={styles.bodyText}>You agree not to:</Text>
          <BulletList items={[
            'Create multiple accounts to circumvent daily limits, referral restrictions, or device-based fraud controls;',
            'Use bots, scripts, emulators, or other automated means to interact with the Service, including to simulate advertisement views;',
            'Attempt to reverse-engineer, tamper with, or manipulate the process used to determine winning numbers;',
            'Provide false, misleading, or fraudulent information, including payment details;',
            'Use the Service for any unlawful purpose or in violation of any applicable law or regulation.',
          ]} />
          <Text style={styles.bodyText}>
            Violation of this Section may result in suspension or termination of your account, forfeiture of wallet balance, and, where applicable, referral to law enforcement.
          </Text>
        </Section>

        <Section number="7" title="Advertising">
          <Text style={styles.bodyText}>
            The Service displays advertisements through Google AdMob and other advertising partners. Your interaction with these advertisements is subject to the applicable advertiser's and ad network's own terms and privacy practices. We are not responsible for the content of third-party advertisements.
          </Text>
        </Section>

        <Section number="8" title="Intellectual Property">
          <Text style={styles.bodyText}>
            The Service, including its name, logo, design, and underlying software, is the property of Roz Pick and its licensors. You may not copy, modify, distribute, or create derivative works based on the Service without our prior written consent.
          </Text>
        </Section>

        <Section number="9" title="Disclaimers">
          <View style={styles.warnCallout}>
            <Text style={styles.warnCalloutText}>
              <Text style={{ fontWeight: '700' }}>The Service is provided "as is" and "as available," without warranties of any kind, whether express or implied,</Text> including but not limited to warranties of merchantability, fitness for a particular purpose, or non-infringement. We do not warrant that the Service will be uninterrupted, error-free, or free of harmful components.
            </Text>
          </View>
        </Section>

        <Section number="10" title="Limitation of Liability">
          <Text style={styles.bodyText}>
            To the maximum extent permitted by applicable law, Roz Pick and its officers, employees, and affiliates shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits, revenue, data, or goodwill, arising out of or in connection with your use of the Service, even if advised of the possibility of such damages. Our total liability for any claim arising from these Terms or the Service shall not exceed the amount, if any, actually credited to your wallet and unpaid at the time the claim arose.
          </Text>
        </Section>

        <Section number="11" title="Suspension and Termination">
          <Text style={styles.bodyText}>
            We reserve the right to suspend or terminate your account, with or without notice, for any violation of these Terms, suspected fraud, or at our sole discretion. Upon termination for cause, any unclaimed or unwithdrawn wallet balance may be forfeited, except where prohibited by applicable law.
          </Text>
        </Section>

        <Section number="12" title="Changes to the Service and These Terms">
          <Text style={styles.bodyText}>
            We may modify, suspend, or discontinue any part of the Service at any time. We may also revise these Terms from time to time; material changes will be reflected by an updated "Effective Date" above. Your continued use of the Service after changes are posted constitutes acceptance of the revised Terms.
          </Text>
        </Section>

        <Section number="13" title="Governing Law">
          <Text style={styles.bodyText}>
            These Terms shall be governed by and construed in accordance with the laws of India, without regard to its conflict of law principles. Any disputes arising under these Terms shall be subject to the exclusive jurisdiction of the courts located in India.
          </Text>
        </Section>

        <Section number="14" title="Contact Us">
          <Text style={styles.bodyText}>
            If you have questions about these Terms, please contact us using the details below:
          </Text>
          <View style={styles.contactCard}>
            <View style={styles.contactRow}>
              <Text style={styles.contactLabel}>Email:</Text>
              <Text style={styles.contactValue}>{SUPPORT_EMAIL}</Text>
            </View>
            <View style={styles.contactRow}>
              <Text style={styles.contactLabel}>Website:</Text>
              <Text style={styles.contactValue}>{WEBSITE_URL}</Text>
            </View>
          </View>
        </Section>

        <Text style={styles.footer}>© 2026 Roz Pick. All rights reserved.</Text>
      </ScrollView>
    </View>
    </AppBackground>
  );
}

// ─── REUSABLE COMPONENTS ──────────────────────────────────────

function Section({ number, title, children }: { number: string; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionNum}>{number}.</Text>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.subSection}>
      <Text style={styles.subTitle}>{title}</Text>
      {children}
    </View>
  );
}

function TwoColTable({ rows }: { rows: [string, string][] }) {
  return (
    <View style={styles.table}>
      {rows.map(([label, value], idx) => (
        <View key={idx} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
          <Text style={[styles.tableCell, styles.tableLabel]}>{label}</Text>
          <Text style={[styles.tableCell, styles.tableValue]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <View style={styles.bulletList}>
      {items.map((item, idx) => (
        <View key={idx} style={styles.bulletItem}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── CONTENT DATA ──────────────────────────────────────────────

const tocItems = [
  '1. Eligibility',
  '2. Account Registration',
  '3. How the Service Works',
  '4. Wallet, Prizes, and Withdrawals',
  '5. Referral Program',
  '6. Prohibited Conduct',
  '7. Advertising',
  '8. Intellectual Property',
  '9. Disclaimers',
  '10. Limitation of Liability',
  '11. Suspension and Termination',
  '12. Changes to the Service and These Terms',
  '13. Governing Law',
  '14. Contact Us',
];

// ─── STYLES ──────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 52,
    paddingBottom: 16,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 14,
    marginBottom: 40,
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 32,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
  },
  brandBox: {
    marginBottom: 24,
  },
  brand: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: T.green,
    marginBottom: 6,
  },
  meta: {
    fontSize: 13,
    color: T.textMuted,
  },
  intro: {
    fontSize: 15.5,
    lineHeight: 24,
    color: T.textSec,
    marginBottom: 28,
  },
  tocCard: {
    backgroundColor: T.bgCard,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 16,
    padding: 18,
    marginBottom: 32,
  },
  tocTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: T.textMuted,
    marginBottom: 12,
  },
  tocGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tocItem: {
    width: '48%',
    paddingVertical: 4,
  },
  tocLink: {
    fontSize: 14,
    color: T.textSec,
  },
  section: {
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 12,
  },
  sectionNum: {
    fontSize: 18,
    fontWeight: '800',
    color: T.green,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: T.white,
  },
  subSection: {
    marginTop: 12,
    marginBottom: 8,
  },
  subTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: T.white,
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 15,
    lineHeight: 24,
    color: T.textSec,
    marginBottom: 8,
  },
  table: {
    borderWidth: 1,
    borderColor: T.divider,
    borderRadius: 12,
    overflow: 'hidden',
    marginVertical: 10,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: T.divider,
  },
  tableRowEven: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
  },
  tableCell: {
    fontSize: 14,
    color: T.textSec,
    flex: 1,
  },
  tableLabel: {
    fontWeight: '700',
    color: T.white,
    flex: 0.4,
  },
  tableValue: {
    flex: 0.6,
  },
  bulletList: {
    marginLeft: 4,
    marginVertical: 6,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
    paddingRight: 8,
  },
  bulletDot: {
    fontSize: 16,
    color: T.green,
    marginRight: 10,
    lineHeight: 24,
  },
  bulletText: {
    fontSize: 15,
    lineHeight: 24,
    color: T.textSec,
    flex: 1,
  },
  callout: {
    backgroundColor: 'rgba(139,92,246,0.10)',
    borderLeftWidth: 4,
    borderLeftColor: T.purple,
    padding: 14,
    borderRadius: 10,
    marginVertical: 12,
  },
  calloutText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: T.textSec,
  },
  warnCallout: {
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderLeftWidth: 4,
    borderLeftColor: T.orange,
    padding: 14,
    borderRadius: 10,
    marginVertical: 12,
  },
  warnCalloutText: {
    fontSize: 14.5,
    lineHeight: 22,
    color: T.textSec,
  },
  contactCard: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 16,
    padding: 18,
    marginTop: 10,
  },
  contactRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  contactLabel: {
    fontWeight: '700',
    color: T.white,
    width: 80,
  },
  contactValue: {
    color: T.textSec,
    flex: 1,
  },
  footer: {
    textAlign: 'center',
    color: T.textMuted,
    fontSize: 13,
    marginTop: 32,
    marginBottom: 16,
  },
});


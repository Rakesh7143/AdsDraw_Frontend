// app/privacy-policy.tsx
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
  red: '#F5365C',
  white: '#172B4D',
  textSec: '#525F7F',
  textMuted: '#8898AA',
  divider: '#EEF1F6',
};

export default function PrivacyPolicyScreen() {
  return (
    <AppBackground>
    <View style={styles.container}>
      {/* ─── HEADER ───────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => goBack('/')}>
          <Feather name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy Policy</Text>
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
          This Privacy Policy explains how Roz Pick ("Roz Pick," "we," "us," or "our") collects, uses, discloses, and safeguards information when you use our mobile application and related services (collectively, the "Service"). By accessing or using the Service, you acknowledge that you have read, understood, and agree to the practices described in this Policy.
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
        <Section number="1" title="Scope and Acceptance">
          <Text style={styles.bodyText}>
            This Policy applies to all users of the Roz Pick mobile application, available for Android and iOS, and any associated websites operated under the domain adsdraw.in. It does not apply to third-party websites, products, or services that may be linked to or accessible from within the Service, which are governed by their own privacy policies.
          </Text>
        </Section>

        <Section number="2" title="Information We Collect">
          <SubSection title="2.1 Information You Provide Directly">
            <TwoColTable
              rows={[
                ['Account & Identity', 'First and last name, username, email address, phone number, password (stored in hashed form only), profile picture'],
                ['Financial & Payout', 'UPI ID, UPI QR/scanner image, withdrawal requests, payment proof documents (screenshots, receipts)'],
                ['Referral Program', 'Your referral code, referrals made, referral bonus earned, referring user (if applicable)'],
                ['Support Communications', 'Email address and message content submitted through in-app customer support'],
              ]}
            />
          </SubSection>
          <SubSection title="2.2 Information Collected Automatically">
            <TwoColTable
              rows={[
                ['Device & Technical Data', 'Device fingerprint, device model, operating system version, app version, IP address'],
                ['Usage & Gameplay Data', 'Daily number selections, participation history, streaks, win/loss records, wallet balance and transaction history'],
                ['Advertising Data', 'Ad impressions, completions, and engagement timestamps collected via Google AdMob'],
                ['Diagnostic Data', 'Crash logs, error reports, and performance metrics'],
              ]}
            />
          </SubSection>
          <View style={styles.callout}>
            <Text style={styles.calloutText}>
              <Text style={{ fontWeight: '700' }}>Note on financial data: </Text>
              Roz Pick collects UPI identifiers solely to facilitate the transfer of winnings and referral bonuses to your chosen account. We do not collect, store, or have access to your bank account number, card details, or UPI PIN.
            </Text>
          </View>
        </Section>

        <Section number="3" title="How We Use Information">
          <Text style={styles.bodyText}>We process the information described above for the following purposes:</Text>
          <BulletList
            items={[
              'To create, authenticate, and administer your Roz Pick account;',
              'To operate core Service functionality, including daily number selection, wallet management, and the referral program;',
              'To process, verify, and disburse withdrawal requests;',
              'To detect, investigate, and prevent fraud, duplicate account creation, and abuse of the Service, including through device fingerprinting;',
              'To send transactional communications, including one-time passwords (OTPs), password reset instructions, and winner notifications;',
              'To respond to and resolve customer support inquiries;',
              'To deliver and measure advertising through Google AdMob;',
              'To maintain, secure, and improve the performance and reliability of the Service;',
              'To comply with applicable legal, regulatory, and law enforcement requirements.',
            ]}
          />
        </Section>

        <Section number="4" title="Legal Basis for Processing">
          <Text style={styles.bodyText}>Where applicable law requires a legal basis for processing personal data, we rely on the following:</Text>
          <BulletList
            items={[
              <Text key="4-1">
                <Text style={styles.bulletBold}>Performance of a contract</Text> — to provide the Service you have requested, including account creation and wallet transactions;
              </Text>,
              <Text key="4-2">
                <Text style={styles.bulletBold}>Legitimate interests</Text> — to prevent fraud, secure the Service, and improve functionality;
              </Text>,
              <Text key="4-3">
                <Text style={styles.bulletBold}>Consent</Text> — where you have expressly agreed to specific processing activities, such as marketing communications, which you may withdraw at any time;
              </Text>,
              <Text key="4-4">
                <Text style={styles.bulletBold}>Legal obligation</Text> — where processing is necessary to comply with applicable law.
              </Text>,
            ]}
          />
        </Section>

        <Section number="5" title="Third-Party Service Providers">
          <Text style={styles.bodyText}>We engage the following categories of third-party providers to operate the Service. Each operates under its own privacy policy, which we encourage you to review:</Text>
          <TwoColTable
            rows={[
              ['Google AdMob', 'Delivery and measurement of in-app rewarded advertisements'],
              ['Amazon Web Services (AWS)', 'Cloud hosting and database infrastructure for account and transaction data'],
              ['Email service providers', 'Delivery of OTPs, password resets, and support correspondence'],
            ]}
          />
          <Text style={[styles.bodyText, { marginTop: 12 }]}>
            We do not sell your personal information to third parties for their own marketing purposes.
          </Text>
        </Section>

        <Section number="6" title="Data Storage, Transfer, and Security">
          <Text style={styles.bodyText}>
            Your information is stored on servers hosted via Amazon Web Services. All data transmitted between the Roz Pick application and our servers is encrypted in transit using industry-standard TLS/HTTPS protocols. Passwords are stored using one-way cryptographic hashing and are never retained in plain text.
          </Text>
          <Text style={styles.bodyText}>
            While we implement commercially reasonable technical and organizational safeguards to protect your information, no method of electronic transmission or storage is completely secure. We cannot guarantee absolute security and encourage you to take independent precautions, such as using a strong, unique password.
          </Text>
        </Section>

        <Section number="7" title="Data Retention">
          <Text style={styles.bodyText}>
            We retain personal information for as long as your account remains active or as necessary to fulfill the purposes described in this Policy, including satisfying legal, accounting, or reporting obligations. Following a verified deletion request, we will remove or anonymize your personal data within a reasonable period, except where retention is required to resolve disputes, enforce our agreements, or comply with law (for example, records relating to completed financial transactions).
          </Text>
        </Section>

        <Section number="8" title="Your Rights and Choices">
          <Text style={styles.bodyText}>Depending on your jurisdiction, you may have the right to:</Text>
          <BulletList
            items={[
              <Text key="8-1">
                <Text style={styles.bulletBold}>Access</Text> the personal information we hold about you;
              </Text>,
              <Text key="8-2">
                <Text style={styles.bulletBold}>Correct</Text> inaccurate or incomplete information via your in-app profile settings;
              </Text>,
              <Text key="8-3">
                <Text style={styles.bulletBold}>Request deletion</Text> of your account and associated personal data;
              </Text>,
              <Text key="8-4">
                <Text style={styles.bulletBold}>Withdraw consent</Text> for optional processing activities at any time;
              </Text>,
              <Text key="8-5">
                <Text style={styles.bulletBold}>Object to or restrict</Text> certain processing of your information.
              </Text>,
            ]}
          />
          <Text style={styles.bodyText}>
            To exercise any of these rights, please contact us using the details in Section 12. We will respond to verified requests within a reasonable timeframe and in accordance with applicable law.
          </Text>
        </Section>

        <Section number="9" title="Children's Privacy">
          <Text style={styles.bodyText}>
            The Service is not directed to, and is not intended for use by, individuals under the age of 18. We do not knowingly collect personal information from minors. If we become aware that we have inadvertently collected personal data from a child under 18, we will take prompt steps to delete such information. If you believe a minor has provided us with personal information, please contact us immediately.
          </Text>
        </Section>

        <Section number="10" title="Age and Eligibility Requirements">
          <Text style={styles.bodyText}>
            By using Roz Pick, you represent and warrant that you are at least 18 years of age and legally capable of entering into a binding agreement under the laws of your jurisdiction of residence.
          </Text>
        </Section>

        <Section number="11" title="Changes to This Policy">
          <Text style={styles.bodyText}>
            We may revise this Privacy Policy from time to time to reflect changes in our practices, technology, legal requirements, or other factors. The "Effective Date" at the top of this Policy indicates when it was last revised. We encourage you to review this Policy periodically. Continued use of the Service following the posting of changes constitutes your acceptance of the revised Policy.
          </Text>
        </Section>

        <Section number="12" title="Contact Us">
          <Text style={styles.bodyText}>
            If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please reach out using the details below:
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

// items can be plain strings OR React nodes (e.g. <Text> with nested bold spans)
function BulletList({ items }: { items: React.ReactNode[] }) {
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
  '1. Scope and Acceptance',
  '2. Information We Collect',
  '3. How We Use Information',
  '4. Legal Basis for Processing',
  '5. Third-Party Service Providers',
  '6. Data Storage, Transfer, and Security',
  '7. Data Retention',
  '8. Your Rights and Choices',
  "9. Children's Privacy",
  '10. Age and Eligibility Requirements',
  '11. Changes to This Policy',
  '12. Contact Us',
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
  bulletBold: {
    fontWeight: '700',
    color: T.white,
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
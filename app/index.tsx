// app/index.tsx
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  LayoutAnimation,
  UIManager,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import Colors from "../constants/colors"; // adjust path if needed

const { width } = Dimensions.get("window");

// Enable LayoutAnimation on Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function HomeScreen() {
  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // FAQ accordion state
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenFaq(openFaq === index ? null : index);
  };

  const faqs = [
    {
      question: "Is AdDraw really 100% free?",
      answer:
        "Yes! Completely free. No deposits required. No hidden charges. We're funded by advertisers, so all benefits go to you.",
    },
    {
      question: "How are daily winning numbers generated?",
      answer:
        "Our winning numbers come from real public data. Monday-Friday: Sensex closing (last 2 digits). Saturday: IPL/T20 last over. Sunday: Bitcoin price (last 2 digits). Everything is verifiable!",
    },
    {
      question: "How do I withdraw my winnings?",
      answer:
        "Go to Wallet → Click Withdraw → Enter your UPI ID → Confirm. Money reaches your account instantly. Minimum withdrawal is ₹299.",
    },
    {
      question: "Can I play multiple times per day?",
      answer:
        "Standard: 1 pick per day. Build a daily streak and unlock up to 5 picks daily. Premium members get 3 picks daily from day 1.",
    },
    {
      question: "How does the referral program work?",
      answer:
        "Share your unique code. When a friend signs up and plays their first ad, you both get ₹5! Earn unlimited referral rewards.",
    },
    {
      question: "Is my data safe?",
      answer:
        "100% safe. Bank-level encryption. We use Supabase (trusted by Fortune 500 companies). Your UPI details are never stored—Razorpay handles all payments securely.",
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Section */}
      <LinearGradient
        colors={["#F8FAFC", "#EDE9FE", "#F5F3FF"]}
        style={styles.heroGradient}
      >
        <View style={styles.heroContent}>
          {/* Logo Badge */}
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>🎯 AdDraw</Text>
          </View>

          <Text style={styles.heading}>
            Watch. Pick.{" "}
            <Text style={styles.highlight}>Win.</Text>
          </Text>

          <Text style={styles.subHeading}>
            India's First Free Daily Number Prediction Platform
          </Text>

          <Text style={styles.description}>
            Watch a 30‑second ad, pick your lucky number, and win real money daily. No deposit required.
          </Text>

          {/* CTA Buttons */}
          <View style={styles.buttonRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/auth/register")}
              style={styles.primaryBtn}
            >
              <LinearGradient
                colors={[Colors.primary, "#8B5CF6"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryGradient}
              >
                <Text style={styles.primaryText}>Get Started</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push("/auth/login")}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryText}>Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* How It Works */}
      <Animated.View
        style={[
          styles.sectionContainer,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        <Text style={styles.sectionTitle}>How It Works</Text>
        <View style={styles.stepsRow}>
          <StepCard emoji="📺" title="Watch Ad" desc="Watch a short sponsored ad daily." />
          <StepCard emoji="🎯" title="Pick Number" desc="Select your lucky number." />
          <StepCard emoji="🏆" title="Win Rewards" desc="Match the winning number and earn real cash." />
        </View>
      </Animated.View>

      {/* Features */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Why Players Love AdDraw</Text>
        <View style={styles.featuresGrid}>
          <FeatureCard
            icon="⚡"
            title="Super Fast"
            description="30-second ad watch. Instant submission. Same-day results. Everything you need in 2 minutes."
          />
          <FeatureCard
            icon="💰"
            title="Real Money"
            description="Win and withdraw directly to your UPI. Minimum ₹299. No waiting, no hassle, instant payouts."
          />
          <FeatureCard
            icon="🔒"
            title="100% Transparent"
            description="Results from real-world data: Sensex, Bitcoin, IPL scores. Verify any result instantly."
          />
          <FeatureCard
            icon="🔥"
            title="Daily Streaks"
            description="Play daily and unlock bonus picks, rewards, and exclusive benefits. Build your winning streak."
          />
          <FeatureCard
            icon="📱"
            title="Mobile Optimized"
            description="Perfect on any Indian device. Lightning-fast loading. Play anywhere, anytime."
          />
          <FeatureCard
            icon="👥"
            title="Community Driven"
            description="Compete on leaderboards. Earn referral rewards. Join thousands winning daily."
          />
        </View>
      </View>

      {/* Testimonials */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Winners Trust AdDraw</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.testimonialRow}>
            <TestimonialCard
              initials="RK"
              name="Rajesh Kumar"
              location="Mumbai • Verified Winner"
              quote="I won ₹2,500 in just 2 weeks! Super easy to use. The payouts are instant—money in my UPI account within minutes."
            />
            <TestimonialCard
              initials="AP"
              name="Anjali Patel"
              location="Ahmedabad • Verified Winner"
              quote="Love that it's completely free and transparent. The daily streak system keeps me engaged. Won ₹850 last week!"
            />
            <TestimonialCard
              initials="PS"
              name="Priya Singh"
              location="Delhi • Verified Winner"
              quote="Best thing? Results are based on real data (Sensex, Bitcoin). Super transparent. Won ₹1,200 and withdrew immediately!"
            />
          </View>
        </ScrollView>
      </View>

      {/* Trust Badges */}
      <View style={styles.trustContainer}>
        <TrustBadge icon="✅" text="100% Free" />
        <TrustBadge icon="💳" text="UPI Payouts" />
        <TrustBadge icon="🔍" text="Transparent" />
        <TrustBadge icon="🚫" text="No Deposit" />
      </View>

      {/* FAQ */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Questions? We Have Answers</Text>
        {faqs.map((faq, index) => (
          <View key={index} style={styles.faqItem}>
            <TouchableOpacity
              style={styles.faqQuestion}
              onPress={() => toggleFaq(index)}
              activeOpacity={0.7}
            >
              <Text style={styles.faqQuestionText}>{faq.question}</Text>
              <Text style={styles.faqToggle}>
                {openFaq === index ? "−" : "+"}
              </Text>
            </TouchableOpacity>
            {openFaq === index && (
              <View style={styles.faqAnswer}>
                <Text style={styles.faqAnswerText}>{faq.answer}</Text>
              </View>
            )}
          </View>
        ))}
      </View>

      {/* Final CTA */}
      <View style={styles.finalCta}>
        <LinearGradient
          colors={[Colors.primary, "#5A52D5"]}
          style={styles.ctaGradient}
        >
          <Text style={styles.ctaTitle}>Ready to Start Winning?</Text>
          <Text style={styles.ctaSubtitle}>
            Join thousands of Indians earning real money daily. It's free, instant, and addictive.
          </Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push("/auth/register")}
          >
            <LinearGradient
              colors={["#FBBF24", "#F59E0B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaButton}
            >
              <Text style={styles.ctaButtonText}>Create Free Account</Text>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// Reusable Step Card
function StepCard({ emoji, title, desc }) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepEmojiContainer}>
        <Text style={styles.stepEmoji}>{emoji}</Text>
      </View>
      <Text style={styles.stepTitle}>{title}</Text>
      <Text style={styles.stepDesc}>{desc}</Text>
    </View>
  );
}

// Reusable Feature Card
function FeatureCard({ icon, title, description }) {
  return (
    <View style={styles.featureCard}>
      <Text style={styles.featureIcon}>{icon}</Text>
      <Text style={styles.featureTitle}>{title}</Text>
      <Text style={styles.featureDesc}>{description}</Text>
    </View>
  );
}

// Trust Badge
function TrustBadge({ icon, text }) {
  return (
    <View style={styles.trustBadge}>
      <Text style={styles.trustIcon}>{icon}</Text>
      <Text style={styles.trustText}>{text}</Text>
    </View>
  );
}

// Testimonial Card
function TestimonialCard({ initials, name, location, quote }) {
  return (
    <View style={styles.testimonialCard}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
      <Text style={styles.testimonialQuote}>"{quote}"</Text>
      <Text style={styles.testimonialName}>{name}</Text>
      <Text style={styles.testimonialLocation}>{location}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background || "#F8FAFC",
  },
  contentContainer: {
    paddingBottom: 20,
  },
  // Hero
  heroGradient: {
    paddingTop: Platform.OS === "ios" ? 100 : 80,
    paddingBottom: 40,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    alignItems: "center",
  },
  heroContent: {
    paddingHorizontal: 24,
    alignItems: "center",
  },
  logoBadge: {
    backgroundColor: "rgba(108,99,255,0.1)",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 50,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(108,99,255,0.2)",
  },
  logoText: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.primary,
  },
  heading: {
    fontSize: 42,
    fontWeight: "900",
    color: Colors.textDark || "#1E293B",
    textAlign: "center",
    lineHeight: 50,
    letterSpacing: -1,
  },
  highlight: {
    color: "#FBBF24",
  },
  subHeading: {
    fontSize: 16,
    textAlign: "center",
    marginTop: 16,
    color: Colors.primary,
    fontWeight: "600",
    opacity: 0.8,
  },
  description: {
    textAlign: "center",
    marginTop: 16,
    color: Colors.textSecondary || "#64748B",
    lineHeight: 24,
    paddingHorizontal: 20,
    fontSize: 15,
  },
  buttonRow: {
    flexDirection: "row",
    marginTop: 32,
    gap: 12,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  primaryBtn: {
    borderRadius: 50,
    overflow: "hidden",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  primaryGradient: {
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 50,
  },
  primaryText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    letterSpacing: 0.5,
  },
  secondaryBtn: {
    borderWidth: 2,
    borderColor: Colors.primary,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  secondaryText: {
    color: Colors.primary,
    fontWeight: "700",
    fontSize: 16,
  },
  // Sections
  sectionContainer: {
    marginTop: 40,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: Colors.textDark || "#1E293B",
    marginBottom: 20,
    textAlign: "center",
  },
  // Steps
  stepsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  stepCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    width: width > 600 ? "30%" : "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
    alignItems: "center",
    marginBottom: 12,
  },
  stepEmojiContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F5F3FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  stepEmoji: {
    fontSize: 30,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textDark || "#1E293B",
    marginTop: 4,
  },
  stepDesc: {
    marginTop: 8,
    color: Colors.textSecondary || "#64748B",
    textAlign: "center",
    fontSize: 14,
  },
  // Features
  featuresGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center",
  },
  featureCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    width: width > 600 ? "30%" : "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 12,
  },
  featureIcon: {
    fontSize: 32,
    marginBottom: 10,
  },
  featureTitle: {
    fontWeight: "700",
    fontSize: 18,
    color: Colors.textDark || "#1E293B",
  },
  featureDesc: {
    marginTop: 8,
    color: Colors.textSecondary || "#64748B",
    fontSize: 14,
    lineHeight: 20,
  },
  // Testimonials
  testimonialRow: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 12,
  },
  testimonialCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    width: 260,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 4,
    marginRight: 12,
    alignItems: "center",
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  avatarText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 20,
  },
  testimonialQuote: {
    fontSize: 13,
    color: Colors.textSecondary || "#64748B",
    fontStyle: "italic",
    textAlign: "center",
    marginBottom: 10,
    lineHeight: 18,
  },
  testimonialName: {
    fontWeight: "700",
    color: Colors.textDark || "#1E293B",
    fontSize: 15,
  },
  testimonialLocation: {
    fontSize: 12,
    color: Colors.textMuted || "#94A3B8",
    marginTop: 4,
  },
  // Trust badges
  trustContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    marginTop: 30,
    paddingHorizontal: 20,
  },
  trustBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  trustIcon: {
    fontSize: 16,
    marginRight: 6,
  },
  trustText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textDark || "#1E293B",
  },
  // FAQ
  faqItem: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  faqQuestion: {
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  faqQuestionText: {
    fontWeight: "700",
    fontSize: 15,
    color: Colors.textDark || "#1E293B",
    flex: 1,
  },
  faqToggle: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.primary,
    marginLeft: 10,
  },
  faqAnswer: {
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  faqAnswerText: {
    fontSize: 14,
    color: Colors.textSecondary || "#64748B",
    lineHeight: 20,
  },
  // CTA
  finalCta: {
    marginTop: 40,
    marginHorizontal: 20,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  ctaGradient: {
    padding: 30,
    alignItems: "center",
  },
  ctaTitle: {
    color: "#fff",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 8,
    textAlign: "center",
  },
  ctaSubtitle: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 16,
    marginBottom: 24,
    textAlign: "center",
  },
  ctaButton: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 50,
  },
  ctaButtonText: {
    fontWeight: "800",
    color: Colors.textDark || "#1E293B",
    fontSize: 16,
  },
});
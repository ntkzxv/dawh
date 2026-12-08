"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useMotionValueEvent, useScroll, useTransform, useSpring } from "framer-motion";
import { getDawhLogo } from "@/config/brand";
import { useTheme } from "@/context/ThemeContext";
import { useAppLanguage, setAppLanguage } from "@/utils/language";
import { LANDING_TRANSLATIONS } from "./translations";
import { ArrowRight, TrendingUp, Zap, Plus, Minus, ShieldCheck, Globe, Clock, Menu, X, Check, Activity, Moon, Sun, Database, Box, FileText, Building2, Lock, CreditCard } from "lucide-react";

// --- Custom Social SVG Icons for Brand Authenticity ---
function InstagramIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TikTokIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.12V9.42a6.28 6.28 0 0 0-.86-.06A6.33 6.33 0 0 0 3 15.69a6.34 6.34 0 0 0 1082 4.48 6.27 6.27 0 0 0 1.94-4.5V8.84a8.21 8.21 0 0 0 4.83 1.55v-3.7z" />
    </svg>
  );
}

function XIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function YouTubeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function LinkedInIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

// Reusable animated container for section cards that fades in cleanly once
function ScrollFadeCard({
  children,
  className = "",
  style = {},
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  exitScale?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      style={style}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function InteractiveLandingBackground({ isDark }: { isDark: boolean }) {
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const spotlight = spotlightRef.current;
    if (!spotlight) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = {
      x: window.innerWidth * 0.5,
      y: window.innerHeight * 0.35,
      currentX: window.innerWidth * 0.5,
      currentY: window.innerHeight * 0.35,
      active: false,
    };
    let frame = 0;

    const update = () => {
      pointer.currentX += (pointer.x - pointer.currentX) * 0.075;
      pointer.currentY += (pointer.y - pointer.currentY) * 0.075;
      spotlight.style.transform = `translate3d(${pointer.currentX}px, ${pointer.currentY}px, 0) translate(-50%, -50%)`;

      const dx = Math.abs(pointer.x - pointer.currentX);
      const dy = Math.abs(pointer.y - pointer.currentY);
      if (!prefersReducedMotion.matches && (dx > 0.25 || dy > 0.25)) {
        frame = window.requestAnimationFrame(update);
      } else {
        frame = 0;
      }
    };

    const schedule = () => {
      if (prefersReducedMotion.matches) {
        spotlight.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%)`;
        return;
      }
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!pointer.active) {
        pointer.active = true;
        spotlight.style.opacity = "1";
      }
      schedule();
    };

    const handlePointerLeave = () => {
      pointer.active = false;
      spotlight.style.opacity = "0";
    };

    spotlight.style.transform = `translate3d(${pointer.currentX}px, ${pointer.currentY}px, 0) translate(-50%, -50%)`;

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    window.addEventListener("blur", handlePointerLeave);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Ambient top-left soft aura */}
      <div
        className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full blur-3xl transition-colors duration-700"
        style={{
          background: isDark
            ? "radial-gradient(circle, rgba(255, 255, 255, 0.055) 0%, rgba(255, 255, 255, 0.015) 45%, transparent 72%)"
            : "radial-gradient(circle, rgba(15, 23, 42, 0.045) 0%, rgba(15, 23, 42, 0.015) 45%, transparent 72%)",
        }}
      />
      {/* Ambient bottom-right soft aura */}
      <div
        className="absolute -right-32 -bottom-40 h-[560px] w-[560px] rounded-full blur-3xl transition-colors duration-700"
        style={{
          background: isDark
            ? "radial-gradient(circle, rgba(226, 232, 240, 0.045) 0%, rgba(255, 255, 255, 0.012) 45%, transparent 72%)"
            : "radial-gradient(circle, rgba(51, 65, 85, 0.04) 0%, rgba(15, 23, 42, 0.012) 45%, transparent 72%)",
        }}
      />
      {/* Interactive pointer-following spotlight aura */}
      <div
        ref={spotlightRef}
        className="fixed top-0 left-0 h-[620px] w-[620px] rounded-full opacity-0 blur-3xl will-change-transform transition-opacity duration-500"
        style={{
          background: isDark
            ? "radial-gradient(circle, rgba(255, 255, 255, 0.085) 0%, rgba(226, 232, 240, 0.035) 36%, transparent 70%)"
            : "radial-gradient(circle, rgba(15, 23, 42, 0.065) 0%, rgba(71, 85, 105, 0.025) 38%, transparent 70%)",
        }}
      />
    </div>
  );
}

// --- Main Landing Page Component ---
export default function DawhLandingPage() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const appLang = useAppLanguage();
  const isThai = appLang === "TH";
  const t = LANDING_TRANSLATIONS[appLang] || LANDING_TRANSLATIONS.TH;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeAnalyticsTab, setActiveAnalyticsTab] = useState<"warehouse" | "datacenter" | "audit">("warehouse");
  const [analyticsSlideDirection, setAnalyticsSlideDirection] = useState(1);
  const analyticsRef = useRef<HTMLElement>(null);
  const [activeFaq, setActiveFaq] = useState<number | null>(0);
  const { scrollY } = useScroll();
  const { scrollYProgress: analyticsProgress } = useScroll({
    target: analyticsRef,
    offset: ["start start", "end end"],
  });
  const analyticsTabs = ["warehouse", "datacenter", "audit"] as const;
  const activeAnalyticsIndex = useRef(0);

  useMotionValueEvent(analyticsProgress, "change", (progress) => {
    const nextIndex = Math.min(analyticsTabs.length - 1, Math.round(progress * (analyticsTabs.length - 1)));
    if (nextIndex === activeAnalyticsIndex.current) return;
    setAnalyticsSlideDirection(nextIndex > activeAnalyticsIndex.current ? 1 : -1);
    activeAnalyticsIndex.current = nextIndex;
    setActiveAnalyticsTab(analyticsTabs[nextIndex]);
  });

  // Physics-based spring smoothing to turn chunky scroll steps into silky momentum
  const smoothScrollY = useSpring(scrollY, {
    stiffness: 110,
    damping: 24,
    mass: 0.6,
  });

  // Topbar spread/collapse: At scroll = 0 (ไม่กาง/ปกติ), when scroll > 1 (กางออกด้านข้าง เพิ่มระยะห่างจาก Island)
  const topbarSpread = useTransform(smoothScrollY, [0, 60], [0, 1]);
  const topbarMaxWidth = useTransform(topbarSpread, [0, 1], ["1280px", "1536px"]);
  const logoX = useTransform(topbarSpread, [0, 1], [0, -32]);
  const actionsX = useTransform(topbarSpread, [0, 1], [0, 32]);

  // Scroll-driven collision animations: Disappear completely BEFORE reaching the floating island
  // 1. Line 1 (Enterprise Operations): Finishes horizontal straight line wipe completely before reaching island (done at scrollY: 65px)
  const line1Progress = useTransform(smoothScrollY, [10, 65], [0, 100]);
  const line1Y = useTransform(line1Progress, [0, 100], [0, -20]);
  const line1Clip = useTransform(line1Progress, (val) => `inset(0% 0% ${val}% 0%)`);

  // 2. Line 2 (Simplified Control): Follows immediately and finishes wiping completely before reaching island (done at scrollY: 105px)
  const line2Progress = useTransform(smoothScrollY, [30, 105], [0, 100]);
  const line2Y = useTransform(line2Progress, [0, 100], [0, -20]);
  const line2Clip = useTransform(line2Progress, (val) => `inset(0% 0% ${val}% 0%)`);

  // 3. CTA Buttons (Start Free Trial & Create Free Account):
  // Synchronized fast zoom out + horizontal clip wipe + slide up exit
  const btnScale = useTransform(smoothScrollY, [15, 75, 120], [1, 0.7, 0.7]);
  const btnProgress = useTransform(smoothScrollY, [35, 115], [0, 100]);
  const btnY = useTransform(btnProgress, [0, 100], [0, -20]);
  const btnClip = useTransform(btnProgress, (val) => (val <= 0 ? "none" : `inset(0% -40px ${val}% -40px)`));

  const ctaPointerEvents = useTransform(smoothScrollY, (val) => (val >= 115 ? "none" : "auto"));

  return (
    <div className={`relative isolate w-full min-h-screen overflow-x-clip font-sans transition-colors duration-300 ${
      isDark ? "bg-[#2C2C2C] text-white selection:bg-white/25 selection:text-white" : "bg-[#F8FAFC] text-slate-900 selection:bg-[#222222] selection:text-white"
    }`}>
      <InteractiveLandingBackground isDark={isDark} />
      <div className="relative z-10">

      {/* ========================================================= */}
      {/* 1. TRANSPARENT TOPBAR WITH SEPARATE ISLANDS               */}
      {/* ========================================================= */}
      <motion.header 
        style={{ maxWidth: topbarMaxWidth }}
        className="fixed top-4 sm:top-6 left-0 right-0 z-50 px-4 sm:px-8 mx-auto w-full pointer-events-none"
      >
        <div className="relative flex items-center justify-between gap-4 w-full pointer-events-auto">
          {/* Left: Brand Logo (Outside Island, enlarged by 2/3) */}
          <motion.a 
            href="#" 
            style={{ x: logoX }}
            className="flex items-center group py-1 shrink-0 z-10"
          >
            <img
              src={getDawhLogo(theme, "horizontal")}
              alt="DAWH"
              className="h-10 sm:h-12 md:h-13 w-auto object-contain transition-transform group-hover:scale-105 duration-200"
            />
          </motion.a>

          {/* Center: Navigation Tabs (Centered) */}
          <div className="hidden lg:flex absolute left-1/2 -translate-x-1/2 z-10">
            <nav className={`hidden lg:flex items-center gap-1 backdrop-blur-md p-1 rounded-full border transition-colors ${
              isDark ? "bg-[#222222]/90 border-[#444444] text-[#E4E4E7]" : "bg-white/90 border-slate-200/90 text-slate-700 shadow-xs"
            }`}>
              <a href="#features" className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
                isDark ? "hover:text-white hover:bg-white/10" : "hover:text-slate-900 hover:bg-slate-100"
              }`}>{t.nav.features}</a>
              <a href="#analytics" className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
                isDark ? "hover:text-white hover:bg-white/10" : "hover:text-slate-900 hover:bg-slate-100"
              }`}>{t.nav.analytics}</a>
              <a href="#pricing" className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
                isDark ? "hover:text-white hover:bg-white/10" : "hover:text-slate-900 hover:bg-slate-100"
              }`}>{t.nav.pricing}</a>
              <a href="#faq" className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
                isDark ? "hover:text-white hover:bg-white/10" : "hover:text-slate-900 hover:bg-slate-100"
              }`}>{t.nav.faq}</a>
              <a href="#contact" className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 ${
                isDark ? "hover:text-white hover:bg-white/10" : "hover:text-slate-900 hover:bg-slate-100"
              }`}>{t.nav.contact}</a>
            </nav>
          </div>

          {/* Right: Actions (Login + Start Free Trial) */}
          <motion.div 
            style={{ x: actionsX }}
            className="flex items-center gap-2 sm:gap-3 z-10 bg-transparent"
          >
            <Link 
              href="/auth/login" 
              className={`text-xs sm:text-sm font-bold transition-colors px-3 py-1.5 cursor-pointer ${
                isDark ? "text-[#F4F4F5] hover:text-white" : "text-slate-700 hover:text-slate-900"
              }`}
            >
              {t.nav.login}
            </Link>
            <Link 
              href="/auth/login" 
              className={`rounded-full font-bold text-xs sm:text-sm px-4 sm:px-5 py-2 transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm ${
                isDark ? "bg-white hover:bg-zinc-200 text-[#222222]" : "bg-[#222222] hover:bg-black text-white"
              }`}
            >
              {t.nav.startTrial}
            </Link>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`lg:hidden p-1.5 rounded-full transition-colors ${
                isDark ? "text-[var(--text-muted)] hover:bg-[var(--cards)]" : "text-slate-700 hover:bg-slate-100"
              }`}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </motion.div>
        </div>

        {/* Floating Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className={`lg:hidden mt-3 rounded-[28px] backdrop-blur-xl border shadow-2xl p-5 flex flex-col gap-3 pointer-events-auto ${
                isDark ? "bg-[#222222]/95 border-[#444444]" : "bg-white/95 border-slate-200 shadow-xl"
              }`}
            >
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className={`px-4 py-2.5 rounded-2xl font-semibold text-sm ${isDark ? "text-[#F4F4F5] hover:bg-[var(--cards)]" : "text-slate-800 hover:bg-slate-100"}`}>{t.nav.features}</a>
              <a href="#analytics" onClick={() => setMobileMenuOpen(false)} className={`px-4 py-2.5 rounded-2xl font-semibold text-sm ${isDark ? "text-[#F4F4F5] hover:bg-[var(--cards)]" : "text-slate-800 hover:bg-slate-100"}`}>{t.nav.analytics}</a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className={`px-4 py-2.5 rounded-2xl font-semibold text-sm ${isDark ? "text-[#F4F4F5] hover:bg-[var(--cards)]" : "text-slate-800 hover:bg-slate-100"}`}>{t.nav.pricing}</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className={`px-4 py-2.5 rounded-2xl font-semibold text-sm ${isDark ? "text-[#F4F4F5] hover:bg-[var(--cards)]" : "text-slate-800 hover:bg-slate-100"}`}>{t.nav.faq}</a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)} className={`px-4 py-2.5 rounded-2xl font-semibold text-sm ${isDark ? "text-[#F4F4F5] hover:bg-[var(--cards)]" : "text-slate-800 hover:bg-slate-100"}`}>{t.nav.contact}</a>
              
              <div className={`pt-2 border-t flex flex-col gap-2 ${isDark ? "border-[#444444]" : "border-slate-200"}`}>
                <Link 
                  href="/auth/login" 
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full py-2.5 rounded-2xl font-bold text-sm text-center cursor-pointer ${
                    isDark ? "bg-white hover:bg-zinc-200 text-[#222222]" : "bg-[#222222] hover:bg-black text-white"
                  }`}
                >
                  {t.nav.startTrial}
                </Link>
                <Link 
                  href="/auth/login" 
                  onClick={() => setMobileMenuOpen(false)}
                  className={`w-full py-2.5 rounded-2xl font-bold text-sm text-center cursor-pointer ${isDark ? "text-[#F4F4F5] hover:bg-[var(--cards)]" : "text-slate-700 hover:bg-slate-100"}`}
                >
                  {t.nav.login}
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* ========================================================= */}
      {/* 2. HERO SECTION                                           */}
      {/* ========================================================= */}
      <div className="relative">
      <section className="relative pt-32 pb-10 md:pt-44 md:pb-14 overflow-visible">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto flex flex-col items-center">
            {/* Main Headline (2 Separate Animated Lines with Same Color) */}
            <h1 
              style={{ fontFamily: "var(--font-outfit), sans-serif" }}
              className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight leading-[1.08] mb-8 sm:mb-10 text-center flex flex-col items-center"
            >
              {/* Line 1: Enterprise Operations (Animates First) */}
              <motion.div
                style={{ y: line1Y, clipPath: line1Clip }}
                className="w-full flex justify-center"
              >
                <motion.span
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.75, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className={`block ${isDark ? "text-white" : "text-[#222222]"}`}
                >
                  {t.hero.line1}
                </motion.span>
              </motion.div>

              {/* Line 2: Simplified Control (Follows closely right as Line 1 starts moving) */}
              <motion.div
                style={{ y: line2Y, clipPath: line2Clip }}
                className="w-full flex justify-center"
              >
                <motion.span
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.75, delay: 0.13, ease: [0.16, 1, 0.3, 1] }}
                  className={`block ${isDark ? "text-white" : "text-[#222222]"}`}
                >
                  {t.hero.line2}
                </motion.span>
              </motion.div>
            </h1>

            {/* CTA Group: Both buttons exit simultaneously with scale-down and clipPath wipe */}
            <motion.div
              style={{ pointerEvents: ctaPointerEvents }}
              className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center mb-8"
            >
              {/* Button 1: Start Enterprise Pilot */}
              <motion.div
                style={{ y: btnY, scale: btnScale, clipPath: btnClip }}
                className="w-full sm:w-auto flex justify-center"
              >
                <Link
                  href="/auth/login"
                  className={`w-full sm:w-auto px-8 py-4 rounded-full font-bold text-base active:scale-[0.98] transition-all flex items-center justify-center gap-2 group shadow-sm cursor-pointer ${
                    isDark ? "bg-white hover:bg-zinc-200 text-[#222222]" : "bg-[#222222] hover:bg-black text-white"
                  }`}
                >
                  <span>{t.hero.startPilot}</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </motion.div>

              {/* Button 2: Request System Demo */}
              <motion.div
                style={{ y: btnY, scale: btnScale, clipPath: btnClip }}
                className="w-full sm:w-auto flex justify-center"
              >
                <a
                  href="#features"
                  className={`w-full sm:w-auto px-8 py-4 rounded-full font-semibold text-base shadow-xs transition-all flex items-center justify-center gap-2 ${
                    isDark
                      ? "bg-[var(--cards)] border border-[#444444] text-white hover:bg-[#383838]"
                      : "bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300 shadow-xs"
                  }`}
                >
                  <span>{t.hero.exploreArch}</span>
                </a>
              </motion.div>
            </motion.div>
          </div>
        </div>

      </section>

      {/* Dashboard showcase remains between the intro and analytics snap panels. */}
      <section className="landing-dashboard-showcase relative pt-0 pb-12 md:pb-20 overflow-visible">
        {/* Dashboard visual between heading panels */}
        <div 
          className="relative w-full flex justify-center overflow-visible px-4 sm:px-6 lg:px-8"
          style={{ perspective: "1000px" }}
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.35 }}
            className="relative flex justify-center w-full"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Main Dashboard Card Container */}
            <motion.div
              style={{
                rotateX: 15,
                scale: 0.96,
                y: 0,
                opacity: 1,
                transformOrigin: "center top",
                transformStyle: "preserve-3d",
              }}
              className={`relative w-full max-w-5xl min-h-[580px] md:min-h-[640px] rounded-[32px] sm:rounded-[36px] p-6 sm:p-8 md:p-10 overflow-hidden flex flex-col justify-between transition-colors ${
                isDark
                  ? "bg-[#222222] border border-[#444444] shadow-[0_24px_70px_-15px_rgba(0,0,0,0.7)]"
                  : "bg-white border border-slate-200/90 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.06)]"
              }`}
            >
              <div className="w-full max-w-6xl mx-auto flex flex-col justify-between flex-1 relative">
                {/* Subtle Internal Ambient Motion Glows */}
                <motion.div
                  animate={{
                    opacity: [0.10, 0.18, 0.10],
                    scale: [1, 1.08, 1],
                  }}
                  transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute -top-16 -right-16 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -z-10"
                />

                {/* Mock Dashboard Header */}
                <div className={`flex flex-wrap items-center justify-between pb-5 border-b gap-4 ${
                  isDark ? "border-[#444444]" : "border-slate-100"
                }`}>
                  <div className="flex items-center gap-3">
                    <motion.div 
                      animate={{ y: [0, -3, 0] }}
                      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                      className={`w-11 h-11 rounded-2xl border p-0.5 shadow-xs flex items-center justify-center ${
                        isDark ? "bg-indigo-950/50 border-indigo-800/40 text-[var(--status-info)]" : "bg-indigo-50 border-indigo-200/60 text-[var(--status-info)]"
                      }`}
                    >
                      <Building2 className="w-5 h-5" />
                    </motion.div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`font-bold text-sm ${isDark ? "text-white" : "text-slate-900"}`}>{t.dashboard.hubTitle}</span>
                        <span className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isDark ? "bg-indigo-950/80 text-[var(--status-info)] border border-indigo-800/40" : "bg-indigo-100 text-[var(--status-info)]"
                        }`}>
                          <span className="relative flex h-1.5 w-1.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-indigo-500"></span>
                          </span>
                          {t.dashboard.roleBadge}
                        </span>
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">{t.dashboard.portfolioSub}</span>
                    </div>
                  </div>

                  {/* Core Module Switcher Chips */}
                  <div className={`flex items-center gap-1.5 sm:gap-2 p-1.5 rounded-2xl border ${
                    isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-slate-50 border-slate-200/80"
                  }`}>
                    <span className={`px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                      isDark ? "bg-[#383838] text-white shadow-xs border border-[#444444]" : "bg-white shadow-xs text-slate-800 border border-slate-200/70"
                    }`}>
                      <Box className="w-3.5 h-3.5 text-[var(--status-info)]" />
                      <span>{t.dashboard.modules.erp}</span>
                    </span>
                    <span className={`px-3 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isDark ? "text-[var(--text-muted)] hover:text-white" : "text-slate-500 hover:text-slate-800"
                    }`}>
                      <Database className="w-3.5 h-3.5" />
                      <span>{t.dashboard.modules.hp}</span>
                    </span>
                    <span className={`px-3 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isDark ? "text-[var(--text-muted)] hover:text-white" : "text-slate-500 hover:text-slate-800"
                    }`}>
                      <FileText className="w-3.5 h-3.5" />
                      <span>{t.dashboard.modules.reports}</span>
                    </span>
                    <span className={`px-3 py-1 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isDark ? "text-[var(--text-muted)] hover:text-white" : "text-slate-500 hover:text-slate-800"
                    }`}>
                      <Zap className="w-3.5 h-3.5" />
                      <span>{t.dashboard.modules.api}</span>
                    </span>
                  </div>
                </div>

                {/* Dashboard Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-6 flex-1">
                  {/* Left 2 Cols: Real-time Capital & Inventory Velocity Chart */}
                  <div className={`lg:col-span-2 rounded-3xl p-6 border flex flex-col justify-between ${
                    isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-[#F8FAFC] border-slate-200/80"
                  }`}>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t.dashboard.chart.title}</span>
                          <span className="flex items-center gap-1 text-xs font-bold text-[var(--status-success-badge-text)] bg-emerald-500/10 px-2 py-0.5 rounded-full">
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                            </span>
                            <TrendingUp className="w-3 h-3" /> +148.4%
                          </span>
                        </div>
                        <div className={`text-3xl font-extrabold mt-1 ${isDark ? "text-white" : "text-slate-900"}`}>
                          {t.dashboard.chart.stat} <span className="text-sm font-normal text-[var(--text-muted)]">{t.dashboard.chart.statLabel}</span>
                        </div>
                      </div>
                      <div className={`flex items-center gap-1 text-xs font-semibold p-1 rounded-xl border shadow-xs ${
                        isDark ? "bg-[var(--cards)] border-[#444444] text-[var(--text-muted)]" : "bg-white border-slate-200/80"
                      }`}>
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">{t.dashboard.chart.tab7d}</span>
                        <span className="px-2.5 py-1 rounded-lg hover:text-[var(--status-info)] cursor-pointer transition-colors">{t.dashboard.chart.tab30d}</span>
                        <span className="px-2.5 py-1 rounded-lg hover:text-[var(--status-info)] cursor-pointer transition-colors">{t.dashboard.chart.tabFy}</span>
                      </div>
                    </div>

                    {/* SVG Area Curve Graphic (Harmonious brand tones, animated glow wave, dots removed) */}
                    <div className="relative h-56 sm:h-64 w-full mt-3">
                      <svg className="w-full h-full overflow-visible" viewBox="0 0 500 150" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--status-info)" stopOpacity="0.25" />
                            <stop offset="100%" stopColor="var(--status-info)" stopOpacity="0.0" />
                          </linearGradient>
                          <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="var(--status-info)" />
                            <stop offset="100%" stopColor="var(--status-info)" />
                          </linearGradient>
                        </defs>
                        {/* Background Grid Lines */}
                        <line x1="0" y1="30" x2="500" y2="30" stroke={isDark ? "#2C2C2C" : "#E4E4E7"} strokeDasharray="4 4" />
                        <line x1="0" y1="75" x2="500" y2="75" stroke={isDark ? "#2C2C2C" : "#E4E4E7"} strokeDasharray="4 4" />
                        <line x1="0" y1="120" x2="500" y2="120" stroke={isDark ? "#2C2C2C" : "#E4E4E7"} strokeDasharray="4 4" />

                        {/* Animated Gradient Fill */}
                        <motion.path
                          d="M 0,130 Q 80,105 140,85 T 260,65 T 380,30 T 500,10 L 500,150 L 0,150 Z"
                          fill="url(#chartGradient)"
                          animate={{ opacity: [0.75, 1, 0.75] }}
                          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                        />

                        {/* Real-time Vertical Telemetry Scan Line */}
                        <motion.g
                          animate={{ x: [15, 485, 15] }}
                          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <line
                            y1="10"
                            y2="145"
                            stroke="var(--status-info)"
                            strokeWidth="1.5"
                            strokeDasharray="3 3"
                            strokeOpacity="0.4"
                          />
                          <line
                            y1="25"
                            y2="85"
                            stroke="var(--status-info)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeOpacity="0.8"
                          />
                        </motion.g>

                        {/* Animated Glowing Stroke Line */}
                        <motion.path
                          d="M 0,130 Q 80,105 140,85 T 260,65 T 380,30 T 500,10"
                          fill="none"
                          stroke="url(#lineGradient)"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          animate={{ opacity: [0.85, 1, 0.85] }}
                          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                        />
                      </svg>
                    </div>

                    {/* Day Markers */}
                    <div className="flex justify-between text-[11px] font-semibold mt-2 px-1">
                      {t.dashboard.chart.days.map((dayText, idx) => (
                        <span
                          key={idx}
                          className={
                            idx === t.dashboard.chart.days.length - 1
                              ? "text-[var(--status-info)] font-bold"
                              : isDark
                              ? "text-[var(--text-muted)]"
                              : "text-slate-400"
                          }
                        >
                          {dayText}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Right Col: Enterprise Operations Queue */}
                  <div className={`rounded-3xl p-5 border flex flex-col justify-between shadow-xs ${
                    isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-white border-slate-200/80 shadow-xs"
                  }`}>
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">{t.dashboard.queue.title}</span>
                        <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isDark ? "bg-emerald-950/60 text-[var(--status-success-badge-text)] border border-emerald-800/40" : "bg-emerald-50 text-[var(--status-success-badge-text)] border border-emerald-200/60"
                        }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          {t.dashboard.queue.auditedBadge}
                        </span>
                      </div>

                      {/* Scheduled Operations List */}
                      <div className="space-y-3">
                        <motion.div 
                          whileHover={{ x: 4 }}
                          transition={{ type: "spring", stiffness: 400, damping: 25 }}
                          className={`p-3 rounded-2xl transition-all border flex items-center gap-3 ${
                            isDark ? "bg-[var(--cards)] hover:bg-[#383838] border-[#444444]" : "bg-slate-50 hover:bg-slate-100/70 border-slate-100"
                          }`}
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                            isDark ? "bg-[#2C2C2C] text-white" : "bg-white text-slate-700 shadow-2xs"
                          }`}>
                            <Box className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-bold truncate ${isDark ? "text-white" : "text-slate-800"}`}>{t.dashboard.queue.item1Title}</p>
                            <p className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-[var(--text-muted)]" /> {t.dashboard.queue.item1Sub}
                            </p>
                          </div>
                          <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--status-success-badge-text)] bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                            {t.dashboard.queue.item1Tag}
                          </span>
                        </motion.div>

                        <motion.div 
                          whileHover={{ x: 4 }}
                          transition={{ type: "spring", stiffness: 400, damping: 25 }}
                          className={`p-3 rounded-2xl transition-all border flex items-center gap-3 ${
                            isDark ? "bg-[var(--cards)] hover:bg-[#383838] border-[#444444]" : "bg-slate-50 hover:bg-slate-100/70 border-slate-100"
                          }`}
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                            isDark ? "bg-[#2C2C2C] text-white" : "bg-white text-slate-700 shadow-2xs"
                          }`}>
                            <Database className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-bold truncate ${isDark ? "text-white" : "text-slate-800"}`}>{t.dashboard.queue.item2Title}</p>
                            <p className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-[var(--text-muted)]" /> {t.dashboard.queue.item2Sub}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold text-[var(--text-secondary)] dark:text-[var(--text-muted)] bg-neutral-200/60 dark:bg-white/10 px-2 py-0.5 rounded-md">{t.dashboard.queue.item2Tag}</span>
                        </motion.div>

                        <motion.div 
                          whileHover={{ x: 4 }}
                          transition={{ type: "spring", stiffness: 400, damping: 25 }}
                          className={`p-3 rounded-2xl transition-all border flex items-center gap-3 ${
                            isDark ? "bg-[var(--cards)] hover:bg-[#383838] border-[#444444]" : "bg-slate-50 hover:bg-slate-100/70 border-slate-100"
                          }`}
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                            isDark ? "bg-[#2C2C2C] text-white" : "bg-white text-slate-700 shadow-2xs"
                          }`}>
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-bold truncate ${isDark ? "text-white" : "text-slate-800"}`}>{t.dashboard.queue.item3Title}</p>
                            <p className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-[var(--text-muted)]" /> {t.dashboard.queue.item3Sub}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold text-[var(--text-secondary)] dark:text-[var(--text-muted)] bg-neutral-200/60 dark:bg-white/10 px-2 py-0.5 rounded-md">{t.dashboard.queue.item3Tag}</span>
                        </motion.div>
                      </div>
                    </div>

                    <div className={`pt-4 mt-2 border-t flex items-center justify-between text-xs ${
                      isDark ? "border-white/10" : "border-neutral-100"
                    }`}>
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <span className="text-[var(--text-muted)] font-medium">{t.dashboard.queue.engineActive}</span>
                      </div>
                      <motion.a 
                        href="#features" 
                        whileHover={{ x: 3 }}
                        className="font-bold text-[var(--status-info)] dark:text-[var(--status-info)] hover:underline cursor-pointer flex items-center gap-1 group"
                      >
                        {t.dashboard.queue.inspectQueue} <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                      </motion.a>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

        </motion.div>
      </div>
    </section>

      {/* ========================================================= */}
      {/* 3. ANALYTICS & METRICS (PART OF THE INTRO PANEL) */}
      {/* ========================================================= */}
      <section id="analytics" ref={analyticsRef} className="relative h-[300svh]">
        <div className="sticky top-0 h-svh overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={analyticsSlideDirection}>
            <motion.div
              key={activeAnalyticsTab}
              custom={analyticsSlideDirection}
              initial="enter"
              animate="center"
              exit="exit"
              variants={{
                enter: (direction: number) => ({ opacity: 0, x: direction > 0 ? 96 : -96 }),
                center: { opacity: 1, x: 0 },
                exit: (direction: number) => ({ opacity: 0, x: direction > 0 ? -96 : 96 }),
              }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="relative isolate h-full w-full overflow-hidden"
            >
              <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-between px-4 pb-6 pt-28 sm:px-8 sm:pb-8 sm:pt-28 lg:px-12 lg:pb-10 lg:pt-28">
                <header className="mt-2 flex items-start justify-between gap-4">
                  <div>
                    <p className={isDark ? "text-xs font-semibold uppercase tracking-[0.22em] text-white/55" : "text-xs font-semibold uppercase tracking-[0.22em] text-slate-500"}>
                      {t.analytics.heading}
                    </p>
                    <h2 className={isDark ? "mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl" : "mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"}>
                      {t.analytics.tabs[activeAnalyticsTab]}
                    </h2>
                  </div>
                </header>

                {activeAnalyticsTab === "warehouse" && (
                  <div className="grid flex-1 translate-y-2 content-center gap-6 py-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
                    <div className="flex flex-col justify-center">
                      <p className={isDark ? "text-xs font-semibold uppercase tracking-[0.18em] text-white/50" : "text-xs font-semibold uppercase tracking-[0.18em] text-slate-500"}>
                        {t.analytics.kpi2Title}
                      </p>
                      <p className={isDark ? "mt-3 text-5xl font-extrabold tracking-tight tabular-nums text-white sm:text-7xl" : "mt-3 text-5xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-7xl"}>
                        {t.analytics.kpi2Val}
                      </p>
                      <p className={isDark ? "mt-4 max-w-md text-sm leading-6 text-white/65 sm:text-base" : "mt-4 max-w-md text-sm leading-6 text-slate-600 sm:text-base"}>
                        {t.analytics.kpi2Desc}
                      </p>
                    </div>
                    <div className={isDark ? "rounded-[2rem] border border-white/10 bg-[#222222] p-5 sm:p-8" : "rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-8"}>
                      <div className="mb-6 flex items-center justify-between">
                        <h3 className={isDark ? "text-lg font-bold text-white" : "text-lg font-bold text-slate-900"}>{t.analytics.breakdownTitle}</h3>
                        <Box className={isDark ? "h-5 w-5 text-white/55" : "h-5 w-5 text-slate-500"} />
                      </div>
                      <div className="space-y-5">
                        {[
                          { label: t.analytics.warehouse.fmcgTitle, detail: t.analytics.warehouse.fmcgSub, value: 44 },
                          { label: t.analytics.warehouse.machineryTitle, detail: t.analytics.warehouse.machinerySub, value: 28 },
                          { label: t.analytics.warehouse.techTitle, detail: t.analytics.warehouse.techSub, value: 20 },
                          { label: t.analytics.warehouse.transitTitle, detail: t.analytics.warehouse.transitSub, value: 8 },
                        ].map((item) => (
                          <div key={item.label}>
                            <div className="mb-2 flex items-center justify-between gap-4">
                              <span className={isDark ? "text-sm font-semibold text-white/85" : "text-sm font-semibold text-slate-700"}>{item.label}</span>
                              <span className={isDark ? "text-sm font-bold tabular-nums text-white" : "text-sm font-bold tabular-nums text-slate-900"}>{item.value}%</span>
                            </div>
                            <div className={isDark ? "h-2 rounded-full bg-white/10" : "h-2 rounded-full bg-slate-100"}>
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: item.value + "%" }}
                                transition={{ duration: 0.65, ease: "easeOut" }}
                                className={isDark ? "h-full rounded-full bg-white/75" : "h-full rounded-full bg-slate-700"}
                              />
                            </div>
                            <p className={isDark ? "mt-1.5 text-xs text-white/45" : "mt-1.5 text-xs text-slate-500"}>{item.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeAnalyticsTab === "datacenter" && (
                  <div className="flex flex-1 translate-y-2 flex-col justify-center py-5">
                    <div className="mb-8 max-w-3xl">
                      <p className={isDark ? "text-xs font-semibold uppercase tracking-[0.18em] text-white/50" : "text-xs font-semibold uppercase tracking-[0.18em] text-slate-500"}>
                        {t.analytics.kpi3Title}
                      </p>
                      <p className={isDark ? "mt-3 text-5xl font-extrabold tracking-tight tabular-nums text-white sm:text-7xl" : "mt-3 text-5xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-7xl"}>
                        {t.analytics.kpi3Val}
                      </p>
                      <p className={isDark ? "mt-3 max-w-2xl text-sm leading-6 text-white/65 sm:text-base" : "mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base"}>
                        {t.analytics.kpi3Desc}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                      {[
                        { label: t.analytics.datacenter.activeTitle, detail: t.analytics.datacenter.activeSub, icon: Activity },
                        { label: t.analytics.datacenter.settleTitle, detail: t.analytics.datacenter.settleSub, icon: CreditCard },
                        { label: t.analytics.datacenter.reminderTitle, detail: t.analytics.datacenter.reminderSub, icon: Clock },
                        { label: t.analytics.datacenter.recoveryTitle, detail: t.analytics.datacenter.recoverySub, icon: ShieldCheck },
                      ].map((item, index) => {
                        const StageIcon = item.icon;
                        return (
                          <div key={item.label} className={isDark ? "relative min-h-36 rounded-3xl border border-white/10 bg-[#222222] p-4 sm:p-6" : "relative min-h-36 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"}>
                            <div className={isDark ? "mb-5 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-white" : "mb-5 flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-700"}>
                              <StageIcon className="h-5 w-5" />
                            </div>
                            <p className={isDark ? "text-sm font-bold text-white" : "text-sm font-bold text-slate-900"}>{item.label}</p>
                            <p className={isDark ? "mt-1 text-xs leading-5 text-white/55" : "mt-1 text-xs leading-5 text-slate-500"}>{item.detail}</p>
                            {index < 3 && <ArrowRight className={isDark ? "absolute right-3 top-5 hidden h-4 w-4 text-white/35 lg:block" : "absolute right-3 top-5 hidden h-4 w-4 text-slate-300 lg:block"} />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeAnalyticsTab === "audit" && (
                  <div className="grid flex-1 translate-y-2 content-center gap-6 py-5 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
                    <div className="flex flex-col justify-center">
                      <div className={isDark ? "mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-white" : "mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700"}>
                        <ShieldCheck className="h-7 w-7" />
                      </div>
                      <p className={isDark ? "text-xs font-semibold uppercase tracking-[0.18em] text-white/50" : "text-xs font-semibold uppercase tracking-[0.18em] text-slate-500"}>
                        {t.analytics.kpi4Title}
                      </p>
                      <p className={isDark ? "mt-3 text-5xl font-extrabold tracking-tight tabular-nums text-white sm:text-7xl" : "mt-3 text-5xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-7xl"}>
                        {t.analytics.kpi4Val}
                      </p>
                      <p className={isDark ? "mt-4 max-w-md text-sm leading-6 text-white/65 sm:text-base" : "mt-4 max-w-md text-sm leading-6 text-slate-600 sm:text-base"}>
                        {t.analytics.kpi4Desc}
                      </p>
                    </div>
                    <div className={isDark ? "relative rounded-[2rem] border border-white/10 bg-[#222222] p-5 sm:p-8" : "relative rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-8"}>
                      <div className={isDark ? "absolute bottom-10 left-[2.15rem] top-12 w-px bg-white/15" : "absolute bottom-10 left-[2.15rem] top-12 w-px bg-slate-200"} />
                      <div className="relative space-y-5">
                        {[
                          { label: t.analytics.audit.ledgerTitle, detail: t.analytics.audit.ledgerSub, icon: Building2 },
                          { label: t.analytics.audit.etaxTitle, detail: t.analytics.audit.etaxSub, icon: FileText },
                          { label: t.analytics.audit.cryptoTitle, detail: t.analytics.audit.cryptoSub, icon: Lock },
                          { label: t.analytics.audit.bankTitle, detail: t.analytics.audit.bankSub, icon: CreditCard },
                        ].map((item) => {
                          const AuditIcon = item.icon;
                          return (
                            <div key={item.label} className="flex items-center gap-4">
                              <div className={isDark ? "z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#222222] text-white" : "z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700"}>
                                <AuditIcon className="h-4 w-4" />
                              </div>
                              <div className={isDark ? "min-w-0 flex-1 border-b border-white/10 pb-4" : "min-w-0 flex-1 border-b border-slate-100 pb-4"}>
                                <p className={isDark ? "text-sm font-semibold text-white" : "text-sm font-semibold text-slate-900"}>{item.label}</p>
                                <p className={isDark ? "mt-1 text-xs text-white/50" : "mt-1 text-xs text-slate-500"}>{item.detail}</p>
                              </div>
                              <Check className={isDark ? "h-4 w-4 shrink-0 text-emerald-300" : "h-4 w-4 shrink-0 text-emerald-600"} />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <footer className="flex items-center justify-center gap-2 pt-2" aria-label="Slide progress">
                  {analyticsTabs.map((tab, index) => (
                    <span
                      key={tab}
                      className={index === analyticsTabs.indexOf(activeAnalyticsTab)
                        ? isDark ? "h-1.5 w-10 rounded-full bg-white" : "h-1.5 w-10 rounded-full bg-slate-800"
                        : isDark ? "h-1.5 w-4 rounded-full bg-white/25" : "h-1.5 w-4 rounded-full bg-slate-300"}
                    />
                  ))}
                </footer>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
      </div>
      {/* 4. FEATURES BENTO GRID                                    */}
      {/* ========================================================= */}
      <section id="features" className="min-h-svh pt-32 md:pt-44 pb-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <motion.h2 
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            style={{ fontFamily: "var(--font-outfit), sans-serif" }}
            className={`text-3xl sm:text-5xl font-extrabold tracking-tight mb-3 ${
              isDark ? "text-white" : "text-[#222222]"
            }`}
          >
            {t.features.heading}
          </motion.h2>
          <motion.p 
            initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
            whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
            viewport={{ once: false, amount: 0.25, margin: "-75px 0px -40px 0px" }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={`text-base sm:text-lg ${
              isDark ? "text-[#E4E4E7]" : "text-slate-600"
            }`}
          >
            {t.features.subtitle}
          </motion.p>
        </div>

        {/* Bento Grid Layout (Cohesive theme, reduced flashy colors) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5 sm:gap-5">
          {/* Card 01 (Large 2-column span - Theme Aligned) */}
          <ScrollFadeCard 
            className={`md:col-span-2 rounded-[24px] border p-6 sm:p-7.5 relative overflow-hidden flex flex-col justify-between group transition-all duration-300 ${
              isDark
                ? "bg-[#222222] border-[#444444] text-white shadow-xs hover:shadow-md"
                : "bg-white border-slate-200/90 text-slate-900 shadow-xs hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-5 sm:mb-6">
                <span className={`text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full ${
                  isDark ? "bg-indigo-950/80 text-[var(--status-info)] border border-indigo-800/40" : "bg-indigo-100 text-[var(--status-info)]"
                }`}>
                  {t.features.card1Badge}
                </span>
                <span className={`text-2xl font-extrabold ${isDark ? "text-white/20" : "text-slate-300"}`}>01</span>
              </div>
              <h3 className={`text-xl sm:text-2xl font-extrabold mb-2.5 tracking-tight ${
                isDark ? "text-white" : "text-slate-900"
              }`}>
                {t.features.card1Title}
              </h3>
              <p className={`text-xs sm:text-sm max-w-lg leading-relaxed mb-6 ${
                isDark ? "text-[var(--text-muted)]" : "text-slate-500"
              }`}>
                {t.features.card1Desc}
              </p>
            </div>

            {/* Visual Interactive Preview */}
            <div className={`rounded-xl p-3 border grid grid-cols-2 sm:grid-cols-4 gap-2.5 ${
              isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-slate-50 border-slate-200/80"
            }`}>
              <div className={`rounded-lg p-2.5 text-center border transition-colors ${
                isDark ? "bg-[var(--cards)] border-[#444444] hover:bg-[#383838]" : "bg-white border-slate-200/60 shadow-2xs hover:bg-slate-50"
              }`}>
                <Database className="w-4 h-4 text-[var(--text-muted)] mx-auto mb-1" />
                <div className={`text-[10px] font-bold ${isDark ? "text-white" : "text-slate-800"}`}>{t.features.card1P1}</div>
                <span className="text-[8px] text-[var(--status-success-text)] dark:text-[var(--status-success-text)]">{t.features.statusActive}</span>
              </div>
              <div className={`rounded-lg p-2.5 text-center border transition-colors ${
                isDark ? "bg-[var(--cards)] border-[#444444] hover:bg-[#383838]" : "bg-white border-slate-200/60 shadow-2xs hover:bg-slate-50"
              }`}>
                <Activity className="w-4 h-4 text-[var(--text-muted)] mx-auto mb-1" />
                <div className={`text-[10px] font-bold ${isDark ? "text-white" : "text-slate-800"}`}>{t.features.card1P2}</div>
                <span className="text-[8px] text-[var(--status-success-text)] dark:text-[var(--status-success-text)]">{t.features.statusSynced}</span>
              </div>
              <div className={`rounded-lg p-2.5 text-center border transition-colors ${
                isDark ? "bg-[var(--cards)] border-[#444444] hover:bg-[#383838]" : "bg-white border-slate-200/60 shadow-2xs hover:bg-slate-50"
              }`}>
                <CreditCard className="w-4 h-4 text-[var(--text-muted)] mx-auto mb-1" />
                <div className={`text-[10px] font-bold ${isDark ? "text-white" : "text-slate-800"}`}>{t.features.card1P3}</div>
                <span className="text-[8px] text-[var(--status-success-text)] dark:text-[var(--status-success-text)]">{t.features.statusRealtime}</span>
              </div>
              <div className={`rounded-lg p-2.5 text-center border transition-colors ${
                isDark ? "bg-[var(--cards)] border-[#444444] hover:bg-[#383838]" : "bg-white border-slate-200/60 shadow-2xs hover:bg-slate-50"
              }`}>
                <ShieldCheck className="w-4 h-4 text-[var(--text-muted)] mx-auto mb-1" />
                <div className={`text-[10px] font-bold ${isDark ? "text-white" : "text-slate-800"}`}>{t.features.card1P4}</div>
                <span className="text-[8px] text-[var(--status-success-text)] dark:text-[var(--status-success-text)]">{t.features.statusVerified}</span>
              </div>
            </div>
          </ScrollFadeCard>

          {/* Card 02 (Medium 1-col - Theme Aligned) */}
          <ScrollFadeCard 
            className={`rounded-[24px] border p-6 sm:p-7.5 relative overflow-hidden flex flex-col justify-between group transition-all duration-300 ${
              isDark
                ? "bg-[#222222] border-[#444444] text-white shadow-xs hover:shadow-md"
                : "bg-white border-slate-200/90 text-slate-900 shadow-xs hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-5 sm:mb-6">
                <span className={`text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full ${
                  isDark ? "bg-indigo-950/80 text-[var(--status-info)] border border-indigo-800/40" : "bg-indigo-100 text-[var(--status-info)]"
                }`}>
                  {t.features.card2Badge}
                </span>
                <span className={`text-2xl font-extrabold ${isDark ? "text-white/20" : "text-slate-300"}`}>02</span>
              </div>
              <h3 className={`text-lg sm:text-xl font-extrabold mb-2 tracking-tight ${
                isDark ? "text-white" : "text-slate-900"
              }`}>
                {t.features.card2Title}
              </h3>
              <p className={`text-xs sm:text-sm leading-relaxed mb-4 ${
                isDark ? "text-[var(--text-muted)]" : "text-slate-500"
              }`}>
                {t.features.card2Desc}
              </p>
            </div>

            {/* Visual Gauge Preview */}
            <div className={`rounded-xl p-3 border flex items-center justify-between ${
              isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-slate-50 border-slate-200/80"
            }`}>
              <div>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${
                  isDark ? "text-[var(--text-muted)]" : "text-slate-500"
                }`}>{t.features.card2GaugeLabel}</span>
                <div className={`text-2xl font-black ${isDark ? "text-white" : "text-slate-900"}`}>99.8<span className="text-xs font-normal text-[var(--text-muted)]">%</span></div>
              </div>
              <div className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border ${
                isDark ? "bg-emerald-950/60 text-[var(--status-success-badge-text)] border-emerald-800/40" : "bg-emerald-50 text-[var(--status-success-badge-text)] border-emerald-200/60"
              }`}>
                {t.features.card2GaugeBadge}
              </div>
            </div>
          </ScrollFadeCard>

          {/* Card 03 (Medium 1-col - Theme Aligned) */}
          <ScrollFadeCard 
            className={`rounded-[24px] border p-6 sm:p-7.5 relative overflow-hidden flex flex-col justify-between group transition-all duration-300 ${
              isDark
                ? "bg-[#222222] border-[#444444] text-white shadow-xs hover:shadow-md"
                : "bg-white border-slate-200/90 text-slate-900 shadow-xs hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-5 sm:mb-6">
                <span className={`text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full ${
                  isDark ? "bg-indigo-950/80 text-[var(--status-info)] border border-indigo-800/40" : "bg-indigo-100 text-[var(--status-info)]"
                }`}>
                  {t.features.card3Badge}
                </span>
                <span className={`text-2xl font-extrabold ${isDark ? "text-white/20" : "text-slate-300"}`}>03</span>
              </div>
              <h3 className={`text-lg sm:text-xl font-extrabold mb-2 tracking-tight ${
                isDark ? "text-white" : "text-slate-900"
              }`}>
                {t.features.card3Title}
              </h3>
              <p className={`text-xs sm:text-sm leading-relaxed mb-4 ${
                isDark ? "text-[var(--text-muted)]" : "text-slate-500"
              }`}>
                {t.features.card3Desc}
              </p>
            </div>

            {/* Audit Log Preview */}
            <div className={`rounded-xl p-3 border space-y-1.5 text-[11px] ${
              isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-slate-50 border-slate-200/80"
            }`}>
              <div className={`p-2 rounded-lg truncate border ${
                isDark ? "bg-[var(--cards)] border-[#444444] text-[#F4F4F5]" : "bg-white border-slate-200/60 text-slate-700 shadow-2xs"
              }`}>
                {t.features.card3Log1}
              </div>
              <div className={`p-2 rounded-lg truncate border ${
                isDark ? "bg-[var(--cards)] border-[#444444] text-white" : "bg-white border-slate-200/60 text-slate-900 font-medium shadow-2xs"
              }`}>
                {t.features.card3Log2}
              </div>
            </div>
          </ScrollFadeCard>

          {/* Card 04 (Large 2-column span - Theme Aligned) */}
          <ScrollFadeCard 
            className={`md:col-span-2 rounded-[24px] border p-6 sm:p-7.5 relative overflow-hidden flex flex-col justify-between group transition-all duration-300 ${
              isDark
                ? "bg-[#222222] border-[#444444] text-white shadow-xs hover:shadow-md"
                : "bg-white border-slate-200/90 text-slate-900 shadow-xs hover:shadow-md"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-5 sm:mb-6">
                <span className={`text-[11px] font-extrabold tracking-widest uppercase px-3 py-1 rounded-full ${
                  isDark ? "bg-indigo-950/80 text-[var(--status-info)] border border-indigo-800/40" : "bg-indigo-100 text-[var(--status-info)]"
                }`}>
                  {t.features.card4Badge}
                </span>
                <span className={`text-2xl font-extrabold ${isDark ? "text-white/20" : "text-slate-300"}`}>04</span>
              </div>
              <h3 className={`text-xl sm:text-2xl font-extrabold mb-2 tracking-tight ${
                isDark ? "text-white" : "text-slate-900"
              }`}>
                {t.features.card4Title}
              </h3>
              <p className={`text-xs sm:text-sm max-w-xl leading-relaxed mb-6 ${
                isDark ? "text-[var(--text-muted)]" : "text-slate-500"
              }`}>
                {t.features.card4Desc}
              </p>
            </div>

            {/* Visual Time Slot Heatmap */}
            <div className={`rounded-xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
              isDark ? "bg-[#2C2C2C] border-[#444444]" : "bg-slate-50 border-slate-200/80"
            }`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                  isDark ? "bg-[var(--cards)] text-white" : "bg-[#222222] text-white"
                }`}>
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className={`text-xs sm:text-sm font-bold ${isDark ? "text-white" : "text-slate-900"}`}>{t.features.card4TitleBox}</div>
                  <div className={`text-[11px] ${isDark ? "text-[var(--text-muted)]" : "text-slate-500"}`}>{t.features.card4SubBox}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border ${
                  isDark
                    ? "bg-emerald-950/60 text-[var(--status-success-badge-text)] border-emerald-800/40"
                    : "bg-emerald-50 text-[var(--status-success-badge-text)] border-emerald-200/60"
                }`}>
                  {t.features.card4BadgeBox}
                </span>
              </div>
            </div>
          </ScrollFadeCard>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. FAQ SECTION (Accordion)                                */}
      {/* ========================================================= */}
      <section id="faq" className="min-h-svh pt-32 md:pt-44 pb-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <motion.h2 
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`text-3xl sm:text-5xl font-extrabold tracking-tight mb-3 ${
              isDark ? "text-white" : "text-[var(--text-primary)]"
            }`}
          >
            {t.faq.heading}
          </motion.h2>
          <motion.p 
            initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
            whileInView={{ clipPath: "inset(0% 0% 0% 0%)" }}
            viewport={{ once: false, amount: 0.25, margin: "-75px 0px -40px 0px" }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={`text-base sm:text-lg ${
              isDark ? "text-[var(--text-muted)]" : "text-[var(--text-muted)]"
            }`}
          >
            {t.faq.subtitle}
          </motion.p>
        </div>

        {/* Accordion List */}
        <div className="space-y-4">
          {t.faq.items.map((faq, index) => {
            const isOpen = activeFaq === index;
            return (
              <ScrollFadeCard
                key={index}
                className={`rounded-3xl border overflow-hidden shadow-xs transition-all ${
                  isDark ? "bg-[#222222] border-[#444444]" : "bg-white border-slate-200/90 shadow-xs"
                }`}
              >
                <button
                  onClick={() => setActiveFaq(isOpen ? null : index)}
                  className={`w-full text-left p-6 sm:p-7 flex items-center justify-between gap-4 font-bold text-base sm:text-lg transition-colors ${
                    isDark ? "text-white hover:text-[var(--status-info)]" : "text-slate-900 hover:text-[var(--status-info)]"
                  }`}
                >
                  <span>{faq.q}</span>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isOpen ? "bg-[var(--accent)] text-[var(--accent-foreground)]" : isDark ? "bg-[var(--cards)] text-[#E4E4E7]" : "bg-slate-100 text-slate-600"
                  }`}>
                    {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </div>
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                    >
                      <div className={`px-6 sm:px-7 pb-6 sm:pb-7 text-sm sm:text-base leading-relaxed border-t pt-4 ${
                        isDark ? "text-[#E4E4E7] border-[#444444]" : "text-slate-600 border-slate-100"
                      }`}>
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </ScrollFadeCard>
            );
          })}
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. FINAL CTA BANNER                                       */}
      {/* ========================================================= */}
      <section className="min-h-svh flex flex-col pt-[12vh] px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-6xl mx-auto">
        {/* Large Rounded CTA Banner (Reduced by 1/8, half spacing & half shadow) */}
        <motion.div 
          initial={{ opacity: 0, y: 36, scale: 0.97 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className={`relative overflow-hidden rounded-[32px] p-7 sm:rounded-[42px] sm:p-14 ${
            isDark
              ? "border border-[#444444] bg-[#383838] text-white shadow-[0_24px_70px_-30px_rgba(0,0,0,0.45)]"
              : "bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xl"
          }`}
        >
          {/* Ambient Glowing Blobs */}
          <div className={`pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full blur-3xl ${isDark ? "bg-white/[0.035]" : "bg-[var(--accent-foreground)]/10"}`} />
          <div className={`pointer-events-none absolute -bottom-20 -left-20 h-80 w-80 rounded-full blur-3xl ${isDark ? "bg-white/[0.035]" : "bg-[var(--accent-foreground)]/10"}`} />

          <div className="relative z-10 max-w-2xl mx-auto text-center">
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-5 leading-tight">
              {t.cta.heading}
            </h2>
            <p className="text-sm sm:text-lg mb-8 max-w-xl mx-auto leading-relaxed opacity-80">
              {t.cta.subtitle}
            </p>

            {/* Corporate Email Input CTA */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-sm mx-auto mb-5">
              <input
                type="email"
                placeholder={t.cta.placeholder}
                className="w-full px-4.5 py-3.5 rounded-full bg-[var(--input-bg)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-control)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-foreground)] text-xs sm:text-sm"
              />
              <Link
                href="/auth/login"
                className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-[var(--accent-foreground)] text-[var(--accent)] font-extrabold text-xs sm:text-sm hover:opacity-90 hover:scale-105 active:scale-95 transition-all shrink-0 shadow-md text-center cursor-pointer"
              >
                {t.cta.button}
              </Link>
            </div>

            {/* Guarantee Bullets */}
            <div className="flex flex-wrap items-center justify-center gap-5 text-[11px] sm:text-xs opacity-80">
              <span className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 opacity-80" /> {t.cta.bullet1}</span>
              <span className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 opacity-80" /> {t.cta.bullet2}</span>
              <span className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 opacity-80" /> {t.cta.bullet3}</span>
            </div>
          </div>
        </motion.div>
        </div>

      {/* ========================================================= */}
      {/* 7. GLOBAL FOOTER (LOCKED AT THE VERY BOTTOM OF PAGE)      */}
      {/* ========================================================= */}
      <footer className={`w-full border-t pt-12 pb-12 px-4 sm:px-6 lg:px-8 mt-auto transition-colors ${
        isDark ? "border-[#444444] bg-[#2C2C2C]" : "border-slate-200 bg-white/80 backdrop-blur-md"
      }`}>
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-5 gap-8 mb-12">
            {/* Col 1: Brand Info */}
            <div className="col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <img
                  src={getDawhLogo(theme, "horizontal")}
                  alt="DAWH"
                  className="h-7 sm:h-8 w-auto object-contain"
                />
              </div>
              <p className={`text-sm max-w-sm leading-relaxed mb-6 ${
                isDark ? "text-[var(--text-muted)]" : "text-slate-500"
              }`}>
                {t.footer.desc}
              </p>
              <div className="flex items-center gap-3">
                <a href="#instagram" className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isDark ? "bg-[var(--cards)] hover:bg-[#383838] text-[#E4E4E7] hover:text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900"
                }`}>
                  <InstagramIcon className="w-4 h-4" />
                </a>
                <a href="#tiktok" className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isDark ? "bg-[var(--cards)] hover:bg-[#383838] text-[#E4E4E7] hover:text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900"
                }`}>
                  <TikTokIcon className="w-4 h-4" />
                </a>
                <a href="#youtube" className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isDark ? "bg-[var(--cards)] hover:bg-[#383838] text-[#E4E4E7] hover:text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900"
                }`}>
                  <YouTubeIcon className="w-4 h-4" />
                </a>
                <a href="#x" className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isDark ? "bg-[var(--cards)] hover:bg-[#383838] text-[#E4E4E7] hover:text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900"
                }`}>
                  <XIcon className="w-4 h-4" />
                </a>
                <a href="#linkedin" className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  isDark ? "bg-[var(--cards)] hover:bg-[#383838] text-[#E4E4E7] hover:text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900"
                }`}>
                  <LinkedInIcon className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* Col 2: Product */}
            <div>
              <h4 className={`text-xs font-bold uppercase tracking-wider mb-4 ${isDark ? "text-[var(--text-muted)]" : "text-slate-500"}`}>{t.footer.colProduct}</h4>
              <ul className={`space-y-2.5 text-sm ${isDark ? "text-[var(--text-muted)]" : "text-slate-600"}`}>
                <li><a href="#features" className="hover:text-[var(--status-info)] transition-colors">HP Datacenter</a></li>
                <li><a href="#features" className="hover:text-[var(--status-info)] transition-colors">Warehouse ERP</a></li>
                <li><a href="#analytics" className="hover:text-[var(--status-info)] transition-colors">Reports & Auditing</a></li>
                <li><a href="#features" className="hover:text-[var(--status-info)] transition-colors">API Gateway</a></li>
                <li><a href="#pricing" className="hover:text-[var(--status-info)] transition-colors">Enterprise Security</a></li>
              </ul>
            </div>

            {/* Col 3: Organization */}
            <div>
              <h4 className={`text-xs font-bold uppercase tracking-wider mb-4 ${isDark ? "text-[var(--text-muted)]" : "text-slate-500"}`}>{t.footer.colOrg}</h4>
              <ul className={`space-y-2.5 text-sm ${isDark ? "text-[var(--text-muted)]" : "text-slate-600"}`}>
                <li><a href="#about" className="hover:text-[var(--status-info)] transition-colors">{t.footer.aboutUs}</a></li>
                <li>
                  <a href="#careers" className="hover:text-[var(--status-info)] transition-colors flex items-center gap-1.5">
                    {t.footer.careers}
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      isDark ? "bg-indigo-950/80 text-[var(--status-info)]" : "bg-indigo-100 text-[var(--status-info)]"
                    }`}>
                      {t.footer.hiring}
                    </span>
                  </a>
                </li>
                <li><a href="#press" className="hover:text-[var(--status-info)] transition-colors">{t.footer.network}</a></li>
                <li><a href="#blog" className="hover:text-[var(--status-info)] transition-colors">{t.footer.caseStudies}</a></li>
                <li><a href="#contact" className="hover:text-[var(--status-info)] transition-colors">{t.footer.contactSales}</a></li>
              </ul>
            </div>

            {/* Col 4: Legal & Trust */}
            <div>
              <h4 className={`text-xs font-bold uppercase tracking-wider mb-4 ${isDark ? "text-[var(--text-muted)]" : "text-slate-500"}`}>{t.footer.colLegal}</h4>
              <ul className={`space-y-2.5 text-sm ${isDark ? "text-[var(--text-muted)]" : "text-slate-600"}`}>
                <li><a href="#privacy" className="hover:text-[var(--status-info)] transition-colors">{t.footer.privacy}</a></li>
                <li><a href="#terms" className="hover:text-[var(--status-info)] transition-colors">{t.footer.terms}</a></li>
                <li><a href="#security" className="hover:text-[var(--status-info)] transition-colors">{t.footer.security}</a></li>
                <li><a href="#api" className="hover:text-[var(--status-info)] transition-colors">{t.footer.status}</a></li>
                <li><a href="#cookie" className="hover:text-[var(--status-info)] transition-colors">{t.footer.compliance}</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className={`pt-8 border-t flex flex-col sm:flex-row items-center justify-between text-xs gap-3 ${
            isDark ? "border-[#444444] text-[var(--text-muted)]" : "border-slate-200 text-slate-400"
          }`}>
            <p>© {new Date().getFullYear()} DAWH Platform Inc. {t.footer.copyright}</p>
            <p>{t.footer.tagline}</p>
          </div>
        </div>
      </footer>
      </section>

      {/* Bottom-Right Floating Island: Theme & Language Buttons (Lighter Elevated Island) */}
      <div className={`fixed bottom-5 sm:bottom-6 right-5 sm:right-6 z-50 flex items-center gap-1 p-1.5 rounded-full backdrop-blur-xl shadow-xl transition-all ${
        isDark
          ? "bg-[var(--cards)]/95 border border-[#444444] text-white shadow-black/40 hover:border-[#444444]"
          : "bg-white/95 border border-slate-200 text-slate-800 shadow-slate-300/40"
      }`}>
        {/* Theme Button */}
        <button
          type="button"
          onClick={toggleTheme}
          className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors active:scale-95 ${
            isDark
              ? "text-white/85 hover:text-white hover:bg-white/10"
              : "text-slate-700 hover:text-slate-950 hover:bg-slate-100"
          }`}
          title={isThai ? (isDark ? "เปลี่ยนเป็นโหมดสว่าง" : "เปลี่ยนเป็นโหมดมืด") : (isDark ? "Switch to Light Mode" : "Switch to Dark Mode")}
          aria-label="Theme toggle"
        >
          {isDark ? <Sun className="w-4 h-4 text-white" /> : <Moon className="w-4 h-4 text-slate-800" />}
        </button>

        <div className={`w-[1px] h-4 ${isDark ? "bg-white/20" : "bg-slate-200"}`} />

        {/* Language Button */}
        <button
          type="button"
          onClick={() => setAppLanguage(isThai ? "EN" : "TH")}
          className={`flex items-center gap-1.5 px-3 h-9 rounded-full text-xs font-semibold transition-colors active:scale-95 ${
            isDark
              ? "text-white/85 hover:text-white hover:bg-white/10"
              : "text-slate-700 hover:text-slate-950 hover:bg-slate-100"
          }`}
          title={isThai ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
          aria-label="Language selector"
        >
          <Globe className={`w-4 h-4 ${isDark ? "text-white" : "text-slate-800"}`} />
          <span className={`font-medium ${isDark ? "text-white" : "text-slate-900"}`}>{appLang}</span>
        </button>
      </div>
      </div>
    </div>
  );
}

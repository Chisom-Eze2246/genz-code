/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, FormEvent, ReactNode, CSSProperties, MouseEvent } from 'react';
import {
  Check,
  MessageSquare,
  MessageCircle,
  Phone,
  Mail,
  Menu,
  X,
  ChevronDown,
  CreditCard,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Plus,
  Rocket,
  Users,
  Clock3,
  ShieldCheck,
  MousePointer2,
  Upload,
  PenLine,
  Smile,
  Image as ImageIcon,
  Sparkles,
  KeyRound,
  ShoppingBag,
  Heart,
  TrendingUp,
  Zap,
  Paperclip,
  CircleDollarSign,
  Code2,
  Globe,
  Star,
  HelpCircle,
  Palette,
  Smartphone,
  Search,
  BarChart3,
  Lock,
  Target,
  Layers,
  Bell,
  Megaphone,
  Store,
  Gauge,
  Send,
  CalendarCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ServiceEstimator, EstimateData } from './components/ServiceEstimator';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLeadsModal } from './components/AdminLeadsModal';
import { LegalModal, LegalTab } from './components/LegalModal';
import { TurnstileWidget } from './components/TurnstileWidget';
import {
  ThankYouPage,
  SubmittedBookingSummary,
  PaymentReceiptState,
} from './components/ThankYouPage';
import { useReveal } from './hooks/useReveal';
import { BlurText, useInView } from './components/Iridescent';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  db,
  BOOKING_LIMITS,
  WEBSITE_TYPES,
  WebsiteType,
  OperationType,
  handleFirestoreError,
} from './firebase';
import Lenis from 'lenis';
import { getPaystackPaymentUrl, getDepositInfo } from './paystack';
import {
  checkClientBookingRateLimit,
  recordClientBookingAttempt,
} from './utils/rateLimit';
import { initGoogleAnalytics, trackEvent, trackPageView } from './utils/analytics';

const WHATSAPP_URL =
  'https://wa.me/2348077355546?text=Hello%20GENZ%20CODE%2C%20I%20would%20like%20to%20inquire%20about%20building%20a%20website%20for%20my%20business.';

const IMG = {
  smp: '/assets/aistudio/Screenshot_2026-11-27_163914_378e5e02.png',
  smpAlt: '/assets/aistudio/Screenshot_2026-11-10_154712_cb05635f.png',
  candence: '/assets/aistudio/image_8f4e560d.png',
  candenceHero: '/assets/aistudio/Screenshot_2026-11-10_154853_b38616ce.png',
  smpLive: '/assets/work/smp-desktop.png',
  smpMobile: '/assets/work/smp-mobile.png',
};

const C = {
  white: '#f5f5f2',
  yellow: '#f4f07e',
  lav: '#9b8cff',
  mint: '#6be08f',
  green: '#4fbf73',
  orchid: '#de78f5',
};

/* ================================================================== */
/* MOTION HELPERS                                                      */
/* ================================================================== */
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Scroll listener batched to one call per frame. */
function useScrollFrame(cb: () => void) {
  const cbRef = useRef(cb);
  cbRef.current = cb;
  useEffect(() => {
    let raf = 0;
    const run = () => {
      raf = 0;
      cbRef.current();
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    run();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
}

/** 0 → 1 while a tall section's sticky child is pinned (top of section at top of viewport → its end). */
function useStickyProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [p, setP] = useState(0);
  useScrollFrame(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    setP(total > 0 ? clamp01(-r.top / total) : 0);
  });
  return { ref, p: reducedMotion() ? 1 : p };
}

/** 0 when the element's top meets the bottom of the viewport, 1 once it has travelled `span` of a screen. */
function useEnterProgress<T extends HTMLElement>(span = 0.85) {
  const ref = useRef<T>(null);
  const [p, setP] = useState(0);
  useScrollFrame(() => {
    const el = ref.current;
    if (!el) return;
    const vh = window.innerHeight;
    setP(clamp01((vh - el.getBoundingClientRect().top) / (vh * span)));
  });
  return { ref, p: reducedMotion() ? 1 : p };
}

function useViewport() {
  const [size, setSize] = useState({ w: 1440, h: 900 });
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return size;
}

/** Counts up from 0 to `to` after `delay` ms. */
function useCountUp(to: number, { delay = 0, duration = 1600, play = true } = {}) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!play) return;
    if (reducedMotion()) {
      setV(to);
      return;
    }
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (t: number) => {
      const k = clamp01((t - start) / duration);
      setV(to * easeOut(k));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, duration, play]);
  return v;
}

const RevealBlock = ({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) => {
  const { ref, isVisible } = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} style={style} className={`reveal ${isVisible ? 'reveal-visible' : ''} ${className}`}>
      {children}
    </div>
  );
};

/** "— STEP 1 —" style label. */
const Label = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <p className={`text-[11px] font-medium uppercase tracking-[0.2em] text-black/45 ${className}`}>
    — {children} —
  </p>
);

/** Section heading whose letters blur in once it scrolls into view. */
/* ================================================================== */
/* ICON TILE — the accent colours live here, always behind an icon     */
/* ================================================================== */
type Accent = 'yellow' | 'lav' | 'mint' | 'orchid' | 'sky' | 'ink' | 'plain';
const ACCENT_BG: Record<Accent, string> = {
  yellow: 'var(--yellow)',
  lav: 'var(--lav)',
  mint: 'var(--mint)',
  orchid: 'var(--orchid)',
  sky: 'var(--sky)',
  ink: 'var(--ink)',
  plain: '#f4f4f2',
};

const IconTile = ({
  icon: Icon,
  accent = 'yellow',
  size = 44,
  radius = 0.3,
  className = '',
  style,
}: {
  icon: LucideIcon;
  accent?: Accent;
  size?: number;
  radius?: number;
  className?: string;
  style?: CSSProperties;
}) => (
  <span
    aria-hidden="true"
    className={`inline-grid place-items-center shrink-0 ${accent === 'plain' ? 'ring-1 ring-black/[0.08]' : ''} ${className}`}
    style={{
      width: size,
      height: size,
      borderRadius: size * radius,
      background: ACCENT_BG[accent],
      color: accent === 'ink' ? '#fff' : '#0b0b0c',
      boxShadow: accent === 'plain' ? undefined : '0 10px 24px -14px rgba(10,10,20,0.35), inset 0 1px 0 rgba(255,255,255,0.45)',
      ...style,
    }}
  >
    <Icon size={Math.round(size * 0.46)} strokeWidth={2} />
  </span>
);

const Heading = ({
  lines,
  className = '',
  center = true,
  size = 'clamp(2.2rem, 4.6vw, 3.9rem)',
}: {
  lines: string[];
  className?: string;
  center?: boolean;
  size?: string;
}) => {
  const { ref, inView } = useInView<HTMLHeadingElement>('0px 0px -15% 0px');
  return (
    <h2
      ref={ref}
      className={`font-medium tracking-[-0.035em] leading-[1.04] text-[var(--ink)] ${center ? 'text-center' : ''} ${className}`}
      style={{ fontSize: size }}
    >
      {lines.map((l, i) => (
        <BlurText key={l} text={l} className="block" play={inView} delay={i * 260} step={22} />
      ))}
    </h2>
  );
};

/* ================================================================== */
/* NAV                                                                 */
/* ================================================================== */
const NAV_LINKS = [
  { name: 'Home', href: '#top', id: 'top' },
  { name: 'How it works', href: '#how', id: 'how' },
  { name: 'Work', href: '#work', id: 'work' },
  { name: 'Pricing', href: '#pricing', id: 'pricing' },
  { name: 'FAQ', href: '#faq', id: 'faq' },
];

const Logo = ({ className = '' }: { className?: string }) => (
  <span className={`font-logo uppercase leading-none ${className}`}>Genz.Code</span>
);

const Navbar = ({
  isThankYouPage = false,
  onNavigateHome,
}: {
  isThankYouPage?: boolean;
  onNavigateHome?: (hash?: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('top');
  const toggleRef = useRef<HTMLButtonElement>(null);

  useScrollFrame(() => {
    if (isThankYouPage) return;
    const vh = window.innerHeight;
    let current = 'top';
    for (const l of NAV_LINKS) {
      const el = document.getElementById(l.id);
      if (el && el.getBoundingClientRect().top <= vh * 0.4) current = l.id;
    }
    setActive(current);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleNavClick = (e: MouseEvent<HTMLAnchorElement>, hash?: string) => {
    setOpen(false);
    if (isThankYouPage && onNavigateHome) {
      e.preventDefault();
      onNavigateHome(hash);
    }
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 px-4 md:px-8 pt-4">
      <nav aria-label="Primary navigation" className="relative h-11 flex items-center justify-between gap-4">
        <a
          href={isThankYouPage ? '/' : '#top'}
          onClick={(e) => handleNavClick(e)}
          className="inline-flex items-center min-h-[44px] text-[var(--ink)] text-[22px]"
          aria-label="GENZ CODE home"
        >
          <BlurText text="GENZ.CODE" className="font-logo uppercase leading-none" delay={0} step={45} />
        </a>

        <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 items-center gap-0.5 p-1 rounded-full bg-white/80 ring-1 ring-black/[0.08] shadow-[0_8px_24px_-16px_rgba(10,10,20,0.3)] backdrop-blur-md">
          {NAV_LINKS.map((l, i) => {
            const on = !isThankYouPage && active === l.id;
            return (
              <a
                key={l.id}
                href={isThankYouPage ? `/${l.href}` : l.href}
                onClick={(e) => handleNavClick(e, l.href)}
                style={{ animationDelay: `${120 + i * 90}ms` }}
                aria-current={on ? 'true' : undefined}
                className={`fade-up h-8 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[13px] transition-colors ${
                  on ? 'bg-black/[0.09] text-[var(--ink)]' : 'text-black/55 hover:text-[var(--ink)]'
                }`}
              >
                {on && <span className="w-1.5 h-1.5 rounded-full bg-[var(--lav-deep)]" />}
                {l.name}
              </a>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-2">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp"
            onClick={() => trackEvent('contact_whatsapp', { location: 'nav' })}
            className="fade-up w-9 h-9 rounded-full grid place-items-center text-black/80 hover:text-[var(--ink)] hover:bg-black/[0.06] transition-colors"
            style={{ animationDelay: '600ms' }}
          >
            <MessageCircle size={16} />
          </a>
          <a
            href="mailto:hello@genzcode.org"
            aria-label="Email"
            className="fade-up w-9 h-9 rounded-full grid place-items-center text-black/80 hover:text-[var(--ink)] hover:bg-black/[0.06] transition-colors"
            style={{ animationDelay: '680ms' }}
          >
            <Mail size={16} />
          </a>
          <a
            href={isThankYouPage ? '/#booking' : '#booking'}
            onClick={(e) => handleNavClick(e, '#booking')}
            className="pop h-10 pl-1 pr-4 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#2a2a2c] transition-colors"
            style={{ animationDelay: '800ms' }}
          >
            <IconTile icon={Rocket} accent="yellow" size={32} radius={0.5} />
            Get a quote
          </a>
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="md:hidden w-11 h-11 rounded-full grid place-items-center text-[var(--ink)] bg-black/[0.06] ring-1 ring-black/10"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={open}
          aria-controls="mobile-nav-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {open && (
        <div
          id="mobile-nav-menu"
          className="md:hidden mt-3 rounded-[24px] bg-[#f4f4f2]/95 backdrop-blur-xl ring-1 ring-black/10 p-3 flex flex-col"
        >
          {NAV_LINKS.map((l) => (
            <a
              key={l.id}
              href={isThankYouPage ? `/${l.href}` : l.href}
              onClick={(e) => handleNavClick(e, l.href)}
              className="min-h-[48px] px-4 rounded-2xl flex items-center justify-between text-base text-[var(--ink)] hover:bg-black/[0.05]"
            >
              {l.name}
              <ArrowUpRight size={16} className="text-black/40" />
            </a>
          ))}
          <a
            href={isThankYouPage ? '/#booking' : '#booking'}
            onClick={(e) => handleNavClick(e, '#booking')}
            className="mt-2 min-h-[52px] rounded-full bg-[var(--ink)] text-white font-medium flex items-center justify-center gap-2"
          >
            <Rocket size={15} /> Get a quote
          </a>
        </div>
      )}
    </header>
  );
};

/* ================================================================== */
/* HERO                                                                */
/* ================================================================== */
/** Floating product cluster above the headline; pieces pop in one after another. */
const HERO_ICONS: Array<{ icon: LucideIcon; accent: Accent; x: number; y: number; s: number }> = [
  { icon: CreditCard, accent: 'mint', x: 24, y: 22, s: 50 },
  { icon: MessageCircle, accent: 'lav', x: 14, y: 62, s: 44 },
  { icon: Search, accent: 'sky', x: 33, y: 80, s: 38 },
  { icon: BarChart3, accent: 'orchid', x: 76, y: 20, s: 46 },
  { icon: Smartphone, accent: 'plain', x: 87, y: 58, s: 42 },
  { icon: ShieldCheck, accent: 'mint', x: 67, y: 82, s: 40 },
  { icon: Globe, accent: 'plain', x: 6, y: 30, s: 34 },
  { icon: Zap, accent: 'yellow', x: 95, y: 26, s: 32 },
];

const HeroCluster = () => (
  <div aria-hidden="true" className="relative mx-auto w-[min(560px,92vw)] aspect-[560/250]">
    {/* soft stage */}
    <div
      className="fade-up absolute left-[21%] top-[6%] w-[58%] h-[88%] rounded-[26px] bg-[#f6f6f4] ring-1 ring-black/[0.06]"
      style={{ animationDelay: '200ms' }}
    >
      <span className="absolute inset-0 rounded-[26px] [background-image:radial-gradient(rgba(0,0,0,0.09)_1px,transparent_1px)] [background-size:14px_14px] opacity-70" />
    </div>

    {/* centre tile */}
    <span className="pop absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ animationDelay: '600ms' }}>
      <IconTile icon={Code2} accent="yellow" size={92} radius={0.28} />
    </span>

    {/* cursor chips */}
    <span className="pop absolute left-[52%] top-[74%] inline-flex items-center" style={{ animationDelay: '1050ms' }}>
      <span className="h-6 px-2.5 rounded-full bg-[var(--ink)] text-white text-[10px] font-semibold inline-flex items-center">design</span>
      <MousePointer2 size={14} className="text-[var(--ink)] -ml-0.5 -mt-5 rotate-[-10deg]" fill="currentColor" />
    </span>
    <span className="pop absolute left-[58%] top-[16%] inline-flex items-center" style={{ animationDelay: '1150ms' }}>
      <MousePointer2 size={14} className="text-[var(--lav-deep)] -mr-0.5 -mt-5 rotate-[80deg]" fill="currentColor" />
      <span className="h-6 px-2.5 rounded-full bg-[var(--lav)] text-black text-[10px] font-semibold inline-flex items-center">launch</span>
    </span>

    {/* orbiting icon tiles */}
    {HERO_ICONS.map((t, i) => (
      <span
        key={i}
        className="pop absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${t.x}%`, top: `${t.y}%`, animationDelay: `${720 + i * 80}ms` }}
      >
        <span className="float-slow block" style={{ animationDelay: `${i * 450}ms` }}>
          <IconTile icon={t.icon} accent={t.accent} size={t.s} />
        </span>
      </span>
    ))}
  </div>
);

const HERO_STATS: Array<{ icon: LucideIcon; accent: Accent; to: number; prefix?: string; suffix: string; label: string }> = [
  { icon: Rocket, accent: 'lav', to: 150, suffix: '+', label: 'Sites launched' },
  { icon: Users, accent: 'mint', to: 5, suffix: '+ yrs', label: 'Building for Nigeria' },
  { icon: Clock3, accent: 'yellow', to: 3, prefix: '2–', suffix: ' wks', label: 'Average launch' },
  { icon: ShieldCheck, accent: 'sky', to: 100, suffix: '%', label: 'Code ownership' },
];

const HeroStat = ({ s, i }: { s: (typeof HERO_STATS)[number]; i: number }) => {
  const v = useCountUp(s.to, { delay: 1500 + i * 120, duration: 1500 });
  return (
    <div className="fade-up flex items-center gap-2.5" style={{ animationDelay: `${1500 + i * 120}ms` }}>
      <IconTile icon={s.icon} accent={s.accent} size={34} />
      <div>
        <p className="text-[var(--ink)] text-base md:text-lg font-semibold tabular-nums leading-none">
          {s.prefix ?? ''}
          {Math.round(v)}
          {s.suffix}
        </p>
        <p className="mt-1 text-[11px] text-black/45 leading-none">{s.label}</p>
      </div>
    </div>
  );
};

const Hero = () => {
  const ref = useRef<HTMLDivElement>(null);

  // On scroll the hero drifts up and dims into blur, like the reference.
  useScrollFrame(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const p = clamp01(window.scrollY / (window.innerHeight * 0.75));
    el.style.transform = `translate3d(0, ${-p * 110}px, 0)`;
    el.style.opacity = String(1 - p * 0.9);
    el.style.filter = p > 0.01 ? `blur(${p * 8}px)` : '';
  });

  return (
    <section id="top" aria-label="Introduction" className="relative min-h-[100svh] flex flex-col">
      <div ref={ref} className="flex-1 flex flex-col items-center justify-center pt-24 pb-16 px-5 will-change-transform">
        <HeroCluster />

        <h1
          className="mt-6 md:mt-8 text-center text-[var(--ink)] font-medium tracking-[-0.035em] leading-[1.04]"
          style={{ fontSize: 'clamp(2.3rem, 5vw, 4.4rem)' }}
        >
          <BlurText text="Websites that grow" className="block" delay={350} step={26} />
          <span className="block">
            <span
              aria-hidden="true"
              className="pop inline-flex items-center align-middle mr-[0.25em] -mt-[0.1em]"
              style={{ animationDelay: '820ms' }}
            >
              <span className="w-[0.78em] h-[0.78em] rounded-full bg-[var(--ink)] grid place-items-center text-[0.36em] font-bold text-white">
                ₦
              </span>
              <span className="w-[0.78em] h-[0.78em] -ml-[0.22em] rounded-full bg-[var(--yellow)] grid place-items-center text-black">
                <ArrowUpRight className="w-[0.42em] h-[0.42em]" strokeWidth={2.6} />
              </span>
            </span>
            <BlurText text="Nigerian businesses" delay={820} step={26} />
          </span>
        </h1>

        <p className="fade-up mt-5 text-center max-w-md text-[15px] leading-relaxed text-black/45" style={{ animationDelay: '1300ms' }}>
          Design, build and launch a fast website in weeks.
          <br className="hidden sm:block" /> Paystack-ready, mobile-first and fully yours.
        </p>

        <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-x-10 gap-y-5">
          {HERO_STATS.map((s, i) => (
            <HeroStat key={s.label} s={s} i={i} />
          ))}
        </div>

        <div className="fade-up mt-10 flex flex-wrap items-center justify-center gap-2.5" style={{ animationDelay: '2000ms' }}>
          <a
            href="#booking"
            className="h-12 pl-1.5 pr-5 rounded-full bg-[var(--ink)] text-white text-sm font-medium inline-flex items-center gap-2.5 hover:bg-[#2a2a2c] transition-colors"
          >
            <IconTile icon={Rocket} accent="yellow" size={36} radius={0.5} /> Get a quote
          </a>
          <a
            href="#work"
            className="h-11 px-5 rounded-full bg-black/[0.06] ring-1 ring-black/10 text-[var(--ink)] text-sm font-medium inline-flex items-center gap-2 hover:bg-black/10 transition-colors"
          >
            <ArrowRight size={15} /> See our work
          </a>
        </div>
      </div>

      <div className="fade-up absolute bottom-5 inset-x-0 px-5 md:px-8 flex justify-between text-[10px] leading-tight text-black/30" style={{ animationDelay: '2200ms' }}>
        <p>
          Lagos, Nigeria
          <br />
          Mon–Fri · 9am–6pm WAT
        </p>
        <p className="text-right">
          © {new Date().getFullYear()} GENZ CODE
          <br />
          All rights reserved
        </p>
      </div>
    </section>
  );
};

/* ================================================================== */
/* "3 STEPS TO LAUNCH" — slides in from the left, letters scrub in      */
/* ================================================================== */
const INTRO_STEPS: Array<{ icon: LucideIcon; accent: Accent; n: string; t: string }> = [
  { icon: MessageCircle, accent: 'lav', n: '01', t: 'Brief' },
  { icon: Code2, accent: 'yellow', n: '02', t: 'Build' },
  { icon: Rocket, accent: 'mint', n: '03', t: 'Launch' },
];

const StepsIntro = () => {
  const { ref, p } = useStickyProgress<HTMLElement>();
  const parts = [
    { t: '3 Steps to ', chip: false },
    { t: 'LAUNCH ', chip: false },
    { t: 'FAST', chip: true },
  ];
  const total = parts.reduce((n, x) => n + x.t.length, 0);
  let idx = 0;
  const slide = easeOut(clamp01(p / 0.4));
  const out = clamp01((p - 0.84) / 0.14);
  const line = easeInOut(clamp01((p - 0.38) / 0.3));

  return (
    <section id="how" ref={ref} aria-label="Three steps to launch" className="relative h-[230vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div
          className="container-apple h-full flex flex-col justify-center"
          style={{ opacity: 1 - out, filter: out ? `blur(${out * 8}px)` : undefined, transform: `translate3d(0, ${-out * 40}px, 0)` }}
        >
          <h2
            aria-label="3 Steps to launch, fast"
            className="whitespace-nowrap font-medium tracking-[-0.035em] leading-none text-[var(--ink)]"
            style={
              {
                fontSize: 'clamp(2.4rem, 6.4vw, 6rem)',
                '--p': p,
                transform: `translate3d(${(slide - 1) * 70}vw, 0, 0)`,
              } as CSSProperties
            }
          >
            {parts.map((part) => (
              <span
                key={part.t}
                aria-hidden="true"
                className={part.chip ? 'inline-block rounded-[0.18em] bg-[var(--yellow)] px-[0.18em] ml-[0.05em]' : ''}
                style={part.chip ? { opacity: clamp01((p - (idx / total) * 0.34) / 0.05), transform: `scaleX(${0.7 + 0.3 * clamp01((p - (idx / total) * 0.34) / 0.08)})`, transformOrigin: 'left' } : undefined}
              >
                {Array.from(part.t).map((ch) => {
                  const i = idx++;
                  const f = i / total;
                  return (
                    <span key={i} className="scrub-char" style={{ '--r': f * 0.34, '--o': 9 } as CSSProperties}>
                      {ch}
                    </span>
                  );
                })}
              </span>
            ))}
          </h2>

          {/* the three steps slide in from the left on one rail */}
          <div className="relative mt-12 md:mt-16 max-w-[820px]">
            <span
              aria-hidden="true"
              className="absolute left-6 right-6 top-6 h-px bg-black/15 origin-left"
              style={{ transform: `scaleX(${line})` }}
            />
            <ol className="relative grid grid-cols-3 gap-4">
              {INTRO_STEPS.map((s, i) => {
                const k = easeOut(clamp01((p - 0.3 - i * 0.09) / 0.2));
                return (
                  <li
                    key={s.n}
                    className="flex flex-col items-start"
                    style={{ opacity: k, transform: `translate3d(${(k - 1) * 40}vw, 0, 0)` }}
                  >
                    <IconTile icon={s.icon} accent={s.accent} size={48} />
                    <span className="mt-3 text-[11px] tracking-[0.14em] text-black/40">STEP {s.n}</span>
                    <span className="text-[15px] md:text-lg font-semibold text-[var(--ink)]">{s.t}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ================================================================== */
/* STEPS — sticky; each visual slides in from the left, text rises     */
/* ================================================================== */
const STEP_VISUALS: Array<{ center: LucideIcon; accent: Accent; ring: Array<[LucideIcon, Accent]>; caption: string }> = [
  {
    center: MessageCircle,
    accent: 'lav',
    ring: [
      [PenLine, 'plain'],
      [Target, 'yellow'],
      [Users, 'plain'],
      [Upload, 'mint'],
      [CalendarCheck, 'plain'],
      [Sparkles, 'orchid'],
    ],
    caption: 'Brief received · quote in 24h',
  },
  {
    center: Code2,
    accent: 'yellow',
    ring: [
      [Palette, 'orchid'],
      [Smartphone, 'plain'],
      [Layers, 'sky'],
      [CreditCard, 'mint'],
      [Gauge, 'plain'],
      [ShieldCheck, 'lav'],
    ],
    caption: 'Preview v3 ready for review',
  },
  {
    center: Rocket,
    accent: 'mint',
    ring: [
      [TrendingUp, 'yellow'],
      [Globe, 'plain'],
      [Search, 'sky'],
      [BarChart3, 'orchid'],
      [Bell, 'plain'],
      [Star, 'lav'],
    ],
    caption: 'Live · revenue this month',
  },
];

const StepVisual = ({ i, live }: { i: number; live: boolean }) => {
  const v = STEP_VISUALS[i];
  const revenue = useCountUp(1466662, { duration: 2200, play: live && i === 2 });
  return (
    <div className="relative w-full max-w-[460px] aspect-square rounded-[32px] bg-[#f6f6f4] ring-1 ring-black/[0.06] overflow-hidden">
      <span className="absolute inset-0 [background-image:radial-gradient(rgba(0,0,0,0.08)_1px,transparent_1px)] [background-size:18px_18px]" />
      {/* orbit guide */}
      <span className="absolute left-1/2 top-1/2 w-[72%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-black/15" />
      <span className="absolute left-1/2 top-1/2 w-[40%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-black/[0.07]" />

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <IconTile icon={v.center} accent={v.accent} size={96} radius={0.28} />
      </div>

      {/* ring of tools: the ring turns, each tile counter-turns to stay upright */}
      <div className="absolute inset-[14%] spin-ring">
        {v.ring.map(([Icon, accent], k) => {
          const a = (k / v.ring.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <span
              key={k}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${50 + Math.cos(a) * 50}%`, top: `${50 + Math.sin(a) * 50}%` }}
            >
              <span className="block spin-ring-rev">
                <IconTile icon={Icon} accent={accent} size={46} />
              </span>
            </span>
          );
        })}
      </div>

      <div className="absolute left-1/2 bottom-5 -translate-x-1/2 h-9 pl-1.5 pr-3.5 rounded-full bg-white ring-1 ring-black/[0.08] shadow-[0_10px_24px_-14px_rgba(10,10,20,0.3)] inline-flex items-center gap-2 whitespace-nowrap text-[12px] font-medium text-[var(--ink)]">
        <span className="w-6 h-6 rounded-full bg-[var(--ink)] text-white grid place-items-center">
          <Check size={12} strokeWidth={3} />
        </span>
        {v.caption}
        {i === 2 && <span className="tabular-nums font-semibold">₦{Math.round(revenue).toLocaleString('en-NG')}</span>}
      </div>
    </div>
  );
};

const STEP_TAGS: Array<[string, Accent]> = [
  ['Portfolio', 'plain'],
  ['Business site', 'yellow'],
  ['E-commerce', 'orchid'],
  ['Web app', 'mint'],
  ['Booking', 'lav'],
  ['Blog', 'plain'],
  ['Dashboards', 'yellow'],
  ['Paystack', 'mint'],
  ['SEO', 'sky'],
  ['WhatsApp', 'mint'],
  ['Analytics', 'orchid'],
];

const Tag = ({ t, accent }: { t: string; accent: Accent }) => (
  <span className="h-7 pl-2 pr-2.5 rounded-lg bg-black/[0.04] ring-1 ring-black/[0.06] text-[12px] font-medium text-[var(--ink)] inline-flex items-center gap-1.5">
    <span className="w-2 h-2 rounded-[3px]" style={{ background: accent === 'plain' ? '#c9c9c5' : ACCENT_BG[accent] }} />
    {t}
  </span>
);

const InsightRow = () => (
  <>
    <div className="mt-10 flex flex-wrap gap-1.5">
      <Tag t="No templates" accent="plain" />
      <Tag t="No lock-in" accent="yellow" />
      <Tag t="Mobile-first" accent="mint" />
    </div>
    <p className="mt-3 text-[15px] text-[var(--ink)]">Insight: no page builders, no bloat, fast on Nigerian networks.</p>
    <a
      href="#booking"
      className="mt-5 self-start h-10 pl-1.5 pr-4 rounded-full bg-[var(--ink)] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#2a2a2c] transition-colors"
    >
      <IconTile icon={Plus} accent="yellow" size={28} radius={0.5} /> Start my project
    </a>
  </>
);

const STEPS: Array<{ title: ReactNode; bullets: ReactNode[]; extra: ReactNode }> = [
  {
    title: (
      <>
        Tell us your <span className="px-1.5 rounded-md bg-[var(--lav)]">vision</span>
      </>
    ),
    bullets: ['Share your goals, audience and must-have pages', 'Get a fixed Naira quote within 24 hours'],
    extra: (
      <div className="mt-12 flex flex-wrap gap-1.5 max-w-md">
        {STEP_TAGS.map(([t, a]) => (
          <Tag key={t} t={t} accent={a} />
        ))}
      </div>
    ),
  },
  {
    title: (
      <>
        We design and
        <br />
        build it <span className="px-1.5 rounded-md bg-[var(--yellow)]">in weeks</span>
      </>
    ),
    bullets: [
      'Custom design, coded from scratch',
      'A live preview link every week',
      'Paystack, WhatsApp and analytics wired in',
      'Revisions until you are happy',
    ],
    extra: <InsightRow />,
  },
  {
    title: (
      <>
        Launch and
        <br />
        watch it <span className="px-1.5 rounded-md bg-[var(--mint)]">grow</span>
      </>
    ),
    bullets: [
      'Domain, hosting and SSL handled for you',
      'Analytics so you see every visitor and sale',
      <strong key="own" className="font-semibold text-[var(--ink)]">You own 100% of the code, forever</strong>,
    ],
    extra: <InsightRow />,
  },
];

const Steps = () => {
  const { ref, p } = useStickyProgress<HTMLElement>();
  const P = p * 3;
  const enter = (i: number) => (i === 0 ? easeOut(clamp01(P / 0.35)) : easeOut(clamp01((P - i + 0.05) / 0.3)));
  const exit = (i: number) => (i === STEPS.length - 1 ? 0 : clamp01((P - i - 0.7) / 0.25));

  return (
    <section ref={ref} aria-label="How it works" className="relative h-[380vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="container-apple h-full grid grid-rows-[1fr_auto] md:grid-rows-1 md:grid-cols-2 items-center gap-6 md:gap-16 pt-20 pb-8">
          <div className="relative h-[42vh] md:h-[min(70vh,520px)]">
            {STEPS.map((_, i) => {
              const e = enter(i);
              const x = exit(i);
              const o = e * (1 - x);
              return (
                <div
                  key={i}
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center md:justify-start"
                  style={{
                    opacity: o,
                    filter: e < 1 || x > 0 ? `blur(${(1 - e) * 10 + x * 8}px)` : undefined,
                    transform: `translate3d(calc(${(e - 1) * 55}vw - ${x * 18}vw), 0, 0) rotate(${(1 - e) * -6}deg)`,
                    pointerEvents: o < 0.5 ? 'none' : undefined,
                  }}
                >
                  <StepVisual i={i} live={o > 0.3} />
                </div>
              );
            })}
          </div>

          <div className="relative h-[40vh] md:h-[min(70vh,520px)]">
            {STEPS.map((s, i) => {
              const e = enter(i);
              const x = exit(i);
              const o = e * (1 - x);
              return (
                <div
                  key={i}
                  aria-hidden={o < 0.5}
                  className="absolute inset-0 flex flex-col justify-center"
                  style={{
                    opacity: o,
                    filter: x > 0 ? `blur(${x * 6}px)` : undefined,
                    transform: `translate3d(0, calc(${(1 - e) * 40}vh - ${x * 40}px), 0)`,
                    pointerEvents: o < 0.5 ? 'none' : undefined,
                  }}
                >
                  <Label>Step {i + 1}</Label>
                  <h3 className="mt-3 text-[var(--ink)] font-semibold tracking-[-0.03em] leading-[1.08]" style={{ fontSize: 'clamp(1.8rem, 3vw, 2.6rem)' }}>
                    {s.title}
                  </h3>
                  <ul className="mt-5 space-y-1.5 text-[14px] text-black/55">
                    {s.bullets.map((b, k) => (
                      <li key={k} className="flex gap-2">
                        <span className="text-black/30">•</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  {s.extra}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ================================================================== */
/* RIBBONS — four giant wavy bands rise, stack, then fold into a label */
/* ================================================================== */
const BANDS = [
  { word: 'brands', fill: '#0b0b0c', ink: '#ffffff' },
  { word: "don't", fill: C.yellow, ink: '#0b0b0c' },
  { word: 'grow', fill: C.lav, ink: '#0b0b0c' },
  { word: 'offline', fill: C.mint, ink: '#0b0b0c' },
];

/*
 * Frame-matched to the reference:
 *  A (p 0 → .5)    thick bands (≈30% of the screen) rise one after another; each new one lands on top of the
 *                  last and pushes the stack up, flattening as it settles; its word slides right along it.
 *  B (p .5 → .66)  the bands shrink into short strips that line up edge to edge in one row (green settles first).
 *  C (p .66 → .76) strips hand over to the label row: white strip → bold "brands", yellow + lavender →
 *                  yellow "→ don't grow" chip, green → green "→ offline" chip.
 *  D (p .76 → .86) the row rises and shrinks into the eyebrow; the heading types in under it.
 */
const Ribbons = () => {
  const { ref, p } = useStickyProgress<HTMLElement>();
  const { w, h } = useViewport();
  const [headingOn, setHeadingOn] = useState(false);
  useEffect(() => {
    if (p > 0.8) setHeadingOn(true);
  }, [p]);

  const narrow = w < 768;
  const s = clamp01(p / 0.5);
  const T0 = h * (narrow ? 0.22 : 0.3); // band thickness while stacked
  const rowY = h * 0.5;
  const Tf = Math.max(34, h * 0.066); // strip thickness in the row
  const fontF = Tf * 0.62;
  const unit = fontF * 0.56; // ≈ one character
  const segW = BANDS.map((b) => (b.word.length + 1.6) * unit);
  const rowW = segW.reduce((a, b) => a + b, 0);
  const segL: number[] = [];
  segW.reduce((x, sw, i) => ((segL[i] = x), x + sw), (w - rowW) / 2);

  const arrive = BANDS.map((_, k) => easeOut(clamp01((s - k * 0.2) / 0.36)));
  const bands = BANDS.map((b, k) => {
    const a = arrive[k];
    const push = arrive.slice(k + 1).reduce((x, v) => x + v, 0);
    const c = easeInOut(clamp01((p - 0.5 - (3 - k) * 0.016) / 0.13));
    const yStack = lerp(h * 1.35, h * 0.66, a) - push * h * 0.2;
    const sign = k % 2 ? -1 : 1;
    const amp = h * (0.2 * (1 - a) + 0.07) * sign * (1 - c);
    const tilt = h * 0.05 * sign * (1 - c);
    const x0 = lerp(-w * 0.15, segL[k], c);
    const x1 = lerp(w * 1.15, segL[k] + segW[k], c);
    const y = lerp(yStack, rowY, c);
    const dx = x1 - x0;
    const d = `M ${x0} ${y + tilt + amp * 0.3} C ${x0 + dx * 0.33} ${y - amp} ${x0 + dx * 0.66} ${y + amp} ${x1} ${y - tilt - amp * 0.3}`;
    const T = lerp(T0, Tf, c);
    const font = T * lerp(0.8, 0.62, c);
    const along = Math.min(68, lerp(14, 40, a) + push * 7);
    return { ...b, d, T, font, offset: lerp(along, 50, c), visible: a > 0 };
  });

  // hand-over from strips to label row
  const fadeStrip = (k: number) => clamp01((p - 0.66 - [0, 0.025, 0.025, 0.055][k]) / 0.03);
  const inBrands = clamp01((p - 0.665) / 0.03);
  const inDont = clamp01((p - 0.69) / 0.035);
  const inOff = clamp01((p - 0.72) / 0.035);
  const up = easeInOut(clamp01((p - 0.77) / 0.09));
  const rowShift = up * (h * 0.22 - rowY);
  const rowScale = 1 - up * 0.58;
  const chipIn = (v: number) => ({ opacity: v, transform: `scaleX(${0.6 + v * 0.4})`, filter: `blur(${(1 - v) * 4}px)` });

  return (
    <section ref={ref} aria-label="Brands don't grow offline" className="relative h-[520vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full" viewBox={`0 0 ${w} ${h}`}>
          {bands.map((b, k) =>
            b.visible ? (
              <g key={b.word} style={{ opacity: 1 - fadeStrip(k) }}>
                <path id={`band-${k}`} d={b.d} fill="none" stroke={b.fill} strokeWidth={b.T} strokeLinecap="butt" />
                <text
                  fill={b.ink}
                  fontSize={b.font}
                  fontWeight={500}
                  textAnchor="middle"
                  dominantBaseline="central"
                  style={{ letterSpacing: '-0.035em' }}
                >
                  <textPath href={`#band-${k}`} startOffset={`${b.offset}%`}>
                    {b.word}
                  </textPath>
                </text>
              </g>
            ) : null,
          )}
        </svg>

        {/* label row → becomes the eyebrow of the next heading */}
        <div
          className="absolute left-1/2 flex items-center gap-[0.4em] font-bold whitespace-nowrap"
          style={{
            top: rowY,
            transform: `translate(-50%, calc(-50% + ${rowShift}px)) scale(${rowScale})`,
            fontSize: Math.min(fontF * 1.08, 44),
            opacity: p < 0.66 ? 0 : 1,
          }}
        >
          <span className="text-[var(--ink)]" style={{ opacity: inBrands, filter: `blur(${(1 - inBrands) * 4}px)` }}>
            brands
          </span>
          <span
            className="origin-left px-[0.42em] py-[0.1em] rounded-[0.28em] bg-[var(--yellow)] text-black inline-flex items-center gap-[0.25em]"
            style={chipIn(inDont)}
          >
            <ArrowRight className="w-[0.9em] h-[0.9em]" strokeWidth={3} /> don&rsquo;t grow
          </span>
          <span
            className="origin-left px-[0.42em] py-[0.1em] rounded-[0.28em] bg-[var(--mint)] text-black inline-flex items-center gap-[0.25em]"
            style={chipIn(inOff)}
          >
            <ArrowRight className="w-[0.9em] h-[0.9em]" strokeWidth={3} /> offline
          </span>
        </div>

        {/* heading that types in under the label */}
        <h2
          className="absolute inset-x-0 top-[27vh] text-center text-[var(--ink)] font-medium tracking-[-0.035em] leading-[1.04] px-5"
          style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.7rem)' }}
        >
          <BlurText text="Built for founders," className="block" play={headingOn} step={24} />
          <BlurText text="Loved by their customers" className="block" play={headingOn} delay={420} step={24} />
        </h2>
      </div>
    </section>
  );
};

/* ================================================================== */
/* AUDIENCE — founders (orchid) + customers (dark) cards               */
/* ================================================================== */
const SCALLOP_PATH = (() => {
  const pts: string[] = [];
  const n = 120;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r = 0.455 + 0.045 * Math.cos(12 * t);
    pts.push(`${(0.5 + r * Math.cos(t)).toFixed(4)},${(0.5 + r * Math.sin(t)).toFixed(4)}`);
  }
  return `M${pts.join(' L')} Z`;
})();

const Scallop = ({
  children,
  size,
  style,
  delay,
  play,
}: {
  children: ReactNode;
  size: number;
  style: CSSProperties;
  delay: number;
  play: boolean;
}) => (
  <span
    className="absolute transition-all duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
    style={{
      width: size,
      height: size,
      ...style,
      transitionDelay: `${delay}ms`,
      opacity: play ? 1 : 0,
      transform: play ? 'scale(1) rotate(0deg)' : 'scale(0.4) rotate(-40deg)',
    }}
  >
    <span className="absolute inset-0 bg-white" style={{ clipPath: 'url(#scallop)' }}>
      {children}
    </span>
  </span>
);

const Audience = () => {
  const { ref, inView } = useInView<HTMLDivElement>('0px 0px -10% 0px');
  return (
    <section aria-label="Who it is for" className="relative z-10 -mt-[55vh] pb-28 md:pb-36">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <clipPath id="scallop" clipPathUnits="objectBoundingBox">
          <path d={SCALLOP_PATH} />
        </clipPath>
      </svg>
      <div ref={ref} className="container-apple grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-[740px] mx-auto">
        {/* founders */}
        <div
          className="relative rounded-[26px] p-5 min-h-[470px] overflow-hidden transition-all duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            background: inView ? C.orchid : '#f4f4f2',
            transform: inView ? 'none' : 'translateY(80px)',
            opacity: inView ? 1 : 0,
          }}
        >
          <span className="inline-flex h-7 px-3 rounded-full bg-black text-white text-xs items-center">Founders</span>
          <ul className="mt-5 space-y-4 text-[14px] text-[var(--ink)] leading-snug">
            {[
              [Sparkles, 'Look credible from the very first click'],
              [CreditCard, 'Take payments and bookings around the clock'],
              [KeyRound, 'Own your code, with no monthly lock-in'],
            ].map(([Icon, t], k) => {
              const I = Icon as typeof Sparkles;
              return (
                <li key={k} className="flex gap-3 items-start">
                  <IconTile icon={I} accent="ink" size={28} radius={0.5} />
                  <span className="pt-1">{t as string}</span>
                </li>
              );
            })}
          </ul>
          <div className="absolute inset-x-0 bottom-0 h-[210px]">
            <Scallop size={104} style={{ left: '2%', bottom: '2%' }} delay={500} play={inView}>
              <span className="w-full h-full grid place-items-center">
                <IconTile icon={Store} accent="yellow" size={46} />
              </span>
            </Scallop>
            <Scallop size={86} style={{ left: '24%', bottom: '44%' }} delay={620} play={inView}>
              <span className="w-full h-full grid place-items-center">
                <IconTile icon={ShoppingBag} accent="mint" size={38} />
              </span>
            </Scallop>
            <Scallop size={98} style={{ left: '38%', bottom: '3%' }} delay={740} play={inView}>
              <span className="w-full h-full grid place-items-center">
                <IconTile icon={Heart} accent="lav" size={44} />
              </span>
            </Scallop>
            <Scallop size={86} style={{ right: '6%', bottom: '46%' }} delay={860} play={inView}>
              <span className="w-full h-full grid place-items-center">
                <IconTile icon={BarChart3} accent="sky" size={38} />
              </span>
            </Scallop>
            <Scallop size={104} style={{ right: '1%', bottom: '1%' }} delay={980} play={inView}>
              <span className="w-full h-full grid place-items-center">
                <span className="w-11 h-11 rounded-full bg-[var(--ink)] text-white grid place-items-center text-base font-bold">₦</span>
              </span>
            </Scallop>
          </div>
        </div>

        {/* customers */}
        <div
          className="relative rounded-[26px] bg-[#f4f4f2] ring-1 ring-black/[0.08] p-5 min-h-[470px] flex flex-col transition-all duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transitionDelay: '200ms',
            transform: inView ? 'none' : 'translateY(80px)',
            opacity: inView ? 1 : 0,
          }}
        >
          <div className="relative h-[190px]" aria-hidden="true">
            <Paperclip size={58} className="absolute left-[2%] top-[44%] text-black/35 -rotate-[30deg]" strokeWidth={1.5} />
            <CircleDollarSign size={50} className="absolute right-[4%] top-[50%] text-black/35" strokeWidth={1.5} />
            <span className="absolute left-[28%] top-[34%] w-2 h-2 bg-black/30" />
            <span className="absolute left-[34%] top-[62%] w-2 h-2 bg-black/30" />
            <span className="absolute right-[12%] top-[14%] w-4 h-4 border-2 border-black/30" />
            <Code2 size={20} className="absolute left-[60%] top-[6%] text-black/40" />
            <svg viewBox="0 0 260 180" className="absolute inset-0 w-full h-full">
              <path
                d="M30 30 C 90 10, 120 40, 125 70 C 130 105, 95 120, 100 90 C 105 60, 160 45, 170 80 C 180 115, 150 140, 150 150"
                fill="none"
                stroke="#5b46e8"
                strokeWidth="4"
                strokeLinecap="round"
                style={{
                  strokeDasharray: 420,
                  strokeDashoffset: inView ? 0 : 420,
                  transition: 'stroke-dashoffset 1800ms cubic-bezier(0.22,1,0.36,1) 500ms',
                }}
              />
              <path
                d="M138 140 L150 156 L163 141"
                fill="none"
                stroke="#5b46e8"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ opacity: inView ? 1 : 0, transition: 'opacity 400ms 2100ms' }}
              />
              <line x1="120" y1="72" x2="200" y2="110" stroke="rgba(0,0,0,0.2)" strokeWidth="1.5" />
              <circle cx="125" cy="72" r="6" fill="none" stroke="#5b46e8" strokeWidth="2" />
            </svg>
          </div>
          <span className="mt-2 self-start inline-flex h-7 px-3 rounded-full bg-black/[0.08] text-black/80 text-xs items-center">
            Customers
          </span>
          <ul className="mt-4 divide-y divide-black/[0.06] text-[14px] text-[var(--ink)]">
            {[
              [TrendingUp, 'yellow', 'Find you on Google in seconds'],
              [Zap, 'mint', 'Pay in a few taps with Paystack'],
              [MessageCircle, 'lav', 'Reach you on WhatsApp instantly'],
            ].map(([Icon, accent, t], k) => {
              const I = Icon as LucideIcon;
              return (
                <li key={k} className="py-3.5 flex items-center gap-3">
                  <IconTile icon={I} accent={accent as Accent} size={30} />
                  {t as string}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
};

/* ================================================================== */
/* WORK                                                                */
/* ================================================================== */
const PROJECTS = [
  {
    name: 'SMP Logs',
    domain: 'smplogs.org',
    category: 'Fintech',
    headline: 'Digital services with instant Naira wallet funding.',
    summary: 'A high-contrast marketplace with real-time OTP delivery, clear pricing and quick mobile page loads.',
    image: IMG.smpLive,
    alt: 'SMP Logs website designed by GENZ CODE',
  },
  {
    name: 'Candence',
    domain: 'candence-app.vercel.app',
    category: 'Productivity SaaS',
    headline: 'Scattered daily goals turned into one calm workspace.',
    summary: 'Planning, habit tracking and interactive onboarding for founders and students.',
    image: IMG.candenceHero,
    alt: 'Candence web app designed by GENZ CODE',
  },
];

const Work = () => (
  <section id="work" aria-label="Selected work" className="relative py-24 md:py-32">
    <div className="container-apple">
      <Label className="text-center">Recent launches</Label>
      <Heading lines={['Real sites,', 'live and selling']} className="mt-4" />
      <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
        {PROJECTS.map((pr, i) => (
          <RevealBlock key={pr.name} style={{ transitionDelay: `${i * 120}ms` }}>
            <a
              href={`https://${pr.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('view_project', { project: pr.name })}
              className="group block rounded-[26px] bg-[#f4f4f2] ring-1 ring-black/[0.08] p-3 hover:ring-black/20 transition-shadow"
            >
              <div className="rounded-[18px] overflow-hidden aspect-[16/10] bg-black">
                <img
                  src={pr.image}
                  alt={pr.alt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-left-top transition-transform duration-700 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="h-6 px-2.5 rounded-md bg-black/[0.06] text-[11px] text-[var(--yellow-deep)] inline-flex items-center">
                    {pr.category}
                  </span>
                  <span className="text-xs text-black/45 inline-flex items-center gap-1 group-hover:text-[var(--ink)] transition-colors">
                    {pr.domain} <ArrowUpRight size={13} />
                  </span>
                </div>
                <h3 className="mt-4 text-[var(--ink)] text-xl md:text-2xl font-semibold tracking-[-0.02em]">{pr.name}</h3>
                <p className="mt-1 text-black/80">{pr.headline}</p>
                <p className="mt-2 text-sm text-black/45 leading-relaxed">{pr.summary}</p>
              </div>
            </a>
          </RevealBlock>
        ))}
      </div>
    </div>
  </section>
);

/* ================================================================== */
/* PRICING                                                             */
/* ================================================================== */
const Pricing = ({
  onSelectPlanType,
  showEstimator,
  onToggleEstimator,
  onApplyEstimate,
}: {
  onSelectPlanType: (type: WebsiteType) => void;
  showEstimator: boolean;
  onToggleEstimator: () => void;
  onApplyEstimate: (est: EstimateData) => void;
}) => {
  const plans = [
    {
      name: 'Starter Portfolio',
      websiteType: 'Portfolio Website' as WebsiteType,
      price: '₦150k – ₦200k',
      desc: 'For creators, freelancers and personal brands.',
      features: ['3–5 clean pages', 'Mobile-first layout', 'Contact & WhatsApp links', '1 month support'],
      popular: false,
      icon: Palette as LucideIcon,
      accent: 'lav' as Accent,
    },
    {
      name: 'Business Website',
      websiteType: 'Business Website' as WebsiteType,
      price: '₦250k – ₦350k',
      desc: 'For growing companies winning clients online.',
      features: ['5–8 custom pages', 'Booking & lead capture', 'Technical SEO setup', '3 months support'],
      popular: true,
      icon: Store as LucideIcon,
      accent: 'ink' as Accent,
    },
    {
      name: 'E-Commerce Store',
      websiteType: 'E-commerce Store' as WebsiteType,
      price: '₦500k – ₦700k',
      desc: 'For retail brands selling across Nigeria.',
      features: ['Product catalog & cart', 'Paystack checkout & webhooks', 'Inventory dashboard', 'Order alerts'],
      popular: false,
      icon: ShoppingBag as LucideIcon,
      accent: 'orchid' as Accent,
    },
    {
      name: 'Custom Web App',
      websiteType: 'Premium Custom' as WebsiteType,
      price: '₦700k+',
      desc: 'For portals, SaaS products and custom workflows.',
      features: ['Bespoke architecture', 'Cloud auth & database', 'Custom API integrations', 'Priority engineering'],
      popular: false,
      icon: Code2 as LucideIcon,
      accent: 'mint' as Accent,
    },
  ];

  return (
    <section id="pricing" aria-label="Pricing" className="relative py-24 md:py-32">
      <div className="container-apple">
        <Label className="text-center">Pricing</Label>
        <Heading lines={['Clear packages,', 'priced in Naira']} className="mt-4" />
        <p className="mt-5 text-center text-black/45 max-w-md mx-auto text-[15px]">
          50% deposit to start, 30% on prototype approval, 20% at launch.
        </p>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map((plan, i) => {
            const paystackLink = getPaystackPaymentUrl(plan.websiteType);
            const hot = plan.popular;
            return (
              <RevealBlock
                key={plan.name}
                style={{ transitionDelay: `${i * 90}ms` }}
                className={`relative rounded-[26px] p-6 flex flex-col ${
                  hot ? 'bg-[var(--yellow)] text-black' : 'bg-[#f4f4f2] ring-1 ring-black/[0.08] text-[var(--ink)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-semibold inline-flex items-center gap-2.5">
                    <IconTile icon={plan.icon} accent={plan.accent} size={34} />
                    {plan.name}
                  </h3>
                  {hot && <span className="h-6 px-2.5 rounded-full bg-black text-white text-[11px] inline-flex items-center">Popular</span>}
                </div>
                <p className="mt-6 text-[1.75rem] font-semibold tracking-[-0.02em] tabular-nums leading-tight">{plan.price}</p>
                <p className={`mt-2 text-sm ${hot ? 'text-black/60' : 'text-black/45'}`}>{plan.desc}</p>
                <ul className={`mt-6 mb-8 space-y-2.5 text-sm ${hot ? 'text-black/80' : 'text-black/75'}`}>
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check size={15} className={`mt-0.5 shrink-0 ${hot ? 'text-black' : 'text-[var(--mint-deep)]'}`} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto space-y-2">
                  <a
                    href="#booking"
                    onClick={() => {
                      onSelectPlanType(plan.websiteType);
                      trackEvent('select_package', { package_name: plan.name, website_type: plan.websiteType });
                    }}
                    className={`w-full min-h-[46px] px-4 rounded-full font-medium text-sm flex items-center justify-center gap-1.5 transition-colors ${
                      'bg-[var(--ink)] text-white hover:bg-[#2a2a2c]'
                    }`}
                  >
                    Get a quote <ArrowUpRight size={15} />
                  </a>
                  {paystackLink && (
                    <a
                      href={paystackLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackEvent('begin_checkout', { website_type: plan.websiteType, source: 'pricing_card', currency: 'NGN' })
                      }
                      className={`w-full min-h-[42px] px-4 rounded-full font-medium text-xs flex items-center justify-center gap-1.5 transition-colors ${
                        hot ? 'ring-1 ring-black/20 text-black/70 hover:text-black' : 'ring-1 ring-black/10 text-black/60 hover:text-[var(--ink)] hover:bg-black/[0.04]'
                      }`}
                    >
                      <CreditCard size={14} /> Pay 50% deposit
                    </a>
                  )}
                </div>
              </RevealBlock>
            );
          })}
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (!showEstimator) trackEvent('open_estimator');
              onToggleEstimator();
            }}
            aria-expanded={showEstimator}
            aria-controls="estimator"
            className="min-h-[46px] px-5 rounded-full bg-black/[0.05] ring-1 ring-black/10 hover:bg-black/10 text-sm text-[var(--ink)] inline-flex items-center gap-2 transition-colors"
          >
            <SlidersHorizontal size={15} className="text-[var(--yellow-deep)]" />
            {showEstimator ? 'Hide the scope calculator' : 'Customise scope and get an exact Naira estimate'}
          </button>
        </div>

        {showEstimator && <ServiceEstimator onApplyEstimate={onApplyEstimate} />}
      </div>
    </section>
  );
};

/* ================================================================== */
/* TESTIMONIALS + FAQ                                                  */
/* ================================================================== */
const TestimonialsAndFAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const testimonials = [
    {
      quote:
        'Our customers used to message us ten times just to ask for prices. Within a week of launching our new site, people started booking directly with full details.',
      name: 'Tunde Adeyemi',
      role: 'Founder, Vellum Dispatch Lagos',
      color: C.lav,
    },
    {
      quote:
        'They kept every milestone clear and tested the whole Paystack flow before we went live. Most of our buyers shop on their phones and the site opens immediately.',
      name: 'Chidinma Okafor',
      role: 'Creative Director, Studio Kora',
      color: C.orchid,
    },
    {
      quote:
        'No technical jargon, no missed deadlines. GENZ CODE delivered clean code we own completely and walked our team through updating everything ourselves.',
      name: 'Ibrahim Bello',
      role: 'Operations Lead, Northern Harvest',
      color: C.mint,
    },
  ];

  const faqs = [
    {
      question: 'How long does it take to launch?',
      answer:
        'Most business websites launch in 2 to 3 weeks. Lean portfolio sites take 7 to 10 days, while custom web applications and e-commerce stores take 4 to 6 weeks.',
    },
    {
      question: 'How does the milestone payment schedule work?',
      answer:
        'We split projects into three clear milestones: 50% upfront deposit to begin discovery and design, 30% when you approve the live prototype, and 20% at final domain handover. We accept Paystack, bank transfers, and cards.',
    },
    {
      question: 'Do I own my website and source code completely?',
      answer:
        'Yes. Once final payment is complete, all custom code, design files, and domain settings belong 100% to you with zero recurring platform lock-in.',
    },
    {
      question: 'What happens after my website goes live?',
      answer:
        'Every build includes 30 to 90 days of complimentary bug fixes and a walkthrough session for your team. Optional ongoing care plans are available for backups and updates.',
    },
    {
      question: 'Will my site load fast on Nigerian mobile networks?',
      answer:
        'Yes. Every page is built mobile-first with compressed assets, minimal JavaScript, and clean semantic SEO so customers can browse smoothly even on slower connections.',
    },
  ];

  return (
    <section id="faq" aria-label="Testimonials and FAQ" className="relative py-24 md:py-32">
      <div className="container-apple">
        <Label className="text-center">Client words</Label>
        <Heading lines={['Trusted by founders', 'who care about craft']} className="mt-4" />

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4">
          {testimonials.map((t, i) => (
            <RevealBlock
              key={t.name}
              style={{ transitionDelay: `${i * 100}ms` }}
              className="rounded-[26px] bg-[#f4f4f2] ring-1 ring-black/[0.08] p-6 flex flex-col justify-between"
            >
              <div className="flex gap-0.5 text-[var(--yellow-deep)]">
                {[0, 1, 2, 3, 4].map((s) => (
                  <Star key={s} size={13} fill="currentColor" />
                ))}
              </div>
              <p className="mt-5 text-black/85 text-[15px] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
              <div className="mt-7 flex items-center gap-3">
                <span className="w-10 h-10 rounded-full text-black text-sm font-bold grid place-items-center shrink-0" style={{ background: t.color }}>
                  {t.name
                    .split(' ')
                    .map((w) => w[0])
                    .join('')}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[var(--ink)]">{t.name}</span>
                  <span className="block text-xs text-black/45">{t.role}</span>
                </span>
              </div>
            </RevealBlock>
          ))}
        </div>

        <div className="mt-24 md:mt-32 grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10 lg:gap-16">
          <div>
            <Label>FAQ</Label>
            <Heading lines={['Clear answers', 'before we start']} center={false} className="mt-4" size="clamp(2rem, 3.6vw, 3rem)" />
            <p className="mt-5 text-black/45 max-w-sm text-[15px]">Still unsure? Message us on WhatsApp and a real person replies.</p>
          </div>
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={faq.question}
                  className={`rounded-[22px] transition-colors ${isOpen ? 'bg-[#f4f4f2] ring-1 ring-black/10' : 'bg-black/[0.03] hover:bg-black/[0.05]'}`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[62px] px-5 py-4 text-left flex items-center justify-between gap-4"
                  >
                    <span className="text-[15px] md:text-base font-medium text-[var(--ink)]">{faq.question}</span>
                    <span
                      className={`w-8 h-8 rounded-full grid place-items-center shrink-0 transition-all duration-300 ${
                        isOpen ? 'bg-[var(--yellow)] text-black rotate-45' : 'bg-black/[0.06] text-[var(--ink)]'
                      }`}
                    >
                      <Plus size={15} />
                    </span>
                  </button>
                  {isOpen && <div className="px-5 pb-5 pr-14 text-black/50 leading-relaxed text-[15px]">{faq.answer}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ================================================================== */
/* CTA — tiles start piled at the bottom and spread into an arc        */
/* ================================================================== */
const CTA_TILES: Array<{ x: number; y: number; r: number; el: ReactNode }> = [
  { x: -40, y: 6, r: -12, el: <IconTile icon={Store} accent="yellow" size={64} /> },
  { x: -29, y: -14, r: -14, el: <IconTile icon={CreditCard} accent="lav" size={58} /> },
  { x: -22, y: -26, r: 0, el: <IconTile icon={Heart} accent="orchid" size={38} radius={0.5} /> },
  { x: -14, y: -15, r: 0, el: <IconTile icon={Code2} accent="plain" size={46} /> },
  { x: 1, y: -30, r: 0, el: <IconTile icon={Rocket} accent="yellow" size={58} /> },
  { x: 13, y: -16, r: 0, el: <IconTile icon={Zap} accent="mint" size={34} radius={0.5} /> },
  { x: 25, y: -20, r: 8, el: <IconTile icon={Globe} accent="plain" size={46} /> },
  { x: 29, y: 2, r: -6, el: <IconTile icon={BarChart3} accent="sky" size={56} /> },
  { x: 40, y: -3, r: 14, el: <IconTile icon={TrendingUp} accent="orchid" size={60} /> },
  { x: -33, y: 22, r: 6, el: <IconTile icon={MessageCircle} accent="mint" size={42} /> },
  { x: 33, y: 22, r: -4, el: <IconTile icon={Search} accent="plain" size={42} /> },
];

const LaunchCTA = () => {
  const { ref, p } = useEnterProgress<HTMLElement>(0.95);
  const { w } = useViewport();
  const k = easeOut(clamp01((p - 0.1) / 0.75));
  const textOn = p > 0.55;
  const unit = Math.min(w, 1240) / 100;

  return (
    <section ref={ref} id="launch" aria-label="Ready to launch" className="relative h-[100vh] min-h-[640px] overflow-hidden">
      <svg aria-hidden="true" className="absolute inset-0 w-full h-full" viewBox="0 0 1440 900" preserveAspectRatio="none">
        {Array.from({ length: 11 }).map((_, i) => {
          const y = 300 + i * 52;
          const bend = 120 - Math.abs(i - 3) * 22;
          return (
            <path
              key={i}
              d={`M -20 ${y + bend * 0.4} C 420 ${y - bend} 1020 ${y - bend} 1460 ${y + bend * 0.4}`}
              fill="none"
              stroke="black"
              strokeOpacity={0.05 + (i % 3) * 0.025}
              strokeWidth="1.2"
            />
          );
        })}
      </svg>

      <div className="absolute inset-0" aria-hidden="true">
        {CTA_TILES.map((t, i) => {
          const pileX = (i - CTA_TILES.length / 2) * 2.2;
          const pileY = 40 + (i % 3) * 1.5;
          const x = lerp(pileX, t.x, k) * unit;
          const y = lerp(pileY, t.y, k) * (unit * 0.9);
          return (
            <div
              key={i}
              className="absolute left-1/2 top-1/2"
              style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${lerp(i % 2 ? 18 : -18, t.r, k)}deg)` }}
            >
              <div className="float-slow" style={{ animationDelay: `${i * 300}ms` }}>
                {t.el}
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative h-full flex flex-col items-center justify-center text-center px-5">
        <h2 className="text-[var(--ink)] font-medium tracking-[-0.035em] leading-[1.04]" style={{ fontSize: 'clamp(2.2rem, 4.4vw, 3.8rem)' }}>
          <BlurText text="Ready to launch?" play={textOn} step={30} />
        </h2>
        <p
          className="mt-3 text-black/45 text-sm transition-all duration-700"
          style={{ opacity: textOn ? 1 : 0, transform: textOn ? 'none' : 'translateY(10px)', transitionDelay: '350ms' }}
        >
          Mobile-first websites, built for Nigerian businesses first.
        </p>
        <div
          className="mt-7 flex flex-wrap items-center justify-center gap-2.5 transition-all duration-700"
          style={{ opacity: textOn ? 1 : 0, transform: textOn ? 'none' : 'translateY(12px)', transitionDelay: '550ms' }}
        >
          <a
            href="#booking"
            className="h-12 pl-1.5 pr-5 rounded-full bg-[var(--ink)] text-white text-sm font-medium inline-flex items-center gap-2.5 hover:bg-[#2a2a2c] transition-colors"
          >
            <IconTile icon={Rocket} accent="yellow" size={36} radius={0.5} /> Start my project
          </a>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('contact_whatsapp', { location: 'launch_cta' })}
            className="h-11 px-5 rounded-full bg-black/[0.06] ring-1 ring-black/10 text-[var(--ink)] text-sm font-medium inline-flex items-center gap-2 hover:bg-black/10 transition-colors"
          >
            <HelpCircle size={15} /> Got questions?
          </a>
        </div>
      </div>
    </section>
  );
};

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

const Booking = ({
  prefilledEstimate,
  selectedPlanType,
  onBookingSuccess,
}: {
  prefilledEstimate?: EstimateData | null;
  selectedPlanType?: WebsiteType | null;
  onBookingSuccess?: (summary: SubmittedBookingSummary) => void;
}) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    business: '',
    type: 'Business Website',
    budget: '',
    message: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);

  useEffect(() => {
    if (selectedPlanType) {
      setFormData((prev) => ({ ...prev, type: selectedPlanType }));
    }
  }, [selectedPlanType]);

  useEffect(() => {
    if (prefilledEstimate) {
      let websiteType = 'Business Website';
      if (prefilledEstimate.packageType.toLowerCase().includes('portfolio')) {
        websiteType = 'Portfolio Website';
      } else if (
        prefilledEstimate.packageType.toLowerCase().includes('commerce') ||
        prefilledEstimate.packageType.toLowerCase().includes('platform')
      ) {
        websiteType = 'E-commerce Store';
      } else if (prefilledEstimate.packageType.toLowerCase().includes('custom')) {
        websiteType = 'Premium Custom';
      }

      setFormData((prev) => ({
        ...prev,
        type: websiteType,
        budget: '₦' + prefilledEstimate.totalPrice.toLocaleString('en-NG'),
        message: `Estimated Package Summary:\n• Framework: ${prefilledEstimate.packageType}\n• Timeline: ${prefilledEstimate.timeline}\n• Selected Modules: ${prefilledEstimate.features.join(', ')}\n\n`,
      }));
    }
  }, [prefilledEstimate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (honeypot) return;

    const cleanLine = (val: string, max: number) =>
      val.replace(/[\r\n\0]+/g, ' ').trim().slice(0, max);

    const trimmedName = cleanLine(formData.name, BOOKING_LIMITS.NAME_MAX);
    const trimmedEmail = cleanLine(formData.email, BOOKING_LIMITS.EMAIL_MAX);
    const trimmedPhone = cleanLine(formData.phone, BOOKING_LIMITS.PHONE_MAX);
    const trimmedBusiness = cleanLine(formData.business, BOOKING_LIMITS.BUSINESS_MAX);
    const trimmedBudget = cleanLine(formData.budget, BOOKING_LIMITS.BUDGET_MAX);
    const trimmedMessage = formData.message
      .replace(/\0/g, '')
      .trim()
      .slice(0, BOOKING_LIMITS.MESSAGE_MAX);
    const safeType: WebsiteType = (WEBSITE_TYPES as readonly string[]).includes(formData.type)
      ? (formData.type as WebsiteType)
      : 'Business Website';

    if (trimmedName.length < BOOKING_LIMITS.NAME_MIN) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (
      trimmedEmail.length < BOOKING_LIMITS.EMAIL_MIN ||
      !BOOKING_LIMITS.EMAIL_PATTERN.test(trimmedEmail)
    ) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (trimmedPhone.length < BOOKING_LIMITS.PHONE_MIN) {
      setErrorMsg('Please enter a valid phone or WhatsApp number.');
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setErrorMsg('Please complete the human verification check before submitting.');
      return;
    }

    const clientRateCheck = checkClientBookingRateLimit();
    if (!clientRateCheck.allowed) {
      setErrorMsg(
        clientRateCheck.message ||
          'Too many booking requests. Please wait a moment or message us on WhatsApp.'
      );
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    const randomSuffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : Date.now().toString(36);
    const bookingId = `lead_${Date.now()}_${randomSuffix}`;
    const bookingPath = `bookings/${bookingId}`;
    const apiPayload = {
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
      business: trimmedBusiness,
      websiteType: safeType,
      budget: trimmedBudget,
      message: trimmedMessage,
      honeypot,
      turnstileToken,
    };

    try {
      try {
        const preflightRes = await fetch('/api/bookings/preflight', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(apiPayload),
        });
        if (!preflightRes.ok && preflightRes.status !== 404) {
          const errData = (await preflightRes.json().catch(() => ({}))) as { error?: string };
          setTurnstileReset((n) => n + 1);
          setErrorMsg(
            errData.error ||
              'Too many requests or verification failed. Please wait a few minutes or message us on WhatsApp.'
          );
          return;
        }
      } catch {
        if (TURNSTILE_SITE_KEY) {
          setErrorMsg('Could not verify submission right now. Please try again or use WhatsApp.');
          return;
        }
      }

      const firestorePayload: Record<string, unknown> = {
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        websiteType: safeType,
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (trimmedBusiness) firestorePayload.business = trimmedBusiness;
      if (trimmedBudget) firestorePayload.budget = trimmedBudget;
      if (trimmedMessage) firestorePayload.message = trimmedMessage;

      try {
        await setDoc(doc(db, 'bookings', bookingId), firestorePayload);
        recordClientBookingAttempt();
      } catch (fsError) {
        handleFirestoreError(fsError, OperationType.CREATE, bookingPath);
      }

      try {
        const notifyRes = await fetch('/api/bookings/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(apiPayload),
        });

        if (!notifyRes.ok && notifyRes.status !== 429 && notifyRes.status !== 404) {
          console.warn('Notification endpoint returned status:', notifyRes.status);
        }
      } catch (emailErr) {
        console.warn('Email notification warning (lead already saved to Firestore):', emailErr);
      }

      setTurnstileReset((n) => n + 1);
      trackEvent('generate_lead', {
        website_type: safeType,
        has_estimate: Boolean(prefilledEstimate),
      });
      if (onBookingSuccess) {
        onBookingSuccess({
          name: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          business: trimmedBusiness,
          type: safeType,
          budget: trimmedBudget,
          message: trimmedMessage,
        });
      } else {
        setIsSuccess(true);
      }
    } catch (error) {
      console.error('Booking submission error:', error);
      setErrorMsg(
        'Could not submit your booking right now. Please message us on WhatsApp so we receive your request immediately.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setIsSuccess(false);
    setErrorMsg(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      business: '',
      type: 'Business Website',
      budget: '',
      message: '',
    });
  };

  const whatsappBookingUrl = `https://wa.me/2348077355546?text=${encodeURIComponent(
    `Hello GENZ CODE! I just submitted a project booking on your website:\n\n` +
      `• Name: ${formData.name}\n` +
      `• Business: ${formData.business || 'N/A'}\n` +
      `• Phone: ${formData.phone}\n` +
      `• Email: ${formData.email}\n` +
      `• Website Type: ${formData.type}\n` +
      `• Budget: ${formData.budget || 'Standard'}\n` +
      `• Details: ${formData.message || 'Ready to discuss.'}`
  )}`;

  const inputClass =
    'w-full min-h-[54px] bg-black/[0.04] ring-1 ring-black/10 rounded-2xl px-5 py-3 text-base text-[var(--ink)] placeholder:text-black/25 focus:outline-none focus:ring-2 focus:ring-[var(--yellow)] transition-shadow disabled:opacity-50 [&>option]:bg-[#f4f4f2]';
  const labelClass = 'block text-[11px] font-medium uppercase tracking-[0.16em] text-black/45 pl-1';

  return (
    <section id="booking" aria-label="Get a quote" className="relative py-24 md:py-32">
      <div className="container-apple">
        <Label className="text-center">Get a quote</Label>
        <Heading lines={['Tell us about', 'your project']} className="mt-4" />
        <p className="mt-5 text-center text-black/45 max-w-md mx-auto text-[15px]">
          Share a few details below, or reach us directly on WhatsApp. We reply within one business day.
        </p>
      </div>

      <div className="container-apple mt-12 md:mt-16">
        <RevealBlock className="max-w-[920px] mx-auto">
          {isSuccess ? (
            (() => {
              const paystackUrl = getPaystackPaymentUrl(formData.type, formData.email);
              const depositInfo = getDepositInfo(formData.type);
              const paystackRequestWhatsApp = `https://wa.me/2348077355546?text=${encodeURIComponent(
                `Hello GENZ CODE! I just submitted my ${formData.type} booking (${formData.name}). Please send me your Paystack deposit link for ${depositInfo.depositAmount} so I can lock in my project slot.`
              )}`;

              return (
                <div className="rounded-[30px] bg-[#f4f4f2] ring-1 ring-black/[0.08] p-8 md:p-12 flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-400/15 text-emerald-400 flex items-center justify-center mb-5">
                    <CheckCircle2 size={32} />
                  </div>
                  <h3 className="text-3xl font-semibold text-[var(--ink)] mb-2">Quote request received</h3>
                  <p className="text-base text-black/45 max-w-md mb-8 leading-relaxed">
                    Thank you, {formData.name}. Our team will review your project scope and follow up shortly.
                  </p>

                  <div className="relative w-full max-w-md rounded-[22px] mb-8 text-left ring-1 ring-black/10 bg-black/[0.03]">
                    <div className="relative p-5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--yellow-deep)]">
                          Optional Kickoff Deposit
                        </span>
                        <span className="text-xs font-medium text-black/45">Paystack</span>
                      </div>
                      <p className="text-base font-semibold text-[var(--ink)] tabular-nums">
                        {depositInfo.label}: {depositInfo.depositAmount}
                      </p>
                      <p className="text-sm text-black/45 mt-1 leading-relaxed">
                        Pay your 50% kickoff deposit via Card, Bank Transfer, or USSD.
                      </p>
                    </div>
                  </div>

                  <div className="w-full sm:w-auto flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                    {paystackUrl ? (
                      <a
                        href={paystackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent('begin_checkout', {
                            website_type: formData.type,
                            source: 'booking_success',
                            currency: 'NGN',
                          })
                        }
                        className="w-full sm:w-auto min-h-[52px] px-7 bg-[var(--ink)] hover:bg-[#2a2a2c] text-white font-medium rounded-full flex items-center justify-center gap-2 transition-colors"
                      >
                        <CreditCard size={17} />
                        <span>Pay 50% Deposit on Paystack</span>
                      </a>
                    ) : (
                      <a
                        href={paystackRequestWhatsApp}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent('contact_whatsapp', {
                            location: 'booking_paystack_request',
                          })
                        }
                        className="w-full sm:w-auto min-h-[52px] px-7 bg-[var(--ink)] hover:bg-[#2a2a2c] text-white font-medium rounded-full flex items-center justify-center gap-2 transition-colors"
                      >
                        <CreditCard size={17} />
                        <span>Request Paystack Link</span>
                      </a>
                    )}

                    <a
                      href={whatsappBookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackEvent('contact_whatsapp', {
                          location: 'booking_success',
                        })
                      }
                      className="w-full sm:w-auto min-h-[52px] px-7 rounded-full ring-1 ring-black/10 bg-black/[0.05] hover:bg-black/10 text-[var(--ink)] font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageSquare size={17} className="text-emerald-400" />
                      <span>Send to WhatsApp</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="mt-5 min-h-[44px] px-4 py-2 text-sm font-medium text-black/45 hover:text-[var(--ink)] transition-colors"
                  >
                    Submit another inquiry
                  </button>
                </div>
              );
            })()
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5 text-left">
              <input
                type="text"
                name="_honey"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
              />

              <div className="space-y-2">
                <label htmlFor="booking-name" className={labelClass}>
                  Full Name
                </label>
                <input
                  id="booking-name"
                  type="text"
                  required
                  autoComplete="name"
                  disabled={isLoading}
                  value={formData.name}
                  className={inputClass}
                  placeholder="Chinedu Okafor"
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-email" className={labelClass}>
                  Email Address
                </label>
                <input
                  id="booking-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  disabled={isLoading}
                  value={formData.email}
                  className={inputClass}
                  placeholder="you@company.ng"
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-phone" className={labelClass}>
                  WhatsApp / Phone
                </label>
                <input
                  id="booking-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  inputMode="tel"
                  disabled={isLoading}
                  value={formData.phone}
                  className={inputClass}
                  placeholder="+234 000 000 0000"
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-business" className={labelClass}>
                  Business Name
                </label>
                <input
                  id="booking-business"
                  type="text"
                  autoComplete="organization"
                  disabled={isLoading}
                  value={formData.business}
                  className={inputClass}
                  placeholder="Your Brand Ltd"
                  onChange={(e) => setFormData({ ...formData, business: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-type" className={labelClass}>
                  Project Type
                </label>
                <div className="relative">
                  <select
                    id="booking-type"
                    disabled={isLoading}
                    value={formData.type}
                    className={`${inputClass} pr-12 appearance-none`}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="Business Website">Business Website</option>
                    <option value="E-commerce Store">E-commerce Store</option>
                    <option value="Portfolio Website">Portfolio Website</option>
                    <option value="Premium Custom">Custom Web App</option>
                  </select>
                  <ChevronDown
                    size={16}
                    className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-black/45"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-budget" className={labelClass}>
                  Estimated Budget
                </label>
                <input
                  id="booking-budget"
                  type="text"
                  disabled={isLoading}
                  value={formData.budget}
                  className={inputClass}
                  placeholder="e.g. ₦250,000"
                  onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label htmlFor="booking-message" className={labelClass}>
                  Project Details
                </label>
                <textarea
                  id="booking-message"
                  rows={4}
                  disabled={isLoading}
                  value={formData.message}
                  className={`${inputClass} min-h-[140px] leading-relaxed py-4`}
                  placeholder="Tell us what you want your website to achieve..."
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                />
              </div>

              {errorMsg && (
                <div className="sm:col-span-2 p-4 pl-6 rounded-2xl bg-red-500/10 ring-1 ring-red-500/25 text-sm text-red-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <span>{errorMsg}</span>
                  <a
                    href={whatsappBookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-[var(--ink)] font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm transition-colors"
                  >
                    <MessageSquare size={15} />
                    Send via WhatsApp
                  </a>
                </div>
              )}

              {TURNSTILE_SITE_KEY && (
                <div className="sm:col-span-2">
                  <TurnstileWidget
                    siteKey={TURNSTILE_SITE_KEY}
                    onTokenChange={setTurnstileToken}
                    resetSignal={turnstileReset}
                  />
                </div>
              )}

              <div className="sm:col-span-2 pt-3 flex flex-col sm:flex-row items-center justify-end gap-4">
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('contact_whatsapp', { location: 'booking_form' })}
                  className="sm:mr-auto min-h-[44px] px-3 text-sm font-medium text-black/45 hover:text-[var(--ink)] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Or message us on WhatsApp</span>
                  <ArrowUpRight size={15} />
                </a>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full sm:w-auto sm:min-w-[200px] min-h-[56px] px-8 rounded-full bg-[var(--ink)] hover:bg-[#2a2a2c] text-white font-medium text-base flex items-center justify-center gap-2.5 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <LoadingSpinner size="sm" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    'Request Quote'
                  )}
                </button>
              </div>
            </form>
          )}
        </RevealBlock>

        <div
          id="contact"
          className="max-w-[920px] mx-auto mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm"
        >
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('contact_whatsapp', { location: 'contact_strip' })}
            className="min-h-[56px] px-5 rounded-full bg-black/[0.04] hover:bg-black/[0.08] ring-1 ring-black/10 inline-flex items-center gap-2.5 text-[var(--ink)] transition-colors"
          >
            <MessageSquare size={16} className="text-emerald-400" />
            <span>+234 807 735 5546</span>
          </a>
          <a
            href="mailto:hello@genzcode.org"
            className="min-h-[56px] px-5 rounded-full bg-black/[0.04] hover:bg-black/[0.08] ring-1 ring-black/10 inline-flex items-center gap-2.5 text-[var(--ink)] transition-colors"
          >
            <Mail size={16} className="text-[var(--yellow-deep)]" />
            <span>hello@genzcode.org</span>
          </a>
          <a
            href="tel:+2348077355546"
            className="min-h-[56px] px-5 rounded-full bg-black/[0.04] hover:bg-black/[0.08] ring-1 ring-black/10 inline-flex items-center gap-2.5 text-[var(--ink)] transition-colors"
          >
            <Phone size={16} className="text-black/45" />
            <span>Mon–Fri, 9am–6pm WAT</span>
          </a>
        </div>
      </div>
    </section>
  );
};

/* ================================================================== */
/* FOOTER                                                              */
/* ================================================================== */
const Footer = ({
  onOpenLegal,
  isThankYouPage = false,
  onNavigateHome,
}: {
  onOpenLegal: (tab: LegalTab) => void;
  isThankYouPage?: boolean;
  onNavigateHome?: (hash?: string) => void;
}) => {
  const { ref, inView } = useInView<HTMLElement>('0px 0px -5% 0px');
  const word = 'genz.code';
  const handleFooterNav = (e: MouseEvent<HTMLAnchorElement>, hash?: string) => {
    if (isThankYouPage && onNavigateHome) {
      e.preventDefault();
      onNavigateHome(hash);
    }
  };
  return (
    <footer ref={ref} className={`relative pt-20 md:pt-28 ${inView ? 'is-in' : ''}`}>
      <div className="container-apple">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-10">
          <div>
            <a
              href={isThankYouPage ? '/' : '#top'}
              onClick={(e) => handleFooterNav(e)}
              className="inline-flex text-[var(--ink)] text-[30px]"
              aria-label="GENZ CODE home"
            >
              <BlurText text="GENZ.CODE" className="font-logo uppercase leading-none" play={inView} step={50} />
            </a>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="h-7 px-3 rounded-full bg-black/[0.05] ring-1 ring-black/10 text-[var(--yellow-deep)] inline-flex items-center gap-1.5">
                <Sparkles size={12} /> Made in Lagos
              </span>
              <span className="h-7 px-3 rounded-full bg-black/[0.05] ring-1 ring-black/10 text-black/70 inline-flex items-center gap-1.5">
                <CreditCard size={12} /> Paystack-ready
              </span>
              <span className="h-7 px-3 rounded-full bg-black/[0.05] ring-1 ring-black/10 text-black/70 inline-flex items-center gap-1.5">
                <ShieldCheck size={12} /> You own the code
              </span>
            </div>
          </div>

          <div
            className="rounded-[20px] p-4 w-full sm:w-[280px] transition-colors duration-1000"
            style={{ background: inView ? C.yellow : '#5d5b2e' }}
          >
            <p className="text-black text-sm font-medium">Get started</p>
            <a
              href={isThankYouPage ? '/#booking' : '#booking'}
              onClick={(e) => handleFooterNav(e, '#booking')}
              className="mt-3 h-10 px-4 rounded-xl bg-black text-white text-[13px] flex items-center justify-between hover:bg-[#2a2a2c] transition-colors"
            >
              Get a quote <ArrowRight size={15} />
            </a>
          </div>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row justify-between gap-10">
          <div className="grid grid-cols-2 gap-x-16 gap-y-2 text-sm text-[var(--ink)]">
            {[
              ['Home', '#top'],
              ['How it works', '#how'],
              ['Work', '#work'],
              ['FAQ', '#faq'],
              ['Pricing', '#pricing'],
              ['Contact', '#booking'],
            ].map(([label, href], i) => (
              <a
                key={href}
                href={isThankYouPage ? `/${href}` : href}
                onClick={(e) => handleFooterNav(e, href)}
                className="min-h-[32px] inline-flex items-center hover:text-[var(--yellow-deep)] transition-all duration-700"
                style={{ opacity: inView ? 1 : 0, transform: inView ? 'none' : 'translateY(8px)', transitionDelay: `${300 + i * 70}ms` }}
              >
                {label}
              </a>
            ))}
          </div>
          <div className="sm:text-right">
            <div className="flex sm:justify-end gap-1">
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                onClick={() => trackEvent('contact_whatsapp', { location: 'footer' })}
                className="w-9 h-9 rounded-full grid place-items-center text-black/70 hover:text-[var(--ink)] hover:bg-black/[0.06]"
              >
                <MessageCircle size={16} />
              </a>
              <a
                href="mailto:hello@genzcode.org"
                aria-label="Email"
                className="w-9 h-9 rounded-full grid place-items-center text-black/70 hover:text-[var(--ink)] hover:bg-black/[0.06]"
              >
                <Mail size={16} />
              </a>
              <a
                href="tel:+2348077355546"
                aria-label="Phone"
                className="w-9 h-9 rounded-full grid place-items-center text-black/70 hover:text-[var(--ink)] hover:bg-black/[0.06]"
              >
                <Phone size={16} />
              </a>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-black/35">
              © {new Date().getFullYear()} GENZ CODE
              <br />
              hello@genzcode.org · +234 807 735 5546
            </p>
          </div>
        </div>
      </div>

      {/* giant wordmark: letters rise out of a clip */}
      <div aria-hidden="true" className="mt-10 overflow-hidden px-3 md:px-6">
        <p
          className="text-[var(--ink)] font-medium tracking-[-0.055em] leading-[0.88] pb-[0.06em] whitespace-nowrap text-center"
          style={{ fontSize: 'clamp(4rem, 19.5vw, 19rem)' }}
        >
          {Array.from(word).map((ch, i) => (
            <span key={i} className="rise-char" style={{ transitionDelay: `${200 + i * 60}ms` }}>
              {ch}
            </span>
          ))}
        </p>
      </div>

      <div className="bg-[var(--lav)] text-black text-[11px]">
        <div className="px-5 md:px-8 min-h-[40px] flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => onOpenLegal('terms')} className="min-h-[32px] uppercase tracking-[0.08em] hover:underline">
              Terms &amp; conditions
            </button>
            <button type="button" onClick={() => onOpenLegal('privacy')} className="min-h-[32px] uppercase tracking-[0.08em] hover:underline">
              Privacy policy
            </button>
          </div>
          <a
            href={isThankYouPage ? '/' : '#top'}
            onClick={(e) => handleFooterNav(e)}
            className="min-h-[32px] uppercase tracking-[0.08em] inline-flex items-center gap-1 hover:underline"
          >
            Back to the top <ArrowUp size={12} />
          </a>
        </div>
      </div>
    </footer>
  );
};

const FloatingWhatsApp = () => (
  <a
    href={WHATSAPP_URL}
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Message GENZ CODE on WhatsApp"
    onClick={() => trackEvent('contact_whatsapp', { location: 'floating_button' })}
    className="fixed bottom-5 right-5 z-40 min-h-[44px] pl-3.5 pr-4 rounded-full bg-[#f4f4f2]/90 backdrop-blur ring-1 ring-black/10 text-[var(--ink)] hover:bg-[#e9e9e6] shadow-[0_20px_40px_-12px_rgba(10,10,20,0.16)] inline-flex items-center gap-2.5 text-[13px] font-medium transition-colors"
  >
    <span className="relative flex w-2.5 h-2.5">
      <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
      <span className="relative w-2.5 h-2.5 rounded-full bg-emerald-400" />
    </span>
    WhatsApp
  </a>
);

const DEFAULT_PAGE_TITLE = 'GENZ CODE | Websites Built to Grow Nigerian Businesses';
const THANK_YOU_PAGE_TITLE = 'Thank You | GENZ CODE';

function isThankYouPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '').toLowerCase() === '/thank-you';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [submittedBooking, setSubmittedBooking] = useState<SubmittedBookingSummary | null>(null);
  const [activeEstimate, setActiveEstimate] = useState<EstimateData | null>(null);
  const [selectedPlanType, setSelectedPlanType] = useState<WebsiteType | null>(null);
  const [showEstimator, setShowEstimator] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<PaymentReceiptState | null>(null);

  const isThankYouPage = isThankYouPath(currentPath);

  useEffect(() => {
    initGoogleAnalytics();
  }, []);

  useEffect(() => {
    document.title = isThankYouPage ? THANK_YOU_PAGE_TITLE : DEFAULT_PAGE_TITLE;
  }, [isThankYouPage]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToPath = (targetPath: string, hash = '') => {
    if (typeof window === 'undefined') return;
    const nextUrl = `${targetPath}${hash}`;
    window.history.pushState(null, '', nextUrl);
    setCurrentPath(targetPath);
    trackPageView(nextUrl);

    if (hash) {
      const targetId = hash.replace(/^#/, '');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  // Smooth, weighted scrolling (skipped for reduced motion). Scrollable modals and panels scroll natively.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({
      lerp: 0.09,
      anchors: { offset: -88 },
      prevent: (node: HTMLElement) =>
        !!node.closest('[role="dialog"], [aria-modal="true"], .overflow-y-auto, .overflow-auto, .overflow-y-scroll'),
    });
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#admin' || hash === '#leads') {
        setIsAdminOpen(true);
      } else if (hash === '#estimator') {
        setShowEstimator(true);
        trackPageView('/#estimator');
      } else if (hash) {
        trackPageView(`/${hash}`);
      }
    };

    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('reference') || params.get('trxref') || '').trim();
    if (!ref || !/^[a-zA-Z0-9._-]{6,100}$/.test(ref)) return;

    window.history.replaceState(null, '', '/thank-you');
    setCurrentPath('/thank-you');
    trackPageView('/thank-you');
    setPaymentBanner({
      status: 'verifying',
      message: 'Confirming your Paystack transaction securely on our server...',
      reference: ref,
    });

    fetch(`/api/paystack/verify?reference=${encodeURIComponent(ref)}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          verified?: boolean;
          amountNaira?: number;
          reference?: string;
          error?: string;
        };
        if (res.ok && data.verified) {
          setPaymentBanner({
            status: 'verified',
            reference: data.reference || ref,
            amountNaira: data.amountNaira,
            message: `Payment confirmed for ₦${(data.amountNaira || 0).toLocaleString('en-NG')}. Thank you! Our team will reach out on WhatsApp shortly.`,
          });
          trackEvent('purchase', {
            value: data.amountNaira || 0,
            currency: 'NGN',
          });
        } else {
          setPaymentBanner({
            status: 'error',
            reference: ref,
            message:
              data.error ||
              'We could not verify this payment automatically yet. Please share your Paystack receipt with us on WhatsApp.',
          });
        }
      })
      .catch(() => {
        setPaymentBanner({
          status: 'error',
          reference: ref,
          message:
            'Unable to reach verification server right now. Please share your Paystack receipt on WhatsApp.',
        });
      });
  }, []);

  const handleCloseAdmin = () => {
    setIsAdminOpen(false);
    const hash = window.location.hash.toLowerCase();
    if (hash === '#admin' || hash === '#leads') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  return (
    <ErrorBoundary>
      <div className="relative min-h-screen overflow-x-clip bg-[var(--canvas)] text-[var(--ink)]">
        <Navbar
          isThankYouPage={isThankYouPage}
          onNavigateHome={(hash) => navigateToPath('/', hash || '')}
        />

        {paymentBanner && !isThankYouPage && (
          <div className="fixed top-24 inset-x-0 z-50 px-4 flex justify-center pointer-events-none">
            <div
              role="status"
              className={`pointer-events-auto max-w-lg w-full rounded-[26px] p-4 pl-6 ring-1 shadow-[var(--surface-shadow)] backdrop-blur-md flex items-start justify-between gap-3 ${
                paymentBanner.status === 'verified'
                  ? 'bg-emerald-950/95 ring-emerald-500/40 text-emerald-100'
                  : paymentBanner.status === 'error'
                  ? 'bg-red-950/95 ring-red-500/40 text-red-100'
                  : 'bg-[#f4f4f2]/95 ring-black/10 text-[var(--ink)]'
              }`}
            >
              <div className="min-w-0">
                <p className="font-semibold text-sm sm:text-base">
                  {paymentBanner.status === 'verified'
                    ? 'Deposit Verified'
                    : paymentBanner.status === 'error'
                    ? 'Payment Verification Pending'
                    : 'Verifying Payment'}
                </p>
                <p className="text-xs sm:text-sm opacity-90 mt-1 break-words">{paymentBanner.message}</p>
                {paymentBanner.reference && (
                  <p className="text-xs font-mono opacity-75 mt-1 break-all">Ref: {paymentBanner.reference}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPaymentBanner(null)}
                aria-label="Dismiss payment status"
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-black/10 flex items-center justify-center flex-shrink-0"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        <main>
          {isThankYouPage ? (
            <ThankYouPage
              bookingSummary={submittedBooking}
              paymentState={paymentBanner}
              whatsappUrl={WHATSAPP_URL}
              onNavigateHome={(hash) => {
                setPaymentBanner(null);
                navigateToPath('/', hash || '');
              }}
            />
          ) : (
            <>
              <Hero />
              <StepsIntro />
              <Steps />
              <Ribbons />
              <Audience />
              <Work />
              <Pricing
                onSelectPlanType={(type) => setSelectedPlanType(type)}
                showEstimator={showEstimator}
                onToggleEstimator={() => setShowEstimator((prev) => !prev)}
                onApplyEstimate={(est) => setActiveEstimate(est)}
              />
              <TestimonialsAndFAQ />
              <Booking
                prefilledEstimate={activeEstimate}
                selectedPlanType={selectedPlanType}
                onBookingSuccess={(summary) => {
                  setSubmittedBooking(summary);
                  setPaymentBanner(null);
                  navigateToPath('/thank-you');
                }}
              />
              <LaunchCTA />
            </>
          )}
        </main>

        <Footer
          onOpenLegal={(tab) => setLegalTab(tab)}
          isThankYouPage={isThankYouPage}
          onNavigateHome={(hash) => navigateToPath('/', hash || '')}
        />
        <FloatingWhatsApp />
        <AdminLeadsModal isOpen={isAdminOpen} onClose={handleCloseAdmin} />
        <LegalModal
          activeTab={legalTab}
          onSelectTab={(tab) => setLegalTab(tab)}
          onClose={() => setLegalTab(null)}
        />
      </div>
    </ErrorBoundary>
  );
}

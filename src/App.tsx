/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, FormEvent, ReactNode, CSSProperties } from 'react';
import {
  Check,
  MessageSquare,
  Phone,
  Mail,
  Menu,
  X,
  ChevronDown,
  CreditCard,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ServiceEstimator, EstimateData } from './components/ServiceEstimator';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLeadsModal } from './components/AdminLeadsModal';
import { LegalModal, LegalTab } from './components/LegalModal';
import { TurnstileWidget } from './components/TurnstileWidget';
import { useReveal } from './hooks/useReveal';
import {
  Asterisk,
  BlurText,
  ForkArrow,
  IriArt,
  IriCard,
  TileWall,
  useInView,
} from './components/Iridescent';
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
    <div
      ref={ref}
      style={style}
      className={`reveal ${isVisible ? 'reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

/** A framed "screen" that wipes open as it scrolls in. */
const Panel = ({
  id,
  className = '',
  children,
  label,
  wipe = true,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
  label?: string;
  wipe?: boolean;
}) => {
  const { ref, inView } = useInView<HTMLElement>('0px 0px -6% 0px');
  return (
    <section
      id={id}
      ref={ref}
      aria-label={label}
      className={`panel ${wipe ? 'panel-wipe' : ''} ${inView ? 'is-in' : ''} ${className}`}
    >
      {children}
    </section>
  );
};

/**
 * Words that light up one after another as the block scrolls into view.
 * One scroll listener per heading writes --p (0 → 1); each word reads it in CSS.
 */
function useScrollProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.setProperty('--p', '1');
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const top = el.getBoundingClientRect().top;
      const p = Math.min(1, Math.max(0, (vh * 0.92 - top) / (vh * 0.42)));
      el.style.setProperty('--p', p.toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/** Splits text into words that each reveal at their own point of --p. */
const ScrollWords = ({ text, start, total }: { text: string; start: number; total: number }) => (
  <>
    {text.split(' ').map((w, k) => (
      <span
        key={k}
        className="scroll-word"
        style={{ '--i': start + k, '--n': total } as CSSProperties}
      >
        {w}
        {k < text.split(' ').length - 1 ? ' ' : ''}
      </span>
    ))}
  </>
);

const wordCount = (t: unknown) => (typeof t === 'string' ? t.split(' ').length : 1);

/** Mixed-weight display heading: light first line, bold second line. */
const SplitHeading = ({
  light,
  bold,
  tail,
  className = '',
  dark = false,
  as: Tag = 'h2',
}: {
  light: string;
  bold: ReactNode;
  tail?: string;
  className?: string;
  dark?: boolean;
  as?: 'h1' | 'h2';
}) => {
  const ref = useScrollProgress<HTMLHeadingElement>();
  const nLight = wordCount(light);
  const total = nLight + wordCount(bold) + (tail ? wordCount(tail) : 0);
  return (
    <Tag
      ref={ref}
      aria-label={typeof bold === 'string' ? `${light} ${bold}${tail ?? ''}` : undefined}
      className={`tracking-[-0.035em] leading-[1.02] ${dark ? 'text-white' : 'text-[var(--ink)]'} ${className}`}
      style={{ fontSize: 'clamp(2.4rem, 5.4vw, 4.75rem)', textWrap: 'balance' }}
    >
      <span className="block font-light">
        <ScrollWords text={light} start={0} total={total} />
      </span>
      <span className="block font-bold">
        {typeof bold === 'string' ? (
          <ScrollWords text={bold} start={nLight} total={total} />
        ) : (
          <span className="scroll-word" style={{ '--i': nLight, '--n': total } as CSSProperties}>
            {bold}
          </span>
        )}
        {tail && (
          <span className="font-normal">
            <ScrollWords text={tail} start={total - wordCount(tail)} total={total} />
          </span>
        )}
      </span>
    </Tag>
  );
};

const Eyebrow = ({ children, dark = false }: { children: ReactNode; dark?: boolean }) => (
  <p
    className={`inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] ${
      dark ? 'text-white/60' : 'text-[var(--muted)]'
    }`}
  >
    <Asterisk className="w-3.5 h-3.5" />
    <span
      className={`rounded-full border px-4 py-1.5 ${
        dark ? 'border-white/15' : 'border-[var(--border-hairline)] bg-white/50'
      }`}
    >
      {children}
    </span>
  </p>
);

/* ================================================================== */
/* NAV                                                                 */
/* ================================================================== */
const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  const navLinks = [
    { name: 'Work', href: '#work' },
    { name: 'Services', href: '#services' },
    { name: 'Process', href: '#process' },
    { name: 'Pricing', href: '#pricing' },
  ];

  return (
    <header className="fixed top-3 md:top-5 left-0 right-0 z-50 px-3 md:px-6 pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className={`pointer-events-auto mx-auto max-w-[1240px] h-14 md:h-16 px-4 md:px-6 flex items-center justify-between gap-4 rounded-full transition-all duration-500 ${
          scrolled ? 'nav-translucent shadow-[0_10px_40px_-20px_rgba(20,20,40,0.35)] ring-1 ring-black/5' : ''
        }`}
      >
        <a
          href="#"
          className="inline-flex items-center gap-2 min-h-[44px] text-[var(--ink)] font-semibold text-lg tracking-tight whitespace-nowrap"
        >
          <img
            src="/assets/logo-transparent.png"
            alt=""
            width={420}
            height={419}
            decoding="async"
            className="w-7 h-7 object-contain flex-shrink-0"
          />
          <span>genzcode</span>
          <span className="sr-only">GENZ CODE home</span>
        </a>

        <div className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              className="px-4 min-h-[40px] rounded-full text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] hover:bg-white/70 transition-colors inline-flex items-center"
            >
              {link.name}
            </a>
          ))}
        </div>

        <div className="hidden md:flex items-center">
          <a
            href="#booking"
            className="min-h-[40px] px-5 rounded-full border border-[var(--border-hairline)] bg-white/60 hover:bg-[var(--ink)] hover:text-white text-[var(--ink)] text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            Get a quote
          </a>
        </div>

        <button
          ref={toggleBtnRef}
          type="button"
          className="md:hidden w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink)] bg-white/70 ring-1 ring-black/5"
          aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-nav-menu"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
        >
          {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {isMobileMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="pointer-events-auto md:hidden mt-2 mx-auto max-w-[1240px] rounded-[28px] bg-white/95 backdrop-blur-xl ring-1 ring-black/5 shadow-[var(--surface-shadow)] p-3 flex flex-col"
        >
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className="w-full min-h-[48px] px-4 rounded-2xl flex items-center justify-between text-base font-medium text-[var(--ink)] hover:bg-[var(--bg-surface-2)]"
            >
              {link.name}
              <ArrowUpRight size={16} className="text-[var(--muted)]" />
            </a>
          ))}
          <a
            href="#booking"
            onClick={() => setIsMobileMenuOpen(false)}
            className="mt-2 w-full min-h-[52px] rounded-full bg-[var(--ink)] text-white font-medium text-base flex items-center justify-center"
          >
            Get a quote
          </a>
        </div>
      )}
    </header>
  );
};

/* ================================================================== */
/* HERO                                                                */
/* ================================================================== */
const COVERFLOW: Array<{ key: string; title: string; caption: string; image: string }> = [
  { key: 'smp', title: 'SMP Logs', caption: 'Fintech marketplace with instant Naira wallet funding', image: IMG.smpLive },
  { key: 'cand', title: 'Candence', caption: 'Calm productivity web app for founders and students', image: IMG.candenceHero },
  { key: 'smp2', title: 'SMP Logs · OTP', caption: 'Real-time OTP delivery flows and clear pricing', image: IMG.smpAlt },
  { key: 'cand2', title: 'Candence · Planner', caption: 'Daily planning, habits and goals in one workspace', image: IMG.candence },
  { key: 'smpm', title: 'SMP Logs · Mobile', caption: 'Built mobile-first for Nigerian data networks', image: IMG.smpMobile },
  { key: 'smp3', title: 'SMP Logs · Wallet', caption: 'One wallet, dedicated account number, instant funding', image: IMG.smp },
  { key: 'cand3', title: 'Candence · Onboarding', caption: 'Interactive onboarding that gets users to value fast', image: IMG.candence },
  { key: 'smp4', title: 'SMP Logs · Home', caption: 'Clear pricing and trust signals from the first screen', image: IMG.smpLive },
];

// A real 3D ring: equal square cards stand round a circle and the whole ring turns,
// so every card rolls round together (front → side → back → other side).
// Geometry follows the reference: radius = 2 × card, perspective ≈ 4.9 × card, 45° apart.

const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const Coverflow = () => {
  const n = COVERFLOW.length;
  const step = 360 / n;
  const [pos, setPos] = useState(0); // continuous ring position; integer = a card faces you
  const posRef = useRef(0);
  const anim = useRef<{ from: number; to: number; start: number } | null>(null);

  const rollTo = (target: number) => {
    anim.current = { from: posRef.current, to: target, start: performance.now() };
  };

  useEffect(() => {
    let raf = 0;
    const tick = (t: number) => {
      const a = anim.current;
      if (a) {
        const k = Math.min(1, (t - a.start) / 1400);
        posRef.current = a.from + (a.to - a.from) * easeInOut(k);
        setPos(posRef.current);
        if (k >= 1) anim.current = null;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      if (!anim.current) rollTo(Math.round(posRef.current) + 1);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const active = ((Math.round(pos) % n) + n) % n;
  const current = COVERFLOW[active];

  return (
    <div className="relative w-full" role="region" aria-roledescription="carousel" aria-label="Selected projects">
      <div
        className="relative mx-auto"
        style={
          {
            '--S': 'clamp(112px, 16.5vw, 248px)',
            height: 'calc(var(--S) * 1.75)',
            perspective: 'calc(var(--S) * 4.92)',
          } as CSSProperties
        }
      >
        <div
          className="absolute inset-0"
          style={{ transformStyle: 'preserve-3d', transform: `rotateY(${-pos * step}deg)` }}
        >
          {COVERFLOW.map((item, i) => {
            // where this card sits round the ring right now, in degrees from the front
            const a = ((((i - pos) * step + 180) % 360) + 360) % 360 - 180;
            const abs = Math.abs(a);
            const opacity = abs <= 70 ? 1 : Math.max(0, 1 - (abs - 70) / 30);
            const steps = Math.round(a / step);
            return (
              <button
                key={item.key}
                type="button"
                tabIndex={abs < step / 2 ? 0 : -1}
                aria-label={`Show ${item.title}`}
                onClick={() => rollTo(Math.round(posRef.current) + steps)}
                className="absolute left-1/2 top-1/2 overflow-hidden rounded-[18px] bg-white shadow-[0_24px_50px_-24px_rgba(20,20,50,0.45)]"
                style={{
                  width: 'var(--S)',
                  height: 'var(--S)',
                  margin: 'calc(var(--S) / -2) 0 0 calc(var(--S) / -2)',
                  transform: `rotateY(${i * step}deg) translateZ(calc(var(--S) * 2))`,
                  backfaceVisibility: 'hidden',
                  opacity,
                  pointerEvents: opacity < 0.2 ? 'none' : 'auto',
                }}
              >
                <img
                  src={item.image}
                  alt=""
                  decoding="async"
                  fetchPriority={i === 0 ? 'high' : undefined}
                  className="absolute inset-0 w-full h-full object-cover object-left-top"
                />
              </button>
            );
          })}
        </div>
      </div>

      <p aria-live="polite" className="mt-4 md:mt-5 text-center text-sm text-[var(--muted)] min-h-[2.5em] px-6">
        <span className="font-semibold text-[var(--ink)]">{current.title}</span>
        <span className="mx-1.5">·</span>
        {current.caption}
      </p>
    </div>
  );
};

const Hero = () => {
  return (
    <section
      aria-label="Introduction"
      className="panel pt-20 md:pt-24 pb-16 md:pb-24"
    >
      <Coverflow />

      <div className="container-apple relative z-10 mt-4 md:mt-6 text-center">
        <h1
          className="tracking-[-0.03em] leading-[1.06] text-[var(--ink)] font-normal"
          style={{ fontSize: 'clamp(2.4rem, 5vw, 4.25rem)' }}
        >
          <BlurText text="Websites that grow" className="block" delay={150} step={22} />
          <BlurText text="Nigerian businesses" className="block" delay={500} step={22} />
        </h1>
        <p className="mt-5 mx-auto max-w-xl text-base md:text-lg text-[var(--ink-soft)] leading-relaxed">
          Fast portfolios, e-commerce stores and custom web apps — designed, built and launched in
          weeks, Paystack-ready and fully yours.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <a
            href="#booking"
            className="whitespace-nowrap min-h-[48px] px-7 rounded-full bg-[var(--ink)] text-white font-medium inline-flex items-center gap-2 hover:bg-black transition-colors"
          >
            Get a quote
          </a>
          <a
            href="#work"
            className="whitespace-nowrap min-h-[48px] px-6 rounded-full text-[var(--ink)] font-medium inline-flex items-center gap-1.5 hover:bg-white/70 transition-colors"
          >
            See our work <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
    </section>
  );
};

/* ================================================================== */
/* ABOUT — dark tiled act with phone                                   */
/* ================================================================== */
const PhoneMock = () => (
  <div className="relative w-[300px] sm:w-[340px] h-[560px] sm:h-[600px] rounded-b-[52px] bg-black border-x-[10px] border-b-[10px] border-[#0b0b0d] shadow-[0_40px_80px_rgba(0,0,0,0.6)] overflow-hidden">
    <div className="bg-[#efeef3] px-4 pt-6 pb-5">
      <div className="flex items-center gap-2">
        <span className="h-10 px-4 rounded-full border border-black/20 inline-flex items-center gap-1.5 text-[13px] text-[var(--ink)]">
          <ArrowUp size={14} /> Quote
        </span>
        <span className="h-10 px-4 rounded-full border border-black/20 inline-flex items-center gap-1.5 text-[13px] text-[var(--ink)]">
          <ArrowDown size={14} /> WhatsApp
        </span>
        <span className="h-10 w-10 rounded-full border border-black/20 grid place-items-center text-[var(--ink)] text-xs tracking-tighter">
          ⋮
        </span>
      </div>
      <div className="mt-5 flex gap-3 -mr-10">
        <IriCard
          image={IMG.smpAlt}
          className="w-[200px] h-[128px] shrink-0 text-[13px]"
        />
        <IriCard variant="stripes" className="w-[120px] h-[128px] shrink-0" />
      </div>
    </div>
    <div className="px-4 pt-5">
      <p className="text-white text-[17px] font-medium">Quick builds</p>
      <div className="mt-3 flex items-center gap-2">
        <span className="w-11 h-11 rounded-full bg-white/10 grid place-items-center text-white/60">
          <Plus size={16} />
        </span>
        {[
          { n: 'Portfolio', v: 'cubes' as const },
          { n: 'Store', v: 'stripes' as const },
          { n: 'Web app', v: 'swirl' as const },
        ].map((c) => (
          <span
            key={c.n}
            className="h-11 pl-1 pr-3 rounded-full border border-white/15 inline-flex items-center gap-2 text-white text-[12px] whitespace-nowrap"
          >
            <span className="relative w-8 h-8 rounded-full overflow-hidden">
              <IriArt variant={c.v} />
            </span>
            {c.n}
          </span>
        ))}
      </div>
    </div>
    <div className="mt-6 mx-4 border-t border-white/10" />
    <div className="absolute inset-x-4 bottom-0 top-[352px] sm:top-[360px] rounded-t-[22px] overflow-hidden">
      <img src={IMG.smpMobile} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover object-top" />
    </div>
  </div>
);

const About = () => {
  const metrics = [
    { value: '5+ yrs', label: 'Building for Nigerian brands' },
    { value: '150+', label: 'Websites & stores shipped' },
    { value: '2–3 wks', label: 'Average launch timeline' },
    { value: '100%', label: 'Client code ownership' },
  ];
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <Panel id="about" label="About GENZ CODE" className="!bg-[#111215]">
      <TileWall className="pt-6 md:pt-0">
        <div
          ref={ref}
          className="container-apple relative grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-start gap-10 md:gap-6"
        >
          {/* left copy */}
          <div className="relative md:pt-[200px] flex flex-col items-center md:items-start text-center md:text-left">
            <p
              className="text-white leading-[1.05] tracking-[-0.03em]"
              style={{ fontSize: 'clamp(2.6rem, 4.6vw, 4.2rem)' }}
            >
              <BlurText text="Let's" className="block font-light" play={inView} />
              <BlurText text="learn" className="block font-light" play={inView} delay={140} />
              <BlurText text="more" className="block font-bold" play={inView} delay={280} />
            </p>
            <ForkArrow id="l" className="hidden md:block w-[180px] mt-2 -ml-6" />
          </div>

          {/* phone */}
          <div className="relative flex justify-center order-first md:order-none">
            <PhoneMock />
          </div>

          {/* right copy */}
          <div className="relative md:pt-[200px] flex flex-col items-center md:items-end text-center md:text-right">
            <Asterisk spin className="w-7 h-7 text-white mb-2" />
            <p
              className="text-white leading-[1.05] tracking-[-0.03em]"
              style={{ fontSize: 'clamp(2.6rem, 4.6vw, 4.2rem)' }}
            >
              <BlurText text="about" className="block font-light text-white/40" play={inView} delay={200} />
              <BlurText text="genzcode" className="block font-bold" play={inView} delay={340} />
            </p>
            <ForkArrow id="r" className="hidden md:block w-[180px] mt-2 -mr-6" />
          </div>
        </div>

        {/* floor: metrics */}
        <div className="relative border-t border-white/10 bg-[linear-gradient(180deg,#1b1c20,#121316)]">
          <div className="container-apple py-10 md:py-12 grid grid-cols-2 lg:grid-cols-4 gap-8">
            {metrics.map((m, i) => (
              <RevealBlock key={m.label} style={{ transitionDelay: `${i * 90}ms` }}>
                <p className="text-white text-3xl md:text-4xl font-semibold tracking-tight tabular-nums">
                  {m.value}
                </p>
                <p className="text-white/55 text-sm mt-1">{m.label}</p>
              </RevealBlock>
            ))}
          </div>
        </div>
      </TileWall>
    </Panel>
  );
};

/* ================================================================== */
/* SERVICES — scattered bento                                          */
/* ================================================================== */
const Scatter = ({
  children,
  className = '',
  on,
  i,
  sx,
  sy,
  sr = '0deg',
}: {
  children: ReactNode;
  className?: string;
  on: boolean;
  i: number;
  sx: string;
  sy: string;
  sr?: string;
}) => (
  <div
    className={`scatter ${on ? 'is-in' : ''} ${className}`}
    style={{ '--sx': sx, '--sy': sy, '--sr': sr, transitionDelay: `${i * 90}ms` } as CSSProperties}
  >
    {children}
  </div>
);

const Services = () => {
  const { ref, inView } = useInView<HTMLDivElement>('0px 0px -10% 0px');

  const items = [
    {
      tag: 'Portfolio Sites',
      title: 'Personal brands that command higher fees.',
      points: ['Custom editorial layout', 'Case study showcase', 'Direct inquiry routing'],
    },
    {
      tag: 'E-Commerce Stores',
      title: 'Online stores engineered to sell on mobile.',
      points: ['Paystack & card checkout', 'Inventory & order alerts', 'Built for Nigerian mobile data'],
    },
    {
      tag: 'Custom Web Apps',
      title: 'Software shaped around how you operate.',
      points: ['Role-based portals & auth', 'Server-verified transactions', 'Clean docs & handover'],
    },
    {
      tag: 'Business Websites',
      title: 'A reliable storefront for growing companies.',
      points: ['5–8 tailored pages', 'Technical SEO & SSL', '30–90 days support'],
    },
  ];

  return (
    <Panel id="services" label="Services" className="py-20 md:py-28">
      <div className="container-apple">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 md:mb-16">
          <SplitHeading light="Everything you need" bold="to look credible." />
          <p className="max-w-sm text-[var(--muted)] text-base md:text-lg leading-relaxed">
            Four kinds of builds, one standard: fast on Nigerian mobile data, Paystack-ready and fully yours.
          </p>
        </div>

        <div ref={ref} className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          {/* col 1 */}
          <div className="flex flex-col gap-4 md:gap-5">
            <Scatter on={inView} i={0} sx="-80px" sy="80px" sr="-6deg">
              <div className="relative h-[230px] rounded-[30px] overflow-hidden bg-[var(--accent)]">
                <div className="relative p-7 md:p-8 text-white">
                  <p className="text-5xl font-bold tracking-tight">+150</p>
                  <p className="text-xl font-bold mt-1 leading-tight">websites</p>
                  <p className="text-xl font-light leading-tight">shipped.</p>
                </div>
              </div>
            </Scatter>
            <Scatter on={inView} i={3} sx="-60px" sy="140px" sr="4deg">
              <div className="relative h-[420px] rounded-[30px] overflow-hidden tile-wall">
                <div className="absolute inset-0 tile-wall-light" />
                <div className="relative p-7 md:p-8 text-white">
                  <p className="text-3xl font-bold leading-tight">E-Commerce</p>
                  <p className="text-3xl font-light leading-tight">Stores</p>
                  <p className="mt-3 text-white/60 text-sm max-w-[230px]">
                    Paystack checkout with server-verified webhooks.
                  </p>
                </div>
                <div className="absolute right-6 bottom-28 flex items-end gap-2 -rotate-[22deg]">
                  {[40, 64, 52, 88].map((h, k) => (
                    <span key={k} className="w-9 bg-white rounded-sm" style={{ height: h }} />
                  ))}
                </div>
                <div className="absolute left-6 right-6 bottom-6 flex flex-wrap gap-2">
                  {['Card', 'Transfer', 'USSD'].map((m) => (
                    <span
                      key={m}
                      className="h-10 px-4 rounded-full border border-white/15 bg-white/5 inline-flex items-center gap-2 text-white text-xs"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </Scatter>
          </div>

          {/* col 2 */}
          <div className="flex flex-col gap-4 md:gap-5">
            <Scatter on={inView} i={1} sx="0px" sy="-80px">
              <div className="relative h-[130px] rounded-full overflow-hidden grid place-items-center bg-[var(--ink)]">
                <p className="relative text-white text-2xl md:text-[1.7rem]">
                  <span className="font-light">Portfolio</span> <span className="font-bold">Sites</span>
                </p>
              </div>
            </Scatter>
            <Scatter on={inView} i={4} sx="0px" sy="120px">
              <div className="relative h-[380px] rounded-[30px] overflow-hidden bg-black p-3">
                <div className="h-[62%] rounded-[22px] overflow-hidden bg-white">
                  <img
                    src={IMG.candence}
                    alt="Candence web app built by GENZ CODE"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-left-top"
                  />
                </div>
                <div className="px-3 pt-5">
                  <p className="text-white text-xl">
                    <span className="font-bold">Custom</span> <span className="font-light">Web Apps</span>
                  </p>
                  <div className="mt-3 flex gap-2">
                    {['Portals', 'Dashboards', 'SaaS'].map((t) => (
                      <span
                        key={t}
                        className="h-9 px-4 rounded-full border border-white/15 inline-flex items-center text-white/80 text-xs"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Scatter>
            <Scatter on={inView} i={6} sx="0px" sy="80px">
              <div className="relative h-[130px] rounded-full overflow-hidden grid place-items-center bg-white ring-1 ring-black/5">
                <p className="relative text-[var(--ink)] text-2xl md:text-[1.7rem]">
                  <span className="font-bold text-[var(--accent)]">Business</span>{' '}
                  <span className="font-light">Websites</span>
                </p>
              </div>
            </Scatter>
          </div>

          {/* col 3 */}
          <div className="flex flex-col gap-4 md:gap-5">
            <Scatter on={inView} i={2} sx="80px" sy="-60px" sr="6deg">
              <div className="relative h-[400px] rounded-[30px] overflow-hidden bg-[#2a2b30]">
                <div className="absolute inset-0 tile-wall opacity-80" />
                <div
                  className="absolute right-[-30%] top-[6%] w-[120%] aspect-[1801/853] rounded-2xl overflow-hidden ring-[6px] ring-black shadow-2xl"
                  style={{ transform: 'rotate(-32deg)' }}
                >
                  <img
                    src={IMG.smp}
                    alt="SMP Logs platform built by GENZ CODE"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="absolute left-7 bottom-7 text-white">
                  <p className="text-5xl font-bold tracking-tight">+5 yrs</p>
                  <p className="text-lg">
                    <span className="font-light text-white/70">building</span>{' '}
                    <span className="font-semibold">for Nigeria</span>
                  </p>
                </div>
              </div>
            </Scatter>
            <Scatter on={inView} i={5} sx="80px" sy="100px" sr="-4deg">
              <div className="relative h-[250px] rounded-[30px] overflow-hidden bg-white ring-1 ring-black/5">
                <div className="relative p-7 md:p-8">
                  <p className="text-3xl text-[var(--ink)]">
                    <span className="font-bold">2–3</span> <span className="font-light">weeks</span>
                  </p>
                  <p className="text-sm text-[var(--muted)] mt-1">average launch timeline</p>
                </div>
              </div>
            </Scatter>
          </div>
        </div>

        {/* detailed list */}
        <div className="mt-14 md:mt-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 border-t border-[var(--border-hairline)] pt-10">
          {items.map((item, i) => (
            <RevealBlock key={item.tag} style={{ transitionDelay: `${i * 80}ms` }}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)] flex items-center gap-2">
                <Asterisk className="w-3 h-3" /> {item.tag}
              </p>
              <h3 className="mt-3 text-lg font-semibold leading-snug text-[var(--ink)]">{item.title}</h3>
              <ul className="mt-4 space-y-2 text-sm text-[var(--muted)]">
                {item.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2">
                    <Check size={14} className="text-[var(--accent)] shrink-0" />
                    {pt}
                  </li>
                ))}
              </ul>
            </RevealBlock>
          ))}
        </div>
      </div>
    </Panel>
  );
};

/* ================================================================== */
/* WORK — "Our Work" over tilted screens                               */
/* ================================================================== */
const SelectedWork = () => {
  const { ref, inView } = useInView<HTMLDivElement>();
  const projects = [
    {
      name: 'SMP Logs',
      domain: 'smplogs.org',
      category: 'Fintech & Digital Growth',
      headline: 'Automated digital services with instant Naira wallet funding.',
      summary:
        'A high-contrast marketplace with real-time OTP delivery flows, clear pricing, and sub-second mobile page transitions.',
      image: IMG.smp,
      alt: 'SMP Logs website interface designed by GENZ CODE',
    },
    {
      name: 'Candence',
      domain: 'candence-app.vercel.app',
      category: 'Productivity & SaaS',
      headline: 'Turning scattered daily goals into one calm workspace.',
      summary:
        'An editorial web app combining daily planning, habit tracking, and interactive onboarding for founders and students.',
      image: IMG.candence,
      alt: 'Candence Life OS web application designed by GENZ CODE',
    },
  ];

  return (
    <Panel id="work" label="Selected work" className="!bg-[#0d0e11]">
      {/* stage */}
      <div ref={ref} className="relative h-[560px] md:h-[760px] overflow-hidden">
        <div className="absolute inset-0 tile-wall opacity-60" />


        <div
          className={`absolute left-[8%] md:left-[18%] top-[6%] w-[110%] md:w-[78%] aspect-[1801/853] rounded-[20px] overflow-hidden ring-[8px] ring-black shadow-[0_60px_120px_rgba(0,0,0,0.7)] transition-all duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            inView ? 'opacity-100 blur-0' : 'opacity-0 blur-md'
          }`}
          style={{
            transform: inView
              ? 'perspective(1800px) rotateX(38deg) rotateZ(-22deg)'
              : 'perspective(1800px) rotateX(38deg) rotateZ(-22deg) translate3d(0,-120px,0)',
          }}
        >
          <img src={IMG.smp} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </div>
        <div
          className={`absolute right-[-18%] md:right-[-6%] bottom-[-14%] w-[70%] md:w-[44%] aspect-[1720/846] rounded-[20px] overflow-hidden ring-[8px] ring-black shadow-[0_60px_120px_rgba(0,0,0,0.7)] transition-all duration-[1400ms] delay-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            inView ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            transform: inView
              ? 'perspective(1800px) rotateX(30deg) rotateZ(-16deg)'
              : 'perspective(1800px) rotateX(30deg) rotateZ(-16deg) translate3d(0,140px,0)',
          }}
        >
          <img src={IMG.candence} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
        </div>

        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(13,14,17,0.85)_100%)]" />

        <h2 className="absolute left-6 md:left-14 bottom-8 md:bottom-14 leading-[0.86] tracking-[-0.045em]">
          <span
            className="block font-extralight text-white/90 [-webkit-text-stroke:1.5px_#fff] text-transparent"
            style={{ fontSize: 'clamp(4rem, 11vw, 9.5rem)' }}
          >
            Our
          </span>
          <span className="block font-bold text-metal" style={{ fontSize: 'clamp(4rem, 11vw, 9.5rem)' }}>
            Work
          </span>
        </h2>
      </div>

      {/* project details */}
      <div className="container-apple py-14 md:py-20 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {projects.map((p, i) => (
          <RevealBlock
            key={p.name}
            style={{ transitionDelay: `${i * 120}ms` }}
            className="group rounded-[30px] bg-white/[0.04] ring-1 ring-white/10 p-3 hover:bg-white/[0.07] transition-colors"
          >
            <div className="rounded-[22px] overflow-hidden aspect-[16/8.5] bg-black">
              <img
                src={p.image}
                alt={p.alt}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-left-top group-hover:scale-[1.03] transition-transform duration-700"
              />
            </div>
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">
                  {p.name} · {p.category}
                </p>
                <span className="text-xs text-white/40 truncate">{p.domain}</span>
              </div>
              <h3 className="mt-3 text-white text-2xl font-semibold leading-snug tracking-tight">{p.headline}</h3>
              <p className="mt-3 text-white/60 leading-relaxed">{p.summary}</p>
            </div>
          </RevealBlock>
        ))}
      </div>
    </Panel>
  );
};

/* ================================================================== */
/* PROCESS                                                             */
/* ================================================================== */
const Process = () => {
  const steps = [
    { num: '01', title: 'Discover', desc: 'We align on your goals, customers, pages, and timeline before any design begins.', art: 'cubes' as const },
    { num: '02', title: 'Design', desc: 'You review clean, mobile-first layouts shaped around clear messaging and action.', art: 'swirl' as const },
    { num: '03', title: 'Build', desc: 'We engineer fast, secure pages with verified Paystack flows and WhatsApp triggers.', art: 'stripes' as const },
    { num: '04', title: 'Launch', desc: 'Domain, SSL and SEO essentials, every form tested, and full ownership handed over.', art: 'blue' as const },
  ];

  return (
    <Panel id="process" label="Process" className="py-20 md:py-28">
      <div className="container-apple">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 md:mb-16">
          <SplitHeading
            light="From brief"
            bold={
              <>
                to launch <Asterisk spin className="w-[0.55em] h-[0.55em] text-[var(--muted)] align-middle" />
              </>
            }
          />
          <Eyebrow>Four focused steps</Eyebrow>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {steps.map((s, i) => (
            <RevealBlock
              key={s.num}
              style={{ transitionDelay: `${i * 100}ms` }}
              className="relative rounded-[30px] bg-white ring-1 ring-black/5 p-3 flex flex-col"
            >
              <div className="relative h-36 rounded-[22px] overflow-hidden">
                <IriArt variant={s.art} />
                <span className="absolute right-4 bottom-1 text-7xl font-semibold leading-none text-transparent [-webkit-text-stroke:1.5px_rgba(255,255,255,0.95)] tracking-tight">
                  {s.num}
                </span>
              </div>
              <div className="p-4 pt-5">
                <h3 className="text-xl font-bold text-[var(--ink)]">{s.title}</h3>
                <p className="mt-2 text-[var(--muted)] leading-relaxed">{s.desc}</p>
              </div>
            </RevealBlock>
          ))}
        </div>
      </div>
    </Panel>
  );
};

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
      desc: 'For creators, freelancers, and personal brands.',
      features: ['3–5 clean pages', 'Mobile-first layout', 'Contact & WhatsApp links', '1 month support'],
      popular: false,
      art: 'cubes' as const,
    },
    {
      name: 'Business Website',
      websiteType: 'Business Website' as WebsiteType,
      price: '₦250k – ₦350k',
      desc: 'For growing companies winning clients online.',
      features: ['5–8 custom pages', 'Booking & lead capture', 'Technical SEO setup', '3 months support'],
      popular: true,
      art: 'swirl' as const,
    },
    {
      name: 'E-Commerce Store',
      websiteType: 'E-commerce Store' as WebsiteType,
      price: '₦500k – ₦700k',
      desc: 'For retail brands selling across Nigeria.',
      features: ['Product catalog & cart', 'Paystack checkout & webhooks', 'Inventory dashboard', 'Order alerts'],
      popular: false,
      art: 'stripes' as const,
    },
    {
      name: 'Custom Web App',
      websiteType: 'Premium Custom' as WebsiteType,
      price: '₦700k+',
      desc: 'For portals, SaaS products, and custom workflows.',
      features: ['Bespoke architecture', 'Cloud auth & database', 'Custom API integrations', 'Priority engineering'],
      popular: false,
      art: 'blue' as const,
    },
  ];

  return (
    <Panel id="pricing" label="Pricing" className="py-20 md:py-28">
      <div className="container-apple">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 md:mb-16">
          <SplitHeading light="Transparent packages" bold="in Naira." />
          <p className="max-w-sm text-[var(--muted)] text-base md:text-lg leading-relaxed">
            50% deposit to start, 30% on prototype approval, 20% at launch handover.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {plans.map((plan, i) => {
            const paystackLink = getPaystackPaymentUrl(plan.websiteType);
            const dark = plan.popular;
            return (
              <RevealBlock
                key={plan.name}
                style={{ transitionDelay: `${i * 90}ms` }}
                className={`relative rounded-[30px] p-3 flex flex-col ${
                  dark ? 'bg-[var(--ink)] text-white' : 'bg-white ring-1 ring-black/5 text-[var(--ink)]'
                }`}
              >
                <div className="relative h-24 rounded-full overflow-hidden ring-1 ring-white/10">
                  <IriArt variant={plan.art} />
                  {plan.popular && (
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 h-8 px-3 rounded-full bg-white/90 text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-1.5">
                      <Asterisk className="w-3 h-3" /> Popular
                    </span>
                  )}
                </div>

                <div className="p-4 pt-6 flex-1 flex flex-col">
                  <h3 className="text-base font-semibold">{plan.name}</h3>
                  <p className="mt-2 text-[1.7rem] font-bold tracking-tight tabular-nums leading-tight">
                    {plan.price}
                  </p>
                  <p className={`mt-2 text-sm leading-relaxed ${dark ? 'text-white/60' : 'text-[var(--muted)]'}`}>
                    {plan.desc}
                  </p>

                  <ul className={`mt-6 mb-8 space-y-2.5 text-sm ${dark ? 'text-white/80' : 'text-[var(--ink-soft)]'}`}>
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check size={15} className={`mt-0.5 shrink-0 ${dark ? 'text-[#a99bff]' : 'text-[var(--accent)]'}`} />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto space-y-2">
                    <a
                      href="#booking"
                      onClick={() => {
                        onSelectPlanType(plan.websiteType);
                        trackEvent('select_package', {
                          package_name: plan.name,
                          website_type: plan.websiteType,
                        });
                      }}
                      className={`w-full min-h-[48px] px-4 rounded-full font-medium text-sm flex items-center justify-center gap-1.5 transition-colors ${
                        dark
                          ? 'bg-white text-[var(--ink)] hover:bg-white/90'
                          : 'bg-[var(--ink)] text-white hover:bg-black'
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
                          trackEvent('begin_checkout', {
                            website_type: plan.websiteType,
                            source: 'pricing_card',
                            currency: 'NGN',
                          })
                        }
                        className={`w-full min-h-[44px] px-4 rounded-full border font-medium text-xs flex items-center justify-center gap-1.5 transition-colors ${
                          dark
                            ? 'border-white/15 text-white/70 hover:text-white hover:bg-white/5'
                            : 'border-[var(--border-hairline)] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--bg-surface-2)]'
                        }`}
                      >
                        <CreditCard size={14} />
                        <span>Pay 50% deposit</span>
                      </a>
                    )}
                  </div>
                </div>
              </RevealBlock>
            );
          })}
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (!showEstimator) {
                trackEvent('open_estimator');
              }
              onToggleEstimator();
            }}
            aria-expanded={showEstimator}
            aria-controls="estimator"
            className="min-h-[48px] px-6 rounded-full bg-white ring-1 ring-black/5 hover:ring-black/15 text-sm font-medium text-[var(--ink)] inline-flex items-center gap-2 transition-shadow"
          >
            <SlidersHorizontal size={15} className="text-[var(--accent)]" />
            <span>
              {showEstimator ? 'Hide custom scope calculator' : 'Customize scope & calculate exact Naira estimate'}
            </span>
          </button>
        </div>

        {showEstimator && <ServiceEstimator onApplyEstimate={onApplyEstimate} />}
      </div>
    </Panel>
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
      art: 'swirl' as const,
    },
    {
      quote:
        'They kept every milestone clear and tested the whole Paystack flow before we went live. Most of our buyers shop on their phones and the site opens immediately.',
      name: 'Chidinma Okafor',
      role: 'Creative Director, Studio Kora',
      art: 'cubes' as const,
    },
    {
      quote:
        'No technical jargon, no missed deadlines. GENZ CODE delivered clean code we own completely and walked our team through updating everything ourselves.',
      name: 'Ibrahim Bello',
      role: 'Operations Lead, Northern Harvest',
      art: 'stripes' as const,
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
    <Panel id="faq" label="Testimonials and FAQ" className="py-20 md:py-28">
      <div className="container-apple">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <SplitHeading light="Trusted by founders" bold="who care about craft." />
          <Eyebrow>Client words</Eyebrow>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          {testimonials.map((t, i) => (
            <RevealBlock
              key={t.name}
              style={{ transitionDelay: `${i * 100}ms` }}
              className="rounded-[30px] bg-white ring-1 ring-black/5 p-7 flex flex-col justify-between"
            >
              <Asterisk className="w-6 h-6 text-[var(--muted)]" />
              <p className="mt-5 text-[var(--ink)] text-lg leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
              <div className="mt-8 flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[var(--ink)] text-white text-sm font-semibold grid place-items-center shrink-0">
                  {t.name.split(" ").map((w) => w[0]).join("")}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[var(--ink)]">{t.name}</span>
                  <span className="block text-xs text-[var(--muted)]">{t.role}</span>
                </span>
              </div>
            </RevealBlock>
          ))}
        </div>

        <div className="mt-24 md:mt-32 grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10 lg:gap-16">
          <div>
            <SplitHeading light="Clear answers" bold="before we start." />
            <p className="mt-5 text-[var(--muted)] max-w-sm">
              Still unsure? Message us on WhatsApp and a real person replies.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={faq.question}
                  className={`rounded-[26px] transition-colors ${
                    isOpen ? 'bg-white ring-1 ring-black/5' : 'bg-white/50 hover:bg-white/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[64px] px-6 py-4 text-left flex items-center justify-between gap-4"
                  >
                    <span className="text-base md:text-lg font-medium text-[var(--ink)]">{faq.question}</span>
                    <span
                      className={`w-9 h-9 rounded-full grid place-items-center shrink-0 transition-all duration-300 ${
                        isOpen ? 'bg-[var(--ink)] text-white rotate-45' : 'bg-[var(--bg-surface-2)] text-[var(--ink)]'
                      }`}
                    >
                      <Plus size={16} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-6 pr-16 text-[var(--muted)] leading-relaxed">{faq.answer}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
};

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

const Booking = ({
  prefilledEstimate,
  selectedPlanType,
}: {
  prefilledEstimate?: EstimateData | null;
  selectedPlanType?: WebsiteType | null;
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
      setIsSuccess(true);
      trackEvent('generate_lead', {
        website_type: safeType,
        has_estimate: Boolean(prefilledEstimate),
      });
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
    'w-full min-h-[56px] bg-white ring-1 ring-black/[0.07] rounded-full px-6 py-3 text-base text-[var(--ink)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] transition-shadow disabled:opacity-50';
  const labelClass = 'block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)] pl-6';

  return (
    <Panel id="booking" label="Get a quote" className="pt-20 md:pt-28 pb-16 md:pb-24">
      {/* Heading with iridescent ribbons */}
      <div className="relative">
        <div className="container-apple grid grid-cols-1 md:grid-cols-[auto_1fr] items-center gap-6 md:gap-10">
          <SplitHeading light="Enter" bold="your details" className="whitespace-nowrap" />
          <div
            aria-hidden="true"
            className="relative h-20 md:h-28 rounded-l-full overflow-hidden md:-mr-[calc((100vw-min(100vw,1240px))/2+2.5rem)] -mr-5"
          >
            <IriArt variant="swirl" />
          </div>
        </div>
        <div className="mt-6 md:mt-8 grid grid-cols-1 md:grid-cols-[minmax(0,38%)_1fr] items-center gap-6">
          <div aria-hidden="true" className="relative h-20 md:h-28 rounded-r-full overflow-hidden">
            <IriArt variant="rings" />
          </div>
          <p className="px-5 md:px-0 md:pr-10 text-[var(--muted)] text-base md:text-lg max-w-md">
            Share a few details below, or reach us directly on WhatsApp. We reply within one business day.
          </p>
        </div>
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
                <div className="rounded-[36px] bg-white ring-1 ring-black/5 p-8 md:p-12 flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center mb-5">
                    <CheckCircle2 size={32} />
                  </div>
                  <h3 className="text-3xl font-bold text-[var(--ink)] mb-2">Quote request received</h3>
                  <p className="text-base text-[var(--muted)] max-w-md mb-8 leading-relaxed">
                    Thank you, {formData.name}. Our team will review your project scope and follow up shortly.
                  </p>

                  <div className="relative w-full max-w-md rounded-[26px] overflow-hidden mb-8 text-left">
                    <IriArt variant="swirl" />
                    <div className="relative m-1.5 rounded-[22px] bg-white/85 backdrop-blur-md p-5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                          Optional Kickoff Deposit
                        </span>
                        <span className="text-xs font-medium text-[var(--muted)]">Paystack</span>
                      </div>
                      <p className="text-base font-semibold text-[var(--ink)] tabular-nums">
                        {depositInfo.label}: {depositInfo.depositAmount}
                      </p>
                      <p className="text-sm text-[var(--muted)] mt-1 leading-relaxed">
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
                        className="w-full sm:w-auto min-h-[52px] px-7 bg-[var(--ink)] hover:bg-black text-white font-medium rounded-full flex items-center justify-center gap-2 transition-colors"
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
                        className="w-full sm:w-auto min-h-[52px] px-7 bg-[var(--ink)] hover:bg-black text-white font-medium rounded-full flex items-center justify-center gap-2 transition-colors"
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
                      className="w-full sm:w-auto min-h-[52px] px-7 rounded-full ring-1 ring-black/10 bg-white hover:bg-[var(--bg-surface-2)] text-[var(--ink)] font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageSquare size={17} className="text-emerald-600" />
                      <span>Send to WhatsApp</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="mt-5 min-h-[44px] px-4 py-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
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
                    className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--muted)]"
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
                  className={`${inputClass} !rounded-[28px] min-h-[140px] leading-relaxed py-4`}
                  placeholder="Tell us what you want your website to achieve..."
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                />
              </div>

              {errorMsg && (
                <div className="sm:col-span-2 p-4 pl-6 rounded-[26px] bg-red-500/10 ring-1 ring-red-500/25 text-sm text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <span>{errorMsg}</span>
                  <a
                    href={whatsappBookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm transition-colors"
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
                  className="sm:mr-auto min-h-[44px] px-3 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Or message us on WhatsApp</span>
                  <ArrowUpRight size={15} />
                </a>
                <Asterisk spin className="hidden sm:inline-block w-6 h-6 text-[var(--muted)]" />
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full sm:w-auto sm:min-w-[200px] min-h-[56px] px-8 rounded-full bg-[var(--ink)] hover:bg-black text-white font-medium text-base flex items-center justify-center gap-2.5 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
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
            className="min-h-[56px] px-5 rounded-full bg-white/60 hover:bg-white ring-1 ring-black/5 inline-flex items-center gap-2.5 text-[var(--ink)] transition-colors"
          >
            <MessageSquare size={16} className="text-emerald-600" />
            <span>+234 807 735 5546</span>
          </a>
          <a
            href="mailto:hello@genzcode.org"
            className="min-h-[56px] px-5 rounded-full bg-white/60 hover:bg-white ring-1 ring-black/5 inline-flex items-center gap-2.5 text-[var(--ink)] transition-colors"
          >
            <Mail size={16} className="text-[var(--accent)]" />
            <span>hello@genzcode.org</span>
          </a>
          <a
            href="tel:+2348077355546"
            className="min-h-[56px] px-5 rounded-full bg-white/60 hover:bg-white ring-1 ring-black/5 inline-flex items-center gap-2.5 text-[var(--ink)] transition-colors"
          >
            <Phone size={16} className="text-[var(--muted)]" />
            <span>Mon–Fri, 9am–6pm WAT</span>
          </a>
        </div>
      </div>
    </Panel>
  );
};

const FloatingWhatsApp = () => {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Message GENZ CODE on WhatsApp"
      onClick={() => trackEvent('contact_whatsapp', { location: 'floating_button' })}
      className="fixed bottom-5 right-5 z-40 min-h-[48px] pl-4 pr-5 rounded-full bg-[var(--ink)] text-white hover:bg-black shadow-[0_20px_40px_-12px_rgba(0,0,0,0.45)] inline-flex items-center gap-2.5 text-sm font-medium transition-colors"
    >
      <span className="relative flex w-2.5 h-2.5">
        <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
        <span className="relative w-2.5 h-2.5 rounded-full bg-emerald-400" />
      </span>
      <span>WhatsApp</span>
    </a>
  );
};

const Footer = ({
  onOpenLegal,
}: {
  onOpenLegal: (tab: LegalTab) => void;
}) => {
  const { ref, inView } = useInView<HTMLDivElement>();
  return (
    <footer className="panel pt-14 md:pt-20 pb-24 md:pb-10">
      <div className="container-apple">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="sm:col-span-2">
            <a
              href="#"
              className="inline-flex items-center gap-2 min-h-[44px] text-[var(--ink)] font-semibold text-lg tracking-tight mb-3"
            >
              <img
                src="/assets/logo-transparent.png"
                alt=""
                width={420}
                height={419}
                loading="lazy"
                decoding="async"
                className="w-7 h-7 object-contain"
              />
              <span>genzcode</span>
            </a>
            <p className="text-[var(--muted)] max-w-sm leading-relaxed">
              Web design and engineering for Nigerian businesses, creators, and startups. Lagos, Nigeria.
            </p>
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)] mb-3">
              Navigation
            </h4>
            <ul className="text-[var(--ink)]">
              {[
                ['Selected Work', '#work'],
                ['Services', '#services'],
                ['Process', '#process'],
                ['Pricing', '#pricing'],
                ['Get a Quote', '#booking'],
              ].map(([label, href]) => (
                <li key={href}>
                  <a href={href} className="inline-flex items-center min-h-[40px] hover:text-[var(--accent)] transition-colors">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)] mb-3">
              Contact
            </h4>
            <ul className="text-[var(--ink)]">
              <li>
                <a
                  href="mailto:hello@genzcode.org"
                  className="inline-flex items-center min-h-[40px] hover:text-[var(--accent)] transition-colors break-all"
                >
                  hello@genzcode.org
                </a>
              </li>
              <li>
                <a
                  href="tel:+2348077355546"
                  className="inline-flex items-center min-h-[40px] hover:text-[var(--accent)] transition-colors"
                >
                  +234 807 735 5546
                </a>
              </li>
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('contact_whatsapp', { location: 'footer' })}
                  className="inline-flex items-center min-h-[40px] hover:text-[var(--accent)] transition-colors"
                >
                  WhatsApp Support
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Giant wordmark */}
      <div ref={ref} aria-hidden="true" className="mt-14 md:mt-20 px-2 select-none overflow-hidden">
        <p
          className="font-bold text-[var(--ink)] tracking-[-0.06em] leading-[0.95] pb-[0.08em] text-center whitespace-nowrap"
          style={{ fontSize: 'clamp(4.5rem, 19.5vw, 19rem)' }}
        >
          <BlurText text="genzc" play={inView} step={60} />
          <Asterisk
            spin
            strokeWidth={3}
            className={`w-[0.6em] h-[0.6em] text-[var(--muted)] -translate-y-[0.02em] blur-char ${inView ? 'blur-char-in' : ''}`}
          />
          <BlurText text="de" play={inView} delay={360} step={60} />
        </p>
      </div>

      <div className="container-apple">
        <div className="mt-8 pt-6 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row justify-between items-center gap-4 text-sm text-[var(--muted)]">
          <p>© {new Date().getFullYear()} GENZ CODE. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="min-h-[44px] inline-flex items-center hover:text-[var(--ink)] transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="min-h-[44px] inline-flex items-center hover:text-[var(--ink)] transition-colors"
            >
              Terms of Service
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

interface PaymentReceiptBanner {
  status: 'verifying' | 'verified' | 'error';
  message: string;
  reference?: string;
  amountNaira?: number;
}

export default function App() {
  const [activeEstimate, setActiveEstimate] = useState<EstimateData | null>(null);
  const [selectedPlanType, setSelectedPlanType] = useState<WebsiteType | null>(null);
  const [showEstimator, setShowEstimator] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<PaymentReceiptBanner | null>(null);

  useEffect(() => {
    initGoogleAnalytics();
  }, []);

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

    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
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
        <Navbar />

        {paymentBanner && (
          <div className="fixed top-24 inset-x-0 z-50 px-4 flex justify-center pointer-events-none">
            <div
              role="status"
              className={`pointer-events-auto max-w-lg w-full rounded-[26px] p-4 pl-6 ring-1 shadow-[var(--surface-shadow)] backdrop-blur-md flex items-start justify-between gap-3 ${
                paymentBanner.status === 'verified'
                  ? 'bg-emerald-950/95 ring-emerald-500/40 text-emerald-100'
                  : paymentBanner.status === 'error'
                  ? 'bg-red-950/95 ring-red-500/40 text-red-100'
                  : 'bg-white/95 ring-black/10 text-[var(--ink)]'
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
          <Hero />
          <About />
          <Services />
          <SelectedWork />
          <Process />
          <Pricing
            onSelectPlanType={(type) => setSelectedPlanType(type)}
            showEstimator={showEstimator}
            onToggleEstimator={() => setShowEstimator((prev) => !prev)}
            onApplyEstimate={(est) => setActiveEstimate(est)}
          />
          <TestimonialsAndFAQ />
          <Booking prefilledEstimate={activeEstimate} selectedPlanType={selectedPlanType} />
        </main>

        <Footer onOpenLegal={(tab) => setLegalTab(tab)} />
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

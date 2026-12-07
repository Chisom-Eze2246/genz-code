/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, FormEvent, ReactNode } from 'react';
import {
  Check,
  MessageSquare,
  Phone,
  Mail,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  CreditCard,
  SlidersHorizontal,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ServiceEstimator, EstimateData } from './components/ServiceEstimator';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminLeadsModal } from './components/AdminLeadsModal';
import { LegalModal, LegalTab } from './components/LegalModal';
import { TurnstileWidget } from './components/TurnstileWidget';
import { useReveal, useHeroParallax } from './hooks/useReveal';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  db,
  BOOKING_LIMITS,
  WEBSITE_TYPES,
  WebsiteType,
  OperationType,
  handleFirestoreError,
} from './firebase';
import { getPaystackPaymentUrl, getDepositInfo } from './paystack';
import {
  checkClientBookingRateLimit,
  recordClientBookingAttempt,
} from './utils/rateLimit';
import { initGoogleAnalytics, trackEvent, trackPageView } from './utils/analytics';

const WHATSAPP_URL =
  'https://wa.me/2348077355546?text=Hello%20GENZ%20CODE%2C%20I%20would%20like%20to%20inquire%20about%20building%20a%20website%20for%20my%20business.';

const RevealBlock = ({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) => {
  const { ref, isVisible } = useReveal<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={`reveal ${isVisible ? 'reveal-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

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
    <header className="fixed top-0 left-0 right-0 z-50 nav-translucent">
      <nav
        aria-label="Primary navigation"
        className="container-apple h-14 sm:h-16 flex items-center justify-between gap-4"
      >
        <a
          href="#"
          className="inline-flex items-center gap-2.5 min-h-[44px] text-[var(--text-primary)] font-semibold text-base sm:text-lg tracking-tight whitespace-nowrap"
        >
          <img
            src="/assets/logo-transparent.png"
            alt="GENZ CODE logo"
            width={420}
            height={419}
            decoding="async"
            className="w-7 h-7 object-contain flex-shrink-0"
          />
          <span>GENZ CODE</span>
        </a>

        {/* Desktop Links (4 links max) */}
        <div className="hidden md:flex items-center gap-7 lg:gap-8">
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors min-h-[44px] inline-flex items-center"
            >
              {link.name}
            </a>
          ))}
        </div>

        <div className="hidden md:flex items-center">
          <a
            href="#booking"
            className="min-h-[36px] px-4 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-sm font-medium inline-flex items-center transition-colors whitespace-nowrap"
          >
            Get a quote
          </a>
        </div>

        {/* Mobile Toggle */}
        <button
          ref={toggleBtnRef}
          type="button"
          className="md:hidden w-11 h-11 rounded-full flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] transition-colors"
          aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-nav-menu"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
        >
          {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {/* Mobile Dropdown */}
      {isMobileMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="md:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-4 flex flex-col gap-1"
        >
          {navLinks.map((link) => (
            <a
              key={link.name}
              href={link.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className="w-full min-h-[44px] px-2 flex items-center text-base font-medium text-[var(--text-primary)] border-b border-[var(--border-subtle)] last:border-b-0"
            >
              {link.name}
            </a>
          ))}
          <div className="pt-3">
            <a
              href="#booking"
              onClick={() => setIsMobileMenuOpen(false)}
              className="w-full min-h-[48px] rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium text-base flex items-center justify-center transition-colors"
            >
              Get a quote
            </a>
          </div>
        </div>
      )}
    </header>
  );
};

const Hero = () => {
  const parallaxOffset = useHeroParallax(22);

  return (
    <section className="relative pt-28 sm:pt-36 lg:pt-40 pb-16 sm:pb-24 overflow-hidden">
      {/* Subtle radial depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full blur-[120px]"
        style={{ background: 'var(--hero-glow)' }}
      />

      <div className="container-apple relative z-10 text-center">
        <h1
          className="font-semibold tracking-[-0.03em] leading-[1.05] text-[var(--text-primary)] mx-auto max-w-4xl"
          style={{
            fontSize: 'clamp(2.75rem, 6.2vw, 5.25rem)',
            textWrap: 'balance',
          }}
        >
          Websites crafted to win customers.
        </h1>

        <p
          className="mt-6 text-lg sm:text-xl text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed"
          style={{ textWrap: 'balance' }}
        >
          Fast portfolios, e-commerce stores, and custom web apps engineered for Nigerian businesses.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6">
          <a
            href="#booking"
            className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium text-base inline-flex items-center justify-center transition-colors"
          >
            Get a quote
          </a>
          <a
            href="#work"
            className="min-h-[44px] px-2 text-base font-medium text-[var(--accent)] hover:opacity-80 inline-flex items-center gap-1 transition-opacity"
          >
            <span>See our work</span>
            <ChevronRight size={18} />
          </a>
        </div>

        {/* Large Flagship Showcase */}
        <div
          className="mt-14 sm:mt-20 mx-auto max-w-[1040px]"
          style={{
            transform: parallaxOffset ? `translate3d(0, ${parallaxOffset}px, 0)` : undefined,
            transition: 'transform 120ms ease-out',
          }}
        >
          <div
            className="rounded-[22px] sm:rounded-[28px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--device-frame)]"
            style={{ boxShadow: 'var(--surface-shadow)' }}
          >
            <div className="h-9 sm:h-10 px-4 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--device-bar)]">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                smplogs.org
              </span>
              <span className="text-xs text-[var(--text-tertiary)] hidden sm:inline">
                Built by GENZ CODE
              </span>
            </div>
            <img
              src="/assets/aistudio/Screenshot_2026-11-27_163914_378e5e02.png"
              alt="SMP Logs web platform built by GENZ CODE"
              width={1801}
              height={853}
              fetchPriority="high"
              decoding="async"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

const ProofStrip = () => {
  const metrics = [
    { value: '5+ yrs', label: 'Building for Nigerian brands' },
    { value: '150+', label: 'Websites and stores shipped' },
    { value: '2–3 wks', label: 'Average launch timeline' },
    { value: '100%', label: 'Client code ownership' },
  ];

  return (
    <section
      aria-label="Agency track record"
      className="py-10 sm:py-12 border-y border-[var(--border-hairline)]"
    >
      <div className="container-apple">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center lg:text-left">
          {metrics.map((item) => (
            <div key={item.label}>
              <p className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                {item.value}
              </p>
              <p className="text-sm text-[var(--text-secondary)] mt-1">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const Services = () => {
  const items = [
    {
      tag: 'Portfolio Sites',
      title: 'Personal brands that command higher fees.',
      desc: 'Clean, focused portfolio websites for founders, creatives, and consultants who need clients to trust them in five seconds.',
      points: ['Custom editorial layout', 'Case study showcase', 'Direct inquiry routing'],
      span: 'md:col-span-5',
    },
    {
      tag: 'E-Commerce Stores',
      title: 'Online stores engineered to sell on mobile.',
      desc: 'Fast storefronts with Paystack and bank-transfer checkout, simple inventory controls, and one-tap WhatsApp order support.',
      points: ['Paystack & card checkout', 'Inventory & order alerts', 'Built for Nigerian mobile data'],
      span: 'md:col-span-7',
    },
    {
      tag: 'Custom Web Apps',
      title: 'Software shaped around how your business operates.',
      desc: 'Client portals, booking platforms, and internal dashboards built cleanly with React, cloud databases, and verified payment webhooks.',
      points: ['Role-based portals & auth', 'Server-verified transactions', 'Clean documentation & handover'],
      span: 'md:col-span-7',
    },
    {
      tag: 'Business Websites',
      title: 'A reliable storefront for growing companies.',
      desc: 'Multi-page company websites built for Google visibility, instant credibility, and clear customer conversion.',
      points: ['5–8 tailored pages', 'Technical SEO & SSL', '30–90 days support'],
      span: 'md:col-span-5',
    },
  ];

  return (
    <section id="services" className="py-24 sm:py-32 lg:py-36">
      <div className="container-apple">
        <RevealBlock className="max-w-2xl mb-12 sm:mb-16">
          <p className="text-sm font-medium text-[var(--accent)] mb-3">Services</p>
          <h2
            className="font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            Everything you need to look credible and convert online.
          </h2>
        </RevealBlock>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {items.map((item) => (
            <RevealBlock
              key={item.tag}
              className={`${item.span} surface-card p-7 sm:p-9 flex flex-col justify-between transition-colors hover:bg-[var(--bg-surface-2)]`}
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)] mb-4">
                  {item.tag}
                </p>
                <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] mb-3 leading-snug">
                  {item.title}
                </h3>
                <p className="text-base text-[var(--text-secondary)] leading-relaxed mb-6">
                  {item.desc}
                </p>
              </div>
              <ul className="pt-5 border-t border-[var(--border-subtle)] space-y-2 text-sm text-[var(--text-primary)]">
                {item.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2.5">
                    <Check size={15} className="text-[var(--accent)] flex-shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </RevealBlock>
          ))}
        </div>
      </div>
    </section>
  );
};

const SelectedWork = () => {
  const projects = [
    {
      name: 'SMP Logs',
      domain: 'smplogs.org',
      category: 'Fintech & Digital Growth',
      headline: 'Automated digital services with instant Naira wallet funding.',
      summary:
        'Designed and engineered a high-contrast marketplace with real-time OTP delivery flows, clear pricing, and sub-second mobile page transitions.',
      image: '/assets/aistudio/Screenshot_2026-11-27_163914_378e5e02.png',
      width: 1801,
      height: 853,
      alt: 'SMP Logs website interface designed by GENZ CODE',
    },
    {
      name: 'Candence',
      domain: 'candence-app.vercel.app',
      category: 'Productivity & SaaS',
      headline: 'Turning scattered daily goals into one calm workspace.',
      summary:
        'Built an editorial web application combining daily planning, habit tracking, and clean interactive onboarding tailored for founders and students.',
      image: '/assets/aistudio/image_8f4e560d.png',
      width: 1720,
      height: 846,
      alt: 'Candence Life OS web application designed by GENZ CODE',
    },
  ];

  return (
    <section
      id="work"
      className="py-24 sm:py-32 lg:py-36 bg-[var(--bg-elevated)] border-y border-[var(--border-hairline)]"
    >
      <div className="container-apple">
        <RevealBlock className="max-w-2xl mb-14 sm:mb-20">
          <p className="text-sm font-medium text-[var(--accent)] mb-3">Selected Work</p>
          <h2
            className="font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            Real products shipped for real businesses.
          </h2>
        </RevealBlock>

        <div className="space-y-20 sm:space-y-28">
          {projects.map((project) => (
            <RevealBlock key={project.name} className="space-y-6 sm:space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end">
                <div className="lg:col-span-7">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)] mb-2">
                    {project.name} · {project.category}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                    {project.headline}
                  </h3>
                </div>
                <p className="lg:col-span-5 text-base text-[var(--text-secondary)] leading-relaxed">
                  {project.summary}
                </p>
              </div>

              <div
                className="rounded-[22px] sm:rounded-[28px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--device-frame)]"
                style={{ boxShadow: 'var(--surface-shadow)' }}
              >
                <div className="h-9 sm:h-10 px-4 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--device-bar)]">
                  <span className="text-xs text-[var(--text-secondary)] truncate">
                    {project.domain}
                  </span>
                </div>
                <img
                  src={project.image}
                  alt={project.alt}
                  width={project.width}
                  height={project.height}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto block"
                />
              </div>
            </RevealBlock>
          ))}
        </div>
      </div>
    </section>
  );
};

const Process = () => {
  const steps = [
    {
      num: '01',
      title: 'Discover',
      desc: 'We align on your business goals, target customers, required pages, and timeline before any design begins.',
    },
    {
      num: '02',
      title: 'Design',
      desc: 'You review clean, mobile-first layouts shaped around clear messaging and effortless customer action.',
    },
    {
      num: '03',
      title: 'Build',
      desc: 'We engineer fast, secure pages with verified Paystack flows, WhatsApp triggers, and clean code.',
    },
    {
      num: '04',
      title: 'Launch',
      desc: 'We connect your domain, configure SSL and SEO essentials, test every form, and hand over full ownership.',
    },
  ];

  return (
    <section id="process" className="py-24 sm:py-32 lg:py-36">
      <div className="container-apple">
        <RevealBlock className="max-w-2xl mb-14 sm:mb-18">
          <p className="text-sm font-medium text-[var(--accent)] mb-3">Process</p>
          <h2
            className="font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            Four focused steps from brief to launch.
          </h2>
        </RevealBlock>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-[var(--border-hairline)]">
          {steps.map((step) => (
            <RevealBlock
              key={step.num}
              className="py-8 sm:pr-8 border-b lg:border-b-0 lg:border-r last:border-r-0 last:border-b-0 border-[var(--border-hairline)] sm:px-6 first:sm:pl-0 last:sm:pr-0"
            >
              <span className="text-xs font-semibold tabular-nums text-[var(--accent)] block mb-3">
                {step.num}
              </span>
              <h3 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] mb-2.5">
                {step.title}
              </h3>
              <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                {step.desc}
              </p>
            </RevealBlock>
          ))}
        </div>
      </div>
    </section>
  );
};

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
    },
    {
      name: 'Business Website',
      websiteType: 'Business Website' as WebsiteType,
      price: '₦250k – ₦350k',
      desc: 'For growing companies winning clients online.',
      features: ['5–8 custom pages', 'Booking & lead capture', 'Technical SEO setup', '3 months support'],
      popular: true,
    },
    {
      name: 'E-Commerce Store',
      websiteType: 'E-commerce Store' as WebsiteType,
      price: '₦500k – ₦700k',
      desc: 'For retail brands selling across Nigeria.',
      features: ['Product catalog & cart', 'Paystack checkout & webhooks', 'Inventory dashboard', 'Order alerts'],
      popular: false,
    },
    {
      name: 'Custom Web App',
      websiteType: 'Premium Custom' as WebsiteType,
      price: '₦700k+',
      desc: 'For portals, SaaS products, and custom workflows.',
      features: ['Bespoke architecture', 'Cloud auth & database', 'Custom API integrations', 'Priority engineering'],
      popular: false,
    },
  ];

  return (
    <section
      id="pricing"
      className="py-24 sm:py-32 lg:py-36 bg-[var(--bg-elevated)] border-y border-[var(--border-hairline)]"
    >
      <div className="container-apple">
        <RevealBlock className="max-w-2xl mb-14 sm:mb-18">
          <p className="text-sm font-medium text-[var(--accent)] mb-3">Pricing</p>
          <h2
            className="font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
            style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            Transparent packages in Naira.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[var(--text-secondary)]">
            50% deposit to start, 30% on prototype approval, 20% at launch handover.
          </p>
        </RevealBlock>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => {
            const paystackLink = getPaystackPaymentUrl(plan.websiteType);
            return (
              <RevealBlock
                key={plan.name}
                className={`surface-card p-6 sm:p-7 flex flex-col justify-between ${
                  plan.popular ? 'border-[var(--accent)]' : ''
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">
                      {plan.name}
                    </h3>
                    {plan.popular && (
                      <span className="text-xs font-medium text-[var(--accent)]">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] mb-2">
                    {plan.price}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)] mb-6 leading-relaxed">
                    {plan.desc}
                  </p>

                  <ul className="space-y-2.5 mb-8 text-sm text-[var(--text-secondary)]">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <Check size={15} className="text-[var(--accent)] mt-0.5 flex-shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2.5">
                  <a
                    href="#booking"
                    onClick={() => {
                      onSelectPlanType(plan.websiteType);
                      trackEvent('select_package', {
                        package_name: plan.name,
                        website_type: plan.websiteType,
                      });
                    }}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-full font-medium text-sm flex items-center justify-center transition-colors ${
                      plan.popular
                        ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]'
                        : 'bg-[var(--pill-bg)] hover:opacity-90 text-[var(--pill-text)]'
                    }`}
                  >
                    Get a quote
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
                      className="w-full min-h-[44px] px-4 py-2 rounded-full border border-[var(--border-hairline)] hover:bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <CreditCard size={14} />
                      <span>Pay 50% deposit</span>
                    </a>
                  )}
                </div>
              </RevealBlock>
            );
          })}
        </div>

        {/* Custom Estimator Toggle */}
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
            className="min-h-[44px] px-5 py-2.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-2)] text-sm font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition-colors"
          >
            <SlidersHorizontal size={15} className="text-[var(--accent)]" />
            <span>
              {showEstimator
                ? 'Hide custom scope calculator'
                : 'Customize scope & calculate exact Naira estimate'}
            </span>
          </button>
        </div>

        {showEstimator && <ServiceEstimator onApplyEstimate={onApplyEstimate} />}
      </div>
    </section>
  );
};

const TestimonialsAndFAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const testimonials = [
    {
      quote:
        'Our customers used to message us ten times just to ask for prices. Within a week of launching our new site, people started booking directly with full details.',
      name: 'Tunde Adeyemi',
      role: 'Founder, Vellum Dispatch Lagos',
    },
    {
      quote:
        'They kept every milestone clear and tested the whole Paystack flow before we went live. Most of our buyers shop on their phones and the site opens immediately.',
      name: 'Chidinma Okafor',
      role: 'Creative Director, Studio Kora',
    },
    {
      quote:
        'No technical jargon, no missed deadlines. GENZ CODE delivered clean code we own completely and walked our team through updating everything ourselves.',
      name: 'Ibrahim Bello',
      role: 'Operations Lead, Northern Harvest',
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
    <section id="faq" className="py-24 sm:py-32 lg:py-36">
      <div className="container-apple space-y-24 sm:space-y-32">
        {/* Testimonials */}
        <div>
          <RevealBlock className="max-w-2xl mb-12 sm:mb-14">
            <p className="text-sm font-medium text-[var(--accent)] mb-3">Client Words</p>
            <h2
              className="font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
              style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', textWrap: 'balance' }}
            >
              Trusted by founders who care about craft.
            </h2>
          </RevealBlock>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {testimonials.map((t) => (
              <RevealBlock key={t.name} className="surface-card p-7 flex flex-col justify-between">
                <p className="text-base text-[var(--text-primary)] leading-relaxed mb-6">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="pt-4 border-t border-[var(--border-subtle)]">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{t.name}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t.role}</p>
                </div>
              </RevealBlock>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div className="max-w-3xl mx-auto">
          <RevealBlock className="mb-10 sm:mb-12 text-center sm:text-left">
            <p className="text-sm font-medium text-[var(--accent)] mb-3">Questions</p>
            <h2
              className="font-semibold tracking-[-0.025em] leading-[1.08] text-[var(--text-primary)]"
              style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.75rem)', textWrap: 'balance' }}
            >
              Clear answers before we start.
            </h2>
          </RevealBlock>

          <div className="border-t border-[var(--border-hairline)]">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={faq.question} className="border-b border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[56px] py-5 text-left flex items-center justify-between gap-4 group"
                  >
                    <span className="text-base sm:text-lg font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {faq.question}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-[var(--text-secondary)] flex-shrink-0 transition-transform duration-300 ${
                        isOpen ? 'rotate-180 text-[var(--accent)]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-6 pr-8 text-base text-[var(--text-secondary)] leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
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
    'w-full min-h-[48px] bg-[var(--input-bg)] border border-[var(--border-hairline)] rounded-xl px-4 py-3 text-base text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] transition-colors disabled:opacity-50';

  return (
    <section
      id="booking"
      className="py-24 sm:py-32 lg:py-36 bg-[var(--bg-elevated)] border-t border-[var(--border-hairline)]"
    >
      <div className="container-apple">
        <RevealBlock className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
          <p className="text-sm font-medium text-[var(--accent)] mb-3">Get Started</p>
          <h2
            className="font-semibold tracking-[-0.03em] leading-[1.06] text-[var(--text-primary)]"
            style={{ fontSize: 'clamp(2.25rem, 5vw, 3.75rem)', textWrap: 'balance' }}
          >
            Ready to build something customers trust?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[var(--text-secondary)]">
            Share a few details below, or reach us directly on WhatsApp.
          </p>
        </RevealBlock>

        <RevealBlock className="max-w-[780px] mx-auto surface-card p-6 sm:p-10">
          {isSuccess ? (
            (() => {
              const paystackUrl = getPaystackPaymentUrl(formData.type, formData.email);
              const depositInfo = getDepositInfo(formData.type);
              const paystackRequestWhatsApp = `https://wa.me/2348077355546?text=${encodeURIComponent(
                `Hello GENZ CODE! I just submitted my ${formData.type} booking (${formData.name}). Please send me your Paystack deposit link for ${depositInfo.depositAmount} so I can lock in my project slot.`
              )}`;

              return (
                <div className="py-6 flex flex-col items-center text-center">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mb-5">
                    <CheckCircle2 size={32} />
                  </div>
                  <h3 className="text-2xl font-semibold text-[var(--text-primary)] mb-2">
                    Quote request received
                  </h3>
                  <p className="text-base text-[var(--text-secondary)] max-w-md mb-6 leading-relaxed">
                    Thank you, {formData.name}. Our team will review your project scope and follow up shortly.
                  </p>

                  <div className="w-full max-w-md p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] mb-6 text-left">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                        Optional Kickoff Deposit
                      </span>
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        Paystack
                      </span>
                    </div>
                    <p className="text-base font-semibold text-[var(--text-primary)] tabular-nums">
                      {depositInfo.label}: {depositInfo.depositAmount}
                    </p>
                    <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                      Pay your 50% kickoff deposit via Card, Bank Transfer, or USSD.
                    </p>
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
                        className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium rounded-full flex items-center justify-center gap-2 transition-colors text-sm sm:text-base"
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
                        className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium rounded-full flex items-center justify-center gap-2 transition-colors text-sm sm:text-base"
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
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] font-medium flex items-center justify-center gap-2 transition-colors text-sm sm:text-base"
                    >
                      <MessageSquare size={17} className="text-emerald-500" />
                      <span>Send to WhatsApp</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="mt-5 min-h-[44px] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    Submit another inquiry
                  </button>
                </div>
              );
            })()
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-left">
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
                <label htmlFor="booking-name" className="block text-sm font-medium text-[var(--text-primary)]">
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
                <label htmlFor="booking-email" className="block text-sm font-medium text-[var(--text-primary)]">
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
                <label htmlFor="booking-phone" className="block text-sm font-medium text-[var(--text-primary)]">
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
                <label htmlFor="booking-business" className="block text-sm font-medium text-[var(--text-primary)]">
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
                <label htmlFor="booking-type" className="block text-sm font-medium text-[var(--text-primary)]">
                  Project Type
                </label>
                <div className="relative">
                  <select
                    id="booking-type"
                    disabled={isLoading}
                    value={formData.type}
                    className={`${inputClass} pr-10 appearance-none`}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="Business Website">Business Website</option>
                    <option value="E-commerce Store">E-commerce Store</option>
                    <option value="Portfolio Website">Portfolio Website</option>
                    <option value="Premium Custom">Custom Web App</option>
                  </select>
                  <ChevronDown
                    size={16}
                    className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-secondary)]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-budget" className="block text-sm font-medium text-[var(--text-primary)]">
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
                <label htmlFor="booking-message" className="block text-sm font-medium text-[var(--text-primary)]">
                  Project Details
                </label>
                <textarea
                  id="booking-message"
                  rows={4}
                  disabled={isLoading}
                  value={formData.message}
                  className={`${inputClass} min-h-[120px] leading-relaxed`}
                  placeholder="Tell us what you want your website to achieve..."
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                />
              </div>

              {errorMsg && (
                <div className="sm:col-span-2 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-sm text-red-400 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

              <div className="sm:col-span-2 pt-2 flex flex-col sm:flex-row items-center gap-4">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full sm:w-auto sm:min-w-[220px] min-h-[50px] px-8 py-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium text-base flex items-center justify-center gap-2.5 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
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
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('contact_whatsapp', { location: 'booking_form' })}
                  className="min-h-[44px] px-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Or message us on WhatsApp</span>
                  <ArrowUpRight size={15} />
                </a>
              </div>
            </form>
          )}
        </RevealBlock>

        {/* Quiet Direct Contact Strip */}
        <div
          id="contact"
          className="max-w-[780px] mx-auto mt-10 pt-8 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[var(--text-secondary)]"
        >
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('contact_whatsapp', { location: 'contact_strip' })}
            className="inline-flex items-center gap-2 min-h-[44px] hover:text-[var(--text-primary)] transition-colors"
          >
            <MessageSquare size={16} className="text-emerald-500" />
            <span>WhatsApp: +234 807 735 5546</span>
          </a>
          <a
            href="mailto:hello@genzcode.org"
            className="inline-flex items-center gap-2 min-h-[44px] hover:text-[var(--text-primary)] transition-colors"
          >
            <Mail size={16} className="text-[var(--accent)]" />
            <span>hello@genzcode.org</span>
          </a>
          <a
            href="tel:+2348077355546"
            className="inline-flex items-center gap-2 min-h-[44px] hover:text-[var(--text-primary)] transition-colors"
          >
            <Phone size={16} className="text-[var(--text-secondary)]" />
            <span>Mon–Fri, 9am–6pm WAT</span>
          </a>
        </div>
      </div>
    </section>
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
      className="fixed bottom-5 right-5 z-40 min-h-[44px] px-4 py-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] shadow-[var(--surface-shadow)] inline-flex items-center gap-2 text-sm font-medium transition-colors"
    >
      <MessageSquare size={16} className="text-emerald-500 flex-shrink-0" />
      <span>WhatsApp</span>
    </a>
  );
};

const Footer = ({
  onOpenLegal,
}: {
  onOpenLegal: (tab: LegalTab) => void;
}) => {
  return (
    <footer className="pt-14 pb-24 sm:py-16 border-t border-[var(--border-hairline)] bg-[var(--bg-page)]">
      <div className="container-apple">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          <div className="sm:col-span-2">
            <a
              href="#"
              className="inline-flex items-center gap-2.5 min-h-[44px] text-[var(--text-primary)] font-semibold text-lg tracking-tight mb-3"
            >
              <img
                src="/assets/logo-transparent.png"
                alt="GENZ CODE logo"
                width={420}
                height={419}
                loading="lazy"
                decoding="async"
                className="w-6 h-6 object-contain"
              />
              <span>GENZ CODE</span>
            </a>
            <p className="text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
              Web design and engineering for Nigerian businesses, creators, and startups. Lagos, Nigeria.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)] mb-3">
              Navigation
            </h4>
            <ul className="space-y-1 text-sm text-[var(--text-secondary)]">
              <li>
                <a href="#work" className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors">
                  Selected Work
                </a>
              </li>
              <li>
                <a href="#services" className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors">
                  Services
                </a>
              </li>
              <li>
                <a href="#process" className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors">
                  Process
                </a>
              </li>
              <li>
                <a href="#pricing" className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors">
                  Pricing
                </a>
              </li>
              <li>
                <a href="#booking" className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors">
                  Get a Quote
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)] mb-3">
              Contact
            </h4>
            <ul className="space-y-1 text-sm text-[var(--text-secondary)]">
              <li>
                <a
                  href="mailto:hello@genzcode.org"
                  className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors break-all"
                >
                  hello@genzcode.org
                </a>
              </li>
              <li>
                <a
                  href="tel:+2348077355546"
                  className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors"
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
                  className="inline-flex items-center min-h-[40px] hover:text-[var(--text-primary)] transition-colors"
                >
                  WhatsApp Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row justify-between items-center gap-4 text-xs sm:text-sm text-[var(--text-secondary)]">
          <p>© {new Date().getFullYear()} GENZ CODE. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)] transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)] transition-colors"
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
      <div className="relative min-h-screen overflow-x-clip bg-[var(--bg-page)] text-[var(--text-primary)]">
        <Navbar />

        {paymentBanner && (
          <div className="fixed top-20 inset-x-0 z-50 px-4 flex justify-center pointer-events-none">
            <div
              role="status"
              className={`pointer-events-auto max-w-lg w-full rounded-2xl p-4 border shadow-[var(--surface-shadow)] backdrop-blur-md flex items-start justify-between gap-3 ${
                paymentBanner.status === 'verified'
                  ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
                  : paymentBanner.status === 'error'
                  ? 'bg-red-950/95 border-red-500/40 text-red-100'
                  : 'bg-[var(--modal-surface)] border-[var(--accent)]/40 text-[var(--text-primary)]'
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
                <p className="text-xs sm:text-sm opacity-90 mt-1 break-words">
                  {paymentBanner.message}
                </p>
                {paymentBanner.reference && (
                  <p className="text-xs font-mono opacity-75 mt-1 break-all">
                    Ref: {paymentBanner.reference}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPaymentBanner(null)}
                aria-label="Dismiss payment status"
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-white/10 flex items-center justify-center flex-shrink-0"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        <main>
          <Hero />
          <ProofStrip />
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
          <Booking
            prefilledEstimate={activeEstimate}
            selectedPlanType={selectedPlanType}
          />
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

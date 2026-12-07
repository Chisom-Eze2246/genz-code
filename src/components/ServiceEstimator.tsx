import { useState, useEffect } from 'react';
import { Check, ArrowRight, ShieldCheck } from 'lucide-react';
import { trackEvent } from '../utils/analytics';

export interface EstimateData {
  packageType: string;
  totalPrice: number;
  features: string[];
  timeline: string;
}

interface ServiceEstimatorProps {
  onApplyEstimate: (estimate: EstimateData) => void;
}

export const ServiceEstimator = ({ onApplyEstimate }: ServiceEstimatorProps) => {
  const basePackages = [
    {
      id: 'portfolio',
      name: 'Portfolio / Personal Website',
      basePrice: 150000,
      desc: 'Ideal for creators, consultants, and personal brands.',
      defaultFeatures: ['Personal Branding Design', '1-2 Pages', 'Mobile Responsive', 'Contact Form'],
    },
    {
      id: 'business',
      name: 'Multi-Page Business Website',
      basePrice: 250000,
      desc: 'Built for growing companies establishing trust online.',
      defaultFeatures: ['Custom Editorial Layouts', '5-8 Pages', 'Booking & Contact Forms', 'On-Page SEO'],
    },
    {
      id: 'ecommerce',
      name: 'E-commerce Store',
      basePrice: 500000,
      desc: 'Complete online storefront with Paystack checkout.',
      defaultFeatures: ['Product Catalog & Cart', 'Paystack Checkout Flow', 'Inventory Admin', 'Order Alerts'],
    },
    {
      id: 'custom',
      name: 'Custom Web Application',
      basePrice: 700000,
      desc: 'Tailored web apps, portals, and workflow systems.',
      defaultFeatures: ['Custom Architecture', 'Cloud Database & Auth', 'API Integrations', 'Security Hardening'],
    },
  ];

  const addOnFeatures = [
    { id: 'seo', name: 'Advanced SEO Setup', price: 30000, desc: 'Structured metadata, Search Console indexing, and speed audit' },
    { id: 'cms', name: 'Dynamic Content Panel', price: 60000, desc: 'Manage pages, case studies, or product listings easily' },
    { id: 'anim', name: 'Custom Scroll Transitions', price: 25000, desc: 'Subtle reveal choreography tuned for mobile bandwidth' },
    { id: 'payment', name: 'Paystack Webhook & Receipts', price: 40000, desc: 'Server-verified payments with automated customer receipts' },
    { id: 'speed', name: 'Core Web Vitals Tuning', price: 20000, desc: 'Asset compression and edge caching for sub-second loads' },
    { id: 'chat', name: 'WhatsApp Order Routing', price: 15000, desc: 'Pre-filled inquiry and checkout handoffs to your team' },
    { id: 'support', name: '6-Month Maintenance Plan', price: 50000, desc: 'Scheduled backups, uptime checks, and minor content edits' },
  ];

  const timelines = [
    { id: 'flexible', name: 'Flexible (4+ weeks)', modifier: -0.1, desc: 'Save 10% on project total' },
    { id: 'standard', name: 'Standard (2–3 weeks)', modifier: 0, desc: 'Balanced production schedule' },
    { id: 'urgent', name: 'Express (under 7 days)', modifier: 0.25, desc: '+25% priority sprint fee' },
  ];

  const [selectedPackage, setSelectedPackage] = useState(basePackages[1]);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>(['seo', 'payment']);
  const [selectedTimeline, setSelectedTimeline] = useState(timelines[1]);
  const [totalPrice, setTotalPrice] = useState(0);
  const [hasApplied, setHasApplied] = useState(false);

  useEffect(() => {
    let subtotal = selectedPackage.basePrice;
    selectedAddOns.forEach((id) => {
      const addon = addOnFeatures.find((a) => a.id === id);
      if (addon) subtotal += addon.price;
    });
    const timelineAdjustment = Math.round(subtotal * selectedTimeline.modifier);
    setTotalPrice(subtotal + timelineAdjustment);
    setHasApplied(false);
  }, [selectedPackage, selectedAddOns, selectedTimeline]);

  const toggleAddOn = (id: string) => {
    setSelectedAddOns((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const formatPrice = (p: number) => '₦' + p.toLocaleString('en-NG');

  const handleApply = () => {
    const activeAddonsName = addOnFeatures
      .filter((a) => selectedAddOns.includes(a.id))
      .map((a) => a.name);

    onApplyEstimate({
      packageType: selectedPackage.name,
      totalPrice,
      features: [...selectedPackage.defaultFeatures, ...activeAddonsName],
      timeline: selectedTimeline.name,
    });
    trackEvent('apply_estimate', {
      package_type: selectedPackage.name,
      timeline: selectedTimeline.name,
      addons_count: activeAddonsName.length,
      value: totalPrice,
      currency: 'NGN',
    });
    setHasApplied(true);

    const bookingSec = document.getElementById('booking');
    if (bookingSec) {
      bookingSec.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div id="estimator" className="mt-10 pt-10 border-t border-[var(--border-hairline)]">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)] mb-2">
            Scope Calculator
          </p>
          <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
            Configure a custom estimate
          </h3>
        </div>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-md">
          Pick your foundation, optional modules, and delivery pace to pre-fill your quote request.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Step 1 */}
          <div className="surface-card p-6 sm:p-7">
            <h4 className="text-base font-semibold text-[var(--text-primary)] mb-1">
              1. Core Website Type
            </h4>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              Select the structure that fits your business.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {basePackages.map((pkg) => {
                const isSelected = selectedPackage.id === pkg.id;
                return (
                  <button
                    type="button"
                    key={pkg.id}
                    onClick={() => setSelectedPackage(pkg)}
                    aria-pressed={isSelected}
                    className={`w-full min-h-[44px] p-4 sm:p-5 rounded-2xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-tint)] border-[var(--accent)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] hover:bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex justify-between items-start gap-3">
                        <span className="font-semibold text-base text-[var(--text-primary)]">
                          {pkg.name}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--on-accent)]'
                              : 'border-[var(--border-hairline)]'
                          }`}
                        >
                          {isSelected && <Check size={12} />}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] mt-2 mb-3 leading-relaxed">
                        {pkg.desc}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-[var(--accent)]">
                      {formatPrice(pkg.basePrice)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2 */}
          <div className="surface-card p-6 sm:p-7">
            <h4 className="text-base font-semibold text-[var(--text-primary)] mb-1">
              2. Optional Modules
            </h4>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              Add integrations and ongoing support where needed.
            </p>
            <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-hairline)] rounded-2xl overflow-hidden bg-[var(--bg-elevated)]">
              {addOnFeatures.map((addon) => {
                const isChecked = selectedAddOns.includes(addon.id);
                return (
                  <button
                    type="button"
                    key={addon.id}
                    onClick={() => toggleAddOn(addon.id)}
                    aria-pressed={isChecked}
                    className={`w-full min-h-[44px] px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-left transition-colors ${
                      isChecked
                        ? 'bg-[var(--accent-tint)]'
                        : 'hover:bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center flex-shrink-0 ${
                          isChecked
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--on-accent)]'
                            : 'border-[var(--border-hairline)]'
                        }`}
                      >
                        {isChecked && <Check size={13} />}
                      </span>
                      <div className="min-w-0">
                        <span className="font-medium text-sm sm:text-base text-[var(--text-primary)] block">
                          {addon.name}
                        </span>
                        <span className="text-sm text-[var(--text-secondary)] block mt-0.5">
                          {addon.desc}
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)] pl-8 sm:pl-0 flex-shrink-0">
                      +{formatPrice(addon.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3 */}
          <div className="surface-card p-6 sm:p-7">
            <h4 className="text-base font-semibold text-[var(--text-primary)] mb-1">
              3. Delivery Timeline
            </h4>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              Choose the schedule that matches your launch date.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {timelines.map((tl) => {
                const isSelected = selectedTimeline.id === tl.id;
                return (
                  <button
                    type="button"
                    key={tl.id}
                    onClick={() => setSelectedTimeline(tl)}
                    aria-pressed={isSelected}
                    className={`w-full min-h-[44px] p-4 rounded-2xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-tint)] border-[var(--accent)]'
                        : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] hover:bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-1.5">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {tl.name}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[var(--accent)] border-[var(--accent)]'
                              : 'border-[var(--border-hairline)]'
                          }`}
                        >
                          {isSelected && <span className="w-1.5 h-1.5 bg-[var(--on-accent)] rounded-full" />}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                        {tl.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Estimate Summary */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 min-w-0">
          <div className="surface-card p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)] mb-5">
              Estimate Summary
            </p>

            <div className="space-y-4 pb-5 border-b border-[var(--border-hairline)] text-left">
              <div>
                <span className="text-xs text-[var(--text-secondary)] block">Foundation</span>
                <div className="flex justify-between items-baseline gap-2 mt-0.5">
                  <span className="font-medium text-sm text-[var(--text-primary)]">
                    {selectedPackage.name}
                  </span>
                  <span className="text-sm tabular-nums text-[var(--text-secondary)]">
                    {formatPrice(selectedPackage.basePrice)}
                  </span>
                </div>
              </div>

              {selectedAddOns.length > 0 && (
                <div>
                  <span className="text-xs text-[var(--text-secondary)] block mb-1.5">
                    Selected Modules ({selectedAddOns.length})
                  </span>
                  <ul className="space-y-1.5 text-sm">
                    {addOnFeatures
                      .filter((a) => selectedAddOns.includes(a.id))
                      .map((a) => (
                        <li key={a.id} className="flex justify-between items-start gap-3">
                          <span className="text-[var(--text-secondary)] flex-1 min-w-0">
                            {a.name}
                          </span>
                          <span className="tabular-nums text-[var(--text-primary)] flex-shrink-0">
                            {formatPrice(a.price)}
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              <div>
                <span className="text-xs text-[var(--text-secondary)] block">Timeline</span>
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {selectedTimeline.name}
                </span>
              </div>
            </div>

            <div className="py-5 text-left">
              <span className="text-xs text-[var(--text-secondary)] block mb-1">
                Estimated Investment
              </span>
              <span className="text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)] block">
                {formatPrice(totalPrice)}
              </span>
              <span className="text-xs text-[var(--text-tertiary)] block mt-2 leading-relaxed">
                Final scope and milestone schedule confirmed after our review.
              </span>
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium text-sm sm:text-base flex items-center justify-center gap-2 transition-colors"
            >
              {hasApplied ? (
                <>
                  <ShieldCheck size={18} />
                  <span>Applied to Quote Form</span>
                </>
              ) : (
                <>
                  <span>Apply to Quote Form</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

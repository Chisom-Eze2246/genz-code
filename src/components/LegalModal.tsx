import { useEffect, useRef } from 'react';
import { X, Shield, FileText, Mail, Phone, Globe } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms';

interface LegalModalProps {
  activeTab: LegalTab | null;
  onSelectTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export const LegalModal = ({ activeTab, onSelectTab, onClose }: LegalModalProps) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeTab) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, onClose]);

  useEffect(() => {
    if (activeTab && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  if (!activeTab) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--modal-backdrop)] backdrop-blur-md p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-4xl bg-[var(--modal-surface)] border border-[var(--border-hairline)] rounded-[24px] shadow-[var(--surface-shadow)] overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[86vh]">
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[var(--accent)] text-xs font-semibold uppercase tracking-wider mb-1">
                {activeTab === 'privacy' ? (
                  <>
                    <Shield size={14} className="flex-shrink-0" />
                    <span>NDPA 2023 Compliant</span>
                  </>
                ) : (
                  <>
                    <FileText size={14} className="flex-shrink-0" />
                    <span>Service Agreement</span>
                  </>
                )}
              </div>
              <h2
                id="legal-modal-title"
                className="text-lg sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight"
              >
                {activeTab === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
                GenZ Code (genzcode.org) · Last updated: 1st January 2026
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close legal dialog"
              className="min-w-[44px] min-h-[44px] rounded-full bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex-shrink-0"
            >
              <X size={20} />
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-full bg-[var(--bg-surface-2)] p-1 border border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => onSelectTab('privacy')}
                className={`min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 ${
                  activeTab === 'privacy'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Shield size={15} />
                <span>Privacy Policy</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('terms')}
                className={`min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-1.5 ${
                  activeTab === 'terms'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <FileText size={15} />
                <span>Terms of Service</span>
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6 text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed [&_strong]:text-[var(--text-primary)] [&_h4]:text-[var(--text-primary)] [&_a]:text-[var(--accent)]"
        >
          {activeTab === 'privacy' ? <PrivacyPolicyContent /> : <TermsOfServiceContent />}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            <a
              href="mailto:hello@genzcode.org"
              className="inline-flex items-center gap-1.5 min-h-[44px] hover:text-[var(--text-primary)] transition-colors"
            >
              <Mail size={14} />
              <span>hello@genzcode.org</span>
            </a>
            <a
              href="tel:+2348077355546"
              className="inline-flex items-center gap-1.5 min-h-[44px] hover:text-[var(--text-primary)] transition-colors"
            >
              <Phone size={14} />
              <span>08077355546</span>
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-medium text-sm transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

const SectionHeading = ({ number, title }: { number: number; title: string }) => (
  <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mb-2.5">
    {number}. {title}
  </h3>
);

const PrivacyPolicyContent = () => (
  <>
    <p>
      GenZ Code operates the website <strong>genzcode.org</strong> and
      provides web design and development services. This Privacy Policy explains what personal data
      we collect, how we use it, and the rights you have. We handle personal data in line with the{' '}
      <strong>Nigeria Data Protection Act 2023 (NDPA)</strong> and other
      applicable Nigerian law.
    </p>

    <section>
      <SectionHeading number={1} title="Who we are" />
      <ul className="list-disc pl-5 space-y-1.5">
        <li>
          <strong>Business name:</strong> GenZ Code
        </li>
        <li>
          <strong>Location:</strong> Lagos, Nigeria
        </li>
        <li>
          <strong>Contact for privacy matters:</strong>{' '}
          <a href="mailto:hello@genzcode.org" className="hover:underline">
            hello@genzcode.org
          </a>
        </li>
      </ul>
    </section>

    <section>
      <SectionHeading number={2} title="Information we collect" />
      <div className="space-y-4">
        <div>
          <h4 className="font-semibold mb-1.5">Information you give us directly</h4>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Contact details:</strong> your name, email address,
              phone number, and business name.
            </li>
            <li>
              <strong>Project information:</strong> your requirements, goals,
              content, logos, images, and other materials you send us for your project.
            </li>
            <li>Messages you send through our contact or inquiry forms, email, or chat.</li>
          </ul>
        </div>

        <p>
          <strong>Payment information:</strong> Deposits and payments are
          processed by <strong>Paystack</strong>. We do not see or store your
          full card number, CVV, PIN, or bank login details. We receive confirmation of payment, the
          amount, the transaction reference, and the name and email linked to the payment.
        </p>

        <div>
          <h4 className="font-semibold mb-1.5">Information collected automatically</h4>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Technical data such as IP address, browser type, device type, pages visited, and time
              spent on the site.
            </li>
            <li>
              Aggregate traffic and engagement metrics via Google Analytics 4 (with ad
              personalization signals disabled) and essential browser storage used to protect forms
              against automated abuse (rate limiting) and manage authorized admin sessions; we do not
              deploy third-party advertising cookies.
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section>
      <SectionHeading number={3} title="How we use your information" />
      <p className="mb-2">We use your information to:</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Respond to your inquiries and provide quotes.</li>
        <li>Plan, design, build, deliver, and support your project.</li>
        <li>Process and confirm deposits and payments.</li>
        <li>Send project updates, invoices, and important notices.</li>
        <li>Improve our website and services.</li>
        <li>Meet our legal, tax, and accounting obligations.</li>
        <li>Prevent fraud and protect our rights.</li>
      </ul>
    </section>

    <section>
      <SectionHeading number={4} title="Our legal basis for using your data" />
      <p>
        We process personal data where it is necessary to perform a contract with you or take steps
        at your request before a contract, where you have given consent (for example, when you
        submit a contact or booking form), where we have a legitimate interest in running and
        improving our business that does not override your rights, and where the law requires it.
      </p>
    </section>

    <section>
      <SectionHeading number={5} title="Who we share your information with" />
      <p className="mb-2">
        We do not sell your personal data. We share it only with service providers who help us run
        our business, and only as needed:
      </p>
      <ul className="list-disc pl-5 space-y-1.5 mb-3">
        <li>
          <strong>Paystack</strong>, for payment processing.
        </li>
        <li>
          <strong>Web3Forms</strong>, for delivering contact and booking
          form submissions to our email.
        </li>
        <li>
          <strong>Hosting, cloud database, and domain providers</strong>{' '}
          (such as Firebase/Google Cloud infrastructure and domain registrars).
        </li>
        <li>
          <strong>Professional advisers</strong>, such as accountants and
          lawyers, and authorities where the law requires us to disclose information.
        </li>
      </ul>
      <p>
        Some of these providers are based outside Nigeria. Where your data is transferred abroad, we
        take reasonable steps to make sure it is protected as the NDPA requires.
      </p>
    </section>

    <section>
      <SectionHeading number={6} title="How long we keep your data" />
      <p>
        We keep personal data only as long as needed for the purposes above. Typically this means:
        inquiry data for up to 12 months if no project follows; client and project records for 6
        years after the project ends, for accounting and legal reasons; and payment records as long
        as tax law requires.
      </p>
    </section>

    <section>
      <SectionHeading number={7} title="Security" />
      <p>
        We use reasonable technical and organizational measures to protect your data, including
        access controls and trusted service providers. No method of transmission over the internet is
        completely secure, so we cannot guarantee absolute security.
      </p>
    </section>

    <section>
      <SectionHeading number={8} title="Your rights" />
      <p className="mb-2">Under the NDPA, you may have the right to:</p>
      <ul className="list-disc pl-5 space-y-1.5 mb-3">
        <li>Know what personal data we hold about you and access it.</li>
        <li>Ask us to correct inaccurate or incomplete data.</li>
        <li>Ask us to delete your data, where we have no legal reason to keep it.</li>
        <li>Object to or restrict certain processing, including direct marketing.</li>
        <li>Withdraw your consent at any time, without affecting earlier processing.</li>
        <li>Request your data in a portable format.</li>
        <li>Complain to the Nigeria Data Protection Commission (NDPC).</li>
      </ul>
      <p>
        To use any of these rights, email us at{' '}
        <a href="mailto:hello@genzcode.org" className="hover:underline">
          hello@genzcode.org
        </a>
        . We may need to verify your identity first.
      </p>
    </section>

    <section>
      <SectionHeading number={9} title="Children" />
      <p>
        Our services are for businesses and adults. We do not knowingly collect personal data from
        anyone under 18. If you believe a child has given us data, contact us and we will delete it.
      </p>
    </section>

    <section>
      <SectionHeading number={10} title="Third-party links" />
      <p>
        Our website may link to other sites, such as Paystack payment pages and social media. We are
        not responsible for their privacy practices, so please read their policies.
      </p>
    </section>

    <section>
      <SectionHeading number={11} title="Changes to this policy" />
      <p>
        We may update this policy from time to time. The latest version will always be available on
        this page with the &ldquo;Last updated&rdquo; date.
      </p>
    </section>

    <section>
      <SectionHeading number={12} title="Contact us" />
      <p>
        <strong>GenZ Code</strong> · Email:{' '}
        <a href="mailto:hello@genzcode.org" className="hover:underline">
          hello@genzcode.org
        </a>{' '}
        · Phone/WhatsApp:{' '}
        <a href="tel:+2348077355546" className="hover:underline">
          08077355546
        </a>{' '}
        · Lagos, Nigeria
      </p>
    </section>
  </>
);

const TermsOfServiceContent = () => (
  <>
    <p>
      These Terms of Service (&ldquo;Terms&rdquo;) govern your use of{' '}
      <strong>genzcode.org</strong> and any services provided by GenZ Code.
      By using our website, requesting a quote, paying a deposit, or engaging us for a project, you
      (&ldquo;Client&rdquo;) agree to these Terms.
    </p>

    <section>
      <SectionHeading number={1} title="Our services" />
      <p>
        We provide web design and development services, which may include portfolio websites,
        business websites, e-commerce websites, custom web projects, and related services such as
        hosting setup and maintenance. The exact scope, features, pages, and deliverables for each
        project are set out in the quote, proposal, or written agreement we agree with you (the
        &ldquo;Project Scope&rdquo;).
      </p>
    </section>

    <section>
      <SectionHeading number={2} title="Getting started" />
      <p>
        A project begins when you accept our quote or proposal and pay the kickoff deposit. We may
        decline or stop any project at our discretion, for example where the work is illegal,
        harmful, or unclear.
      </p>
    </section>

    <section>
      <SectionHeading number={3} title="Pricing and payment" />
      <ul className="list-disc pl-5 space-y-2">
        <li>All prices are in Nigerian Naira (₦) unless stated otherwise.</li>
        <li>
          <strong>Deposit:</strong> A 50% deposit of the agreed project price
          is required before work begins. Starting deposits of ₦75,000, ₦125,000, and ₦250,000
          correspond to our package tiers, with custom-priced projects quoted individually.
        </li>
        <li>
          <strong>Balance:</strong> The remaining 50% is due before final
          delivery and before the site goes live. We may hold final files, hosting transfer, or
          launch until the balance is paid in full.
        </li>
        <li>
          <strong>Payment method:</strong> Payments are made through Paystack
          payment pages or other methods we confirm in writing. Please use the exact link we give
          you and keep your payment receipt.
        </li>
        <li>
          <strong>Confirmation:</strong> Work starts once we have confirmed
          your payment on our side. A payment page redirect alone is not confirmation.
        </li>
        <li>
          <strong>Late payment:</strong> We may pause work on overdue
          invoices. Pausing may affect the timeline.
        </li>
        <li>
          Fees from payment processors or banks may apply and are the Client&apos;s responsibility
          unless we agree otherwise.
        </li>
      </ul>
    </section>

    <section>
      <SectionHeading number={4} title="Refunds and cancellations" />
      <ul className="list-disc pl-5 space-y-2">
        <li>
          The deposit secures our time and covers planning and early work, so it is{' '}
          <strong>non-refundable once work has started</strong>.
        </li>
        <li>
          If the Client cancels after work has started, the Client pays for work completed up to that
          point. The deposit is applied to this amount, and any additional completed work is
          invoiced.
        </li>
        <li>
          If we cancel a project without the Client&apos;s fault, we will refund the portion of the
          deposit that does not cover work already done.
        </li>
        <li>
          Refund requests must be sent in writing to{' '}
          <a href="mailto:hello@genzcode.org" className="hover:underline">
            hello@genzcode.org
          </a>
          .
        </li>
      </ul>
    </section>

    <section>
      <SectionHeading number={5} title="Client responsibilities" />
      <p className="mb-2">The Client agrees to:</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>
          Provide the content, images, logos, text, and information we need, on time and in usable
          formats.
        </li>
        <li>
          Give timely feedback and approvals. Delays on the Client&apos;s side may delay the
          project.
        </li>
        <li>
          Make sure all materials supplied to us are owned by the Client or properly licensed, and do
          not infringe anyone&apos;s rights.
        </li>
        <li>Provide accurate information, including contact and billing details.</li>
      </ul>
    </section>

    <section>
      <SectionHeading number={6} title="Timelines" />
      <p>
        Timelines in our quotes are estimates. They depend on the Client providing content and
        feedback promptly. We are not responsible for delays caused by the Client, third-party
        services, or events outside our control.
      </p>
    </section>

    <section>
      <SectionHeading number={7} title="Revisions and changes" />
      <p>
        Each package includes the agreed rounds of revisions within the Project Scope. Requests
        outside the agreed scope, or extra revision rounds, are treated as change requests and may
        be quoted and charged separately.
      </p>
    </section>

    <section>
      <SectionHeading number={8} title="Intellectual property" />
      <ul className="list-disc pl-5 space-y-2">
        <li>
          <strong>Client materials:</strong> The Client keeps ownership of
          all content and materials they provide.
        </li>
        <li>
          <strong>Our work:</strong> Once the Client has paid in full,
          ownership of the final custom website design and code delivered to them passes to the
          Client, except for the items below.
        </li>
        <li>
          <strong>Exceptions:</strong> We keep ownership of our pre-existing
          tools, code libraries, templates, frameworks, and know-how, and the Client receives a
          non-exclusive licence to use them as part of the delivered website. Third-party assets
          (fonts, plugins, stock images, open-source software) remain under their own licences.
        </li>
        <li>
          <strong>Portfolio:</strong> Unless the Client asks us in writing
          not to, we may show the finished project in our portfolio and marketing, without
          disclosing confidential information.
        </li>
      </ul>
    </section>

    <section>
      <SectionHeading number={9} title="Third-party services" />
      <p>
        Your website may depend on third-party services such as hosting, domains, payment processors
        (e.g. Paystack), form providers, and analytics. These have their own terms, fees, and
        policies. We are not responsible for their availability, changes, pricing, or performance.
        Where we set these up on the Client&apos;s behalf, the Client is responsible for the
        ongoing fees and account security.
      </p>
    </section>

    <section>
      <SectionHeading number={10} title="Hosting, maintenance and support" />
      <p>
        Unless a separate agreement says otherwise, ongoing hosting, maintenance, updates, and
        support are not included in the project price. After delivery, we provide complimentary
        post-launch bug fixes for issues in our original work during the support period specified in
        your package (typically 30 to 90 days). After that, support is charged separately.
      </p>
    </section>

    <section>
      <SectionHeading number={11} title="Acceptable use" />
      <p>
        You must not use our website or services for anything unlawful, fraudulent, abusive, or
        harmful, including content that infringes others&apos; rights, spreads malware, or breaches
        Nigerian law. We may refuse or suspend work that breaks this rule.
      </p>
    </section>

    <section>
      <SectionHeading number={12} title="Payments and online transactions on your website" />
      <p>
        If we integrate payment tools into the Client&apos;s website, the Client is responsible for
        their own payment provider account, for confirming and verifying payments received, for
        complying with applicable tax and consumer laws, and for how they handle their
        customers&apos; data. We do not hold or process the Client&apos;s customer funds.
      </p>
    </section>

    <section>
      <SectionHeading number={13} title="Confidentiality" />
      <p>
        Both parties will keep each other&apos;s non-public business information confidential and use
        it only for the project, except where disclosure is required by law.
      </p>
    </section>

    <section>
      <SectionHeading number={14} title="Disclaimers" />
      <p>
        We work to deliver high-quality work, but our website and services are provided &ldquo;as
        is&rdquo;. We do not guarantee that a website will be error-free, uninterrupted, achieve
        particular search rankings, traffic, sales, or business results, or be compatible with
        every device or browser at all times.
      </p>
    </section>

    <section>
      <SectionHeading number={15} title="Limitation of liability" />
      <p>
        To the fullest extent permitted by law, GenZ Code is not liable for indirect, incidental, or
        consequential losses, including lost profits, lost revenue, lost data, or business
        interruption. Our total liability for any claim relating to a project is limited to the
        total amount the Client paid us for that project. Nothing in these Terms excludes liability
        that cannot be excluded under Nigerian law.
      </p>
    </section>

    <section>
      <SectionHeading number={16} title="Termination" />
      <p>
        Either party may end a project by written notice if the other party materially breaches
        these Terms and fails to fix the problem within 7 days of notice. We may suspend or end
        services immediately for non-payment or unlawful use. Sections that by their nature should
        continue (payment, intellectual property, confidentiality, liability) survive termination.
      </p>
    </section>

    <section>
      <SectionHeading number={17} title="Governing law and disputes" />
      <p>
        These Terms are governed by the laws of the Federal Republic of Nigeria. We will first try
        to resolve any dispute in good faith through discussion. If that fails, the dispute shall be
        referred to mediation in Lagos or submitted to the courts of Lagos State, Nigeria.
      </p>
    </section>

    <section>
      <SectionHeading number={18} title="Changes to these Terms" />
      <p>
        We may update these Terms from time to time. Updates apply from the date they are posted on
        this page. For ongoing projects, the Terms accepted at the start of the project continue to
        apply unless both parties agree otherwise in writing.
      </p>
    </section>

    <section>
      <SectionHeading number={19} title="Entire agreement" />
      <p>
        These Terms, together with the quote or written Project Scope for your project, make up the
        whole agreement between you and GenZ Code. If something in a signed Project Scope conflicts
        with these Terms, the Project Scope applies to that project.
      </p>
    </section>

    <section>
      <SectionHeading number={20} title="Contact" />
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <strong>GenZ Code</strong>
        <span>·</span>
        <a href="mailto:hello@genzcode.org" className="hover:underline">
          hello@genzcode.org
        </a>
        <span>·</span>
        <a href="tel:+2348077355546" className="hover:underline">
          08077355546
        </a>
        <span>·</span>
        <span className="inline-flex items-center gap-1">
          <Globe size={14} className="text-[var(--accent)]" />
          genzcode.org
        </span>
        <span>·</span>
        <span>Lagos, Nigeria</span>
      </p>
    </section>
  </>
);

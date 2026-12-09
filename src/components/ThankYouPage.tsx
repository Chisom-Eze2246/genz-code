import { ArrowLeft, CheckCircle2, CreditCard, MessageSquare } from 'lucide-react';
import { LoadingSpinner } from './LoadingSpinner';
import { getDepositInfo, getPaystackPaymentUrl } from '../paystack';
import { trackEvent } from '../utils/analytics';

export interface SubmittedBookingSummary {
  name: string;
  email: string;
  phone: string;
  business: string;
  type: string;
  budget: string;
  message: string;
}

export interface PaymentReceiptState {
  status: 'verifying' | 'verified' | 'error';
  message: string;
  reference?: string;
  amountNaira?: number;
}

interface ThankYouPageProps {
  bookingSummary: SubmittedBookingSummary | null;
  paymentState: PaymentReceiptState | null;
  whatsappUrl: string;
  onNavigateHome: (hash?: string) => void;
}

export const ThankYouPage = ({
  bookingSummary,
  paymentState,
  whatsappUrl,
  onNavigateHome,
}: ThankYouPageProps) => {
  const activeType = bookingSummary?.type || 'Business Website';
  const paystackUrl = bookingSummary
    ? getPaystackPaymentUrl(activeType, bookingSummary.email)
    : null;
  const depositInfo = getDepositInfo(activeType);

  const whatsappBookingUrl = bookingSummary
    ? `https://wa.me/2348077355546?text=${encodeURIComponent(
        `Hello GENZ CODE! I just submitted a project booking on your website:\n\n` +
          `• Name: ${bookingSummary.name}\n` +
          `• Business: ${bookingSummary.business || 'N/A'}\n` +
          `• Phone: ${bookingSummary.phone}\n` +
          `• Email: ${bookingSummary.email}\n` +
          `• Website Type: ${bookingSummary.type}\n` +
          `• Budget: ${bookingSummary.budget || 'Standard'}\n` +
          `• Details: ${bookingSummary.message || 'Ready to discuss.'}`
      )}`
    : whatsappUrl;

  const paystackRequestWhatsApp = bookingSummary
    ? `https://wa.me/2348077355546?text=${encodeURIComponent(
        `Hello GENZ CODE! I just submitted my ${bookingSummary.type} booking (${bookingSummary.name}). Please send me your Paystack deposit link for ${depositInfo.depositAmount} so I can lock in my project slot.`
      )}`
    : whatsappUrl;

  const isVerifiedPayment = paymentState?.status === 'verified';
  const isVerifyingPayment = paymentState?.status === 'verifying';
  const isErrorPayment = paymentState?.status === 'error';

  const nextSteps = [
    {
      num: '01',
      title: 'Scope review',
      desc: 'We review your goals and reach out via WhatsApp or email within one business day.',
    },
    {
      num: '02',
      title: 'Design preview',
      desc: 'Once your 50% kickoff milestone is settled, we share clean mobile-first screens.',
    },
    {
      num: '03',
      title: 'Build & launch',
      desc: 'We connect your domain, SSL, and payments, then hand over 100% ownership.',
    },
  ];

  return (
    <section
      aria-label="Confirmation"
      className="pt-28 sm:pt-36 pb-20 sm:pb-28 min-h-[calc(100vh-140px)] flex items-center"
    >
      <div className="container-apple w-full">
        <div className="max-w-2xl mx-auto rounded-[30px] bg-[#f4f4f2] ring-1 ring-black/[0.08] p-7 sm:p-12 text-center shadow-[var(--surface-shadow)]">
          {isVerifyingPayment ? (
            <div className="py-6 flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-black/[0.05] flex items-center justify-center mb-6">
                <LoadingSpinner size="md" />
              </div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--yellow-deep)] mb-2">
                Verifying Payment
              </p>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)] mb-3">
                Confirming your Paystack receipt...
              </h1>
              <p className="text-base text-black/55 max-w-md leading-relaxed">
                {paymentState?.message}
              </p>
              {paymentState?.reference && (
                <p className="mt-4 text-xs font-mono text-black/40 break-all">
                  Reference: {paymentState.reference}
                </p>
              )}
            </div>
          ) : (
            <>
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${
                  isErrorPayment
                    ? 'bg-amber-500/15 text-amber-600'
                    : 'bg-emerald-500/15 text-emerald-600'
                }`}
              >
                <CheckCircle2 size={32} />
              </div>

              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--yellow-deep)] mb-2">
                {isVerifiedPayment
                  ? 'Deposit Verified'
                  : isErrorPayment
                  ? 'Verification Pending'
                  : 'Confirmed'}
              </p>

              <h1
                className="font-semibold tracking-[-0.03em] leading-[1.06] text-[var(--ink)]"
                style={{ fontSize: 'clamp(2rem, 4.5vw, 3.25rem)', textWrap: 'balance' }}
              >
                {isVerifiedPayment
                  ? "Payment received. Let's build."
                  : isErrorPayment
                  ? 'We are checking your receipt.'
                  : bookingSummary
                  ? `Thank you, ${bookingSummary.name}.`
                  : 'Thank you for choosing GENZ CODE.'}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-black/55 max-w-lg mx-auto leading-relaxed">
                {isVerifiedPayment || isErrorPayment
                  ? paymentState?.message
                  : bookingSummary
                  ? `Your ${bookingSummary.type} request has been received. Our team will message you on WhatsApp or email shortly.`
                  : 'Your order or project submission has been recorded. If you just completed payment or submitted a brief, our team will reach out shortly.'}
              </p>

              {paymentState?.reference && (
                <p className="mt-3 text-xs font-mono text-black/40 break-all">
                  Reference: {paymentState.reference}
                </p>
              )}

              {bookingSummary && !paymentState && (
                <div className="mt-8 max-w-md mx-auto p-5 rounded-[22px] bg-black/[0.03] ring-1 ring-black/10 text-left">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--yellow-deep)]">
                      Optional Kickoff Deposit
                    </span>
                    <span className="text-xs font-medium text-black/45">Paystack</span>
                  </div>
                  <p className="text-base font-semibold text-[var(--ink)] tabular-nums">
                    {depositInfo.label}: {depositInfo.depositAmount}
                  </p>
                  <p className="text-sm text-black/50 mt-1 leading-relaxed">
                    Lock in your build slot with a 50% kickoff deposit via Card, Bank Transfer, or USSD.
                  </p>
                </div>
              )}

              <div className="mt-8 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
                {bookingSummary && !paymentState && (
                  paystackUrl ? (
                    <a
                      href={paystackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackEvent('begin_checkout', {
                          website_type: bookingSummary.type,
                          source: 'thank_you_page',
                          currency: 'NGN',
                        })
                      }
                      className="w-full sm:w-auto min-h-[50px] px-6 py-3 bg-[var(--ink)] hover:bg-[#2a2a2c] text-white font-medium rounded-full flex items-center justify-center gap-2 transition-colors text-sm sm:text-base"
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
                          location: 'thank_you_paystack_request',
                        })
                      }
                      className="w-full sm:w-auto min-h-[50px] px-6 py-3 bg-[var(--ink)] hover:bg-[#2a2a2c] text-white font-medium rounded-full flex items-center justify-center gap-2 transition-colors text-sm sm:text-base"
                    >
                      <CreditCard size={17} />
                      <span>Request Paystack Link</span>
                    </a>
                  )
                )}

                <a
                  href={whatsappBookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackEvent('contact_whatsapp', {
                      location: 'thank_you_page',
                    })
                  }
                  className={`w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-full font-medium flex items-center justify-center gap-2 transition-colors text-sm sm:text-base ${
                    bookingSummary && !paymentState
                      ? 'ring-1 ring-black/10 bg-black/[0.05] hover:bg-black/10 text-[var(--ink)]'
                      : 'bg-[var(--ink)] hover:bg-[#2a2a2c] text-white'
                  }`}
                >
                  <MessageSquare
                    size={17}
                    className={bookingSummary && !paymentState ? 'text-emerald-600' : 'text-[var(--yellow)]'}
                  />
                  <span>
                    {bookingSummary ? 'Send Summary to WhatsApp' : 'Chat with Us on WhatsApp'}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => onNavigateHome()}
                  className="w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-full ring-1 ring-black/10 bg-white/70 hover:bg-white text-[var(--ink)] font-medium inline-flex items-center justify-center gap-2 transition-colors text-sm sm:text-base"
                >
                  <ArrowLeft size={16} />
                  <span>Back to Home</span>
                </button>
              </div>
            </>
          )}

          <div className="mt-10 pt-8 border-t border-black/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-6 text-left">
            {nextSteps.map((step) => (
              <div key={step.num}>
                <span className="text-xs font-semibold tabular-nums text-[var(--yellow-deep)] block mb-1.5">
                  {step.num}
                </span>
                <h2 className="text-sm font-semibold text-[var(--ink)] mb-1">{step.title}</h2>
                <p className="text-xs sm:text-sm text-black/50 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

import { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CreditCard,
  Crown,
  Landmark,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { KuttappiAvatar } from './KuttappiAvatar';
import { formatFirestoreDate } from '../services/monetizationService';

interface PremiumPageProps {
  onBackToVoice: () => void;
  onOpenReferrals: () => void;
}

export function PremiumPage({ onBackToVoice, onOpenReferrals }: PremiumPageProps) {
  const {
    firebaseUser,
    userAccount,
    monetizationConfig,
    paymentGatewayStatus,
    signingIn,
    signInWithGoogle,
  } = useAuth();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [selectedMethod, setSelectedMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedPrice =
    billingCycle === 'yearly'
      ? monetizationConfig.yearlyPriceInr
      : monetizationConfig.monthlyPriceInr;

  const annualEquivalent = monetizationConfig.monthlyPriceInr * 12;
  const yearlySavings = Math.max(0, annualEquivalent - monetizationConfig.yearlyPriceInr);
  const yearlySavingsPct =
    annualEquivalent > 0 ? Math.round((yearlySavings / annualEquivalent) * 100) : 0;

  const isPremiumMember =
    userAccount?.plan === 'premium' && userAccount?.subscriptionStatus === 'active';

  const handleCheckoutAttempt = async () => {
    setCheckoutNotice(null);

    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }

    if (!monetizationConfig.paymentsEnabled) {
      setCheckoutNotice(
        'Paid subscriptions are currently paused in Phase 1 preview until the administrator enables payments. Free KUTTAPPI AI voice features remain open for everyone.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planCycle: billingCycle,
          amountInr: selectedPrice,
          paymentMethod: selectedMethod,
        }),
      });
      const data = (await res.json()) as { configured?: boolean; error?: string; orderId?: string };
      if (!res.ok || !data.configured) {
        setCheckoutNotice(
          data.error ||
            'Payment gateway is in Test Mode and awaiting Razorpay server credentials. No charge was made.'
        );
        return;
      }
      setCheckoutNotice(
        `Test checkout order ${data.orderId} prepared on the server. Complete payment in Razorpay Checkout to verify on the server before activating Premium.`
      );
    } catch {
      setCheckoutNotice('Could not reach the payment verification server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 sm:py-7">
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToVoice}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E1EAE4] hover:bg-[#F2F7F4] text-[#0B1F3A] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to KUTTAPPI</span>
          </button>

          <button
            type="button"
            onClick={onOpenReferrals}
            className="min-h-[44px] px-3.5 rounded-xl text-[#15803D] hover:bg-[#EEF8F1] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Refer &amp; Earn
          </button>
        </div>

        {/* Hero Heading */}
        <section className="bg-white border border-[#E1EAE4] rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div className="flex items-start gap-4">
              <KuttappiAvatar size="md" className="shadow-md mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#15803D]">
                  KUTTAPPI AI Membership · Test Mode Foundation
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] text-balance">
                  Upgrade to KUTTAPPI Premium
                </h1>
                <p className="mt-1.5 text-sm text-[#4B5F54] max-w-xl leading-relaxed">
                  Basic Malayalam voice conversations stay free for everyone. Premium unlocks higher
                  daily voice limits and upcoming personal assistant features once activated by the
                  administrator.
                </p>
              </div>
            </div>

            {/* Current Subscription Status Summary */}
            <div className="shrink-0 rounded-2xl bg-[#F5F8F6] border border-[#E1EAE4] p-4 min-w-[220px]">
              <p className="text-xs font-medium text-[#54685D]">Your Current Plan</p>
              <div className="mt-1 flex items-center gap-2">
                <Crown
                  className={`w-4 h-4 ${isPremiumMember ? 'text-[#C8922A]' : 'text-[#54685D]'}`}
                  aria-hidden="true"
                />
                <span className="text-base font-bold text-[#0B1F3A]">
                  {isPremiumMember ? 'Premium Member' : 'Free Plan'}
                </span>
              </div>
              <div className="mt-2 space-y-1 text-xs text-[#54685D] tabular-nums">
                <p>
                  Status:{' '}
                  <span className="font-semibold text-[#12241C] capitalize">
                    {userAccount?.subscriptionStatus === 'active'
                      ? `Active (${userAccount.billingCycle})`
                      : 'Free access active'}
                  </span>
                </p>
                {userAccount?.subscriptionRenewsAt ? (
                  <p className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Renews {formatFirestoreDate(userAccount.subscriptionRenewsAt)}</span>
                  </p>
                ) : (
                  <p>
                    Daily usage limit:{' '}
                    <span className="font-semibold text-[#12241C]">
                      {isPremiumMember
                        ? monetizationConfig.premiumDailyVoiceLimit
                        : monetizationConfig.freeDailyVoiceLimit}{' '}
                      min/day
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Phase 1 Honest Status Banner */}
          <div className="mt-5 rounded-2xl bg-[#F2F6FB] border border-[#D4DFEE] px-4 py-3 text-xs sm:text-sm text-[#1E3A5F] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#07203F]" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>
                {monetizationConfig.paymentMode === 'live' ? 'Live Mode' : 'Test Mode'} ·{' '}
                {monetizationConfig.paymentsEnabled
                  ? 'Subscriptions Enabled'
                  : 'Payments Paused (Phase 1)'}
                :
              </strong>{' '}
              {!monetizationConfig.paymentsEnabled
                ? 'Real charges are disabled until the administrator approves paid plans and connects Razorpay keys on the server.'
                : paymentGatewayStatus.gatewayConfigured
                  ? 'Server-side Razorpay verification is connected. Membership activates strictly after verified payment.'
                  : 'Waiting for server-side Razorpay keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) before accepting checkouts.'}
            </p>
          </div>
        </section>

        {/* Billing Cycle Segmented Control */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0B1F3A]">Choose your plan</h2>
            <p className="text-xs text-[#54685D]">
              Prices and benefits are managed live from the KUTTAPPI AI Admin Dashboard.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Subscription billing cycle"
            className="inline-flex items-center gap-1 p-1 bg-white border border-[#DCE7DF] rounded-2xl self-start sm:self-auto"
          >
            <button
              type="button"
              role="radio"
              aria-checked={billingCycle === 'monthly'}
              onClick={() => setBillingCycle('monthly')}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                billingCycle === 'monthly'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={billingCycle === 'yearly'}
              onClick={() => setBillingCycle('yearly')}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                billingCycle === 'yearly'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A]'
              }`}
            >
              Yearly {yearlySavingsPct > 0 ? `(Save ${yearlySavingsPct}%)` : ''}
            </button>
          </div>
        </div>

        {/* Free vs Premium Plan Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* Free Plan Card */}
          <div className="bg-white border border-[#E1EAE4] rounded-3xl p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-[#54685D]">Always Accessible</p>
              <h3 className="mt-1 text-xl font-bold text-[#0B1F3A]">Free Membership</h3>
              <div className="mt-3 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-3xl font-bold text-[#0B1F3A]">₹0</span>
                <span className="text-xs text-[#54685D]">/ forever</span>
              </div>
              <p className="mt-2 text-xs text-[#54685D] tabular-nums">
                Includes {monetizationConfig.freeDailyVoiceLimit} minutes/day free · Resets daily
              </p>

              <ul className="mt-5 pt-5 border-t border-[#EFF4F1] space-y-3">
                {monetizationConfig.freeBenefits.map((benefit, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#2E453A]">
                    <Check
                      className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="leading-snug">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-[#EFF4F1]">
              <button
                type="button"
                onClick={onBackToVoice}
                className="w-full min-h-[46px] rounded-xl bg-[#EEF5F0] hover:bg-[#E1EBE4] text-[#12241C] text-sm font-semibold transition-colors"
              >
                {isPremiumMember ? 'Continue Using KUTTAPPI AI' : 'Current Free Plan · Start Talking'}
              </button>
            </div>
          </div>

          {/* Premium Plan Card */}
          <div className="bg-[#07203F] text-white border border-[#163A69] rounded-3xl p-6 flex flex-col justify-between shadow-lg shadow-[#07203F]/10">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#E5B95C]">KUTTAPPI AI Premium</p>
                {billingCycle === 'yearly' && yearlySavings > 0 && (
                  <span className="text-xs font-semibold text-[#86EFAC] tabular-nums">
                    Save ₹{yearlySavings}/yr
                  </span>
                )}
              </div>
              <h3 className="mt-1 text-xl font-bold text-white">Premium Membership</h3>

              <div className="mt-3 flex items-baseline gap-1.5 tabular-nums">
                <span className="text-3xl font-bold text-white">₹{selectedPrice}</span>
                <span className="text-xs text-[#B8CAE0]">
                  / {billingCycle === 'yearly' ? 'year' : 'month'}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#B8CAE0] tabular-nums">
                Up to {monetizationConfig.premiumDailyVoiceLimit} minutes/day ·{' '}
                {billingCycle === 'yearly'
                  ? `≈ ₹${Math.round(monetizationConfig.yearlyPriceInr / 12)}/month billed annually`
                  : 'Flexible monthly renewal'}
              </p>

              <ul className="mt-5 pt-5 border-t border-white/10 space-y-3">
                {monetizationConfig.premiumBenefits.map((benefit, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#E8F0FA]">
                    <Check
                      className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="leading-snug">{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Payment Methods Preparation (UPI / Cards / Netbanking) */}
            <div className="mt-6 pt-4 border-t border-white/10 space-y-3">
              <p className="text-xs font-medium text-[#B8CAE0]">
                Prepared Indian Payment Methods (Razorpay Server Verification)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'upi', label: 'UPI', icon: Smartphone },
                    { id: 'card', label: 'Cards', icon: CreditCard },
                    { id: 'netbanking', label: 'Bank', icon: Landmark },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedMethod(id)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors border ${
                      selectedMethod === id
                        ? 'bg-white text-[#07203F] border-white'
                        : 'bg-white/5 text-[#D8E5F4] border-white/15 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={submitting || signingIn || isPremiumMember}
                onClick={() => void handleCheckoutAttempt()}
                className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:bg-[#3A6B54] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isPremiumMember
                    ? 'Premium Active on Your Account'
                    : !firebaseUser
                      ? 'Sign In with Google to Continue'
                      : !monetizationConfig.paymentsEnabled
                        ? `Preview ₹${selectedPrice} ${billingCycle === 'yearly' ? 'Yearly' : 'Monthly'} (Test Mode)`
                        : submitting
                          ? 'Contacting Payment Server...'
                          : `Upgrade for ₹${selectedPrice} via ${selectedMethod.toUpperCase()}`}
                </span>
              </button>

              {checkoutNotice && (
                <div
                  role="status"
                  className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs text-[#F1F5F9] leading-relaxed"
                >
                  {checkoutNotice}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

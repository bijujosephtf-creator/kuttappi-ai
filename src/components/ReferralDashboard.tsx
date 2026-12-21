import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Gift,
  MessageCircle,
  Share2,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  applyReferralCodeOnce,
  fetchUserReferralDashboardData,
  formatFirestoreDate,
  isValidUpiId,
  recordInviteShare,
  submitWithdrawalRequest,
} from '../services/monetizationService';
import type {
  ReferralRecord,
  RewardTransaction,
  WithdrawalRequest,
} from '../types/monetization';

interface ReferralDashboardProps {
  onBackToVoice: () => void;
  onOpenPremium: () => void;
}

export function ReferralDashboard({
  onBackToVoice,
  onOpenPremium,
}: ReferralDashboardProps) {
  const {
    authReady,
    firebaseUser,
    userAccount,
    pendingReferralCode,
    monetizationConfig,
    signingIn,
    authError,
    signInWithGoogle,
    setUserAccount,
  } = useAuth();

  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [transactions, setTransactions] = useState<RewardTransaction[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Manual referral code entry (for users who signed up without a ?ref= link)
  const [manualCode, setManualCode] = useState('');
  const [applyingCode, setApplyingCode] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Withdrawal form
  const [upiId, setUpiId] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);
  const [withdrawalFeedback, setWithdrawalFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingData(true);
    try {
      const data = await fetchUserReferralDashboardData(firebaseUser.uid);
      setReferrals(data.referrals);
      setTransactions(data.transactions);
      setWithdrawals(data.withdrawals);
    } catch {
      // Handled by structured logger
    } finally {
      setLoadingData(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadDashboard();
    }
  }, [authReady, firebaseUser, loadDashboard]);

  const referralLink = userAccount
    ? `${window.location.origin}/?ref=${encodeURIComponent(userAccount.referralCode)}`
    : '';

  const buildShareText = () => {
    if (!userAccount) return '';
    return `മലയാളത്തിന്റെ സ്വന്തം KUTTAPPI AI ഉപയോഗിച്ചു നോക്കൂ! എന്റെ റെഫറൽ കോഡ് ${userAccount.referralCode} ഉപയോഗിച്ച് ജോയിൻ ചെയ്യാം:\n${referralLink}`;
  };

  const logInvitation = async () => {
    if (!userAccount) return;
    try {
      const nextCount = await recordInviteShare(userAccount);
      setUserAccount((prev) => (prev ? { ...prev, totalInvitations: nextCount } : prev));
    } catch {
      // Non-blocking
    }
  };

  const handleCopyCode = async () => {
    if (!userAccount) return;
    try {
      await navigator.clipboard.writeText(userAccount.referralCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setShareFeedback('Could not access clipboard. You can select and copy your code directly.');
    }
  };

  const handleInviteFriends = async () => {
    if (!userAccount) return;
    setShareFeedback(null);
    const text = buildShareText();

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KUTTAPPI AI — Malayalam AI Voice Friend',
          text,
          url: referralLink,
        });
        await logInvitation();
        setShareFeedback('Invitation shared and counted.');
        return;
      } catch {
        // Fallback to copy link if user cancelled or share unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      await logInvitation();
      setShareFeedback('Invite link copied! Share it with friends to track referrals.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setShareFeedback(`Share this link with friends: ${referralLink}`);
    }
  };

  const handleWhatsAppShare = async () => {
    if (!userAccount) return;
    await logInvitation();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(buildShareText())}`;
    const anchor = document.createElement('a');
    anchor.href = waUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  const handleApplyReferralCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !manualCode.trim()) return;
    setApplyingCode(true);
    setApplyFeedback(null);
    try {
      const result = await applyReferralCodeOnce(userAccount, manualCode);
      setApplyFeedback({ ok: result.ok, text: result.message });
      if (result.ok && result.updatedAccount) {
        setUserAccount(result.updatedAccount);
        setManualCode('');
      }
    } catch (err) {
      setApplyFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to apply referral code.',
      });
    } finally {
      setApplyingCode(false);
    }
  };

  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    setWithdrawalFeedback(null);

    const parsedAmount = Number(withdrawAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setWithdrawalFeedback({ ok: false, text: 'Enter a valid withdrawal amount in ₹.' });
      return;
    }
    if (!isValidUpiId(upiId)) {
      setWithdrawalFeedback({ ok: false, text: 'Enter a valid Indian UPI ID (e.g. name@okaxis).' });
      return;
    }

    setSubmittingWithdrawal(true);
    try {
      const created = await submitWithdrawalRequest(
        userAccount,
        monetizationConfig,
        parsedAmount,
        upiId
      );
      setWithdrawals((prev) => [created, ...prev]);
      setUpiId('');
      setWithdrawAmount('');
      setWithdrawalFeedback({
        ok: true,
        text: `Withdrawal request for ₹${created.amountInr} submitted for administrator approval.`,
      });
    } catch (err) {
      setWithdrawalFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not submit withdrawal request.',
      });
    } finally {
      setSubmittingWithdrawal(false);
    }
  };

  // Real metrics derived strictly from verified Firestore records (never fabricated)
  const totalInvitations = userAccount?.totalInvitations ?? 0;
  const successfulRegistrations = referrals.length;
  const paidReferrals = referrals.filter(
    (r) => r.status === 'qualified_paid' || r.status === 'rewarded'
  ).length;
  const pendingRewardsInr =
    (userAccount?.pendingRewardBalanceInr ?? 0) +
    referrals
      .filter((r) => r.status === 'qualified_paid')
      .reduce((acc, r) => acc + (r.rewardAmountInr || 0), 0);
  const availableBalanceInr = userAccount?.availableRewardBalanceInr ?? 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 sm:py-7">
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        {/* Top Navigation Row */}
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
            onClick={onOpenPremium}
            className="min-h-[44px] px-3.5 rounded-xl text-[#07203F] hover:bg-[#EEF4FA] text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Premium Plans
          </button>
        </div>

        {/* Signed-out Gate */}
        {!firebaseUser ? (
          <section className="bg-white border border-[#E1EAE4] rounded-3xl p-6 sm:p-8 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF8F1] text-[#15803D] inline-flex items-center justify-center mx-auto">
              <Gift className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="mt-3 text-2xl font-bold text-[#0B1F3A]">
              KUTTAPPI AI Refer &amp; Earn
            </h1>
            <p className="mt-2 text-sm text-[#4B5F54] leading-relaxed">
              Sign in with Google to receive your unique KUTTAPPI referral code, invite friends via
              WhatsApp, and track verified registrations and rewards.
            </p>
            {pendingReferralCode && (
              <p className="mt-3 text-xs font-semibold text-[#15803D]">
                Invite code {pendingReferralCode} detected · It will be linked automatically when you
                sign in.
              </p>
            )}
            {authError && (
              <p className="mt-3 text-xs text-[#B91C1C]" role="alert">
                {authError}
              </p>
            )}
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="mt-5 min-h-[48px] px-6 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google to Get Your Code'}</span>
            </button>
          </section>
        ) : (
          <>
            {/* Referral Identity & Share Card */}
            <section className="bg-white border border-[#E1EAE4] rounded-3xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#15803D]">
                    Refer &amp; Earn ·{' '}
                    {monetizationConfig.referralProgramEnabled
                      ? 'Rewards Active'
                      : 'Tracking Live · Rewards Pending Admin Activation'}
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0B1F3A]">
                    Invite Friends to KUTTAPPI AI
                  </h1>
                  <p className="mt-1 text-sm text-[#4B5F54] max-w-xl leading-relaxed">
                    Share your personal code with friends and family. Rewards (₹
                    {monetizationConfig.referralRewardMonthlyInr} monthly / ₹
                    {monetizationConfig.referralRewardYearlyInr} yearly) are credited strictly after
                    a referred friend completes their first server-verified Premium subscription.
                  </p>
                </div>

                {/* Unique Referral Code Box */}
                <div className="shrink-0 rounded-2xl bg-[#F5F8F6] border border-[#DCE7DF] p-4 min-w-[230px]">
                  <p className="text-xs font-medium text-[#54685D]">Your Unique Referral Code</p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-xl font-bold tracking-wider text-[#07203F]">
                      {userAccount?.referralCode || '...'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="min-h-[40px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF5F0] text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5 transition-colors"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Invite Friends & WhatsApp Share */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleInviteFriends()}
                  className="min-h-[46px] px-5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>{copiedLink ? 'Invite Link Copied' : 'Invite Friends'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleWhatsAppShare()}
                  className="min-h-[46px] px-5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Share on WhatsApp</span>
                </button>
              </div>

              {shareFeedback && (
                <p className="mt-3 text-xs font-medium text-[#15803D]" role="status">
                  {shareFeedback}
                </p>
              )}

              {!monetizationConfig.referralProgramEnabled && (
                <div className="mt-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 text-xs text-[#78350F] flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <strong>Phase 1 Notice:</strong> Your unique referral code and registration
                    tracking are live right now, while monetary reward credits and cash withdrawals
                    remain disabled until the administrator activates the referral reward program.
                  </p>
                </div>
              )}
            </section>

            {/* 5-Metric Referral KPI Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Total Invitations', value: String(totalInvitations) },
                { label: 'Successful Registrations', value: String(successfulRegistrations) },
                { label: 'Paid Referrals', value: String(paidReferrals) },
                { label: 'Pending Rewards', value: `₹${pendingRewardsInr}` },
                { label: 'Available Balance', value: `₹${availableBalanceInr}`, accent: true },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`rounded-2xl border p-4 ${
                    stat.accent
                      ? 'bg-[#07203F] border-[#07203F] text-white col-span-2 sm:col-span-1'
                      : 'bg-white border-[#E1EAE4] text-[#0B1F3A]'
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      stat.accent ? 'text-[#B8CAE0]' : 'text-[#54685D]'
                    }`}
                  >
                    {stat.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums">{stat.value}</p>
                </div>
              ))}
            </section>

            {/* Apply a Friend's Referral Code (Single-use anti-fraud form) */}
            {userAccount && !userAccount.referredByCode && (
              <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
                <h2 className="text-base font-bold text-[#0B1F3A]">
                  Invited by a friend? Enter their referral code
                </h2>
                <p className="mt-1 text-xs text-[#54685D]">
                  Each account can be linked to one referrer only. Self-referrals and duplicate
                  referrals are automatically blocked.
                </p>
                <form
                  onSubmit={(e) => void handleApplyReferralCode(e)}
                  className="mt-3.5 flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                    placeholder="Enter code (e.g. KUTT9A2B1C)"
                    maxLength={16}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm font-mono uppercase text-[#0B1F3A] focus:outline-2 focus:outline-[#07203F]"
                  />
                  <button
                    type="submit"
                    disabled={applyingCode || !manualCode.trim()}
                    className="min-h-[44px] px-5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    {applyingCode ? 'Verifying...' : 'Apply Code'}
                  </button>
                </form>
                {applyFeedback && (
                  <p
                    className={`mt-2.5 text-xs font-medium ${
                      applyFeedback.ok ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                    role="status"
                  >
                    {applyFeedback.text}
                  </p>
                )}
              </section>
            )}

            {userAccount?.referredByCode && (
              <div className="rounded-2xl bg-white border border-[#E1EAE4] px-4 py-3 text-xs text-[#4B5F54]">
                Referred by code:{' '}
                <span className="font-mono font-bold text-[#0B1F3A]">
                  {userAccount.referredByCode}
                </span>{' '}
                · Anti-duplicate protection active.
              </div>
            )}

            {/* Withdrawal Request & Referral History Split */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Referral History */}
              <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#0B1F3A] inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                    <span>Referral History</span>
                  </h2>
                  <span className="text-xs text-[#54685D] tabular-nums">
                    {referrals.length} total
                  </span>
                </div>

                {loadingData ? (
                  <p className="mt-4 text-xs text-[#54685D]">Loading referral records...</p>
                ) : referrals.length === 0 ? (
                  <p className="mt-4 text-sm text-[#54685D] leading-relaxed">
                    No friends have registered with your code yet. Tap{' '}
                    <strong>Share on WhatsApp</strong> above to send your personal invite link.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#EFF4F1]">
                    {referrals.map((ref) => (
                      <div
                        key={ref.referredUid}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0B1F3A] truncate">
                            {ref.referredName}
                          </p>
                          <p className="text-xs text-[#54685D] tabular-nums">
                            Joined {formatFirestoreDate(ref.createdAt)} · {ref.status.replace('_', ' ')}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-[#0B1F3A] tabular-nums shrink-0">
                          ₹{ref.rewardAmountInr}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Withdrawal Request Panel */}
              <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#0B1F3A] inline-flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#07203F]" aria-hidden="true" />
                    <span>Reward Withdrawals</span>
                  </h2>
                  <span className="text-xs text-[#54685D] tabular-nums">
                    Min ₹{monetizationConfig.minWithdrawalInr}
                  </span>
                </div>

                <form onSubmit={(e) => void handleWithdrawalSubmit(e)} className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="kuttappi-upi"
                      className="block text-xs font-medium text-[#4B5F54] mb-1"
                    >
                      Indian UPI ID
                    </label>
                    <input
                      id="kuttappi-upi"
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okaxis"
                      disabled={!monetizationConfig.referralProgramEnabled}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm text-[#0B1F3A] disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kuttappi-withdraw-amt"
                      className="block text-xs font-medium text-[#4B5F54] mb-1"
                    >
                      Amount (₹ INR)
                    </label>
                    <input
                      id="kuttappi-withdraw-amt"
                      type="number"
                      min={monetizationConfig.minWithdrawalInr}
                      max={Math.max(monetizationConfig.minWithdrawalInr, availableBalanceInr)}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      placeholder={`Available: ₹${availableBalanceInr}`}
                      disabled={
                        !monetizationConfig.referralProgramEnabled ||
                        availableBalanceInr < monetizationConfig.minWithdrawalInr
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm text-[#0B1F3A] tabular-nums disabled:opacity-50"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={
                      submittingWithdrawal ||
                      !monetizationConfig.referralProgramEnabled ||
                      availableBalanceInr < monetizationConfig.minWithdrawalInr
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[#07203F] hover:bg-[#0D2E57] disabled:bg-[#94A3B8] text-white text-sm font-semibold transition-colors"
                  >
                    {!monetizationConfig.referralProgramEnabled
                      ? 'Withdrawals Disabled Until Admin Activation'
                      : availableBalanceInr < monetizationConfig.minWithdrawalInr
                        ? `Need ₹${monetizationConfig.minWithdrawalInr} Available Balance`
                        : submittingWithdrawal
                          ? 'Submitting Request...'
                          : 'Request UPI Withdrawal'}
                  </button>
                  {withdrawalFeedback && (
                    <p
                      className={`text-xs font-medium ${
                        withdrawalFeedback.ok ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                      role="status"
                    >
                      {withdrawalFeedback.text}
                    </p>
                  )}
                </form>

                {withdrawals.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-[#EFF4F1] space-y-2">
                    <p className="text-xs font-semibold text-[#4B5F54]">Your Withdrawal Requests</p>
                    {withdrawals.map((w) => (
                      <div
                        key={w.requestId}
                        className="flex items-center justify-between text-xs text-[#2E453A] tabular-nums"
                      >
                        <span>
                          {w.upiId} · {formatFirestoreDate(w.createdAt)}
                        </span>
                        <span className="font-semibold capitalize">
                          ₹{w.amountInr} · {w.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Reward Transactions Ledger */}
            <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
              <h2 className="text-base font-bold text-[#0B1F3A]">Reward Transaction Records</h2>
              {transactions.length === 0 ? (
                <p className="mt-3 text-sm text-[#54685D]">
                  No reward transactions yet. Verified referral credits and approved payouts will
                  appear here.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#EFF4F1]">
                  {transactions.map((tx) => (
                    <div
                      key={tx.txId}
                      className="py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#0B1F3A] truncate">{tx.note}</p>
                        <p className="text-xs text-[#54685D] tabular-nums">
                          {formatFirestoreDate(tx.createdAt)} · {tx.type.replace('_', ' ')} ·{' '}
                          {tx.status}
                        </p>
                      </div>
                      <span className="font-bold text-[#0B1F3A] tabular-nums shrink-0">
                        ₹{tx.amountInr}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

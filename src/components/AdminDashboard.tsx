import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  IndianRupee,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  adminRejectReferral,
  adminReviewWithdrawal,
  fetchAdminDashboardData,
  formatFirestoreDate,
  saveMonetizationConfig,
} from '../services/monetizationService';
import type {
  MonetizationConfig,
  PaymentOrder,
  ReferralRecord,
  RewardTransaction,
  UserAccount,
  WithdrawalRequest,
} from '../types/monetization';

interface AdminDashboardProps {
  onBackToVoice: () => void;
}

type AdminTab = 'config' | 'users' | 'referrals' | 'withdrawals';

export function AdminDashboard({ onBackToVoice }: AdminDashboardProps) {
  const {
    firebaseUser,
    isAdmin,
    monetizationConfig,
    paymentGatewayStatus,
    setMonetizationConfig,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('config');
  const [loading, setLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<RewardTransaction[]>([]);
  const [userFilter, setUserFilter] = useState<'all' | 'premium' | 'free'>('all');

  // Editable config draft
  const [draft, setDraft] = useState<MonetizationConfig>(monetizationConfig);
  const [freeBenefitsText, setFreeBenefitsText] = useState(
    monetizationConfig.freeBenefits.join('\n')
  );
  const [premiumBenefitsText, setPremiumBenefitsText] = useState(
    monetizationConfig.premiumBenefits.join('\n')
  );

  useEffect(() => {
    setDraft(monetizationConfig);
    setFreeBenefitsText(monetizationConfig.freeBenefits.join('\n'));
    setPremiumBenefitsText(monetizationConfig.premiumBenefits.join('\n'));
  }, [monetizationConfig]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setReferrals(data.referrals);
      setOrders(data.orders);
      setWithdrawals(data.withdrawals);
      setTransactions(data.transactions);
    } catch (err) {
      setStatusMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to load admin records.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
    }
  }, [isAdmin, loadAdminData]);

  if (!isAdmin) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E1EAE4] rounded-3xl p-6 text-center">
          <h1 className="text-lg font-bold text-[#0B1F3A]">Administrator Access Required</h1>
          <p className="mt-2 text-sm text-[#4B5F54]">
            Sign in with the verified KUTTAPPI AI administrator account to manage subscription
            pricing, referral settings, and reward withdrawals.
          </p>
          <button
            type="button"
            onClick={onBackToVoice}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#07203F] text-white text-sm font-semibold"
          >
            Back to KUTTAPPI AI
          </button>
        </div>
      </div>
    );
  }

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingConfig(true);
    setStatusMessage(null);
    try {
      const saved = await saveMonetizationConfig(
        {
          ...draft,
          freeBenefits: freeBenefitsText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 10),
          premiumBenefits: premiumBenefitsText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, 10),
        },
        firebaseUser.uid
      );
      setMonetizationConfig(saved);
      setStatusMessage({
        ok: true,
        text: 'Monetization pricing, benefits, and program switches saved to Firestore.',
      });
    } catch (err) {
      setStatusMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save configuration.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleWithdrawalDecision = async (
    req: WithdrawalRequest,
    nextStatus: 'approved' | 'paid' | 'rejected'
  ) => {
    setStatusMessage(null);
    const targetUser = users.find((u) => u.uid === req.userId);
    try {
      await adminReviewWithdrawal(
        req,
        targetUser,
        nextStatus,
        `Updated to ${nextStatus} by admin`
      );
      setStatusMessage({
        ok: true,
        text: `Withdrawal request ${req.requestId} marked as ${nextStatus}.`,
      });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not update withdrawal request.',
      });
    }
  };

  const handleRejectReferral = async (ref: ReferralRecord) => {
    setStatusMessage(null);
    try {
      await adminRejectReferral(ref);
      setStatusMessage({ ok: true, text: `Referral for ${ref.referredName} marked rejected.` });
      await loadAdminData();
    } catch (err) {
      setStatusMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not update referral record.',
      });
    }
  };

  const premiumMembersCount = users.filter(
    (u) => u.plan === 'premium' && u.subscriptionStatus === 'active'
  ).length;
  const verifiedRevenueInr = orders
    .filter((o) => o.status === 'verified_paid')
    .reduce((sum, o) => sum + (o.amountInr || 0), 0);
  const paidReferralsCount = referrals.filter(
    (r) => r.status === 'qualified_paid' || r.status === 'rewarded'
  ).length;
  const pendingWithdrawalsCount = withdrawals.filter((w) => w.status === 'pending').length;

  const filteredUsers = users.filter((u) => {
    if (userFilter === 'premium') return u.plan === 'premium';
    if (userFilter === 'free') return u.plan === 'free';
    return true;
  });

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 sm:py-7">
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToVoice}
              className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E1EAE4] hover:bg-[#F2F7F4] text-[#0B1F3A] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to App</span>
            </button>
            <div>
              <h1 className="text-xl font-bold text-[#0B1F3A]">KUTTAPPI AI Admin Dashboard</h1>
              <p className="text-xs text-[#54685D]">
                Gateway: {paymentGatewayStatus.mode.toUpperCase()} ·{' '}
                {paymentGatewayStatus.gatewayConfigured
                  ? 'Razorpay keys detected'
                  : 'Razorpay keys not set yet'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAdminData()}
            disabled={loading}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E1EAE4] hover:bg-[#F2F7F4] text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Data</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: 'Registered Users', value: String(users.length) },
            { label: 'Premium Members', value: String(premiumMembersCount) },
            { label: 'Verified Revenue', value: `₹${verifiedRevenueInr}` },
            { label: 'Paid Referrals', value: `${paidReferralsCount} / ${referrals.length}` },
            { label: 'Pending Payouts', value: String(pendingWithdrawalsCount) },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-white border border-[#E1EAE4] rounded-2xl p-4">
              <p className="text-xs font-medium text-[#54685D]">{kpi.label}</p>
              <p className="mt-1 text-2xl font-bold text-[#0B1F3A] tabular-nums">{kpi.value}</p>
            </div>
          ))}
        </section>

        {statusMessage && (
          <div
            role="status"
            className={`rounded-2xl px-4 py-3 text-sm border ${
              statusMessage.ok
                ? 'bg-[#EEF8F1] border-[#BBE5C8] text-[#14532D]'
                : 'bg-[#FDF3F2] border-[#F2C9C5] text-[#7D2218]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'config', label: 'Pricing & Controls', icon: Sliders },
              { id: 'users', label: `Users (${users.length})`, icon: Users },
              { id: 'referrals', label: `Referrals & Revenue`, icon: IndianRupee },
              { id: 'withdrawals', label: `Withdrawals (${pendingWithdrawalsCount})`, icon: Wallet },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-[#07203F] text-white'
                  : 'bg-white border border-[#E1EAE4] text-[#2E453A] hover:bg-[#F2F7F4]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: Pricing, Benefits & Program Switches */}
        {activeTab === 'config' && (
          <form
            onSubmit={(e) => void handleSaveConfig(e)}
            className="bg-white border border-[#E1EAE4] rounded-3xl p-6 space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#F8FAF9] border border-[#E1EAE4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.paymentsEnabled}
                  onChange={(e) => setDraft({ ...draft, paymentsEnabled: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-[#07203F]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#0B1F3A]">
                    Enable Paid Subscriptions
                  </span>
                  <span className="block text-xs text-[#54685D] mt-0.5">
                    Off by default. Turn on only after Razorpay credentials are configured.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#F8FAF9] border border-[#E1EAE4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.referralProgramEnabled}
                  onChange={(e) => setDraft({ ...draft, referralProgramEnabled: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-[#16A34A]"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#0B1F3A]">
                    Activate Referral Rewards
                  </span>
                  <span className="block text-xs text-[#54685D] mt-0.5">
                    Disabled until admin activates reward credits &amp; UPI withdrawals.
                  </span>
                </div>
              </label>

              <div className="p-4 rounded-2xl bg-[#F8FAF9] border border-[#E1EAE4]">
                <label className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                  Payment Gateway Mode
                </label>
                <select
                  value={draft.paymentMode}
                  onChange={(e) =>
                    setDraft({ ...draft, paymentMode: e.target.value === 'live' ? 'live' : 'test' })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7DF] bg-white text-sm text-[#0B1F3A]"
                >
                  <option value="test">Test Mode (Recommended for Phase 1)</option>
                  <option value="live">Live Mode (Requires rzp_live_ server keys)</option>
                </select>
              </div>
            </div>

            {/* Numeric Pricing & Limits */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Monthly Premium Price (₹ INR)
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.monthlyPriceInr}
                  onChange={(e) => setDraft({ ...draft, monthlyPriceInr: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Yearly Premium Price (₹ INR)
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.yearlyPriceInr}
                  onChange={(e) => setDraft({ ...draft, yearlyPriceInr: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Minimum Withdrawal (₹ INR)
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.minWithdrawalInr}
                  onChange={(e) => setDraft({ ...draft, minWithdrawalInr: Number(e.target.value) })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Referral Reward — Monthly Plan (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.referralRewardMonthlyInr}
                  onChange={(e) =>
                    setDraft({ ...draft, referralRewardMonthlyInr: Number(e.target.value) })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Referral Reward — Yearly Plan (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.referralRewardYearlyInr}
                  onChange={(e) =>
                    setDraft({ ...draft, referralRewardYearlyInr: Number(e.target.value) })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                    Free (min/day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={draft.freeDailyVoiceLimit}
                    onChange={(e) =>
                      setDraft({ ...draft, freeDailyVoiceLimit: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                    Premium (min/day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={draft.premiumDailyVoiceLimit}
                    onChange={(e) =>
                      setDraft({ ...draft, premiumDailyVoiceLimit: Number(e.target.value) })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* Editable Benefits */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Free Plan Benefits (one per line, max 10)
                </label>
                <textarea
                  rows={5}
                  value={freeBenefitsText}
                  onChange={(e) => setFreeBenefitsText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-xs leading-relaxed text-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B5F54] mb-1">
                  Premium Plan Benefits (one per line, max 10)
                </label>
                <textarea
                  rows={5}
                  value={premiumBenefitsText}
                  onChange={(e) => setPremiumBenefitsText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#DCE7DF] bg-[#F8FAF9] text-xs leading-relaxed text-[#0B1F3A]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EFF4F1]">
              <p className="text-xs text-[#54685D] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                <span>Saved securely to Firestore config/monetization (Admin-only write)</span>
              </p>
              <button
                type="submit"
                disabled={savingConfig}
                className="min-h-[44px] px-5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{savingConfig ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: Registered Users & Premium Members */}
        {activeTab === 'users' && (
          <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-bold text-[#0B1F3A]">Registered Users &amp; Members</h2>
              <div className="flex items-center gap-1 p-1 bg-[#F2F7F4] rounded-xl">
                {(['all', 'premium', 'free'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setUserFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                      userFilter === f ? 'bg-white text-[#0B1F3A] shadow-xs' : 'text-[#54685D]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="text-sm text-[#54685D]">No users match this filter yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E1EAE4] text-[#54685D]">
                      <th className="py-2.5 pr-4 font-semibold">User</th>
                      <th className="py-2.5 pr-4 font-semibold">Referral Code</th>
                      <th className="py-2.5 pr-4 font-semibold">Plan</th>
                      <th className="py-2.5 pr-4 font-semibold">Referred By</th>
                      <th className="py-2.5 text-right font-semibold">Reward Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF4F1] text-[#12241C]">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#0B1F3A]">{u.displayName}</p>
                          <p className="text-[#54685D]">{u.email}</p>
                        </td>
                        <td className="py-3 pr-4 font-mono font-semibold">{u.referralCode}</td>
                        <td className="py-3 pr-4 capitalize">
                          {u.plan} · {u.subscriptionStatus}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[#54685D]">
                          {u.referredByCode || '—'}
                        </td>
                        <td className="py-3 text-right font-bold tabular-nums">
                          ₹{u.availableRewardBalanceInr}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Referrals & Revenue */}
        {activeTab === 'referrals' && (
          <div className="space-y-5">
            <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
              <h2 className="text-base font-bold text-[#0B1F3A]">Referral Attribution Audit</h2>
              {referrals.length === 0 ? (
                <p className="mt-3 text-sm text-[#54685D]">
                  No referrals recorded yet. New users registering via a friend&apos;s link or code
                  will appear here.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#EFF4F1]">
                  {referrals.map((ref) => (
                    <div
                      key={ref.referredUid}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#0B1F3A]">
                          {ref.referredName}{' '}
                          <span className="font-mono text-[#54685D]">({ref.referralCode})</span>
                        </p>
                        <p className="text-[#54685D] tabular-nums">
                          Status: {ref.status} · Reward: ₹{ref.rewardAmountInr} · Joined{' '}
                          {formatFirestoreDate(ref.createdAt)}
                        </p>
                      </div>
                      {ref.status === 'registered' && (
                        <button
                          type="button"
                          onClick={() => void handleRejectReferral(ref)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#FDF3F2] hover:bg-[#FCE5E2] text-[#B91C1C] font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reject Fraud</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
              <h2 className="text-base font-bold text-[#0B1F3A]">
                Verified Payment Orders &amp; Ledger ({orders.length} orders · {transactions.length}{' '}
                ledger entries)
              </h2>
              {orders.length === 0 ? (
                <p className="mt-3 text-sm text-[#54685D]">
                  No payment orders recorded yet. Orders appear here only after payment gateway
                  activation.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#EFF4F1] text-xs">
                  {orders.map((o) => (
                    <div key={o.orderId} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#0B1F3A]">
                          {o.userName} · {o.planCycle} ({o.gateway})
                        </p>
                        <p className="text-[#54685D] tabular-nums">
                          {o.orderId} · {o.status} · {formatFirestoreDate(o.createdAt)}
                        </p>
                      </div>
                      <span className="font-bold text-[#0B1F3A] tabular-nums">₹{o.amountInr}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: Reward Withdrawals */}
        {activeTab === 'withdrawals' && (
          <section className="bg-white border border-[#E1EAE4] rounded-3xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#0B1F3A]">Reward Withdrawal Requests</h2>
            {withdrawals.length === 0 ? (
              <p className="mt-3 text-sm text-[#54685D]">
                No withdrawal requests pending. Once referral rewards are enabled and users earn
                verified balances, payout requests will appear here for approval.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#EFF4F1]">
                {withdrawals.map((req) => (
                  <div
                    key={req.requestId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="text-xs">
                      <p className="text-sm font-semibold text-[#0B1F3A]">
                        {req.userName} · <span className="tabular-nums">₹{req.amountInr}</span>
                      </p>
                      <p className="text-[#54685D] tabular-nums">
                        UPI: <span className="font-mono text-[#0B1F3A]">{req.upiId}</span> · Status:{' '}
                        <strong className="capitalize">{req.status}</strong> ·{' '}
                        {formatFirestoreDate(req.createdAt)}
                      </p>
                    </div>

                    {(req.status === 'pending' || req.status === 'approved') && (
                      <div className="flex items-center gap-2">
                        {req.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => void handleWithdrawalDecision(req, 'approved')}
                            className="min-h-[38px] px-3 rounded-lg bg-[#EEF4FA] hover:bg-[#DCE7F5] text-[#07203F] text-xs font-semibold"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleWithdrawalDecision(req, 'paid')}
                          className="min-h-[38px] px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mark Paid</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleWithdrawalDecision(req, 'rejected')}
                          className="min-h-[38px] px-3 rounded-lg bg-[#FDF3F2] hover:bg-[#FCE5E2] text-[#B91C1C] text-xs font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

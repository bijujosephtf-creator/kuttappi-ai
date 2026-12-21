export type MembershipPlan = 'free' | 'premium';
export type BillingCycle = 'none' | 'monthly' | 'yearly';
export type SubscriptionStatus = 'none' | 'active' | 'expired' | 'cancelled';
export type PaymentMode = 'test' | 'live';
export type ReferralStatus = 'registered' | 'qualified_paid' | 'rewarded' | 'rejected';
export type WithdrawalStatus = 'pending' | 'approved' | 'paid' | 'rejected';
export type PaymentOrderStatus =
  | 'created'
  | 'awaiting_verification'
  | 'verified_paid'
  | 'failed'
  | 'cancelled';

export interface MonetizationConfig {
  paymentMode: PaymentMode;
  paymentsEnabled: boolean;
  currency: 'INR';
  monthlyPriceInr: number;
  yearlyPriceInr: number;
  freeDailyVoiceLimit: number;
  premiumDailyVoiceLimit: number;
  freeBenefits: string[];
  premiumBenefits: string[];
  referralProgramEnabled: boolean;
  referralRewardMonthlyInr: number;
  referralRewardYearlyInr: number;
  minWithdrawalInr: number;
  updatedAt?: unknown;
  updatedBy: string;
}

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'user' | 'admin';
  referralCode: string;
  referredByCode: string;
  referredByUid: string;
  plan: MembershipPlan;
  billingCycle: BillingCycle;
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartedAt: string;
  subscriptionRenewsAt: string;
  availableRewardBalanceInr: number;
  pendingRewardBalanceInr: number;
  totalEarnedInr: number;
  totalInvitations: number;
  successfulRegistrations: number;
  paidReferrals: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralCodeLookup {
  code: string;
  ownerUid: string;
  ownerDisplayName: string;
  createdAt?: unknown;
}

export interface ReferralRecord {
  referredUid: string;
  referredName: string;
  referrerUid: string;
  referralCode: string;
  status: ReferralStatus;
  rewardAmountInr: number;
  paymentOrderId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentOrder {
  orderId: string;
  userId: string;
  userName: string;
  planCycle: 'monthly' | 'yearly';
  amountInr: number;
  currency: 'INR';
  gateway: 'razorpay_test' | 'razorpay_live';
  paymentMethod: 'upi' | 'card' | 'netbanking' | 'unselected';
  status: PaymentOrderStatus;
  gatewayOrderRef: string;
  gatewayPaymentRef: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RewardTransaction {
  txId: string;
  userId: string;
  type:
    | 'referral_pending'
    | 'referral_credited'
    | 'withdrawal_requested'
    | 'withdrawal_paid'
    | 'adjustment';
  amountInr: number;
  status: 'pending' | 'completed' | 'rejected';
  relatedReferralId: string;
  note: string;
  createdAt?: unknown;
}

export interface WithdrawalRequest {
  requestId: string;
  userId: string;
  userName: string;
  amountInr: number;
  upiId: string;
  status: WithdrawalStatus;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentGatewayStatus {
  mode: PaymentMode;
  gateway: 'razorpay';
  gatewayConfigured: boolean;
  supportedMethods: string[];
  publicKeyId: string | null;
}

export interface DailyUsageStatus {
  plan: MembershipPlan;
  limitMinutes: number;
  limitSeconds: number;
  usedSeconds: number;
  remainingSeconds: number;
  isLimitReached: boolean;
  dateKey: string;
  resetsAtLabel: string;
  limitMessage: string;
}

export const FREE_DAILY_LIMIT_MALAYALAM_MESSAGE =
  'ഇന്നത്തെ സൗജന്യ ഉപയോഗ സമയം കഴിഞ്ഞു. കൂടുതൽ സമയം കുട്ടാപ്പിയോട് സംസാരിക്കാൻ Premium അംഗത്വം തിരഞ്ഞെടുക്കാം. നാളെ വീണ്ടും 10 മിനിറ്റ് സൗജന്യമായി ഉപയോഗിക്കാം.';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'bijujosephtf@gmail.com';

export const DEFAULT_MONETIZATION_CONFIG: MonetizationConfig = {
  paymentMode: 'test',
  paymentsEnabled: false,
  currency: 'INR',
  monthlyPriceInr: 49,
  yearlyPriceInr: 499,
  freeDailyVoiceLimit: 10,
  premiumDailyVoiceLimit: 60,
  freeBenefits: [
    '10 minutes of free daily voice & AI chat with KUTTAPPI AI',
    'Automatic language detection (Malayalam, English, Hindi & more)',
    'Female & Male natural speaking voice selection',
    'Resets automatically every day with 10 free minutes',
  ],
  premiumBenefits: [
    'Up to 60 minutes of daily hands-free voice & AI conversation',
    'Priority fast voice synthesis & extended Malayalam responses',
    'Early access to upcoming KUTTAPPI AI personal features',
    'Ad-free experience & priority support',
  ],
  referralProgramEnabled: false,
  referralRewardMonthlyInr: 10,
  referralRewardYearlyInr: 75,
  minWithdrawalInr: 200,
  updatedBy: 'system',
};

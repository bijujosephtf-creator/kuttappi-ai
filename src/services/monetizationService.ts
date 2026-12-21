import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_MONETIZATION_CONFIG,
  type BillingCycle,
  type MembershipPlan,
  type MonetizationConfig,
  type PaymentGatewayStatus,
  type PaymentOrder,
  type ReferralCodeLookup,
  type ReferralRecord,
  type RewardTransaction,
  type SubscriptionStatus,
  type UserAccount,
  type WithdrawalRequest,
  type WithdrawalStatus,
} from '../types/monetization';

const REFERRAL_CODE_REGEX = /^[A-Z0-9]{6,16}$/;
const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/;

export function sanitizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

export function isValidReferralCodeFormat(code: string): boolean {
  return REFERRAL_CODE_REGEX.test(code);
}

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_REGEX.test(upiId.trim());
}

function generateUniqueReferralCode(uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = cleanUid.slice(0, 6).padEnd(6, 'K');
  return `KUTT${suffix}`.slice(0, 10);
}

function buildSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function fetchPaymentGatewayStatus(): Promise<PaymentGatewayStatus> {
  try {
    const res = await fetch('/api/payments/status');
    if (!res.ok) {
      throw new Error('Failed to load payment gateway status.');
    }
    return (await res.json()) as PaymentGatewayStatus;
  } catch {
    return {
      mode: 'test',
      gateway: 'razorpay',
      gatewayConfigured: false,
      supportedMethods: ['UPI', 'Cards', 'Netbanking'],
      publicKeyId: null,
    };
  }
}

export async function getMonetizationConfig(): Promise<{
  config: MonetizationConfig;
  isSavedInDb: boolean;
}> {
  const path = 'config/monetization';
  try {
    const snap = await getDoc(doc(db, 'config', 'monetization'));
    if (!snap.exists()) {
      return { config: DEFAULT_MONETIZATION_CONFIG, isSavedInDb: false };
    }
    const data = snap.data() as Partial<MonetizationConfig>;
    return {
      isSavedInDb: true,
      config: {
        ...DEFAULT_MONETIZATION_CONFIG,
        ...data,
        freeBenefits: Array.isArray(data.freeBenefits)
          ? data.freeBenefits.slice(0, 10)
          : DEFAULT_MONETIZATION_CONFIG.freeBenefits,
        premiumBenefits: Array.isArray(data.premiumBenefits)
          ? data.premiumBenefits.slice(0, 10)
          : DEFAULT_MONETIZATION_CONFIG.premiumBenefits,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMonetizationConfig(
  nextConfig: Omit<MonetizationConfig, 'updatedAt' | 'updatedBy'>,
  adminUid: string
): Promise<MonetizationConfig> {
  const path = 'config/monetization';
  const sanitizeBenefits = (items: string[]) =>
    items
      .map((s) => s.trim().slice(0, 140))
      .filter((s) => s.length > 0)
      .slice(0, 10);

  const payload = {
    paymentMode: (nextConfig.paymentMode === 'live' ? 'live' : 'test') as 'test' | 'live',
    paymentsEnabled: Boolean(nextConfig.paymentsEnabled),
    currency: 'INR' as const,
    monthlyPriceInr: Math.max(1, Math.min(100000, Math.round(Number(nextConfig.monthlyPriceInr) || 49))),
    yearlyPriceInr: Math.max(1, Math.min(1000000, Math.round(Number(nextConfig.yearlyPriceInr) || 499))),
    freeDailyVoiceLimit: Math.max(
      1,
      Math.min(10000, Math.round(Number(nextConfig.freeDailyVoiceLimit) || 10))
    ),
    premiumDailyVoiceLimit: Math.max(
      1,
      Math.min(10000, Math.round(Number(nextConfig.premiumDailyVoiceLimit) || 60))
    ),
    freeBenefits: sanitizeBenefits(nextConfig.freeBenefits),
    premiumBenefits: sanitizeBenefits(nextConfig.premiumBenefits),
    referralProgramEnabled: Boolean(nextConfig.referralProgramEnabled),
    referralRewardMonthlyInr: Math.max(
      0,
      Math.min(50000, Math.round(Number(nextConfig.referralRewardMonthlyInr) || 0))
    ),
    referralRewardYearlyInr: Math.max(
      0,
      Math.min(50000, Math.round(Number(nextConfig.referralRewardYearlyInr) || 0))
    ),
    minWithdrawalInr: Math.max(1, Math.min(100000, Math.round(Number(nextConfig.minWithdrawalInr) || 200))),
    updatedAt: serverTimestamp(),
    updatedBy: adminUid.slice(0, 128),
  };

  try {
    await setDoc(doc(db, 'config', 'monetization'), payload);
    return {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function lookupReferralCode(rawCode: string): Promise<ReferralCodeLookup | null> {
  const code = sanitizeReferralCode(rawCode);
  if (!isValidReferralCodeFormat(code)) {
    return null;
  }
  const path = `referralCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'referralCodes', code));
    if (!snap.exists()) return null;
    return snap.data() as ReferralCodeLookup;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserAccount(
  firebaseUser: User,
  pendingReferralCode?: string | null
): Promise<UserAccount> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const displayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'KUTTAPPI User')
    .trim()
    .slice(0, 80);
  const email = (firebaseUser.email || '').trim().slice(0, 120);
  const photoURL = (firebaseUser.photoURL || '').trim().slice(0, 300);

  let existingAccount: UserAccount | null = null;
  try {
    const existingSnap = await getDoc(doc(db, 'users', uid));
    if (existingSnap.exists()) {
      existingAccount = existingSnap.data() as UserAccount;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingAccount) {
    // Sync displayName / photoURL only if changed to avoid redundant writes
    if (existingAccount.displayName !== displayName || existingAccount.photoURL !== photoURL) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
        existingAccount = { ...existingAccount, displayName, photoURL };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    }

    // Make sure user's own referral code lookup exists
    const codeDocRef = doc(db, 'referralCodes', existingAccount.referralCode);
    try {
      const codeSnap = await getDoc(codeDocRef);
      if (!codeSnap.exists()) {
        await setDoc(codeDocRef, {
          code: existingAccount.referralCode,
          ownerUid: uid,
          ownerDisplayName: displayName.slice(0, 60),
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking if code already exists under another owner
    }

    return existingAccount;
  }

  // Create new account with anti-self-referral & anti-duplicate attribution
  let referralCode = generateUniqueReferralCode(uid);
  try {
    const codeCheck = await getDoc(doc(db, 'referralCodes', referralCode));
    if (codeCheck.exists() && (codeCheck.data() as ReferralCodeLookup).ownerUid !== uid) {
      referralCode = `KUTT${Math.random().toString(36).slice(2, 8).toUpperCase()}`.slice(0, 10);
    }
  } catch {
    // Proceed with generated code
  }

  let validReferrer: ReferralCodeLookup | null = null;
  if (pendingReferralCode) {
    const cleaned = sanitizeReferralCode(pendingReferralCode);
    if (cleaned && cleaned !== referralCode && isValidReferralCodeFormat(cleaned)) {
      const lookup = await lookupReferralCode(cleaned);
      if (lookup && lookup.ownerUid !== uid) {
        validReferrer = lookup;
      }
    }
  }

  const isBootstrappedAdmin =
    email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
    firebaseUser.emailVerified === true;

  const newAccountPayload = {
    uid,
    displayName,
    email,
    photoURL,
    role: (isBootstrappedAdmin ? 'admin' : 'user') as 'user' | 'admin',
    referralCode,
    referredByCode: validReferrer ? validReferrer.code : '',
    referredByUid: validReferrer ? validReferrer.ownerUid : '',
    plan: 'free' as MembershipPlan,
    billingCycle: 'none' as BillingCycle,
    subscriptionStatus: 'none' as SubscriptionStatus,
    subscriptionStartedAt: '',
    subscriptionRenewsAt: '',
    availableRewardBalanceInr: 0,
    pendingRewardBalanceInr: 0,
    totalEarnedInr: 0,
    totalInvitations: 0,
    successfulRegistrations: 0,
    paidReferrals: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), newAccountPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  // Register user's public PII-free referral code lookup
  const ownCodePath = `referralCodes/${referralCode}`;
  try {
    await setDoc(doc(db, 'referralCodes', referralCode), {
      code: referralCode,
      ownerUid: uid,
      ownerDisplayName: displayName.slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ownCodePath);
  }

  // Record anti-duplicate referral attribution (keyed strictly by referredUid)
  if (validReferrer) {
    const referralPath = `referrals/${uid}`;
    try {
      await setDoc(doc(db, 'referrals', uid), {
        referredUid: uid,
        referredName: displayName,
        referrerUid: validReferrer.ownerUid,
        referralCode: validReferrer.code,
        status: 'registered',
        rewardAmountInr: 0,
        paymentOrderId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, referralPath);
    }
  }

  return {
    ...newAccountPayload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function applyReferralCodeOnce(
  account: UserAccount,
  rawCode: string
): Promise<{ ok: boolean; message: string; updatedAccount?: UserAccount }> {
  if (account.referredByCode || account.referredByUid) {
    return {
      ok: false,
      message: 'A referral code has already been applied to your account (duplicate referrals are blocked).',
    };
  }

  const code = sanitizeReferralCode(rawCode);
  if (!isValidReferralCodeFormat(code)) {
    return {
      ok: false,
      message: 'Please enter a valid referral code (6–16 letters/numbers).',
    };
  }

  if (code === account.referralCode) {
    return {
      ok: false,
      message: 'Self-referrals are not allowed. Share your code with friends instead.',
    };
  }

  const lookup = await lookupReferralCode(code);
  if (!lookup) {
    return { ok: false, message: 'Referral code not found. Please check the code and try again.' };
  }

  if (lookup.ownerUid === account.uid) {
    return {
      ok: false,
      message: 'Self-referrals are not allowed.',
    };
  }

  // Verify no existing referral record already exists for this user
  const referralRef = doc(db, 'referrals', account.uid);
  const existingRefSnap = await getDoc(referralRef);
  if (existingRefSnap.exists()) {
    return {
      ok: false,
      message: 'This account is already linked to a referrer.',
    };
  }

  try {
    await updateDoc(doc(db, 'users', account.uid), {
      referredByCode: lookup.code,
      referredByUid: lookup.ownerUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${account.uid}`);
  }

  try {
    await setDoc(referralRef, {
      referredUid: account.uid,
      referredName: account.displayName.slice(0, 80),
      referrerUid: lookup.ownerUid,
      referralCode: lookup.code,
      status: 'registered',
      rewardAmountInr: 0,
      paymentOrderId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `referrals/${account.uid}`);
  }

  return {
    ok: true,
    message: `Referral code ${lookup.code} linked to ${lookup.ownerDisplayName}. Rewards are credited only after your first verified Premium payment.`,
    updatedAccount: {
      ...account,
      referredByCode: lookup.code,
      referredByUid: lookup.ownerUid,
    },
  };
}

export async function recordInviteShare(account: UserAccount): Promise<number> {
  const nextCount = (account.totalInvitations || 0) + 1;
  const path = `users/${account.uid}`;
  try {
    await updateDoc(doc(db, 'users', account.uid), {
      totalInvitations: nextCount,
      updatedAt: serverTimestamp(),
    });
    return nextCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserReferralDashboardData(uid: string): Promise<{
  referrals: ReferralRecord[];
  transactions: RewardTransaction[];
  withdrawals: WithdrawalRequest[];
}> {
  const referralsPath = 'referrals';
  const txPath = 'rewardTransactions';
  const withdrawalsPath = 'withdrawalRequests';

  let referrals: ReferralRecord[] = [];
  let transactions: RewardTransaction[] = [];
  let withdrawals: WithdrawalRequest[] = [];

  try {
    const q = query(collection(db, referralsPath), where('referrerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    referrals = snap.docs.map((d) => d.data() as ReferralRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, referralsPath);
  }

  try {
    const q = query(collection(db, txPath), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    transactions = snap.docs.map((d) => d.data() as RewardTransaction);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, txPath);
  }

  try {
    const q = query(collection(db, withdrawalsPath), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    withdrawals = snap.docs.map((d) => d.data() as WithdrawalRequest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, withdrawalsPath);
  }

  return { referrals, transactions, withdrawals };
}

export async function submitWithdrawalRequest(
  account: UserAccount,
  config: MonetizationConfig,
  amountInr: number,
  upiId: string
): Promise<WithdrawalRequest> {
  const cleanUpi = upiId.trim().slice(0, 100);
  const roundedAmount = Math.round(amountInr);

  if (!config.referralProgramEnabled) {
    throw new Error('Referral rewards and withdrawals are currently disabled by the administrator.');
  }
  if (!isValidUpiId(cleanUpi)) {
    throw new Error('Please enter a valid Indian UPI ID (for example, name@upi).');
  }
  if (roundedAmount < config.minWithdrawalInr) {
    throw new Error(`Minimum withdrawal amount is ₹${config.minWithdrawalInr}.`);
  }
  if (roundedAmount > account.availableRewardBalanceInr) {
    throw new Error('Requested amount exceeds your available verified reward balance.');
  }

  const requestId = buildSafeId('wdr');
  const path = `withdrawalRequests/${requestId}`;
  const payload = {
    requestId,
    userId: account.uid,
    userName: account.displayName.slice(0, 80),
    amountInr: roundedAmount,
    upiId: cleanUpi,
    status: 'pending' as WithdrawalStatus,
    adminNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'withdrawalRequests', requestId), payload);
    return { ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ==========================================
// Admin Dashboard Data & Management Helpers
// ==========================================

export async function fetchAdminDashboardData(): Promise<{
  users: UserAccount[];
  referrals: ReferralRecord[];
  orders: PaymentOrder[];
  withdrawals: WithdrawalRequest[];
  transactions: RewardTransaction[];
}> {
  const readBounded = async <T,>(colName: string, maxRows = 100): Promise<T[]> => {
    try {
      const q = query(collection(db, colName), orderBy('createdAt', 'desc'), limit(maxRows));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as T);
    } catch {
      // Fallback without orderBy in case index/field is missing on empty collection
      try {
        const q = query(collection(db, colName), limit(maxRows));
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data() as T);
      } catch (innerError) {
        handleFirestoreError(innerError, OperationType.LIST, colName);
      }
    }
  };

  const [users, referrals, orders, withdrawals, transactions] = await Promise.all([
    readBounded<UserAccount>('users', 100),
    readBounded<ReferralRecord>('referrals', 100),
    readBounded<PaymentOrder>('paymentOrders', 100),
    readBounded<WithdrawalRequest>('withdrawalRequests', 100),
    readBounded<RewardTransaction>('rewardTransactions', 100),
  ]);

  return { users, referrals, orders, withdrawals, transactions };
}

export async function adminReviewWithdrawal(
  request: WithdrawalRequest,
  targetUser: UserAccount | undefined,
  nextStatus: 'approved' | 'paid' | 'rejected',
  adminNote: string
): Promise<void> {
  const cleanNote = adminNote.trim().slice(0, 200);
  const reqPath = `withdrawalRequests/${request.requestId}`;

  try {
    await updateDoc(doc(db, 'withdrawalRequests', request.requestId), {
      status: nextStatus,
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }

  if (nextStatus === 'paid' && targetUser) {
    const newBalance = Math.max(0, targetUser.availableRewardBalanceInr - request.amountInr);
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        availableRewardBalanceInr: newBalance,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
    }

    const txId = buildSafeId('tx');
    try {
      await setDoc(doc(db, 'rewardTransactions', txId), {
        txId,
        userId: targetUser.uid,
        type: 'withdrawal_paid',
        amountInr: request.amountInr,
        status: 'completed',
        relatedReferralId: request.requestId,
        note: cleanNote || `Withdrawal paid to ${request.upiId}`,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `rewardTransactions/${txId}`);
    }
  }
}

export async function adminRejectReferral(referral: ReferralRecord): Promise<void> {
  const path = `referrals/${referral.referredUid}`;
  try {
    await updateDoc(doc(db, 'referrals', referral.referredUid), {
      status: 'rejected',
      rewardAmountInr: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function formatFirestoreDate(val: unknown): string {
  if (!val) return '—';
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime())
      ? val
      : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  const maybeTs = val as { toDate?: () => Date; seconds?: number };
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof maybeTs.seconds === 'number') {
    return new Date(maybeTs.seconds * 1000).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return '—';
}

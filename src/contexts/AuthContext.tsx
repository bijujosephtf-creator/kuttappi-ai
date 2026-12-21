import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_MONETIZATION_CONFIG,
  type MonetizationConfig,
  type PaymentGatewayStatus,
  type UserAccount,
} from '../types/monetization';
import {
  ensureUserAccount,
  fetchPaymentGatewayStatus,
  getMonetizationConfig,
  isValidReferralCodeFormat,
  sanitizeReferralCode,
} from '../services/monetizationService';

const PENDING_REF_KEY = 'kuttappi_pending_referral_code';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  isAdmin: boolean;
  signingIn: boolean;
  authError: string | null;
  pendingReferralCode: string | null;
  monetizationConfig: MonetizationConfig;
  configLoadedFromDb: boolean;
  paymentGatewayStatus: PaymentGatewayStatus;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshUserAccount: () => Promise<void>;
  refreshMonetizationConfig: () => Promise<void>;
  setUserAccount: (updater: UserAccount | ((prev: UserAccount | null) => UserAccount | null)) => void;
  setMonetizationConfig: (config: MonetizationConfig) => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function captureReferralCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam) {
      const cleaned = sanitizeReferralCode(refParam);
      if (isValidReferralCodeFormat(cleaned)) {
        window.sessionStorage.setItem(PENDING_REF_KEY, cleaned);
        return cleaned;
      }
    }
    const saved = window.sessionStorage.getItem(PENDING_REF_KEY);
    return saved && isValidReferralCodeFormat(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingReferralCode, setPendingReferralCode] = useState<string | null>(() =>
    captureReferralCodeFromUrl()
  );
  const [monetizationConfig, setMonetizationConfig] = useState<MonetizationConfig>(
    DEFAULT_MONETIZATION_CONFIG
  );
  const [configLoadedFromDb, setConfigLoadedFromDb] = useState(false);
  const [paymentGatewayStatus, setPaymentGatewayStatus] = useState<PaymentGatewayStatus>({
    mode: 'test',
    gateway: 'razorpay',
    gatewayConfigured: false,
    supportedMethods: ['UPI', 'Cards', 'Netbanking'],
    publicKeyId: null,
  });

  const refreshMonetizationConfig = useCallback(async () => {
    try {
      const [{ config, isSavedInDb }, gateway] = await Promise.all([
        getMonetizationConfig(),
        fetchPaymentGatewayStatus(),
      ]);
      setMonetizationConfig(config);
      setConfigLoadedFromDb(isSavedInDb);
      setPaymentGatewayStatus(gateway);
    } catch {
      // Keep safe Phase 1 defaults if offline
    }
  }, []);

  useEffect(() => {
    void refreshMonetizationConfig();
  }, [refreshMonetizationConfig]);

  const syncAccount = useCallback(
    async (user: User) => {
      try {
        const account = await ensureUserAccount(user, pendingReferralCode);
        setUserAccount(account);
        if (pendingReferralCode && account.referredByCode) {
          try {
            window.sessionStorage.removeItem(PENDING_REF_KEY);
          } catch {
            // ignore
          }
          setPendingReferralCode(null);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load your account profile.';
        setAuthError(msg);
      }
    },
    [pendingReferralCode]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void syncAccount(user);
      } else {
        setUserAccount(null);
      }
    });
    return unsub;
  }, [syncAccount]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing login.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Please allow popups in your browser to sign in with Google.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Could not complete Google sign-in. Please try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setUserAccount(null);
  }, []);

  const refreshUserAccount = useCallback(async () => {
    if (firebaseUser) {
      await syncAccount(firebaseUser);
    }
  }, [firebaseUser, syncAccount]);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    const isVerifiedBootstrapped =
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified === true;
    return isVerifiedBootstrapped || userAccount?.role === 'admin';
  }, [firebaseUser, userAccount]);

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      userAccount,
      isAdmin,
      signingIn,
      authError,
      pendingReferralCode,
      monetizationConfig,
      configLoadedFromDb,
      paymentGatewayStatus,
      signInWithGoogle,
      signOutUser,
      refreshUserAccount,
      refreshMonetizationConfig,
      setUserAccount,
      setMonetizationConfig,
      clearAuthError: () => setAuthError(null),
    }),
    [
      authReady,
      firebaseUser,
      userAccount,
      isAdmin,
      signingIn,
      authError,
      pendingReferralCode,
      monetizationConfig,
      configLoadedFromDb,
      paymentGatewayStatus,
      signInWithGoogle,
      signOutUser,
      refreshUserAccount,
      refreshMonetizationConfig,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

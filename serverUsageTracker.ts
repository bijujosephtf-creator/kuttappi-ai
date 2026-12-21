import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type http from 'http';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const FREE_DAILY_LIMIT_MESSAGE =
  'ഇന്നത്തെ സൗജന്യ ഉപയോഗ സമയം കഴിഞ്ഞു. കൂടുതൽ സമയം കുട്ടാപ്പിയോട് സംസാരിക്കാൻ Premium അംഗത്വം തിരഞ്ഞെടുക്കാം. നാളെ വീണ്ടും 10 മിനിറ്റ് സൗജന്യമായി ഉപയോഗിക്കാം.';

export const PREMIUM_DAILY_LIMIT_MESSAGE =
  'ഇന്നത്തെ 60 മിനിറ്റ് Premium ഉപയോഗ സമയം കഴിഞ്ഞു. നാളെ വീണ്ടും കുട്ടാപ്പിയോട് സംസാരിക്കാം.';

export interface UsageSnapshot {
  plan: 'free' | 'premium';
  limitMinutes: number;
  limitSeconds: number;
  usedSeconds: number;
  remainingSeconds: number;
  isLimitReached: boolean;
  dateKey: string;
  resetsAtLabel: string;
  limitMessage: string;
}

export interface CallerIdentity {
  uid: string | null;
  plan: 'free' | 'premium';
  deviceId: string;
  trackingKeys: string[];
}

interface StoredUsageLedger {
  days: Record<string, Record<string, number>>;
}

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

const DATA_DIR = path.resolve(__dirname, '.data');
const LEDGER_PATH = path.resolve(DATA_DIR, 'daily-usage.json');
const COOKIE_NAME = 'kuttappi_did';
const UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

// Ephemeral fallback if USAGE_SIGNING_SECRET is unset (never hardcoded)
const SIGNING_SECRET =
  (process.env.USAGE_SIGNING_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

let firebaseConfigCache: FirebaseAppletConfig | null = null;
function loadFirebaseConfig(): FirebaseAppletConfig {
  if (firebaseConfigCache) return firebaseConfigCache;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    firebaseConfigCache = JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    firebaseConfigCache = {};
  }
  return firebaseConfigCache;
}

// Cached admin-configured limits from public Firestore config/monetization
let cachedLimits = {
  freeMinutes: 10,
  premiumMinutes: 60,
  fetchedAt: 0,
};

async function getActiveDailyLimits(): Promise<{ freeMinutes: number; premiumMinutes: number }> {
  const now = Date.now();
  if (now - cachedLimits.fetchedAt < 20_000) {
    return {
      freeMinutes: cachedLimits.freeMinutes,
      premiumMinutes: cachedLimits.premiumMinutes,
    };
  }

  const { projectId, firestoreDatabaseId } = loadFirebaseConfig();
  if (!projectId || !firestoreDatabaseId) {
    cachedLimits.fetchedAt = now;
    return { freeMinutes: 10, premiumMinutes: 60 };
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/config/monetization`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (res.ok) {
      const json = (await res.json()) as {
        fields?: Record<string, { integerValue?: string; doubleValue?: number }>;
      };
      const freeRaw =
        Number(json.fields?.freeDailyVoiceLimit?.integerValue ?? json.fields?.freeDailyVoiceLimit?.doubleValue);
      const premRaw = Number(
        json.fields?.premiumDailyVoiceLimit?.integerValue ?? json.fields?.premiumDailyVoiceLimit?.doubleValue
      );

      if (Number.isFinite(freeRaw) && freeRaw >= 1 && freeRaw <= 1440) {
        cachedLimits.freeMinutes = Math.round(freeRaw);
      }
      if (Number.isFinite(premRaw) && premRaw >= 1 && premRaw <= 1440) {
        cachedLimits.premiumMinutes = Math.round(premRaw);
      }
    }
  } catch {
    // Keep last valid / default limits (10 min free, 60 min premium)
  }

  cachedLimits.fetchedAt = now;
  return {
    freeMinutes: cachedLimits.freeMinutes,
    premiumMinutes: cachedLimits.premiumMinutes,
  };
}

// Persistent backend daily ledger (survives page refreshes, new sessions, and server restarts)
let ledger: StoredUsageLedger = { days: {} };
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function loadLedgerFromDisk(): void {
  try {
    if (!LEDGER_PATH.startsWith(DATA_DIR + path.sep)) return;
    if (fs.existsSync(LEDGER_PATH)) {
      const raw = fs.readFileSync(LEDGER_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoredUsageLedger>;
      if (parsed && typeof parsed.days === 'object' && parsed.days !== null) {
        ledger = { days: parsed.days };
      }
    }
  } catch {
    ledger = { days: {} };
  }
}

function pruneOldDays(todayKey: string): void {
  const keys = Object.keys(ledger.days).sort();
  if (keys.length <= 7) return;
  for (const k of keys.slice(0, keys.length - 7)) {
    if (k !== todayKey) {
      delete ledger.days[k];
    }
  }
}

function scheduleLedgerSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!LEDGER_PATH.startsWith(DATA_DIR + path.sep)) return;
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmpPath = `${LEDGER_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(ledger), 'utf8');
      fs.renameSync(tmpPath, LEDGER_PATH);
    } catch (err) {
      console.error('[UsageTracker] Failed to persist daily usage ledger:', err);
    }
  }, 600);
}

loadLedgerFromDisk();

export function getIstDateKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function signDeviceId(deviceId: string): string {
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(deviceId)
    .digest('hex')
    .slice(0, 32);
  return `${deviceId}.${sig}`;
}

function verifySignedDeviceCookie(rawValue: string | undefined): string | null {
  if (!rawValue) return null;
  const parts = rawValue.split('.');
  if (parts.length !== 2) return null;
  const [deviceId, providedSig] = parts;
  if (!/^[a-f0-9]{16,40}$/.test(deviceId) || !/^[a-f0-9]{32}$/.test(providedSig)) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(deviceId)
    .digest('hex')
    .slice(0, 32);
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return deviceId;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const pair of cookieHeader.split(';')) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function extractClientIpHash(req: http.IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.socket.remoteAddress || 'unknown';
  const normalizedIp = (rawIp || 'unknown').trim().replace(/^::ffff:/, '');
  return crypto
    .createHash('sha256')
    .update(`${normalizedIp}|kuttappi-daily-limit`)
    .digest('hex')
    .slice(0, 24);
}

// Verify Firebase ID token & fetch tamper-proof membership tier directly from Firestore REST API
const verifiedUserCache = new Map<
  string,
  { uid: string; plan: 'free' | 'premium'; expiresAt: number }
>();

async function verifyFirebaseUserPlan(
  idToken: string | null
): Promise<{ uid: string; plan: 'free' | 'premium' } | null> {
  if (!idToken || idToken.length < 40 || idToken.length > 4096) return null;

  const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex').slice(0, 24);
  const cached = verifiedUserCache.get(tokenHash);
  if (cached && cached.expiresAt > Date.now()) {
    return { uid: cached.uid, plan: cached.plan };
  }

  // Extract claimed uid from JWT payload solely to construct the Firestore self-read URL;
  // Firestore REST API itself verifies the JWT signature, expiry, audience, and security rules.
  const segments = idToken.split('.');
  if (segments.length !== 3) return null;
  let claimedUid = '';
  try {
    const payloadJson = Buffer.from(segments[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as { user_id?: string; sub?: string };
    claimedUid = (payload.user_id || payload.sub || '').trim();
  } catch {
    return null;
  }

  if (!UID_REGEX.test(claimedUid)) return null;

  const { projectId, firestoreDatabaseId } = loadFirebaseConfig();
  if (!projectId || !firestoreDatabaseId) return null;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(
      claimedUid
    )}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(3500),
    });

    if (res.status === 404) {
      // Valid signed-in Firebase user whose profile doc hasn't finished creating yet -> Free plan
      verifiedUserCache.set(tokenHash, {
        uid: claimedUid,
        plan: 'free',
        expiresAt: Date.now() + 20_000,
      });
      return { uid: claimedUid, plan: 'free' };
    }

    if (!res.ok) {
      return null;
    }

    const docJson = (await res.json()) as {
      fields?: {
        plan?: { stringValue?: string };
        subscriptionStatus?: { stringValue?: string };
      };
    };

    const planVal = docJson.fields?.plan?.stringValue;
    const statusVal = docJson.fields?.subscriptionStatus?.stringValue;
    const verifiedPlan: 'free' | 'premium' =
      planVal === 'premium' && statusVal === 'active' ? 'premium' : 'free';

    verifiedUserCache.set(tokenHash, {
      uid: claimedUid,
      plan: verifiedPlan,
      expiresAt: Date.now() + 30_000,
    });
    return { uid: claimedUid, plan: verifiedPlan };
  } catch {
    return null;
  }
}

export async function resolveCallerIdentity(
  req: http.IncomingMessage,
  res?: Response,
  explicitToken?: string | null
): Promise<CallerIdentity> {
  const cookies = parseCookies(req.headers.cookie);
  let deviceId = verifySignedDeviceCookie(cookies[COOKIE_NAME]);

  if (!deviceId) {
    deviceId = crypto.randomBytes(12).toString('hex');
    if (res) {
      const signed = signDeviceId(deviceId);
      const isHttps =
        req.headers['x-forwarded-proto'] === 'https' ||
        process.env.NODE_ENV === 'production';
      const cookieAttrs = [
        `${COOKIE_NAME}=${encodeURIComponent(signed)}`,
        'Path=/',
        'Max-Age=31536000',
        'HttpOnly',
        isHttps ? 'Secure; SameSite=None; Partitioned' : 'SameSite=Lax',
      ].join('; ');
      res.append('Set-Cookie', cookieAttrs);
    }
  }

  let bearerToken: string | null = explicitToken || null;
  if (!bearerToken) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      bearerToken = authHeader.slice(7).trim();
    }
  }

  const verifiedUser = await verifyFirebaseUserPlan(bearerToken);
  const ipHash = extractClientIpHash(req);

  const trackingKeys: string[] = [];
  if (verifiedUser) {
    trackingKeys.push(`uid:${verifiedUser.uid}`);
    trackingKeys.push(`did:${deviceId}`);
    // Free signed-in users also bind IP hash so creating repeated free accounts cannot bypass 10 min/day
    if (verifiedUser.plan === 'free') {
      trackingKeys.push(`ip:${ipHash}`);
    }
  } else {
    trackingKeys.push(`did:${deviceId}`);
    trackingKeys.push(`ip:${ipHash}`);
  }

  return {
    uid: verifiedUser?.uid || null,
    plan: verifiedUser?.plan || 'free',
    deviceId,
    trackingKeys,
  };
}

export async function getUsageSnapshot(identity: CallerIdentity): Promise<UsageSnapshot> {
  const dateKey = getIstDateKey();
  pruneOldDays(dateKey);
  const dayBucket = ledger.days[dateKey] || {};
  const { freeMinutes, premiumMinutes } = await getActiveDailyLimits();

  const limitMinutes = identity.plan === 'premium' ? premiumMinutes : freeMinutes;
  const limitSeconds = limitMinutes * 60;

  let usedSeconds = 0;
  for (const key of identity.trackingKeys) {
    const val = dayBucket[key] || 0;
    if (val > usedSeconds) {
      usedSeconds = val;
    }
  }

  const clampedUsed = Math.min(limitSeconds, Math.max(0, Math.round(usedSeconds)));
  const remainingSeconds = Math.max(0, limitSeconds - clampedUsed);
  const isLimitReached = clampedUsed >= limitSeconds;

  const limitMessage =
    identity.plan === 'premium'
      ? `ഇന്നത്തെ ${limitMinutes} മിനിറ്റ് Premium ഉപയോഗ സമയം കഴിഞ്ഞു. നാളെ വീണ്ടും കുട്ടാപ്പിയോട് സംസാരിക്കാം.`
      : limitMinutes === 10
        ? FREE_DAILY_LIMIT_MESSAGE
        : `ഇന്നത്തെ സൗജന്യ ഉപയോഗ സമയം കഴിഞ്ഞു. കൂടുതൽ സമയം കുട്ടാപ്പിയോട് സംസാരിക്കാൻ Premium അംഗത്വം തിരഞ്ഞെടുക്കാം. നാളെ വീണ്ടും ${limitMinutes} മിനിറ്റ് സൗജന്യമായി ഉപയോഗിക്കാം.`;

  return {
    plan: identity.plan,
    limitMinutes,
    limitSeconds,
    usedSeconds: clampedUsed,
    remainingSeconds,
    isLimitReached,
    dateKey,
    resetsAtLabel: 'Resets daily at 12:00 AM IST',
    limitMessage,
  };
}

export async function recordUsageSeconds(
  identity: CallerIdentity,
  deltaSeconds: number
): Promise<UsageSnapshot> {
  const safeDelta = Math.max(0, Math.min(600, Math.round(deltaSeconds)));
  const dateKey = getIstDateKey();
  if (!ledger.days[dateKey]) {
    ledger.days[dateKey] = {};
  }
  const dayBucket = ledger.days[dateKey];

  let currentMax = 0;
  for (const key of identity.trackingKeys) {
    const val = dayBucket[key] || 0;
    if (val > currentMax) currentMax = val;
  }

  const nextUsed = currentMax + safeDelta;
  for (const key of identity.trackingKeys) {
    dayBucket[key] = Math.max(dayBucket[key] || 0, nextUsed);
  }

  scheduleLedgerSave();
  return getUsageSnapshot(identity);
}

export function extractBearerFromReq(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

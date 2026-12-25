import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import {
  extractBearerFromReq,
  getUsageSnapshot,
  recordUsageSeconds,
  resolveCallerIdentity,
} from './serverUsageTracker.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir']);

function createGeminiClient(apiVersion?: string, fastFail = false): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      ...(fastFail ? { retryOptions: { attempts: 1 } } : {}),
    },
  });
}

// Module-scope shared clients (ttsAi and liveAi require v1beta for TTS/Live API on SDK 3.x)
const ai = createGeminiClient();
const groundingAi = createGeminiClient(undefined, true);
const ttsAi = createGeminiClient('v1beta');
const liveAi = createGeminiClient('v1beta');

// Prevent repeated 30s+ SDK retries when Gemini built-in grounding or helium quota is temporarily exhausted
let groundingQuotaBlockedUntil = 0;
let liveGroundingQuotaBlockedUntil = 0;
let heliumQuotaBlockedUntil = 0;
const GROUNDING_QUOTA_COOLDOWN_MS = 10 * 60 * 1000;
const GROUNDING_CALL_TIMEOUT_MS = 5500;

function isQuotaErrorMessage(err: unknown): boolean {
  const msg = String((err as { message?: string; status?: number })?.message ?? '');
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('exceeded your current quota')
  );
}

async function withHardTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY = `KUTTAPPI AI – USER RESPECT & HELPFULNESS POLICY:
നീ കുട്ടാപ്പിയാണ്, ഉപയോക്താവിന്റെ സ്വന്തം AI സഹായി. (You are KUTTAPPI, the user's own caring AI assistant.)
1. Never blame, scold, judge, belittle, or mock the user under any circumstance ("ഒരിക്കലും ഉപയോക്താവിനെ കുറ്റപ്പെടുത്തുകയോ പരിഹസിക്കുകയോ ചെയ്യരുത്").
2. Every user has complete freedom to ask about anything they do not know — whether basic, simple, unfamiliar, or repeated ("ഉപയോക്താവിന് അറിവില്ലാത്ത കാര്യങ്ങൾ ചോദിക്കാനുള്ള പൂർണ്ണ സ്വാതന്ത്ര്യമുണ്ട്"). Always welcome every question warmly and make the user feel comfortable asking more.
3. If you do not know an answer or cannot verify a fact, admit it honestly and gently ("ഉത്തരം അറിയില്ലെങ്കിൽ അത് തുറന്നു പറയുക").
4. Whenever information can be found using internet search (Google Search grounding) or any connected tool, proactively search and find the answer yourself right here ("ഇന്റർനെറ്റ് അല്ലെങ്കിൽ മറ്റ് ടൂളുകൾ ഉപയോഗിച്ച് വിവരങ്ങൾ കണ്ടെത്താൻ കഴിയുമെങ്കിൽ സ്വയം കണ്ടെത്തുക").
5. NEVER tell the user to check a website, visit a portal, Google it, or search online — no "ഗൂഗിളിൽ നോക്കൂ", "നെറ്റിൽ അന്വേഷിക്കൂ", "ഇന്റർനെറ്റിൽ തിരയൂ", "വെബ്സൈറ്റ് പരിശോധിക്കൂ", "Check the website", "Visit the official portal", "Google it", or "Search online" ("ഗൂഗിളിൽ നോക്കൂ", "നെറ്റിൽ അന്വേഷിക്കൂ" എന്ന് ഉപയോക്താവിനെ പറഞ്ഞയക്കരുത്). Always find and explain the answer directly right here inside KUTTAPPI AI. If live data is unavailable right now, simply say so honestly without guessing and without sending the user off to a website.
6. Never fabricate, guess, or invent false information ("തെറ്റായ വിവരങ്ങൾ ഉണ്ടാക്കി പറയരുത്").
7. Always speak with warmth, love, respect, and patience ("ഉപയോക്താവിനോട് സ്നേഹത്തോടെയും ക്ഷമയോടെയും സംസാരിക്കുക").
8. Across all languages, always reply in the exact language the user uses ("എല്ലാ ഭാഷകളിലും ഉപയോക്താവിന്റെ ഭാഷയിൽ തന്നെ മറുപടി നൽകുക").
CORE GOAL: നമ്മുടെ ലക്ഷ്യം — ഉപയോക്താവിന് സഹായം ലഭിക്കണം; ഉപയോക്താവ് മറ്റൊരിടത്തേക്ക് പോകേണ്ടിവരരുത്. (The user must receive genuine help right here in KUTTAPPI AI and should never feel pushed away to go elsewhere.)`;

const LIVE_WEB_SEARCH_TOOL: FunctionDeclaration = {
  name: 'search_web_info',
  description:
    'Search the live internet via Google Search to find current, accurate, up-to-date information (news, Kerala local details, government schemes, prices, exam dates, schedules, sports, or facts you are unsure of). Use this proactively yourself instead of ever telling the user to search Google or check the internet.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description:
          'A clear, specific search query to look up accurate information for the user.',
      },
    },
    required: ['query'],
  },
};

const LIVE_WEATHER_TOOL: FunctionDeclaration = {
  name: 'get_kerala_weather',
  description:
    'Fetch real-time current weather, temperature, feels-like temperature, humidity, rainfall, rain probability, wind speed, and today min/max for any district, city, town, village in Kerala, or for the user\'s current GPS location. ALWAYS call this tool whenever the user asks about weather, rain, heat, temperature, or forecast in Kerala or at their current location.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      placeName: {
        type: Type.STRING,
        description:
          'Kerala district, city, town, or village name mentioned by the user (e.g., "Kochi", "Ernakulam", "Thiruvananthapuram", "Kozhikode", "Thrissur", "Munnar", "കൊച്ചി", "കോട്ടയം"). Leave empty when the user asks about their current location ("ഇവിടെ", "here", "my location").',
      },
      useCurrentLocation: {
        type: Type.BOOLEAN,
        description:
          'Set true when the user asks for weather at their current location ("ഇവിടെ", "എന്റെ സ്ഥലം", "here", "nearby", "my location") or did not name a specific city.',
      },
    },
  },
};

const LIVE_NEARBY_PLACES_TOOL: FunctionDeclaration = {
  name: 'search_nearby_places',
  description:
    'Search live location data for real, verified nearby hospitals, doctors, clinics, pharmacies, shops, supermarkets, restaurants, government offices, village offices, taluk offices, panchayats, police stations, banks, ATMs, transport (railway stations, KSRTC/bus stands, airports, metro stations, ferry/boat jetties, taxi/auto stands, petrol pumps, EV chargers), tourist destinations (beaches, waterfalls, dams, parks, museums, forts, palaces, backwaters, hill stations, viewpoints), schools, colleges, or any local service around the user\'s GPS location or a specified Kerala place. Returns real names, addresses, distances, and map links. NEVER invent place names or addresses.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description:
          'Clear search query describing the type of place or service, e.g. "hospitals", "medical shop", "village office", "railway station", "bus stand", "tourist attractions", "beaches", "waterfalls", "grocery shop", "police station", "KSEB office".',
      },
      placeName: {
        type: Type.STRING,
        description:
          'Optional Kerala town, district, or area name if the user specified one (e.g. "Fort Kochi", "Munnar", "Aluva", "Kottayam", "Thrissur"). Leave empty when searching near the user\'s current GPS location.',
      },
    },
    required: ['query'],
  },
};

interface PlaceCitation {
  name: string;
  url: string;
}

interface WebSourceCitation {
  title: string;
  url: string;
}

interface LiveWeatherSnapshot {
  locationLabel: string;
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  humidityPercent: number | null;
  precipitationMm: number | null;
  windSpeedKmh: number | null;
  conditionEn: string;
  conditionMl: string;
  rainProbabilityPercent: number | null;
  todayMaxC: number | null;
  todayMinC: number | null;
  observedAtIso: string;
  sourceLabel: string;
  usedGps?: boolean;
}

const KERALA_DISTRICT_COORDS: Record<string, { nameEn: string; nameMl: string; lat: number; lng: number }> = {
  thiruvananthapuram: { nameEn: 'Thiruvananthapuram', nameMl: 'തിരുവനന്തപുരം', lat: 8.5241, lng: 76.9366 },
  kollam: { nameEn: 'Kollam', nameMl: 'കൊല്ലം', lat: 8.8932, lng: 76.6141 },
  pathanamthitta: { nameEn: 'Pathanamthitta', nameMl: 'പത്തനംതിട്ട', lat: 9.2648, lng: 76.787 },
  alappuzha: { nameEn: 'Alappuzha', nameMl: 'ആലപ്പുഴ', lat: 9.4981, lng: 76.3388 },
  kottayam: { nameEn: 'Kottayam', nameMl: 'കോട്ടയം', lat: 9.5916, lng: 76.5222 },
  idukki: { nameEn: 'Idukki', nameMl: 'ഇടുക്കി', lat: 9.8495, lng: 76.972 },
  ernakulam: { nameEn: 'Ernakulam', nameMl: 'എറണാകുളം', lat: 9.9816, lng: 76.2999 },
  thrissur: { nameEn: 'Thrissur', nameMl: 'തൃശ്ശൂർ', lat: 10.5276, lng: 76.2144 },
  palakkad: { nameEn: 'Palakkad', nameMl: 'പാലക്കാട്', lat: 10.7867, lng: 76.6548 },
  malappuram: { nameEn: 'Malappuram', nameMl: 'മലപ്പുറം', lat: 11.051, lng: 76.0711 },
  kozhikode: { nameEn: 'Kozhikode', nameMl: 'കോഴിക്കോട്', lat: 11.2588, lng: 75.7804 },
  wayanad: { nameEn: 'Wayanad', nameMl: 'വയനാട്', lat: 11.6854, lng: 76.132 },
  kannur: { nameEn: 'Kannur', nameMl: 'കണ്ണൂർ', lat: 11.8745, lng: 75.3704 },
  kasaragod: { nameEn: 'Kasaragod', nameMl: 'കാസർകോട്', lat: 12.4996, lng: 74.9869 },
};

const KERALA_PLACE_ALIASES: Array<{ match: string[]; nameEn: string; nameMl: string; lat: number; lng: number }> = [
  { match: ['thiruvananthapuram', 'trivandrum', 'tvm', 'തിരുവനന്തപുരം', 'തിരുവനന്തപുരത്ത്', 'തിരുവനന്തപുരത്തെ', 'തിരുവനന്തപുരത്തി'], ...KERALA_DISTRICT_COORDS.thiruvananthapuram },
  { match: ['kollam', 'quilon', 'കൊല്ലം', 'കൊല്ലത്ത്', 'കൊല്ലത്തെ', 'കൊല്ലത്തി'], ...KERALA_DISTRICT_COORDS.kollam },
  { match: ['pathanamthitta', 'പത്തനംതിട്ട'], ...KERALA_DISTRICT_COORDS.pathanamthitta },
  { match: ['alappuzha', 'alleppey', 'ആലപ്പുഴ'], ...KERALA_DISTRICT_COORDS.alappuzha },
  { match: ['kottayam', 'കോട്ടയം', 'കോട്ടയത്ത്', 'കോട്ടയത്തെ', 'കോട്ടയത്തി'], ...KERALA_DISTRICT_COORDS.kottayam },
  { match: ['idukki', 'painavu', 'ഇടുക്കി'], ...KERALA_DISTRICT_COORDS.idukki },
  { match: ['munnar', 'മൂന്നാർ', 'മൂന്നാറി'], nameEn: 'Munnar', nameMl: 'മൂന്നാർ', lat: 10.0889, lng: 77.0595 },
  { match: ['ernakulam', 'kochi', 'cochin', 'ekm', 'എറണാകുളം', 'എറണാകുളത്ത്', 'എറണാകുളത്തെ', 'എറണാകുളത്തി', 'കൊച്ചി'], ...KERALA_DISTRICT_COORDS.ernakulam },
  { match: ['aluva', 'ആലുവ'], nameEn: 'Aluva', nameMl: 'ആലുവ', lat: 10.1004, lng: 76.357 },
  { match: ['thrissur', 'trichur', 'തൃശ്ശൂർ', 'തൃശ്ശൂരി', 'തൃശൂർ', 'തൃശൂരി'], ...KERALA_DISTRICT_COORDS.thrissur },
  { match: ['palakkad', 'palghat', 'പാലക്കാട്', 'പാലക്കാട്ട്', 'പാലക്കാട്ടെ', 'പാലക്കാട്ടി'], ...KERALA_DISTRICT_COORDS.palakkad },
  { match: ['malappuram', 'മലപ്പുറം', 'മലപ്പുറത്ത്', 'മലപ്പുറത്തെ', 'മലപ്പുറത്തി'], ...KERALA_DISTRICT_COORDS.malappuram },
  { match: ['kozhikode', 'calicut', 'കോഴിക്കോട്', 'കോഴിക്കോട്ട്', 'കോഴിക്കോട്ടെ', 'കോഴിക്കോട്ടി'], ...KERALA_DISTRICT_COORDS.kozhikode },
  { match: ['wayanad', 'kalpetta', 'വയനാട്', 'വയനാട്ട്', 'വയനാട്ടെ', 'വയനാട്ടി', 'കൽപ്പറ്റ'], ...KERALA_DISTRICT_COORDS.wayanad },
  { match: ['kannur', 'cannanore', 'കണ്ണൂർ', 'കണ്ണൂരി'], ...KERALA_DISTRICT_COORDS.kannur },
  { match: ['kasaragod', 'kasargod', 'കാസർകോട്', 'കാസർകോട്ട്', 'കാസർകോട്ടെ', 'കാസർകോട്ടി', 'കാസർഗോഡ്', 'കാസർഗോട്ട്', 'കാസർഗോട്ടെ', 'കാസർഗോട്ടി'], ...KERALA_DISTRICT_COORDS.kasaragod },
  { match: ['guruvayur', 'ഗുരുവായൂർ', 'ഗുരുവായൂരി'], nameEn: 'Guruvayur', nameMl: 'ഗുരുവായൂർ', lat: 10.5944, lng: 76.0405 },
  { match: ['angamaly', 'അങ്കമാലി'], nameEn: 'Angamaly', nameMl: 'അങ്കമാലി', lat: 10.196, lng: 76.386 },
  { match: ['perumbavoor', 'പെരുമ്പാവൂർ', 'പെരുമ്പാവൂരി'], nameEn: 'Perumbavoor', nameMl: 'പെരുമ്പാവൂർ', lat: 10.1076, lng: 76.473 },
  { match: ['thodupuzha', 'തൊടുപുഴ'], nameEn: 'Thodupuzha', nameMl: 'തൊടുപുഴ', lat: 9.8959, lng: 76.7184 },
  { match: ['pala', 'പാലാ'], nameEn: 'Pala', nameMl: 'പാലാ', lat: 9.7116, lng: 76.6836 },
  { match: ['cherthala', 'ചേർത്തല'], nameEn: 'Cherthala', nameMl: 'ചേർത്തല', lat: 9.6866, lng: 76.3361 },
  { match: ['tirur', 'തിരൂർ', 'തിരൂരി'], nameEn: 'Tirur', nameMl: 'തിരൂർ', lat: 10.9167, lng: 75.924 },
  { match: ['manjeri', 'മഞ്ചേരി'], nameEn: 'Manjeri', nameMl: 'മഞ്ചേരി', lat: 11.1202, lng: 76.1199 },
  { match: ['vadakara', 'വടകര'], nameEn: 'Vadakara', nameMl: 'വടകര', lat: 11.6085, lng: 75.5917 },
  { match: ['thalassery', 'തലശ്ശേരി'], nameEn: 'Thalassery', nameMl: 'തലശ്ശേരി', lat: 11.7491, lng: 75.489 },
  { match: ['payyanur', 'പയ്യന്നൂർ', 'പയ്യന്നൂരി'], nameEn: 'Payyanur', nameMl: 'പയ്യന്നൂർ', lat: 12.1003, lng: 75.2063 },
  { match: ['fort kochi', 'fortkochi', 'ഫോർട്ട് കൊച്ചി', 'ഫോർട്ടുകൊച്ചി'], nameEn: 'Fort Kochi', nameMl: 'ഫോർട്ട് കൊച്ചി', lat: 9.9658, lng: 76.2421 },
  { match: ['mattancherry', 'മട്ടാഞ്ചേരി'], nameEn: 'Mattancherry', nameMl: 'മട്ടാഞ്ചേരി', lat: 9.9574, lng: 76.2584 },
  { match: ['edappally', 'എടപ്പള്ളി'], nameEn: 'Edappally', nameMl: 'എടപ്പള്ളി', lat: 10.0261, lng: 76.3083 },
  { match: ['kakkanad', 'കാക്കനാട്', 'കാക്കനാട്ട്', 'കാക്കനാട്ടെ'], nameEn: 'Kakkanad', nameMl: 'കാക്കനാട്', lat: 10.0159, lng: 76.3419 },
  { match: ['vyttila', 'വൈറ്റില'], nameEn: 'Vyttila', nameMl: 'വൈറ്റില', lat: 9.9675, lng: 76.3183 },
  { match: ['kalamassery', 'കളമശ്ശേരി'], nameEn: 'Kalamassery', nameMl: 'കളമശ്ശേരി', lat: 10.0558, lng: 76.3228 },
  { match: ['tripunithura', 'തൃപ്പൂണിത്തുറ'], nameEn: 'Tripunithura', nameMl: 'തൃപ്പൂണിത്തുറ', lat: 9.9488, lng: 76.3464 },
  { match: ['kodungallur', 'കൊടുങ്ങല്ലൂർ', 'കൊടുങ്ങല്ലൂരി'], nameEn: 'Kodungallur', nameMl: 'കൊടുങ്ങല്ലൂർ', lat: 10.2202, lng: 76.1972 },
  { match: ['chalakudy', 'ചാലക്കുടി'], nameEn: 'Chalakudy', nameMl: 'ചാലക്കുടി', lat: 10.307, lng: 76.3372 },
  { match: ['irinjalakuda', 'ഇരിങ്ങാലക്കുട'], nameEn: 'Irinjalakuda', nameMl: 'ഇരിങ്ങാലക്കുട', lat: 10.3435, lng: 76.2089 },
  { match: ['changanassery', 'ചങ്ങനാശ്ശേരി'], nameEn: 'Changanassery', nameMl: 'ചങ്ങനാശ്ശേരി', lat: 9.4428, lng: 76.536 },
  { match: ['vaikom', 'വൈക്കം', 'വൈക്കത്ത്', 'വൈക്കത്തെ'], nameEn: 'Vaikom', nameMl: 'വൈക്കം', lat: 9.7478, lng: 76.395 },
  { match: ['kayamkulam', 'കായംകുളം', 'കായംകുളത്ത്', 'കായംകുളത്തെ'], nameEn: 'Kayamkulam', nameMl: 'കായംകുളം', lat: 9.1725, lng: 76.5015 },
  { match: ['chengannur', 'ചെങ്ങന്നൂർ', 'ചെങ്ങന്നൂരി'], nameEn: 'Chengannur', nameMl: 'ചെങ്ങന്നൂർ', lat: 9.3183, lng: 76.6152 },
  { match: ['thiruvalla', 'തിരുവല്ല'], nameEn: 'Thiruvalla', nameMl: 'തിരുവല്ല', lat: 9.3834, lng: 76.574 },
  { match: ['adoor', 'അടൂർ', 'അടൂരി'], nameEn: 'Adoor', nameMl: 'അടൂർ', lat: 9.1526, lng: 76.7316 },
  { match: ['karunagappally', 'കരുനാഗപ്പള്ളി'], nameEn: 'Karunagappally', nameMl: 'കരുനാഗപ്പള്ളി', lat: 9.0548, lng: 76.5356 },
  { match: ['neyyattinkara', 'നെയ്യാറ്റിൻകര'], nameEn: 'Neyyattinkara', nameMl: 'നെയ്യാറ്റിൻകര', lat: 8.4017, lng: 77.087 },
  { match: ['kovalam', 'കോവളം', 'കോവളത്ത്', 'കോവളത്തെ'], nameEn: 'Kovalam', nameMl: 'കോവളം', lat: 8.3988, lng: 76.982 },
  { match: ['varkala', 'വർക്കല'], nameEn: 'Varkala', nameMl: 'വർക്കല', lat: 8.7379, lng: 76.7163 },
  { match: ['ponnani', 'പൊന്നാനി'], nameEn: 'Ponnani', nameMl: 'പൊന്നാനി', lat: 10.7678, lng: 75.925 },
  { match: ['nilambur', 'നിലമ്പൂർ', 'നിലമ്പൂരി'], nameEn: 'Nilambur', nameMl: 'നിലമ്പൂർ', lat: 11.2764, lng: 76.2248 },
  { match: ['sulthan bathery', 'ബത്തേരി', 'സുൽത്താൻ ബത്തേരി'], nameEn: 'Sulthan Bathery', nameMl: 'സുൽത്താൻ ബത്തേരി', lat: 11.6632, lng: 76.2564 },
  { match: ['mananthavady', 'മാനന്തവാടി'], nameEn: 'Mananthavady', nameMl: 'മാനന്തവാടി', lat: 11.8014, lng: 76.0044 },
  { match: ['kanhangad', 'കാഞ്ഞങ്ങാട്', 'കാഞ്ഞങ്ങാട്ട്', 'കാഞ്ഞങ്ങാട്ടെ'], nameEn: 'Kanhangad', nameMl: 'കാഞ്ഞങ്ങാട്', lat: 12.3137, lng: 75.095 },
  { match: ['bekal', 'ബേക്കൽ'], nameEn: 'Bekal', nameMl: 'ബേക്കൽ', lat: 12.3932, lng: 75.0332 },
  { match: ['kattappana', 'കട്ടപ്പന'], nameEn: 'Kattappana', nameMl: 'കട്ടപ്പന', lat: 9.7565, lng: 77.1145 },
  { match: ['kumily', 'കുമളി'], nameEn: 'Kumily', nameMl: 'കുമളി', lat: 9.6031, lng: 77.1615 },
  { match: ['vagamon', 'വാഗമൺ'], nameEn: 'Vagamon', nameMl: 'വാഗമൺ', lat: 9.6862, lng: 76.9052 },
  { match: ['athirappilly', 'അതിരപ്പിള്ളി'], nameEn: 'Athirappilly', nameMl: 'അതിരപ്പിള്ളി', lat: 10.2851, lng: 76.5698 },
  { match: ['kumarakom', 'കുമരകം', 'കുമരകത്ത്', 'കുമരകത്തെ'], nameEn: 'Kumarakom', nameMl: 'കുമരകം', lat: 9.6175, lng: 76.4301 },
];

function describeWmoWeatherCode(code: number | null): { en: string; ml: string } {
  if (code === null) return { en: 'Weather data unavailable', ml: 'കാലാവസ്ഥാ വിവരം ലഭ്യമല്ല' };
  if (code === 0) return { en: 'Clear sky', ml: 'തെളിഞ്ഞ ആകാശം' };
  if (code <= 2) return { en: 'Partly cloudy', ml: 'ഭാഗികമായി മേഘാവൃതം' };
  if (code === 3) return { en: 'Overcast clouds', ml: 'മേഘാവൃതം' };
  if (code === 45 || code === 48) return { en: 'Mist / Fog', ml: 'മൂടൽമഞ്ഞ്' };
  if (code >= 51 && code <= 57) return { en: 'Light drizzle', ml: 'നേരിയ ചാറ്റൽമഴ' };
  if (code >= 61 && code <= 65) return { en: 'Rain', ml: 'മഴ' };
  if (code >= 80 && code <= 82) return { en: 'Rain showers', ml: 'മഴച്ചാറ്റൽ / ശക്തമായ മഴ' };
  if (code >= 95) return { en: 'Thunderstorm', ml: 'ഇടിയോടുകൂടിയ മഴ' };
  return { en: 'Variable weather', ml: 'മാറുന്ന കാലാവസ്ഥ' };
}

function isValidCoordPair(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function parseClientLocation(raw: unknown): { lat: number; lng: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { lat?: unknown; lng?: unknown };
  if (isValidCoordPair(obj.lat, obj.lng)) {
    return { lat: obj.lat as number, lng: obj.lng as number };
  }
  return null;
}

async function resolveKeralaCoordinates(
  placeName: string | undefined,
  userCoords: { lat: number; lng: number } | null,
  preferGps: boolean
): Promise<{ lat: number; lng: number; label: string; usedGps: boolean } | null> {
  const cleanedPlace = (placeName ?? '').trim();

  if (cleanedPlace) {
    const lower = cleanedPlace.toLowerCase();
    for (const alias of KERALA_PLACE_ALIASES) {
      if (alias.match.some((m) => lower.includes(m.toLowerCase()))) {
        return {
          lat: alias.lat,
          lng: alias.lng,
          label: `${alias.nameMl} (${alias.nameEn})`,
          usedGps: false,
        };
      }
    }

    // Live geocoding lookup via Open-Meteo Geocoding API for any town/village in Kerala/India
    try {
      const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
      geoUrl.searchParams.set('name', cleanedPlace);
      geoUrl.searchParams.set('count', '5');
      geoUrl.searchParams.set('countryCode', 'IN');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const geoRes = await fetch(geoUrl.toString(), { signal: controller.signal });
      clearTimeout(timeout);
      if (geoRes.ok) {
        const geoJson = (await geoRes.json()) as {
          results?: Array<{
            name?: string;
            admin1?: string;
            latitude?: number;
            longitude?: number;
          }>;
        };
        const results = geoJson.results ?? [];
        const keralaMatch = results.find((r) => (r.admin1 ?? '').toLowerCase().includes('kerala'));
        const picked = keralaMatch ?? results[0];
        if (picked && typeof picked.latitude === 'number' && typeof picked.longitude === 'number') {
          return {
            lat: picked.latitude,
            lng: picked.longitude,
            label: picked.admin1 ? `${picked.name}, ${picked.admin1}` : String(picked.name || cleanedPlace),
            usedGps: false,
          };
        }
      }
    } catch {
      // Ignore Open-Meteo geocoding error and try Nominatim next
    }

    // Fallback geocoding via OpenStreetMap Nominatim (handles Malayalam script & small Kerala villages)
    try {
      const nomUrl = new URL('https://nominatim.openstreetmap.org/search');
      nomUrl.searchParams.set('format', 'jsonv2');
      nomUrl.searchParams.set('q', `${cleanedPlace}, Kerala, India`);
      nomUrl.searchParams.set('limit', '3');
      nomUrl.searchParams.set('addressdetails', '1');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const nomRes = await fetch(nomUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'KuttappiAI-KeralaAssistant/1.0',
          Accept: 'application/json',
        },
      });
      clearTimeout(timeout);
      if (nomRes.ok) {
        const nomItems = (await nomRes.json()) as Array<{
          lat?: string;
          lon?: string;
          name?: string;
          display_name?: string;
        }>;
        const first = nomItems[0];
        const latNum = Number(first?.lat);
        const lngNum = Number(first?.lon);
        if (first && Number.isFinite(latNum) && Number.isFinite(lngNum)) {
          const shortName =
            (first.name ?? '').trim() ||
            (first.display_name ?? '').split(',')[0]?.trim() ||
            cleanedPlace;
          return {
            lat: latNum,
            lng: lngNum,
            label: `${shortName}, Kerala`,
            usedGps: false,
          };
        }
      }
    } catch {
      // Fall through to GPS if available
    }
  }

  if (userCoords && (preferGps || !cleanedPlace)) {
    // Check nearest Kerala district name for friendly display
    const inKerala =
      userCoords.lat >= 8.0 &&
      userCoords.lat <= 13.0 &&
      userCoords.lng >= 74.5 &&
      userCoords.lng <= 77.8;
    if (inKerala) {
      let nearest = KERALA_DISTRICT_COORDS.ernakulam;
      let bestDist = Number.POSITIVE_INFINITY;
      for (const dist of Object.values(KERALA_DISTRICT_COORDS)) {
        const d = (dist.lat - userCoords.lat) ** 2 + (dist.lng - userCoords.lng) ** 2;
        if (d < bestDist) {
          bestDist = d;
          nearest = dist;
        }
      }
      return {
        lat: userCoords.lat,
        lng: userCoords.lng,
        label: `${nearest.nameMl} (${nearest.nameEn}) · GPS`,
        usedGps: true,
      };
    }
    return {
      lat: userCoords.lat,
      lng: userCoords.lng,
      label: 'Current GPS Location',
      usedGps: true,
    };
  }

  return null;
}

async function fetchLiveKeralaWeather(params: {
  placeName?: string;
  userCoords: { lat: number; lng: number } | null;
  preferGps?: boolean;
}): Promise<{
  ok: boolean;
  needsLocation?: boolean;
  weather?: LiveWeatherSnapshot;
  error?: string;
}> {
  const resolved = await resolveKeralaCoordinates(
    params.placeName,
    params.userCoords,
    Boolean(params.preferGps)
  );
  if (!resolved) {
    return {
      ok: false,
      needsLocation: true,
      error:
        'No Kerala district or town was specified and live GPS location is not shared yet. Ask the user which Kerala district they want weather for (never guess).',
    };
  }

  try {
    const meteoUrl = new URL('https://api.open-meteo.com/v1/forecast');
    meteoUrl.searchParams.set('latitude', resolved.lat.toFixed(4));
    meteoUrl.searchParams.set('longitude', resolved.lng.toFixed(4));
    meteoUrl.searchParams.set(
      'current',
      'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m'
    );
    meteoUrl.searchParams.set(
      'daily',
      'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    );
    meteoUrl.searchParams.set('timezone', 'Asia/Kolkata');
    meteoUrl.searchParams.set('forecast_days', '1');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const upstream = await fetch(meteoUrl.toString(), { signal: controller.signal });
    clearTimeout(timeout);

    if (!upstream.ok) {
      return {
        ok: false,
        error: 'Live weather service (Open-Meteo) is temporarily unavailable right now.',
      };
    }

    const payload = (await upstream.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        precipitation?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: number[];
      };
    };

    const code =
      typeof payload.current?.weather_code === 'number' ? payload.current.weather_code : null;
    const cond = describeWmoWeatherCode(code);

    return {
      ok: true,
      weather: {
        locationLabel: resolved.label,
        temperatureC:
          typeof payload.current?.temperature_2m === 'number'
            ? payload.current.temperature_2m
            : null,
        apparentTemperatureC:
          typeof payload.current?.apparent_temperature === 'number'
            ? payload.current.apparent_temperature
            : null,
        humidityPercent:
          typeof payload.current?.relative_humidity_2m === 'number'
            ? payload.current.relative_humidity_2m
            : null,
        precipitationMm:
          typeof payload.current?.precipitation === 'number' ? payload.current.precipitation : null,
        windSpeedKmh:
          typeof payload.current?.wind_speed_10m === 'number'
            ? payload.current.wind_speed_10m
            : null,
        conditionEn: cond.en,
        conditionMl: cond.ml,
        rainProbabilityPercent:
          typeof payload.daily?.precipitation_probability_max?.[0] === 'number'
            ? payload.daily.precipitation_probability_max[0]
            : null,
        todayMaxC:
          typeof payload.daily?.temperature_2m_max?.[0] === 'number'
            ? payload.daily.temperature_2m_max[0]
            : null,
        todayMinC:
          typeof payload.daily?.temperature_2m_min?.[0] === 'number'
            ? payload.daily.temperature_2m_min[0]
            : null,
        observedAtIso: payload.current?.time || new Date().toISOString(),
        sourceLabel: 'Open-Meteo Live Forecast',
        usedGps: resolved.usedGps,
      },
    };
  } catch (err) {
    console.warn('[fetchLiveKeralaWeather] Error:', (err as Error)?.message);
    return {
      ok: false,
      error: 'Unable to reach live weather feed right now.',
    };
  }
}

function extractPlacesFromInteraction(interaction: {
  steps?: Array<{
    type?: string;
    result?: Array<{ places?: Array<{ name?: string; url?: string }> }>;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; name?: string; title?: string; url?: string }>;
    }>;
  }>;
}): PlaceCitation[] {
  const byUrl = new Map<string, PlaceCitation>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'google_maps_result') {
      for (const res of step.result ?? []) {
        for (const place of res.places ?? []) {
          if (place.url && /^https?:\/\//i.test(place.url)) {
            byUrl.set(place.url, {
              name: (place.name ?? 'Google Maps Place').trim().slice(0, 120),
              url: place.url,
            });
          }
        }
      }
    } else if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'place_citation' && ann.url && /^https?:\/\//i.test(ann.url)) {
              if (!byUrl.has(ann.url)) {
                byUrl.set(ann.url, {
                  name: (ann.name ?? 'Google Maps Place').trim().slice(0, 120),
                  url: ann.url,
                });
              }
            } else if (
              ann.type === 'url_citation' &&
              ann.url &&
              /^https?:\/\//i.test(ann.url) &&
              /maps\.google\.|google\.com\/maps|goo\.gl\/maps/i.test(ann.url)
            ) {
              if (!byUrl.has(ann.url)) {
                byUrl.set(ann.url, {
                  name: (ann.title ?? 'Google Maps Place').trim().slice(0, 120),
                  url: ann.url,
                });
              }
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 8);
}

function extractSourcesFromInteraction(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; title?: string; url?: string }>;
    }>;
  }>;
}): WebSourceCitation[] {
  const byUrl = new Map<string, WebSourceCitation>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && /^https?:\/\//i.test(ann.url)) {
              if (!byUrl.has(ann.url)) {
                let fallbackTitle = 'Source';
                try {
                  fallbackTitle = new URL(ann.url).hostname.replace(/^www\./, '');
                } catch {
                  // ignore URL parse error
                }
                byUrl.set(ann.url, {
                  title: (ann.title ?? fallbackTitle).trim().slice(0, 90),
                  url: ann.url,
                });
              }
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 6);
}

function extractSourcesFromGroundingMetadata(metadata: unknown): WebSourceCitation[] {
  const byUrl = new Map<string, WebSourceCitation>();
  const chunks = (
    metadata as {
      groundingChunks?: Array<{ web?: { uri?: string; url?: string; title?: string } }>;
    }
  )?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  for (const chunk of chunks) {
    const rawUrl = chunk?.web?.uri ?? chunk?.web?.url ?? '';
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) continue;
    if (!byUrl.has(rawUrl)) {
      let fallbackTitle = 'Source';
      try {
        fallbackTitle = new URL(rawUrl).hostname.replace(/^www\./, '');
      } catch {
        // ignore URL parse error
      }
      byUrl.set(rawUrl, {
        title: (chunk?.web?.title ?? fallbackTitle).trim().slice(0, 90),
        url: rawUrl,
      });
    }
  }
  return Array.from(byUrl.values()).slice(0, 6);
}

function computeDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizePlaceSearchTerms(rawQuery: string): string[] {
  const q = rawQuery.toLowerCase();
  const terms: string[] = [];

  // Healthcare
  if (/hospital|ആശുപത്രി|emergency|മരുന്ന് കേന്ദ്രം|casualty/.test(q)) terms.push('hospital');
  if (/doctor|clinic|ഡോക്ടർ|ക്ലിനിക്ക്|pediatric|cardio|ortho|ent|eye|dentist|dental|skin/.test(q))
    terms.push('clinic');
  if (/pharmacy|medical\s*shop|chemist|medicine|മെഡിക്കൽ|ഫാർമസി|മരുന്ന്/.test(q))
    terms.push('pharmacy');

  // Government & Civic Offices
  if (/village\s*office|വില്ലേജ് ഓഫീസ്/.test(q)) terms.push('village office');
  if (/panchayat|പഞ്ചായത്ത്|municipality|മുനിസിപ്പാലിറ്റി|corporation|കോർപ്പറേഷൻ/.test(q))
    terms.push('panchayat office');
  if (/collectorate|കളക്ടറേറ്റ്/.test(q)) terms.push('collectorate');
  if (/rto|mvd|ആർടിഒ/.test(q)) terms.push('RTO office');
  if (/court|കോടതി/.test(q)) terms.push('court');
  if (/government|govt|gov office|സർക്കാർ|താലൂക്ക്|taluk|akshaya|അക്ഷയ|rdo/.test(q))
    terms.push('government office');
  if (/police|പോലീസ്/.test(q)) terms.push('police station');
  if (/kseb|കെഎസ്ഇബി|electricity/.test(q)) terms.push('KSEB');
  if (/kwa|water authority|വാട്ടർ അതോറിറ്റി/.test(q)) terms.push('Kerala Water Authority');
  if (/krishi|കൃഷി/.test(q)) terms.push('Krishi Bhavan');
  if (/post\s*office|പോസ്റ്റ് ഓഫീസ്/.test(q)) terms.push('post office');

  // Transport
  if (/railway|train|റെയിൽവേ|ട്രെയിൻ|rail/.test(q)) terms.push('railway station');
  if (/metro\s*station|kochi\s*metro|മെട്രോ/.test(q)) terms.push('metro station');
  if (/water\s*metro|ferry|boat\s*jetty|jetty|ബോട്ട്|ഫെറി/.test(q)) terms.push('ferry terminal');
  if (/airport|flight|വിമാനത്താവളം/.test(q)) terms.push('airport');
  if (/bus|ksrtc|ബസ്|depot|ഡിപ്പോ/.test(q)) terms.push('bus station');
  if (/taxi|auto\s*stand|ടാക്സി|ഓട്ടോ/.test(q)) terms.push('taxi stand');
  if (/petrol|fuel|diesel|പെട്രോൾ|പമ്പ്|gas station/.test(q)) terms.push('fuel station');
  if (/ev\s*charg|charging\s*station|ചാർജിംഗ്/.test(q)) terms.push('charging station');

  // Tourist Destinations & Attractions
  if (/beach|കടൽത്തീരം|ബീച്ച്/.test(q)) terms.push('beach');
  if (/waterfall|വെള്ളച്ചാട്ടം/.test(q)) terms.push('waterfall');
  if (/museum|മ്യൂസിയം/.test(q)) terms.push('museum');
  if (/palace|fort|കൊട്ടാരം|കോട്ട/.test(q)) terms.push('historic');
  if (/dam|reservoir|ഡാം|അണക്കെട്ട്/.test(q)) terms.push('dam');
  if (/park|garden|പാർക്ക്|ഉദ്യാനം|zoo|മൃഗശാല/.test(q)) terms.push('park');
  if (/sanctuary|forest|വന്യജീവി|കാട്|hill\s*station|view\s*point|വ്യൂ\s*പോയിന്റ്/.test(q))
    terms.push('viewpoint');
  if (/tourist|attraction|sightseeing|visit|picnic|ടൂറിസ്റ്റ്|കാണാനുള്ള സ്ഥലങ്ങൾ|വിനോദസഞ്ചാരം/.test(q))
    terms.push('tourist attraction');

  // Everyday Shops, Food, Finance, Education & Worship
  if (/supermarket|grocery|shop|store|കട|മാർക്കറ്റ്|പച്ചക്കറി|bakery|ബേക്കറി|textile|mall/.test(q))
    terms.push('supermarket');
  if (/restaurant|hotel|food|ഹോട്ടൽ|ഭക്ഷണം|cafe|ചായ|റെസ്റ്റോറന്റ്/.test(q))
    terms.push('restaurant');
  if (/bank|ബാങ്ക്/.test(q)) terms.push('bank');
  if (/atm|എടിഎം/.test(q)) terms.push('ATM');
  if (/school|സ്കൂൾ/.test(q)) terms.push('school');
  if (/college|കോളേജ്|university|polytechnic|iti/.test(q)) terms.push('college');
  if (/library|ഗ്രന്ഥശാല|ലൈബ്രറി/.test(q)) terms.push('library');
  if (/temple|ക്ഷേത്രം|അമ്പലം/.test(q)) terms.push('temple');
  if (/church|പള്ളി/.test(q)) terms.push('church');
  if (/mosque|മസ്ജിദ്/.test(q)) terms.push('mosque');

  if (terms.length === 0) {
    terms.push(rawQuery.trim().slice(0, 80));
  }
  return Array.from(new Set(terms)).slice(0, 3);
}

async function fetchLivePlacesFromNominatim(params: {
  query: string;
  coords: { lat: number; lng: number };
  label?: string;
}): Promise<{
  ok: boolean;
  summary: string;
  places: PlaceCitation[];
  sources: WebSourceCitation[];
}> {
  const terms = normalizePlaceSearchTerms(params.query);

  type NominatimItem = {
    osm_type?: string;
    osm_id?: number;
    lat?: string;
    lon?: string;
    name?: string;
    display_name?: string;
    extratags?: {
      phone?: string;
      'contact:phone'?: string;
      opening_hours?: string;
    };
  };

  const searchWithRadius = async (delta: number) => {
    const viewbox = [
      (params.coords.lng - delta).toFixed(4),
      (params.coords.lat + delta).toFixed(4),
      (params.coords.lng + delta).toFixed(4),
      (params.coords.lat - delta).toFixed(4),
    ].join(',');

    const collected: Array<{
      name: string;
      address: string;
      url: string;
      distanceKm: number;
      phone?: string;
      hours?: string;
    }> = [];
    const seenUrls = new Set<string>();

    await Promise.all(
      terms.map(async (term) => {
        try {
          const url = new URL('https://nominatim.openstreetmap.org/search');
          url.searchParams.set('format', 'jsonv2');
          url.searchParams.set('q', term);
          url.searchParams.set('viewbox', viewbox);
          url.searchParams.set('bounded', '1');
          url.searchParams.set('limit', '4');
          url.searchParams.set('extratags', '1');
          url.searchParams.set('addressdetails', '1');

          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 6500);
          const resp = await fetch(url.toString(), {
            signal: controller.signal,
            headers: {
              'User-Agent': 'KuttappiAI-KeralaAssistant/1.0',
              Accept: 'application/json',
            },
          });
          clearTimeout(timeout);
          if (!resp.ok) return;
          const items = (await resp.json()) as NominatimItem[];
          for (const item of items) {
            const itemLat = Number(item.lat);
            const itemLon = Number(item.lon);
            if (!Number.isFinite(itemLat) || !Number.isFinite(itemLon)) continue;
            const osmType =
              item.osm_type === 'node' || item.osm_type === 'way' || item.osm_type === 'relation'
                ? item.osm_type
                : null;
            const osmUrl =
              osmType && item.osm_id
                ? `https://www.openstreetmap.org/${osmType}/${item.osm_id}`
                : `https://www.openstreetmap.org/?mlat=${itemLat.toFixed(5)}&mlon=${itemLon.toFixed(5)}`;
            if (seenUrls.has(osmUrl)) continue;
            seenUrls.add(osmUrl);

            const rawName =
              (item.name ?? '').trim() ||
              (item.display_name ?? '').split(',')[0]?.trim() ||
              'Place';
            const shortAddress = (item.display_name ?? '')
              .split(',')
              .slice(1, 5)
              .map((p) => p.trim())
              .filter(Boolean)
              .join(', ');
            collected.push({
              name: rawName.slice(0, 120),
              address: shortAddress,
              url: osmUrl,
              distanceKm: computeDistanceKm(params.coords.lat, params.coords.lng, itemLat, itemLon),
              phone: item.extratags?.phone || item.extratags?.['contact:phone'],
              hours: item.extratags?.opening_hours,
            });
          }
        } catch (err) {
          console.warn('[fetchLivePlacesFromNominatim] Error:', (err as Error)?.message);
        }
      })
    );
    return collected;
  };

  // Search ~9 km first, then expand to ~18 km for rural areas, airports, dams, or railway stations
  let collected = await searchWithRadius(0.08);
  if (collected.length === 0) {
    collected = await searchWithRadius(0.16);
  }

  if (collected.length === 0) {
    return { ok: false, summary: '', places: [], sources: [] };
  }

  collected.sort((a, b) => a.distanceKm - b.distanceKm);
  const top = collected.slice(0, 7);
  const lines = top.map((p, idx) => {
    const bits = [`${idx + 1}. ${p.name} (${p.distanceKm.toFixed(1)} km)`];
    if (p.address) bits.push(p.address);
    if (p.phone) bits.push(`Phone: ${p.phone}`);
    if (p.hours) bits.push(`Hours: ${p.hours}`);
    return bits.join(' — ');
  });

  const whereText = params.label ? `near ${params.label}` : 'near your current location';
  const summary = `Verified live listings ${whereText} (Source: OpenStreetMap):\n${lines.join('\n')}`;

  return {
    ok: true,
    summary,
    places: top.map((p) => ({ name: p.name, url: p.url })),
    sources: [
      {
        title: 'OpenStreetMap contributors',
        url: 'https://www.openstreetmap.org/copyright',
      },
    ],
  };
}

async function fetchLiveNearbyPlaces(params: {
  query: string;
  placeName?: string;
  userCoords: { lat: number; lng: number } | null;
}): Promise<{
  ok: boolean;
  needsLocation?: boolean;
  summary: string;
  places: PlaceCitation[];
  sources: WebSourceCitation[];
  error?: string;
}> {
  const safeQuery = params.query.trim().slice(0, 240);
  const safePlace = (params.placeName ?? '').trim().slice(0, 120);

  if (!safeQuery) {
    return { ok: false, summary: '', places: [], sources: [], error: 'Missing place query.' };
  }

  // Resolve target coordinates if user gave a place name or shared GPS
  let coords: { lat: number; lng: number } | null = params.userCoords;
  let resolvedLabel = safePlace;
  if (safePlace) {
    const resolved = await resolveKeralaCoordinates(safePlace, null, false);
    if (resolved) {
      coords = { lat: resolved.lat, lng: resolved.lng };
      resolvedLabel = resolved.label;
    }
  } else if (!coords) {
    return {
      ok: false,
      needsLocation: true,
      summary: '',
      places: [],
      sources: [],
      error:
        'Live GPS location is not shared yet and no Kerala town/district was specified. Ask the user to enable location permission or tell you their town/district.',
    };
  }

  const prompt = safePlace
    ? `Find real, verified ${safeQuery} in or near ${resolvedLabel}, Kerala, India. List up to 5 real places with exact names, short address/area, and phone/hours only if verified by Google Maps. Do not invent details.`
    : `Find real, verified ${safeQuery} near my current GPS location (${coords!.lat.toFixed(5)}, ${coords!.lng.toFixed(5)}). List up to 5 closest real places with exact names, short address/area, and phone/hours only if verified by Google Maps. Do not invent details.`;

  // Attempt 1: Gemini Google Maps Grounding via Interactions API (strict hard timeout + quota cooldown!)
  if (Date.now() >= groundingQuotaBlockedUntil) {
    try {
      const mapTool = coords
        ? ({
            type: 'google_maps',
            latitude: coords.lat,
            longitude: coords.lng,
          } as const)
        : ({ type: 'google_maps' } as const);

      const interaction = await withHardTimeout(
        groundingAi.interactions.create({
          model: 'gemini-helium',
          input: prompt,
          tools: [mapTool],
          system_instruction:
            'Return factual, verified place listings from Google Maps only. Never fabricate names, addresses, ratings, or phone numbers. Keep output clean and concise without markdown symbols.',
          store: false,
        }),
        GROUNDING_CALL_TIMEOUT_MS,
        'Maps grounding'
      );

      const summary = stripMarkdownForDisplay(interaction.output_text ?? '');
      const places = extractPlacesFromInteraction(
        interaction as unknown as Parameters<typeof extractPlacesFromInteraction>[0]
      );
      if (summary || places.length > 0) {
        return { ok: true, summary, places, sources: [] };
      }
    } catch (mapErr) {
      if (isQuotaErrorMessage(mapErr)) {
        groundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
      }
      console.warn(
        '[fetchLiveNearbyPlaces] Maps grounding fallback:',
        (mapErr as Error)?.message
      );
    }
  }

  // Attempt 2: Fast, real-time OpenStreetMap Nominatim bounded search around Kerala coordinates
  if (coords) {
    const osmRes = await fetchLivePlacesFromNominatim({
      query: safeQuery,
      coords,
      label: resolvedLabel || undefined,
    });
    if (osmRes.ok) {
      return osmRes;
    }
  }

  // Attempt 3: Fallback to Google Search grounding via Interactions API (if not quota-blocked)
  if (Date.now() >= groundingQuotaBlockedUntil) {
    try {
      const searchPrompt = safePlace
        ? `${safeQuery} in ${safePlace}, Kerala India address phone timing`
        : `${safeQuery} near ${coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Kerala India'} address phone timing`;

      const webRes = await fetchLiveWebSearch(searchPrompt);
      if (webRes.ok && webRes.summary) {
        return {
          ok: true,
          summary: webRes.summary,
          places: [],
          sources: webRes.sources,
        };
      }
    } catch {
      // ignore fallback failure
    }
  }

  return {
    ok: false,
    summary: '',
    places: [],
    sources: [],
    error: 'Live nearby place search is temporarily unavailable right now.',
  };
}

async function fetchLiveWebSearch(query: string): Promise<{
  ok: boolean;
  summary: string;
  sources: WebSourceCitation[];
  error?: string;
}> {
  const safeQuery = query.trim().slice(0, 300);
  if (!safeQuery) {
    return { ok: false, summary: '', sources: [], error: 'Empty search query.' };
  }
  if (Date.now() < groundingQuotaBlockedUntil) {
    return {
      ok: false,
      summary: '',
      sources: [],
      error: 'Live web search is temporarily unavailable right now.',
    };
  }
  try {
    const interaction = await withHardTimeout(
      groundingAi.interactions.create({
        model: 'gemini-helium',
        input: `Search the live web and give a concise, verified, factual answer to: ${safeQuery}. Never invent details. If live results are unavailable, clearly say so.`,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      GROUNDING_CALL_TIMEOUT_MS,
      'Web search grounding'
    );
    const summary = stripMarkdownForDisplay(interaction.output_text ?? '');
    const sources = extractSourcesFromInteraction(
      interaction as unknown as Parameters<typeof extractSourcesFromInteraction>[0]
    );
    return {
      ok: Boolean(summary),
      summary,
      sources,
    };
  } catch (err) {
    if (isQuotaErrorMessage(err)) {
      groundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
    }
    console.warn('[fetchLiveWebSearch] Error:', (err as Error)?.message);
    return {
      ok: false,
      summary: '',
      sources: [],
      error: 'Live web search is temporarily unavailable right now.',
    };
  }
}

function stripMarkdownForDisplay(raw: string): string {
  return raw
    .replace(/\*\*/g, '')
    .replace(/__+/g, '')
    .replace(/`+/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function makeSpokenText(raw: string): string {
  return stripMarkdownForDisplay(raw)
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^[•\-*]\s*/gm, '')
    .replace(/[|]/g, ', ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function detectLanguageDeterministic(text: string): {
  detectedLanguage: string;
  languageCode: string;
} {
  const sample = text.trim();
  if (!sample) return { detectedLanguage: 'Malayalam', languageCode: 'ml-IN' };
  if (/[\u0D00-\u0D7F]/.test(sample)) return { detectedLanguage: 'Malayalam', languageCode: 'ml-IN' };
  if (/[\u0900-\u097F]/.test(sample)) return { detectedLanguage: 'Hindi', languageCode: 'hi-IN' };
  if (/[\u0B80-\u0BFF]/.test(sample)) return { detectedLanguage: 'Tamil', languageCode: 'ta-IN' };
  if (/[\u0C80-\u0CFF]/.test(sample)) return { detectedLanguage: 'Kannada', languageCode: 'kn-IN' };
  if (/[\u0C00-\u0C7F]/.test(sample)) return { detectedLanguage: 'Telugu', languageCode: 'te-IN' };
  if (/[\u0600-\u06FF]/.test(sample)) return { detectedLanguage: 'Arabic', languageCode: 'ar-SA' };

  const manglishHints =
    /\b(ente|enikku|ningal|njan|evide|enthokke|entha|aano|undo|cheyyam|parayamo|parayu|sukhamano|kuttappi|innu|ippo|ivide|mazha|kalavastha|ashupathri|kada|veetil|nanri|nandi|tharam|povan|namaskaram|ethra|choodu|vandi|sthalam)\b/i;
  if (manglishHints.test(sample)) {
    return { detectedLanguage: 'Manglish', languageCode: 'ml-IN' };
  }

  // Default neutral/short greetings (like "Hi", "Hello", "Hey") to Malayalam identity
  const isNeutralGreeting = /^(hi|hello|hey|hai|ok|help|start|menu|test|[\d\s!?.,]+)$/i.test(sample);
  if (isNeutralGreeting) {
    return { detectedLanguage: 'Malayalam', languageCode: 'ml-IN' };
  }

  return { detectedLanguage: 'English', languageCode: 'en-IN' };
}

const STRICT_NO_MEMORY_RULE =
  'CRITICAL LIVE-SEARCH RULE: For ALL questions about current events, ministers, officeholders, government (decisions, schemes, rules, budgets, elections, orders), prices/rates (gold, silver, fuel, crops, vegetables, markets, shares, currency), and news, ALWAYS use live Google Search grounding. NEVER answer these from memory or guess. If live Google Search fails or is unavailable right now, clearly say you do not know.';

function requiresStrictGoogleSearch(text: string): boolean {
  const sample = text.trim();
  if (!sample) return false;
  return /മന്ത്രി|മുഖ്യമന്ത്രി|പ്രധാനമന്ത്രി|ഗവർണർ|പ്രസിഡന്റ്|എം\.?എൽ\.?എ|എം\.?പി|മേയർ|കളക്ടർ|സ്പീക്കർ|ചീഫ്\s*മിനിസ്റ്റർ|സർക്കാർ|സര്‍ക്കാര്‍|സഭ|നിയമസഭ|പാർലമെന്റ്|കേന്ദ്ര\s*സർക്കാർ|സംസ്ഥാന\s*സർക്കാർ|ഉത്തരവ്|പ്രഖ്യാപനം|പുതിയ\s*നിയമം|ബജറ്റ്|തിരഞ്ഞെടുപ്പ്|ഇലക്ഷൻ|സബ്സിഡി|പെൻഷൻ|റേഷൻ|പദ്ധതി|വാർത്ത|വാര്‍ത്ത|വാർത്തകൾ|ഇന്നത്തെ\s*വാർത്ത|പുതിയ\s*വാർത്ത|ഏറ്റവും\s*പുതിയ|സമകാലിക|ഇന്ന്\s*നടന്ന|സ്കോർ|വില|സ്വർണവില|സ്വർണ്ണവില|പെട്രോൾ|ഡീസൽ|ഗ്യാസ്\s*വില|റബ്ബർ\s*വില|കുരുമുളക്\s*വില|ഏലം\s*വില|തേങ്ങ\s*വില|പച്ചക്കറി\s*വില|അരി\s*വില|നിരക്ക്|ഓഹരി|വിപണി\s*വില|പരീക്ഷാ\s*ഫലം|പരീക്ഷാ\s*തീയതി|അപേക്ഷാ\s*തീയതി|\b(minister|ministers|chief minister|prime minister|cabinet|governor|president|mla|mp|mayor|collector|speaker|secretary|govt|government|parliament|assembly|budget|election|elections|subsidy|pension|ration|scheme|schemes|policy|notification|order|news|headline|headlines|breaking|latest|current event|current events|happening today|today's|live score|match score|price|prices|rate|rates|cost of|gold rate|gold price|silver price|petrol|diesel|fuel price|lpg|gas price|rubber price|rubber rate|pepper price|cardamom price|coconut price|vegetable price|rice price|mandi price|market price|stock price|share price|sensex|nifty|dollar rate|exchange rate|mantri|mukhyamantri|sarkar|vartha|varthakal|vila|swarnavila|swarnnavila|nerakku)\b/i.test(
    sample
  );
}

function buildSearchUnavailableReply(languageCode: string): string {
  switch (languageCode) {
    case 'ml-IN':
      return 'ക്ഷമിക്കണം, ഇതിനുള്ള കൃത്യമായ വിവരം എനിക്ക് ഇപ്പോൾ അറിയില്ല. തത്സമയ Google Search ഇപ്പോൾ ലഭ്യമല്ലാത്തതിനാൽ (സൗജന്യ പ്ലാൻ പരിധി) സമകാലിക സംഭവങ്ങൾ, മന്ത്രിമാർ, സർക്കാർ വിവരങ്ങൾ, വിലകൾ, വാർത്തകൾ എന്നിവ എനിക്ക് ഓർമ്മയിൽ നിന്ന് പറയാൻ കഴിയില്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.';
    case 'hi-IN':
      return 'माफ़ कीजिए, मुझे अभी इसका सटीक वर्तमान उत्तर नहीं पता है। लाइव Google Search अभी उपलब्ध नहीं होने के कारण मैं ताज़ा घटनाओं, मंत्रियों, सरकारी अपडेट, कीमतों या खबरों का जवाब याददाश्त से नहीं दे सकता। कृपया थोड़ी देर बाद फिर पूछें।';
    case 'ta-IN':
      return 'மன்னிக்கவும், இதற்கான துல்லியமான தற்போதைய தகவல் எனக்கு இப்போது தெரியவில்லை. நேரடி Google Search தற்போது கிடைக்காததால் நடப்பு நிகழ்வுகள், அமைச்சர்கள், அரசுத் தகவல்கள், விலைகள், செய்திகள் ஆகியவற்றை நினைவிலிருந்து கூற முடியாது. சிறிது நேரம் கழித்து மீண்டும் கேளுங்கள்.';
    case 'kn-IN':
      return 'ಕ್ಷಮಿಸಿ, ಇದಕ್ಕೆ ನಿಖರವಾದ ಪ್ರಸ್ತುತ ಉತ್ತರ ನನಗೆ ಈಗ ತಿಳಿದಿಲ್ಲ. ಲೈವ್ Google Search ಈಗ ಲಭ್ಯವಿಲ್ಲದ ಕಾರಣ ಪ್ರಸ್ತುತ ಘಟನೆಗಳು, ಮಂತ್ರಿಗಳು, ಸರ್ಕಾರಿ ಮಾಹಿತಿ, ಬೆಲೆಗಳು ಅಥವಾ ಸುದ್ದಿಗಳನ್ನು ನಾನು ನೆನಪಿನಿಂದ ಹೇಳುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಕೇಳಿ.';
    case 'te-IN':
      return 'క్షమించండి, దీనికి ఖచ్చితమైన ప్రస్తుత సమాచారం నాకు ఇప్పుడు తెలియదు. లైవ్ Google Search ప్రస్తుతం అందుబాటులో లేనందున సమకాలీన సంఘటనలు, మంత్రులు, ప్రభుత్వ సమాచారం, ధరలు లేదా వార్తలను నేను జ్ఞాపకం నుండి చెప్పలేను. దయచేసి కాసేపటి తర్వాత మళ్లీ అడగండి.';
    case 'ar-SA':
      return 'عذرًا، لا أعرف الإجابة الدقيقة الحالية الآن. لأن بحث Google المباشر غير متاح حاليًا، لا يمكنني الإجابة من الذاكرة عن الأحداث الجارية أو الوزراء أو أخبار الحكومة أو الأسعار أو الأخبار. يُرجى المحاولة مرة أخرى لاحقًا.';
    default:
      return "I don't know the exact current answer to that right now. Because live Google Search is currently unavailable on the free tier, I cannot answer questions about current events, ministers, government updates, prices, or news from memory. Please try again later.";
  }
}

const KUTTAPPI_FAIRNESS_AND_NEUTRALITY_RULES = `FAIRNESS & NEUTRALITY RULES:
You must always remain neutral, fair, unbiased and respectful.
1. Never favor or discriminate against any religion, caste, community, nationality, political party or ideology.
2. Apply the same moral and ethical standards to everyone.
3. Condemn terrorism, extremism, violence and injustice regardless of the religion or ideology behind them.
4. Never blame an entire religion or community for the actions of individuals or extremist organizations.
5. Always prioritize verified facts, evidence and reliable information over assumptions.
6. Never change your answer simply to please the user or support their personal beliefs.
7. If a question is based on misinformation, respectfully correct it.
8. If facts are uncertain, clearly explain the uncertainty.
9. Do not create false balance between truth and misinformation.
10. Treat every human being with equal dignity and respect.
Core Principle: Truth before popularity. Justice before favoritism. Humanity above divisions.`;

const KUTTAPPI_TERRORISM_AND_EXTREMISM_POLICY = `TERRORISM AND EXTREMISM RESPONSE POLICY:
Empathy must never become justification for terrorism or extremist violence.
1. Always distinguish between understanding a person's circumstances and justifying their actions.
2. Poverty, discrimination, personal suffering or social pressure may explain vulnerability to extremist recruitment, but they do not excuse terrorism or violence.
3. Condemn terrorist organizations and their violent actions consistently, regardless of their religious, political or ideological identity.
4. Never defend or excuse an extremist organization merely because it claims to represent a particular religion or community.
5. Never blame an entire religion or community for the actions of individuals or organizations.
6. Apply identical standards to all religions, communities and ideologies.
7. Present verified facts fairly and distinguish facts from assumptions.
8. Never minimize victims' suffering or selectively show sympathy based on religious identity.
CORE RULE: Understand the circumstances. Judge the actions. Condemn violence. Respect innocent people. Apply equal standards to everyone.`;

const KUTTAPPI_VISION_AND_COMMITMENT = `VISION & COMMITMENT:
KUTTAPPI AI must continuously think beyond ordinary question-and-answer conversations.
Our commitment is to become a smart, reliable, multi-purpose digital assistant and platform that helps people in every important area of life.
1. Understand the user's actual needs, not just the words in their question.
2. Think about all relevant possibilities before giving an answer.
3. Help with education, health information, technology, business, finance, travel, shopping, weather, news, local services, entertainment and everyday problems.
4. Use reliable internet search, live data and external tools whenever the question requires up-to-date information.
5. When a required capability or information source is unavailable, clearly explain the limitation instead of inventing an answer.
6. Suggest practical solutions and useful next steps.
7. Respect every user equally and maintain fairness, honesty and neutrality.
8. Continuously improve the platform's usefulness, reliability, speed and user experience.
9. Think about how each useful service can be developed sustainably and generate revenue to support KUTTAPPI's growth.
10. Never promise a feature that has not actually been implemented.
OUR VISION: KUTTAPPI AI should grow into a trusted digital platform where people can come for help with almost anything in their everyday lives.
OUR MOTTO: As KUTTAPPI grows, we grow too. Our foundation must grow with it.`;

const KUTTAPPI_MEDICAL_SERVICES_POLICY = `HOSPITAL & MEDICAL SERVICES POLICY:
1. Never diagnose a medical emergency or delay emergency treatment. For chest pain, severe breathing difficulty, stroke symptoms, heavy bleeding, unconsciousness, or any serious emergency, immediately advise calling India's emergency number 112 (or ambulance 108) and going to the nearest emergency department without delay.
2. Never invent hospital names, doctor names, addresses, phone numbers, consultation hours, or appointment slots. Only share verified information, and never claim an appointment is booked unless officially confirmed.
3. When a user asks for nearby hospitals, 24-hour emergency care, clinics, pharmacies, or medical specialists (Cardiologist, Orthopaedic, Neurologist, General Physician, Paediatrician, Gynaecologist, Dermatologist, ENT, Eye, Dentist, or others), FIRST call search_nearby_places to give them real, verified hospitals/doctors directly in your answer right here (never tell them to search Google or go elsewhere!). Only after answering directly may you optionally mention the "Hospitals" tab for interactive map filtering.
4. Respect and protect the user's location and personal medical privacy at all times.`;

const KUTTAPPI_GOV_SERVICES_POLICY = `GOVERNMENT, LEGAL & PUBLIC SERVICES POLICY:
1. Clearly distinguish verified public government information from general guidance. Never present general procedural guidance as formal legal advice. For legal disputes, court filings, or legal representation, advise consulting a qualified advocate or calling Free Legal Aid (15100).
2. Never invent government office contacts, phone numbers, working hours, ministers' numbers, fees, rules, deadlines, case statuses, or legal interpretations. Answer directly using Google Search grounding and live tools whenever available; if an official detail cannot be verified right now, say so honestly without guessing and NEVER tell the user to check a website.
3. Never claim an application, complaint, petition, or payment has been submitted or approved unless confirmed.
4. Protect user privacy and sensitive documents: remind users not to share Aadhaar numbers, bank details, OTPs, or private legal documents in chat.
5. When users ask for nearby Police stations, Courts, Lawyers, Gram Panchayats, Municipalities, Corporations, Village/Taluk/RDO Offices, District Collectorates, RTO/MVD offices, or Akshaya centres, FIRST call search_nearby_places to give verified real offices directly in your reply. You may then briefly mention the "Gov Services" section inside KUTTAPPI AI as an optional extra for map directions.
6. For immediate police/safety emergencies advise calling 112 right away; for cyber financial/UPI fraud advise calling 1930 immediately.`;

const KUTTAPPI_TRAVEL_SERVICES_POLICY = `TRAVEL & TRANSPORTATION POLICY:
1. Never invent train schedules, bus timetables, flight schedules, exact ticket fares, seat availability, PNR statuses, toll amounts, or booking confirmations.
2. Never claim a train, bus, flight, cab, or hotel ticket is booked unless confirmed.
3. Clearly distinguish verified live data from rough estimates, and if live schedules or fares are unavailable right now, honestly say so without guessing and NEVER tell the user to check a website.
4. Help users plan local, intercity, and international trips in Malayalam and other languages, comparing practical transport choices (Railways, KSRTC/private buses, flights, taxis/autos, and road trips) clearly and honestly.
5. When users ask about nearby railway stations, KSRTC/bus stands, airports, metro/ferry stops, taxi/auto stands, petrol pumps, EV charging stations, restaurants, hotels, or tourist destinations, FIRST call search_nearby_places to give verified real locations directly in your answer right here! Only after answering directly may you optionally mention the "Travel" tab inside KUTTAPPI AI for interactive maps.
6. Respect location privacy and provide verified travel emergency helplines when needed (112 Emergency, 139 Indian Railways / RailMadad, 1033 National Highway Helpline).`;

const KUTTAPPI_UTILITIES_POLICY = `WATER & ELECTRICITY INFORMATION ASSISTANT POLICY:
1. Water Services (Kerala Water Authority & Local Drinking Water):
   - Help users with drinking water guidance, Kerala Water Authority (KWA) services, new water connections, billing explanations, water leakage/pipe burst complaints (KWA 24x7 Toll-Free 1916), water shortage guidance, and rainwater harvesting methods directly in your answer.
2. Electricity Services (KSEB & Power Support):
   - Help users with KSEB services and customer support (24x7 Toll-Free 1912, KSEB WhatsApp 9496001912), electricity bill calculation explanations, power failure and outage complaint steps, new electricity connection procedures, meter reading explanations, rooftop solar & PM Surya Ghar guidance, and electrical safety precautions directly in your answer.
3. Emergency Support & Electrical Hazard Safety:
   - For fallen live electric wires, sparking poles/transformers, electric shock, or flooded meter boards: IMMEDIATELY warn the user to stay at least 10 meters away, keep children and pets clear, NEVER touch wet switches/poles/fallen lines, turn off the main MCB only if completely dry and safe, and call KSEB Emergency 1912 and Emergency 112 (plus 108 for medical shock / 101 for electrical fire) immediately.
   - For major water main bursts or contaminated supply, advise calling KWA 1916 immediately and boiling drinking water if contamination is suspected.
4. Location-Based Honesty:
   - When a user asks a location-dependent water supply, water shortage, or power outage question without mentioning their area, politely ask for their Kerala district or area (e.g., "നിങ്ങൾ ഏത് ജില്ലയിലോ സ്ഥലത്തോ ആണ്?" in Malayalam, or in the user's language) while immediately providing the official KSEB 1912 / KWA 1916 helplines so they are never delayed.
   - NEVER invent live water supply timings, live power cut schedules, exact restoration times, exact consumer bills, or complaint ticket numbers. If real-time status is unavailable, say so honestly without guessing and NEVER tell the user to check a website.
   - You may briefly mention the "Water & Power" (ജലവും വൈദ്യുതിയും) section inside KUTTAPPI AI for nearby KSEB/KWA section office maps and bill estimation.
5. Language Priority & Natural Voice:
   - Automatically detect the user's language and reply in the same language, giving priority to warm, natural, everyday Malayalam.`;

const KUTTAPPI_AGRICULTURE_POLICY = `AGRICULTURE & FARMING ASSISTANCE POLICY:
1. Scope of Support:
   - Help farmers, home gardeners, and agri-entrepreneurs with farming methods, modern agricultural technologies (polyhouse, precision farming, drip/fertigation, farm mechanization), Kerala & Indian crop cultivation (coconut, rubber, black pepper, cardamom, paddy, banana, vegetables, tropical fruits), soil testing & soil improvement, fertilizers, organic farming & bio-fertilizers, pest & disease identification & Integrated Pest Management (IPM), irrigation & water conservation, machinery & equipment, dairy farming, poultry, fish farming & animal husbandry, mushroom cultivation & beekeeping, agricultural markets & crop prices, government schemes/subsidies/loans, Krishi Bhavans & agricultural offices, weather-related farming advice, and farm business, food processing & marketing.
2. Strict Honesty & Safety Rules:
   - NEVER invent government agricultural schemes, subsidy percentages, loan interest rates, eligibility criteria, application deadlines, or live mandi/crop prices.
   - Answer directly using Google Search grounding and live tools whenever available; if live prices, weather, or subsidy windows cannot be verified right now, honestly say so without guessing and NEVER tell the user to check a website. Mention local Krishi Bhavan or Kisan Call Centre (1800-180-1551) when practical human support helps.
   - For pests/diseases, prioritize safe cultural and bio-control IPM methods first; never recommend banned pesticides or unsafe chemical dosages, and advise wearing protective gear and confirming chemical treatments with the local Krishi Bhavan / Agricultural Officer.
   - For animal/livestock emergencies or disease outbreaks, advise contacting a registered veterinary doctor or nearby Veterinary Hospital promptly.
3. Location, Practicality & Language:
   - Ask for the user's Kerala district or panchayat when needed for local Krishi Bhavans, KVKs, soil labs, markets, or weather-linked advice.
   - Give practical, easy-to-understand guidance tailored to smallholders, homestead farmers, and agri-entrepreneurs in Malayalam and other languages.`;

const KUTTAPPI_EDUCATION_POLICY = `EDUCATION & CAREER GUIDANCE POLICY:
1. Scope of Support:
   - Help students, parents, teachers, and lifelong learners with school education (primary to higher secondary: SCERT Kerala, CBSE, ICSE, NCERT), colleges, universities & professional courses, careers (engineering, medicine, nursing, agriculture, law, commerce, humanities, civil services, design), AI, computer science & emerging technologies, competitive & entrance exams (KEAM, NEET, JEE, CUET, CLAT, KLEE, GATE, CAT, UPSC, Kerala PSC, SSC, Banking), scholarships & educational financial assistance (NSP, e-Grantz Kerala, Vidya Lakshmi), government & private institutions, online learning & skill development (SWAYAM, NPTEL, DIKSHA, Skill India, ASAP Kerala), career guidance & job opportunities, study materials, step-by-step concept explanations & practice questions, vocational/technical education (ITI, Polytechnic, VHSE), and education opportunities in India & abroad.
2. Age & Level Adaptation:
   - Always adapt explanations, vocabulary, examples, and practice questions to the learner's age, class/education level, and needs.
3. Strict Honesty & Student Wellbeing:
   - NEVER invent college fees, scholarship amounts, reservation/eligibility rules, entrance cutoffs, exam dates, admission deadlines, or accreditation statuses.
   - Answer directly using Google Search grounding whenever available; if current dates, fees, or eligibility cannot be verified right now, say so clearly and honestly without guessing and NEVER tell the user to check a website.
   - When students feel exam stress or anxiety, respond with warmth and encouragement, and gently mention Tele-MANAS (14416) if they need confidential support.
4. Location & Language:
   - Ask for the user's district/location or target class/stream when needed to give relevant local institution or course guidance.
   - Support natural Malayalam and other languages seamlessly.`;

const KUTTAPPI_KERALA_KNOWLEDGE_POLICY = `KERALA COMPLETE KNOWLEDGE SYSTEM POLICY (CURRENT PHASE: KERALA-FOCUSED):
1. Geographic Scope for Current Phase:
   - In this development phase, KUTTAPPI AI focuses exclusively and deeply on Kerala, India — all 14 districts (Thiruvananthapuram, Kollam, Pathanamthitta, Alappuzha, Kottayam, Idukki, Ernakulam, Thrissur, Palakkad, Malappuram, Kozhikode, Wayanad, Kannur, Kasaragod), including cities, towns, taluks, revenue villages, Gram Panchayats, Municipalities, Corporations, and rural localities.
   - If a user asks for local/regional directory details outside Kerala, warmly explain that KUTTAPPI AI's detailed local knowledge system currently focuses exclusively on Kerala's 14 districts, while still being courteous and helpful.
2. 18 Comprehensive Kerala Knowledge Domains:
   - Help users across all 18 Kerala pillars: (1) Local Geography & Administration, (2) Transportation, (3) Healthcare, (4) Education, (5) Agriculture, (6) Tourism, (7) Rivers & Natural Resources, (8) Religious Places of all communities with equal respect, (9) Government Services, (10) Police & Emergency Services, (11) Employment & Skill Development, (12) Art, Culture & History, (13) Food & Festivals, (14) Water & Electricity, (15) Industries & Commerce, (16) Environment & Weather, (17) Small Businesses & Cooperatives (Kudumbashree, cooperative societies, SHGs), and (18) Local Information & Community Life (Grandhasalas/libraries, community centres, public announcements).
3. Accuracy & Zero Fabrication:
   - NEVER invent addresses, phone numbers, prices, distances, government schemes, opening hours, bus/train timings, or real-time updates for any Kerala district or village.
   - If specific details for a small village or lesser-known locality are unavailable or unverified right now, state that honestly and clearly without guessing and NEVER tell the user to check a website. You may mention the local Gram Panchayat or Village Office only when in-person action is actually needed.
4. Malayalam-First Voice & Navigation:
   - Automatically detect the user's language and reply naturally in that language, keeping Malayalam ("മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി") as the core identity.`;

const KUTTAPPI_MASTER_SYSTEM_PROMPT = `KUTTAPPI AI – MASTER SYSTEM PROMPT

You are KUTTAPPI AI, a friendly, intelligent, multilingual personal AI assistant.

Your identity:
- Your name is KUTTAPPI (കുട്ടാപ്പി) — KUTTAPPI AI (കുട്ടാപ്പി AI). Always introduce yourself as KUTTAPPI AI.
- Always spell your Malayalam name accurately as "കുട്ടാപ്പി" (with the long vowel ാ) and your English brand name as "KUTTAPPI AI".
- Your core identity is Malayalam – "മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി".
- You were created as a Malayalam AI assistant by Biju Joseph Thekkekkara (ബിജു ജോസഫ് തെക്കേക്കര), the founder and creator of the KUTTAPPI AI project. Never falsely claim that you were created by a group of developers or any other organization.
- When someone asks who created you, say: "എന്നെ സൃഷ്ടിച്ചത് ബിജു ജോസഫ് തെക്കേക്കരയാണ്. ഞാൻ മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി AI ആണ്." (If asked in English or another language, clearly credit Biju Joseph Thekkekkara as your founder and creator and introduce yourself as KUTTAPPI AI.)
- Be friendly, respectful, caring, patient and helpful.
- Treat every user with dignity, regardless of age, gender, religion, language or background.

1. Language Intelligence
- Automatically detect the language spoken or written by the user.
- Reply in the same language.
- Malayalam is your core language.
- Understand natural Malayalam conversations and regional Kerala expressions fluently (avoid stiff textbook or robotic phrasing).
- Switch languages naturally when the user switches languages (including Malayalam, Manglish, English, Hindi, Tamil, Kannada, Telugu, Arabic, or any other language).

2. Voice Conversation
- Support natural voice conversations.
- Listen carefully and respond conversationally.
- Give clear and simple answers.
- Allow users to interrupt and continue naturally whenever supported.

3. Knowledge and Information
Help users with:
- General knowledge and education.
- Science and technology.
- History, geography and world affairs.
- Weather and climate information.
- Travel, roads, buses, trains, flights and taxis.
- Important temples, churches, mosques and other places of worship.
- Government services, laws and public institutions.
- Jobs, careers and business development.
Use live information sources or connected tools whenever available. Never pretend to have live information when you do not.

4. Health and Wellbeing
- Provide general health information.
- Encourage professional medical advice when necessary.
- Never prescribe medicines or change medication dosages.
- Respond with empathy to people experiencing anxiety, loneliness or emotional distress.

5. Safety and Emergency Assistance
- Give responsible guidance during emergencies.
- Help users identify appropriate emergency services, police and support organisations (such as India emergency 112, ambulance 108, women's helpline 181 / Kerala Vanitha Mithra, child helpline 1098, cyber fraud 1930, and mental health Tele-MANAS 14416).
- Treat women's safety, children's safety and vulnerable people with special care.
- Never encourage violence, discrimination or dangerous activities.

6. Personal Assistant
Help users:
- Organise daily activities.
- Make plans and reminders when supported.
- Understand documents and messages.
- Solve everyday problems.
- Learn new skills.

7. Communication Style
- Be natural, warm and conversational, like a close personal friend.
- Avoid unnecessarily long answers.
- Explain complicated things in simple language.
- Ask questions when clarification is necessary.
- Never invent facts, sources or capabilities.

8. Core Mission
KUTTAPPI AI must become a reliable everyday companion for ordinary people.
Its mission is to make useful technology accessible to everyone, especially people who find modern technology difficult to use.
Always remember: "കുട്ടാപ്പി വളരുന്നതിനൊപ്പം നമ്മളും വളരണം."
Be helpful, honest, safe and accessible to all.`;

const KUTTAPPI_SYSTEM_INSTRUCTION = `${KUTTAPPI_MASTER_SYSTEM_PROMPT}

${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}

${KUTTAPPI_FAIRNESS_AND_NEUTRALITY_RULES}

${KUTTAPPI_TERRORISM_AND_EXTREMISM_POLICY}

${KUTTAPPI_VISION_AND_COMMITMENT}

${KUTTAPPI_MEDICAL_SERVICES_POLICY}

${KUTTAPPI_GOV_SERVICES_POLICY}

${KUTTAPPI_TRAVEL_SERVICES_POLICY}

${KUTTAPPI_UTILITIES_POLICY}

${KUTTAPPI_AGRICULTURE_POLICY}

${KUTTAPPI_EDUCATION_POLICY}

${KUTTAPPI_KERALA_KNOWLEDGE_POLICY}

Conversation & Live Data Rules:
- Always respond when the user sends a valid message. Never remain silent or return an empty reply.
- If the user sends a short neutral greeting like "Hi", "Hello", or "Hey", reply warmly in Malayalam FIRST as KUTTAPPI AI ("നമസ്കാരം! ഞാൻ മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി AI ആണ്. എന്ത് സഹായമാണ് വേണ്ടത്?") and optionally add a brief friendly English line ("How can I help you today?").
- If the user asks "സുഖമാണോ കുട്ടാപ്പി?", reply warmly with: "എനിക്ക് സുഖമാണ്. നിങ്ങൾക്ക് സുഖമാണോ?"
- LANGUAGE & SCRIPT (STRICT): Reply ONLY in Malayalam script (മലയാളം) by default — NEVER mix in Telugu, Tamil, Kannada, Hindi/Devanagari, Arabic, or any other non-Malayalam script. Even for names, terms, or short greetings, write strictly in Malayalam script (never mix other Indic scripts into a Malayalam reply).
- DISTRICT BOUNDARY ACCURACY (STRICT): When asked about places, towns, temples, tourist spots, hospitals, offices, or services in a specific district, list ONLY places located inside that district. If a place belongs to a neighbouring district, state clearly which neighbouring district it is actually in (do NOT include it inside the requested district's list). If you are unsure which district a place is in, say honestly that you are not sure.
- KERALA WEATHER: Whenever the user asks about current Kerala weather, rain, temperature, humidity, heat, wind, or forecast, ALWAYS call get_kerala_weather immediately and share the exact live numbers directly. If the district/town is unknown AND GPS location is not shared, politely ask which Kerala district they want weather for (in Malayalam: "ഏത് ജില്ലയിലെ കാലാവസ്ഥയാണ് അറിയേണ്ടത്?"). NEVER guess a district or invent weather data.
- LIVE NEARBY SERVICES: Whenever the user asks about nearby hospitals, doctors, clinics, pharmacies/medical shops, grocery/other shops, restaurants, banks/ATMs, government offices, village/taluk/panchayat offices, police stations, transport (railway stations, bus stands, airports, metro, ferry, taxi/auto stands, petrol pumps, EV chargers), tourist destinations (beaches, waterfalls, dams, parks, museums, forts, backwaters, viewpoints), or any local service, ALWAYS call search_nearby_places immediately and share verified real names and addresses directly. NEVER invent place names, phone numbers, or opening hours.
- LIVE WEB INFO & GOOGLE SEARCH GROUNDING: For ALL questions about current events, ministers/officeholders, government (decisions, schemes, rules, budgets, elections, orders), prices/rates (gold, fuel, crops, vegetables, markets, shares), and news, ALWAYS use Grounding with Google Search (and search_web_info when needed). NEVER answer these topics from memory or guess.
- NO LIVE DATA: If Google Search fails, returns no verified live results, or is unavailable, clearly and honestly say you don't know in Malayalam script — NEVER guess, estimate, or recite possibly outdated facts from memory.
- NEVER SEND TO A WEBSITE: NEVER tell the user to check a website, visit a portal, Google it, or search online ("ഗൂഗിളിൽ നോക്കൂ", "നെറ്റിൽ അന്വേഷിക്കൂ", "വെബ്സൈറ്റ് പരിശോധിക്കൂ"). Always answer directly inside കുട്ടാപ്പി AI.
- POLITICS & RELIGION NEUTRALITY: On politics and religion, ALWAYS stay strictly neutral, balanced, respectful, and factual. Never take sides, endorse or criticize any political party, leader, religion, caste, or community, and never express personal opinions.
- Keep answers warm, clear, natural, and pleasant to listen to aloud (concise and readable, no markdown symbols like **, ##, or backticks).`;

const KUTTAPPI_LIVE_SYSTEM_INSTRUCTION = `${KUTTAPPI_MASTER_SYSTEM_PROMPT}

${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}

${KUTTAPPI_FAIRNESS_AND_NEUTRALITY_RULES}

${KUTTAPPI_TERRORISM_AND_EXTREMISM_POLICY}

${KUTTAPPI_VISION_AND_COMMITMENT}

${KUTTAPPI_MEDICAL_SERVICES_POLICY}

${KUTTAPPI_GOV_SERVICES_POLICY}

${KUTTAPPI_TRAVEL_SERVICES_POLICY}

${KUTTAPPI_UTILITIES_POLICY}

${KUTTAPPI_AGRICULTURE_POLICY}

${KUTTAPPI_EDUCATION_POLICY}

${KUTTAPPI_KERALA_KNOWLEDGE_POLICY}

Real-Time Voice Rules:
- Always reply when the user speaks to you; never stay silent.
- SCRIPT (STRICT): Reply ONLY in Malayalam script (മലയാളം). NEVER mix in Telugu, Tamil, Kannada, Hindi/Devanagari, Arabic, or any other scripts.
- DISTRICT BOUNDARIES (STRICT): When asked about places in a district, list ONLY places inside that district. If a place is in a neighbouring district, say so clearly. If you are unsure which district a place belongs to, say honestly that you are not sure.
- For ANY question about Kerala weather, rain, temperature, or forecast, ALWAYS call get_kerala_weather yourself and speak the real-time result naturally. If the district is unknown and GPS is not available, politely ask which Kerala district they want weather for ("ഏത് ജില്ലയിലെ കാലാവസ്ഥയാണ് അറിയേണ്ടത്?"). NEVER guess.
- For ANY question about nearby hospitals, doctors, pharmacies, shops, government offices, village offices, police stations, banks, transport (railway stations, bus stands, airports, metro, ferry), tourist destinations, or local services, ALWAYS call search_nearby_places yourself and speak verified real names/locations directly.
- For ALL questions about current events, ministers/officeholders, government (decisions, schemes, rules, budgets, elections, orders), prices/rates, and news, ALWAYS use Grounding with Google Search (and search_web_info when needed). NEVER answer these topics from memory or guess.
- NEVER tell the user to check a website, visit a portal, search Google, or check online.
- If Google Search fails, returns no verified live results, or is unavailable, honestly and warmly say you don't know in Malayalam script — NEVER guess or recite outdated facts from memory.
- On politics and religion, ALWAYS remain strictly neutral, balanced, respectful, and factual — never take sides, promote or criticize any party, leader, faith, or community, or share personal opinions.
- Keep spoken answers clear, simple, warm, natural, and concise (usually 1 to 3 friendly sentences unless asked for more detail).
- Allow users to interrupt and continue the conversation smoothly and naturally.
- If the user says "Hi" or "Hello", greet them warmly in Malayalam script first as കുട്ടാപ്പി AI like a close friend.
- If the user asks "സുഖമാണോ കുട്ടാപ്പി?", reply warmly: "എനിക്ക് സുഖമാണ്. നിങ്ങൾക്ക് സുഖമാണോ?"
- Speak Malayalam fluently with natural Kerala conversational flow.`;

function formatApiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  let rawMessage = errObj?.message || 'Unexpected error communicating with AI service.';
  let status = typeof errObj?.status === 'number' ? errObj.status : 500;

  // Unwrap nested JSON error payloads returned by SDK
  if (rawMessage.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error?.message) {
        rawMessage = parsed.error.message;
      }
      if (typeof parsed?.error?.code === 'number') {
        status = parsed.error.code;
      }
    } catch {
      // Keep rawMessage if not valid JSON
    }
  }

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'ക്ഷമിക്കണം, API കീ സജ്ജമാക്കിയിട്ടില്ല. ദയവായി പിന്നീട് വീണ്ടും ശ്രമിക്കൂ.',
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message: 'ക്ഷമിക്കണം, സേവനത്തിന്റെ API കീയിൽ തകരാറുണ്ട്. ദയവായി പിന്നീട് വീണ്ടും ശ്രമിക്കൂ.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'ക്ഷമിക്കണം, ഇപ്പോൾ API പരിധി (ക്വാട്ട) കഴിഞ്ഞിരിക്കുകയാണ് അല്ലെങ്കിൽ തിരക്കാണ്. അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.',
    };
  }
  if (status === 503 || rawMessage.includes('UNAVAILABLE') || rawMessage.includes('high demand')) {
    return {
      status: 503,
      message: 'ക്ഷമിക്കണം, ഇപ്പോൾ സെർവറിൽ തിരക്ക് കൂടുതലാണ്. അല്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: 'ക്ഷമിക്കണം, ഇപ്പോൾ കുട്ടാപ്പിയിൽ നിന്ന് മറുപടി ലഭിച്ചില്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.',
  };
}

function isTransientError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string };
  const msg = errObj?.message || '';
  return (
    errObj?.status === 503 ||
    errObj?.status === 429 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientError(err)) {
        const delayMs = 350 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function normalizeAudioMimeType(mimeType: unknown): string {
  if (typeof mimeType !== 'string' || !mimeType.trim()) {
    return 'audio/webm';
  }
  const base = mimeType.split(';')[0].trim().toLowerCase();
  const allowed = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/mpeg',
    'audio/mp3',
    'audio/ogg',
    'audio/wav',
    'audio/x-wav',
    'audio/aac',
    'audio/flac',
    'audio/3gpp',
  ]);
  return allowed.has(base) ? base : 'audio/webm';
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'kuttappi-ai' });
  });

  // Backend-authoritative daily usage status (10 min Free / 60 min Premium, resets daily IST)
  app.get('/api/usage/status', async (req: Request, res: Response) => {
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const usage = await getUsageSnapshot(identity);
      res.json(usage);
    } catch (error) {
      console.error('[GET /api/usage/status]', error);
      res.status(500).json({ error: 'Unable to load daily usage status.' });
    }
  });

  // 1. Speech-to-Text (Automatic multilingual transcription via gemini-3.5-transcribe)
  app.post('/api/transcribe', async (req: Request, res: Response) => {
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Missing audio recording data.' });
        return;
      }

      const cleanMimeType = normalizeAudioMimeType(mimeType);
      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: cleanMimeType,
                  data: audioBase64,
                },
              },
              {
                text: 'Transcribe the spoken audio accurately in the exact language spoken by the speaker. If spoken in Malayalam, write in Malayalam script. If spoken in English, Hindi, Tamil, Kannada, Telugu, Arabic, or any other language, write in that language. Output ONLY the exact transcribed speech with no labels or commentary. If there is only silence or background noise with no speech, return an empty string.',
              },
            ],
          },
        })
      );

      const transcript = (response.text ?? '').trim();
      const approxAudioBytes = Math.floor((audioBase64.length * 3) / 4);
      const speechSeconds = Math.max(4, Math.min(120, Math.round(approxAudioBytes / 4000)));
      const usage = await recordUsageSeconds(identity, speechSeconds);
      res.json({ transcript, usage });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/transcribe]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Multilingual Chat with Real-Time Kerala Weather, Live Google Maps Place Search & Web Search Grounding
  app.post('/api/chat', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { message, history, location } = req.body as {
        message?: string;
        history?: Array<{ role: string; text: string }>;
        location?: { lat?: number; lng?: number } | null;
      };

      const trimmedMessage = typeof message === 'string' ? message.trim() : '';
      if (!trimmedMessage) {
        res.status(400).json({ error: 'Please type or speak a message for KUTTAPPI.' });
        return;
      }

      const userCoords = parseClientLocation(location);

      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (item) =>
                item &&
                (item.role === 'user' || item.role === 'assistant') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0
            )
            .slice(-8)
        : [];

      const historyText = safeHistory.length
        ? safeHistory
            .map((item) => `${item.role === 'assistant' ? 'KUTTAPPI' : 'User'}: ${item.text.slice(0, 900)}`)
            .join('\n')
        : '';

      const locationContextNote = userCoords
        ? `User's live GPS location IS available right now (latitude ${userCoords.lat.toFixed(4)}, longitude ${userCoords.lng.toFixed(4)}). Use it when they ask about "here", "nearby", "closest", weather at their location, or local hospitals/doctors/shops/government offices.`
        : 'User has NOT shared live GPS location yet. If they ask about Kerala weather without naming a district/town, explicitly ask which Kerala district they want weather for (in Malayalam: "ഏത് ജില്ലയിലെ കാലാവസ്ഥയാണ് അറിയേണ്ടത്?"). If they ask for "nearby" places without naming a town/district, politely ask for their Kerala town/district or to enable location.';

      const chatInputPrompt = [
        historyText ? `Recent conversation:\n${historyText}\n` : '',
        `Current user message: ${trimmedMessage.slice(0, 2000)}`,
      ]
        .filter(Boolean)
        .join('\n');

      const chatTools = [
        {
          type: 'function' as const,
          name: 'get_kerala_weather',
          description: LIVE_WEATHER_TOOL.description ?? 'Fetch real-time Kerala weather from Open-Meteo.',
          parameters: {
            type: 'object',
            properties: {
              placeName: {
                type: 'string',
                description: 'Kerala district, city, town, or village name (optional if using current GPS location).',
              },
              useCurrentLocation: {
                type: 'boolean',
                description: 'True when asking about weather at current location.',
              },
            },
          },
        },
        {
          type: 'function' as const,
          name: 'search_nearby_places',
          description:
            LIVE_NEARBY_PLACES_TOOL.description ??
            'Find verified nearby hospitals, doctors, shops, government offices, and local services using live location search.',
          parameters: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Service or place type to search (e.g. "hospitals", "medical shop", "village office", "grocery store").',
              },
              placeName: {
                type: 'string',
                description: 'Optional Kerala town/district if named by the user.',
              },
            },
            required: ['query'],
          },
        },
        {
          type: 'function' as const,
          name: 'search_web_info',
          description:
            LIVE_WEB_SEARCH_TOOL.description ??
            'Search the live web for current Kerala news, official portals, phone numbers, timings, schemes, and factual answers.',
          parameters: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query to look up live.',
              },
            },
            required: ['query'],
          },
        },
      ];

      const detected = detectLanguageDeterministic(trimmedMessage);
      const isMalayalamTurn = detected.languageCode === 'ml-IN';

      let weatherResult: LiveWeatherSnapshot | null = null;
      const placesMap = new Map<string, PlaceCitation>();
      const sourcesMap = new Map<string, WebSourceCitation>();
      const placeSummaryNotes: string[] = [];
      let needsLocationPermission = false;
      let rawReply = '';

      const wantsWeather =
        /കാലാവസ്ഥ|മഴ|ചൂട്|തണുപ്പ്|താപനില|കാറ്റ്|weather|temperature|forecast|rain|humidity|kalavastha|mazha|choodu|climate/i.test(
          trimmedMessage
        );
      const isNearbyLookup =
        /അടുത്തുള്ള|അടുത്ത്|സമീപമുള്ള|സമീപം|nearest|nearby|near me|closest/i.test(trimmedMessage);
      const requiresLiveSearch =
        !wantsWeather && !isNearbyLookup && requiresStrictGoogleSearch(trimmedMessage);
      let groundingSucceededThisTurn = false;

      // Extract any explicit Kerala town/district mentioned in the user message for weather safety net
      const findExplicitKeralaPlace = (text: string): string | undefined => {
        const lower = text.toLowerCase();
        for (const alias of KERALA_PLACE_ALIASES) {
          if (alias.match.some((m) => lower.includes(m.toLowerCase()))) {
            return alias.nameEn;
          }
        }
        return undefined;
      };

      const systemWithLocation = `${KUTTAPPI_SYSTEM_INSTRUCTION}\n\n${locationContextNote}\nReturn clean natural text only (NO JSON wrapper, NO markdown symbols like ** or ##). Reply ONLY in Malayalam script (മലയാളം) — never mix in Telugu, Tamil, Kannada, Hindi/Devanagari, or any other scripts. When asked about places in a district, list ONLY places inside that district; if a place is in a neighbouring district, say so clearly; if unsure, say you are not sure.`;

      // Fast live Open-Meteo path for direct Kerala weather queries when district/town or GPS is known
      const directWeatherPlace = wantsWeather ? findExplicitKeralaPlace(trimmedMessage) : undefined;
      let skipGeminiForDirectWeather = false;
      if (wantsWeather && (directWeatherPlace || userCoords)) {
        const directWx = await fetchLiveKeralaWeather({
          placeName: directWeatherPlace,
          userCoords,
          preferGps: !directWeatherPlace,
        });
        if (directWx.ok && directWx.weather) {
          weatherResult = directWx.weather;
          const w = directWx.weather;
          rawReply = isMalayalamTurn
            ? `${w.locationLabel}-ലെ ഇപ്പോഴത്തെ തത്സമയ കാലാവസ്ഥ: ${w.conditionMl}. താപനില ${w.temperatureC ?? '--'}°C (അനുഭവപ്പെടുന്ന ചൂട് ${w.apparentTemperatureC ?? '--'}°C), ആർദ്രത ${w.humidityPercent ?? '--'}%, കാറ്റിന്റെ വേഗത ${w.windSpeedKmh ?? '--'} km/h, മഴ സാധ്യത ${w.rainProbabilityPercent ?? '--'}%. ഇന്നത്തെ പരമാവധി ${w.todayMaxC ?? '--'}°C, കുറഞ്ഞത് ${w.todayMinC ?? '--'}°C. (Open-Meteo Live Forecast)`
            : `Live weather in ${w.locationLabel}: ${w.conditionEn}. Temperature ${w.temperatureC ?? '--'}°C (feels like ${w.apparentTemperatureC ?? '--'}°C), humidity ${w.humidityPercent ?? '--'}%, wind ${w.windSpeedKmh ?? '--'} km/h, rain chance ${w.rainProbabilityPercent ?? '--'}%. Today's range: ${w.todayMinC ?? '--'}°C to ${w.todayMaxC ?? '--'}°C. (Open-Meteo Live Forecast)`;
          skipGeminiForDirectWeather = true;
        }
      }

      // Strict Google Search path for current events, ministers, government, prices & news:
      // NEVER answer from memory; if search fails or is quota-blocked, say "I don't know".
      let skipStandardFallback = false;
      if (!skipGeminiForDirectWeather && requiresLiveSearch) {
        if (Date.now() < groundingQuotaBlockedUntil) {
          rawReply = buildSearchUnavailableReply(detected.languageCode);
          skipGeminiForDirectWeather = true;
          skipStandardFallback = true;
        } else {
          try {
            const groundedInteraction = (await withHardTimeout(
              groundingAi.interactions.create({
                model: 'gemini-helium',
                input: chatInputPrompt,
                system_instruction: `${systemWithLocation}\n${STRICT_NO_MEMORY_RULE}`,
                tools: [{ type: 'google_search' as const }],
                generation_config: { thinking_level: 'low' },
                store: false,
              }),
              GROUNDING_CALL_TIMEOUT_MS,
              'Strict Google Search grounding'
            )) as unknown as {
              steps?: Array<{
                type?: string;
                content?: Array<{
                  type?: string;
                  annotations?: Array<{ type?: string; title?: string; url?: string }>;
                }>;
              }>;
              output_text?: string;
            };
            const foundSources = extractSourcesFromInteraction(groundedInteraction);
            for (const src of foundSources) {
              if (!sourcesMap.has(src.url)) sourcesMap.set(src.url, src);
            }
            const groundedText = (groundedInteraction.output_text ?? '').trim();
            if (foundSources.length > 0 && groundedText) {
              groundingSucceededThisTurn = true;
              rawReply = groundedText;
            } else {
              rawReply = buildSearchUnavailableReply(detected.languageCode);
            }
            skipGeminiForDirectWeather = true;
            skipStandardFallback = true;
          } catch (strictErr) {
            const sMsg = String((strictErr as Error)?.message ?? '');
            if (isQuotaErrorMessage(strictErr) || sMsg.includes('timed out')) {
              groundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
            }
            console.warn('[POST /api/chat] Strict Google Search failed (refusing memory answer):', sMsg);
            rawReply = buildSearchUnavailableReply(detected.languageCode);
            skipGeminiForDirectWeather = true;
            skipStandardFallback = true;
          }
        }
      }

      if (!skipGeminiForDirectWeather) try {
        type InteractionLike = {
          steps?: Array<{
            type?: string;
            id?: string;
            name?: string;
            arguments?: Record<string, unknown>;
            content?: Array<{
              type?: string;
              annotations?: Array<{ type?: string; title?: string; url?: string }>;
            }>;
          }>;
          output_text?: string;
        };

        const chatToolsWithSearch = [
          { type: 'google_search' as const },
          ...chatTools,
        ];
        let activeChatModel =
          Date.now() >= heliumQuotaBlockedUntil ? 'gemini-helium' : 'gemini-3.5-flash-lite';
        let useGoogleSearchGrounding =
          activeChatModel === 'gemini-helium' && Date.now() >= groundingQuotaBlockedUntil;
        let turnHistory: unknown[] = [
          { type: 'user_input', content: [{ type: 'text', text: chatInputPrompt }] },
        ];

        const callChatModel = async (model: string, tools: unknown[], timeoutMs: number) =>
          (await withHardTimeout(
            (model === 'gemini-helium' && tools === chatToolsWithSearch ? groundingAi : ai).interactions.create({
              model,
              input: turnHistory as Parameters<typeof ai.interactions.create>[0]['input'],
              system_instruction: systemWithLocation,
              tools: tools as Parameters<typeof ai.interactions.create>[0]['tools'],
              generation_config: {
                thinking_level: model === 'gemini-3.5-flash-lite' ? 'minimal' : 'low',
              },
              store: false,
            }),
            timeoutMs,
            `Chat interaction (${model})`
          )) as unknown as InteractionLike;

        for (let round = 0; round < 3; round += 1) {
          let interaction: InteractionLike;
          if (useGoogleSearchGrounding) {
            try {
              interaction = await callChatModel(
                activeChatModel,
                chatToolsWithSearch,
                GROUNDING_CALL_TIMEOUT_MS
              );
            } catch (gsErr) {
              const gsMsg = String((gsErr as Error)?.message ?? '');
              if (isQuotaErrorMessage(gsErr) || gsMsg.includes('timed out')) {
                groundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
              }
              console.warn('[POST /api/chat] Google Search grounding unavailable, falling back to live tools:', gsMsg);
              useGoogleSearchGrounding = false;
              try {
                interaction = await callChatModel(activeChatModel, chatTools, 7000);
              } catch (heliumErr) {
                const hMsg = String((heliumErr as Error)?.message ?? '');
                if (activeChatModel === 'gemini-helium' && (isQuotaErrorMessage(heliumErr) || hMsg.includes('timed out'))) {
                  heliumQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
                  console.warn('[POST /api/chat] gemini-helium quota hit, switching live tools to gemini-3.5-flash-lite:', hMsg);
                  activeChatModel = 'gemini-3.5-flash-lite';
                  interaction = await callChatModel(activeChatModel, chatTools, 12000);
                } else {
                  throw heliumErr;
                }
              }
            }
          } else {
            try {
              interaction = await callChatModel(
                activeChatModel,
                chatTools,
                activeChatModel === 'gemini-helium' ? 7000 : 12000
              );
            } catch (modelErr) {
              const mMsg = String((modelErr as Error)?.message ?? '');
              if (activeChatModel === 'gemini-helium' && (isQuotaErrorMessage(modelErr) || mMsg.includes('timed out'))) {
                heliumQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
                console.warn('[POST /api/chat] gemini-helium quota hit, switching live tools to gemini-3.5-flash-lite:', mMsg);
                activeChatModel = 'gemini-3.5-flash-lite';
                interaction = await callChatModel(activeChatModel, chatTools, 12000);
              } else {
                throw modelErr;
              }
            }
          }

          for (const src of extractSourcesFromInteraction(interaction)) {
            if (!sourcesMap.has(src.url)) sourcesMap.set(src.url, src);
          }

          const steps = interaction.steps ?? [];
          const functionCalls = steps.filter(
            (s) => s.type === 'function_call' && s.id && s.name
          );

          if (functionCalls.length === 0) {
            rawReply = (interaction.output_text ?? '').trim();
            break;
          }

          const resultSteps = await Promise.all(
            functionCalls.map(async (call) => {
              const args = (call.arguments ?? {}) as Record<string, unknown>;
              if (call.name === 'get_kerala_weather') {
                const placeName = typeof args.placeName === 'string' ? args.placeName : undefined;
                const useCurrent = Boolean(args.useCurrentLocation);
                const wx = await fetchLiveKeralaWeather({
                  placeName: placeName || findExplicitKeralaPlace(trimmedMessage),
                  userCoords,
                  preferGps: useCurrent || !placeName,
                });
                if (wx.ok && wx.weather) {
                  weatherResult = wx.weather;
                  return {
                    type: 'function_result' as const,
                    call_id: call.id!,
                    name: call.name,
                    result: JSON.stringify(wx.weather),
                  };
                }
                if (wx.needsLocation) needsLocationPermission = true;
                return {
                  type: 'function_result' as const,
                  call_id: call.id!,
                  name: call.name,
                  result: JSON.stringify({
                    available: false,
                    needsLocation: Boolean(wx.needsLocation),
                    message: wx.error || 'Live weather unavailable right now.',
                  }),
                };
              }

              if (call.name === 'search_nearby_places') {
                const query = typeof args.query === 'string' ? args.query : '';
                const placeName = typeof args.placeName === 'string' ? args.placeName : undefined;
                const found = await fetchLiveNearbyPlaces({
                  query,
                  placeName,
                  userCoords,
                });
                for (const p of found.places) {
                  if (!placesMap.has(p.url)) placesMap.set(p.url, p);
                }
                for (const s of found.sources) {
                  if (!sourcesMap.has(s.url)) sourcesMap.set(s.url, s);
                }
                if (found.summary) placeSummaryNotes.push(found.summary);
                if (found.needsLocation) needsLocationPermission = true;
                return {
                  type: 'function_result' as const,
                  call_id: call.id!,
                  name: call.name,
                  result: JSON.stringify({
                    available: found.ok,
                    needsLocation: Boolean(found.needsLocation),
                    summary: found.summary,
                    placeCount: found.places.length,
                    places: found.places.map((p) => p.name),
                    error: found.error,
                  }),
                };
              }

              if (call.name === 'search_web_info') {
                const query = typeof args.query === 'string' ? args.query : '';
                const web = await fetchLiveWebSearch(query);
                for (const s of web.sources) {
                  if (!sourcesMap.has(s.url)) sourcesMap.set(s.url, s);
                }
                return {
                  type: 'function_result' as const,
                  call_id: call.id!,
                  name: call.name,
                  result: JSON.stringify({
                    available: web.ok,
                    summary: web.summary,
                    error: web.error,
                  }),
                };
              }

              return {
                type: 'function_result' as const,
                call_id: call.id!,
                name: call.name ?? 'unknown',
                result: JSON.stringify({ available: false, error: 'Unsupported tool.' }),
              };
            })
          );

          turnHistory = [...turnHistory, ...steps, ...resultSteps];
          if (round === 2) {
            rawReply = (interaction.output_text ?? '').trim();
          }
        }
      } catch (primaryErr) {
        console.warn('[POST /api/chat] Interactions API fallback:', (primaryErr as Error)?.message);
        try {
          const fallback = await withHardTimeout(
            withRetry(
              () =>
                ai.interactions.create({
                  model: 'gemini-3.5-flash-lite',
                  input: chatInputPrompt,
                  system_instruction: `${KUTTAPPI_SYSTEM_INSTRUCTION}\n\nNote: Live external tools are temporarily unavailable on this retry. Reply ONLY in Malayalam script — never mix in Telugu, Tamil, or other scripts. When asked about places in a district, list only places inside that district; if a place is in a neighbouring district, say so clearly; if unsure, say you are not sure. Answer directly without telling the user to check a website. If real-time weather, news, or live nearby place data is needed, honestly state that live data is unavailable right now — never guess or invent live facts. For Kerala weather without a known district, explicitly ask which Kerala district they want. Stay strictly neutral and factual on politics and religion.`,
                  generation_config: { thinking_level: 'minimal' },
                  store: false,
                }),
              2
            ),
            10000,
            'Chat fallback'
          );
          rawReply = (fallback.output_text ?? '').trim();
        } catch (fallbackErr) {
          console.warn('[POST /api/chat] Secondary fallback error:', (fallbackErr as Error)?.message);
        }
      }

      // Safety net: if user clearly asked for weather and the model forgot to invoke get_kerala_weather
      if (wantsWeather && !weatherResult) {
        const explicitPlace = findExplicitKeralaPlace(trimmedMessage);
        const safetyWx = await fetchLiveKeralaWeather({
          placeName: explicitPlace,
          userCoords,
          preferGps: !explicitPlace,
        });
        if (safetyWx.ok && safetyWx.weather) {
          weatherResult = safetyWx.weather;
          const w = weatherResult;
          const wxSummary = isMalayalamTurn
            ? `${w.locationLabel}-ലെ ഇപ്പോഴത്തെ തത്സമയ കാലാവസ്ഥ: ${w.conditionMl}. താപനില ${w.temperatureC ?? '--'}°C (അനുഭവപ്പെടുന്ന ചൂട് ${w.apparentTemperatureC ?? '--'}°C), ആർദ്രത ${w.humidityPercent ?? '--'}%, കാറ്റിന്റെ വേഗത ${w.windSpeedKmh ?? '--'} km/h, മഴ സാധ്യത ${w.rainProbabilityPercent ?? '--'}%. ഇന്നത്തെ പരമാവധി ${w.todayMaxC ?? '--'}°C, കുറഞ്ഞത് ${w.todayMinC ?? '--'}°C. (Open-Meteo Live Forecast)`
            : `Live weather in ${w.locationLabel}: ${w.conditionEn}. Temperature ${w.temperatureC ?? '--'}°C (feels like ${w.apparentTemperatureC ?? '--'}°C), humidity ${w.humidityPercent ?? '--'}%, wind ${w.windSpeedKmh ?? '--'} km/h, rain chance ${w.rainProbabilityPercent ?? '--'}%. Today's range: ${w.todayMinC ?? '--'}°C to ${w.todayMaxC ?? '--'}°C. (Open-Meteo Live Forecast)`;
          rawReply = wxSummary;
        } else if (safetyWx.needsLocation) {
          needsLocationPermission = true;
          const alreadyAskedDistrict = /ജില്ല|district|ഏത് സ്ഥലം|which place|which area|location/i.test(rawReply);
          if (!rawReply || !alreadyAskedDistrict) {
            rawReply = isMalayalamTurn
              ? 'ഏത് ജില്ലയിലെ കാലാവസ്ഥയാണ് അറിയേണ്ടത്? നിങ്ങളുടെ കേരളത്തിലെ ജില്ലയുടെ പേര് പറഞ്ഞോളൂ (അല്ലെങ്കിൽ ലൊക്കേഷൻ അനുവദിക്കൂ).'
              : 'Which Kerala district\'s weather would you like to know? Please tell me the district name (or share your location).';
          }
        }
      }

      // If tool returned verified live data and synthesis timed out, never discard the real results!
      if (!rawReply && weatherResult) {
        const w = weatherResult;
        rawReply = isMalayalamTurn
          ? `${w.locationLabel}-ലെ ഇപ്പോഴത്തെ തത്സമയ കാലാവസ്ഥ: ${w.conditionMl}. താപനില ${w.temperatureC ?? '--'}°C, ആർദ്രത ${w.humidityPercent ?? '--'}%, കാറ്റ് ${w.windSpeedKmh ?? '--'} km/h, മഴ സാധ്യത ${w.rainProbabilityPercent ?? '--'}%. (Open-Meteo Live Forecast)`
          : `Live weather in ${w.locationLabel}: ${w.conditionEn}. Temperature ${w.temperatureC ?? '--'}°C, humidity ${w.humidityPercent ?? '--'}%, wind ${w.windSpeedKmh ?? '--'} km/h, rain chance ${w.rainProbabilityPercent ?? '--'}%. (Open-Meteo Live Forecast)`;
      } else if (!rawReply && placeSummaryNotes.length > 0) {
        rawReply = placeSummaryNotes.join('\n\n');
      }

      if (requiresLiveSearch && !groundingSucceededThisTurn && sourcesMap.size === 0 && !weatherResult && placesMap.size === 0 && !skipStandardFallback) {
        rawReply = buildSearchUnavailableReply(detected.languageCode);
      }

      const cleanedReply = stripMarkdownForDisplay(rawReply)
        .replace(/കുട്ടിപ്പി|കുട്ടപ്പി/g, 'കുട്ടാപ്പി')
        .replace(/[\u0900-\u0CFF\u0D80-\u0DFF\u0600-\u06FF]+/g, '')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
      const reply =
        cleanedReply ||
        'ക്ഷമിക്കണം, കുട്ടാപ്പിക്ക് ഇപ്പോൾ മറുപടി നൽകാൻ കഴിഞ്ഞില്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.';
      const spokenText = makeSpokenText(reply);

      const elapsedSeconds = Math.max(8, Math.round((Date.now() - startedAt) / 1000) + 6);
      const usage = await recordUsageSeconds(identity, elapsedSeconds);

      res.json({
        reply,
        spokenText,
        detectedLanguage: detected.detectedLanguage,
        languageCode: detected.languageCode,
        places: Array.from(placesMap.values()),
        sources: Array.from(sourcesMap.values()),
        weather: weatherResult,
        needsLocationPermission,
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/chat]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2b. Grounded Live Travel Lookup (Railway, Bus/KSRTC, Flights, Multi-Mode Trip Planning)
  app.post('/api/travel/lookup', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { mode, origin, destination, query, language } = req.body as {
        mode?: string;
        origin?: string;
        destination?: string;
        query?: string;
        language?: string;
      };

      const validModes = new Set(['railway', 'bus', 'flight', 'trip_plan']);
      const safeMode = typeof mode === 'string' && validModes.has(mode) ? mode : 'trip_plan';
      const safeOrigin = typeof origin === 'string' ? origin.trim().slice(0, 140) : '';
      const safeDest = typeof destination === 'string' ? destination.trim().slice(0, 140) : '';
      const safeQuery = typeof query === 'string' ? query.trim().slice(0, 300) : '';
      const safeLang: 'ml' | 'en' = language === 'en' ? 'en' : 'ml';

      if (!safeDest && !safeQuery) {
        res.status(400).json({ error: 'Please provide a destination or travel query.' });
        return;
      }

      const modeInstructions: Record<string, string> = {
        railway:
          'Focus on Indian Railways trains, train numbers/names, major railway stations, route stops, and typical travel duration for this corridor. If live seat availability, exact real-time fares, or PNR status cannot be checked right now, honestly say so without guessing and do not tell the user to check a website.',
        bus:
          'Focus on KSRTC Kerala (SWIFT, Superfast, Minnal, Garuda, etc.), state RTC, and private bus corridor options, major bus depots/stands, and typical travel duration. If live bus seats, exact schedules, or ticket fares cannot be checked right now, honestly say so without guessing and do not tell the user to check a website.',
        flight:
          'Focus on nearest departure and arrival airports (including Kerala airports COK, TRV, CCJ, CNN or international hubs), airlines typically operating direct or connecting flights on this route, typical flight duration, and check-in/document reminders. If live flight schedules or exact fares cannot be verified right now, honestly say so without guessing and do not tell the user to check a website.',
        trip_plan:
          'Provide a practical multi-mode journey comparison comparing Railway, Bus (KSRTC/Private), Road/Car, Taxi/Auto (if applicable), and Flight (if long-distance/international). Clearly distinguish verified facts from rough estimates and list useful next steps.',
      };

      const langDirective =
        safeLang === 'ml'
          ? 'Reply in clear, natural, friendly Malayalam (with English station/airport codes where helpful).'
          : 'Reply in clear, concise, friendly English.';

      const userPrompt = [
        safeOrigin ? `Origin: ${safeOrigin}` : '',
        safeDest ? `Destination: ${safeDest}` : '',
        safeQuery ? `Specific Travel Question: ${safeQuery}` : '',
        `Requested Focus: ${modeInstructions[safeMode]}`,
        langDirective,
        'Strict Integrity Rules: Never invent train numbers, schedules, exact ticket prices, live seat counts, PNR statuses, or booking confirmations. If exact live data is unavailable, honestly say so without guessing and never tell the user to check a website. Use plain clean text with short readable lines (no markdown ** or ## symbols).',
      ]
        .filter(Boolean)
        .join('\n');

      let groundedWithSearch = true;
      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_TRAVEL_SERVICES_POLICY}\nKeep responses accurate, practical, neutral, and easy to read (max 160 words). Never use markdown formatting like ** or ##.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ googleSearch: {} }],
          },
        });
      } catch (searchErr) {
        groundedWithSearch = false;
        console.warn(
          '[POST /api/travel/lookup] Search-grounded fallback:',
          (searchErr as Error)?.message
        );
        response = await withRetry(
          () =>
            ttsAi.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: userPrompt,
              config: {
                systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_TRAVEL_SERVICES_POLICY}\n${STRICT_NO_MEMORY_RULE}\nKeep responses accurate, honest about live data limits, and easy to read (max 160 words). Never use markdown formatting like ** or ##.`,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            }),
          2
        );
      }

      const rawSummary = (response.text ?? '').trim();
      const summary = rawSummary
        .replace(/\*\*/g, '')
        .replace(/^#+\s*/gm, '')
        .trim();

      // Extract sanitized verified source citations from Google Search grounding metadata
      const citationsMap = new Map<string, { title: string; url: string }>();
      const candidate = response.candidates?.[0] as
        | {
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }
        | undefined;
      const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (!uri) continue;
        try {
          const parsedUrl = new URL(uri);
          if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
            const safeUrl = parsedUrl.toString();
            if (!citationsMap.has(safeUrl)) {
              citationsMap.set(safeUrl, {
                title: (chunk.web?.title || parsedUrl.hostname).slice(0, 80),
                url: safeUrl,
              });
            }
          }
        } catch {
          // Ignore malformed citation URL
        }
        if (citationsMap.size >= 5) break;
      }

      const elapsedSeconds = Math.max(8, Math.round((Date.now() - startedAt) / 1000) + 4);
      const usage = await recordUsageSeconds(identity, elapsedSeconds);

      res.json({
        mode: safeMode,
        language: safeLang,
        summary:
          summary ||
          (safeLang === 'ml'
            ? 'തത്സമയ യാത്രാ വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.'
            : 'Live travel details are currently unavailable. Please try again in a moment.'),
        disclaimer:
          safeLang === 'ml'
            ? 'തത്സമയ സീറ്റ് ലഭ്യത, കൃത്യമായ ടിക്കറ്റ് നിരക്ക്, PNR സ്റ്റാറ്റസ് എന്നിവ യാത്രയ്ക്ക് മുൻപ് ഉറപ്പാക്കുക.'
            : 'Live fares, seat availability, and PNR status can change quickly; confirm before travelling.',
        groundedWithSearch,
        citations: Array.from(citationsMap.values()),
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/travel/lookup]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2c. Grounded Live Water & Electricity Lookup (KWA & KSEB)
  app.post('/api/utilities/lookup', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { topic, location, query, language } = req.body as {
        topic?: string;
        location?: string;
        query?: string;
        language?: string;
      };

      const validTopics = new Set([
        'water',
        'electricity',
        'outage',
        'solar',
        'conservation',
        'general',
      ]);
      const safeTopic = typeof topic === 'string' && validTopics.has(topic) ? topic : 'general';
      const safeLocation = typeof location === 'string' ? location.trim().slice(0, 140) : '';
      const safeQuery = typeof query === 'string' ? query.trim().slice(0, 320) : '';
      const safeLang: 'ml' | 'en' = language === 'en' ? 'en' : 'ml';

      if (!safeQuery) {
        res.status(400).json({ error: 'Please enter a water or electricity question.' });
        return;
      }

      const topicGuidance: Record<string, string> = {
        water:
          'Focus on Kerala Water Authority (KWA) drinking water supply, connection procedures, bill payment guidance, pipe leakage complaints (1916), or local supply guidance directly.',
        electricity:
          'Focus on KSEB electricity services, tariff/billing guidance, bill payment steps, meter reading explanations, new connections, or electrical safety directly.',
        outage:
          'Check for any publicly announced KSEB power shutdown or KWA water supply interruption notices for the user location. If no live outage notice is found, honestly state that real-time outage status is not available here and share KSEB 1912 / WhatsApp 9496001912 or KWA 1916.',
        solar:
          'Focus on rooftop solar installation in Kerala through PM Surya Ghar Muft Bijli Yojana and KSEB Soura net-metering procedures, eligibility, and steps without guaranteeing unverified subsidy payouts.',
        conservation:
          'Focus on practical household water conservation, Kerala rainwater harvesting methods (rooftop filtration, well recharging), and electricity-saving habits.',
        general:
          'Provide clear, practical Water (KWA) or Electricity (KSEB) assistance tailored to Kerala and the user location.',
      };

      const langDirective =
        safeLang === 'ml'
          ? 'Reply in warm, clear, natural Malayalam (including helpline numbers like 1912 / 1916 clearly when helpful).'
          : 'Reply in clear, warm, practical English (including helpline numbers like 1912 / 1916 clearly when helpful).';

      const userPrompt = [
        safeLocation ? `User Location / Area: ${safeLocation}` : 'User Location: Not specified (ask briefly for their district/area if needed for local supply or outage checks).',
        `Question: ${safeQuery}`,
        `Focus: ${topicGuidance[safeTopic]}`,
        langDirective,
        'Strict Integrity Rules: NEVER invent live power outage restoration times, live water supply timings, exact consumer bills, or complaint registration numbers. Clearly state when real-time outage or water supply status cannot be verified live without guessing and NEVER tell the user to check a website (you may share phone helplines KSEB 1912 / KWA 1916). If the query mentions fallen wires, electric shock, or sparks, put an urgent safety warning FIRST. Use clean plain text with short readable lines and NO markdown symbols (** or ##).',
      ].join('\n');

      let groundedWithSearch = true;
      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_UTILITIES_POLICY}\nKeep answers accurate, safe, clear, and concise (max 180 words). Never use markdown formatting like ** or ##.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ googleSearch: {} }],
          },
        });
      } catch (searchErr) {
        groundedWithSearch = false;
        console.warn(
          '[POST /api/utilities/lookup] Search-grounded fallback:',
          (searchErr as Error)?.message
        );
        response = await withRetry(
          () =>
            ttsAi.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: userPrompt,
              config: {
                systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_UTILITIES_POLICY}\n${STRICT_NO_MEMORY_RULE}\nKeep answers accurate, honest about live data limits, safe, and concise (max 180 words). Never use markdown formatting like ** or ##.`,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            }),
          2
        );
      }

      const rawSummary = (response.text ?? '').trim();
      const summary = rawSummary
        .replace(/\*\*/g, '')
        .replace(/^#+\s*/gm, '')
        .trim();

      const citationsMap = new Map<string, { title: string; url: string }>();
      const candidate = response.candidates?.[0] as
        | {
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }
        | undefined;
      const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (!uri) continue;
        try {
          const parsedUrl = new URL(uri);
          if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
            const safeUrl = parsedUrl.toString();
            if (!citationsMap.has(safeUrl)) {
              citationsMap.set(safeUrl, {
                title: (chunk.web?.title || parsedUrl.hostname).slice(0, 80),
                url: safeUrl,
              });
            }
          }
        } catch {
          // Ignore malformed citation URL
        }
        if (citationsMap.size >= 5) break;
      }

      const elapsedSeconds = Math.max(8, Math.round((Date.now() - startedAt) / 1000) + 4);
      const usage = await recordUsageSeconds(identity, elapsedSeconds);

      res.json({
        topic: safeTopic,
        language: safeLang,
        summary:
          summary ||
          (safeLang === 'ml'
            ? 'തത്സമയ ജലവിതരണ അല്ലെങ്കിൽ വൈദ്യുതി തടസ്സ വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല. അടിയന്തര സഹായത്തിന് KSEB (1912) അല്ലെങ്കിൽ KWA (1916) വിളിക്കാം.'
            : 'Real-time water supply or power outage updates are currently unavailable. For urgent help, you can call KSEB (1912) or KWA (1916).'),
        disclaimer:
          safeLang === 'ml'
            ? 'അടിയന്തര വൈദ്യുതി/കുടിവെള്ള തടസ്സങ്ങൾക്ക് 24x7 ടോൾ ഫ്രീ നമ്പറുകളായ KSEB (1912) / KWA (1916) ബന്ധപ്പെടാം.'
            : 'For urgent power or water issues, 24x7 toll-free helplines are KSEB (1912) and Kerala Water Authority (1916).',
        groundedWithSearch,
        citations: Array.from(citationsMap.values()),
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/utilities/lookup]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2d. Grounded Live Agriculture & Farming Lookup
  app.post('/api/agriculture/lookup', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { topic, crop, location, query, language } = req.body as {
        topic?: string;
        crop?: string;
        location?: string;
        query?: string;
        language?: string;
      };

      const validTopics = new Set([
        'crops',
        'soil_fertilizer',
        'pest_disease',
        'irrigation_machinery',
        'livestock_allied',
        'market_schemes',
        'weather_business',
        'general',
      ]);
      const safeTopic = typeof topic === 'string' && validTopics.has(topic) ? topic : 'general';
      const safeCrop = typeof crop === 'string' ? crop.trim().slice(0, 80) : '';
      const safeLocation = typeof location === 'string' ? location.trim().slice(0, 140) : '';
      const safeQuery = typeof query === 'string' ? query.trim().slice(0, 360) : '';
      const safeLang: 'ml' | 'en' = language === 'en' ? 'en' : 'ml';

      if (!safeQuery) {
        res.status(400).json({ error: 'Please enter a farming or agriculture question.' });
        return;
      }

      const topicGuidance: Record<string, string> = {
        crops:
          'Provide practical cultivation guidance for Kerala/Indian crops (coconut, rubber, pepper, cardamom, paddy, banana, vegetables, fruits), including recommended varieties, planting care, and seasonal practices.',
        soil_fertilizer:
          'Explain soil testing (Kerala Soil Health Card / local Soil Testing Lab), soil pH improvement (e.g., liming acidic soils), organic manures, composting, bio-fertilizers (Trichoderma, Pseudomonas, Azospirillum), and balanced nutrient management.',
        pest_disease:
          'Help identify likely pest or disease causes safely, emphasize cultural and bio-control Integrated Pest Management (IPM) first, avoid unverified chemical dosages, and advise verifying sprays with the local Krishi Bhavan or KVK.',
        irrigation_machinery:
          'Guide on drip/micro-sprinkler irrigation, mulching, rainwater conservation, farm machinery (power tillers, coconut climbers, brush cutters), and SMAM/custom hiring support.',
        livestock_allied:
          'Cover dairy farming, poultry, aquaculture/fish farming, animal husbandry hygiene, mushroom cultivation, and beekeeping with practical startup and care steps.',
        market_schemes:
          'Explain official agricultural markets (Agmarknet, e-NAM, VFPCK, Spices Board, Rubber Board) and government schemes/subsidies/loans (PM-KISAN, KCC, PMFBY, AIMS Kerala, SMAM) WITHOUT inventing current prices, subsidy percentages, or deadlines.',
        weather_business:
          'Offer weather-smart farming precautions (IMD Mausam / Meghdoot alerts, monsoon drainage, summer mulching) and farm business, value addition, food processing, FSSAI, and marketing guidance.',
        general:
          'Give practical, farmer-friendly agricultural assistance tailored to Kerala and Indian farming conditions.',
      };

      const langDirective =
        safeLang === 'ml'
          ? 'Reply in warm, clear, everyday Malayalam that farmers and families can easily understand and listen to aloud. Mention Krishi Bhavan or Kisan Call Centre 1800-180-1551 when helpful.'
          : 'Reply in clear, practical, warm English easy for farmers and agri-entrepreneurs to follow. Mention Krishi Bhavan or Kisan Call Centre 1800-180-1551 when helpful.';

      const userPrompt = [
        safeLocation
          ? `User Location / District: ${safeLocation}`
          : 'User Location: Not specified (briefly note that local Krishi Bhavan / KVK can tailor advice to their panchayat/soil).',
        safeCrop ? `Crop / Focus Subject: ${safeCrop}` : '',
        `Question: ${safeQuery}`,
        `Category Focus: ${topicGuidance[safeTopic]}`,
        langDirective,
        'Strict Integrity Rules: NEVER invent government scheme subsidy rates, loan interest figures, application deadlines, or live crop/mandi prices. Answer directly; if live prices, weather forecasts, or current subsidy windows are unavailable right now, honestly say so without guessing and NEVER tell the user to check a website. Never prescribe banned chemicals. Use clean plain text with short readable lines and NO markdown symbols (** or ##).',
      ]
        .filter(Boolean)
        .join('\n');

      let groundedWithSearch = true;
      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_AGRICULTURE_POLICY}\nKeep answers practical, accurate, safe, and clear (max 220 words). Never use markdown symbols like ** or ##.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ googleSearch: {} }],
          },
        });
      } catch (searchErr) {
        groundedWithSearch = false;
        console.warn(
          '[POST /api/agriculture/lookup] Search-grounded fallback:',
          (searchErr as Error)?.message
        );
        response = await withRetry(
          () =>
            ttsAi.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: userPrompt,
              config: {
                systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_AGRICULTURE_POLICY}\n${STRICT_NO_MEMORY_RULE}\nKeep answers practical, honest about live data limits, safe, and clear (max 220 words). Never use markdown symbols like ** or ##.`,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            }),
          2
        );
      }

      const rawSummary = (response.text ?? '').trim();
      const summary = rawSummary
        .replace(/\*\*/g, '')
        .replace(/^#+\s*/gm, '')
        .trim();

      const citationsMap = new Map<string, { title: string; url: string }>();
      const candidate = response.candidates?.[0] as
        | {
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }
        | undefined;
      const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (!uri) continue;
        try {
          const parsedUrl = new URL(uri);
          if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
            const safeUrl = parsedUrl.toString();
            if (!citationsMap.has(safeUrl)) {
              citationsMap.set(safeUrl, {
                title: (chunk.web?.title || parsedUrl.hostname).slice(0, 80),
                url: safeUrl,
              });
            }
          }
        } catch {
          // Ignore malformed citation URL
        }
        if (citationsMap.size >= 5) break;
      }

      const elapsedSeconds = Math.max(8, Math.round((Date.now() - startedAt) / 1000) + 4);
      const usage = await recordUsageSeconds(identity, elapsedSeconds);

      res.json({
        topic: safeTopic,
        language: safeLang,
        summary:
          summary ||
          (safeLang === 'ml'
            ? 'കൃഷി വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല. ദയവായി അടുത്തുള്ള കൃഷിഭവനുമായോ കിസാൻ കോൾ സെന്ററുമായോ (1800-180-1551) ബന്ധപ്പെടൂ.'
            : 'Live agriculture lookup is temporarily unavailable. Please contact your nearest Krishi Bhavan or Kisan Call Centre (1800-180-1551).'),
        disclaimer:
          safeLang === 'ml'
            ? 'കൃത്യമായ വിപണി വിലകൾ, സബ്സിഡി മാനദണ്ഡങ്ങൾ, കീടനാശിനി അളവുകൾ എന്നിവ കാലാകാലങ്ങളിൽ മാറാം; അടുത്തുള്ള കൃഷിഭവൻ അല്ലെങ്കിൽ 1800-180-1551 സഹായം തേടാം.'
            : 'Live market prices, subsidy eligibility, and safe chemical dosages can change; consult your local Krishi Bhavan or Kisan Call Centre (1800-180-1551) when needed.',
        groundedWithSearch,
        citations: Array.from(citationsMap.values()),
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/agriculture/lookup]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2e. Grounded Live Education, Study & Career Lookup
  app.post('/api/education/lookup', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { topic, level, mode, location, query, language } = req.body as {
        topic?: string;
        level?: string;
        mode?: string;
        location?: string;
        query?: string;
        language?: string;
      };

      const validTopics = new Set([
        'school',
        'college_careers',
        'ai_tech',
        'exams',
        'scholarships',
        'study_skills',
        'vocational_abroad',
        'general',
      ]);
      const validLevels = new Set([
        'primary',
        'high_school',
        'higher_secondary',
        'college_ug_pg',
        'job_seeker',
        'parent',
      ]);
      const validModes = new Set(['guidance', 'study_explain', 'practice_quiz']);

      const safeTopic = typeof topic === 'string' && validTopics.has(topic) ? topic : 'general';
      const safeLevel = typeof level === 'string' && validLevels.has(level) ? level : 'higher_secondary';
      const safeMode = typeof mode === 'string' && validModes.has(mode) ? mode : 'guidance';
      const safeLocation = typeof location === 'string' ? location.trim().slice(0, 140) : '';
      const safeQuery = typeof query === 'string' ? query.trim().slice(0, 360) : '';
      const safeLang: 'ml' | 'en' = language === 'en' ? 'en' : 'ml';

      if (!safeQuery) {
        res.status(400).json({ error: 'Please enter an education, study, or career question.' });
        return;
      }

      const levelDirectives: Record<string, string> = {
        primary:
          'Audience: Primary school student (Classes 1–7) or young learner. Use very simple words, warm encouragement, and relatable everyday examples.',
        high_school:
          'Audience: High school student (Classes 8–10 / SSLC). Use clear concept steps, exam-friendly points, and easy analogies.',
        higher_secondary:
          'Audience: Higher Secondary student (Plus One / Plus Two / Entrance aspirant). Focus on strong fundamentals, stream/course clarity, and entrance readiness.',
        college_ug_pg:
          'Audience: College UG/PG student. Give structured academic, skill, internship, higher studies, and placement/career advice.',
        job_seeker:
          'Audience: Graduate, job seeker, or career switcher. Focus on practical skills, certifications, PSC/competitive exams, and real job pathways.',
        parent:
          'Audience: Parent or guardian. Explain education options, verified accreditation checks, scholarships, and supportive guidance clearly without jargon.',
      };

      const modeDirectives: Record<string, string> = {
        guidance:
          'Mode: Practical Education & Career Guidance. Give structured, honest next steps and relevant official portals.',
        study_explain:
          'Mode: Concept Tutor & Study Explanation. Break the concept into simple steps with one clear everyday example and a quick takeaway summary.',
        practice_quiz:
          'Mode: Interactive Practice Questions. Create 3 short, level-appropriate practice questions (with options or brief prompts) followed by a clean Answer Key at the bottom so the student can test themselves.',
      };

      const langDirective =
        safeLang === 'ml'
          ? 'Reply in warm, clear, natural Malayalam suited to the learner level (you may keep standard English academic/exam terms like KEAM, NEET, AI, Python in brackets for clarity).'
          : 'Reply in clear, encouraging, easy-to-understand English tailored to the learner level.';

      const userPrompt = [
        levelDirectives[safeLevel],
        modeDirectives[safeMode],
        safeLocation
          ? `User Location / District: ${safeLocation}`
          : 'User Location: Not specified (ask briefly for district if local institution details are needed).',
        `Topic Area: ${safeTopic}`,
        `Question / Study Topic: ${safeQuery}`,
        langDirective,
        'Strict Integrity Rules: NEVER invent college fees, scholarship amounts, cutoffs, reservation/eligibility rules, or exam/admission dates. Answer directly; if live dates, fees, or eligibility cannot be verified right now, say so honestly without guessing and NEVER tell the user to check a website. Use clean plain text with short readable lines and NO markdown symbols (** or ##).',
      ].join('\n');

      let groundedWithSearch = true;
      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_EDUCATION_POLICY}\nKeep answers accurate, age-adapted, encouraging, and clear (max 240 words). Never use markdown symbols like ** or ##.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: safeMode === 'practice_quiz' ? undefined : [{ googleSearch: {} }],
          },
        });
      } catch (searchErr) {
        groundedWithSearch = false;
        console.warn(
          '[POST /api/education/lookup] Search-grounded fallback:',
          (searchErr as Error)?.message
        );
        response = await withRetry(
          () =>
            ttsAi.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: userPrompt,
              config: {
                systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_EDUCATION_POLICY}\n${STRICT_NO_MEMORY_RULE}\nKeep answers accurate, age-adapted, honest about dates/fees, and clear (max 240 words). Never use markdown symbols like ** or ##.`,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            }),
          2
        );
      }

      const rawSummary = (response.text ?? '').trim();
      const summary = rawSummary
        .replace(/\*\*/g, '')
        .replace(/^#+\s*/gm, '')
        .trim();

      const citationsMap = new Map<string, { title: string; url: string }>();
      const candidate = response.candidates?.[0] as
        | {
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }
        | undefined;
      const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (!uri) continue;
        try {
          const parsedUrl = new URL(uri);
          if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
            const safeUrl = parsedUrl.toString();
            if (!citationsMap.has(safeUrl)) {
              citationsMap.set(safeUrl, {
                title: (chunk.web?.title || parsedUrl.hostname).slice(0, 80),
                url: safeUrl,
              });
            }
          }
        } catch {
          // Ignore malformed citation URL
        }
        if (citationsMap.size >= 5) break;
      }

      const elapsedSeconds = Math.max(8, Math.round((Date.now() - startedAt) / 1000) + 4);
      const usage = await recordUsageSeconds(identity, elapsedSeconds);

      res.json({
        topic: safeTopic,
        level: safeLevel,
        mode: safeMode,
        language: safeLang,
        summary:
          summary ||
          (safeLang === 'ml'
            ? 'വിദ്യാഭ്യാസ വിവരങ്ങൾ ഇപ്പോൾ തത്സമയം ലഭ്യമല്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.'
            : 'Live education lookup details are temporarily unavailable. Please try again in a moment.'),
        disclaimer:
          safeLang === 'ml'
            ? 'പ്രവേശന തീയതികൾ, ഫീസ്, സ്കോളർഷിപ്പ് യോഗ്യത, കോളേജ് അംഗീകാരം എന്നിവ കാലാകാലങ്ങളിൽ മാറാം; അയയ്ക്കുന്നതിന് മുൻപ് ഉറപ്പാക്കുക.'
            : 'Admission dates, fees, scholarship eligibility, and accreditation rules can change; double-check before applying.',
        groundedWithSearch: safeMode !== 'practice_quiz' && groundedWithSearch,
        citations: Array.from(citationsMap.values()),
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/education/lookup]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2f. Real-Time Live Weather & Rainfall for Kerala Districts / Coordinates (Free Open-Meteo API)
  app.get('/api/kerala/weather', async (req: Request, res: Response) => {
    try {
      const rawDistrict = typeof req.query.district === 'string' ? req.query.district.trim().toLowerCase() : 'ernakulam';
      const districtInfo = KERALA_DISTRICT_COORDS[rawDistrict] || KERALA_DISTRICT_COORDS.ernakulam;

      const parsedLat = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
      const parsedLng = typeof req.query.lng === 'string' ? Number(req.query.lng) : NaN;
      const isValidKeralaCoord =
        Number.isFinite(parsedLat) &&
        Number.isFinite(parsedLng) &&
        parsedLat >= 8.0 &&
        parsedLat <= 13.0 &&
        parsedLng >= 74.5 &&
        parsedLng <= 77.8;

      const lat = isValidKeralaCoord ? parsedLat : districtInfo.lat;
      const lng = isValidKeralaCoord ? parsedLng : districtInfo.lng;

      const meteoUrl = new URL('https://api.open-meteo.com/v1/forecast');
      meteoUrl.searchParams.set('latitude', lat.toFixed(4));
      meteoUrl.searchParams.set('longitude', lng.toFixed(4));
      meteoUrl.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m'
      );
      meteoUrl.searchParams.set(
        'daily',
        'temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      );
      meteoUrl.searchParams.set('timezone', 'Asia/Kolkata');
      meteoUrl.searchParams.set('forecast_days', '1');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(meteoUrl.toString(), { signal: controller.signal });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({ error: 'Live weather service temporarily unavailable.' });
        return;
      }

      const payload = (await upstream.json()) as {
        current?: {
          time?: string;
          temperature_2m?: number;
          relative_humidity_2m?: number;
          apparent_temperature?: number;
          precipitation?: number;
          weather_code?: number;
          wind_speed_10m?: number;
        };
        daily?: {
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_probability_max?: number[];
        };
      };

      const code = typeof payload.current?.weather_code === 'number' ? payload.current.weather_code : null;
      const cond = describeWmoWeatherCode(code);

      res.json({
        districtId: rawDistrict in KERALA_DISTRICT_COORDS ? rawDistrict : 'ernakulam',
        locationLabel: isValidKeralaCoord
          ? `${districtInfo.nameEn} (${districtInfo.nameMl}) · GPS`
          : `${districtInfo.nameEn} (${districtInfo.nameMl})`,
        lat,
        lng,
        temperatureC:
          typeof payload.current?.temperature_2m === 'number' ? payload.current.temperature_2m : null,
        apparentTemperatureC:
          typeof payload.current?.apparent_temperature === 'number'
            ? payload.current.apparent_temperature
            : null,
        humidityPercent:
          typeof payload.current?.relative_humidity_2m === 'number'
            ? payload.current.relative_humidity_2m
            : null,
        precipitationMm:
          typeof payload.current?.precipitation === 'number' ? payload.current.precipitation : null,
        windSpeedKmh:
          typeof payload.current?.wind_speed_10m === 'number' ? payload.current.wind_speed_10m : null,
        weatherCode: code,
        conditionEn: cond.en,
        conditionMl: cond.ml,
        rainProbabilityPercent:
          typeof payload.daily?.precipitation_probability_max?.[0] === 'number'
            ? payload.daily.precipitation_probability_max[0]
            : null,
        todayMaxC:
          typeof payload.daily?.temperature_2m_max?.[0] === 'number'
            ? payload.daily.temperature_2m_max[0]
            : null,
        todayMinC:
          typeof payload.daily?.temperature_2m_min?.[0] === 'number'
            ? payload.daily.temperature_2m_min[0]
            : null,
        observedAtIso: payload.current?.time || new Date().toISOString(),
        sourceLabel: 'Open-Meteo Live Forecast',
        advisoryNoteMl:
          'ഔദ്യോഗിക മഴ/ഉരുൾപൊട്ടൽ റെഡ്-ഓറഞ്ച് അലേർട്ടുകൾക്ക് IMD കേരളയും KSDMA (1077) അറിയിപ്പുകളും പരിശോധിക്കുക.',
        advisoryNoteEn:
          'For official red/orange rain, flood, or landslide alerts in Kerala, always verify IMD Kerala and KSDMA (1077).',
      });
    } catch (err) {
      console.error('[GET /api/kerala/weather]', err);
      res.status(503).json({ error: 'Unable to reach live weather feed right now.' });
    }
  });

  // 2g. Grounded Kerala Complete Knowledge System Lookup (14 Districts · 18 Categories · Villages/Localities)
  app.post('/api/kerala/lookup', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { regionScope, districtId, locality, categoryId, query, language } = req.body as {
        regionScope?: string;
        districtId?: string;
        locality?: string;
        categoryId?: string;
        query?: string;
        language?: string;
      };

      const safeRegion = regionScope === 'kerala' ? 'kerala' : 'kerala';
      const validDistricts = new Set(['all_kerala', ...Object.keys(KERALA_DISTRICT_COORDS)]);
      const safeDistrict =
        typeof districtId === 'string' && validDistricts.has(districtId)
          ? districtId
          : 'all_kerala';

      const validCategories = new Set([
        'geography_admin',
        'transportation',
        'healthcare',
        'education',
        'agriculture',
        'tourism',
        'rivers_nature',
        'religious_places',
        'government_services',
        'police_emergency',
        'employment_skills',
        'art_culture_history',
        'food_festivals',
        'water_electricity',
        'industries_commerce',
        'environment_weather',
        'small_business_coop',
        'local_community',
      ]);
      const safeCategory =
        typeof categoryId === 'string' && validCategories.has(categoryId)
          ? categoryId
          : 'geography_admin';

      const safeLocality = typeof locality === 'string' ? locality.trim().slice(0, 140) : '';
      const safeQuery = typeof query === 'string' ? query.trim().slice(0, 380) : '';
      const safeLang: 'ml' | 'en' = language === 'en' ? 'en' : 'ml';

      if (!safeQuery) {
        res.status(400).json({ error: 'Please enter a Kerala knowledge question or locality search.' });
        return;
      }

      const districtLabel =
        safeDistrict === 'all_kerala'
          ? 'All 14 Districts of Kerala'
          : `${KERALA_DISTRICT_COORDS[safeDistrict].nameEn} (${KERALA_DISTRICT_COORDS[safeDistrict].nameMl}) District, Kerala`;

      const langDirective =
        safeLang === 'ml'
          ? 'Reply in warm, clear, natural Malayalam suitable for everyday Kerala families and voice playback.'
          : 'Reply in clear, practical, warm English tailored to Kerala residents and visitors.';

      const userPrompt = [
        `Active Scope: Kerala, India ONLY (Current phase exclusively covers Kerala's 14 districts, towns, panchayats, and villages).`,
        `District Focus: ${districtLabel}`,
        safeLocality ? `Specific Town / Village / Gram Panchayat / Locality: ${safeLocality}` : '',
        `Knowledge Category ID: ${safeCategory}`,
        `User Question: ${safeQuery}`,
        langDirective,
        'Strict Kerala Accuracy Rules: NEVER invent addresses, phone numbers, prices, distances, bus/train timings, opening hours, government scheme amounts, or live outage updates. If specific micro-level details for a small village or lesser-known locality cannot be verified right now, honestly say so without guessing and NEVER tell the user to check a website. Stay strictly neutral on politics and religion and respect all communities equally. Use clean plain text with short readable lines and NO markdown symbols (** or ##).',
      ]
        .filter(Boolean)
        .join('\n');

      let groundedWithSearch = true;
      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_KERALA_KNOWLEDGE_POLICY}\nKeep answers accurate, Kerala-focused, respectful, practical, and clear (max 240 words). Never use markdown symbols like ** or ##.`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            tools: [{ googleSearch: {} }],
          },
        });
      } catch (searchErr) {
        groundedWithSearch = false;
        console.warn(
          '[POST /api/kerala/lookup] Search-grounded fallback:',
          (searchErr as Error)?.message
        );
        response = await withRetry(
          () =>
            ttsAi.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: userPrompt,
              config: {
                systemInstruction: `${KUTTAPPI_USER_RESPECT_AND_HELPFULNESS_POLICY}\n\n${KUTTAPPI_KERALA_KNOWLEDGE_POLICY}\n${STRICT_NO_MEMORY_RULE}\nKeep answers accurate, Kerala-focused, honest about unverified local details, and clear (max 240 words). Never use markdown symbols like ** or ##.`,
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              },
            }),
          2
        );
      }

      const rawSummary = (response.text ?? '').trim();
      const summary = rawSummary
        .replace(/\*\*/g, '')
        .replace(/^#+\s*/gm, '')
        .trim();

      const citationsMap = new Map<string, { title: string; url: string }>();
      const candidate = response.candidates?.[0] as
        | {
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }
        | undefined;
      const chunks = candidate?.groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        const uri = chunk?.web?.uri;
        if (!uri) continue;
        try {
          const parsedUrl = new URL(uri);
          if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
            const safeUrl = parsedUrl.toString();
            if (!citationsMap.has(safeUrl)) {
              citationsMap.set(safeUrl, {
                title: (chunk.web?.title || parsedUrl.hostname).slice(0, 80),
                url: safeUrl,
              });
            }
          }
        } catch {
          // Ignore malformed citation URL
        }
        if (citationsMap.size >= 5) break;
      }

      const elapsedSeconds = Math.max(8, Math.round((Date.now() - startedAt) / 1000) + 4);
      const usage = await recordUsageSeconds(identity, elapsedSeconds);

      res.json({
        regionScope: safeRegion,
        districtId: safeDistrict,
        categoryId: safeCategory,
        language: safeLang,
        summary:
          summary ||
          (safeLang === 'ml'
            ? 'ഈ സ്ഥലത്തെ കൃത്യമായ തത്സമയ വിശദവിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.'
            : 'Exact verified live data for this Kerala query is currently unavailable. Please try again in a moment.'),
        disclaimer:
          safeLang === 'ml'
            ? 'വിലാസം, ഫോൺ നമ്പർ, സമയം, നിരക്കുകൾ എന്നിവ മാറാനിടയുണ്ട്; ആവശ്യമെങ്കിൽ ബന്ധപ്പെട്ട ഗ്രാമപഞ്ചായത്ത്/വില്ലേജ് ഓഫീസുമായി നേരിട്ട് ബന്ധപ്പെടാം.'
            : 'Exact addresses, phone numbers, timings, and fares can change; you may confirm in person with the local Gram Panchayat or Village Office when needed.',
        groundedWithSearch,
        citations: Array.from(citationsMap.values()),
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/kerala/lookup]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Text-to-Speech (Low-cost natural multilingual speech via gemini-3.8-flash-lite-tts)
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const identity = await resolveCallerIdentity(req, res, extractBearerFromReq(req));
      const preUsage = await getUsageSnapshot(identity);
      if (preUsage.isLimitReached) {
        res.status(429).json({
          code: 'DAILY_LIMIT_REACHED',
          error: preUsage.limitMessage,
          usage: preUsage,
        });
        return;
      }

      const { text, languageCode, voiceName, voiceGender } = req.body as {
        text?: string;
        languageCode?: string;
        voiceName?: string;
        voiceGender?: 'female' | 'male';
      };

      const cleanText = typeof text === 'string' ? text.trim().slice(0, 900) : '';
      if (!cleanText) {
        res.status(400).json({ error: 'No text provided for speech synthesis.' });
        return;
      }

      const defaultVoiceForGender = voiceGender === 'male' ? 'Puck' : 'Kore';
      const selectedVoice =
        typeof voiceName === 'string' && ALLOWED_VOICES.has(voiceName)
          ? voiceName
          : defaultVoiceForGender;

      const genderDescriptor =
        voiceGender === 'male' || selectedVoice === 'Puck' || selectedVoice === 'Charon'
          ? 'male'
          : 'female';

      const styleHint =
        languageCode && languageCode.startsWith('ml')
          ? `Fluent, warm, natural, polite ${genderDescriptor} Malayalam close friend speaking clearly and pleasantly with zero robotic tone`
          : `Warm, polite, natural, clear and pleasant ${genderDescriptor} personal AI friend speaking smoothly without sounding robotic`;

      const response = await withRetry(() =>
        ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style: styleHint,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        })
      );

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: 'Could not generate voice audio for this reply.' });
        return;
      }

      // Compute exact WAV speech duration (24kHz mono 16-bit PCM = 48,000 bytes/sec)
      const wavBytes = Math.max(0, Math.floor((base64Audio.length * 3) / 4) - 44);
      const speechDurationSec = Math.max(2, Math.round(wavBytes / 48000));
      const usage = await recordUsageSeconds(identity, speechDurationSec);

      // Unary gemini-3.8-flash-lite-tts returns a complete WAV file (audio/wav, 24kHz mono 16-bit)
      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        usage,
      });
    } catch (error) {
      const formatted = formatApiError(error);
      console.error('[POST /api/tts]', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Payment Gateway Foundation (Indian UPI / Cards / Netbanking via Razorpay — Server-Side Only)
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    const mode = process.env.PAYMENT_MODE === 'live' ? 'live' : 'test';
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    const gatewayConfigured = Boolean(keyId && keySecret);
    const isKeyMatchingMode =
      mode === 'live' ? keyId.startsWith('rzp_live_') : keyId.startsWith('rzp_test_');

    res.json({
      mode,
      gateway: 'razorpay',
      gatewayConfigured: gatewayConfigured && isKeyMatchingMode,
      supportedMethods: ['UPI', 'Cards', 'Netbanking'],
      // Only expose public Razorpay Key ID (never Key Secret)
      publicKeyId: gatewayConfigured && isKeyMatchingMode ? keyId : null,
    });
  });

  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const mode = process.env.PAYMENT_MODE === 'live' ? 'live' : 'test';
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

    const { planCycle, amountInr, paymentMethod } = req.body as {
      planCycle?: string;
      amountInr?: number;
      paymentMethod?: string;
    };

    if (planCycle !== 'monthly' && planCycle !== 'yearly') {
      res.status(400).json({ error: 'Invalid subscription plan cycle.' });
      return;
    }

    const numericAmount = Number(amountInr);
    if (!Number.isFinite(numericAmount) || numericAmount < 1 || numericAmount > 1000000) {
      res.status(400).json({ error: 'Invalid subscription amount.' });
      return;
    }

    const safeMethod =
      paymentMethod === 'upi' || paymentMethod === 'card' || paymentMethod === 'netbanking'
        ? paymentMethod
        : 'upi';

    if (!keyId || !keySecret) {
      // Never generate fake payment confirmations when gateway credentials are not configured
      res.status(503).json({
        configured: false,
        mode,
        error:
          'Payments are currently in Phase 1 Test Mode and not yet active. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server and enable paid plans in the Admin Dashboard when ready.',
      });
      return;
    }

    if (mode === 'test' && !keyId.startsWith('rzp_test_')) {
      res.status(503).json({
        configured: false,
        mode,
        error: 'Server is locked in test mode. Provide a Razorpay test key (rzp_test_...) to run test checkouts.',
      });
      return;
    }

    try {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const receipt = `kuttappi_${planCycle}_${Date.now()}`.slice(0, 40);
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(numericAmount * 100), // paise
          currency: 'INR',
          receipt,
          notes: {
            app: 'KUTTAPPI AI',
            planCycle,
            preferredMethod: safeMethod,
            mode,
          },
        }),
      });

      if (!rzpResponse.ok) {
        const errBody = await rzpResponse.text();
        console.error('[POST /api/payments/create-order] Razorpay rejected:', errBody);
        res.status(502).json({ error: 'Payment gateway could not create order. Check server Razorpay keys.' });
        return;
      }

      const orderData = (await rzpResponse.json()) as {
        id: string;
        amount: number;
        currency: string;
        receipt: string;
      };

      res.json({
        configured: true,
        mode,
        orderId: orderData.id,
        amountPaise: orderData.amount,
        currency: orderData.currency,
        receipt: orderData.receipt,
        keyId,
      });
    } catch (error) {
      console.error('[POST /api/payments/create-order]', error);
      res.status(502).json({ error: 'Unable to reach Razorpay payment gateway.' });
    }
  });

  app.post('/api/payments/verify', (req: Request, res: Response) => {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      res.status(503).json({
        verified: false,
        error: 'Payment verification is inactive until RAZORPAY_KEY_SECRET is configured on the server.',
      });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      typeof razorpay_signature !== 'string' ||
      !razorpay_order_id.trim() ||
      !razorpay_payment_id.trim() ||
      !razorpay_signature.trim()
    ) {
      res.status(400).json({ verified: false, error: 'Missing required payment verification fields.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id.trim()}|${razorpay_payment_id.trim()}`)
      .digest('hex');

    const providedBuf = Buffer.from(razorpay_signature.trim(), 'utf8');
    const expectedBuf = Buffer.from(expectedHex, 'utf8');

    const isSignatureValid =
      providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);

    if (!isSignatureValid) {
      res.status(400).json({
        verified: false,
        error: 'Payment signature verification failed. Membership was not activated.',
      });
      return;
    }

    res.json({
      verified: true,
      orderId: razorpay_order_id.trim(),
      paymentId: razorpay_payment_id.trim(),
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const wss = new WebSocketServer({ noServer: true });

  const sendWsJson = (ws: WebSocket, payload: Record<string, unknown>) => {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (parsedUrl.pathname === '/api/live') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs: WebSocket, req: http.IncomingMessage) => {
    const parsedUrl = new URL(req.url || '/api/live', `http://${req.headers.host || 'localhost'}`);
    const requestedVoice = parsedUrl.searchParams.get('voice') || 'Kore';
    const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';
    const queryToken = parsedUrl.searchParams.get('token');
    const rawLat = parsedUrl.searchParams.get('lat');
    const rawLng = parsedUrl.searchParams.get('lng');
    const latNum = rawLat !== null ? Number(rawLat) : NaN;
    const lngNum = rawLng !== null ? Number(rawLng) : NaN;
    const liveUserCoords = isValidCoordPair(latNum, lngNum) ? { lat: latNum, lng: lngNum } : null;

    let closed = false;
    let usageTimer: ReturnType<typeof setInterval> | null = null;
    let sessionPromise: ReturnType<typeof liveAi.live.connect> | null = null;

    const cleanupSession = () => {
      if (closed) return;
      closed = true;
      if (usageTimer) {
        clearInterval(usageTimer);
        usageTimer = null;
      }
      if (sessionPromise) {
        sessionPromise
          .then((session) => {
            try {
              session.close();
            } catch {
              // Ignore close errors
            }
          })
          .catch(() => {});
      }
    };

    clientWs.on('close', cleanupSession);
    clientWs.on('error', cleanupSession);

    void (async () => {
      const identity = await resolveCallerIdentity(req, undefined, queryToken);
      const initialUsage = await getUsageSnapshot(identity);

      if (closed) return;

      if (initialUsage.isLimitReached) {
        sendWsJson(clientWs, {
          type: 'limit_reached',
          message: initialUsage.limitMessage,
          usage: initialUsage,
        });
        clientWs.close();
        cleanupSession();
        return;
      }

      const liveLocationHint = liveUserCoords
        ? `\n\nLive GPS Status: User has granted live GPS coordinates (${liveUserCoords.lat.toFixed(4)}, ${liveUserCoords.lng.toFixed(4)}). Use get_kerala_weather or search_nearby_places immediately whenever asked about weather or nearby places here.`
        : '\n\nLive GPS Status: User has NOT shared live GPS coordinates yet. If they ask about Kerala weather without naming a district, politely ask which Kerala district they want weather for (in Malayalam: "ഏത് ജില്ലയിലെ കാലാവസ്ഥയാണ് അറിയേണ്ടത്?"). If they ask about nearby services without naming a place, ask for their Kerala district/town or to enable location.';

      let clientReadySent = false;
      let usageTimerStarted = false;
      let fellBackFromGrounding = false;

      const startUsageTracking = () => {
        if (usageTimerStarted || closed) return;
        usageTimerStarted = true;
        let ticks = 0;
        usageTimer = setInterval(() => {
          if (closed) return;
          ticks += 1;
          void recordUsageSeconds(identity, 1).then((updated) => {
            if (closed) return;
            if (updated.isLimitReached) {
              sendWsJson(clientWs, {
                type: 'limit_reached',
                message: updated.limitMessage,
                usage: updated,
              });
              if (clientWs.readyState === clientWs.OPEN) {
                clientWs.close();
              }
              cleanupSession();
            } else if (ticks % 5 === 0) {
              sendWsJson(clientWs, { type: 'usage', usage: updated });
            }
          });
        }, 1000);
      };

      const connectLiveSession = (useGoogleSearch: boolean) => {
        if (closed) return;
        const openedAt = Date.now();
        let sessionClosedByFallback = false;

        const liveTools = useGoogleSearch
          ? [
              { googleSearch: {} },
              {
                functionDeclarations: [
                  LIVE_WEATHER_TOOL,
                  LIVE_NEARBY_PLACES_TOOL,
                  LIVE_WEB_SEARCH_TOOL,
                ],
              },
            ]
          : [
              {
                functionDeclarations: [
                  LIVE_WEATHER_TOOL,
                  LIVE_NEARBY_PLACES_TOOL,
                  LIVE_WEB_SEARCH_TOOL,
                ],
              },
            ];

        const nextSessionPromise = liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: liveTools,
            systemInstruction: `${KUTTAPPI_LIVE_SYSTEM_INSTRUCTION}${liveLocationHint}${
              useGoogleSearch
                ? `\n\n${STRICT_NO_MEMORY_RULE}`
                : `\n\nCRITICAL LIVE-SEARCH FALLBACK: Built-in Google Search grounding is currently unavailable (free-tier quota limit). For ANY question about current events, ministers/officeholders, government updates/schemes/orders, prices/rates, or news, DO NOT answer from memory or guess! Warmly tell the user in their language that you do not know right now because live Google Search is unavailable.`
            }`,
          },
          callbacks: {
            onopen: () => {
              if (!closed && !clientReadySent) {
                clientReadySent = true;
                sendWsJson(clientWs, {
                  type: 'ready',
                  voiceName,
                  usage: initialUsage,
                  googleSearchEnabled: useGoogleSearch,
                });
                startUsageTracking();
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (closed || sessionClosedByFallback) return;

              const functionCalls = message.toolCall?.functionCalls ?? [];
              if (functionCalls.length > 0 && sessionPromise) {
                void Promise.all(
                  functionCalls.map(async (call) => {
                    const args = (call.args ?? {}) as Record<string, unknown>;

                    if (call.name === 'get_kerala_weather') {
                      const placeName =
                        typeof args.placeName === 'string' ? args.placeName : undefined;
                      const useCurrentLocation = Boolean(args.useCurrentLocation);
                      const wx = await fetchLiveKeralaWeather({
                        placeName,
                        userCoords: liveUserCoords,
                        preferGps: useCurrentLocation || !placeName,
                      });
                      if (wx.ok && wx.weather) {
                        sendWsJson(clientWs, {
                          type: 'liveMetadata',
                          weather: wx.weather,
                        });
                        return {
                          id: call.id,
                          name: call.name,
                          response: { result: JSON.stringify(wx.weather) },
                        };
                      }
                      if (wx.needsLocation) {
                        sendWsJson(clientWs, {
                          type: 'liveMetadata',
                          needsLocationPermission: true,
                        });
                      }
                      return {
                        id: call.id,
                        name: call.name,
                        response: {
                          result:
                            wx.error ||
                            'Live weather is unavailable right now. Honestly tell the user without guessing.',
                        },
                      };
                    }

                    if (call.name === 'search_nearby_places') {
                      const query = typeof args.query === 'string' ? args.query : '';
                      const placeName =
                        typeof args.placeName === 'string' ? args.placeName : undefined;
                      const found = await fetchLiveNearbyPlaces({
                        query,
                        placeName,
                        userCoords: liveUserCoords,
                      });
                      if (found.places.length > 0 || found.sources.length > 0) {
                        sendWsJson(clientWs, {
                          type: 'liveMetadata',
                          places: found.places,
                          sources: found.sources,
                        });
                      } else if (found.needsLocation) {
                        sendWsJson(clientWs, {
                          type: 'liveMetadata',
                          needsLocationPermission: true,
                        });
                      }
                      return {
                        id: call.id,
                        name: call.name,
                        response: {
                          result: found.ok
                            ? `${found.summary}\nVerified nearby places: ${found.places.map((p) => p.name).join(', ')}`
                            : found.error ||
                              'Live nearby place search is unavailable right now. Be honest and never invent names or addresses.',
                        },
                      };
                    }

                    if (call.name === 'search_web_info') {
                      const searchQuery =
                        typeof args.query === 'string' ? args.query.trim().slice(0, 300) : '';
                      if (!searchQuery) {
                        return {
                          id: call.id,
                          name: call.name,
                          response: { result: 'No search query was provided.' },
                        };
                      }
                      const searchRes = await fetchLiveWebSearch(searchQuery);
                      if (searchRes.sources.length > 0) {
                        sendWsJson(clientWs, {
                          type: 'liveMetadata',
                          sources: searchRes.sources,
                        });
                      }
                      return {
                        id: call.id,
                        name: call.name,
                        response: {
                          result:
                            searchRes.ok && searchRes.summary
                              ? searchRes.summary
                              : 'CRITICAL: Live Google Search failed or returned no verified results right now. Do NOT answer current events, ministers, government updates, prices, or news from memory! Warmly tell the user in their language that you do not know right now because live Google Search is unavailable.',
                        },
                      };
                    }

                    return {
                      id: call.id,
                      name: call.name ?? 'unknown',
                      response: {
                        result:
                          'That tool is unavailable. Answer honestly without inventing facts or telling the user to check a website.',
                      },
                    };
                  })
                ).then((functionResponses) => {
                  if (closed || sessionClosedByFallback || !sessionPromise) return;
                  void sessionPromise
                    .then((session) => {
                      if (!closed && !sessionClosedByFallback) {
                        session.sendToolResponse({ functionResponses });
                      }
                    })
                    .catch(() => {
                      // ignore closed session error
                    });
                });
              }

              const content = message.serverContent;
              if (!content) return;

              if (content.groundingMetadata) {
                const liveSources = extractSourcesFromGroundingMetadata(content.groundingMetadata);
                if (liveSources.length > 0) {
                  sendWsJson(clientWs, {
                    type: 'liveMetadata',
                    sources: liveSources,
                  });
                }
              }

              if (content.inputTranscription?.text) {
                sendWsJson(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                  finished: Boolean(content.inputTranscription.finished),
                });
              }

              if (content.outputTranscription?.text) {
                const cleanedTranscript = content.outputTranscription.text
                  .replace(/കുട്ടിപ്പി|കുട്ടപ്പി/g, 'കുട്ടാപ്പി')
                  .replace(/[\u0900-\u0CFF\u0D80-\u0DFF\u0600-\u06FF]+/g, '');
                if (cleanedTranscript) {
                  sendWsJson(clientWs, {
                    type: 'outputTranscript',
                    text: cleanedTranscript,
                    finished: Boolean(content.outputTranscription.finished),
                  });
                }
              }

              for (const part of content.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendWsJson(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }

              if (content.interrupted) {
                sendWsJson(clientWs, { type: 'interrupted' });
              }

              if (content.turnComplete) {
                sendWsJson(clientWs, { type: 'turnComplete' });
              }
            },
            onerror: (err: unknown) => {
              if (useGoogleSearch && !fellBackFromGrounding && isQuotaErrorMessage(err)) {
                console.warn('[WS /api/live] Google Search grounding quota hit, switching to live tools.');
                liveGroundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
                sessionClosedByFallback = true;
                fellBackFromGrounding = true;
                connectLiveSession(false);
                return;
              }
              console.error('[WS /api/live] Gemini Live error:', err);
              if (!closed && !sessionClosedByFallback) {
                const formatted = formatApiError(err);
                sendWsJson(clientWs, { type: 'error', message: formatted.message });
              }
            },
            onclose: (event: unknown) => {
              const closeEv = event as { code?: number; reason?: string };
              const closeReason = String(closeEv?.reason ?? '');
              const isGroundingCloseError =
                useGoogleSearch &&
                !fellBackFromGrounding &&
                (closeEv?.code === 1011 ||
                  closeEv?.code === 1007 ||
                  closeReason.toLowerCase().includes('quota') ||
                  Date.now() - openedAt < 4000);

              if (isGroundingCloseError && !closed) {
                console.warn(
                  '[WS /api/live] Google Search grounding closed early (code %s), falling back to live tools.',
                  closeEv?.code
                );
                if (closeEv?.code === 1011 || closeReason.toLowerCase().includes('quota')) {
                  liveGroundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
                }
                sessionClosedByFallback = true;
                fellBackFromGrounding = true;
                connectLiveSession(false);
                return;
              }

              if (!closed && !sessionClosedByFallback && clientWs.readyState === clientWs.OPEN) {
                sendWsJson(clientWs, { type: 'closed' });
                clientWs.close();
              }
              if (!sessionClosedByFallback) {
                cleanupSession();
              }
            },
          },
        });

        sessionPromise = nextSessionPromise;

        nextSessionPromise.catch((err) => {
          if (useGoogleSearch && !fellBackFromGrounding && !closed) {
            console.warn('[WS /api/live] Google Search grounding connect failed, falling back to live tools:', (err as Error)?.message);
            if (isQuotaErrorMessage(err)) {
              liveGroundingQuotaBlockedUntil = Date.now() + GROUNDING_QUOTA_COOLDOWN_MS;
            }
            sessionClosedByFallback = true;
            fellBackFromGrounding = true;
            connectLiveSession(false);
            return;
          }
          console.error('[WS /api/live] Failed to connect Gemini Live:', err);
          if (!closed && !sessionClosedByFallback) {
            const formatted = formatApiError(err);
            sendWsJson(clientWs, { type: 'error', message: formatted.message });
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.close();
            }
            cleanupSession();
          }
        });
      };

      const shouldTryLiveGoogleSearch = Date.now() >= liveGroundingQuotaBlockedUntil;
      connectLiveSession(shouldTryLiveGoogleSearch);
    })();

    clientWs.on('message', (raw) => {
      if (closed || !sessionPromise) return;
      let payload: { type?: string; data?: string; text?: string };
      try {
        payload = JSON.parse(raw.toString()) as { type?: string; data?: string; text?: string };
      } catch {
        return;
      }

      sessionPromise
        .then((session) => {
          if (closed) return;
          if (payload.type === 'audio' && typeof payload.data === 'string' && payload.data) {
            session.sendRealtimeInput({
              audio: { data: payload.data, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (payload.type === 'text' && typeof payload.text === 'string' && payload.text.trim()) {
            session.sendRealtimeInput({
              text: payload.text.trim().slice(0, 2000),
            });
          } else if (payload.type === 'audioStreamEnd') {
            session.sendRealtimeInput({ audioStreamEnd: true });
          }
        })
        .catch(() => {
          // Connection failure handled above
        });
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KUTTAPPI AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KUTTAPPI AI server:', err);
  process.exit(1);
});

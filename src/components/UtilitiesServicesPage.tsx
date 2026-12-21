import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  ChevronDown,
  ChevronUp,
  Droplets,
  ExternalLink,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Mic,
  Navigation,
  Phone,
  Search,
  ShieldAlert,
  Sparkles,
  Square,
  Sun,
  Volume2,
  Zap,
} from 'lucide-react';
import type { KuttappiVoiceName, TranscribeApiResponse, TtsApiResponse, VoiceGender } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';
import {
  base64AudioToObjectUrl,
  blobToBase64,
  detectLanguageFromText,
  speakWithDeviceSynthesis,
  stopDeviceSynthesis,
} from '../utils/audio';
import {
  DEFAULT_KERALA_UTILITY_LOCATION,
  ELECTRICAL_SAFETY_RULES,
  ELECTRICITY_GUIDES,
  EMERGENCY_REPORTING_STEPS,
  estimateKsebDomesticBill,
  OFFICIAL_UTILITY_PORTALS,
  UTILITY_EMERGENCY_CONTACTS,
  UTILITY_OFFICE_CATEGORIES,
  UTILITY_QUICK_LOOKUPS,
  WATER_GUIDES,
  type UtilityGuide,
  type UtilityLookupResponse,
  type UtilityLookupTopic,
  type UtilityOfficeCategoryId,
  type UtilityOfficeResult,
  type UtilityTabId,
} from '../types/utilities';

interface UtilitiesServicesPageProps {
  onBackToVoice: () => void;
  onAskKuttappi: (prompt: string) => void;
  onStartLiveVoice?: () => void;
  voiceName?: KuttappiVoiceName;
  voiceGender?: VoiceGender;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

function isQuotaError(err: unknown): boolean {
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object' && err !== null
        ? JSON.stringify(err)
        : String(err);
  return (
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceeded')
  );
}

function notifyQuotaExceededIfApplicable(err: unknown): boolean {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '#';
}

function sanitizeHttpUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed URL
  }
  return null;
}

function getTodayHoursLine(weekdayDescriptions?: string[]): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
  const matched = weekdayDescriptions.find((line) => line.toLowerCase().startsWith(todayName));
  return matched || weekdayDescriptions[0];
}

function UtilityOfficeMarker({
  office,
  pinColor,
  isSelected,
  onSelect,
}: {
  office: UtilityOfficeResult;
  pinColor: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: office.lat, lng: office.lng }}
        onClick={onSelect}
        title={office.displayName}
      >
        <Pin
          background={isSelected ? '#0A2A22' : pinColor}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.18 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect}>
          <div className="max-w-[220px] p-1 text-left">
            <p className="text-xs font-bold text-[#0A2A22] leading-snug">{office.displayName}</p>
            <p className="mt-0.5 text-[11px] text-[#476058] leading-snug">
              {office.formattedAddress}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-[#0B6E4F] tabular-nums">
              {office.distanceKm.toFixed(1)} km away
            </p>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B6E4F] hover:underline"
            >
              <Navigation className="w-3 h-3" aria-hidden="true" />
              <span>Directions</span>
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function NearbyUtilityOfficesMap({
  center,
  categoryId,
  lang,
  onResultsLoaded,
  onStatusChange,
}: {
  center: { lat: number; lng: number; label: string };
  categoryId: UtilityOfficeCategoryId;
  lang: 'ml' | 'en';
  onResultsLoaded: (results: UtilityOfficeResult[]) => void;
  onStatusChange: (loading: boolean, error: string | null) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [offices, setOffices] = useState<UtilityOfficeResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const searchSeqRef = useRef(0);

  const activeCategory = useMemo(
    () =>
      UTILITY_OFFICE_CATEGORIES.find((c) => c.id === categoryId) || UTILITY_OFFICE_CATEGORIES[0],
    [categoryId]
  );

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: center.lat, lng: center.lng });
  }, [map, center.lat, center.lng]);

  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;
    const seq = ++searchSeqRef.current;

    const runSearch = async () => {
      onStatusChange(true, null);
      try {
        const { Place } = placesLib;
        const result = await Place.searchByText({
          textQuery: `${activeCategory.textQuery} near ${center.label}`,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'nationalPhoneNumber',
            'websiteURI',
            'googleMapsURI',
            'regularOpeningHours',
          ],
          locationBias: {
            center: { lat: center.lat, lng: center.lng },
            radius: 15000,
          },
          maxResultCount: 10,
        });

        if (cancelled || seq !== searchSeqRef.current) return;

        const mapped: UtilityOfficeResult[] = [];
        for (const place of result.places || []) {
          const loc = place.location;
          if (!loc) continue;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

          const distanceKm = haversineKm({ lat: center.lat, lng: center.lng }, { lat, lng });
          mapped.push({
            id: place.id || `${lat.toFixed(5)},${lng.toFixed(5)}`,
            displayName: place.displayName || activeCategory.labelEn,
            formattedAddress: place.formattedAddress || 'Address available on Google Maps',
            lat,
            lng,
            distanceKm,
            phoneNumber: place.nationalPhoneNumber ?? undefined,
            websiteUri: place.websiteURI ?? undefined,
            googleMapsUri: place.googleMapsURI ?? undefined,
            weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? undefined,
            categoryId,
          });
        }

        mapped.sort((a, b) => a.distanceKm - b.distanceKm);
        setOffices(mapped);
        setSelectedId(mapped[0]?.id ?? null);
        onResultsLoaded(mapped);
        onStatusChange(false, null);
      } catch (err) {
        if (cancelled || seq !== searchSeqRef.current) return;
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        onResultsLoaded([]);
        setOffices([]);
        onStatusChange(
          false,
          quotaHit
            ? lang === 'ml'
              ? 'Google Maps പരിധി കഴിഞ്ഞതിനാൽ ഇപ്പോൾ മാപ്പ് ഫലങ്ങൾ ലഭ്യമല്ല.'
              : 'Google Maps quota reached. Please use official KSEB (1912) or KWA (1916) helplines.'
            : lang === 'ml'
              ? 'അടുത്തുള്ള ഓഫീസുകൾ തിരയാൻ കഴിഞ്ഞില്ല. മറ്റൊരു സ്ഥലം നൽകി ശ്രമിക്കൂ.'
              : 'Could not load nearby offices right now. Try searching your town or district.'
        );
      }
    };

    void runSearch();
    return () => {
      cancelled = true;
    };
  }, [placesLib, activeCategory, center.lat, center.lng, center.label, categoryId, lang, onResultsLoaded, onStatusChange]);

  return (
    <div className="w-full h-[270px] sm:h-[320px] rounded-2xl overflow-hidden border border-[#E2DFD3] bg-[#EFF5F0]">
      <GoogleMap
        defaultCenter={{ lat: center.lat, lng: center.lng }}
        defaultZoom={12}
        mapId="kuttappi-utilities-map"
        gestureHandling="greedy"
        disableDefaultUI={false}
        internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        <AdvancedMarker position={{ lat: center.lat, lng: center.lng }} title={center.label}>
          <Pin background="#0B6E4F" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={0.95} />
        </AdvancedMarker>
        {offices.map((office) => (
          <UtilityOfficeMarker
            key={office.id}
            office={office}
            pinColor={activeCategory.pinColor}
            isSelected={selectedId === office.id}
            onSelect={() => setSelectedId((prev) => (prev === office.id ? null : office.id))}
          />
        ))}
      </GoogleMap>
    </div>
  );
}

function GuideAccordionCard({
  guide,
  lang,
  onAskKuttappi,
}: {
  guide: UtilityGuide;
  lang: 'ml' | 'en';
  onAskKuttappi: (prompt: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const steps = lang === 'ml' ? guide.stepsMl : guide.stepsEn;
  const safeOfficialUrl = sanitizeHttpUrl(guide.officialUrl);

  return (
    <div className="bg-white border border-[#E5E3D7] rounded-2xl overflow-hidden shadow-2xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[64px] px-4 py-3.5 text-left flex items-start justify-between gap-3 hover:bg-[#FAFBF7] transition-colors"
        aria-expanded={expanded}
      >
        <div className="min-w-0">
          <h3 className="text-sm sm:text-[15px] font-bold text-[#0A2A22] leading-snug">
            {lang === 'ml' ? guide.titleMl : guide.titleEn}
          </h3>
          <p className="mt-1 text-xs text-[#526960] leading-snug">
            {lang === 'ml' ? guide.summaryMl : guide.summaryEn}
          </p>
        </div>
        <span className="mt-0.5 text-[#526960] shrink-0">
          {expanded ? (
            <ChevronUp className="w-5 h-5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-5 h-5" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-[#F0EDE3] bg-[#FFFDF9] space-y-3">
          <ol className="space-y-2 text-xs sm:text-sm text-[#1E3B33] leading-relaxed list-decimal pl-5">
            {steps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {safeOfficialUrl && (
              <a
                href={safeOfficialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{guide.officialLabel || 'Official Portal'}</span>
              </a>
            )}
            {guide.helpline && (
              <a
                href={sanitizeTelHref(guide.helpline)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#FDF6E7] hover:bg-[#F8EBCE] border border-[#E8D09B] text-[#7D520A] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Call {guide.helpline}</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onAskKuttappi(guide.voicePrompt)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#EEF8F2] hover:bg-[#DFEFE5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'ml' ? 'കുട്ടാപ്പിയോട് ചോദിക്കൂ' : 'Ask KUTTAPPI'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function UtilitiesServicesPage({
  onBackToVoice,
  onAskKuttappi,
  onStartLiveVoice,
  voiceName = 'Kore',
  voiceGender = 'female',
}: UtilitiesServicesPageProps) {
  const { firebaseUser } = useAuth();
  const [lang, setLang] = useState<'ml' | 'en'>('ml');
  const [activeTab, setActiveTab] = useState<UtilityTabId>('lookup');
  const [showSafetyPanel, setShowSafetyPanel] = useState(false);

  // Location state (shared between Live Lookup and Nearby Offices)
  const [locationLabel, setLocationLabel] = useState('');
  const [mapCenter, setMapCenter] = useState(DEFAULT_KERALA_UTILITY_LOCATION);
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  // Live Utility Lookup state
  const [lookupTopic, setLookupTopic] = useState<UtilityLookupTopic>('general');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<UtilityLookupResponse | null>(null);

  // In-page Voice Query & Listen Aloud TTS state
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [loadingTts, setLoadingTts] = useState(false);
  const [isSpeakingResult, setIsSpeakingResult] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    return () => {
      stopDeviceSynthesis();
      audio.pause();
      audio.src = '';
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, []);

  const stopSpeakingResult = useCallback(() => {
    stopDeviceSynthesis();
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.currentTime = 0;
    }
    setIsSpeakingResult(false);
    setLoadingTts(false);
  }, []);

  // KSEB Bill Estimator state
  const [calcMode, setCalcMode] = useState<'units' | 'meter'>('units');
  const [unitsInput, setUnitsInput] = useState('240');
  const [prevReading, setPrevReading] = useState('4200');
  const [currReading, setCurrReading] = useState('4440');
  const [phase, setPhase] = useState<'single' | 'three'>('single');

  // Nearby KSEB / KWA Offices state
  const [officeCategory, setOfficeCategory] = useState<UtilityOfficeCategoryId>('kseb');
  const [officeAreaInput, setOfficeAreaInput] = useState('');
  const [officeResults, setOfficeResults] = useState<UtilityOfficeResult[]>([]);
  const [officesLoading, setOfficesLoading] = useState(false);
  const [officesError, setOfficesError] = useState<string | null>(null);

  const computedBiMonthlyUnits = useMemo(() => {
    if (calcMode === 'units') {
      const n = Number(unitsInput);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    }
    const prev = Number(prevReading);
    const curr = Number(currReading);
    if (!Number.isFinite(prev) || !Number.isFinite(curr) || curr < prev) return 0;
    return curr - prev;
  }, [calcMode, unitsInput, prevReading, currReading]);

  const billEstimate = useMemo(
    () => estimateKsebDomesticBill(computedBiMonthlyUnits, phase),
    [computedBiMonthlyUnits, phase]
  );

  const handleRequestGpsLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNote(
        lang === 'ml'
          ? 'ഈ ഉപകരണത്തിൽ GPS ലഭ്യമല്ല. നിങ്ങളുടെ ജില്ലയോ സ്ഥലമോ ടൈപ്പ് ചെയ്യൂ.'
          : 'GPS is unavailable on this browser. Please type your district or town.'
      );
      return;
    }

    setLocatingGps(true);
    setLocationNote(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let resolvedName = `${lat.toFixed(3)}, ${lng.toFixed(3)}`;

        // Reverse geocode using Maps JS Geocoder if loaded, else safe Nominatim fallback label
        try {
          if (window.google?.maps?.Geocoder) {
            const geocoder = new window.google.maps.Geocoder();
            const geoRes = await geocoder.geocode({ location: { lat, lng } });
            const best = geoRes.results?.[0]?.formatted_address;
            if (best) {
              resolvedName = best;
            }
          }
        } catch {
          // Keep coordinate label if geocoder unavailable
        }

        setMapCenter({ lat, lng, label: resolvedName });
        setLocationLabel(resolvedName);
        setOfficeAreaInput(resolvedName);
        setLocatingGps(false);
        setLocationNote(
          lang === 'ml'
            ? `സ്ഥലം കണ്ടെത്തി: ${resolvedName}`
            : `Location detected: ${resolvedName}`
        );
      },
      () => {
        setLocatingGps(false);
        setLocationNote(
          lang === 'ml'
            ? 'ലൊക്കേഷൻ അനുമതി ലഭിച്ചില്ല. നിങ്ങളുടെ ജില്ല/സ്ഥലം മുകളിൽ ടൈപ്പ് ചെയ്യൂ.'
            : 'Location permission not granted. Please enter your town or district manually.'
        );
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 60000 }
    );
  }, [lang]);

  const runUtilityLookup = useCallback(
    async (customQuery?: string, customTopic?: UtilityLookupTopic) => {
      const q = (customQuery ?? lookupQuery).trim();
      const topic = customTopic ?? lookupTopic;
      if (!q) {
        setLookupError(
          lang === 'ml'
            ? 'ദയവായി കുടിവെള്ളം അല്ലെങ്കിൽ വൈദ്യുതി സംബന്ധിച്ച ചോദ്യം നൽകൂ.'
            : 'Please enter a water or electricity question.'
        );
        return;
      }

      setLookupLoading(true);
      setLookupError(null);

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (firebaseUser) {
          try {
            const token = await firebaseUser.getIdToken();
            if (token) headers.Authorization = `Bearer ${token}`;
          } catch {
            // Continue without token if refresh fails
          }
        }

        const res = await fetch('/api/utilities/lookup', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            topic,
            location: locationLabel.trim() || mapCenter.label,
            query: q,
            language: lang,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as Partial<UtilityLookupResponse> & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            data.error ||
              (lang === 'ml'
                ? 'വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല. ദയവായി വീണ്ടും ശ്രമിക്കൂ.'
                : 'Unable to fetch information right now. Please try again.')
          );
        }

        setLookupResult({
          topic: (data.topic as UtilityLookupTopic) || topic,
          language: data.language === 'en' ? 'en' : 'ml',
          summary: data.summary || '',
          disclaimer: data.disclaimer || '',
          groundedWithSearch: Boolean(data.groundedWithSearch),
          citations: Array.isArray(data.citations) ? data.citations : [],
        });
      } catch (err) {
        setLookupError(
          err instanceof Error
            ? err.message
            : lang === 'ml'
              ? 'സെർവറുമായി ബന്ധപ്പെടാൻ കഴിഞ്ഞില്ല.'
              : 'Could not reach the assistant right now.'
        );
      } finally {
        setLookupLoading(false);
      }
    },
    [firebaseUser, lang, locationLabel, lookupQuery, lookupTopic, mapCenter.label]
  );

  const handleVoiceQueryRecorded = useCallback(
    async (blob: Blob, mimeType: string) => {
      setTranscribingVoice(true);
      setLookupError(null);
      try {
        const audioBase64 = await blobToBase64(blob);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (firebaseUser) {
          try {
            const token = await firebaseUser.getIdToken();
            if (token) headers.Authorization = `Bearer ${token}`;
          } catch {
            // Continue without token
          }
        }
        const res = await fetch('/api/transcribe', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ audioBase64, mimeType }),
        });
        const data = (await res.json().catch(() => ({}))) as Partial<TranscribeApiResponse> & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Could not understand the voice query.');
        }
        const transcript = (data.transcript || '').trim();
        if (!transcript) {
          setLookupError(
            lang === 'ml'
              ? 'ശബ്ദം വ്യക്തമായി കേട്ടില്ല. ദയവായി വീണ്ടും സംസാരിക്കൂ.'
              : 'No speech detected. Please tap the mic and speak clearly.'
          );
          return;
        }
        const detected = detectLanguageFromText(transcript);
        if (detected.languageCode.startsWith('ml')) {
          setLang('ml');
        } else if (detected.languageCode.startsWith('en')) {
          setLang('en');
        }
        setLookupQuery(transcript);
        void runUtilityLookup(transcript, lookupTopic);
      } catch (err) {
        setLookupError(
          err instanceof Error
            ? err.message
            : lang === 'ml'
              ? 'ശബ്ദം തിരിച്ചറിയാൻ കഴിഞ്ഞില്ല.'
              : 'Could not transcribe voice query.'
        );
      } finally {
        setTranscribingVoice(false);
      }
    },
    [firebaseUser, lang, lookupTopic, runUtilityLookup]
  );

  const voiceQueryRecorder = useVoiceRecorder({
    isBusy: lookupLoading || transcribingVoice,
    autoVad: true,
    onRecorded: (blob, mimeType) => void handleVoiceQueryRecorded(blob, mimeType),
    onError: (msg) => setLookupError(msg),
    onUserInteraction: () => {},
    onBeforeStart: stopSpeakingResult,
  });

  const handleToggleVoiceQueryMic = () => {
    if (voiceQueryRecorder.isRecording) {
      voiceQueryRecorder.stopAndSend();
    } else {
      setLookupError(null);
      void voiceQueryRecorder.startRecording();
    }
  };

  const handlePlayLookupResult = useCallback(async () => {
    if (!lookupResult?.summary) return;
    if (isSpeakingResult) {
      stopSpeakingResult();
      return;
    }

    stopSpeakingResult();
    const spoken = lookupResult.summary.trim();
    const langCode = lookupResult.language === 'en' ? 'en-IN' : 'ml-IN';
    setLoadingTts(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        } catch {
          // Continue without token
        }
      }
      const res = await fetch('/api/tts', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          text: spoken,
          languageCode: langCode,
          voiceName,
          voiceGender,
        }),
      });
      if (!res.ok) {
        throw new Error('TTS unavailable');
      }
      const data = (await res.json()) as TtsApiResponse;
      if (!data.audioBase64) throw new Error('Empty audio');

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      const url = base64AudioToObjectUrl(data.audioBase64, data.mimeType || 'audio/wav');
      audioUrlRef.current = url;
      const audio = audioRef.current;
      if (!audio) return;
      audio.src = url;
      audio.onended = () => setIsSpeakingResult(false);
      audio.onerror = () => setIsSpeakingResult(false);
      setLoadingTts(false);
      await audio.play();
      setIsSpeakingResult(true);
    } catch {
      setLoadingTts(false);
      speakWithDeviceSynthesis(
        spoken,
        langCode,
        voiceGender,
        () => setIsSpeakingResult(true),
        () => setIsSpeakingResult(false),
        () => setIsSpeakingResult(false)
      );
    }
  }, [firebaseUser, isSpeakingResult, lookupResult, stopSpeakingResult, voiceGender, voiceName]);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    stopSpeakingResult();
    void runUtilityLookup();
  };

  const handleSearchAreaOffices = async (e: FormEvent) => {
    e.preventDefault();
    const area = officeAreaInput.trim();
    if (!area) return;

    setLocationNote(null);
    try {
      if (window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        const res = await geocoder.geocode({ address: `${area}, Kerala, India` });
        const loc = res.results?.[0]?.geometry?.location;
        if (loc) {
          const lat = loc.lat();
          const lng = loc.lng();
          const label = res.results[0].formatted_address || area;
          setMapCenter({ lat, lng, label });
          setLocationLabel(label);
          return;
        }
      }
    } catch (err) {
      notifyQuotaExceededIfApplicable(err);
    }

    // Fallback: update search query label around Kerala default center
    setMapCenter((prev) => ({ ...prev, label: area }));
    setLocationLabel(area);
  };

  const handleOfficesStatus = useCallback((loading: boolean, error: string | null) => {
    setOfficesLoading(loading);
    setOfficesError(error);
  }, []);

  const ksebPortals = useMemo(
    () => OFFICIAL_UTILITY_PORTALS.filter((p) => p.utility === 'electricity'),
    []
  );
  const kwaPortals = useMemo(
    () => OFFICIAL_UTILITY_PORTALS.filter((p) => p.utility === 'water'),
    []
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#FAF8F2]">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-5 pb-10">
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToVoice}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#E5E3D7] hover:bg-[#F3F8F4] text-[#0A2A22] inline-flex items-center justify-center shrink-0 transition-colors"
              aria-label="Back to KUTTAPPI voice home"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#0A2A22] leading-tight">
                {lang === 'ml'
                  ? 'ജലവും വൈദ്യുതിയും · Water & Electricity'
                  : 'Water & Electricity Assistant'}
              </h1>
              <p className="text-xs sm:text-sm text-[#476058]">
                {lang === 'ml'
                  ? 'KWA കുടിവെള്ളം · KSEB വൈദ്യുതി · ബിൽ, പരാതി, സോളാർ & സുരക്ഷ'
                  : 'Kerala Water Authority (KWA) · KSEB Bills, Outages, Solar & Safety'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="inline-flex rounded-xl bg-[#EFECE1] p-1"
              role="radiogroup"
              aria-label="Choose display language"
            >
              <button
                type="button"
                role="radio"
                aria-checked={lang === 'ml'}
                onClick={() => setLang('ml')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  lang === 'ml' ? 'bg-white text-[#0B6E4F] shadow-2xs' : 'text-[#476058]'
                }`}
              >
                മലയാളം
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lang === 'en'}
                onClick={() => setLang('en')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#0B6E4F] shadow-2xs' : 'text-[#476058]'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                stopSpeakingResult();
                if (onStartLiveVoice) {
                  onStartLiveVoice();
                } else {
                  onAskKuttappi(
                    lang === 'ml'
                      ? 'കുട്ടാപ്പി, എനിക്ക് കുടിവെള്ളം (KWA) അല്ലെങ്കിൽ വൈദ്യുതി (KSEB) സേവനങ്ങളിൽ സഹായം വേണം.'
                      : 'KUTTAPPI, I need help with water (KWA) or electricity (KSEB) services.'
                  );
                }
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-gradient-to-r from-[#15803D] to-[#0B6E4F] hover:from-[#166534] hover:to-[#085A40] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs whitespace-nowrap transition-colors"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ml' ? 'കുട്ടാപ്പിയോട് സംസാരിക്കൂ' : 'Live Voice'}</span>
            </button>
          </div>
        </div>

        {/* Emergency & Electrical Hazard Strip */}
        <section
          aria-label="Emergency water and electricity helplines"
          className="bg-white border border-[#E7CE93] rounded-2xl p-4 shadow-2xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#7D4E09]">
              <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ml'
                  ? '24×7 അടിയന്തര ഹെൽപ്‌ലൈനുകൾ (ഔദ്യോഗിക നമ്പറുകൾ)'
                  : '24×7 Official Emergency & Complaint Helplines'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSafetyPanel((prev) => !prev)}
              className="min-h-[36px] px-3 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lang === 'ml'
                  ? showSafetyPanel
                    ? 'സുരക്ഷാ നിർദ്ദേശങ്ങൾ മറയ്ക്കുക'
                    : 'വൈദ്യുതി അപകട മുന്നറിയിപ്പ്'
                  : showSafetyPanel
                    ? 'Hide Safety Alert'
                    : 'Electrical Hazard Safety'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {UTILITY_EMERGENCY_CONTACTS.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border px-3 py-2.5 flex flex-col justify-between gap-2 ${
                  item.tone === 'danger'
                    ? 'bg-[#FEF6F6] border-[#F3C6C6]'
                    : item.tone === 'electricity'
                      ? 'bg-[#FFFBF0] border-[#EDD8A3]'
                      : 'bg-[#F0F9FF] border-[#BAE6FD]'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-[#0A2A22] leading-snug">
                    {lang === 'ml' ? item.labelMl : item.labelEn}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#476058] leading-snug">
                    {lang === 'ml' ? item.descriptionMl : item.descriptionEn}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={item.telHref}
                    className={`flex-1 min-h-[40px] px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 tabular-nums transition-colors ${
                      item.tone === 'danger'
                        ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
                        : item.tone === 'electricity'
                          ? 'bg-[#B47B14] hover:bg-[#93620C] text-white'
                          : 'bg-[#0369A1] hover:bg-[#075985] text-white'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{item.number}</span>
                  </a>
                  {item.whatsappUrl && (
                    <a
                      href={item.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-2.5 rounded-lg bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                      aria-label="Open KSEB WhatsApp support"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Chat</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {showSafetyPanel && (
            <div className="mt-2 pt-3 border-t border-[#F0E2BE] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ELECTRICAL_SAFETY_RULES.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-xl bg-[#FEF6F6] border border-[#F5CECE] p-3 text-left"
                  >
                    <p className="text-xs font-bold text-[#991B1B]">
                      {lang === 'ml' ? rule.titleMl : rule.titleEn}
                    </p>
                    <p className="mt-1 text-xs text-[#4B1D1D] leading-relaxed">
                      {lang === 'ml' ? rule.detailMl : rule.detailEn}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EMERGENCY_REPORTING_STEPS.map((guide) => (
                  <div
                    key={guide.id}
                    className={`rounded-xl border p-3 text-left ${
                      guide.utility === 'electricity'
                        ? 'bg-[#FFFBF0] border-[#EDD8A3]'
                        : 'bg-[#F0F9FF] border-[#BAE6FD]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#0A2A22]">
                      {lang === 'ml' ? guide.titleMl : guide.titleEn}
                    </p>
                    <ol className="mt-1.5 space-y-1 text-xs text-[#324C43] list-decimal pl-4 leading-relaxed">
                      {(lang === 'ml' ? guide.stepsMl : guide.stepsEn).map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Primary Section Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          role="tablist"
          aria-label="Water and electricity sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'lookup'}
            onClick={() => setActiveTab('lookup')}
            className={`min-h-[48px] px-3 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'lookup'
                ? 'bg-[#0B6E4F] border-[#0B6E4F] text-white shadow-xs'
                : 'bg-white border-[#E5E3D7] text-[#0A2A22] hover:bg-[#F3F8F4]'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'ml' ? 'ചോദിക്കൂ · Live' : 'Ask & Check'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'electricity'}
            onClick={() => setActiveTab('electricity')}
            className={`min-h-[48px] px-3 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'electricity'
                ? 'bg-[#B47B14] border-[#B47B14] text-white shadow-xs'
                : 'bg-white border-[#E5E3D7] text-[#0A2A22] hover:bg-[#FFFBF0]'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'ml' ? 'വൈദ്യുതി · KSEB' : 'Electricity · KSEB'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'water'}
            onClick={() => setActiveTab('water')}
            className={`min-h-[48px] px-3 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'water'
                ? 'bg-[#0369A1] border-[#0369A1] text-white shadow-xs'
                : 'bg-white border-[#E5E3D7] text-[#0A2A22] hover:bg-[#F0F9FF]'
            }`}
          >
            <Droplets className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'ml' ? 'കുടിവെള്ളം · KWA' : 'Water · KWA'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'offices'}
            onClick={() => setActiveTab('offices')}
            className={`min-h-[48px] px-3 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              activeTab === 'offices'
                ? 'bg-[#0A2A22] border-[#0A2A22] text-white shadow-xs'
                : 'bg-white border-[#E5E3D7] text-[#0A2A22] hover:bg-[#F3F8F4]'
            }`}
          >
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{lang === 'ml' ? 'അടുത്ത ഓഫീസുകൾ' : 'Nearby Offices'}</span>
          </button>
        </div>

        {/* TAB 1: Location-Aware Live Utility Lookup & Voice Assistant */}
        {activeTab === 'lookup' && (
          <div className="space-y-4">
            <form
              onSubmit={handleLookupSubmit}
              className="bg-white border border-[#E5E3D7] rounded-3xl p-4 sm:p-6 shadow-2xs space-y-4"
            >
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0A2A22]">
                  {lang === 'ml'
                    ? 'സ്ഥലമനുസരിച്ച് കുടിവെള്ള-വൈദ്യുതി വിവരങ്ങൾ ചോദിക്കൂ'
                    : 'Location-Based Water & Electricity Assistant'}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#476058]">
                  {lang === 'ml'
                    ? 'നിങ്ങളുടെ സ്ഥലം നൽകിയാൽ പ്രാദേശിക KSEB / KWA വിവരങ്ങളും ഔദ്യോഗിക വഴികളും കുട്ടാപ്പി കണ്ടെത്തും. തത്സമയ ഡാറ്റ ലഭ്യമല്ലെങ്കിൽ അത് വ്യക്തമായി അറിയിക്കും.'
                    : 'Enter your district or area for tailored KSEB & KWA guidance. KUTTAPPI never fabricates live outage or supply timings and always highlights official sources.'}
                </p>
              </div>

              {/* Location Row */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <MapPin
                    className="w-4 h-4 text-[#0B6E4F] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder={
                      lang === 'ml'
                        ? 'നിങ്ങളുടെ സ്ഥലം / ജില്ല (ഉദാ: ആലുവ, എറണാകുളം / തൃശ്ശൂർ)'
                        : 'Your location / district (e.g., Aluva, Ernakulam or Thrissur)'
                    }
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl bg-[#F7F5EE] border border-[#E2DFD3] focus:border-[#0B6E4F] focus:bg-white text-sm text-[#0A2A22] placeholder:text-[#657970] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRequestGpsLocation}
                  disabled={locatingGps}
                  className="min-h-[46px] px-4 rounded-xl bg-[#EEF8F2] hover:bg-[#DFF1E6] border border-[#BDDCC9] text-[#0B6E4F] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {locatingGps ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{lang === 'ml' ? 'എന്റെ സ്ഥലം' : 'Use My Location'}</span>
                </button>
              </div>

              {locationNote && (
                <p className="text-xs text-[#0B6E4F] font-medium flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{locationNote}</span>
                </p>
              )}

              {/* Topic Selector */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'general', ml: 'എല്ലാം', en: 'General' },
                    { id: 'outage', ml: 'പവർ കട്ട് / തടസ്സം', en: 'Outages' },
                    { id: 'water', ml: 'കുടിവെള്ളം (KWA)', en: 'Water (KWA)' },
                    { id: 'electricity', ml: 'വൈദ്യുതി (KSEB)', en: 'Electricity (KSEB)' },
                    { id: 'solar', ml: 'റൂഫ്‌ടോപ്പ് സോളാർ', en: 'Rooftop Solar' },
                    { id: 'conservation', ml: 'ജലസംരക്ഷണം / മഴവെള്ളം', en: 'Rainwater & Saving' },
                  ] as Array<{ id: UtilityLookupTopic; ml: string; en: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLookupTopic(item.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                      lookupTopic === item.id
                        ? 'bg-[#0A2A22] border-[#0A2A22] text-white'
                        : 'bg-[#FAF8F2] border-[#E2DFD3] text-[#324C43] hover:bg-[#EFF5F0]'
                    }`}
                  >
                    {lang === 'ml' ? item.ml : item.en}
                  </button>
                ))}
              </div>

              {/* Query Input with Voice Mic Button */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleVoiceQueryMic}
                    disabled={lookupLoading || transcribingVoice}
                    aria-label={
                      voiceQueryRecorder.isRecording
                        ? 'Stop recording voice question'
                        : 'Speak your water or electricity question in Malayalam or any language'
                    }
                    className={`min-h-[48px] min-w-[48px] px-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
                      voiceQueryRecorder.isRecording
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                        : 'bg-[#EEF8F2] hover:bg-[#DFF1E6] border border-[#BDDCC9] text-[#0B6E4F]'
                    }`}
                  >
                    {transcribingVoice ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : voiceQueryRecorder.isRecording ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>{lang === 'ml' ? 'നിർത്തുക' : 'Stop'}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" aria-hidden="true" />
                        <span className="hidden sm:inline">
                          {lang === 'ml' ? 'സംസാരിക്കൂ' : 'Speak'}
                        </span>
                      </>
                    )}
                  </button>
                  <input
                    type="text"
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    placeholder={
                      voiceQueryRecorder.isRecording
                        ? lang === 'ml'
                          ? 'കേൾക്കുന്നു... നിങ്ങളുടെ ചോദ്യം പറയൂ'
                          : 'Listening... speak your question'
                        : transcribingVoice
                          ? lang === 'ml'
                            ? 'ശബ്ദം മനസ്സിലാക്കുന്നു...'
                            : 'Understanding voice...'
                          : lang === 'ml'
                            ? 'ചോദ്യം ചോദിക്കൂ... (ഉദാ: പുതിയ KWA കണക്ഷൻ / പവർ കട്ട് പരാതി / സോളാർ സബ്സിഡി)'
                            : 'Ask about KWA water, KSEB bill, power outage complaint, solar, or rainwater...'
                    }
                    className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#F7F5EE] border border-[#E2DFD3] focus:border-[#0B6E4F] focus:bg-white text-sm text-[#0A2A22] placeholder:text-[#657970] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading || transcribingVoice}
                  className="min-h-[48px] px-5 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  {lookupLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{lang === 'ml' ? 'വിവരം തേടുക' : 'Check Now'}</span>
                </button>
              </div>

              {/* Quick Suggestion Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {UTILITY_QUICK_LOOKUPS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={lookupLoading}
                    onClick={() => {
                      const q = lang === 'ml' ? preset.queryMl : preset.queryEn;
                      setLookupTopic(preset.topic);
                      setLookupQuery(q);
                      void runUtilityLookup(q, preset.topic);
                    }}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#FAF8F2] hover:bg-[#EEF8F2] border border-[#E5E3D7] text-left transition-colors"
                  >
                    <p className="text-xs font-bold text-[#0A2A22]">
                      {lang === 'ml' ? preset.labelMl : preset.labelEn}
                    </p>
                    <p className="text-[11px] text-[#526960] truncate mt-0.5">
                      {lang === 'ml' ? preset.queryMl : preset.queryEn}
                    </p>
                  </button>
                ))}
              </div>
            </form>

            {lookupError && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FDF3F2] border border-[#F2C9C5] p-4 text-xs sm:text-sm text-[#7D2218]"
              >
                {lookupError}
              </div>
            )}

            {lookupResult && (
              <div className="bg-white border border-[#C6DFD1] rounded-3xl p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B6E4F]">
                    {lookupResult.groundedWithSearch
                      ? lang === 'ml'
                        ? 'കുട്ടാപ്പി AI · വെബ് പരിശോധിച്ച വിവരം'
                        : 'KUTTAPPI AI · Search-Grounded Guidance'
                      : lang === 'ml'
                        ? 'കുട്ടാപ്പി AI · പൊതു മാർഗ്ഗനിർദ്ദേശം'
                        : 'KUTTAPPI AI · General Guidance'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={loadingTts}
                      onClick={() => void handlePlayLookupResult()}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                        isSpeakingResult
                          ? 'bg-[#0B6E4F] text-white'
                          : 'bg-[#FDF6E7] hover:bg-[#F8EBCE] border border-[#E8D09B] text-[#7D520A]'
                      }`}
                    >
                      {loadingTts ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : isSpeakingResult ? (
                        <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isSpeakingResult
                          ? lang === 'ml'
                            ? 'നിർത്തുക'
                            : 'Stop'
                          : lang === 'ml'
                            ? 'കേൾക്കാം'
                            : 'Listen Aloud'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopSpeakingResult();
                        onAskKuttappi(
                          `${lookupQuery}${locationLabel ? ` (Location: ${locationLabel})` : ''}`
                        );
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#EEF8F2] hover:bg-[#DFF1E6] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ml' ? 'ശബ്ദത്തിൽ തുടരുക' : 'Continue in Chat'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm sm:text-[15px] text-[#0A2A22] leading-relaxed whitespace-pre-wrap">
                  {lookupResult.summary}
                </p>

                {lookupResult.citations.length > 0 && (
                  <div className="pt-2 border-t border-[#EFECE1]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#526960] mb-1.5">
                      {lang === 'ml' ? 'ഔദ്യോഗിക / പരിശോധിച്ച ഉറവിടങ്ങൾ' : 'Referenced Sources'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {lookupResult.citations.map((cite) => (
                        <a
                          key={cite.url}
                          href={cite.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#FAF8F2] hover:bg-[#EEF8F2] border border-[#E2DFD3] text-xs font-medium text-[#0B6E4F] inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[200px]">{cite.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] sm:text-xs text-[#6F4C0B] bg-[#FDF8EC] border border-[#EFE0B9] rounded-xl px-3 py-2">
                  {lookupResult.disclaimer}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Electricity Services (KSEB), Bill Estimator, Solar & Safety */}
        {activeTab === 'electricity' && (
          <div className="space-y-5">
            {/* Official KSEB Portals */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#526960] px-1">
                {lang === 'ml'
                  ? 'ഔദ്യോഗിക KSEB & സോളാർ പോർട്ടലുകൾ'
                  : 'Official KSEB & Rooftop Solar Portals'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ksebPortals.map((portal) => (
                  <a
                    key={portal.id}
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-white hover:bg-[#FFFBF0] border border-[#E7DEC4] rounded-2xl p-4 flex flex-col justify-between gap-2.5 shadow-2xs transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[#0A2A22] leading-snug">
                          {lang === 'ml' ? portal.titleMl : portal.titleEn}
                        </p>
                        <ExternalLink
                          className="w-4 h-4 text-[#B47B14] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#476058] leading-snug">
                        {lang === 'ml' ? portal.descriptionMl : portal.descriptionEn}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#9A6A12]">
                      {portal.agency} · {new URL(portal.url).hostname}
                    </span>
                  </a>
                ))}
              </div>
            </section>

            {/* Interactive KSEB Bi-Monthly Domestic Bill Estimator */}
            <section className="bg-white border border-[#E5E3D7] rounded-3xl p-4 sm:p-6 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="w-10 h-10 rounded-xl bg-[#FFF6DF] text-[#B47B14] flex items-center justify-center shrink-0">
                    <Calculator className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-[#0A2A22]">
                      {lang === 'ml'
                        ? 'KSEB ഗാർഹിക ബിൽ എസ്റ്റിമേറ്റർ (ഏകദേശ കണക്ക്)'
                        : 'KSEB Domestic Bi-Monthly Bill Estimator'}
                    </h2>
                    <p className="text-xs text-[#526960]">
                      {lang === 'ml'
                        ? '2 മാസത്തെ യൂണിറ്റോ മീറ്റർ റീഡിംഗോ നൽകി ഏകദേശ ബിൽ തുക മനസ്സിലാക്കാം'
                        : 'Enter bi-monthly units or meter readings to estimate your domestic bill'}
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-xl bg-[#EFECE1] p-1">
                  <button
                    type="button"
                    onClick={() => setCalcMode('units')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                      calcMode === 'units' ? 'bg-white text-[#0B6E4F] shadow-2xs' : 'text-[#476058]'
                    }`}
                  >
                    {lang === 'ml' ? 'യൂണിറ്റ് (kWh)' : 'Total Units'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalcMode('meter')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                      calcMode === 'meter' ? 'bg-white text-[#0B6E4F] shadow-2xs' : 'text-[#476058]'
                    }`}
                  >
                    {lang === 'ml' ? 'മീറ്റർ റീഡിംഗ്' : 'Meter Reading'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {calcMode === 'units' ? (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#324C43] mb-1">
                      {lang === 'ml'
                        ? '2 മാസത്തെ ആകെ യൂണിറ്റ് (Bi-Monthly kWh)'
                        : 'Bi-Monthly Units Consumed (kWh)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={unitsInput}
                      onChange={(e) => setUnitsInput(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F5EE] border border-[#E2DFD3] focus:border-[#0B6E4F] focus:bg-white text-sm font-bold text-[#0A2A22] tabular-nums focus:outline-none"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#324C43] mb-1">
                        {lang === 'ml' ? 'പഴയ റീഡിംഗ് (Previous)' : 'Previous Reading (kWh)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={prevReading}
                        onChange={(e) => setPrevReading(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F5EE] border border-[#E2DFD3] focus:border-[#0B6E4F] focus:bg-white text-sm font-bold text-[#0A2A22] tabular-nums focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#324C43] mb-1">
                        {lang === 'ml' ? 'ഇപ്പോഴത്തെ റീഡിംഗ് (Current)' : 'Current Reading (kWh)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={currReading}
                        onChange={(e) => setCurrReading(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F7F5EE] border border-[#E2DFD3] focus:border-[#0B6E4F] focus:bg-white text-sm font-bold text-[#0A2A22] tabular-nums focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#324C43] mb-1">
                    {lang === 'ml' ? 'കണക്ഷൻ ഫേസ്' : 'Connection Phase'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhase('single')}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                        phase === 'single'
                          ? 'bg-[#0B6E4F] border-[#0B6E4F] text-white'
                          : 'bg-[#FAF8F2] border-[#E2DFD3] text-[#324C43]'
                      }`}
                    >
                      Single
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhase('three')}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                        phase === 'three'
                          ? 'bg-[#0B6E4F] border-[#0B6E4F] text-white'
                          : 'bg-[#FAF8F2] border-[#E2DFD3] text-[#324C43]'
                      }`}
                    >
                      Three
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FAF8F2] border border-[#E6DFC9] p-4 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center sm:text-left">
                  <div>
                    <p className="text-[11px] font-semibold text-[#526960]">
                      {lang === 'ml' ? '2 മാസത്തെ യൂണിറ്റ്' : 'Bi-Monthly Units'}
                    </p>
                    <p className="text-base font-extrabold text-[#0A2A22] tabular-nums">
                      {billEstimate.biMonthlyUnits} kWh
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[#526960]">
                      {lang === 'ml' ? 'ഏകദേശ എനർജി ചാർജ്' : 'Approx. Energy'}
                    </p>
                    <p className="text-base font-extrabold text-[#0A2A22] tabular-nums">
                      ₹{billEstimate.estimatedEnergyCharge}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[#526960]">
                      {lang === 'ml' ? 'ഫിക്സഡ് + ഡ്യൂട്ടി' : 'Fixed + Duty'}
                    </p>
                    <p className="text-base font-extrabold text-[#0A2A22] tabular-nums">
                      ₹{billEstimate.estimatedFixedCharge + billEstimate.estimatedDuty}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-[#0B6E4F]">
                      {lang === 'ml' ? 'ഏകദേശ ആകെ തുക' : 'Est. Bi-Monthly Bill'}
                    </p>
                    <p className="text-xl font-extrabold text-[#0B6E4F] tabular-nums">
                      ~₹{billEstimate.estimatedTotal}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#2B4B40] leading-relaxed flex items-start gap-2">
                  <Sun className="w-4 h-4 text-[#C8922A] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{lang === 'ml' ? billEstimate.tipMl : billEstimate.tipEn}</span>
                </p>

                <p className="text-[11px] text-[#7D5B1A]">
                  {lang === 'ml'
                    ? 'ശ്രദ്ധിക്കുക: ഇത് ഗാർഹിക ഉപയോഗം മനസ്സിലാക്കാനുള്ള ഏകദേശ കണക്ക് മാത്രമാണ്. ഫ്യുവൽ സർചാർജ്, സബ്സിഡി, KSERC പുതുക്കിയ നിരക്കുകൾ എന്നിവ അനുസരിച്ച് യഥാർത്ഥ ബിൽ വ്യത്യാസപ്പെടാം — കൃത്യമായ തുക quickpay.kseb.in-ൽ പരിശോധിക്കുക.'
                    : 'Note: Illustrative domestic estimate only (excludes variable fuel surcharge, BPL subsidies, or latest KSERC tariff revisions). Always verify your exact payable bill on quickpay.kseb.in.'}
                </p>
              </div>
            </section>

            {/* Step-by-Step KSEB Guides */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#526960] px-1">
                {lang === 'ml'
                  ? 'വൈദ്യുതി സേവന മാർഗ്ഗനിർദ്ദേശങ്ങൾ'
                  : 'Electricity & Rooftop Solar Guides'}
              </h2>
              <div className="space-y-2.5">
                {ELECTRICITY_GUIDES.map((guide) => (
                  <GuideAccordionCard
                    key={guide.id}
                    guide={guide}
                    lang={lang}
                    onAskKuttappi={onAskKuttappi}
                  />
                ))}
              </div>
            </section>

            {/* Electrical Safety Precautions */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#991B1B] px-1">
                {lang === 'ml'
                  ? 'വൈദ്യുതി സുരക്ഷാ മുൻകരുതലുകൾ (നിർബന്ധമായും ശ്രദ്ധിക്കുക)'
                  : 'Essential Electrical Safety Precautions'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ELECTRICAL_SAFETY_RULES.map((rule) => (
                  <div
                    key={rule.id}
                    className="bg-white border border-[#F1D0D0] rounded-2xl p-4 shadow-2xs"
                  >
                    <p className="text-sm font-bold text-[#991B1B]">
                      {lang === 'ml' ? rule.titleMl : rule.titleEn}
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-[#476058] leading-relaxed">
                      {lang === 'ml' ? rule.detailMl : rule.detailEn}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: Water Services (Kerala Water Authority & Conservation) */}
        {activeTab === 'water' && (
          <div className="space-y-5">
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#526960] px-1">
                {lang === 'ml'
                  ? 'ഔദ്യോഗിക കേരള വാട്ടർ അതോറിറ്റി (KWA) പോർട്ടലുകൾ'
                  : 'Official Kerala Water Authority (KWA) Portals'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {kwaPortals.map((portal) => (
                  <a
                    key={portal.id}
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-white hover:bg-[#F0F9FF] border border-[#C6E2F5] rounded-2xl p-4 flex flex-col justify-between gap-2.5 shadow-2xs transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[#0A2A22] leading-snug">
                          {lang === 'ml' ? portal.titleMl : portal.titleEn}
                        </p>
                        <ExternalLink
                          className="w-4 h-4 text-[#0369A1] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#476058] leading-snug">
                        {lang === 'ml' ? portal.descriptionMl : portal.descriptionEn}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#0369A1]">
                      {portal.agency} · {new URL(portal.url).hostname}
                    </span>
                  </a>
                ))}
              </div>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#526960] px-1">
                {lang === 'ml'
                  ? 'കുടിവെള്ള സേവനങ്ങളും മഴവെള്ള സംഭരണവും'
                  : 'Water Supply, Complaints & Rainwater Harvesting Guides'}
              </h2>
              <div className="space-y-2.5">
                {WATER_GUIDES.map((guide) => (
                  <GuideAccordionCard
                    key={guide.id}
                    guide={guide}
                    lang={lang}
                    onAskKuttappi={onAskKuttappi}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: Nearby KSEB & KWA Section Offices (Live Google Maps) */}
        {activeTab === 'offices' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E5E3D7] rounded-3xl p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'അടുത്തുള്ള KSEB / വാട്ടർ അതോറിറ്റി ഓഫീസുകൾ'
                      : 'Find Nearest KSEB & KWA Offices'}
                  </h2>
                  <p className="text-xs text-[#526960]">
                    {lang === 'ml'
                      ? `തിരയുന്ന പ്രദേശം: ${mapCenter.label}`
                      : `Showing verified offices near: ${mapCenter.label}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRequestGpsLocation}
                  disabled={locatingGps}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#EEF8F2] hover:bg-[#DFF1E6] border border-[#BDDCC9] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {locatingGps ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{lang === 'ml' ? 'എന്റെ സ്ഥലം ഉപയോഗിക്കൂ' : 'Use My Location'}</span>
                </button>
              </div>

              <form onSubmit={handleSearchAreaOffices} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={officeAreaInput}
                  onChange={(e) => setOfficeAreaInput(e.target.value)}
                  placeholder={
                    lang === 'ml'
                      ? 'ഏതെങ്കിലും ടൗൺ അല്ലെങ്കിൽ ജില്ല നൽകുക (ഉദാ: കോട്ടയം, പാലക്കാട്, കോഴിക്കോട്)'
                      : 'Enter any town or district in Kerala (e.g., Kottayam, Palakkad, Kozhikode)'
                  }
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F7F5EE] border border-[#E2DFD3] focus:border-[#0B6E4F] focus:bg-white text-sm text-[#0A2A22] placeholder:text-[#657970] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ml' ? 'സ്ഥലം മാറ്റുക' : 'Search Area'}</span>
                </button>
              </form>

              {/* Category Filter */}
              <div className="flex flex-wrap gap-2">
                {UTILITY_OFFICE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setOfficeCategory(cat.id)}
                    className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                      officeCategory === cat.id
                        ? 'bg-[#0A2A22] border-[#0A2A22] text-white'
                        : 'bg-[#FAF8F2] border-[#E2DFD3] text-[#324C43] hover:bg-[#EEF8F2]'
                    }`}
                  >
                    {lang === 'ml' ? cat.labelMl : cat.labelEn}
                  </button>
                ))}
              </div>

              {MAPS_API_KEY ? (
                <APIProvider apiKey={MAPS_API_KEY}>
                  <NearbyUtilityOfficesMap
                    center={mapCenter}
                    categoryId={officeCategory}
                    lang={lang}
                    onResultsLoaded={setOfficeResults}
                    onStatusChange={handleOfficesStatus}
                  />
                </APIProvider>
              ) : (
                <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5E3D7] p-4 text-xs text-[#476058]">
                  {lang === 'ml'
                    ? 'ലൈവ് മാപ്പ് താൽക്കാലികമായി ലഭ്യമല്ല. അടുത്തുള്ള സെക്ഷൻ ഓഫീസ് അറിയാൻ KSEB 1912 അല്ലെങ്കിൽ KWA 1916-ൽ വിളിക്കുക.'
                    : 'Live map is currently unavailable. Please call KSEB 1912 or KWA 1916 for your local section office contact.'}
                </div>
              )}

              {officesLoading && (
                <div className="flex items-center gap-2 text-xs text-[#476058] py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0B6E4F]" aria-hidden="true" />
                  <span>
                    {lang === 'ml'
                      ? 'അടുത്തുള്ള ഓഫീസുകൾ തിരയുന്നു...'
                      : 'Searching verified nearby offices...'}
                  </span>
                </div>
              )}

              {officesError && (
                <p className="text-xs text-[#7D2218] bg-[#FDF3F2] border border-[#F2C9C5] rounded-xl px-3.5 py-2.5">
                  {officesError}
                </p>
              )}

              {!officesLoading && officeResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {officeResults.map((office) => {
                    const todayHours = getTodayHoursLine(office.weekdayDescriptions);
                    const safeWebsite = sanitizeHttpUrl(office.websiteUri);
                    return (
                      <div
                        key={office.id}
                        className="rounded-2xl bg-[#FFFDF9] border border-[#E5E3D7] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#0A2A22] leading-snug">
                              {office.displayName}
                            </h3>
                            <span className="text-xs font-bold text-[#0B6E4F] tabular-nums whitespace-nowrap shrink-0">
                              {office.distanceKm.toFixed(1)} km
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#526960] leading-snug">
                            {office.formattedAddress}
                          </p>
                          {todayHours && (
                            <p className="mt-1 text-[11px] text-[#476058]">{todayHours}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{lang === 'ml' ? 'വഴി കാണുക' : 'Directions'}</span>
                          </a>

                          {office.phoneNumber && (
                            <a
                              href={sanitizeTelHref(office.phoneNumber)}
                              className="min-h-[40px] px-3 rounded-xl bg-[#EEF8F2] hover:bg-[#DFF1E6] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{office.phoneNumber}</span>
                            </a>
                          )}

                          {safeWebsite && (
                            <a
                              href={safeWebsite}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[40px] px-3 rounded-xl bg-[#FAF8F2] border border-[#E2DFD3] text-[#324C43] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Website</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

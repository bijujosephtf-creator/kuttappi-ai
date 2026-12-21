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
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CloudSun,
  ExternalLink,
  Info,
  Landmark,
  Leaf,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Mic,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Sprout,
  Square,
  Store,
  Tractor,
  Volume2,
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
  AGRI_HELPLINES,
  AGRI_OFFICE_CATEGORIES,
  AGRI_PRACTICE_GUIDES,
  AGRI_QUICK_LOOKUPS,
  AGRI_SCHEMES_AND_PORTALS,
  DEFAULT_KERALA_AGRI_LOCATION,
  getSoilPhGuidance,
  KERALA_CROP_GUIDES,
  type AgriLookupResponse,
  type AgriLookupTopic,
  type AgriOfficeCategoryId,
  type AgriOfficeResult,
  type AgriPracticeGuide,
  type AgriTabId,
} from '../types/agriculture';

interface AgricultureServicesPageProps {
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

function AgriOfficeMarker({
  office,
  pinColor,
  isSelected,
  onSelect,
}: {
  office: AgriOfficeResult;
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
          scale={isSelected ? 1.25 : 1.05}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect}>
          <div className="max-w-[240px] p-1 text-[#0A2A22]">
            <p className="font-bold text-sm leading-snug">{office.displayName}</p>
            <p className="mt-1 text-xs text-[#476058] leading-snug">{office.formattedAddress}</p>
            <p className="mt-1 text-xs font-semibold text-[#0B6E4F] tabular-nums">
              {office.distanceKm.toFixed(1)} km away
              {office.isOpenNow === true
                ? ' · Open now'
                : office.isOpenNow === false
                  ? ' · Closed now'
                  : ''}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
              {office.phoneNumber && (
                <a
                  href={sanitizeTelHref(office.phoneNumber)}
                  className="text-[#0B6E4F] hover:underline"
                >
                  Call
                </a>
              )}
              <a
                href={
                  sanitizeHttpUrl(office.googleMapsUri) ||
                  `https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1D4ED8] hover:underline"
              >
                Directions
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function AgriOfficesMapCanvas({
  center,
  hasUserGps,
  categoryId,
  customQuery,
  searchToken,
  selectedOfficeId,
  onSelectOffice,
  onResultsChange,
  onLoadingChange,
  onErrorChange,
}: {
  center: { lat: number; lng: number };
  hasUserGps: boolean;
  categoryId: AgriOfficeCategoryId;
  customQuery: string;
  searchToken: number;
  selectedOfficeId: string | null;
  onSelectOffice: (id: string | null) => void;
  onResultsChange: (offices: AgriOfficeResult[]) => void;
  onLoadingChange: (loading: boolean) => void;
  onErrorChange: (msg: string | null) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [offices, setOffices] = useState<AgriOfficeResult[]>([]);
  const activeCategory = useMemo(
    () => AGRI_OFFICE_CATEGORIES.find((c) => c.id === categoryId) || AGRI_OFFICE_CATEGORIES[0],
    [categoryId]
  );

  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center]);

  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const runPlacesSearch = async () => {
      onLoadingChange(true);
      onErrorChange(null);
      try {
        const PlaceClass = (placesLib as unknown as {
          Place?: {
            searchByText: (req: Record<string, unknown>) => Promise<{
              places?: Array<Record<string, unknown>>;
            }>;
          };
        }).Place;

        if (!PlaceClass?.searchByText) {
          throw new Error('Google Places library is loading. Please retry in a moment.');
        }

        const queryText = customQuery.trim()
          ? `${customQuery.trim()} ${activeCategory.searchQuery}`
          : activeCategory.searchQuery;

        const { places = [] } = await PlaceClass.searchByText({
          textQuery: queryText,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'nationalPhoneNumber',
            'internationalPhoneNumber',
            'websiteURI',
            'googleMapsURI',
            'regularOpeningHours',
            'rating',
            'userRatingCount',
          ],
          locationBias: {
            center,
            radius: 20000,
          },
          maxResultCount: 12,
          language: 'en-IN',
          region: 'IN',
        });

        if (cancelled) return;

        const mapped: AgriOfficeResult[] = [];
        for (const p of places) {
          const loc = p.location as { lat?: () => number; lng?: () => number } | undefined;
          const lat = typeof loc?.lat === 'function' ? loc.lat() : undefined;
          const lng = typeof loc?.lng === 'function' ? loc.lng() : undefined;
          if (typeof lat !== 'number' || typeof lng !== 'number') continue;

          const opening = p.regularOpeningHours as
            | { weekdayDescriptions?: string[]; isOpen?: () => boolean }
            | undefined;

          let isOpenNow: boolean | undefined;
          try {
            if (typeof opening?.isOpen === 'function') {
              isOpenNow = opening.isOpen();
            }
          } catch {
            isOpenNow = undefined;
          }

          const rawName = p.displayName as string | { text?: string } | undefined;
          const displayName =
            typeof rawName === 'string'
              ? rawName
              : typeof rawName?.text === 'string'
                ? rawName.text
                : 'Agricultural Office';

          mapped.push({
            id: String(p.id || `${lat}-${lng}`),
            displayName,
            formattedAddress: String(p.formattedAddress || 'Address available on Google Maps'),
            lat,
            lng,
            distanceKm: haversineKm(center, { lat, lng }),
            phoneNumber:
              (p.nationalPhoneNumber as string | undefined) ||
              (p.internationalPhoneNumber as string | undefined),
            websiteUri: p.websiteURI as string | undefined,
            googleMapsUri: p.googleMapsURI as string | undefined,
            isOpenNow,
            weekdayDescriptions: opening?.weekdayDescriptions,
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            userRatingCount:
              typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
          });
        }

        mapped.sort((a, b) => a.distanceKm - b.distanceKm);
        setOffices(mapped);
        onResultsChange(mapped);
        if (mapped.length > 0 && map) {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend(center);
          mapped.slice(0, 8).forEach((o) => bounds.extend({ lat: o.lat, lng: o.lng }));
          map.fitBounds(bounds, 48);
        }
      } catch (err) {
        if (cancelled) return;
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        onErrorChange(
          quotaHit
            ? 'Google Maps quota reached for this session. Use the official portals or Kisan Call Centre 1800-180-1551.'
            : err instanceof Error
              ? err.message
              : 'Could not load nearby agricultural offices right now.'
        );
        setOffices([]);
        onResultsChange([]);
      } finally {
        if (!cancelled) onLoadingChange(false);
      }
    };

    void runPlacesSearch();
    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    center,
    activeCategory,
    customQuery,
    searchToken,
    map,
    onResultsChange,
    onLoadingChange,
    onErrorChange,
  ]);

  return (
    <GoogleMap
      defaultCenter={center}
      defaultZoom={12}
      mapId="kuttappi-agri-map"
      gestureHandling="greedy"
      className="w-full h-full"
    >
      {hasUserGps && (
        <AdvancedMarker position={center} title="Your current location">
          <Pin background="#1D4ED8" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.1} />
        </AdvancedMarker>
      )}
      {offices.map((office) => (
        <AgriOfficeMarker
          key={office.id}
          office={office}
          pinColor={activeCategory.pinColor}
          isSelected={selectedOfficeId === office.id}
          onSelect={() => onSelectOffice(selectedOfficeId === office.id ? null : office.id)}
        />
      ))}
    </GoogleMap>
  );
}

export function AgricultureServicesPage({
  onBackToVoice,
  onAskKuttappi,
  onStartLiveVoice,
  voiceName = 'Kore',
  voiceGender = 'female',
}: AgricultureServicesPageProps) {
  const { firebaseUser } = useAuth();
  const [lang, setLang] = useState<'ml' | 'en'>('ml');
  const [activeTab, setActiveTab] = useState<AgriTabId>('crops');
  const [selectedCropId, setSelectedCropId] = useState<string>(KERALA_CROP_GUIDES[0].id);

  // Voice & Grounded AI Lookup state
  const [lookupTopic, setLookupTopic] = useState<AgriLookupTopic>('crops');
  const [lookupLocation, setLookupLocation] = useState('');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<AgriLookupResponse | null>(null);

  // Voice mic + TTS playback
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [isSpeakingResult, setIsSpeakingResult] = useState(false);
  const [loadingTts, setLoadingTts] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Practice Guides filter & expand
  const [practiceFilter, setPracticeFilter] = useState<
    'all' | AgriPracticeGuide['group']
  >('all');
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(
    AGRI_PRACTICE_GUIDES[0].id
  );

  // Soil pH Helper
  const [soilPhInput, setSoilPhInput] = useState('5.2');
  const soilGuidance = useMemo(
    () => getSoilPhGuidance(parseFloat(soilPhInput) || 5.2),
    [soilPhInput]
  );

  // Nearby Agricultural Offices Map state
  const [mapCenter, setMapCenter] = useState(DEFAULT_KERALA_AGRI_LOCATION);
  const [hasUserGps, setHasUserGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [officeCategory, setOfficeCategory] = useState<AgriOfficeCategoryId>('krishi_bhavan');
  const [officeSearchInput, setOfficeSearchInput] = useState('');
  const [appliedOfficeQuery, setAppliedOfficeQuery] = useState('');
  const [officeSearchToken, setOfficeSearchToken] = useState(0);
  const [officeResults, setOfficeResults] = useState<AgriOfficeResult[]>([]);
  const [selectedOfficeId, setSelectedOfficeId] = useState<string | null>(null);
  const [officesLoading, setOfficesLoading] = useState(false);
  const [officesError, setOfficesError] = useState<string | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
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

  const selectedCrop = useMemo(
    () => KERALA_CROP_GUIDES.find((c) => c.id === selectedCropId) || KERALA_CROP_GUIDES[0],
    [selectedCropId]
  );

  const filteredPractices = useMemo(
    () =>
      practiceFilter === 'all'
        ? AGRI_PRACTICE_GUIDES
        : AGRI_PRACTICE_GUIDES.filter((g) => g.group === practiceFilter),
    [practiceFilter]
  );

  const requestUserGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMapCenter({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Your GPS Location',
        });
        setHasUserGps(true);
        setGpsStatus('granted');
        setOfficeSearchToken((t) => t + 1);
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 180000 }
    );
  }, []);

  const runAgriLookup = useCallback(
    async (
      customQuery?: string,
      customTopic?: AgriLookupTopic,
      customCrop?: string,
      overrideLang?: 'ml' | 'en'
    ) => {
      const q = (customQuery ?? lookupQuery).trim();
      const t = customTopic ?? lookupTopic;
      const targetLang = overrideLang ?? lang;
      if (!q) {
        setLookupError(
          targetLang === 'ml'
            ? 'ദയവായി കൃഷിയുമായി ബന്ധപ്പെട്ട ഒരു ചോദ്യം ടൈപ്പ് ചെയ്യുകയോ സംസാരിക്കുകയോ ചെയ്യൂ.'
            : 'Please type or speak your farming question.'
        );
        return;
      }

      stopSpeakingResult();
      setLookupLoading(true);
      setLookupError(null);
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
        const res = await fetch('/api/agriculture/lookup', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            topic: t,
            crop: customCrop || (t === 'crops' ? selectedCrop.nameEn : ''),
            location: lookupLocation.trim(),
            query: q,
            language: targetLang,
          }),
        });
        const data = (await res.json()) as AgriLookupResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not fetch agriculture guidance.');
        }
        setLookupResult(data);
      } catch (err) {
        setLookupError(
          err instanceof Error ? err.message : 'Unable to fetch farming guidance right now.'
        );
      } finally {
        setLookupLoading(false);
      }
    },
    [firebaseUser, lang, lookupLocation, lookupQuery, lookupTopic, selectedCrop.nameEn, stopSpeakingResult]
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
        const data = (await res.json()) as TranscribeApiResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Voice transcription failed.');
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
        const nextLang: 'ml' | 'en' = detected.languageCode.startsWith('en') ? 'en' : 'ml';
        setLang(nextLang);
        setLookupQuery(transcript);
        void runAgriLookup(transcript, lookupTopic, '', nextLang);
      } catch (err) {
        setLookupError(
          err instanceof Error
            ? err.message
            : lang === 'ml'
              ? 'ശബ്ദം തിരിച്ചറിയാൻ കഴിഞ്ഞില്ല.'
              : 'Could not transcribe your voice query.'
        );
      } finally {
        setTranscribingVoice(false);
      }
    },
    [firebaseUser, lang, lookupTopic, runAgriLookup]
  );

  const voiceQueryRecorder = useVoiceRecorder({
    isBusy: lookupLoading || transcribingVoice,
    autoVad: true,
    onRecorded: (blob, mimeType) => void handleVoiceQueryRecorded(blob, mimeType),
    onError: (msg) => setLookupError(msg),
    onUserInteraction: () => {},
    onBeforeStart: stopSpeakingResult,
  });

  const handleToggleVoiceMic = () => {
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
      if (!res.ok) throw new Error('TTS unavailable');
      const data = (await res.json()) as TtsApiResponse;
      if (!data.audioBase64) throw new Error('Empty audio');

      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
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
      setIsSpeakingResult(true);
      speakWithDeviceSynthesis(
        spoken,
        langCode,
        voiceGender,
        () => setIsSpeakingResult(false),
        () => setIsSpeakingResult(false)
      );
    }
  }, [firebaseUser, isSpeakingResult, lookupResult, stopSpeakingResult, voiceGender, voiceName]);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAgriLookup();
  };

  const handleOfficeSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedOfficeQuery(officeSearchInput.trim());
    setOfficeSearchToken((t) => t + 1);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#FAF8F2]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
        {/* Top Module Header */}
        <section className="rounded-3xl bg-white border border-[#DCE5D8] overflow-hidden shadow-xs">
          <div className="h-1.5 w-full kasavu-border-top" aria-hidden="true" />
          <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBackToVoice}
                  className="min-h-[40px] px-3 rounded-xl bg-[#F2F7F3] hover:bg-[#E4EFE7] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ml' ? 'കുട്ടാപ്പി ഹോം' : 'Back to Voice'}</span>
                </button>
                <span className="text-xs font-medium text-[#526960]">
                  {lang === 'ml'
                    ? 'കൃഷിഭവൻ · വിളകൾ · മണ്ണ് · ജൈവകൃഷി · പദ്ധതികൾ'
                    : 'Crops · Soil & Organic · Livestock · Markets · Krishi Bhavan'}
                </span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0A2A22]">
                {lang === 'ml'
                  ? 'കൃഷി സഹായി · KUTTAPPI Agriculture'
                  : 'KUTTAPPI Agriculture & Farming Assistant'}
              </h1>
              <p className="mt-1.5 text-sm text-[#476058] max-w-2xl leading-relaxed">
                {lang === 'ml'
                  ? 'കേരളത്തിലെ വിളകൾ, ആധുനിക കൃഷിരീതികൾ, മണ്ണ് പരിശോധന, ജൈവവളം, കീടനിയന്ത്രണം, ക്ഷീര-കോഴി-മത്സ്യ-കൂൺ-തേനീച്ച കൃഷി, കാർഷിക വിപണി, സർക്കാർ പദ്ധതികൾ എന്നിവയ്ക്കുള്ള വിശ്വസ്ത സഹായി.'
                  : 'Practical, verified guidance on Kerala & Indian crops, soil health, organic & bio-fertilizers, IPM pest care, irrigation, machinery, dairy/poultry/fish/mushroom/beekeeping, markets, schemes, and nearby Krishi Bhavans.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                role="group"
                aria-label="Language switch"
                className="inline-flex items-center p-1 rounded-xl bg-[#F1F5EE] border border-[#DCE5D8]"
              >
                <button
                  type="button"
                  onClick={() => setLang('ml')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    lang === 'ml'
                      ? 'bg-[#0B6E4F] text-white shadow-2xs'
                      : 'text-[#476058] hover:text-[#0A2A22]'
                  }`}
                >
                  മലയാളം
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    lang === 'en'
                      ? 'bg-[#0B6E4F] text-white shadow-2xs'
                      : 'text-[#476058] hover:text-[#0A2A22]'
                  }`}
                >
                  English
                </button>
              </div>

              {onStartLiveVoice && (
                <button
                  type="button"
                  onClick={onStartLiveVoice}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'ml' ? 'കുട്ടാപ്പിയോട് സംസാരിക്കൂ' : 'Live Voice'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Primary Module Tabs */}
          <div className="px-5 sm:px-6 pb-4 flex items-center gap-2 overflow-x-auto">
            {(
              [
                {
                  id: 'crops',
                  labelMl: 'ചോദിക്കാം & വിള ഗൈഡ്',
                  labelEn: 'Ask & Crop Guides',
                  icon: Sprout,
                },
                {
                  id: 'farming',
                  labelMl: 'കൃഷിരീതി, മണ്ണ് & മൃഗസംരക്ഷണം',
                  labelEn: 'Farming, Soil & Allied',
                  icon: Tractor,
                },
                {
                  id: 'markets_schemes',
                  labelMl: 'വിപണി, പദ്ധതികൾ & pH ചെക്കർ',
                  labelEn: 'Markets, Schemes & Soil pH',
                  icon: Store,
                },
                {
                  id: 'offices',
                  labelMl: 'അടുത്തുള്ള കൃഷിഭവൻ & മാപ്പ്',
                  labelEn: 'Nearby Krishi Bhavans',
                  icon: MapPin,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0A2A22] text-white'
                      : 'bg-[#F4F6F0] text-[#3B524A] hover:bg-[#E7EFE8]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ml' ? tab.labelMl : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Official Helplines Strip */}
        <section
          aria-label="Official farming helplines"
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          {AGRI_HELPLINES.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#DCE5D8] p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0B6E4F]">
                  {lang === 'ml' ? item.titleMl : item.titleEn}
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-[#0A2A22] tabular-nums">
                  {item.number}
                </p>
                <p className="mt-0.5 text-xs text-[#526960] leading-snug">
                  {lang === 'ml' ? item.noteMl : item.noteEn}
                </p>
              </div>
              <a
                href={sanitizeTelHref(item.dialNumber)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'ml' ? 'വിളിക്കൂ' : 'Call'}</span>
              </a>
            </div>
          ))}
        </section>

        {/* TAB 1: Voice/Text Farming Assistant + Kerala Crop Cultivation Guides */}
        {activeTab === 'crops' && (
          <div className="space-y-6">
            {/* Voice-Enabled Ask KUTTAPPI Agriculture Box */}
            <section className="rounded-3xl bg-white border border-[#DCE5D8] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'കുട്ടാപ്പിയോട് കൃഷി സംശയങ്ങൾ ചോദിക്കൂ'
                      : 'Ask KUTTAPPI Any Farming Question'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? 'മൈക്ക് ടാപ്പ് ചെയ്ത് മലയാളത്തിൽ സംസാരിക്കാം അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യാം — ഔദ്യോഗിക വിവരങ്ങൾ മാത്രം.'
                      : 'Tap the mic to speak in Malayalam or English, or type below. Live web-grounded & strictly verified.'}
                  </p>
                </div>
                <span className="text-xs text-[#526960] shrink-0">
                  {lang === 'ml' ? 'വ്യാജ വിലകളോ പദ്ധതികളോ നൽകില്ല' : 'No invented schemes or prices'}
                </span>
              </div>

              {/* Topic Selector */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'crops', ml: 'വിള കൃഷി', en: 'Crops' },
                    { id: 'soil_fertilizer', ml: 'മണ്ണും വളവും', en: 'Soil & Organic' },
                    { id: 'pest_disease', ml: 'കീട-രോഗം', en: 'Pest & IPM' },
                    { id: 'irrigation_machinery', ml: 'നന & യന്ത്രം', en: 'Irrigation & Tools' },
                    { id: 'livestock_allied', ml: 'ക്ഷീര/മത്സ്യ/കൂൺ', en: 'Livestock & Allied' },
                    { id: 'market_schemes', ml: 'വിപണി & പദ്ധതി', en: 'Markets & Schemes' },
                    { id: 'weather_business', ml: 'കാലാവസ്ഥ & ബിസിനസ്', en: 'Weather & Business' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLookupTopic(item.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      lookupTopic === item.id
                        ? 'bg-[#0B6E4F] text-white'
                        : 'bg-[#F4F6F0] text-[#3B524A] hover:bg-[#E7EFE8]'
                    }`}
                  >
                    {lang === 'ml' ? item.ml : item.en}
                  </button>
                ))}
              </div>

              <form onSubmit={handleLookupSubmit} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-3">
                  <input
                    type="text"
                    value={lookupLocation}
                    onChange={(e) => setLookupLocation(e.target.value)}
                    placeholder={
                      lang === 'ml' ? 'ജില്ല / സ്ഥലം (ഉദാ: ഇടുക്കി, കോട്ടയം)' : 'District / Area (e.g., Idukki, Thrissur)'
                    }
                    className="min-h-[46px] px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077] focus:outline-2 focus:outline-[#0B6E4F]"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder={
                        lang === 'ml'
                          ? 'ഉദാ: കുരുമുളക് ദ്രുതവാട്ടത്തിന് ജൈവ പ്രതിവിധി എന്താണ്?'
                          : 'e.g., How to prevent quick wilt in black pepper organically?'
                      }
                      className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077] focus:outline-2 focus:outline-[#0B6E4F]"
                    />
                    <button
                      type="button"
                      onClick={handleToggleVoiceMic}
                      disabled={lookupLoading || transcribingVoice}
                      aria-label={
                        voiceQueryRecorder.isRecording
                          ? 'Stop voice recording and search'
                          : 'Speak your farming question'
                      }
                      className={`min-h-[46px] min-w-[46px] px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors shrink-0 ${
                        voiceQueryRecorder.isRecording
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F]'
                      }`}
                    >
                      {transcribingVoice ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : voiceQueryRecorder.isRecording ? (
                        <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                      ) : (
                        <Mic className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span className="hidden sm:inline">
                        {transcribingVoice
                          ? lang === 'ml'
                            ? 'കേൾക്കുന്നു...'
                            : 'Listening...'
                          : voiceQueryRecorder.isRecording
                            ? lang === 'ml'
                              ? 'നിർത്തൂ'
                              : 'Stop'
                            : lang === 'ml'
                              ? 'സംസാരിക്കൂ'
                              : 'Speak'}
                      </span>
                    </button>
                    <button
                      type="submit"
                      disabled={lookupLoading || transcribingVoice}
                      className="min-h-[46px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      {lookupLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Search className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{lang === 'ml' ? 'അന്വേഷിക്കൂ' : 'Ask'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Quick Lookup Starters */}
              <div className="flex flex-wrap gap-2 pt-1">
                {AGRI_QUICK_LOOKUPS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={lookupLoading}
                    onClick={() => {
                      const q = lang === 'ml' ? item.queryMl : item.queryEn;
                      setLookupTopic(item.topic);
                      setLookupQuery(q);
                      void runAgriLookup(q, item.topic);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAFBF7] hover:bg-[#EEF7F1] border border-[#DDE6D9] text-xs font-semibold text-[#183C31] transition-colors text-left"
                  >
                    {lang === 'ml' ? item.labelMl : item.labelEn}
                  </button>
                ))}
              </div>

              {lookupError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-2xl bg-[#FDF3F2] border border-[#F2C9C5] text-xs sm:text-sm text-[#7D2218]"
                >
                  {lookupError}
                </div>
              )}

              {lookupResult && (
                <div className="rounded-2xl bg-[#F5FAF6] border border-[#CBE0D2] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#476058]">
                      <span className="font-bold text-[#0B6E4F]">
                        {lang === 'ml' ? 'കുട്ടാപ്പിയുടെ കൃഷി മറുപടി' : 'KUTTAPPI Farming Guidance'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {lookupResult.groundedWithSearch
                          ? lang === 'ml'
                            ? 'ഔദ്യോഗിക വെബ് വിവരങ്ങൾ പരിശോധിച്ചു'
                            : 'Web-grounded guidance'
                          : lang === 'ml'
                            ? 'പൊതു മാർഗ്ഗനിർദ്ദേശം'
                            : 'General guidance'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handlePlayLookupResult()}
                        disabled={loadingTts}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          isSpeakingResult
                            ? 'bg-[#C8922A] text-white'
                            : 'bg-white border border-[#C6DCCD] text-[#0B6E4F] hover:bg-[#ECF7F1]'
                        }`}
                      >
                        {loadingTts ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : isSpeakingResult ? (
                          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isSpeakingResult
                            ? lang === 'ml'
                              ? 'നിർത്തൂ'
                              : 'Stop'
                            : lang === 'ml'
                              ? 'കേൾക്കാം · Listen'
                              : 'Listen Aloud'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onAskKuttappi(lookupQuery || lookupResult.summary.slice(0, 140))}
                        className="min-h-[38px] px-3 rounded-xl bg-white border border-[#C6DCCD] text-[#0A2A22] hover:bg-[#ECF7F1] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                        <span>{lang === 'ml' ? 'തുടർചോദ്യം' : 'Continue in Chat'}</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15px] text-[#0A2A22] leading-relaxed whitespace-pre-line">
                    {lookupResult.summary}
                  </p>

                  {lookupResult.citations.length > 0 && (
                    <div className="pt-2 border-t border-[#D7E7DC] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                      <span className="font-semibold text-[#476058]">
                        {lang === 'ml' ? 'സ്രോതസ്സുകൾ:' : 'Sources:'}
                      </span>
                      {lookupResult.citations.map((c) => (
                        <a
                          key={c.url}
                          href={sanitizeHttpUrl(c.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#0B6E4F] hover:underline inline-flex items-center gap-1"
                        >
                          <span className="truncate max-w-[200px]">{c.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-[#5E4713] bg-[#FDF8EC] border border-[#EBD8A8] rounded-xl px-3 py-2 flex items-start gap-2">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#9A6A12]" aria-hidden="true" />
                    <span>{lookupResult.disclaimer}</span>
                  </p>
                </div>
              )}
            </section>

            {/* Kerala Crop Cultivation Handbook */}
            <section className="rounded-3xl bg-white border border-[#DCE5D8] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0A2A22]">
                  {lang === 'ml'
                    ? 'പ്രധാന വിളകളുടെ കൃഷി ഗൈഡ് (കേരളം)'
                    : 'Major Kerala Crop Cultivation Guides'}
                </h2>
                <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                  {lang === 'ml'
                    ? 'തെങ്ങ്, റബ്ബർ, കുരുമുളക്, ഏലം, നെല്ല്, വാഴ, പച്ചക്കറികൾ, പഴവർഗ്ഗങ്ങൾ — ഒരു വിള തിരഞ്ഞെടുക്കൂ.'
                    : 'Select a crop to view planting season, soil & water care, recommended varieties, organic nutrition, and IPM pest control.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {KERALA_CROP_GUIDES.map((crop) => {
                  const active = crop.id === selectedCrop.id;
                  return (
                    <button
                      key={crop.id}
                      type="button"
                      onClick={() => setSelectedCropId(crop.id)}
                      className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl text-left transition-colors border ${
                        active
                          ? 'bg-[#0B6E4F] text-white border-[#0B6E4F]'
                          : 'bg-[#FAFBF7] text-[#0A2A22] border-[#DCE5D8] hover:bg-[#EFF7F1]'
                      }`}
                    >
                      <p className="text-xs sm:text-sm font-bold leading-snug truncate">
                        {lang === 'ml' ? crop.nameMl : crop.nameEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Selected Crop Detail Panel */}
              <div className="rounded-2xl bg-[#FAFBF7] border border-[#DCE5D8] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#E4EBDF]">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#0A2A22]">
                      {lang === 'ml' ? selectedCrop.nameMl : selectedCrop.nameEn}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#0B6E4F] font-semibold mt-0.5">
                      {lang === 'ml' ? selectedCrop.seasonMl : selectedCrop.seasonEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const prompt =
                        lang === 'ml' ? selectedCrop.askPromptMl : selectedCrop.askPromptEn;
                      setLookupTopic('crops');
                      setLookupQuery(prompt);
                      void runAgriLookup(prompt, 'crops', selectedCrop.nameEn);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Leaf className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'ml' ? 'കൂടുതൽ വിവരം ചോദിക്കൂ' : 'Ask KUTTAPPI Details'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#0B6E4F]">
                      {lang === 'ml' ? 'മികച്ച ഇനങ്ങൾ' : 'Recommended Varieties'}
                    </p>
                    <p className="text-[#18332B] leading-relaxed">
                      {lang === 'ml' ? selectedCrop.varietiesMl : selectedCrop.varietiesEn}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#0B6E4F]">
                      {lang === 'ml' ? 'മണ്ണും ജലസേചനവും' : 'Soil & Water Management'}
                    </p>
                    <p className="text-[#18332B] leading-relaxed">
                      {lang === 'ml' ? selectedCrop.soilAndWaterMl : selectedCrop.soilAndWaterEn}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#0B6E4F]">
                      {lang === 'ml' ? 'ജൈവവളവും പോഷണവും' : 'Organic & Nutrient Care'}
                    </p>
                    <p className="text-[#18332B] leading-relaxed">
                      {lang === 'ml'
                        ? selectedCrop.fertilizerOrganicMl
                        : selectedCrop.fertilizerOrganicEn}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#9A6A12]">
                      {lang === 'ml' ? 'കീട-രോഗ നിയന്ത്രണം (IPM)' : 'Pest & Disease Management (IPM)'}
                    </p>
                    <p className="text-[#18332B] leading-relaxed">
                      {lang === 'ml' ? selectedCrop.pestDiseaseIpmMl : selectedCrop.pestDiseaseIpmEn}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: Modern Farming, Soil, Organic, IPM, Irrigation, Machinery, Livestock, Mushroom, Beekeeping, Weather & Business */}
        {activeTab === 'farming' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', ml: 'എല്ലാം', en: 'All Guides' },
                  { id: 'modern_soil', ml: 'ആധുനിക കൃഷി & മണ്ണ്', en: 'Modern Tech & Soil' },
                  { id: 'organic_pest', ml: 'ജൈവവളം & കീടനിയന്ത്രണം', en: 'Organic & IPM' },
                  { id: 'irrigation_machinery', ml: 'ജലസേചനം & യന്ത്രം', en: 'Irrigation & Machinery' },
                  { id: 'livestock_allied', ml: 'ക്ഷീര/കോഴി/മത്സ്യ/കൂൺ/തേനീച്ച', en: 'Livestock, Mushroom & Bees' },
                  { id: 'weather_business', ml: 'കാലാവസ്ഥ & ഭക്ഷ്യസംസ്കരണം', en: 'Weather & Agri-Business' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPracticeFilter(f.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    practiceFilter === f.id
                      ? 'bg-[#0B6E4F] text-white'
                      : 'bg-white border border-[#DCE5D8] text-[#3B524A] hover:bg-[#EFF7F1]'
                  }`}
                >
                  {lang === 'ml' ? f.ml : f.en}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredPractices.map((guide) => {
                const isOpen = expandedGuideId === guide.id;
                const steps = lang === 'ml' ? guide.stepsMl : guide.stepsEn;
                return (
                  <article
                    key={guide.id}
                    className="rounded-2xl bg-white border border-[#DCE5D8] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedGuideId(isOpen ? null : guide.id)}
                        className="w-full text-left flex items-start justify-between gap-3"
                      >
                        <div>
                          <h3 className="text-base sm:text-lg font-extrabold text-[#0A2A22] leading-snug">
                            {lang === 'ml' ? guide.titleMl : guide.titleEn}
                          </h3>
                          <p className="mt-1 text-xs sm:text-sm text-[#476058] leading-relaxed">
                            {lang === 'ml' ? guide.summaryMl : guide.summaryEn}
                          </p>
                        </div>
                        <span className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F4F7F3] text-[#0B6E4F] inline-flex items-center justify-center shrink-0">
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      {isOpen && (
                        <ol className="mt-4 pt-4 border-t border-[#E8EFE5] space-y-2.5 text-sm text-[#18332B]">
                          {steps.map((step, index) => (
                            <li key={index} className="flex items-start gap-2.5 leading-relaxed">
                              <span className="font-bold text-[#0B6E4F] tabular-nums shrink-0">
                                {index + 1}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#EEF3EC] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAskKuttappi(lang === 'ml' ? guide.askPromptMl : guide.askPromptEn)
                        }
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'ml' ? 'കുട്ടാപ്പിയോട് ചോദിക്കൂ' : 'Ask KUTTAPPI'}</span>
                      </button>

                      {guide.portalUrl && (
                        <a
                          href={sanitizeHttpUrl(guide.portalUrl) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-3 rounded-xl text-xs font-bold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <span>{guide.portalLabel || 'Official Portal'}</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: Agricultural Markets, Government Schemes & Soil pH Educational Helper */}
        {activeTab === 'markets_schemes' && (
          <div className="space-y-6">
            {/* Strict Honesty Banner */}
            <div className="rounded-2xl bg-[#FDF8EC] border border-[#E9D4A0] p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#9A6A12] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs sm:text-sm text-[#5A3F08] leading-relaxed">
                <p className="font-bold">
                  {lang === 'ml'
                    ? 'ഔദ്യോഗിക വിവരങ്ങൾ മാത്രം — വ്യാജ വിലകളോ സബ്സിഡി വാഗ്ദാനങ്ങളോ ഇല്ല'
                    : 'Verified Official Sources Only — No Fabricated Prices or Subsidies'}
                </p>
                <p className="mt-0.5">
                  {lang === 'ml'
                    ? 'വിള വിലകൾ, സബ്സിഡി നിരക്കുകൾ, അപേക്ഷാ അവസാന തീയതികൾ എന്നിവ ഓരോ ദിവസവും മാറാം. താഴെ നൽകിയ ഔദ്യോഗിക സർക്കാർ പോർട്ടലുകളിലൂടെയോ കൃഷിഭവനിലൂടെയോ നേരിട്ട് ഉറപ്പാക്കുക.'
                    : 'Crop market prices, subsidy percentages, loan interest rates, and application windows change regularly. Always verify directly on the official government portals below or at your local Krishi Bhavan.'}
                </p>
              </div>
            </div>

            {/* Interactive Soil pH & Liming Educational Helper */}
            <section className="rounded-3xl bg-white border border-[#DCE5D8] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'മണ്ണ് pH പരിശോധനാ സഹായി (വിദ്യാഭ്യാസ ഗൈഡ്)'
                      : 'Soil pH Interpretation Helper (Educational Guide)'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058]">
                    {lang === 'ml'
                      ? 'നിങ്ങളുടെ സോയിൽ ഹെൽത്ത് കാർഡിലെ pH മൂല്യം തിരഞ്ഞെടുത്ത് മണ്ണിന്റെ അവസ്ഥ മനസ്സിലാക്കാം.'
                      : 'Slide to your Soil Health Card pH value to understand acidity and safe improvement steps.'}
                  </p>
                </div>
                <span className="text-xl font-extrabold text-[#0B6E4F] tabular-nums">
                  pH {Number(soilPhInput).toFixed(1)}
                </span>
              </div>

              <div className="space-y-2">
                <label htmlFor="soil-ph-slider" className="text-xs font-semibold text-[#476058] block">
                  {lang === 'ml'
                    ? 'മണ്ണിന്റെ pH മൂല്യം (4.0 – 8.5)'
                    : 'Measured Soil pH (4.0 Acidic — 7.0 Neutral — 8.5 Alkaline)'}
                </label>
                <input
                  id="soil-ph-slider"
                  type="range"
                  min="4.0"
                  max="8.5"
                  step="0.1"
                  value={soilPhInput}
                  onChange={(e) => setSoilPhInput(e.target.value)}
                  className="w-full accent-[#0B6E4F]"
                />
                <div className="flex justify-between text-[11px] text-[#526960] tabular-nums">
                  <span>4.0 (Very Acidic)</span>
                  <span>5.5 (Kerala Laterite Avg)</span>
                  <span>7.0 (Neutral)</span>
                  <span>8.5 (Alkaline)</span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F5FAF6] border border-[#CBE0D2] p-4 space-y-2 text-sm">
                <p className="font-bold text-[#0A2A22]">
                  {lang === 'ml' ? soilGuidance.statusMl : soilGuidance.statusEn}
                </p>
                <p className="text-[#18332B] leading-relaxed">
                  {lang === 'ml' ? soilGuidance.actionMl : soilGuidance.actionEn}
                </p>
                <p className="text-xs text-[#6B5012] pt-1">
                  {lang === 'ml' ? soilGuidance.cautionMl : soilGuidance.cautionEn}
                </p>
              </div>
            </section>

            {/* Official Schemes, Markets & Weather Portals Directory */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-[#0A2A22]">
                  {lang === 'ml'
                    ? 'ഔദ്യോഗിക പദ്ധതികൾ, കാർഷിക വിപണികൾ & കാലാവസ്ഥാ പോർട്ടലുകൾ'
                    : 'Official Government Schemes, Crop Markets & Weather Portals'}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {AGRI_SCHEMES_AND_PORTALS.map((portal) => (
                  <div
                    key={portal.id}
                    className="rounded-2xl bg-white border border-[#DCE5D8] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-[#526960]">
                        {portal.category === 'kerala_portal'
                          ? lang === 'ml'
                            ? 'കേരള സർക്കാർ'
                            : 'Kerala Government'
                          : portal.category === 'scheme'
                            ? lang === 'ml'
                              ? 'പദ്ധതി / വായ്പ'
                              : 'Scheme / Credit'
                            : portal.category === 'market'
                              ? lang === 'ml'
                                ? 'വിപണി & വില'
                                : 'Market & Prices'
                              : lang === 'ml'
                                ? 'കാലാവസ്ഥ & മണ്ണ്'
                                : 'Weather & Soil'}
                        <span aria-hidden="true"> · </span>
                        <span>{portal.hostLabel}</span>
                      </p>
                      <h3 className="mt-1 text-base font-extrabold text-[#0A2A22] leading-snug">
                        {lang === 'ml' ? portal.nameMl : portal.nameEn}
                      </h3>
                      <p className="mt-1 text-xs sm:text-sm text-[#476058] leading-relaxed">
                        {lang === 'ml' ? portal.descriptionMl : portal.descriptionEn}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#EEF3EC] flex items-center justify-between gap-2">
                      <a
                        href={sanitizeHttpUrl(portal.url) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{lang === 'ml' ? 'പോർട്ടൽ തുറക്കൂ' : 'Open Official Site'}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                      {portal.helpline && (
                        <a
                          href={sanitizeTelHref(portal.helpline)}
                          className="text-xs font-bold text-[#0A2A22] hover:underline tabular-nums whitespace-nowrap shrink-0"
                        >
                          {portal.helpline}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: Nearby Krishi Bhavans, KVKs, Soil Labs, Veterinary Hospitals & Markets Map */}
        {activeTab === 'offices' && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white border border-[#DCE5D8] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'അടുത്തുള്ള കൃഷിഭവൻ, KVK, മണ്ണ് ലാബ് & വിപണികൾ'
                      : 'Find Nearby Krishi Bhavans, KVKs, Soil Labs & Markets'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? 'നിങ്ങളുടെ അനുവാദത്തോടെ മാത്രം GPS ലൊക്കേഷൻ ഉപയോഗിക്കുന്നു.'
                      : 'Uses your GPS location only with permission. Otherwise defaults to Thrissur, Kerala.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={requestUserGps}
                  disabled={gpsStatus === 'requesting'}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                >
                  {gpsStatus === 'requesting' ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {hasUserGps
                      ? lang === 'ml'
                        ? 'എന്റെ ലൊക്കേഷൻ പുതുക്കൂ'
                        : 'Refresh My GPS'
                      : lang === 'ml'
                        ? 'എന്റെ സ്ഥലം കണ്ടെത്തൂ'
                        : 'Use My Current Location'}
                  </span>
                </button>
              </div>

              {gpsStatus === 'denied' && (
                <p className="text-xs text-[#7D4F09] bg-[#FDF8EC] border border-[#EBD8A8] rounded-xl px-3 py-2">
                  {lang === 'ml'
                    ? 'ലൊക്കേഷൻ അനുമതി ലഭിച്ചില്ല. താഴെ നിങ്ങളുടെ പഞ്ചായത്തോ ജില്ലയോ ടൈപ്പ് ചെയ്ത് തിരയാം.'
                    : 'Location permission not granted. Enter your town or district below to search nearby agricultural offices.'}
                </p>
              )}

              {/* Office Category Buttons */}
              <div className="flex flex-wrap gap-2">
                {AGRI_OFFICE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setOfficeCategory(cat.id);
                      setSelectedOfficeId(null);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      officeCategory === cat.id
                        ? 'bg-[#0A2A22] text-white'
                        : 'bg-[#F4F6F0] text-[#3B524A] hover:bg-[#E7EFE8]'
                    }`}
                  >
                    {lang === 'ml' ? cat.labelMl : cat.labelEn}
                  </button>
                ))}
              </div>

              <form onSubmit={handleOfficeSearchSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={officeSearchInput}
                  onChange={(e) => setOfficeSearchInput(e.target.value)}
                  placeholder={
                    lang === 'ml'
                      ? 'പഞ്ചായത്ത് / ടൗൺ / ജില്ല (ഉദാ: പാലാ, വയനാട്, ആലപ്പുഴ)'
                      : 'Optional town or district (e.g., Pala, Wayanad, Alappuzha)'
                  }
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ml' ? 'തിരയൂ' : 'Search'}</span>
                </button>
              </form>
            </div>

            {MAPS_API_KEY ? (
              <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 items-stretch">
                <div className="h-[360px] lg:h-[520px] rounded-3xl overflow-hidden border border-[#DCE5D8] bg-[#EEF4EE]">
                  <APIProvider
                    apiKey={MAPS_API_KEY}
                    solutionChannel={GMP_ATTRIBUTION_IDS[0]}
                  >
                    <AgriOfficesMapCanvas
                      center={mapCenter}
                      hasUserGps={hasUserGps}
                      categoryId={officeCategory}
                      customQuery={appliedOfficeQuery}
                      searchToken={officeSearchToken}
                      selectedOfficeId={selectedOfficeId}
                      onSelectOffice={setSelectedOfficeId}
                      onResultsChange={setOfficeResults}
                      onLoadingChange={setOfficesLoading}
                      onErrorChange={setOfficesError}
                    />
                  </APIProvider>
                </div>

                <div className="rounded-3xl bg-white border border-[#DCE5D8] p-4 flex flex-col max-h-[520px]">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E8EFE5]">
                    <h3 className="text-sm font-extrabold text-[#0A2A22]">
                      {lang === 'ml' ? 'കണ്ടെത്തിയ കേന്ദ്രങ്ങൾ' : 'Verified Nearby Offices'}
                    </h3>
                    <span className="text-xs text-[#526960] tabular-nums">
                      {officesLoading ? 'Searching...' : `${officeResults.length} results`}
                    </span>
                  </div>

                  {officesError && (
                    <p className="mt-3 text-xs text-[#7D2218] bg-[#FDF3F2] border border-[#F2C9C5] rounded-xl p-3">
                      {officesError}
                    </p>
                  )}

                  <div className="flex-1 overflow-y-auto mt-3 space-y-2.5 pr-1">
                    {officesLoading ? (
                      <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#526960]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#0B6E4F]" aria-hidden="true" />
                        <span>
                          {lang === 'ml' ? 'കൃഷി കേന്ദ്രങ്ങൾ തിരയുന്നു...' : 'Searching verified places...'}
                        </span>
                      </div>
                    ) : officeResults.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[#526960]">
                        {lang === 'ml'
                          ? 'ഈ വിഭാഗത്തിൽ കേന്ദ്രങ്ങൾ കണ്ടെത്തിയില്ല. മുകളിൽ നിങ്ങളുടെ ജില്ലയുടെ പേര് നൽകി വീണ്ടും തിരയൂ.'
                          : 'No offices matched this filter nearby. Try entering your town or district name above.'}
                      </p>
                    ) : (
                      officeResults.map((office) => {
                        const selected = selectedOfficeId === office.id;
                        const todayHours = getTodayHoursLine(office.weekdayDescriptions);
                        return (
                          <div
                            key={office.id}
                            onClick={() => setSelectedOfficeId(office.id)}
                            className={`rounded-2xl p-3.5 border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#EFF8F2] border-[#0B6E4F]'
                                : 'bg-[#FAFBF8] border-[#E3EAE0] hover:bg-[#F3F8F4]'
                            }`}
                          >
                            <p className="text-sm font-bold text-[#0A2A22] leading-snug">
                              {office.displayName}
                            </p>
                            <p className="mt-1 text-xs text-[#476058] leading-snug">
                              {office.formattedAddress}
                            </p>
                            <p className="mt-1 text-xs text-[#0B6E4F] font-semibold tabular-nums">
                              {office.distanceKm.toFixed(1)} km
                              {office.isOpenNow === true
                                ? ' · Open now'
                                : office.isOpenNow === false
                                  ? ' · Closed'
                                  : ''}
                              {office.rating ? ` · ★ ${office.rating.toFixed(1)}` : ''}
                            </p>
                            {todayHours && (
                              <p className="mt-0.5 text-[11px] text-[#526960] truncate">
                                {todayHours}
                              </p>
                            )}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {office.phoneNumber && (
                                <a
                                  href={sanitizeTelHref(office.phoneNumber)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{lang === 'ml' ? 'വിളിക്കൂ' : 'Call'}</span>
                                </a>
                              )}
                              <a
                                href={
                                  sanitizeHttpUrl(office.googleMapsUri) ||
                                  `https://www.google.com/maps/dir/?api=1&destination=${office.lat},${office.lng}`
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="min-h-[36px] px-3 rounded-lg bg-white border border-[#D4DFD1] text-[#0A2A22] hover:bg-[#F3F7F2] text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Navigation className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                                <span>{lang === 'ml' ? 'വഴി കാണൂ' : 'Directions'}</span>
                              </a>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#DCE5D8] p-6 text-sm text-[#476058] space-y-2">
                <p className="font-bold text-[#0A2A22]">
                  {lang === 'ml'
                    ? 'മാപ്പ് ഇപ്പോൾ ലഭ്യമല്ല — ഔദ്യോഗിക പോർട്ടലുകൾ ഉപയോഗിക്കാം'
                    : 'Live Map Unavailable — Use Official Directory'}
                </p>
                <p>
                  {lang === 'ml'
                    ? 'നിങ്ങളുടെ പഞ്ചായത്തിലെ കൃഷിഭവൻ വിവരങ്ങൾക്ക് aims.kerala.gov.in അല്ലെങ്കിൽ keralaagriculture.gov.in സന്ദർശിക്കൂ.'
                    : 'Visit aims.kerala.gov.in or keralaagriculture.gov.in to look up your Panchayat Krishi Bhavan directly.'}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Weather & Farmer Empowerment Footer Note */}
        <footer className="rounded-2xl bg-white border border-[#DCE5D8] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#476058]">
          <div className="flex items-center gap-2">
            <CloudSun className="w-4 h-4 text-[#0B6E4F] shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ml'
                ? 'കാലാവസ്ഥാ മുന്നറിയിപ്പുകൾക്കും ഔദ്യോഗിക കൃഷി പദ്ധതികൾക്കും IMD Mausam, AIMS കേരള, പ്രാദേശിക കൃഷിഭവൻ എന്നിവ പരിശോധിക്കുക.'
                : 'Always confirm live weather advisories, crop prices, and scheme deadlines via IMD Mausam, AIMS Kerala, and your local Krishi Bhavan.'}
            </span>
          </div>
          <a
            href="https://aims.kerala.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#0B6E4F] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>aims.kerala.gov.in</span>
          </a>
        </footer>
      </div>
    </div>
  );
}

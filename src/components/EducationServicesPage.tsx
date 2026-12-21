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
  Award,
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Mic,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Square,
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
  DEFAULT_KERALA_EDU_LOCATION,
  EDU_EXAMS_AND_SCHOLARSHIPS,
  EDU_INSTITUTION_CATEGORIES,
  EDU_LEVEL_OPTIONS,
  EDU_PATHWAY_GUIDES,
  EDU_QUICK_STARTERS,
  STUDENT_SUPPORT_HELPLINES,
  type EduInstitutionCategoryId,
  type EduInstitutionResult,
  type EduLevelId,
  type EduLookupMode,
  type EduLookupResponse,
  type EduLookupTopic,
  type EduPathwayGuide,
  type EduTabId,
} from '../types/education';

interface EducationServicesPageProps {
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

function EduInstitutionMarker({
  inst,
  pinColor,
  isSelected,
  onSelect,
}: {
  inst: EduInstitutionResult;
  pinColor: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: inst.lat, lng: inst.lng }}
        onClick={onSelect}
        title={inst.displayName}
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
            <p className="font-bold text-sm leading-snug">{inst.displayName}</p>
            <p className="mt-1 text-xs text-[#476058] leading-snug">{inst.formattedAddress}</p>
            <p className="mt-1 text-xs font-semibold text-[#1D4ED8] tabular-nums">
              {inst.distanceKm.toFixed(1)} km away
              {inst.rating ? ` · ★ ${inst.rating.toFixed(1)}` : ''}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
              {inst.phoneNumber && (
                <a
                  href={sanitizeTelHref(inst.phoneNumber)}
                  className="text-[#0B6E4F] hover:underline"
                >
                  Call
                </a>
              )}
              <a
                href={
                  sanitizeHttpUrl(inst.googleMapsUri) ||
                  `https://www.google.com/maps/dir/?api=1&destination=${inst.lat},${inst.lng}`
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

function EduInstitutionsMapCanvas({
  center,
  hasUserGps,
  categoryId,
  customQuery,
  searchToken,
  selectedId,
  onSelect,
  onResultsChange,
  onLoadingChange,
  onErrorChange,
}: {
  center: { lat: number; lng: number };
  hasUserGps: boolean;
  categoryId: EduInstitutionCategoryId;
  customQuery: string;
  searchToken: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onResultsChange: (items: EduInstitutionResult[]) => void;
  onLoadingChange: (loading: boolean) => void;
  onErrorChange: (msg: string | null) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [institutions, setInstitutions] = useState<EduInstitutionResult[]>([]);
  const activeCategory = useMemo(
    () =>
      EDU_INSTITUTION_CATEGORIES.find((c) => c.id === categoryId) ||
      EDU_INSTITUTION_CATEGORIES[0],
    [categoryId]
  );

  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center]);

  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const runSearch = async () => {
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
          throw new Error('Google Places library is loading. Please retry shortly.');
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
            radius: 18000,
          },
          maxResultCount: 12,
          language: 'en-IN',
          region: 'IN',
        });

        if (cancelled) return;

        const mapped: EduInstitutionResult[] = [];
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
                : 'Educational Institution';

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
        setInstitutions(mapped);
        onResultsChange(mapped);
        if (mapped.length > 0 && map) {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend(center);
          mapped.slice(0, 8).forEach((i) => bounds.extend({ lat: i.lat, lng: i.lng }));
          map.fitBounds(bounds, 48);
        }
      } catch (err) {
        if (cancelled) return;
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        onErrorChange(
          quotaHit
            ? 'Google Maps quota reached for this session. Check official directories (UGC, NIRF, SCERT) below.'
            : err instanceof Error
              ? err.message
              : 'Could not load nearby institutions right now.'
        );
        setInstitutions([]);
        onResultsChange([]);
      } finally {
        if (!cancelled) onLoadingChange(false);
      }
    };

    void runSearch();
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
      mapId="kuttappi-edu-map"
      gestureHandling="greedy"
      className="w-full h-full"
    >
      {hasUserGps && (
        <AdvancedMarker position={center} title="Your current location">
          <Pin background="#0B6E4F" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.1} />
        </AdvancedMarker>
      )}
      {institutions.map((inst) => (
        <EduInstitutionMarker
          key={inst.id}
          inst={inst}
          pinColor={activeCategory.pinColor}
          isSelected={selectedId === inst.id}
          onSelect={() => onSelect(selectedId === inst.id ? null : inst.id)}
        />
      ))}
    </GoogleMap>
  );
}

export function EducationServicesPage({
  onBackToVoice,
  onAskKuttappi,
  onStartLiveVoice,
  voiceName = 'Kore',
  voiceGender = 'female',
}: EducationServicesPageProps) {
  const { firebaseUser } = useAuth();
  const [lang, setLang] = useState<'ml' | 'en'>('ml');
  const [activeTab, setActiveTab] = useState<EduTabId>('study_tutor');

  // Learner profile adapts all explanations & practice quizzes
  const [learnerLevel, setLearnerLevel] = useState<EduLevelId>('higher_secondary');
  const [lookupMode, setLookupMode] = useState<EduLookupMode>('guidance');
  const [lookupTopic, setLookupTopic] = useState<EduLookupTopic>('college_careers');
  const [lookupLocation, setLookupLocation] = useState('');
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<EduLookupResponse | null>(null);

  // Voice mic + TTS playback
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [isSpeakingResult, setIsSpeakingResult] = useState(false);
  const [loadingTts, setLoadingTts] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Pathways filter & expand
  const [pathwayFilter, setPathwayFilter] = useState<'all' | EduPathwayGuide['group']>('all');
  const [expandedPathwayId, setExpandedPathwayId] = useState<string | null>(
    EDU_PATHWAY_GUIDES[0].id
  );

  // Exams & Scholarships filter
  const [portalFilter, setPortalFilter] = useState<
    'all' | 'exam' | 'scholarship' | 'online_learning' | 'verification'
  >('all');

  // Nearby Institutions Map state
  const [mapCenter, setMapCenter] = useState(DEFAULT_KERALA_EDU_LOCATION);
  const [hasUserGps, setHasUserGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [instCategory, setInstCategory] = useState<EduInstitutionCategoryId>('colleges_universities');
  const [instSearchInput, setInstSearchInput] = useState('');
  const [appliedInstQuery, setAppliedInstQuery] = useState('');
  const [instSearchToken, setInstSearchToken] = useState(0);
  const [instResults, setInstResults] = useState<EduInstitutionResult[]>([]);
  const [selectedInstId, setSelectedInstId] = useState<string | null>(null);
  const [instLoading, setInstLoading] = useState(false);
  const [instError, setInstError] = useState<string | null>(null);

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

  const selectedLevelObj = useMemo(
    () => EDU_LEVEL_OPTIONS.find((o) => o.id === learnerLevel) || EDU_LEVEL_OPTIONS[2],
    [learnerLevel]
  );

  const filteredPathways = useMemo(
    () =>
      pathwayFilter === 'all'
        ? EDU_PATHWAY_GUIDES
        : EDU_PATHWAY_GUIDES.filter((g) => g.group === pathwayFilter),
    [pathwayFilter]
  );

  const filteredPortals = useMemo(
    () =>
      portalFilter === 'all'
        ? EDU_EXAMS_AND_SCHOLARSHIPS
        : EDU_EXAMS_AND_SCHOLARSHIPS.filter((p) => p.kind === portalFilter),
    [portalFilter]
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
        setInstSearchToken((t) => t + 1);
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 180000 }
    );
  }, []);

  const runEduLookup = useCallback(
    async (
      customQuery?: string,
      customTopic?: EduLookupTopic,
      customMode?: EduLookupMode,
      overrideLang?: 'ml' | 'en'
    ) => {
      const q = (customQuery ?? lookupQuery).trim();
      const t = customTopic ?? lookupTopic;
      const m = customMode ?? lookupMode;
      const targetLang = overrideLang ?? lang;

      if (!q) {
        setLookupError(
          targetLang === 'ml'
            ? 'ദയവായി പഠന വിഷയമോ കരിയർ ചോദ്യമോ ടൈപ്പ് ചെയ്യുകയോ സംസാരിക്കുകയോ ചെയ്യൂ.'
            : 'Please type or speak your study, course, or career question.'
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
        const res = await fetch('/api/education/lookup', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            topic: t,
            level: learnerLevel,
            mode: m,
            location: lookupLocation.trim(),
            query: q,
            language: targetLang,
          }),
        });
        const data = (await res.json()) as EduLookupResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not fetch education guidance.');
        }
        setLookupResult(data);
      } catch (err) {
        setLookupError(
          err instanceof Error ? err.message : 'Unable to fetch study/education guidance right now.'
        );
      } finally {
        setLookupLoading(false);
      }
    },
    [firebaseUser, lang, learnerLevel, lookupLocation, lookupMode, lookupQuery, lookupTopic, stopSpeakingResult]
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
        void runEduLookup(transcript, lookupTopic, lookupMode, nextLang);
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
    [firebaseUser, lang, lookupMode, lookupTopic, runEduLookup]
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
    void runEduLookup();
  };

  const handleInstSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedInstQuery(instSearchInput.trim());
    setInstSearchToken((t) => t + 1);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#FAF8F2]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
        {/* Top Module Header */}
        <section className="rounded-3xl bg-white border border-[#D8E1EC] overflow-hidden shadow-xs">
          <div className="h-1.5 w-full kasavu-border-top" aria-hidden="true" />
          <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBackToVoice}
                  className="min-h-[40px] px-3 rounded-xl bg-[#EEF4FB] hover:bg-[#E0ECFA] text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ml' ? 'കുട്ടാപ്പി ഹോം' : 'Back to Voice'}</span>
                </button>
                <span className="text-xs font-medium text-[#4A5E72]">
                  {lang === 'ml'
                    ? 'സ്കൂൾ · കോളേജ് · AI · പരീക്ഷകൾ · സ്കോളർഷിപ്പ് · കരിയർ'
                    : 'School · Colleges · AI & Tech · Exams · Scholarships · Careers'}
                </span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0A2A22]">
                {lang === 'ml'
                  ? 'വിദ്യാഭ്യാസ സഹായി · KUTTAPPI Education'
                  : 'KUTTAPPI Education, Study & Career Companion'}
              </h1>
              <p className="mt-1.5 text-sm text-[#476058] max-w-2xl leading-relaxed">
                {lang === 'ml'
                  ? 'പ്രൈമറി മുതൽ ഉന്നത വിദ്യാഭ്യാസം വരെയും, AI & ടെക്നോളജി, പ്രവേശന-മത്സര പരീക്ഷകൾ, സ്കോളർഷിപ്പുകൾ, വൊക്കേഷണൽ കോഴ്സുകൾ, വിദേശ പഠനം എന്നിവയ്ക്കും പ്രായത്തിനും ക്ലാസിനും അനുസരിച്ച ലളിതമായ വഴികാട്ടി.'
                  : 'Adaptive study explanations, practice quizzes, career & course roadmaps, AI/tech learning, verified entrance exams, scholarships, vocational training, and nearby institution discovery.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                role="group"
                aria-label="Language switch"
                className="inline-flex items-center p-1 rounded-xl bg-[#F0F4F9] border border-[#D8E1EC]"
              >
                <button
                  type="button"
                  onClick={() => setLang('ml')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    lang === 'ml'
                      ? 'bg-[#1D4ED8] text-white shadow-2xs'
                      : 'text-[#4A5E72] hover:text-[#0A2A22]'
                  }`}
                >
                  മലയാളം
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    lang === 'en'
                      ? 'bg-[#1D4ED8] text-white shadow-2xs'
                      : 'text-[#4A5E72] hover:text-[#0A2A22]'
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
                  <span>{lang === 'ml' ? 'കുട്ടാപ്പിയോട് സംസാരിക്കൂ' : 'Live Voice'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Primary Module Tabs */}
          <div className="px-5 sm:px-6 pb-4 flex items-center gap-2 overflow-x-auto">
            {(
              [
                {
                  id: 'study_tutor',
                  labelMl: 'പഠന സഹായി & ക്വിസ്',
                  labelEn: 'Study Tutor & Quiz',
                  icon: BookOpen,
                },
                {
                  id: 'pathways',
                  labelMl: 'കോഴ്സുകൾ, AI & കരിയർ',
                  labelEn: 'Courses, AI & Careers',
                  icon: GraduationCap,
                },
                {
                  id: 'exams_scholarships',
                  labelMl: 'പരീക്ഷകൾ & സ്കോളർഷിപ്പ്',
                  labelEn: 'Exams & Scholarships',
                  icon: Award,
                },
                {
                  id: 'institutions',
                  labelMl: 'അടുത്തുള്ള സ്കൂൾ/കോളേജ് മാപ്പ്',
                  labelEn: 'Nearby Institutions',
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
                      : 'bg-[#F3F6FA] text-[#354B60] hover:bg-[#E5EEF7]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ml' ? tab.labelMl : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Learner Level Selector (adapts tone, depth & practice questions) */}
        <section
          aria-label="Learner profile and education level"
          className="rounded-2xl bg-white border border-[#D8E1EC] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="text-sm font-extrabold text-[#0A2A22]">
              {lang === 'ml'
                ? 'നിങ്ങളുടെ പഠന നിലവാരം തിരഞ്ഞെടുക്കൂ (വിശദീകരണം അതിനനുസരിച്ച് മാറും)'
                : 'Select Your Age / Education Level (Adapts Explanations & Quizzes)'}
            </h2>
            <span className="text-xs text-[#1D4ED8] font-semibold">
              {lang === 'ml' ? selectedLevelObj.labelMl : selectedLevelObj.labelEn}
              <span aria-hidden="true"> · </span>
              {lang === 'ml' ? selectedLevelObj.shortDescMl : selectedLevelObj.shortDescEn}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {EDU_LEVEL_OPTIONS.map((opt) => {
              const active = learnerLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLearnerLevel(opt.id)}
                  className={`min-h-[54px] px-3 py-2 rounded-xl text-left transition-colors border ${
                    active
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-[#FAFBFD] text-[#0A2A22] border-[#DCE4EE] hover:bg-[#EFF4FB]'
                  }`}
                >
                  <p className="text-xs font-bold leading-snug truncate">
                    {lang === 'ml' ? opt.labelMl : opt.labelEn}
                  </p>
                  <p
                    className={`text-[11px] leading-snug truncate mt-0.5 ${
                      active ? 'text-[#DBEAFE]' : 'text-[#526960]'
                    }`}
                  >
                    {lang === 'ml' ? opt.shortDescMl : opt.shortDescEn}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* TAB 1: Adaptive Study Tutor, Practice Questions & Career Q&A */}
        {activeTab === 'study_tutor' && (
          <div className="space-y-6">
            <section className="rounded-3xl bg-white border border-[#D8E1EC] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'കുട്ടാപ്പി പഠന & കരിയർ ട്യൂട്ടർ'
                      : 'Ask KUTTAPPI: Tutor, Practice Quiz & Career Guide'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? 'പാഠഭാഗങ്ങൾ ലളിതമായി പഠിക്കാം, പരിശീലന ചോദ്യങ്ങൾ ചെയ്യാം, അല്ലെങ്കിൽ കോഴ്സ്/സ്കോളർഷിപ്പ് വിവരങ്ങൾ ചോദിക്കാം.'
                      : 'Switch between Guidance, Simple Explanations, or Practice Questions — speak or type in Malayalam or English.'}
                  </p>
                </div>

                {/* 3 Study Modes */}
                <div
                  role="group"
                  aria-label="Assistant mode"
                  className="inline-flex items-center p-1 rounded-xl bg-[#F0F4F9] border border-[#D8E1EC] shrink-0"
                >
                  {(
                    [
                      { id: 'guidance', ml: 'മാർഗ്ഗനിർദ്ദേശം', en: 'Guidance' },
                      { id: 'study_explain', ml: 'പാഠം വിശദീകരിക്കൂ', en: 'Explain' },
                      { id: 'practice_quiz', ml: 'പരിശീലന ചോദ്യം', en: 'Practice Quiz' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLookupMode(m.id)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        lookupMode === m.id
                          ? 'bg-[#0A2A22] text-white'
                          : 'text-[#354B60] hover:text-[#0A2A22]'
                      }`}
                    >
                      {lang === 'ml' ? m.ml : m.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Topic Selector */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'school', ml: 'സ്കൂൾ പഠനം', en: 'School' },
                    { id: 'college_careers', ml: 'കോളേജ് & കരിയർ', en: 'Colleges & Careers' },
                    { id: 'ai_tech', ml: 'AI & കമ്പ്യൂട്ടർ സയൻസ്', en: 'AI & Tech' },
                    { id: 'exams', ml: 'പരീക്ഷകൾ', en: 'Entrance & PSC' },
                    { id: 'scholarships', ml: 'സ്കോളർഷിപ്പ്', en: 'Scholarships' },
                    { id: 'study_skills', ml: 'പാഠഭാഗം / ക്വിസ്', en: 'Study & Quiz' },
                    { id: 'vocational_abroad', ml: 'ITI / വിദേശ പഠനം', en: 'Vocational & Abroad' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLookupTopic(item.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      lookupTopic === item.id
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-[#F3F6FA] text-[#354B60] hover:bg-[#E5EEF7]'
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
                      lang === 'ml'
                        ? 'ജില്ല / നഗരം (ഉദാ: എറണാകുളം, കോഴിക്കോട്)'
                        : 'District / City (e.g., Kochi, Kozhikode)'
                    }
                    className="min-h-[46px] px-3.5 rounded-xl bg-[#FAFBFD] border border-[#CFDCEB] text-sm text-[#0A2A22] placeholder:text-[#6B7E8F] focus:outline-2 focus:outline-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder={
                        lookupMode === 'practice_quiz'
                          ? lang === 'ml'
                            ? 'ഏത് വിഷയത്തിൽ പരിശീലന ചോദ്യം വേണം? (ഉദാ: ഫിസിക്സ്, പൈത്തൺ, ചരിത്രം)'
                            : 'Topic for practice quiz (e.g., Fractions, Organic Chemistry, Python)'
                          : lookupMode === 'study_explain'
                            ? lang === 'ml'
                              ? 'ഏത് പാഠഭാഗം ലളിതമായി പഠിക്കണം? (ഉദാ: ഓംസ് ലോ, പ്രകാശസംശ്ലേഷണം)'
                              : 'Concept to explain simply (e.g., Ohm’s Law, Photosynthesis, Machine Learning)'
                            : lang === 'ml'
                              ? 'ഉദാ: പ്ലസ് ടു സയൻസ് കഴിഞ്ഞാൽ മികച്ച കോഴ്സുകൾ ഏതെല്ലാം?'
                              : 'e.g., Best courses & careers after Plus Two Science in Kerala?'
                      }
                      className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-xl bg-[#FAFBFD] border border-[#CFDCEB] text-sm text-[#0A2A22] placeholder:text-[#6B7E8F] focus:outline-2 focus:outline-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      onClick={handleToggleVoiceMic}
                      disabled={lookupLoading || transcribingVoice}
                      aria-label={
                        voiceQueryRecorder.isRecording
                          ? 'Stop recording and submit'
                          : 'Speak your education question'
                      }
                      className={`min-h-[46px] min-w-[46px] px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-colors shrink-0 ${
                        voiceQueryRecorder.isRecording
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#EEF4FB] hover:bg-[#DCE9F8] text-[#1D4ED8]'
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
                      className="min-h-[46px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      {lookupLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Search className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {lookupMode === 'practice_quiz'
                          ? lang === 'ml'
                            ? 'ചോദ്യങ്ങൾ തരൂ'
                            : 'Generate'
                          : lang === 'ml'
                            ? 'ചോദിക്കൂ'
                            : 'Ask'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Quick Starters */}
              <div className="flex flex-wrap gap-2 pt-1">
                {EDU_QUICK_STARTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={lookupLoading}
                    onClick={() => {
                      const q = lang === 'ml' ? item.queryMl : item.queryEn;
                      setLookupTopic(item.topic);
                      setLookupMode(item.mode);
                      setLookupQuery(q);
                      void runEduLookup(q, item.topic, item.mode);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAFBFD] hover:bg-[#EEF4FB] border border-[#DCE4EE] text-xs font-semibold text-[#132C44] transition-colors text-left"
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
                <div className="rounded-2xl bg-[#F4F8FD] border border-[#C7D9EE] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-[#354B60]">
                      <span className="font-bold text-[#1D4ED8]">
                        {lookupResult.mode === 'practice_quiz'
                          ? lang === 'ml'
                            ? 'പരിശീലന ചോദ്യങ്ങൾ'
                            : 'Practice Questions'
                          : lookupResult.mode === 'study_explain'
                            ? lang === 'ml'
                              ? 'ലളിതമായ പാഠവിശദീകരണം'
                              : 'Study Explanation'
                            : lang === 'ml'
                              ? 'കുട്ടാപ്പിയുടെ വിദ്യാഭ്യാസ നിർദ്ദേശം'
                              : 'KUTTAPPI Education Guidance'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {lang === 'ml' ? selectedLevelObj.labelMl : selectedLevelObj.labelEn}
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
                            : 'bg-white border border-[#C3D5EB] text-[#1D4ED8] hover:bg-[#EEF4FB]'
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
                        className="min-h-[38px] px-3 rounded-xl bg-white border border-[#C3D5EB] text-[#0A2A22] hover:bg-[#EEF4FB] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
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
                    <div className="pt-2 border-t border-[#D2E2F4] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                      <span className="font-semibold text-[#354B60]">
                        {lang === 'ml' ? 'സ്രോതസ്സുകൾ:' : 'Sources:'}
                      </span>
                      {lookupResult.citations.map((c) => (
                        <a
                          key={c.url}
                          href={sanitizeHttpUrl(c.url) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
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

            {/* Student Wellbeing & Safety Helplines */}
            <section
              aria-label="Student support and safety helplines"
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              {STUDENT_SUPPORT_HELPLINES.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-[#D8E1EC] p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1D4ED8]">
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
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#EEF4FB] hover:bg-[#DCE9F8] text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'ml' ? 'വിളിക്കൂ' : 'Call'}</span>
                  </a>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* TAB 2: School, Colleges, Professional Careers, AI/CS, Vocational & Study Abroad */}
        {activeTab === 'pathways' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', ml: 'എല്ലാ മേഖലകളും', en: 'All Pathways', icon: GraduationCap },
                  { id: 'school', ml: 'സ്കൂൾ & യൂണിവേഴ്സിറ്റി', en: 'School & Colleges', icon: BookOpen },
                  { id: 'careers', ml: 'പ്രൊഫഷണൽ കരിയർ', en: 'Med / Eng / Law / Agri', icon: Briefcase },
                  { id: 'ai_skills', ml: 'AI, ടെക് & ജോലികൾ', en: 'AI, CS & Skills', icon: Cpu },
                  { id: 'vocational_abroad', ml: 'ITI, പോളി & വിദേശ പഠനം', en: 'Vocational & Abroad', icon: HelpCircle },
                ] as const
              ).map((f) => {
                const Icon = f.icon;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPathwayFilter(f.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      pathwayFilter === f.id
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-white border border-[#D8E1EC] text-[#354B60] hover:bg-[#EEF4FB]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{lang === 'ml' ? f.ml : f.en}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredPathways.map((guide) => {
                const isOpen = expandedPathwayId === guide.id;
                const points = lang === 'ml' ? guide.highlightsMl : guide.highlightsEn;
                return (
                  <article
                    key={guide.id}
                    className="rounded-2xl bg-white border border-[#D8E1EC] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedPathwayId(isOpen ? null : guide.id)}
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
                        <span className="min-h-[36px] min-w-[36px] rounded-lg bg-[#F0F4F9] text-[#1D4ED8] inline-flex items-center justify-center shrink-0">
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      {isOpen && (
                        <ol className="mt-4 pt-4 border-t border-[#E6EDF5] space-y-2.5 text-sm text-[#18332B]">
                          {points.map((point, idx) => (
                            <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                              <span className="font-bold text-[#1D4ED8] tabular-nums shrink-0">
                                {idx + 1}.
                              </span>
                              <span>{point}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#ECF1F7] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAskKuttappi(lang === 'ml' ? guide.askPromptMl : guide.askPromptEn)
                        }
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#EEF4FB] hover:bg-[#DCE9F8] text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'ml' ? 'കുട്ടാപ്പിയോട് ചോദിക്കൂ' : 'Ask KUTTAPPI'}</span>
                      </button>

                      {guide.portalUrl && (
                        <a
                          href={sanitizeHttpUrl(guide.portalUrl) || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-3 rounded-xl text-xs font-bold text-[#0B6E4F] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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

        {/* TAB 3: Competitive Exams, Scholarships, Financial Aid, Online Learning & Verification */}
        {activeTab === 'exams_scholarships' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#FDF8EC] border border-[#E9D4A0] p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#9A6A12] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs sm:text-sm text-[#5A3F08] leading-relaxed">
                <p className="font-bold">
                  {lang === 'ml'
                    ? 'ഔദ്യോഗിക തീയതികളും ഫീസും യോഗ്യതയും നേരിട്ട് ഉറപ്പാക്കുക'
                    : 'Official Portals Only — Never Relies on Guessed Dates, Fees, or Cutoffs'}
                </p>
                <p className="mt-0.5">
                  {lang === 'ml'
                    ? 'പ്രവേശന പരീക്ഷാ തീയതികൾ, സ്കോളർഷിപ്പ് തുക, ഫീസ് ഘടന, കോളേജ് അംഗീകാരം (UGC / AICTE / NMC / INC / BCI) എന്നിവ എല്ലായ്പ്പോഴും താഴെയുള്ള ഔദ്യോഗിക പോർട്ടലുകളിൽ പരിശോധിച്ച് ഉറപ്പാക്കുക.'
                    : 'Exam schedules, scholarship eligibility, fee structures, and university recognition change each academic year. Always confirm directly on the official portals listed below.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', ml: 'എല്ലാം', en: 'All Portals' },
                  { id: 'exam', ml: 'പ്രവേശന / മത്സര പരീക്ഷ', en: 'Entrance & Competitive Exams' },
                  { id: 'scholarship', ml: 'സ്കോളർഷിപ്പ് & വായ്പ', en: 'Scholarships & Loans' },
                  { id: 'online_learning', ml: 'സൗജന്യ ഓൺലൈൻ പഠനം', en: 'Online Learning & Skills' },
                  { id: 'verification', ml: 'കോളേജ് അംഗീകാരം', en: 'Accreditation Check' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPortalFilter(f.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    portalFilter === f.id
                      ? 'bg-[#0A2A22] text-white'
                      : 'bg-white border border-[#D8E1EC] text-[#354B60] hover:bg-[#EEF4FB]'
                  }`}
                >
                  {lang === 'ml' ? f.ml : f.en}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPortals.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-[#D8E1EC] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-[#4A5E72]">
                      <span>{lang === 'ml' ? item.scopeMl : item.scopeEn}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.hostLabel}</span>
                    </p>
                    <h3 className="mt-1 text-base font-extrabold text-[#0A2A22] leading-snug">
                      {lang === 'ml' ? item.nameMl : item.nameEn}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-[#476058] leading-relaxed">
                      {lang === 'ml' ? item.descriptionMl : item.descriptionEn}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#ECF1F7] flex items-center justify-between gap-2">
                    <a
                      href={sanitizeHttpUrl(item.url) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#EEF4FB] hover:bg-[#DCE9F8] text-[#1D4ED8] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{lang === 'ml' ? 'ഔദ്യോഗിക സൈറ്റ്' : 'Open Official Portal'}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onAskKuttappi(
                          lang === 'ml'
                            ? `${item.nameMl} വഴി എങ്ങനെ അപേക്ഷിക്കാം? ശ്രദ്ധിക്കേണ്ട പ്രധാന കാര്യങ്ങൾ എന്തൊക്കെ?`
                            : `How do students apply via ${item.nameEn} and what documents or steps should we prepare?`
                        )
                      }
                      className="text-xs font-bold text-[#0B6E4F] hover:underline whitespace-nowrap shrink-0"
                    >
                      {lang === 'ml' ? 'സഹായം' : 'Guide me'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: Nearby Schools, Colleges, Polytechnics, ITIs, Libraries & Skill Centres Map */}
        {activeTab === 'institutions' && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white border border-[#D8E1EC] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'അടുത്തുള്ള സ്കൂളുകൾ, കോളേജുകൾ, പോളിടെക്നിക്, ലൈബ്രറികൾ'
                      : 'Find Nearby Schools, Colleges, Polytechnics, Libraries & Skill Centres'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? 'നിങ്ങളുടെ അനുമതിയോടെ മാത്രം GPS ലൊക്കേഷൻ ഉപയോഗിക്കുന്നു.'
                      : 'Uses your GPS location only with permission. Otherwise defaults to Ernakulam / Kochi, Kerala.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={requestUserGps}
                  disabled={gpsStatus === 'requesting'}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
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
                    ? 'ലൊക്കേഷൻ അനുമതി ലഭിച്ചില്ല. താഴെ നിങ്ങളുടെ നഗരമോ ജില്ലയോ നൽകി തിരയാം.'
                    : 'Location permission not granted. Type your city or district below to find nearby institutions.'}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {EDU_INSTITUTION_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setInstCategory(cat.id);
                      setSelectedInstId(null);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      instCategory === cat.id
                        ? 'bg-[#0A2A22] text-white'
                        : 'bg-[#F3F6FA] text-[#354B60] hover:bg-[#E5EEF7]'
                    }`}
                  >
                    {lang === 'ml' ? cat.labelMl : cat.labelEn}
                  </button>
                ))}
              </div>

              <form onSubmit={handleInstSearchSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={instSearchInput}
                  onChange={(e) => setInstSearchInput(e.target.value)}
                  placeholder={
                    lang === 'ml'
                      ? 'സ്ഥലം അല്ലെങ്കിൽ കോഴ്സ് (ഉദാ: കോട്ടയം നഴ്സിംഗ്, തൃശൂർ എഞ്ചിനീയറിംഗ്)'
                      : 'Optional area or course (e.g., Kottayam Nursing, Kozhikode Polytechnic)'
                  }
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-[#FAFBFD] border border-[#CFDCEB] text-sm text-[#0A2A22] placeholder:text-[#6B7E8F]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ml' ? 'തിരയൂ' : 'Search'}</span>
                </button>
              </form>
            </div>

            {MAPS_API_KEY ? (
              <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 items-stretch">
                <div className="h-[360px] lg:h-[520px] rounded-3xl overflow-hidden border border-[#D8E1EC] bg-[#EEF3F9]">
                  <APIProvider
                    apiKey={MAPS_API_KEY}
                    solutionChannel={GMP_ATTRIBUTION_IDS[0]}
                  >
                    <EduInstitutionsMapCanvas
                      center={mapCenter}
                      hasUserGps={hasUserGps}
                      categoryId={instCategory}
                      customQuery={appliedInstQuery}
                      searchToken={instSearchToken}
                      selectedId={selectedInstId}
                      onSelect={setSelectedInstId}
                      onResultsChange={setInstResults}
                      onLoadingChange={setInstLoading}
                      onErrorChange={setInstError}
                    />
                  </APIProvider>
                </div>

                <div className="rounded-3xl bg-white border border-[#D8E1EC] p-4 flex flex-col max-h-[520px]">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E6EDF5]">
                    <h3 className="text-sm font-extrabold text-[#0A2A22]">
                      {lang === 'ml' ? 'കണ്ടെത്തിയ സ്ഥാപനങ്ങൾ' : 'Nearby Educational Institutions'}
                    </h3>
                    <span className="text-xs text-[#4A5E72] tabular-nums">
                      {instLoading ? 'Searching...' : `${instResults.length} results`}
                    </span>
                  </div>

                  {instError && (
                    <p className="mt-3 text-xs text-[#7D2218] bg-[#FDF3F2] border border-[#F2C9C5] rounded-xl p-3">
                      {instError}
                    </p>
                  )}

                  <div className="flex-1 overflow-y-auto mt-3 space-y-2.5 pr-1">
                    {instLoading ? (
                      <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#4A5E72]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
                        <span>
                          {lang === 'ml' ? 'സ്ഥാപനങ്ങൾ തിരയുന്നു...' : 'Searching nearby institutions...'}
                        </span>
                      </div>
                    ) : instResults.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[#4A5E72]">
                        {lang === 'ml'
                          ? 'ഈ വിഭാഗത്തിൽ സ്ഥാപനങ്ങൾ കണ്ടെത്തിയില്ല. മുകളിൽ നിങ്ങളുടെ ജില്ലയുടെ പേര് നൽകി വീണ്ടും തിരയൂ.'
                          : 'No institutions matched nearby. Try typing your city or district name above.'}
                      </p>
                    ) : (
                      instResults.map((inst) => {
                        const selected = selectedInstId === inst.id;
                        const todayHours = getTodayHoursLine(inst.weekdayDescriptions);
                        return (
                          <div
                            key={inst.id}
                            onClick={() => setSelectedInstId(inst.id)}
                            className={`rounded-2xl p-3.5 border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#EEF4FB] border-[#1D4ED8]'
                                : 'bg-[#FAFBFD] border-[#E1E8F0] hover:bg-[#F2F6FC]'
                            }`}
                          >
                            <p className="text-sm font-bold text-[#0A2A22] leading-snug">
                              {inst.displayName}
                            </p>
                            <p className="mt-1 text-xs text-[#476058] leading-snug">
                              {inst.formattedAddress}
                            </p>
                            <p className="mt-1 text-xs text-[#1D4ED8] font-semibold tabular-nums">
                              {inst.distanceKm.toFixed(1)} km
                              {inst.isOpenNow === true
                                ? ' · Open now'
                                : inst.isOpenNow === false
                                  ? ' · Closed'
                                  : ''}
                              {inst.rating ? ` · ★ ${inst.rating.toFixed(1)}` : ''}
                            </p>
                            {todayHours && (
                              <p className="mt-0.5 text-[11px] text-[#526960] truncate">
                                {todayHours}
                              </p>
                            )}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {inst.phoneNumber && (
                                <a
                                  href={sanitizeTelHref(inst.phoneNumber)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{lang === 'ml' ? 'വിളിക്കൂ' : 'Call'}</span>
                                </a>
                              )}
                              <a
                                href={
                                  sanitizeHttpUrl(inst.googleMapsUri) ||
                                  `https://www.google.com/maps/dir/?api=1&destination=${inst.lat},${inst.lng}`
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="min-h-[36px] px-3 rounded-lg bg-white border border-[#CFDCEB] text-[#0A2A22] hover:bg-[#EEF4FB] text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Navigation className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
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
              <div className="rounded-2xl bg-white border border-[#D8E1EC] p-6 text-sm text-[#476058] space-y-2">
                <p className="font-bold text-[#0A2A22]">
                  {lang === 'ml'
                    ? 'മാപ്പ് ഇപ്പോൾ ലഭ്യമല്ല — ഔദ്യോഗിക ഡയറക്ടറി ഉപയോഗിക്കാം'
                    : 'Live Map Unavailable — Use Official Directories'}
                </p>
                <p>
                  {lang === 'ml'
                    ? 'കോളേജുകളുടെയും സർവകലാശാലകളുടെയും അംഗീകാരത്തിന് ugc.gov.in, nirfindia.org, cee.kerala.gov.in എന്നിവ പരിശോധിക്കുക.'
                    : 'Visit ugc.gov.in, nirfindia.org, or cee.kerala.gov.in to verify colleges and universities directly.'}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Footer Note */}
        <footer className="rounded-2xl bg-white border border-[#D8E1EC] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#476058]">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ml'
                ? 'പരീക്ഷാ തീയതികൾ, ഫീസ്, സ്കോളർഷിപ്പ് യോഗ്യത എന്നിവ ബന്ധപ്പെട്ട ഔദ്യോഗിക സർക്കാർ/യൂണിവേഴ്സിറ്റി പോർട്ടലുകളിൽ നേരിട്ട് ഉറപ്പാക്കുക.'
                : 'Always confirm current admission dates, fees, and eligibility directly on official university and government portals.'}
            </span>
          </div>
          <a
            href="https://scholarships.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
          >
            scholarships.gov.in
          </a>
        </footer>
      </div>
    </div>
  );
}

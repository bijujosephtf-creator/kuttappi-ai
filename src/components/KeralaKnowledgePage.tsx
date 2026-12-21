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
  ArrowUpRight,
  CloudRain,
  Compass,
  Droplets,
  ExternalLink,
  Info,
  Landmark,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Mic,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  Volume2,
  Wind,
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
  ACTIVE_KNOWLEDGE_REGION,
  findNearestKeralaDistrict,
  KERALA_DISTRICTS,
  KERALA_EMERGENCY_NUMBERS,
  KERALA_KNOWLEDGE_CATEGORIES,
  KERALA_OFFICIAL_PORTALS_DIRECTORY,
  type KeralaCategoryId,
  type KeralaDistrictId,
  type KeralaHubTabId,
  type KeralaLookupResponse,
  type KeralaPlaceResult,
  type KeralaWeatherSnapshot,
  type LinkedKuttappiModule,
} from '../types/keralaKnowledge';

interface KeralaKnowledgePageProps {
  onBackToVoice: () => void;
  onAskKuttappi: (prompt: string) => void;
  onOpenModule: (moduleView: LinkedKuttappiModule) => void;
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

function KeralaPlaceMarker({
  place,
  pinColor,
  isSelected,
  onSelect,
}: {
  place: KeralaPlaceResult;
  pinColor: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        onClick={onSelect}
        title={place.displayName}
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
            <p className="font-bold text-sm leading-snug">{place.displayName}</p>
            <p className="mt-1 text-xs text-[#476058] leading-snug">{place.formattedAddress}</p>
            <p className="mt-1 text-xs font-semibold text-[#0B6E4F] tabular-nums">
              {place.distanceKm.toFixed(1)} km away
              {place.rating ? ` · ★ ${place.rating.toFixed(1)}` : ''}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
              {place.phoneNumber && (
                <a
                  href={sanitizeTelHref(place.phoneNumber)}
                  className="text-[#0B6E4F] hover:underline"
                >
                  Call
                </a>
              )}
              <a
                href={
                  sanitizeHttpUrl(place.googleMapsUri) ||
                  `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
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

function KeralaLocalityMapCanvas({
  center,
  hasUserGps,
  districtNameEn,
  categoryId,
  localityQuery,
  searchToken,
  selectedId,
  onSelect,
  onResultsChange,
  onLoadingChange,
  onErrorChange,
}: {
  center: { lat: number; lng: number };
  hasUserGps: boolean;
  districtNameEn: string;
  categoryId: KeralaCategoryId;
  localityQuery: string;
  searchToken: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onResultsChange: (items: KeralaPlaceResult[]) => void;
  onLoadingChange: (loading: boolean) => void;
  onErrorChange: (msg: string | null) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [placesList, setPlacesList] = useState<KeralaPlaceResult[]>([]);
  const activeCat = useMemo(
    () =>
      KERALA_KNOWLEDGE_CATEGORIES.find((c) => c.id === categoryId) ||
      KERALA_KNOWLEDGE_CATEGORIES[0],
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
          throw new Error('Google Places library is loading. Please retry in a moment.');
        }

        const placeTerm = localityQuery.trim()
          ? `${localityQuery.trim()}, ${districtNameEn}, Kerala ${activeCat.mapSearchQuery}`
          : `${districtNameEn} ${activeCat.mapSearchQuery}`;

        const { places = [] } = await PlaceClass.searchByText({
          textQuery: placeTerm,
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
            radius: 25000,
          },
          maxResultCount: 12,
          language: 'en-IN',
          region: 'IN',
        });

        if (cancelled) return;

        const mapped: KeralaPlaceResult[] = [];
        for (const p of places) {
          const loc = p.location as { lat?: () => number; lng?: () => number } | undefined;
          const lat = typeof loc?.lat === 'function' ? loc.lat() : undefined;
          const lng = typeof loc?.lng === 'function' ? loc.lng() : undefined;
          if (typeof lat !== 'number' || typeof lng !== 'number') continue;
          // Keep results strictly inside Kerala geographic envelope
          if (lat < 8.0 || lat > 13.0 || lng < 74.5 || lng > 77.8) continue;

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
                : 'Kerala Local Place';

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
        setPlacesList(mapped);
        onResultsChange(mapped);
        if (mapped.length > 0 && map) {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend(center);
          mapped.slice(0, 8).forEach((item) => bounds.extend({ lat: item.lat, lng: item.lng }));
          map.fitBounds(bounds, 48);
        }
      } catch (err) {
        if (cancelled) return;
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        onErrorChange(
          quotaHit
            ? 'Google Maps quota reached for this session. Use the official Kerala Government portals below.'
            : err instanceof Error
              ? err.message
              : 'Could not load nearby Kerala places right now.'
        );
        setPlacesList([]);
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
    districtNameEn,
    activeCat,
    localityQuery,
    searchToken,
    map,
    onResultsChange,
    onLoadingChange,
    onErrorChange,
  ]);

  return (
    <GoogleMap
      defaultCenter={center}
      defaultZoom={11}
      mapId="kuttappi-kerala-hub-map"
      gestureHandling="greedy"
      className="w-full h-full"
    >
      {hasUserGps && (
        <AdvancedMarker position={center} title="Your current Kerala location">
          <Pin background="#1D4ED8" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.1} />
        </AdvancedMarker>
      )}
      {placesList.map((place) => (
        <KeralaPlaceMarker
          key={place.id}
          place={place}
          pinColor={activeCat.pinColor}
          isSelected={selectedId === place.id}
          onSelect={() => onSelect(selectedId === place.id ? null : place.id)}
        />
      ))}
    </GoogleMap>
  );
}

export function KeralaKnowledgePage({
  onBackToVoice,
  onAskKuttappi,
  onOpenModule,
  onStartLiveVoice,
  voiceName = 'Kore',
  voiceGender = 'female',
}: KeralaKnowledgePageProps) {
  const { firebaseUser } = useAuth();
  const [lang, setLang] = useState<'ml' | 'en'>('ml');
  const [activeTab, setActiveTab] = useState<KeralaHubTabId>('explore');

  // District + Village/Locality + 18-Category selection
  const [selectedDistrictId, setSelectedDistrictId] = useState<KeralaDistrictId>('ernakulam');
  const [localityInput, setLocalityInput] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<KeralaCategoryId>('geography_admin');

  // Voice & Grounded AI Lookup state
  const [queryInput, setQueryInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<KeralaLookupResponse | null>(null);

  // Voice mic + TTS playback
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [isSpeakingResult, setIsSpeakingResult] = useState(false);
  const [loadingTts, setLoadingTts] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Live Open-Meteo Kerala Weather state
  const [weather, setWeather] = useState<KeralaWeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // GPS & Locality Map state
  const [userGps, setUserGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [mapAppliedLocality, setMapAppliedLocality] = useState('');
  const [mapSearchToken, setMapSearchToken] = useState(0);
  const [mapResults, setMapResults] = useState<KeralaPlaceResult[]>([]);
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState<string | null>(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // District directory filter
  const [districtFilterText, setDistrictFilterText] = useState('');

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

  const activeDistrict = useMemo(
    () =>
      selectedDistrictId === 'all_kerala'
        ? KERALA_DISTRICTS[6] // Ernakulam default center for weather/map
        : KERALA_DISTRICTS.find((d) => d.id === selectedDistrictId) || KERALA_DISTRICTS[6],
    [selectedDistrictId]
  );

  const activeCategory = useMemo(
    () =>
      KERALA_KNOWLEDGE_CATEGORIES.find((c) => c.id === selectedCategoryId) ||
      KERALA_KNOWLEDGE_CATEGORIES[0],
    [selectedCategoryId]
  );

  const mapCenter = useMemo(() => {
    if (userGps && selectedDistrictId === findNearestKeralaDistrict(userGps.lat, userGps.lng).id) {
      return userGps;
    }
    return { lat: activeDistrict.lat, lng: activeDistrict.lng };
  }, [activeDistrict.lat, activeDistrict.lng, selectedDistrictId, userGps]);

  const fetchLiveWeather = useCallback(
    async (districtKey: string, coords?: { lat: number; lng: number } | null) => {
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const params = new URLSearchParams({ district: districtKey });
        if (coords) {
          params.set('lat', String(coords.lat));
          params.set('lng', String(coords.lng));
        }
        const res = await fetch(`/api/kerala/weather?${params.toString()}`, {
          credentials: 'same-origin',
        });
        if (!res.ok) {
          throw new Error('Live weather feed unavailable.');
        }
        const data = (await res.json()) as KeralaWeatherSnapshot;
        setWeather(data);
      } catch (err) {
        setWeatherError(err instanceof Error ? err.message : 'Unable to fetch weather.');
      } finally {
        setWeatherLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const key = selectedDistrictId === 'all_kerala' ? 'ernakulam' : selectedDistrictId;
    void fetchLiveWeather(key, null);
  }, [selectedDistrictId, fetchLiveWeather]);

  const requestUserGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGps(coords);
        setGpsStatus('granted');
        const nearest = findNearestKeralaDistrict(coords.lat, coords.lng);
        setSelectedDistrictId(nearest.id);
        void fetchLiveWeather(nearest.id, coords);
        setMapSearchToken((t) => t + 1);
      },
      () => {
        setGpsStatus('denied');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 180000 }
    );
  }, [fetchLiveWeather]);

  const runKeralaLookup = useCallback(
    async (
      customQuery?: string,
      customCategory?: KeralaCategoryId,
      customDistrict?: KeralaDistrictId,
      customLocality?: string,
      overrideLang?: 'ml' | 'en'
    ) => {
      const q = (customQuery ?? queryInput).trim();
      const c = customCategory ?? selectedCategoryId;
      const d = customDistrict ?? selectedDistrictId;
      const loc = (customLocality ?? localityInput).trim();
      const targetLang = overrideLang ?? lang;

      if (!q) {
        setLookupError(
          targetLang === 'ml'
            ? 'ദയവായി കേരളത്തിലെ ഏതെങ്കിലും ജില്ലയെയോ ഗ്രാമത്തെയോ സേവനത്തെയോ കുറിച്ച് ചോദിക്കൂ.'
            : 'Please enter or speak your Kerala district, village, or service question.'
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
        const res = await fetch('/api/kerala/lookup', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({
            regionScope: ACTIVE_KNOWLEDGE_REGION,
            districtId: d,
            locality: loc,
            categoryId: c,
            query: q,
            language: targetLang,
          }),
        });
        const data = (await res.json()) as KeralaLookupResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not retrieve Kerala knowledge result.');
        }
        setLookupResult(data);
      } catch (err) {
        setLookupError(
          err instanceof Error ? err.message : 'Unable to fetch Kerala information right now.'
        );
      } finally {
        setLookupLoading(false);
      }
    },
    [firebaseUser, lang, localityInput, queryInput, selectedCategoryId, selectedDistrictId, stopSpeakingResult]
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
              : 'No speech detected. Tap the mic and speak clearly.'
          );
          return;
        }
        const detected = detectLanguageFromText(transcript);
        const nextLang: 'ml' | 'en' = detected.languageCode.startsWith('en') ? 'en' : 'ml';
        setLang(nextLang);
        setQueryInput(transcript);
        void runKeralaLookup(transcript, selectedCategoryId, selectedDistrictId, localityInput, nextLang);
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
    [firebaseUser, lang, localityInput, runKeralaLookup, selectedCategoryId, selectedDistrictId]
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
    void runKeralaLookup();
  };

  const filteredDistricts = useMemo(() => {
    const term = districtFilterText.trim().toLowerCase();
    if (!term) return KERALA_DISTRICTS;
    return KERALA_DISTRICTS.filter(
      (d) =>
        d.nameEn.toLowerCase().includes(term) ||
        d.nameMl.includes(term) ||
        d.taluks.some((t) => t.toLowerCase().includes(term)) ||
        d.notableLocalities.some((l) => l.toLowerCase().includes(term))
    );
  }, [districtFilterText]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#FAF8F2]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
        {/* Header Card */}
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
                    ? 'കേരളം മാത്രം · 14 ജില്ലകൾ · 18 വിജ്ഞാന മേഖലകൾ · ഗ്രാമം മുതൽ നഗരം വരെ'
                    : 'Kerala Focus Phase · All 14 Districts · 18 Knowledge Categories · Villages to Cities'}
                </span>
              </div>

              <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0A2A22]">
                {lang === 'ml'
                  ? 'കേരള സമ്പൂർണ്ണ വിജ്ഞാനകോശം · KUTTAPPI Kerala'
                  : 'KUTTAPPI AI · Kerala Complete Knowledge System'}
              </h1>
              <p className="mt-1.5 text-sm text-[#476058] max-w-2xl leading-relaxed">
                {lang === 'ml'
                  ? 'കേരളത്തിലെ 14 ജില്ലകളിലെയും താലൂക്കുകൾ, ഗ്രാമപഞ്ചായത്തുകൾ, നഗരസഭകൾ, ചെറിയ ഗ്രാമങ്ങൾ, 18 സേവന-വിജ്ഞാന മേഖലകൾ, തത്സമയ കാലാവസ്ഥ എന്നിവ മലയാളത്തിലും മറ്റ് ഭാഷകളിലും വിശ്വസ്തമായി അറിയാം.'
                  : 'District-by-district and village-level Kerala knowledge across all 14 districts and 18 everyday life categories — backed by official Kerala portals, live weather, and GPS locality discovery.'}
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

              <button
                type="button"
                onClick={requestUserGps}
                disabled={gpsStatus === 'requesting'}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#F2F7F3] hover:bg-[#E4EFE7] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {gpsStatus === 'requesting' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {userGps
                    ? lang === 'ml'
                      ? 'എന്റെ ജില്ല കണ്ടെത്തി'
                      : 'My District GPS'
                    : lang === 'ml'
                      ? 'എന്റെ ജില്ല കണ്ടെത്തൂ'
                      : 'Detect My District'}
                </span>
              </button>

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

          {/* 4 Main Workspace Tabs */}
          <div className="px-5 sm:px-6 pb-4 flex items-center gap-2 overflow-x-auto">
            {(
              [
                {
                  id: 'explore',
                  labelMl: '18 വിജ്ഞാന മേഖലകൾ & തിരയൽ',
                  labelEn: '18 Categories & Search',
                  icon: Compass,
                },
                {
                  id: 'districts',
                  labelMl: '14 ജില്ലാ വിവരങ്ങൾ',
                  labelEn: 'All 14 Districts',
                  icon: Landmark,
                },
                {
                  id: 'weather_portals',
                  labelMl: 'തത്സമയ കാലാവസ്ഥ & പോർട്ടലുകൾ',
                  labelEn: 'Live Weather & Portals',
                  icon: CloudRain,
                },
                {
                  id: 'locality_map',
                  labelMl: 'ഗ്രാമം / പ്രദേശം ലൈവ് മാപ്പ്',
                  labelEn: 'Village & Locality Map',
                  icon: MapIcon,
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

        {/* Active District Selector + Live Weather Strip */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-4 items-stretch">
          <div className="rounded-3xl bg-white border border-[#DCE5D8] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0A2A22]">
                {lang === 'ml'
                  ? 'കേരളത്തിലെ 14 ജില്ലകൾ · ജില്ല തിരഞ്ഞെടുക്കൂ'
                  : 'Select District (All 14 Districts of Kerala)'}
              </h2>
              <a
                href={activeDistrict.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#0B6E4F] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>{activeDistrict.officialPortalHost}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDistrictId('all_kerala')}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  selectedDistrictId === 'all_kerala'
                    ? 'bg-[#C8922A] text-white'
                    : 'bg-[#F5F7F2] text-[#3B524A] hover:bg-[#E7EFE8]'
                }`}
              >
                {lang === 'ml' ? 'കേരളം മുഴുവൻ' : 'All Kerala'}
              </button>
              {KERALA_DISTRICTS.map((d) => {
                const active = selectedDistrictId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDistrictId(d.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0B6E4F] text-white'
                        : 'bg-[#F5F7F2] text-[#3B524A] hover:bg-[#E7EFE8]'
                    }`}
                  >
                    {lang === 'ml' ? d.nameMl : d.nameEn}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#EAEFE6] text-xs text-[#476058] flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold text-[#0A2A22]">
                {lang === 'ml'
                  ? `${activeDistrict.nameMl} താലൂക്കുകൾ:`
                  : `${activeDistrict.nameEn} Taluks:`}
              </span>
              <span>{activeDistrict.taluks.join(' · ')}</span>
            </div>
          </div>

          {/* Real-Time Kerala District Weather Card (Open-Meteo Free Live Feed) */}
          <div className="rounded-3xl bg-white border border-[#DCE5D8] p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#0B6E4F]">
                  {lang === 'ml' ? 'തത്സമയ കാലാവസ്ഥ · Live Weather' : 'Live Kerala Weather'}
                </p>
                <p className="text-sm font-extrabold text-[#0A2A22] mt-0.5">
                  {lang === 'ml' ? activeDistrict.nameMl : activeDistrict.nameEn}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void fetchLiveWeather(
                    selectedDistrictId === 'all_kerala' ? 'ernakulam' : selectedDistrictId,
                    userGps
                  )
                }
                disabled={weatherLoading}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-[#F2F7F3] hover:bg-[#E4EFE7] text-[#0B6E4F] inline-flex items-center justify-center"
                aria-label="Refresh live Kerala weather"
              >
                <RefreshCw
                  className={`w-4 h-4 ${weatherLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {weatherLoading && !weather ? (
              <div className="py-4 flex items-center gap-2 text-xs text-[#526960]">
                <Loader2 className="w-4 h-4 animate-spin text-[#0B6E4F]" aria-hidden="true" />
                <span>{lang === 'ml' ? 'കാലാവസ്ഥ ലഭ്യമാക്കുന്നു...' : 'Loading live weather...'}</span>
              </div>
            ) : weatherError ? (
              <p className="text-xs text-[#7D2218]">
                {lang === 'ml'
                  ? 'തത്സമയ കാലാവസ്ഥ ഇപ്പോൾ ലഭ്യമല്ല. IMD കേരള (mausam.imd.gov.in) പരിശോധിക്കുക.'
                  : 'Live weather temporarily unavailable. Check IMD Kerala (mausam.imd.gov.in).'}
              </p>
            ) : weather ? (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-3xl font-extrabold text-[#0A2A22] tabular-nums">
                    {weather.temperatureC !== null ? `${Math.round(weather.temperatureC)}°C` : '—'}
                  </span>
                  <span className="text-sm font-bold text-[#0B6E4F]">
                    {lang === 'ml' ? weather.conditionMl : weather.conditionEn}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#476058] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
                    {weather.humidityPercent !== null ? `${weather.humidityPercent}%` : '—'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CloudRain className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                    {lang === 'ml' ? 'മഴ സാധ്യത ' : 'Rain '}
                    {weather.rainProbabilityPercent !== null
                      ? `${weather.rainProbabilityPercent}%`
                      : '—'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind className="w-3.5 h-3.5 text-[#526960]" aria-hidden="true" />
                    {weather.windSpeedKmh !== null ? `${Math.round(weather.windSpeedKmh)} km/h` : '—'}
                  </span>
                </div>
                <p className="text-[11px] text-[#526960] leading-snug">
                  {lang === 'ml' ? weather.advisoryNoteMl : weather.advisoryNoteEn}
                </p>
              </div>
            ) : null}
          </div>
        </section>

        {/* TAB 1: Voice/Text Village & Locality Search + All 18 Knowledge Categories */}
        {activeTab === 'explore' && (
          <div className="space-y-6">
            {/* Voice-Enabled Search for Any Kerala District, Town, Panchayat or Small Village */}
            <section className="rounded-3xl bg-white border border-[#DCE5D8] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'ഏത് ജില്ലയെയും ഗ്രാമത്തെയും പഞ്ചായത്തിനെയും കുറിച്ച് ചോദിക്കൂ'
                      : 'Search Any Kerala District, Town, Panchayat or Small Village'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? 'തിരഞ്ഞെടുത്ത വിഭാഗം: '
                      : 'Active Category: '}
                    <strong className="text-[#0B6E4F]">
                      {String(activeCategory.number).padStart(2, '0')}.{' '}
                      {lang === 'ml' ? activeCategory.nameMl : activeCategory.nameEn}
                    </strong>
                  </p>
                </div>
                {activeCategory.linkedModule && (
                  <button
                    type="button"
                    onClick={() => onOpenModule(activeCategory.linkedModule!)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>
                      {lang === 'ml'
                        ? activeCategory.linkedModuleLabelMl
                        : activeCategory.linkedModuleLabelEn}
                    </span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <form onSubmit={handleLookupSubmit} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3">
                  <input
                    type="text"
                    value={localityInput}
                    onChange={(e) => setLocalityInput(e.target.value)}
                    placeholder={
                      lang === 'ml'
                        ? 'ഗ്രാമം / പഞ്ചായത്ത് / ടൗൺ (ഉദാ: കുമരകം, മറയൂർ, നിലമ്പൂർ)'
                        : 'Village / Panchayat / Town (e.g., Kumarakom, Marayoor, Nilambur)'
                    }
                    className="min-h-[46px] px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077] focus:outline-2 focus:outline-[#0B6E4F]"
                  />

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={queryInput}
                      onChange={(e) => setQueryInput(e.target.value)}
                      placeholder={
                        lang === 'ml'
                          ? 'ഉദാ: ഈ പഞ്ചായത്തിലെ പ്രധാന ടൂറിസം കേന്ദ്രങ്ങൾ, നദികൾ, ഗ്രന്ഥശാലകൾ, കുടുംബശ്രീ സഹായങ്ങൾ?'
                          : 'Ask about local administration, tourism, rivers, temples/churches/mosques, Kudumbashree, jobs...'
                      }
                      className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077] focus:outline-2 focus:outline-[#0B6E4F]"
                    />
                    <button
                      type="button"
                      onClick={handleToggleVoiceMic}
                      disabled={lookupLoading || transcribingVoice}
                      aria-label={
                        voiceQueryRecorder.isRecording
                          ? 'Stop recording and search'
                          : 'Speak your Kerala question'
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
                      <span>{lang === 'ml' ? 'അന്വേഷിക്കൂ' : 'Search'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Quick Locality Chips for Active District */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#526960]">
                  {lang === 'ml'
                    ? `${activeDistrict.nameMl} പ്രധാന സ്ഥലങ്ങൾ:`
                    : `Localities in ${activeDistrict.nameEn}:`}
                </span>
                {activeDistrict.notableLocalities.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setLocalityInput(loc);
                      const sample =
                        lang === 'ml'
                          ? `${loc} (${activeDistrict.nameMl}) — ${activeCategory.nameMl} സംബന്ധിച്ച പ്രധാന വിവരങ്ങളും ഔദ്യോഗിക സേവനങ്ങളും എന്തെല്ലാം?`
                          : `Share verified ${activeCategory.nameEn} information for ${loc} in ${activeDistrict.nameEn}, Kerala.`;
                      setQueryInput(sample);
                      void runKeralaLookup(sample, selectedCategoryId, activeDistrict.id, loc);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#F5F7F2] hover:bg-[#E7EFE8] text-[#0A2A22] font-semibold transition-colors"
                  >
                    {loc}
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
                        {lang === 'ml' ? 'കുട്ടാപ്പി കേരള വിജ്ഞാന മറുപടി' : 'KUTTAPPI Kerala Knowledge Answer'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {lookupResult.groundedWithSearch
                          ? lang === 'ml'
                            ? 'ഔദ്യോഗിക വെബ് വിവരങ്ങൾ പരിശോധിച്ചു'
                            : 'Web-grounded Kerala info'
                          : lang === 'ml'
                            ? 'പൊതു കേരള വിവരങ്ങൾ'
                            : 'General Kerala guidance'}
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
                        onClick={() => onAskKuttappi(queryInput || lookupResult.summary.slice(0, 140))}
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
                        {lang === 'ml' ? 'സ്രോതസ്സുകൾ:' : 'Verified Sources:'}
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

            {/* All 18 Major Kerala Knowledge Categories */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? 'കേരളത്തിലെ 18 പ്രധാന വിജ്ഞാന മേഖലകൾ'
                      : 'All 18 Kerala Knowledge Categories'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? 'ഏതെങ്കിലും വിഭാഗം തിരഞ്ഞെടുത്ത് വിവരങ്ങൾ ചോദിക്കുകയോ മാപ്പിൽ കാണുകയോ ഔദ്യോഗിക പോർട്ടൽ തുറക്കുകയോ ചെയ്യാം.'
                      : 'Select any of the 18 Kerala pillars to query your district/village, open official portals, or view nearby places on the map.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {KERALA_KNOWLEDGE_CATEGORIES.map((cat) => {
                  const selected = selectedCategoryId === cat.id;
                  return (
                    <article
                      key={cat.id}
                      className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-[#F2FAF5] border-[#0B6E4F]'
                          : 'bg-white border-[#DCE5D8] hover:border-[#B6D2C0]'
                      }`}
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryId(cat.id)}
                          className="w-full text-left"
                        >
                          <p className="text-xs text-[#526960] tabular-nums">
                            {String(cat.number).padStart(2, '0')}
                            <span aria-hidden="true"> · </span>
                            <span>{cat.officialPortalName}</span>
                          </p>
                          <h3 className="mt-1 text-base font-extrabold text-[#0A2A22] leading-snug">
                            {lang === 'ml' ? cat.nameMl : cat.nameEn}
                          </h3>
                          <p className="mt-1 text-xs sm:text-sm text-[#476058] leading-relaxed">
                            {lang === 'ml' ? cat.summaryMl : cat.summaryEn}
                          </p>
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-[#E8EFE5] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategoryId(cat.id);
                              const q = lang === 'ml' ? cat.sampleQueryMl : cat.sampleQueryEn;
                              setQueryInput(q);
                              void runKeralaLookup(q, cat.id, selectedDistrictId, localityInput);
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                          >
                            {lang === 'ml' ? 'വിവരം അറിയൂ' : 'Ask Now'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategoryId(cat.id);
                              setMapAppliedLocality(localityInput.trim());
                              setActiveTab('locality_map');
                              setMapSearchToken((t) => t + 1);
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#F4F6F0] hover:bg-[#E7EFE8] text-[#0A2A22] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                            <span>{lang === 'ml' ? 'മാപ്പ്' : 'Map'}</span>
                          </button>
                        </div>

                        {cat.linkedModule ? (
                          <button
                            type="button"
                            onClick={() => onOpenModule(cat.linkedModule!)}
                            className="text-xs font-bold text-[#1D4ED8] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
                          >
                            <span>
                              {lang === 'ml' ? 'പ്രത്യേക പേജ്' : 'Full Tool'}
                            </span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <a
                            href={sanitizeHttpUrl(cat.officialPortalUrl) || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#0B6E4F] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <span>{lang === 'ml' ? 'പോർട്ടൽ' : 'Portal'}</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: All 14 Districts Complete Directory */}
        {activeTab === 'districts' && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white border border-[#DCE5D8] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0A2A22]">
                  {lang === 'ml'
                    ? 'കേരളത്തിലെ 14 ജില്ലകളുടെ സമ്പൂർണ്ണ വിവരണം'
                    : 'All 14 Districts of Kerala — Complete Directory'}
                </h2>
                <p className="text-xs sm:text-sm text-[#476058]">
                  {lang === 'ml'
                    ? 'ജില്ല, താലൂക്ക്, അല്ലെങ്കിൽ പ്രദേശത്തിന്റെ പേര് നൽകി തിരയാം.'
                    : 'Filter by district, taluk, or locality name to explore administration, rivers, tourism, shrines, food, and industry.'}
                </p>
              </div>
              <input
                type="text"
                value={districtFilterText}
                onChange={(e) => setDistrictFilterText(e.target.value)}
                placeholder={
                  lang === 'ml'
                    ? 'ജില്ല / താലൂക്ക് / സ്ഥലം തിരയൂ...'
                    : 'Filter district, taluk, locality...'
                }
                className="min-h-[44px] sm:w-72 px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077]"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredDistricts.map((d) => (
                <article
                  key={d.id}
                  className="rounded-3xl bg-white border border-[#DCE5D8] p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8EFE5]">
                    <div>
                      <p className="text-xs text-[#526960] tabular-nums">
                        {String(d.order).padStart(2, '0')} · {d.regionZone} · HQ:{' '}
                        {lang === 'ml' ? d.headquartersMl : d.headquartersEn}
                      </p>
                      <h3 className="mt-0.5 text-lg font-extrabold text-[#0A2A22]">
                        {d.nameMl} · {d.nameEn}
                      </h3>
                    </div>
                    <a
                      href={d.officialPortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3 rounded-xl bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>{d.officialPortalHost}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>

                  <dl className="space-y-2 text-xs sm:text-sm text-[#18332B]">
                    <div>
                      <dt className="font-bold text-[#0B6E4F]">
                        {lang === 'ml' ? 'താലൂക്കുകളും തദ്ദേശ സ്ഥാപനങ്ങളും' : 'Taluks & Local Bodies'}
                      </dt>
                      <dd className="mt-0.5 leading-relaxed">
                        {d.taluks.join(', ')} —{' '}
                        {lang === 'ml' ? d.localBodiesNoteMl : d.localBodiesNoteEn}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold text-[#0B6E4F]">
                        {lang === 'ml' ? 'നദികളും പ്രകൃതിവിഭവങ്ങളും' : 'Rivers & Natural Resources'}
                      </dt>
                      <dd className="mt-0.5 leading-relaxed">
                        {lang === 'ml' ? d.riversAndNatureMl : d.riversAndNatureEn}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold text-[#0B6E4F]">
                        {lang === 'ml' ? 'ടൂറിസം കേന്ദ്രങ്ങൾ' : 'Tourism Highlights'}
                      </dt>
                      <dd className="mt-0.5 leading-relaxed">
                        {lang === 'ml' ? d.tourismHighlightsMl : d.tourismHighlightsEn}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold text-[#9A6A12]">
                        {lang === 'ml' ? 'ആരാധനാലയ പൈതൃകം (എല്ലാ വിഭാഗങ്ങളും)' : 'Religious Heritage (All Communities)'}
                      </dt>
                      <dd className="mt-0.5 leading-relaxed">
                        {lang === 'ml' ? d.religiousHeritageMl : d.religiousHeritageEn}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold text-[#0B6E4F]">
                        {lang === 'ml' ? 'സംസ്കാരം, ഭക്ഷണം & ഉത്സവങ്ങൾ' : 'Culture, Food & Festivals'}
                      </dt>
                      <dd className="mt-0.5 leading-relaxed">
                        {lang === 'ml' ? d.cultureFoodFestivalsMl : d.cultureFoodFestivalsEn}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-bold text-[#0B6E4F]">
                        {lang === 'ml' ? 'വ്യവസായം, കൃഷി & സമ്പദ്‌വ്യവസ്ഥ' : 'Economy & Industries'}
                      </dt>
                      <dd className="mt-0.5 leading-relaxed">
                        {lang === 'ml' ? d.economyIndustriesMl : d.economyIndustriesEn}
                      </dd>
                    </div>
                  </dl>

                  <div className="pt-3 border-t border-[#E8EFE5] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDistrictId(d.id);
                        setActiveTab('explore');
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                    >
                      {lang === 'ml' ? `${d.nameMl} തിരയൂ` : `Explore ${d.nameEn}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDistrictId(d.id);
                        setActiveTab('locality_map');
                        setMapSearchToken((t) => t + 1);
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#F4F6F0] hover:bg-[#E7EFE8] text-[#0A2A22] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                      <span>{lang === 'ml' ? 'മാപ്പിൽ കാണൂ' : 'Open Map'}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: Live Weather, Emergency Helplines & Official Kerala Government Portals */}
        {activeTab === 'weather_portals' && (
          <div className="space-y-6">
            {/* Honesty & Official Accuracy Banner */}
            <div className="rounded-2xl bg-[#FDF8EC] border border-[#E9D4A0] p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#9A6A12] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs sm:text-sm text-[#5A3F08] leading-relaxed">
                <p className="font-bold">
                  {lang === 'ml'
                    ? 'ഔദ്യോഗിക കേരള സ്രോതസ്സുകൾക്ക് മുൻഗണന — കൃത്യതയും സത്യസന്ധതയും'
                    : 'Official Kerala Sources First — Zero Invented Data'}
                </p>
                <p className="mt-0.5">
                  {lang === 'ml'
                    ? 'വിലാസങ്ങൾ, ഫോൺ നമ്പറുകൾ, നിരക്കുകൾ, സമയക്രമം, ക്ഷേമപദ്ധതികൾ, ദുരന്ത മുന്നറിയിപ്പുകൾ എന്നിവ കുട്ടാപ്പി ഒരിക്കലും ഊഹിച്ചു പറയില്ല. സ്ഥിരീകരിച്ച കേരള സർക്കാർ പോർട്ടലുകൾ താഴെ ലഭ്യമാണ്.'
                    : 'KUTTAPPI never invents addresses, phone numbers, prices, distances, opening hours, or disaster alerts. Use the verified Kerala Government portals and 24x7 emergency numbers below.'}
                </p>
              </div>
            </div>

            {/* Emergency & Public Safety Helplines */}
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#0A2A22]">
                {lang === 'ml'
                  ? 'കേരള അടിയന്തര & പൊതു സുരക്ഷാ നമ്പറുകൾ'
                  : 'Kerala Emergency, Police, Disaster & Utility Helplines'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {KERALA_EMERGENCY_NUMBERS.map((e) => (
                  <div
                    key={e.number}
                    className="rounded-2xl bg-white border border-[#DCE5D8] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xl font-extrabold text-[#0A2A22] tabular-nums">
                        {e.number}
                      </p>
                      <p className="mt-0.5 text-xs text-[#476058] leading-snug">
                        {lang === 'ml' ? e.labelMl : e.labelEn}
                      </p>
                    </div>
                    <a
                      href={sanitizeTelHref(e.number)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ml' ? 'വിളിക്കൂ' : 'Call'}</span>
                    </a>
                  </div>
                ))}
              </div>
            </section>

            {/* Official Kerala Government Portals */}
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#0A2A22]">
                {lang === 'ml'
                  ? 'ഔദ്യോഗിക കേരള സർക്കാർ പോർട്ടലുകൾ'
                  : 'Verified Official Kerala Government Portals'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {KERALA_OFFICIAL_PORTALS_DIRECTORY.map((p) => (
                  <a
                    key={p.url}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-2xl bg-white border border-[#DCE5D8] hover:border-[#0B6E4F] p-4 flex items-start justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-[#526960]">
                        {lang === 'ml' ? p.groupMl : p.groupEn} · {p.host}
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-[#0A2A22] leading-snug">
                        {lang === 'ml' ? p.nameMl : p.nameEn}
                      </p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#0B6E4F] shrink-0 mt-1" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: Village & Locality Live Map across all 14 Districts & 18 Categories */}
        {activeTab === 'locality_map' && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white border border-[#DCE5D8] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0A2A22]">
                    {lang === 'ml'
                      ? `${activeDistrict.nameMl} · പ്രാദേശിക സേവനങ്ങളും സ്ഥലങ്ങളും മാപ്പിൽ`
                      : `${activeDistrict.nameEn}, Kerala · Local Places & Services Map`}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#476058] mt-0.5">
                    {lang === 'ml'
                      ? '18 വിജ്ഞാന വിഭാഗങ്ങളിലും ചെറിയ ഗ്രാമങ്ങളിലും ടൗണുകളിലും ഉള്ള കേന്ദ്രങ്ങൾ കണ്ടെത്താം.'
                      : 'Explore verified local places across any of the 18 categories in your chosen Kerala district or village.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={requestUserGps}
                  disabled={gpsStatus === 'requesting'}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  {gpsStatus === 'requesting' ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {lang === 'ml' ? 'എന്റെ GPS ലൊക്കേഷൻ' : 'Use My GPS Location'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[240px_1fr_auto] gap-2.5">
                <select
                  aria-label="Select Kerala knowledge category"
                  value={selectedCategoryId}
                  onChange={(e) => {
                    setSelectedCategoryId(e.target.value as KeralaCategoryId);
                    setSelectedMapPlaceId(null);
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-xs sm:text-sm font-semibold text-[#0A2A22]"
                >
                  {KERALA_KNOWLEDGE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {String(c.number).padStart(2, '0')}. {lang === 'ml' ? c.nameMl : c.nameEn}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={localityInput}
                  onChange={(e) => setLocalityInput(e.target.value)}
                  placeholder={
                    lang === 'ml'
                      ? 'ഗ്രാമം / പഞ്ചായത്ത് / ടൗൺ (ഉദാ: വൈക്കം, കൽപ്പറ്റ, പൊന്നാനി)'
                      : 'Town, Panchayat, or Village (e.g., Vaikom, Kalpetta, Ponnani)'
                  }
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#FAFBF8] border border-[#D4DFD1] text-sm text-[#0A2A22] placeholder:text-[#6B8077]"
                />

                <button
                  type="button"
                  onClick={() => {
                    setMapAppliedLocality(localityInput.trim());
                    setMapSearchToken((t) => t + 1);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0A2A22] hover:bg-[#143D32] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ml' ? 'മാപ്പിൽ തിരയൂ' : 'Search Map'}</span>
                </button>
              </div>
            </div>

            {MAPS_API_KEY ? (
              <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 items-stretch">
                <div className="h-[360px] lg:h-[520px] rounded-3xl overflow-hidden border border-[#DCE5D8] bg-[#EEF4EE]">
                  <APIProvider apiKey={MAPS_API_KEY} solutionChannel={GMP_ATTRIBUTION_IDS[0]}>
                    <KeralaLocalityMapCanvas
                      center={mapCenter}
                      hasUserGps={Boolean(userGps)}
                      districtNameEn={activeDistrict.nameEn}
                      categoryId={selectedCategoryId}
                      localityQuery={mapAppliedLocality}
                      searchToken={mapSearchToken}
                      selectedId={selectedMapPlaceId}
                      onSelect={setSelectedMapPlaceId}
                      onResultsChange={setMapResults}
                      onLoadingChange={setMapLoading}
                      onErrorChange={setMapError}
                    />
                  </APIProvider>
                </div>

                <div className="rounded-3xl bg-white border border-[#DCE5D8] p-4 flex flex-col max-h-[520px]">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E8EFE5]">
                    <h3 className="text-sm font-extrabold text-[#0A2A22]">
                      {lang === 'ml' ? 'കേരളത്തിലെ കണ്ടെത്തിയ സ്ഥലങ്ങൾ' : 'Verified Kerala Results'}
                    </h3>
                    <span className="text-xs text-[#526960] tabular-nums">
                      {mapLoading ? 'Searching...' : `${mapResults.length} results`}
                    </span>
                  </div>

                  {mapError && (
                    <p className="mt-3 text-xs text-[#7D2218] bg-[#FDF3F2] border border-[#F2C9C5] rounded-xl p-3">
                      {mapError}
                    </p>
                  )}

                  <div className="flex-1 overflow-y-auto mt-3 space-y-2.5 pr-1">
                    {mapLoading ? (
                      <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#526960]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#0B6E4F]" aria-hidden="true" />
                        <span>
                          {lang === 'ml' ? 'സ്ഥലങ്ങൾ തിരയുന്നു...' : 'Searching verified Kerala places...'}
                        </span>
                      </div>
                    ) : mapResults.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[#526960]">
                        {lang === 'ml'
                          ? 'ഈ വിഭാഗത്തിൽ ഫലങ്ങൾ കണ്ടെത്തിയില്ല. മറ്റൊരു വിഭാഗമോ അടുത്തുള്ള ടൗണോ തിരഞ്ഞെടുത്ത് ശ്രമിക്കൂ.'
                          : 'No places matched this filter. Try selecting another category or nearby town.'}
                      </p>
                    ) : (
                      mapResults.map((place) => {
                        const selected = selectedMapPlaceId === place.id;
                        const todayHours = getTodayHoursLine(place.weekdayDescriptions);
                        return (
                          <div
                            key={place.id}
                            onClick={() => setSelectedMapPlaceId(place.id)}
                            className={`rounded-2xl p-3.5 border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#EFF8F2] border-[#0B6E4F]'
                                : 'bg-[#FAFBF8] border-[#E3EAE0] hover:bg-[#F3F8F4]'
                            }`}
                          >
                            <p className="text-sm font-bold text-[#0A2A22] leading-snug">
                              {place.displayName}
                            </p>
                            <p className="mt-1 text-xs text-[#476058] leading-snug">
                              {place.formattedAddress}
                            </p>
                            <p className="mt-1 text-xs text-[#0B6E4F] font-semibold tabular-nums">
                              {place.distanceKm.toFixed(1)} km
                              {place.isOpenNow === true
                                ? ' · Open now'
                                : place.isOpenNow === false
                                  ? ' · Closed'
                                  : ''}
                              {place.rating ? ` · ★ ${place.rating.toFixed(1)}` : ''}
                            </p>
                            {todayHours && (
                              <p className="mt-0.5 text-[11px] text-[#526960] truncate">
                                {todayHours}
                              </p>
                            )}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {place.phoneNumber && (
                                <a
                                  href={sanitizeTelHref(place.phoneNumber)}
                                  onClick={(e) => e.stopPropagation()}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#ECF7F1] hover:bg-[#DCF0E5] text-[#0B6E4F] text-xs font-bold inline-flex items-center gap-1"
                                >
                                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{lang === 'ml' ? 'വിളിക്കൂ' : 'Call'}</span>
                                </a>
                              )}
                              <a
                                href={
                                  sanitizeHttpUrl(place.googleMapsUri) ||
                                  `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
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
              <div className="rounded-2xl bg-white border border-[#DCE5D8] p-6 text-sm text-[#476058]">
                {lang === 'ml'
                  ? 'മാപ്പ് ഇപ്പോൾ ലഭ്യമല്ല — മുകളിലെ ഔദ്യോഗിക ജില്ലാ പോർട്ടലുകൾ ഉപയോഗിക്കാം.'
                  : 'Live map unavailable — use the official Kerala district portals above.'}
              </div>
            )}
          </section>
        )}

        {/* Modular Expansion Note Footer */}
        <footer className="rounded-2xl bg-white border border-[#DCE5D8] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#476058]">
          <span>
            {lang === 'ml'
              ? 'KUTTAPPI AI · നിലവിലെ ഘട്ടത്തിൽ കേരളത്തിലെ 14 ജില്ലകൾക്കും 18 വിജ്ഞാന മേഖലകൾക്കുമായി പ്രത്യേകം രൂപകൽപ്പന ചെയ്തത്.'
              : 'KUTTAPPI AI Kerala Knowledge System · Current phase focuses exclusively on Kerala (14 districts, 18 categories), built modularly for future expansion.'}
          </span>
          <a
            href="https://kerala.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#0B6E4F] hover:underline whitespace-nowrap shrink-0"
          >
            kerala.gov.in
          </a>
        </footer>
      </div>
    </div>
  );
}

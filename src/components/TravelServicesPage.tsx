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
  ArrowUpDown,
  Bus,
  Calculator,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Footprints,
  Fuel,
  Globe,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plane,
  RefreshCw,
  Route as RouteIcon,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_KERALA_TRAVEL_LOCATION,
  OFFICIAL_TRAVEL_PORTALS,
  QUICK_TRAVEL_PRESETS,
  TRAVEL_NEARBY_CATEGORIES,
  TRAVEL_PORTAL_CATEGORIES,
  VERIFIED_TRAVEL_HELPLINES,
  type TravelLocationPoint,
  type TravelLookupMode,
  type TravelLookupResponse,
  type TravelNearbyCategoryId,
  type TravelPlaceResult,
  type TravelPortalCategoryId,
  type TravelRouteMode,
  type TravelRouteSummary,
} from '../types/travel';

interface TravelServicesPageProps {
  onBackToVoice: () => void;
  onAskKuttappi: (prompt: string) => void;
}

type TravelTabId = 'planner' | 'nearby' | 'bookings';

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

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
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
    // Ignore invalid URL
  }
  return null;
}

function formatDistance(distanceMeters: number): string {
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

function formatEta(durationMillis: number): string {
  const mins = Math.max(1, Math.round(durationMillis / 60000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

function formatGoogleMoney(money?: google.maps.places.Money | null): string | null {
  if (!money) return null;
  const units = Number(money.units ?? 0);
  const nanos = Number(money.nanos ?? 0);
  const total = units + nanos / 1e9;
  if (!Number.isFinite(total) || total <= 0) return null;
  const code = money.currencyCode || 'INR';
  if (code === 'INR') {
    return `₹${Math.round(total).toLocaleString('en-IN')}`;
  }
  return `${code} ${total.toFixed(2)}`;
}

function parseInrFromText(text?: string | null): number | null {
  if (!text || !text.startsWith('₹')) return null;
  const numeric = Number(text.replace(/[^\d.]/g, ''));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

type VehicleCostProfileId = 'petrol_car' | 'diesel_car' | 'ev_car' | 'two_wheeler';

const VEHICLE_COST_PROFILES: Array<{
  id: VehicleCostProfileId;
  label: string;
  ratePerKmInr: number;
  note: string;
}> = [
  { id: 'petrol_car', label: 'Petrol Car', ratePerKmInr: 7.5, note: '~₹7.5/km est.' },
  { id: 'diesel_car', label: 'Diesel Car', ratePerKmInr: 5.8, note: '~₹5.8/km est.' },
  { id: 'ev_car', label: 'EV Car', ratePerKmInr: 1.8, note: '~₹1.8/km est.' },
  { id: 'two_wheeler', label: 'Bike / Scooter', ratePerKmInr: 2.5, note: '~₹2.5/km est.' },
];

function useTravelLookup() {
  const { firebaseUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TravelLookupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runLookup = useCallback(
    async (payload: {
      mode: TravelLookupMode;
      origin?: string;
      destination?: string;
      query?: string;
      language: 'ml' | 'en';
    }) => {
      setLoading(true);
      setError(null);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (firebaseUser) {
          try {
            const token = await firebaseUser.getIdToken();
            if (token) headers.Authorization = `Bearer ${token}`;
          } catch {
            // Continue as session caller if token refresh fails
          }
        }
        const res = await fetch('/api/travel/lookup', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as Partial<TravelLookupResponse> & {
          error?: string;
        };
        if (!res.ok || !data.summary) {
          throw new Error(
            data.error || 'Could not fetch live travel details right now. Please use the official portals below.'
          );
        }
        setResult(data as TravelLookupResponse);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach live travel lookup right now.'
        );
      } finally {
        setLoading(false);
      }
    },
    [firebaseUser]
  );

  const clearResult = useCallback(() => {
    setResult(null);
    setError(null);
  }, []);

  return { loading, result, error, runLookup, clearResult };
}

function getTodayHoursLine(weekdayDescriptions?: string[]): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
  const matched = weekdayDescriptions.find((line) => line.toLowerCase().startsWith(todayName));
  return matched || weekdayDescriptions[0];
}

function getTrafficDeltaInfo(
  durationMillis: number,
  staticDurationMillis?: number | null
): { label: string; tone: 'clear' | 'moderate' | 'heavy' } | null {
  if (!staticDurationMillis || staticDurationMillis <= 0) return null;
  const delayMins = Math.round((durationMillis - staticDurationMillis) / 60000);
  if (delayMins >= 15) {
    return { label: `Heavy traffic (+${delayMins} min)`, tone: 'heavy' };
  }
  if (delayMins >= 5) {
    return { label: `Moderate traffic (+${delayMins} min)`, tone: 'moderate' };
  }
  return { label: 'Normal traffic right now', tone: 'clear' };
}

function mapPlaceToTravelPlace(
  place: google.maps.places.Place,
  origin: { lat: number; lng: number }
): TravelPlaceResult | null {
  const loc = place.location;
  if (!loc) return null;

  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    id: place.id || `${lat.toFixed(5)},${lng.toFixed(5)}`,
    displayName: place.displayName || 'Travel Service',
    formattedAddress: place.formattedAddress || 'Address available on Google Maps',
    location: { lat, lng },
    primaryTypeDisplayName: place.primaryTypeDisplayName || undefined,
    businessStatus: place.businessStatus ? String(place.businessStatus) : undefined,
    googleMapsURI: place.googleMapsURI || undefined,
    nationalPhoneNumber: place.nationalPhoneNumber || undefined,
    internationalPhoneNumber: place.internationalPhoneNumber || undefined,
    websiteURI: place.websiteURI || undefined,
    rating: typeof place.rating === 'number' ? place.rating : undefined,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
    weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? undefined,
    distanceKm: haversineKm(origin, { lat, lng }),
  };
}

/**
 * Imperative PlaceAutocompleteElement wrapper for both domestic & international search.
 */
function TravelPlaceAutocomplete({
  onSelectPlace,
  restrictToIndia = false,
  ariaLabel,
}: {
  onSelectPlace: (point: TravelLocationPoint) => void;
  restrictToIndia?: boolean;
  ariaLabel: string;
}) {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectPlace);

  useEffect(() => {
    onSelectRef.current = onSelectPlace;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    container.innerHTML = '';
    const autocomplete = new placesLib.PlaceAutocompleteElement(
      restrictToIndia ? { includedRegionCodes: ['in'] } : {}
    );
    autocomplete.style.width = '100%';
    container.appendChild(autocomplete);

    const handleSelect = (event: Event) => {
      const selectEvent = event as unknown as {
        placePrediction?: { toPlace: () => google.maps.places.Place };
      };
      const prediction = selectEvent.placePrediction;
      if (!prediction) return;

      const place = prediction.toPlace();
      void place
        .fetchFields({
          fields: ['location', 'displayName', 'formattedAddress'],
        })
        .then(() => {
          const loc = place.location;
          if (!loc) return;
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          onSelectRef.current({
            lat,
            lng,
            label: place.displayName || place.formattedAddress || 'Selected location',
            source: 'search',
          });
        })
        .catch((err: unknown) => {
          notifyQuotaExceededIfApplicable(err);
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);
    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      container.innerHTML = '';
    };
  }, [placesLib, restrictToIndia]);

  return (
    <div
      ref={containerRef}
      className="w-full min-h-[44px] rounded-xl overflow-hidden border border-[#D4E2D9] bg-white"
      aria-label={ariaLabel}
    />
  );
}

/**
 * Live Google Maps TrafficLayer toggle inside <GoogleMap>.
 */
function LiveTrafficOverlay({ visible }: { visible: boolean }) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const layerRef = useRef<google.maps.TrafficLayer | null>(null);

  useEffect(() => {
    if (!mapsLib || !map) return;

    if (!layerRef.current) {
      layerRef.current = new mapsLib.TrafficLayer();
    }
    layerRef.current.setMap(visible ? map : null);

    return () => {
      layerRef.current?.setMap(null);
    };
  }, [mapsLib, map, visible]);

  return null;
}

/**
 * Modern Routes API renderer supporting DRIVING (traffic-aware + tolls + avoidTolls),
 * TRANSIT (with official transitFare when available), and WALKING.
 */
function TravelRouteLayer({
  origin,
  destination,
  travelMode,
  avoidTolls,
  onRouteSummary,
  onRouteError,
  onLoadingChange,
}: {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  travelMode: TravelRouteMode;
  avoidTolls: boolean;
  onRouteSummary: (summary: TravelRouteSummary | null) => void;
  onRouteError: (message: string | null) => void;
  onLoadingChange: (loading: boolean) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const callbacksRef = useRef({ onRouteSummary, onRouteError, onLoadingChange });

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    callbacksRef.current = { onRouteSummary, onRouteError, onLoadingChange };
  });

  const originKey = origin ? `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}` : '';
  const destKey = destination
    ? `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`
    : '';
  const effectiveAvoidTolls = travelMode === 'DRIVING' && avoidTolls;

  useEffect(() => {
    if (!originKey || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      callbacksRef.current.onRouteSummary(null);
      callbacksRef.current.onRouteError(null);
      callbacksRef.current.onLoadingChange(false);
      return;
    }

    if (!routesLib || !map || !originRef.current || !destinationRef.current) {
      return;
    }

    const requestKey = `${originKey}->${destKey}:${travelMode}:${effectiveAvoidTolls ? 'no-tolls' : 'std'}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const isDriving = travelMode === 'DRIVING';
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode,
        language: 'en',
        region: 'in',
        ...(isDriving
          ? {
              routingPreference: 'TRAFFIC_AWARE',
              extraComputations: ['TOLLS'],
              routeModifiers: { avoidTolls: effectiveAvoidTolls },
            }
          : {}),
        fields: [
          'path',
          'distanceMeters',
          'durationMillis',
          'staticDurationMillis',
          'viewport',
          'description',
          'travelAdvisory',
          'warnings',
        ],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    callbacksRef.current.onRouteError(null);
    callbacksRef.current.onLoadingChange(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        callbacksRef.current.onLoadingChange(false);

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          callbacksRef.current.onRouteSummary(null);
          callbacksRef.current.onRouteError(
            travelMode === 'TRANSIT'
              ? 'Live public transit schedule routing is not available on this corridor right now. Check KSRTC / IRCTC portals below or switch to Car / Road.'
              : 'No land route found between these points. For overseas or long-distance routes, check Flights & Booking portals.'
          );
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: travelMode === 'TRANSIT' ? '#15803D' : '#07203F',
            strokeWeight: 6,
            strokeOpacity: 0.92,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 52);
        }

        const tollInfo = primaryRoute.travelAdvisory?.tollInfo ?? null;
        const firstTollPrice = tollInfo?.estimatedPrices?.[0] ?? null;
        const tollEstimatedText = formatGoogleMoney(firstTollPrice);
        const transitFareText = formatGoogleMoney(primaryRoute.travelAdvisory?.transitFare ?? null);

        callbacksRef.current.onRouteSummary({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          staticDurationMillis: primaryRoute.staticDurationMillis ?? null,
          travelMode,
          avoidTolls: effectiveAvoidTolls,
          description: primaryRoute.description || undefined,
          hasTolls: Boolean(tollInfo),
          tollEstimatedText,
          transitFareText,
          warnings: Array.isArray(primaryRoute.warnings) ? primaryRoute.warnings : [],
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        callbacksRef.current.onLoadingChange(false);
        callbacksRef.current.onRouteSummary(null);
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        callbacksRef.current.onRouteError(
          quotaHit
            ? 'Map routing quota reached. You can still open Google Maps directions or official booking portals.'
            : travelMode === 'TRANSIT'
              ? 'Live public transit routing is unavailable for this route right now. Use IRCTC / KSRTC links below or switch to Car / Road.'
              : 'Could not calculate a land route between these points. For long-distance or international travel, check Flights below.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, travelMode, effectiveAvoidTolls]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

/**
 * Tab 1: Road Navigation, Live Traffic, Tolls & Multi-Mode Journey Planner.
 */
function RoutePlannerTab({
  origin,
  destination,
  onOriginChange,
  onDestinationChange,
  onOpenNearbyCategory,
  onOpenBookingsCategory,
  onAskKuttappi,
}: {
  origin: TravelLocationPoint;
  destination: TravelLocationPoint | null;
  onOriginChange: (loc: TravelLocationPoint) => void;
  onDestinationChange: (loc: TravelLocationPoint | null) => void;
  onOpenNearbyCategory: (category: TravelNearbyCategoryId) => void;
  onOpenBookingsCategory: (category: TravelPortalCategoryId) => void;
  onAskKuttappi: (prompt: string) => void;
}) {
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [travelMode, setTravelMode] = useState<TravelRouteMode>('DRIVING');
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [showTraffic, setShowTraffic] = useState(true);

  const [routeSummary, setRouteSummary] = useState<TravelRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Customizable indicative trip cost estimator state
  const [vehicleProfileId, setVehicleProfileId] = useState<VehicleCostProfileId>('petrol_car');
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [travelers, setTravelers] = useState(2);

  // Inline grounded live schedule/route lookup state
  const [lookupLang, setLookupLang] = useState<'ml' | 'en'>('ml');
  const liveLookup = useTravelLookup();

  useEffect(() => {
    liveLookup.clearResult();
  }, [origin.label, destination?.label, liveLookup.clearResult]);

  const handleRequestGpsOrigin = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(
        'GPS location is not supported in this browser. Search your starting place below.'
      );
      return;
    }

    setLocatingGps(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingGps(false);
        onOriginChange({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: 'Your current location (GPS)',
          source: 'gps',
        });
      },
      (err) => {
        setLocatingGps(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. You can allow GPS in browser settings or search your starting point below.'
            : 'Could not detect GPS location right now. Please search your starting place below.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [onOriginChange]);

  const handleSwapEndpoints = () => {
    if (!destination) return;
    const prevOrigin = origin;
    onOriginChange(destination);
    onDestinationChange(prevOrigin);
  };

  const distanceKm = routeSummary ? routeSummary.distanceMeters / 1000 : null;
  const straightLineKm = destination ? haversineKm(origin, destination) : null;
  const showFlightRecommendation =
    (distanceKm !== null && distanceKm >= 220) ||
    (straightLineKm !== null && straightLineKm >= 220);

  // Transparent indicative road estimates (clearly labeled "Estimated" — never presented as exact provider quotes)
  const activeVehicleProfile =
    VEHICLE_COST_PROFILES.find((p) => p.id === vehicleProfileId) ?? VEHICLE_COST_PROFILES[0];
  const tripMultiplier = isRoundTrip ? 2 : 1;
  const totalTripKm = distanceKm !== null ? distanceKm * tripMultiplier : null;
  const estVehicleEnergyInr =
    totalTripKm !== null
      ? Math.max(20, Math.round(totalTripKm * activeVehicleProfile.ratePerKmInr))
      : null;
  const oneWayTollInr = parseInrFromText(routeSummary?.tollEstimatedText);
  const estTollTotalInr =
    oneWayTollInr !== null && vehicleProfileId !== 'two_wheeler'
      ? oneWayTollInr * tripMultiplier
      : null;
  const estTotalRoadCostInr =
    estVehicleEnergyInr !== null ? estVehicleEnergyInr + (estTollTotalInr ?? 0) : null;
  const estPerPersonRoadInr =
    estTotalRoadCostInr !== null ? Math.round(estTotalRoadCostInr / Math.max(1, travelers)) : null;

  const estAutoTaxiLowInr =
    totalTripKm !== null ? Math.max(40, Math.round(totalTripKm * 18)) : null;
  const estAutoTaxiHighInr =
    totalTripKm !== null ? Math.max(80, Math.round(totalTripKm * 28)) : null;

  const trafficInfo =
    routeSummary && routeSummary.travelMode === 'DRIVING'
      ? getTrafficDeltaInfo(routeSummary.durationMillis, routeSummary.staticDurationMillis)
      : null;

  const externalMapsNavUrl = destination
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        `${origin.lat},${origin.lng}`
      )}&destination=${encodeURIComponent(
        `${destination.lat},${destination.lng}`
      )}&travelmode=${
        travelMode === 'WALKING'
          ? 'walking'
          : travelMode === 'TRANSIT'
            ? 'transit'
            : 'driving'
      }`
    : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 lg:overflow-hidden">
      {/* Route Origin & Destination Controls */}
      <div className="shrink-0 bg-white border border-[#DCE7DF] rounded-2xl p-3 sm:p-3.5 space-y-2.5">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-2 items-center">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0B1F3A] uppercase tracking-wide">
                From · പുറപ്പെടുന്ന സ്ഥലം
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRequestGpsOrigin}
                  disabled={locatingGps}
                  className="text-[11px] font-semibold text-[#15803D] hover:underline inline-flex items-center gap-1 disabled:opacity-60"
                >
                  {locatingGps ? (
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{locatingGps ? 'Locating...' : 'Use My Location'}</span>
                </button>
                {origin.source !== 'default' && (
                  <button
                    type="button"
                    onClick={() => onOriginChange(DEFAULT_KERALA_TRAVEL_LOCATION)}
                    className="text-[11px] text-[#54685D] hover:text-[#0B1F3A] underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <TravelPlaceAutocomplete
              onSelectPlace={(pt) => {
                setLocationError(null);
                onOriginChange(pt);
              }}
              ariaLabel="Search origin city, town, or station"
            />
            <p className="text-[11px] text-[#4B5F54] truncate">
              Selected: <strong className="text-[#0B1F3A]">{origin.label}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleSwapEndpoints}
            disabled={!destination}
            className="min-h-[38px] min-w-[38px] self-center rounded-xl bg-[#F2F7F4] hover:bg-[#E2EFE7] disabled:opacity-40 text-[#0B1F3A] inline-flex items-center justify-center transition-colors"
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
          >
            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0B1F3A] uppercase tracking-wide">
                To · പോകേണ്ട സ്ഥലം (India or International)
              </span>
              {destination && (
                <button
                  type="button"
                  onClick={() => onDestinationChange(null)}
                  className="text-[11px] text-[#54685D] hover:text-[#0B1F3A] underline"
                >
                  Clear
                </button>
              )}
            </div>
            <TravelPlaceAutocomplete
              onSelectPlace={(pt) => {
                setLocationError(null);
                onDestinationChange(pt);
              }}
              ariaLabel="Search destination city, airport, railway station, or landmark"
            />
            <p className="text-[11px] text-[#4B5F54] truncate">
              {destination ? (
                <>
                  Selected: <strong className="text-[#0B1F3A]">{destination.label}</strong>
                </>
              ) : (
                'Choose a destination above or tap a popular Kerala route below'
              )}
            </p>
          </div>
        </div>

        {/* Mode, Traffic, Toll Controls + Quick Route Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EDF3EF]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'DRIVING', label: 'Car / Road', Icon: Car },
                { id: 'TRANSIT', label: 'Public Transit', Icon: Bus },
                { id: 'WALKING', label: 'Walk', Icon: Footprints },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTravelMode(id)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  travelMode === id
                    ? 'bg-[#07203F] text-white'
                    : 'bg-[#F2F7F4] text-[#12241C] hover:bg-[#E4EFE8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}

            {travelMode === 'DRIVING' && (
              <label className="min-h-[34px] px-2.5 rounded-xl bg-[#FAFDFB] border border-[#DCE7DF] inline-flex items-center gap-1.5 text-xs font-semibold text-[#12241C] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={avoidTolls}
                  onChange={(e) => setAvoidTolls(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#16A34A]"
                />
                <span>Avoid Tolls</span>
              </label>
            )}

            <label className="min-h-[34px] px-2.5 rounded-xl bg-[#FAFDFB] border border-[#DCE7DF] inline-flex items-center gap-1.5 text-xs font-semibold text-[#12241C] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showTraffic}
                onChange={(e) => setShowTraffic(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#16A34A]"
              />
              <span>Live Traffic</span>
            </label>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {QUICK_TRAVEL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onOriginChange(preset.origin);
                  onDestinationChange(preset.destination);
                }}
                className="min-h-[30px] px-2.5 rounded-lg bg-[#EEF6F1] hover:bg-[#DFF0E6] text-[#15803D] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {locationError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl bg-[#FDF3F2] border border-[#F2C9C5] text-[#7D2218] text-xs"
          >
            {locationError}
          </div>
        )}
      </div>

      {/* Split Workspace: Interactive Route & Traffic Map + Comparison & Cost Estimator */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1.1fr_1fr] gap-4 lg:overflow-hidden">
        {/* Interactive Map */}
        <div className="shrink-0 lg:shrink h-[300px] sm:h-[340px] lg:h-full min-h-[300px] bg-white border border-[#DCE7DF] rounded-3xl overflow-hidden relative flex flex-col">
          <div className="flex-1 min-h-0 w-full relative">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: origin.lat, lng: origin.lng }}
              defaultZoom={11}
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              className="w-full h-full"
            >
              <LiveTrafficOverlay visible={showTraffic} />

              {/* Origin Marker */}
              <AdvancedMarker position={{ lat: origin.lat, lng: origin.lng }} title={origin.label} zIndex={60}>
                <Pin background="#15803D" borderColor="#FFFFFF" glyph="A" glyphColor="#FFFFFF" />
              </AdvancedMarker>

              {/* Destination Marker */}
              {destination && (
                <AdvancedMarker
                  position={{ lat: destination.lat, lng: destination.lng }}
                  title={destination.label}
                  zIndex={70}
                >
                  <Pin background="#DC2626" borderColor="#FFFFFF" glyph="B" glyphColor="#FFFFFF" />
                </AdvancedMarker>
              )}

              {/* Live Routes API Overlay */}
              <TravelRouteLayer
                origin={{ lat: origin.lat, lng: origin.lng }}
                destination={destination ? { lat: destination.lat, lng: destination.lng } : null}
                travelMode={travelMode}
                avoidTolls={avoidTolls}
                onRouteSummary={setRouteSummary}
                onRouteError={setRouteError}
                onLoadingChange={setRouteLoading}
              />
            </GoogleMap>
          </div>

          <div className="shrink-0 px-4 py-2 bg-[#F7FAF8] border-t border-[#E6EEE8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#54685D]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
              <span>Location stays private in this session only</span>
            </span>
            <span>
              Live traffic &amp; routing by{' '}
              <a
                href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#0B1F3A]"
              >
                Google Maps Platform
              </a>
            </span>
          </div>
        </div>

        {/* Route Insights + Multi-Mode Journey Comparison */}
        <div className="flex-1 min-h-0 flex flex-col bg-white border border-[#DCE7DF] rounded-3xl overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-[#E6EEE8] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0B1F3A] truncate">
                {destination
                  ? `${origin.label} → ${destination.label}`
                  : 'Journey Comparison & Cost Planner'}
              </h2>
              <p className="text-[11px] text-[#54685D]">
                Live road metrics clearly separated from indicative cost estimates
              </p>
            </div>
            {destination && (
              <button
                type="button"
                onClick={() =>
                  onAskKuttappi(
                    `${origin.label} മുതൽ ${destination.label} വരെയുള്ള യാത്ര പ്ലാൻ ചെയ്യാൻ സഹായിക്കൂ. ട്രെയിൻ, KSRTC/സ്വകാര്യ ബസ്, റോഡ് യാത്ര, ഫ്ലൈറ്റ് (ആവശ്യമെങ്കിൽ) എന്നിവ താരതമ്യം ചെയ്ത് ലളിതമായി പറഞ്ഞു തരൂ.`
                  )
                }
                className="min-h-[34px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ask KUTTAPPI</span>
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
            {!destination ? (
              <div className="py-8 px-4 text-center space-y-3">
                <RouteIcon className="w-9 h-9 text-[#07203F] mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#0B1F3A]">
                    Plan any journey — local, intercity, or international
                  </p>
                  <p className="text-xs text-[#4B5F54] max-w-sm mx-auto leading-relaxed">
                    Pick a destination above (or tap a Kerala preset) to view live Google Maps
                    distance, traffic-aware travel time, toll status, estimated road costs, and
                    direct links to IRCTC, KSRTC, and Flight portals.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenBookingsCategory('railway')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#07203F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <TrainFront className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Train / PNR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBookingsCategory('bus')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#EEF8F1] text-[#15803D] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>KSRTC / Bus</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBookingsCategory('flight')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#EEF5FB] text-[#07203F] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plane className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Flights</span>
                  </button>
                </div>
              </div>
            ) : routeLoading ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-[#4B5F54]">
                <Loader2 className="w-6 h-6 animate-spin text-[#07203F]" aria-hidden="true" />
                <p className="text-sm font-medium">Calculating live route, traffic &amp; tolls...</p>
              </div>
            ) : (
              <>
                {/* Live Google Maps Route Metrics Card */}
                {routeError ? (
                  <div className="p-3.5 rounded-2xl bg-[#FDF8EC] border border-[#EED7A1] text-[#5E3F07] text-xs leading-relaxed space-y-2">
                    <p className="font-semibold">{routeError}</p>
                    {straightLineKm !== null && (
                      <p className="tabular-nums">
                        Approximate straight-line distance:{' '}
                        <strong>{Math.round(straightLineKm).toLocaleString('en-IN')} km</strong>
                      </p>
                    )}
                  </div>
                ) : routeSummary ? (
                  <div className="p-4 rounded-2xl bg-[#07203F] text-white space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-[#9EC5F0] uppercase tracking-wide">
                          Live Google Maps Route ({routeSummary.travelMode})
                        </p>
                        <div className="mt-1 flex items-baseline gap-3">
                          <span className="text-2xl font-bold tabular-nums">
                            {formatEta(routeSummary.durationMillis)}
                          </span>
                          <span className="text-sm font-semibold text-[#D8E5F4] tabular-nums">
                            {formatDistance(routeSummary.distanceMeters)}
                          </span>
                        </div>
                      </div>
                      {externalMapsNavUrl && (
                        <a
                          href={externalMapsNavUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Start Navigation</span>
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D8E5F4]">
                      {routeSummary.description && <span>Via {routeSummary.description}</span>}
                      {trafficInfo && (
                        <span
                          className={`font-semibold ${
                            trafficInfo.tone === 'heavy'
                              ? 'text-[#FCA5A5]'
                              : trafficInfo.tone === 'moderate'
                                ? 'text-[#FDE68A]'
                                : 'text-[#86EFAC]'
                          }`}
                        >
                          {trafficInfo.label}
                        </span>
                      )}
                    </div>

                    {/* Toll / Transit Fare Verified Status */}
                    {routeSummary.travelMode === 'DRIVING' && (
                      <div className="pt-2 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#D8E5F4]">
                          <strong>Tolls:</strong>{' '}
                          {routeSummary.tollEstimatedText
                            ? `${routeSummary.tollEstimatedText} (Estimated by Google Maps)`
                            : routeSummary.hasTolls
                              ? 'Tolls on route (exact FASTag rate on NHAI TIS)'
                              : 'No tolls reported on this route'}
                        </span>
                        <a
                          href="https://tis.nhai.gov.in/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#9EC5F0] hover:text-white underline inline-flex items-center gap-1"
                        >
                          <span>Check NHAI Toll</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>
                    )}

                    {routeSummary.travelMode === 'TRANSIT' && (
                      <div className="pt-2 border-t border-white/15 text-xs text-[#D8E5F4]">
                        <strong>Transit Fare:</strong>{' '}
                        {routeSummary.transitFareText
                          ? `${routeSummary.transitFareText} (Google Maps Transit)`
                          : 'Unavailable here — verify exact fare on IRCTC / KSRTC below'}
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Inline Grounded Live Schedule & Corridor Assistant */}
                <div className="p-3.5 rounded-2xl bg-[#EEF5FB] border border-[#C6DAEE] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#07203F]" aria-hidden="true" />
                      <span>Live Route &amp; Schedule Lookup</span>
                    </span>
                    <div className="inline-flex items-center bg-white border border-[#C6DAEE] rounded-lg p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setLookupLang('ml')}
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          lookupLang === 'ml'
                            ? 'bg-[#07203F] text-white'
                            : 'text-[#475D78] hover:text-[#0B1F3A]'
                        }`}
                      >
                        മലയാളം
                      </button>
                      <button
                        type="button"
                        onClick={() => setLookupLang('en')}
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          lookupLang === 'en'
                            ? 'bg-[#07203F] text-white'
                            : 'text-[#475D78] hover:text-[#0B1F3A]'
                        }`}
                      >
                        English
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { mode: 'railway', label: 'Check Trains' },
                        { mode: 'bus', label: 'KSRTC & Bus' },
                        { mode: 'flight', label: 'Flights' },
                        { mode: 'trip_plan', label: 'Compare All' },
                      ] as Array<{ mode: TravelLookupMode; label: string }>
                    ).map((btn) => (
                      <button
                        key={btn.mode}
                        type="button"
                        disabled={liveLookup.loading}
                        onClick={() =>
                          void liveLookup.runLookup({
                            mode: btn.mode,
                            origin: origin.label,
                            destination: destination.label,
                            language: lookupLang,
                          })
                        }
                        className="min-h-[32px] px-2.5 rounded-lg bg-white hover:bg-[#07203F] hover:text-white border border-[#C6DAEE] text-[#07203F] text-xs font-semibold transition-colors disabled:opacity-60"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  {liveLookup.loading && (
                    <div className="flex items-center gap-2 text-xs text-[#314A68] pt-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Searching live transport information...</span>
                    </div>
                  )}

                  {liveLookup.error && (
                    <p className="text-xs text-[#7D2218] bg-[#FDF3F2] border border-[#F2C9C5] rounded-xl px-3 py-2">
                      {liveLookup.error}
                    </p>
                  )}

                  {liveLookup.result && (
                    <div className="bg-white border border-[#D4E2F0] rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#15803D]">
                          {liveLookup.result.groundedWithSearch
                            ? 'Live Web-Grounded Travel Info'
                            : 'General Travel Guidance'}
                        </span>
                        <button
                          type="button"
                          onClick={liveLookup.clearResult}
                          className="text-[#54685D] hover:text-[#0B1F3A]"
                          aria-label="Close lookup result"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-xs text-[#12241C] whitespace-pre-line leading-relaxed">
                        {liveLookup.result.summary}
                      </p>
                      {liveLookup.result.citations.length > 0 && (
                        <div className="pt-1.5 border-t border-[#EDF3EF] flex flex-wrap gap-1.5">
                          {liveLookup.result.citations.map((cite) => (
                            <a
                              key={cite.url}
                              href={cite.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-medium text-[#07203F] bg-[#F2F6FB] hover:bg-[#E3EEF9] px-2 py-0.5 rounded-md inline-flex items-center gap-1 max-w-full truncate"
                            >
                              <span className="truncate max-w-[160px]">{cite.title}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                            </a>
                          ))}
                        </div>
                      )}
                      <p className="text-[11px] text-[#54685D] italic">
                        {liveLookup.result.disclaimer}
                      </p>
                    </div>
                  )}
                </div>

                {/* Honest Multi-Mode Transport Comparison & Indicative Cost Estimator */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#0B1F3A] uppercase tracking-wide">
                      Compare Transport Options
                    </h3>
                    <span className="text-[11px] text-[#54685D]">
                      Live fares &amp; seats always verified on official portals
                    </span>
                  </div>

                  {/* Car / Road Customizable Cost Estimator */}
                  {distanceKm !== null && totalTripKm !== null && (
                    <div className="p-3 rounded-2xl bg-[#FAFDFB] border border-[#E4EDE7] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                          <Calculator className="w-4 h-4 text-[#07203F]" aria-hidden="true" />
                          <span>Road Trip Cost Estimator (Indicative)</span>
                        </span>
                        {estTotalRoadCostInr !== null && (
                          <span className="text-xs font-bold text-[#8B6111] tabular-nums">
                            Est. ₹{estTotalRoadCostInr.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        <label className="space-y-1">
                          <span className="font-semibold text-[#475D78]">Vehicle</span>
                          <select
                            value={vehicleProfileId}
                            onChange={(e) =>
                              setVehicleProfileId(e.target.value as VehicleCostProfileId)
                            }
                            className="w-full min-h-[34px] px-2 rounded-lg bg-white border border-[#DCE7DF] text-[#0B1F3A] font-medium"
                          >
                            {VEHICLE_COST_PROFILES.map((profile) => (
                              <option key={profile.id} value={profile.id}>
                                {profile.label} ({profile.note})
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[#475D78]">Trip Type</span>
                          <select
                            value={isRoundTrip ? 'round' : 'oneway'}
                            onChange={(e) => setIsRoundTrip(e.target.value === 'round')}
                            className="w-full min-h-[34px] px-2 rounded-lg bg-white border border-[#DCE7DF] text-[#0B1F3A] font-medium"
                          >
                            <option value="oneway">One-Way ({distanceKm.toFixed(0)} km)</option>
                            <option value="round">
                              Round Trip ({(distanceKm * 2).toFixed(0)} km)
                            </option>
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[#475D78] inline-flex items-center gap-1">
                            <Users className="w-3 h-3" aria-hidden="true" />
                            <span>Travelers</span>
                          </span>
                          <select
                            value={travelers}
                            onChange={(e) => setTravelers(Number(e.target.value))}
                            className="w-full min-h-[34px] px-2 rounded-lg bg-white border border-[#DCE7DF] text-[#0B1F3A] font-medium"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
                              <option key={count} value={count}>
                                {count} {count === 1 ? 'person' : 'people'}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="bg-white border border-[#E6EEE8] rounded-xl px-3 py-2 text-[11px] text-[#375144] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                        <span>
                          Est. fuel/charge:{' '}
                          <strong>₹{estVehicleEnergyInr?.toLocaleString('en-IN')}</strong>
                          {estTollTotalInr !== null
                            ? ` + est. tolls ₹${estTollTotalInr.toLocaleString('en-IN')}`
                            : routeSummary?.hasTolls && vehicleProfileId !== 'two_wheeler'
                              ? ' (+ tolls as per NHAI TIS)'
                              : ''}
                        </span>
                        {estPerPersonRoadInr !== null && travelers > 1 && (
                          <span className="font-bold text-[#15803D]">
                            ~₹{estPerPersonRoadInr.toLocaleString('en-IN')} / person
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenNearbyCategory('petrol_pump')}
                          className="text-[11px] font-semibold text-[#07203F] hover:underline inline-flex items-center gap-1"
                        >
                          <Fuel className="w-3 h-3" aria-hidden="true" />
                          <span>Nearby Petrol Pumps</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenNearbyCategory('ev_charging')}
                          className="text-[11px] font-semibold text-[#15803D] hover:underline"
                        >
                          EV Charging
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenNearbyCategory('rest_stop')}
                          className="text-[11px] font-semibold text-[#475D78] hover:underline"
                        >
                          Rest Stops
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Taxi & Auto */}
                  {distanceKm !== null && distanceKm <= 350 && (
                    <div className="p-3 rounded-2xl bg-[#FAFDFB] border border-[#E4EDE7] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                          <Car className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                          <span>Taxi / Auto-Rickshaw</span>
                        </span>
                        <span className="text-xs font-bold text-[#8B6111] tabular-nums">
                          Est. ₹{estAutoTaxiLowInr?.toLocaleString('en-IN')}–₹
                          {estAutoTaxiHighInr?.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4B5F54] leading-snug">
                        <strong>Estimated</strong> indicative range only. Actual fare depends on
                        official local meter, night charges, waiting time, or live provider quote.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenNearbyCategory('taxi_auto')}
                          className="text-[11px] font-semibold text-[#07203F] hover:underline"
                        >
                          Find Nearby Stands
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenBookingsCategory('taxi_auto')}
                          className="text-[11px] font-semibold text-[#15803D] hover:underline"
                        >
                          Uber / Ola / Rapido →
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Train (Indian Railways) */}
                  <div className="p-3 rounded-2xl bg-[#FAFDFB] border border-[#E4EDE7] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                        <TrainFront className="w-4 h-4 text-[#07203F]" aria-hidden="true" />
                        <span>Railway (Indian Railways / IRCTC)</span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#07203F]">
                        Live Fares &amp; Seats on IRCTC
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4B5F54] leading-snug">
                      Check verified train timetables, live seat availability, exact class fares,
                      and 10-digit PNR status on official railway portals.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <a
                        href="https://www.irctc.co.in/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#07203F] hover:underline inline-flex items-center gap-1"
                      >
                        <span>IRCTC Booking</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <a
                        href="https://enquiry.indianrail.gov.in/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#15803D] hover:underline inline-flex items-center gap-1"
                      >
                        <span>NTES Live Status</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenNearbyCategory('train_station')}
                        className="text-[11px] font-semibold text-[#475D78] hover:underline"
                      >
                        Nearest Station
                      </button>
                    </div>
                  </div>

                  {/* Bus (KSRTC & Private) */}
                  <div className="p-3 rounded-2xl bg-[#FAFDFB] border border-[#E4EDE7] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                        <Bus className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                        <span>Bus (KSRTC Kerala &amp; Private)</span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#15803D]">
                        Live Seats on KSRTC / redBus
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4B5F54] leading-snug">
                      Verify live KSRTC SWIFT and private AC/sleeper schedules, boarding points,
                      and confirmed ticket prices directly with operators.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <a
                        href="https://online.keralartc.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#15803D] hover:underline inline-flex items-center gap-1"
                      >
                        <span>KSRTC Online</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <a
                        href="https://www.redbus.in/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#07203F] hover:underline inline-flex items-center gap-1"
                      >
                        <span>redBus</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenNearbyCategory('bus_station')}
                        className="text-[11px] font-semibold text-[#475D78] hover:underline"
                      >
                        Nearest Bus Stand
                      </button>
                    </div>
                  </div>

                  {/* Flights (Highlighted for long-distance or international trips) */}
                  <div
                    className={`p-3 rounded-2xl border space-y-1.5 ${
                      showFlightRecommendation
                        ? 'bg-[#EEF5FB] border-[#BCD6EE]'
                        : 'bg-[#FAFDFB] border-[#E4EDE7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                        <Plane className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                        <span>
                          Flights {showFlightRecommendation ? '(Recommended for distance)' : ''}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#1D4ED8]">
                        Live Fares via Authorized Portals
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4B5F54] leading-snug">
                      Compare real-time domestic and international routes, baggage allowances, and
                      airline fares via Google Flights, CIAL, or airline portals.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <a
                        href="https://www.google.com/travel/flights"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
                      >
                        <span>Search Live Flights</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <a
                        href="https://cial.aero/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#07203F] hover:underline inline-flex items-center gap-1"
                      >
                        <span>CIAL Airport</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onOpenNearbyCategory('airport')}
                        className="text-[11px] font-semibold text-[#475D78] hover:underline"
                      >
                        Nearest Airport
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Anchored AdvancedMarker + InfoWindow for Nearby Travel Services.
 */
function TravelPlaceMarker({
  place,
  isSelected,
  pinColor,
  onSelect,
  onClearSelection,
  onRequestRoute,
}: {
  place: TravelPlaceResult;
  isSelected: boolean;
  pinColor: string;
  onSelect: (place: TravelPlaceResult) => void;
  onClearSelection: () => void;
  onRequestRoute: (place: TravelPlaceResult) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const phone = place.nationalPhoneNumber || place.internationalPhoneNumber;
  const todayHours = getTodayHoursLine(place.weekdayDescriptions);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.displayName}
        zIndex={isSelected ? 50 : 10}
        onClick={() => onSelect(place)}
      >
        <Pin
          background={isSelected ? '#16A34A' : pinColor}
          borderColor={isSelected ? '#052E16' : '#FFFFFF'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onClearSelection}>
          <div className="text-[#12241C] space-y-1.5 py-0.5">
            <p className="text-sm font-bold leading-snug text-[#0B1F3A]">{place.displayName}</p>
            <p className="text-xs text-[#4B5F54] leading-snug">{place.formattedAddress}</p>
            {todayHours && <p className="text-[11px] font-medium text-[#15803D]">{todayHours}</p>}
            {phone && (
              <p className="text-xs font-semibold text-[#0B1F3A] tabular-nums">{phone}</p>
            )}
            <div className="pt-1 flex flex-wrap gap-1.5">
              {phone && (
                <a
                  href={sanitizeTelHref(phone)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Call</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => onRequestRoute(place)}
                className="px-2.5 py-1.5 rounded-lg bg-[#07203F] text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Route</span>
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

/**
 * Tab 2: Nearby Travel Hubs & Essential Road Stops (Places API New).
 */
function NearbyTravelServicesTab({
  location,
  onLocationChange,
  activeCategory,
  onCategoryChange,
  onPlanRouteToPlace,
}: {
  location: TravelLocationPoint;
  onLocationChange: (loc: TravelLocationPoint) => void;
  activeCategory: TravelNearbyCategoryId;
  onCategoryChange: (cat: TravelNearbyCategoryId) => void;
  onPlanRouteToPlace: (dest: TravelLocationPoint) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');

  const [locatingGps, setLocatingGps] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [customQueryInput, setCustomQueryInput] = useState('');
  const [submittedCustomQuery, setSubmittedCustomQuery] = useState('');
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [places, setPlaces] = useState<TravelPlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [expandedHoursIds, setExpandedHoursIds] = useState<Record<string, boolean>>({});

  const [selectedPlace, setSelectedPlace] = useState<TravelPlaceResult | null>(null);
  const [routeTarget, setRouteTarget] = useState<TravelPlaceResult | null>(null);
  const [routeSummary, setRouteSummary] = useState<TravelRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const lastSearchKeyRef = useRef<string | null>(null);
  const inFlightSearchRef = useRef<{
    key: string;
    promise: Promise<TravelPlaceResult[]>;
  } | null>(null);

  const activeCategoryMeta = useMemo(
    () =>
      TRAVEL_NEARBY_CATEGORIES.find((item) => item.id === activeCategory) ??
      TRAVEL_NEARBY_CATEGORIES[0],
    [activeCategory]
  );

  const locationLat = location.lat;
  const locationLng = location.lng;

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: locationLat, lng: locationLng });
    map.setZoom(13);
  }, [map, locationLat, locationLng]);

  const handleRequestGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('GPS is not supported in this browser. Search your town or city below.');
      return;
    }

    setLocatingGps(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        setRouteTarget(null);
        setRouteSummary(null);
        onLocationChange({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Your current location (GPS)',
          source: 'gps',
        });
      },
      (err) => {
        setLocatingGps(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow GPS in browser settings or search your town below.'
            : 'Could not detect GPS right now. Please search your town or city below.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [onLocationChange]);

  const handleClearLocation = useCallback(() => {
    setRouteTarget(null);
    setRouteSummary(null);
    setSelectedPlace(null);
    setLocationError(null);
    onLocationChange(DEFAULT_KERALA_TRAVEL_LOCATION);
  }, [onLocationChange]);

  const searchKey = `${locationLat.toFixed(4)},${locationLng.toFixed(4)}|${activeCategory}|${submittedCustomQuery}|${onlyOpenNow ? 'open' : 'all'}|${refreshNonce}`;

  useEffect(() => {
    if (!placesLib) return;
    if (lastSearchKeyRef.current === searchKey) return;

    let cancelled = false;
    const origin = { lat: locationLat, lng: locationLng };

    const runSearch = async (): Promise<TravelPlaceResult[]> => {
      const fields = [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'primaryTypeDisplayName',
        'businessStatus',
        'googleMapsURI',
        'nationalPhoneNumber',
        'internationalPhoneNumber',
        'regularOpeningHours',
        'rating',
        'userRatingCount',
        'websiteURI',
      ];

      let rawPlaces: google.maps.places.Place[] = [];
      const radiusMeters = activeCategory === 'airport' ? 50000 : 18000;

      const useNearby =
        !submittedCustomQuery &&
        !onlyOpenNow &&
        Array.isArray(activeCategoryMeta.useNearbyTypes) &&
        activeCategoryMeta.useNearbyTypes.length > 0;

      if (useNearby && activeCategoryMeta.useNearbyTypes) {
        const res = await placesLib.Place.searchNearby({
          fields,
          locationRestriction: {
            center: origin,
            radius: radiusMeters,
          },
          includedPrimaryTypes: activeCategoryMeta.useNearbyTypes,
          maxResultCount: 10,
          rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
          language: 'en',
          region: 'in',
        });
        rawPlaces = res.places ?? [];
      } else {
        const queryText = submittedCustomQuery || activeCategoryMeta.searchQuery;
        const res = await placesLib.Place.searchByText({
          textQuery: queryText,
          fields,
          locationBias: {
            center: origin,
            radius: radiusMeters,
          },
          isOpenNow: onlyOpenNow || undefined,
          maxResultCount: 10,
          rankPreference: placesLib.SearchByTextRankPreference.DISTANCE,
          language: 'en',
          region: 'in',
        });
        rawPlaces = res.places ?? [];
      }

      const mapped = rawPlaces
        .map((place) => mapPlaceToTravelPlace(place, origin))
        .filter((item): item is TravelPlaceResult => item !== null)
        .filter((item) => item.businessStatus !== 'CLOSED_PERMANENTLY');

      mapped.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
      return mapped;
    };

    let activePromise: Promise<TravelPlaceResult[]>;
    if (inFlightSearchRef.current?.key === searchKey) {
      activePromise = inFlightSearchRef.current.promise;
    } else {
      activePromise = runSearch();
      inFlightSearchRef.current = { key: searchKey, promise: activePromise };
    }

    setSearching(true);
    setSearchError(null);

    activePromise
      .then((results) => {
        if (cancelled) return;
        if (inFlightSearchRef.current?.key === searchKey) {
          inFlightSearchRef.current = null;
        }
        lastSearchKeyRef.current = searchKey;
        setSearching(false);
        setPlaces(results);
        setSelectedPlace((prev) =>
          prev && results.some((r) => r.id === prev.id) ? prev : null
        );
        setRouteTarget(null);
        setRouteSummary(null);

        if (map && coreLib && results.length > 0) {
          const bounds = new coreLib.LatLngBounds();
          bounds.extend(origin);
          results.slice(0, 6).forEach((item) => bounds.extend(item.location));
          map.fitBounds(bounds, 50);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightSearchRef.current?.key === searchKey) {
          inFlightSearchRef.current = null;
        }
        lastSearchKeyRef.current = searchKey;
        setSearching(false);
        setPlaces([]);
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        setSearchError(
          quotaHit
            ? 'Google Maps quota reached for today. You can still use official booking portals in the Tickets tab.'
            : 'Unable to load verified nearby travel services right now. Tap Refresh to try again.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    coreLib,
    map,
    searchKey,
    locationLat,
    locationLng,
    activeCategory,
    activeCategoryMeta,
    submittedCustomQuery,
    onlyOpenNow,
  ]);

  const handleSubmitCustomSearch = (event: FormEvent) => {
    event.preventDefault();
    setSelectedPlace(null);
    setRouteTarget(null);
    setRouteSummary(null);
    setSubmittedCustomQuery(customQueryInput.trim());
  };

  const handleSelectPlace = (place: TravelPlaceResult) => {
    setSelectedPlace(place);
    if (map) {
      map.panTo(place.location);
      if ((map.getZoom() ?? 13) < 14) {
        map.setZoom(14);
      }
    }
  };

  const getExternalDirectionsUrl = (place: TravelPlaceResult) =>
    `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
      `${location.lat},${location.lng}`
    )}&destination=${encodeURIComponent(
      `${place.location.lat},${place.location.lng}`
    )}&travelmode=driving`;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 lg:overflow-hidden">
      {/* Controls Row */}
      <div className="shrink-0 flex flex-col gap-2.5">
        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRequestGps}
              disabled={locatingGps}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {locatingGps ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{locatingGps ? 'Locating...' : 'Use My Location'}</span>
            </button>
            {location.source !== 'default' && (
              <button
                type="button"
                onClick={handleClearLocation}
                className="min-h-[44px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#F2F7F4] text-[#4B5F54] text-xs font-semibold inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="min-w-0">
            <TravelPlaceAutocomplete
              onSelectPlace={(point) => {
                setLocationError(null);
                setRouteTarget(null);
                setRouteSummary(null);
                onLocationChange(point);
              }}
              ariaLabel="Search city or town for nearby travel services"
            />
          </div>

          <form onSubmit={handleSubmitCustomSearch} className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0 flex items-center bg-white border border-[#D4E2D9] focus-within:border-[#07203F] rounded-xl px-3 min-h-[44px]">
              <Search className="w-4 h-4 text-[#54685D] shrink-0 mr-2" aria-hidden="true" />
              <input
                type="text"
                value={customQueryInput}
                onChange={(e) => setCustomQueryInput(e.target.value)}
                placeholder="Search (e.g. CNG station, Puncture shop, Metro)..."
                aria-label="Search other nearby travel services"
                className="flex-1 min-w-0 bg-transparent text-sm text-[#12241C] placeholder:text-[#667B70] focus:outline-none"
              />
              {customQueryInput && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomQueryInput('');
                    setSubmittedCustomQuery('');
                  }}
                  className="p-1 text-[#54685D] hover:text-[#12241C]"
                  aria-label="Clear custom search"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold shrink-0 transition-colors"
            >
              Find
            </button>
          </form>

          <label className="min-h-[44px] px-3 rounded-xl bg-white border border-[#D4E2D9] inline-flex items-center gap-2 text-xs font-semibold text-[#12241C] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={onlyOpenNow}
              onChange={(e) => setOnlyOpenNow(e.target.checked)}
              className="w-4 h-4 accent-[#16A34A] rounded"
            />
            <span>Open Now</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5F54]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
            <span>
              Searching near <strong className="text-[#0B1F3A]">{location.label}</strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#54685D]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
            <span>Location stays private in this session only</span>
          </span>
        </div>

        {locationError && (
          <div
            role="alert"
            className="px-3.5 py-2 rounded-xl bg-[#FDF3F2] border border-[#F2C9C5] text-[#7D2218] text-xs"
          >
            {locationError}
          </div>
        )}

        {/* 10 Travel Hub & Road Service Categories */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
          role="tablist"
          aria-label="Nearby travel services"
        >
          {TRAVEL_NEARBY_CATEGORIES.map((category) => {
            const isActive = !submittedCustomQuery && activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSubmittedCustomQuery('');
                  setCustomQueryInput('');
                  setSelectedPlace(null);
                  setRouteTarget(null);
                  setRouteSummary(null);
                  onCategoryChange(category.id);
                }}
                className={`min-h-[40px] px-3 rounded-xl text-left transition-colors shrink-0 border ${
                  isActive
                    ? 'bg-[#07203F] border-[#07203F] text-white'
                    : 'bg-white border-[#DCE7DF] text-[#12241C] hover:bg-[#EEF6F1]'
                }`}
              >
                <span className="block text-xs font-semibold leading-tight whitespace-nowrap">
                  {category.label}
                </span>
                <span
                  className={`block text-[10px] leading-tight mt-0.5 whitespace-nowrap ${
                    isActive ? 'text-white/85' : 'text-[#54685D]'
                  }`}
                >
                  {category.malayalam}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Map + Nearby Places Results */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1.15fr_1fr] gap-4 lg:overflow-hidden">
        <div className="shrink-0 lg:shrink h-[300px] sm:h-[340px] lg:h-full min-h-[300px] bg-white border border-[#DCE7DF] rounded-3xl overflow-hidden relative flex flex-col">
          <div className="flex-1 min-h-0 w-full relative">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{
                lat: DEFAULT_KERALA_TRAVEL_LOCATION.lat,
                lng: DEFAULT_KERALA_TRAVEL_LOCATION.lng,
              }}
              defaultZoom={13}
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              className="w-full h-full"
            >
              <AdvancedMarker
                position={{ lat: location.lat, lng: location.lng }}
                title={location.label}
                zIndex={100}
              >
                <div className="w-5 h-5 rounded-full bg-[#2563EB] border-[3px] border-white shadow-md ring-4 ring-[#2563EB]/25" />
              </AdvancedMarker>

              {places.map((place) => (
                <TravelPlaceMarker
                  key={place.id}
                  place={place}
                  isSelected={selectedPlace?.id === place.id}
                  pinColor={activeCategoryMeta.pinColor}
                  onSelect={handleSelectPlace}
                  onClearSelection={() => setSelectedPlace(null)}
                  onRequestRoute={(p) => {
                    setSelectedPlace(p);
                    setRouteTarget(p);
                  }}
                />
              ))}

              <TravelRouteLayer
                origin={routeTarget ? { lat: location.lat, lng: location.lng } : null}
                destination={routeTarget ? routeTarget.location : null}
                travelMode="DRIVING"
                avoidTolls={false}
                onRouteSummary={setRouteSummary}
                onRouteError={setRouteError}
                onLoadingChange={setRouteLoading}
              />
            </GoogleMap>
          </div>

          {routeTarget && (
            <div className="shrink-0 bg-[#07203F] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold truncate">Route to {routeTarget.displayName}</p>
                {routeLoading ? (
                  <p className="text-[#C7D9EE] inline-flex items-center gap-1.5 mt-0.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Calculating route...</span>
                  </p>
                ) : routeError ? (
                  <p className="text-[#FDE68A] mt-0.5">{routeError}</p>
                ) : routeSummary ? (
                  <p className="text-[#C7D9EE] tabular-nums mt-0.5">
                    {formatDistance(routeSummary.distanceMeters)} ·{' '}
                    {formatEta(routeSummary.durationMillis)}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={getExternalDirectionsUrl(routeTarget)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold inline-flex items-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Navigate</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setRouteTarget(null);
                    setRouteSummary(null);
                    setRouteError(null);
                  }}
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center"
                  aria-label="Clear route"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Verified Nearby Places List */}
        <div className="flex-1 min-h-0 flex flex-col bg-white border border-[#DCE7DF] rounded-3xl overflow-hidden">
          <div className="shrink-0 px-4 py-3 border-b border-[#E6EEE8] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0B1F3A] truncate">
                {submittedCustomQuery
                  ? `Results for "${submittedCustomQuery}"`
                  : `${activeCategoryMeta.label} (${activeCategoryMeta.malayalam})`}
              </h2>
              <p className="text-[11px] text-[#54685D] tabular-nums">
                {searching
                  ? 'Searching verified Google Maps listings...'
                  : `${places.length} verified place${places.length === 1 ? '' : 's'} found nearby`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                lastSearchKeyRef.current = null;
                setRefreshNonce((n) => n + 1);
              }}
              disabled={searching}
              className="min-h-[36px] px-2.5 rounded-xl bg-[#F2F7F4] hover:bg-[#E4EFE8] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${searching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
            {searching ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-[#4B5F54]">
                <Loader2 className="w-6 h-6 animate-spin text-[#07203F]" aria-hidden="true" />
                <p className="text-sm font-medium">Finding verified places nearby...</p>
              </div>
            ) : searchError ? (
              <div className="p-4 rounded-2xl bg-[#FDF3F2] border border-[#F2C9C5] text-[#7D2218] text-xs sm:text-sm space-y-2">
                <p className="font-semibold">{searchError}</p>
                <button
                  type="button"
                  onClick={() => {
                    lastSearchKeyRef.current = null;
                    setRefreshNonce((n) => n + 1);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#7D2218] text-white text-xs font-semibold"
                >
                  Try Again
                </button>
              </div>
            ) : places.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <MapPin className="w-8 h-8 text-[#8AA095] mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#0B1F3A]">
                  No verified listings matched right here
                </p>
                <p className="text-xs text-[#54685D] max-w-xs mx-auto leading-relaxed">
                  Try turning off &ldquo;Open Now&rdquo; or searching a nearby town above.
                </p>
              </div>
            ) : (
              places.map((place) => {
                const isSelected = selectedPlace?.id === place.id;
                const phone = place.nationalPhoneNumber || place.internationalPhoneNumber;
                const safeWebsite = sanitizeHttpUrl(place.websiteURI);
                const todayHours = getTodayHoursLine(place.weekdayDescriptions);
                const hasFullHours =
                  Array.isArray(place.weekdayDescriptions) &&
                  place.weekdayDescriptions.length > 1;
                const isHoursOpen = Boolean(expandedHoursIds[place.id]);

                return (
                  <article
                    key={place.id}
                    onClick={() => handleSelectPlace(place)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#F2F7FB] border-[#07203F] ring-1 ring-[#07203F]/20'
                        : 'bg-[#FAFDFB] border-[#E4EDE7] hover:border-[#BFD4C7]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#0B1F3A] leading-snug">
                          {place.displayName}
                        </h3>
                        <p className="text-xs text-[#4B5F54] mt-0.5 leading-snug">
                          {place.formattedAddress}
                        </p>
                      </div>
                      {typeof place.distanceKm === 'number' && (
                        <span className="text-xs font-semibold text-[#15803D] whitespace-nowrap tabular-nums shrink-0">
                          {place.distanceKm < 1
                            ? `${Math.round(place.distanceKm * 1000)} m`
                            : `${place.distanceKm.toFixed(1)} km`}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475D78]">
                      {place.primaryTypeDisplayName && (
                        <span className="font-medium text-[#12241C]">
                          {place.primaryTypeDisplayName}
                        </span>
                      )}
                      {typeof place.rating === 'number' && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Star
                            className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]"
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-[#12241C]">
                            {place.rating.toFixed(1)}
                          </span>
                          {typeof place.userRatingCount === 'number' && (
                            <span>({place.userRatingCount})</span>
                          )}
                        </span>
                      )}
                    </div>

                    {todayHours && (
                      <div className="mt-1.5 flex items-start gap-1.5 text-xs text-[#375144]">
                        <Clock
                          className="w-3.5 h-3.5 text-[#15803D] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <span>{todayHours}</span>
                          {hasFullHours && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedHoursIds((prev) => ({
                                  ...prev,
                                  [place.id]: !prev[place.id],
                                }));
                              }}
                              className="ml-2 text-[#07203F] font-semibold underline inline-flex items-center gap-0.5"
                            >
                              <span>{isHoursOpen ? 'Hide' : 'All hours'}</span>
                              {isHoursOpen ? (
                                <ChevronUp className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3 h-3" aria-hidden="true" />
                              )}
                            </button>
                          )}
                          {isHoursOpen && place.weekdayDescriptions && (
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#4B5F54] bg-white border border-[#E4EDE7] rounded-xl p-2">
                              {place.weekdayDescriptions.map((line) => (
                                <li key={line}>{line}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}

                    {phone && (
                      <p className="mt-1.5 text-xs font-semibold text-[#0B1F3A] tabular-nums">
                        Phone: {phone}
                      </p>
                    )}

                    <div
                      className="mt-3 flex flex-wrap items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {phone && (
                        <a
                          href={sanitizeTelHref(phone)}
                          className="min-h-[36px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Call</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlace(place);
                          setRouteTarget(place);
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Route</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onPlanRouteToPlace({
                            lat: place.location.lat,
                            lng: place.location.lng,
                            label: place.displayName,
                            source: 'search',
                          })
                        }
                        className="min-h-[36px] px-3 rounded-xl bg-[#EEF8F1] hover:bg-[#DFF2E5] text-[#15803D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Plan Trip Here</span>
                      </button>

                      <a
                        href={getExternalDirectionsUrl(place)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Directions</span>
                      </a>

                      {safeWebsite && (
                        <a
                          href={safeWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Website</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Tab 3: Official Railway, KSRTC/Private Bus, Flights, Taxi & Highway Portals.
 */
function TravelBookingsDirectoryTab({
  activeCategory,
  onCategoryChange,
  onAskKuttappi,
}: {
  activeCategory: TravelPortalCategoryId;
  onCategoryChange: (cat: TravelPortalCategoryId) => void;
  onAskKuttappi: (prompt: string) => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [pnrInput, setPnrInput] = useState('');
  const [pnrCopied, setPnrCopied] = useState(false);

  const [finderMode, setFinderMode] = useState<TravelLookupMode>('railway');
  const [finderQuery, setFinderQuery] = useState('');
  const [finderLang, setFinderLang] = useState<'ml' | 'en'>('ml');
  const finderLookup = useTravelLookup();

  const cleanPnrDigits = pnrInput.replace(/\D/g, '').slice(0, 10);
  const isPnrValid = cleanPnrDigits.length === 10;

  const handleCopyPnr = async () => {
    if (!isPnrValid) return;
    try {
      await navigator.clipboard.writeText(cleanPnrDigits);
      setPnrCopied(true);
      window.setTimeout(() => setPnrCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in iframe
    }
  };

  const handleFinderSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = finderQuery.trim();
    if (!trimmed) return;
    void finderLookup.runLookup({
      mode: finderMode,
      query: trimmed,
      language: finderLang,
    });
  };

  const filteredPortals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return OFFICIAL_TRAVEL_PORTALS.filter((portal) => {
      if (activeCategory !== 'all' && portal.category !== activeCategory) return false;
      if (!q) return true;
      return (
        portal.name.toLowerCase().includes(q) ||
        portal.malayalamName.toLowerCase().includes(q) ||
        portal.domainLabel.toLowerCase().includes(q) ||
        portal.description.toLowerCase().includes(q) ||
        portal.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, searchTerm]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3.5 overflow-y-auto pr-0.5 pb-4">
      {/* Honesty & Booking Verification Banner */}
      <div className="p-3.5 rounded-2xl bg-[#EEF5FB] border border-[#C6DAEE] text-[#0B1F3A] flex items-start gap-2.5 text-xs leading-relaxed">
        <Info className="w-4 h-4 text-[#07203F] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-bold">
            Official &amp; Authorized Booking Portals · ഔദ്യോഗിക ടിക്കറ്റ് &amp; യാത്രാ പോർട്ടലുകൾ
          </p>
          <p className="text-[#314A68]">
            Check real-time train/bus/flight schedules, PNR status, seat availability, and exact
            ticket fares directly on these official and authorized providers. KUTTAPPI never
            invents schedules or fares and never claims a ticket is booked unless the provider
            confirms it.
          </p>
        </div>
      </div>

      {/* Interactive Live Schedule / Route Lookup + Official 10-Digit PNR Helper */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3">
        <div className="bg-white border border-[#DCE7DF] rounded-2xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
              <span>Live Train, KSRTC, Flight &amp; Trip Search</span>
            </h2>
            <div className="inline-flex items-center bg-[#F2F7F4] rounded-lg p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setFinderLang('ml')}
                className={`px-2 py-0.5 rounded-md ${
                  finderLang === 'ml' ? 'bg-[#07203F] text-white' : 'text-[#4B5F54]'
                }`}
              >
                മലയാളം
              </button>
              <button
                type="button"
                onClick={() => setFinderLang('en')}
                className={`px-2 py-0.5 rounded-md ${
                  finderLang === 'en' ? 'bg-[#07203F] text-white' : 'text-[#4B5F54]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <form onSubmit={handleFinderSubmit} className="flex flex-col sm:flex-row gap-2">
            <select
              value={finderMode}
              onChange={(e) => setFinderMode(e.target.value as TravelLookupMode)}
              aria-label="Travel lookup category"
              className="min-h-[40px] px-2.5 rounded-xl bg-[#FAFDFB] border border-[#D4E2D9] text-xs font-semibold text-[#0B1F3A]"
            >
              <option value="railway">Railway / Trains</option>
              <option value="bus">KSRTC &amp; Bus</option>
              <option value="flight">Flights &amp; Airports</option>
              <option value="trip_plan">Full Trip Plan</option>
            </select>
            <input
              type="text"
              value={finderQuery}
              onChange={(e) => setFinderQuery(e.target.value)}
              placeholder="e.g. Ernakulam to Trivandrum trains, Kochi to Dubai flights..."
              aria-label="Ask about train, bus, or flight routes"
              className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl bg-[#FAFDFB] border border-[#D4E2D9] focus:border-[#07203F] focus:outline-none text-xs sm:text-sm text-[#12241C]"
            />
            <button
              type="submit"
              disabled={finderLookup.loading || !finderQuery.trim()}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              {finderLookup.loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Search</span>
            </button>
          </form>

          {finderLookup.error && (
            <p className="text-xs text-[#7D2218] bg-[#FDF3F2] border border-[#F2C9C5] rounded-xl px-3 py-2">
              {finderLookup.error}
            </p>
          )}

          {finderLookup.result && (
            <div className="bg-[#F7FAF8] border border-[#DCE7DF] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#15803D]">
                  {finderLookup.result.groundedWithSearch
                    ? 'Live Web-Grounded Result'
                    : 'General Guidance'}
                </span>
                <button
                  type="button"
                  onClick={finderLookup.clearResult}
                  className="text-[#54685D] hover:text-[#0B1F3A]"
                  aria-label="Clear search result"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="text-xs text-[#12241C] whitespace-pre-line leading-relaxed">
                {finderLookup.result.summary}
              </p>
              {finderLookup.result.citations.length > 0 && (
                <div className="pt-1.5 border-t border-[#E6EEE8] flex flex-wrap gap-1.5">
                  {finderLookup.result.citations.map((cite) => (
                    <a
                      key={cite.url}
                      href={cite.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-medium text-[#07203F] bg-white border border-[#DCE7DF] hover:bg-[#EEF5FB] px-2 py-0.5 rounded-md inline-flex items-center gap-1 max-w-full"
                    >
                      <span className="truncate max-w-[160px]">{cite.title}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-[#54685D] italic">{finderLookup.result.disclaimer}</p>
            </div>
          )}
        </div>

        {/* Privacy-Safe Official 10-Digit PNR Helper */}
        <div className="bg-white border border-[#DCE7DF] rounded-2xl p-3.5 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <h2 className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
              <TrainFront className="w-4 h-4 text-[#07203F]" aria-hidden="true" />
              <span>Official Railway PNR Check · PNR സ്റ്റാറ്റസ്</span>
            </h2>
            <p className="text-[11px] text-[#4B5F54] leading-snug">
              Enter your 10-digit PNR to copy and verify directly on Indian Railways (kept local in
              your browser — never stored or guessed).
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={cleanPnrDigits}
              onChange={(e) => setPnrInput(e.target.value)}
              placeholder="10-digit PNR number"
              aria-label="Enter 10-digit Indian Railways PNR number"
              className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[#FAFDFB] border border-[#D4E2D9] focus:border-[#07203F] focus:outline-none text-xs font-mono tracking-wider text-[#0B1F3A]"
            />
            <button
              type="button"
              disabled={!isPnrValid}
              onClick={() => void handleCopyPnr()}
              className="min-h-[38px] px-2.5 rounded-xl bg-[#F2F7F4] hover:bg-[#E2EFE7] disabled:opacity-40 text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              title="Copy 10-digit PNR"
            >
              {pnrCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Check on IndianRail.gov.in</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href="tel:139"
              className="min-h-[36px] px-3 rounded-xl bg-[#EEF8F1] hover:bg-[#DFF2E5] text-[#15803D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dial 139</span>
            </a>
          </div>
        </div>
      </div>

      {/* Search + Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex-1 min-w-0 flex items-center bg-white border border-[#D4E2D9] focus-within:border-[#07203F] rounded-xl px-3 min-h-[42px]">
          <Search className="w-4 h-4 text-[#54685D] shrink-0 mr-2" aria-hidden="true" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search IRCTC, PNR, KSRTC, redBus, CIAL, Flights, Uber, Toll..."
            aria-label="Filter official travel booking portals"
            className="flex-1 min-w-0 bg-transparent text-sm text-[#12241C] placeholder:text-[#667B70] focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="p-1 text-[#54685D] hover:text-[#12241C]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-0.5 px-0.5 shrink-0"
        role="tablist"
        aria-label="Travel transport categories"
      >
        {TRAVEL_PORTAL_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onCategoryChange(cat.id)}
              className={`min-h-[38px] px-3 rounded-xl text-left shrink-0 border transition-colors ${
                isActive
                  ? 'bg-[#07203F] border-[#07203F] text-white'
                  : 'bg-white border-[#DCE7DF] text-[#12241C] hover:bg-[#EEF6F1]'
              }`}
            >
              <span className="block text-xs font-semibold leading-tight whitespace-nowrap">
                {cat.label}
              </span>
              <span
                className={`block text-[10px] leading-tight mt-0.5 whitespace-nowrap ${
                  isActive ? 'text-white/85' : 'text-[#54685D]'
                }`}
              >
                {cat.malayalam}
              </span>
            </button>
          );
        })}
      </div>

      {/* Portals Grid */}
      {filteredPortals.length === 0 ? (
        <div className="bg-white border border-[#DCE7DF] rounded-3xl p-8 text-center space-y-2">
          <Ticket className="w-8 h-8 text-[#8AA095] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0B1F3A]">No transport portals matched</p>
          <p className="text-xs text-[#54685D]">Try clearing your search or selecting All Transport.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredPortals.map((portal) => (
            <article
              key={portal.id}
              className="bg-white border border-[#DCE7DF] rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-bold text-[#07203F]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                    <span>{portal.providerType}</span>
                  </span>
                  <span className="font-mono text-[#475D78] truncate">{portal.domainLabel}</span>
                </div>

                <h3 className="text-sm sm:text-[15px] font-bold text-[#0B1F3A] leading-snug">
                  {portal.name}
                </h3>
                <p className="text-xs font-semibold text-[#15803D]">{portal.malayalamName}</p>
                <p className="text-xs text-[#4B5F54] leading-relaxed">{portal.description}</p>

                <p className="text-[11px] font-medium text-[#314A68]">
                  {portal.capabilities.join(' · ')}
                </p>

                {portal.helpline && (
                  <a
                    href={sanitizeTelHref(portal.helpline)}
                    className="text-[11px] font-semibold text-[#B91C1C] hover:underline inline-flex items-center gap-1 tabular-nums"
                  >
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    <span>Official Helpline {portal.helpline}</span>
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EDF3EF]">
                <a
                  href={portal.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Portal</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => onAskKuttappi(portal.askKuttappiPrompt)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#EEF8F1] hover:bg-[#DFF2E5] text-[#15803D] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ask KUTTAPPI</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function TravelMapsFallback({ onSwitchToBookings }: { onSwitchToBookings: () => void }) {
  return (
    <div className="flex-1 min-h-0 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#DCE7DF] rounded-3xl p-6 text-center space-y-3">
        <Compass className="w-10 h-10 text-[#07203F] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-[#0B1F3A]">Live Maps Require Google Maps Setup</h2>
        <p className="text-sm text-[#4B5F54] leading-relaxed">
          Interactive road routing, live traffic, and nearby station search require an active
          Google Maps API key. You can still use all official IRCTC, KSRTC, Flight, Taxi, and NHAI
          portals right now.
        </p>
        <button
          type="button"
          onClick={onSwitchToBookings}
          className="min-h-[42px] px-4 rounded-xl bg-[#07203F] text-white text-xs font-semibold"
        >
          Open Official Booking Portals
        </button>
      </div>
    </div>
  );
}

function TravelServicesShell({
  onBackToVoice,
  onAskKuttappi,
  mapsReady,
}: TravelServicesPageProps & { mapsReady: boolean }) {
  const [activeTab, setActiveTab] = useState<TravelTabId>('planner');
  const [origin, setOrigin] = useState<TravelLocationPoint>(DEFAULT_KERALA_TRAVEL_LOCATION);
  const [destination, setDestination] = useState<TravelLocationPoint | null>(null);
  const [nearbyCategory, setNearbyCategory] = useState<TravelNearbyCategoryId>('train_station');
  const [bookingsCategory, setBookingsCategory] = useState<TravelPortalCategoryId>('all');

  const handleOpenNearbyCategory = (category: TravelNearbyCategoryId) => {
    setNearbyCategory(category);
    setActiveTab('nearby');
  };

  const handleOpenBookingsCategory = (category: TravelPortalCategoryId) => {
    setBookingsCategory(category);
    setActiveTab('bookings');
  };

  const handlePlanRouteToPlace = (dest: TravelLocationPoint) => {
    setDestination(dest);
    setActiveTab('planner');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F5F8F6] overflow-y-auto lg:overflow-hidden">
      {/* Verified Travel Emergency Helplines Strip */}
      <div className="shrink-0 bg-[#07203F] text-white border-b border-[#14345E] px-4 lg:px-6 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D8E5F4]">
            <ShieldAlert className="w-4 h-4 text-[#F87171] shrink-0" aria-hidden="true" />
            <span>Verified Travel Helplines:</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {VERIFIED_TRAVEL_HELPLINES.map((helpline) => (
              <a
                key={helpline.number}
                href={`tel:${helpline.number}`}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  helpline.urgent
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                    : 'bg-white/12 hover:bg-white/22 text-white'
                }`}
                title={`${helpline.label} (${helpline.malayalam})`}
              >
                <Phone className="w-3 h-3" aria-hidden="true" />
                <span className="tabular-nums font-bold">{helpline.number}</span>
                <span className="text-[11px] opacity-90">{helpline.label}</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 lg:px-6 py-4 flex flex-col gap-3.5 lg:overflow-hidden">
        {/* Header + 3-Tab Sub-Navigation */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToVoice}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Talk</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B1F3A] leading-tight">
                Travel &amp; Transportation
              </h1>
              <p className="text-xs text-[#475D78]">
                യാത്ര &amp; ഗതാഗത സഹായി · Local to International
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Travel platform sections"
            className="inline-flex items-center bg-white border border-[#DCE7DF] rounded-2xl p-1 gap-1 self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'planner'}
              onClick={() => setActiveTab('planner')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'planner'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A] hover:bg-[#F2F7F4]'
              }`}
            >
              <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Route Planner</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'nearby'}
              onClick={() => setActiveTab('nearby')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'nearby'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A] hover:bg-[#F2F7F4]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nearby Stops</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bookings'}
              onClick={() => setActiveTab('bookings')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'bookings'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A] hover:bg-[#F2F7F4]'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Trains, Bus &amp; Flights</span>
            </button>
          </div>
        </div>

        {/* Active Tab View */}
        {activeTab === 'planner' ? (
          mapsReady ? (
            <RoutePlannerTab
              origin={origin}
              destination={destination}
              onOriginChange={setOrigin}
              onDestinationChange={setDestination}
              onOpenNearbyCategory={handleOpenNearbyCategory}
              onOpenBookingsCategory={handleOpenBookingsCategory}
              onAskKuttappi={onAskKuttappi}
            />
          ) : (
            <TravelMapsFallback onSwitchToBookings={() => setActiveTab('bookings')} />
          )
        ) : activeTab === 'nearby' ? (
          mapsReady ? (
            <NearbyTravelServicesTab
              location={origin}
              onLocationChange={setOrigin}
              activeCategory={nearbyCategory}
              onCategoryChange={setNearbyCategory}
              onPlanRouteToPlace={handlePlanRouteToPlace}
            />
          ) : (
            <TravelMapsFallback onSwitchToBookings={() => setActiveTab('bookings')} />
          )
        ) : (
          <TravelBookingsDirectoryTab
            activeCategory={bookingsCategory}
            onCategoryChange={setBookingsCategory}
            onAskKuttappi={onAskKuttappi}
          />
        )}
      </div>
    </div>
  );
}

export function TravelServicesPage({
  onBackToVoice,
  onAskKuttappi,
}: TravelServicesPageProps) {
  if (!MAPS_API_KEY) {
    return (
      <TravelServicesShell
        onBackToVoice={onBackToVoice}
        onAskKuttappi={onAskKuttappi}
        mapsReady={false}
      />
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'marker', 'routes', 'geometry', 'maps']}
      language="en"
      region="IN"
    >
      <TravelServicesShell
        onBackToVoice={onBackToVoice}
        onAskKuttappi={onAskKuttappi}
        mapsReady={true}
      />
    </APIProvider>
  );
}

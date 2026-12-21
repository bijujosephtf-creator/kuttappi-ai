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
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Landmark,
  Loader2,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCw,
  Route as RouteIcon,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DEFAULT_KERALA_CIVIC_LOCATION,
  GOV_OFFICE_CATEGORIES,
  GOV_PORTAL_CATEGORIES,
  GOV_PROCEDURE_GUIDES,
  OFFICIAL_GOV_PORTALS,
  VERIFIED_PUBLIC_HELPLINES,
  type GovLocationPoint,
  type GovOfficeCategoryId,
  type GovOfficeResult,
  type GovPortalCategoryId,
  type GovRouteSummary,
} from '../types/government';

interface GovernmentServicesPageProps {
  onBackToVoice: () => void;
  onAskKuttappi: (prompt: string) => void;
}

type GovTabId = 'offices' | 'portals' | 'guides';
type GovScopeFilter = 'All' | 'Kerala' | 'India';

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
    // Invalid URL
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

function getTodayHoursLine(weekdayDescriptions?: string[]): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
  const matched = weekdayDescriptions.find((line) => line.toLowerCase().startsWith(todayName));
  return matched || weekdayDescriptions[0];
}

function mapPlaceToGovOffice(
  place: google.maps.places.Place,
  origin: { lat: number; lng: number }
): GovOfficeResult | null {
  const loc = place.location;
  if (!loc) return null;

  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const weekdayDescriptions = place.regularOpeningHours?.weekdayDescriptions ?? undefined;

  return {
    id: place.id || `${lat.toFixed(5)},${lng.toFixed(5)}`,
    displayName: place.displayName || 'Government / Public Office',
    formattedAddress: place.formattedAddress || 'Address available on Google Maps',
    location: { lat, lng },
    primaryTypeDisplayName: place.primaryTypeDisplayName || undefined,
    businessStatus: place.businessStatus ? String(place.businessStatus) : undefined,
    googleMapsURI: place.googleMapsURI || undefined,
    nationalPhoneNumber: place.nationalPhoneNumber || undefined,
    internationalPhoneNumber: place.internationalPhoneNumber || undefined,
    websiteURI: place.websiteURI || undefined,
    weekdayDescriptions,
    distanceKm: haversineKm(origin, { lat, lng }),
  };
}

/**
 * Imperative PlaceAutocompleteElement wrapper allowing users to pick any town,
 * taluk, panchayat, or city in India without needing GPS permission.
 */
function GovAreaSearchAutocomplete({
  onSelectArea,
}: {
  onSelectArea: (point: GovLocationPoint) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectAreaRef = useRef(onSelectArea);

  useEffect(() => {
    onSelectAreaRef.current = onSelectArea;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!placesLib || !container) return;

    container.innerHTML = '';
    const autocomplete = new placesLib.PlaceAutocompleteElement({
      includedRegionCodes: ['in'],
    });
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
          onSelectAreaRef.current({
            lat,
            lng,
            label: place.displayName || place.formattedAddress || 'Selected area',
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
  }, [placesLib]);

  return (
    <div
      ref={containerRef}
      className="w-full min-h-[44px] rounded-xl overflow-hidden border border-[#D4E2D9] bg-white"
      aria-label="Search town, taluk, or district for nearby government offices"
    />
  );
}

/**
 * Anchored AdvancedMarker + InfoWindow for each verified government/public office.
 */
function GovOfficeMarker({
  office,
  isSelected,
  isPoliceCategory,
  onSelect,
  onClearSelection,
  onRequestRoute,
}: {
  office: GovOfficeResult;
  isSelected: boolean;
  isPoliceCategory: boolean;
  onSelect: (office: GovOfficeResult) => void;
  onClearSelection: () => void;
  onRequestRoute: (office: GovOfficeResult) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pinColor = isSelected ? '#15803D' : isPoliceCategory ? '#B91C1C' : '#07203F';
  const borderColor = isSelected ? '#052E16' : '#FFFFFF';
  const phone = office.nationalPhoneNumber || office.internationalPhoneNumber;
  const todayHours = getTodayHoursLine(office.weekdayDescriptions);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={office.location}
        title={office.displayName}
        zIndex={isSelected ? 50 : 10}
        onClick={() => onSelect(office)}
      >
        <Pin
          background={pinColor}
          borderColor={borderColor}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onClearSelection}>
          <div className="text-[#12241C] space-y-1.5 py-0.5">
            <p className="text-sm font-bold leading-snug text-[#0B1F3A]">{office.displayName}</p>
            <p className="text-xs text-[#4B5F54] leading-snug">{office.formattedAddress}</p>
            {todayHours && (
              <p className="text-[11px] font-medium text-[#15803D]">{todayHours}</p>
            )}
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
                onClick={() => onRequestRoute(office)}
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
 * Modern Routes API renderer using Route.computeRoutes() + createPolylines().
 */
function GovRouteLayer({
  origin,
  destination,
  travelMode,
  onRouteSummary,
  onRouteError,
  onLoadingChange,
}: {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  travelMode: 'DRIVING' | 'WALKING';
  onRouteSummary: (summary: GovRouteSummary | null) => void;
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

    const requestKey = `${originKey}->${destKey}:${travelMode}`;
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

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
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
            'No road route found between these points. Open Directions in Google Maps instead.'
          );
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#07203F',
            strokeWeight: 6,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }

        callbacksRef.current.onRouteSummary({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          travelMode,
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
            ? 'Map routing quota reached. You can still open directions directly in Google Maps.'
            : 'Unable to calculate the route right now. Use Google Maps Directions below.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

/**
 * Nearby Government Office Locator Tab running inside <APIProvider>.
 */
function GovOfficeLocatorTab({
  location,
  onLocationChange,
  activeCategory,
  onCategoryChange,
  onAskKuttappi,
}: {
  location: GovLocationPoint;
  onLocationChange: (loc: GovLocationPoint) => void;
  activeCategory: GovOfficeCategoryId;
  onCategoryChange: (cat: GovOfficeCategoryId) => void;
  onAskKuttappi: (prompt: string) => void;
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

  const [offices, setOffices] = useState<GovOfficeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [expandedHoursIds, setExpandedHoursIds] = useState<Record<string, boolean>>({});

  const [selectedOffice, setSelectedOffice] = useState<GovOfficeResult | null>(null);
  const [routeTarget, setRouteTarget] = useState<GovOfficeResult | null>(null);
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<GovRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const lastSearchKeyRef = useRef<string | null>(null);
  const inFlightSearchRef = useRef<{
    key: string;
    promise: Promise<GovOfficeResult[]>;
  } | null>(null);

  const activeCategoryMeta = useMemo(
    () =>
      GOV_OFFICE_CATEGORIES.find((item) => item.id === activeCategory) ??
      GOV_OFFICE_CATEGORIES[0],
    [activeCategory]
  );

  const locationLat = location.lat;
  const locationLng = location.lng;

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: locationLat, lng: locationLng });
    map.setZoom(13);
  }, [map, locationLat, locationLng]);

  const handleRequestGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(
        'Location services are not supported in this browser. Search your town or district below.'
      );
      return;
    }

    setLocatingGps(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocatingGps(false);
        const { latitude, longitude } = position.coords;
        setRouteTarget(null);
        setRouteSummary(null);
        onLocationChange({
          lat: latitude,
          lng: longitude,
          label: 'Your current location (GPS)',
          source: 'gps',
        });
      },
      (err) => {
        setLocatingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'Location permission was denied. Allow location access in browser settings or search your town below.'
          );
        } else {
          setLocationError(
            'Could not detect your GPS location right now. Please search your town or district below.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [onLocationChange]);

  const handleClearLocation = useCallback(() => {
    setRouteTarget(null);
    setRouteSummary(null);
    setSelectedOffice(null);
    setLocationError(null);
    onLocationChange(DEFAULT_KERALA_CIVIC_LOCATION);
  }, [onLocationChange]);

  const searchKey = `${locationLat.toFixed(4)},${locationLng.toFixed(4)}|${activeCategory}|${submittedCustomQuery}|${onlyOpenNow ? 'open' : 'all'}|${refreshNonce}`;

  useEffect(() => {
    if (!placesLib) return;
    if (lastSearchKeyRef.current === searchKey) return;

    let cancelled = false;
    const origin = { lat: locationLat, lng: locationLng };

    const runSearch = async (): Promise<GovOfficeResult[]> => {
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
        'websiteURI',
      ];

      let rawPlaces: google.maps.places.Place[] = [];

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
            radius: 18000,
          },
          includedPrimaryTypes: activeCategoryMeta.useNearbyTypes,
          maxResultCount: 10,
          rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
          language: 'en',
          region: 'in',
        });
        rawPlaces = res.places ?? [];
      } else {
        const queryText = submittedCustomQuery
          ? `${submittedCustomQuery} government office`
          : activeCategoryMeta.searchQuery;

        const res = await placesLib.Place.searchByText({
          textQuery: queryText,
          fields,
          locationBias: {
            center: origin,
            radius: 22000,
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
        .map((place) => mapPlaceToGovOffice(place, origin))
        .filter((item): item is GovOfficeResult => item !== null)
        .filter((item) => item.businessStatus !== 'CLOSED_PERMANENTLY');

      mapped.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
      return mapped;
    };

    let activePromise: Promise<GovOfficeResult[]>;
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
        setOffices(results);
        setSelectedOffice((prev) =>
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
        setOffices([]);
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        setSearchError(
          quotaHit
            ? 'Google Maps quota reached for today. You can still use Official Portals and Guides above.'
            : 'Unable to load verified nearby offices right now. Check your connection and tap Refresh.'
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
    activeCategoryMeta,
    submittedCustomQuery,
    onlyOpenNow,
  ]);

  const handleSelectCategory = (categoryId: GovOfficeCategoryId) => {
    setSubmittedCustomQuery('');
    setCustomQueryInput('');
    setSelectedOffice(null);
    setRouteTarget(null);
    setRouteSummary(null);
    onCategoryChange(categoryId);
  };

  const handleSubmitCustomSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = customQueryInput.trim();
    setSelectedOffice(null);
    setRouteTarget(null);
    setRouteSummary(null);
    setSubmittedCustomQuery(trimmed);
  };

  const handleSelectOffice = (office: GovOfficeResult) => {
    setSelectedOffice(office);
    if (map) {
      map.panTo(office.location);
      if ((map.getZoom() ?? 13) < 14) {
        map.setZoom(14);
      }
    }
  };

  const handleRequestRoute = (office: GovOfficeResult) => {
    setSelectedOffice(office);
    setRouteTarget(office);
  };

  const handleManualRefresh = () => {
    lastSearchKeyRef.current = null;
    setRefreshNonce((n) => n + 1);
  };

  const toggleHoursExpanded = (id: string) => {
    setExpandedHoursIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getExternalDirectionsUrl = (office: GovOfficeResult) => {
    const dest = `${office.location.lat},${office.location.lng}`;
    const orig = `${location.lat},${location.lng}`;
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
      orig
    )}&destination=${encodeURIComponent(dest)}&travelmode=${
      travelMode === 'WALKING' ? 'walking' : 'driving'
    }`;
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 lg:overflow-hidden">
      {/* Location Consent + Area Search + Custom Office Search */}
      <div className="shrink-0 flex flex-col gap-2.5">
        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_auto] gap-2 items-center">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRequestGpsLocation}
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
                title="Clear your location from this session"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="min-w-0">
            <GovAreaSearchAutocomplete
              onSelectArea={(point) => {
                setLocationError(null);
                setRouteTarget(null);
                setRouteSummary(null);
                onLocationChange(point);
              }}
            />
          </div>

          <form onSubmit={handleSubmitCustomSearch} className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0 flex items-center bg-white border border-[#D4E2D9] focus-within:border-[#07203F] rounded-xl px-3 min-h-[44px]">
              <Building2 className="w-4 h-4 text-[#54685D] shrink-0 mr-2" aria-hidden="true" />
              <input
                type="text"
                value={customQueryInput}
                onChange={(e) => setCustomQueryInput(e.target.value)}
                placeholder="Other office (Sub Registrar, Passport Seva, KSEB)..."
                aria-label="Search other government offices"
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
                  aria-label="Clear office search"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Find</span>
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

        {/* Active Area + Session-Only Privacy Notice */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5F54]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
            <span>
              Searching near <strong className="text-[#0B1F3A]">{location.label}</strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#54685D]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
            <span>Location stays private in this session only — never saved</span>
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

        {/* Government Office Category Filter Bar */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
          role="tablist"
          aria-label="Government office categories"
        >
          {GOV_OFFICE_CATEGORIES.map((category) => {
            const isActive = !submittedCustomQuery && activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectCategory(category.id)}
                className={`min-h-[40px] px-3 rounded-xl text-left transition-colors shrink-0 border ${
                  isActive
                    ? category.id === 'police'
                      ? 'bg-[#B91C1C] border-[#B91C1C] text-white'
                      : 'bg-[#07203F] border-[#07203F] text-white'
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

      {/* Split Workspace: Interactive Google Map + Verified Offices List */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1.15fr_1fr] gap-4 lg:overflow-hidden">
        {/* Interactive Map Panel */}
        <div className="shrink-0 lg:shrink h-[300px] sm:h-[340px] lg:h-full min-h-[300px] bg-white border border-[#DCE7DF] rounded-3xl overflow-hidden relative flex flex-col">
          <div className="flex-1 min-h-0 w-full relative">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{
                lat: DEFAULT_KERALA_CIVIC_LOCATION.lat,
                lng: DEFAULT_KERALA_CIVIC_LOCATION.lng,
              }}
              defaultZoom={13}
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              className="w-full h-full"
            >
              {/* User / Search Origin Marker */}
              <AdvancedMarker
                position={{ lat: location.lat, lng: location.lng }}
                title={location.label}
                zIndex={100}
              >
                <div className="w-5 h-5 rounded-full bg-[#2563EB] border-[3px] border-white shadow-md ring-4 ring-[#2563EB]/25" />
              </AdvancedMarker>

              {/* Verified Office Markers */}
              {offices.map((office) => (
                <GovOfficeMarker
                  key={office.id}
                  office={office}
                  isSelected={selectedOffice?.id === office.id}
                  isPoliceCategory={activeCategory === 'police' && !submittedCustomQuery}
                  onSelect={handleSelectOffice}
                  onClearSelection={() => setSelectedOffice(null)}
                  onRequestRoute={handleRequestRoute}
                />
              ))}

              {/* Modern Routes API Overlay */}
              <GovRouteLayer
                origin={routeTarget ? { lat: location.lat, lng: location.lng } : null}
                destination={routeTarget ? routeTarget.location : null}
                travelMode={travelMode}
                onRouteSummary={setRouteSummary}
                onRouteError={setRouteError}
                onLoadingChange={setRouteLoading}
              />
            </GoogleMap>
          </div>

          {/* Active Route Strip */}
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
                    {formatEta(routeSummary.durationMillis)} (
                    {travelMode === 'WALKING' ? 'Walking' : 'Driving'})
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setTravelMode((m) => (m === 'DRIVING' ? 'WALKING' : 'DRIVING'))
                  }
                  className="min-h-[34px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold"
                >
                  {travelMode === 'DRIVING' ? 'Walk' : 'Drive'}
                </button>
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

        {/* Verified Government Offices List */}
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
                  : `${offices.length} verified office${offices.length === 1 ? '' : 's'} found nearby`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleManualRefresh}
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
              <div className="py-12 flex flex-col items-center justify-center text-center gap-2.5 text-[#4B5F54]">
                <Loader2 className="w-6 h-6 animate-spin text-[#07203F]" aria-hidden="true" />
                <p className="text-sm font-medium">Finding verified offices near you...</p>
              </div>
            ) : searchError ? (
              <div className="p-4 rounded-2xl bg-[#FDF3F2] border border-[#F2C9C5] text-[#7D2218] text-xs sm:text-sm space-y-2">
                <p className="font-semibold">{searchError}</p>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="min-h-[38px] px-3 rounded-xl bg-[#7D2218] text-white text-xs font-semibold"
                >
                  Try Again
                </button>
              </div>
            ) : offices.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <Landmark className="w-8 h-8 text-[#8AA095] mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#0B1F3A]">
                  No verified listings matched right here
                </p>
                <p className="text-xs text-[#54685D] max-w-xs mx-auto leading-relaxed">
                  Try turning off &ldquo;Open Now&rdquo;, searching your nearest town/taluk above,
                  or asking KUTTAPPI for the official portal steps.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onAskKuttappi(
                      `${activeCategoryMeta.malayalam} (${activeCategoryMeta.label}) വഴി ലഭിക്കുന്ന പ്രധാന സേവനങ്ങളും ഓൺലൈൻ പോർട്ടലും ഏതൊക്കെയാണ്?`
                    )
                  }
                  className="mt-2 min-h-[38px] px-3.5 rounded-xl bg-[#07203F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ask KUTTAPPI about {activeCategoryMeta.label}</span>
                </button>
              </div>
            ) : (
              offices.map((office) => {
                const isSelected = selectedOffice?.id === office.id;
                const phone = office.nationalPhoneNumber || office.internationalPhoneNumber;
                const safeWebsite = sanitizeHttpUrl(office.websiteURI);
                const todayHours = getTodayHoursLine(office.weekdayDescriptions);
                const hasFullHours =
                  Array.isArray(office.weekdayDescriptions) &&
                  office.weekdayDescriptions.length > 1;
                const isHoursOpen = Boolean(expandedHoursIds[office.id]);

                return (
                  <article
                    key={office.id}
                    onClick={() => handleSelectOffice(office)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#F2F7FB] border-[#07203F] ring-1 ring-[#07203F]/20'
                        : 'bg-[#FAFDFB] border-[#E4EDE7] hover:border-[#BFD4C7]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#0B1F3A] leading-snug">
                          {office.displayName}
                        </h3>
                        <p className="text-xs text-[#4B5F54] mt-0.5 leading-snug">
                          {office.formattedAddress}
                        </p>
                      </div>
                      {typeof office.distanceKm === 'number' && (
                        <span className="text-xs font-semibold text-[#15803D] whitespace-nowrap tabular-nums shrink-0">
                          {office.distanceKm < 1
                            ? `${Math.round(office.distanceKm * 1000)} m`
                            : `${office.distanceKm.toFixed(1)} km`}
                        </span>
                      )}
                    </div>

                    {/* Verified Type + Working Hours */}
                    <div className="mt-2 space-y-1 text-xs text-[#475D78]">
                      {office.primaryTypeDisplayName && (
                        <p className="font-medium text-[#12241C]">{office.primaryTypeDisplayName}</p>
                      )}
                      {todayHours && (
                        <div className="flex items-start gap-1.5 text-[#375144]">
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
                                  toggleHoursExpanded(office.id);
                                }}
                                className="ml-2 text-[#07203F] font-semibold underline inline-flex items-center gap-0.5"
                              >
                                <span>{isHoursOpen ? 'Hide hours' : 'All hours'}</span>
                                {isHoursOpen ? (
                                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                )}
                              </button>
                            )}
                            {isHoursOpen && office.weekdayDescriptions && (
                              <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#4B5F54] bg-white border border-[#E4EDE7] rounded-xl p-2">
                                {office.weekdayDescriptions.map((line) => (
                                  <li key={line}>{line}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {phone && (
                      <p className="mt-1.5 text-xs font-semibold text-[#0B1F3A] tabular-nums">
                        Phone: {phone}
                      </p>
                    )}

                    {/* Action Row */}
                    <div
                      className="mt-3 flex flex-wrap items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {phone && (
                        <a
                          href={sanitizeTelHref(phone)}
                          className="min-h-[38px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Call</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRequestRoute(office)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Map Route</span>
                      </button>

                      <a
                        href={getExternalDirectionsUrl(office)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Directions</span>
                      </a>

                      {safeWebsite && (
                        <a
                          href={safeWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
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

          {/* Verification & Attribution Footer */}
          <div className="shrink-0 px-4 py-2.5 bg-[#F7FAF8] border-t border-[#E6EEE8] text-[11px] text-[#54685D] leading-snug space-y-1">
            <p>
              <strong>Verified Office Data:</strong> Live office locations, phones, and hours are
              powered by{' '}
              <a
                href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#0B1F3A]"
              >
                Google Maps Platform
              </a>
              . Always confirm official holidays or office timings before visiting.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Tab 2: Verified Official Government Portals & Tracking Directory (Kerala & India).
 */
function OfficialPortalsTab({
  onAskKuttappi,
}: {
  onAskKuttappi: (prompt: string) => void;
}) {
  const [scopeFilter, setScopeFilter] = useState<GovScopeFilter>('All');
  const [categoryFilter, setCategoryFilter] = useState<GovPortalCategoryId>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredPortals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return OFFICIAL_GOV_PORTALS.filter((portal) => {
      if (scopeFilter !== 'All' && portal.scope !== scopeFilter) return false;
      if (categoryFilter !== 'all' && portal.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        portal.name.toLowerCase().includes(q) ||
        portal.malayalamName.toLowerCase().includes(q) ||
        portal.domainLabel.toLowerCase().includes(q) ||
        portal.description.toLowerCase().includes(q)
      );
    });
  }, [scopeFilter, categoryFilter, searchTerm]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3.5 overflow-y-auto pr-0.5 pb-4">
      {/* Official Portal Honesty & Privacy Notice */}
      <div className="p-3.5 rounded-2xl bg-[#EEF5FB] border border-[#C6DAEE] text-[#0B1F3A] flex items-start gap-2.5 text-xs leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-[#07203F] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-bold">
            Official Government Portals Only · ഔദ്യോഗിക സർക്കാർ പോർട്ടലുകൾ
          </p>
          <p className="text-[#314A68]">
            Every link below opens an official Government of Kerala or Government of India portal
            directly. Applications, complaints, tracking, and fee payments happen strictly on those
            official portals — KUTTAPPI never collects Aadhaar numbers or sensitive documents and
            never claims an application or payment is submitted.
          </p>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="inline-flex items-center bg-white border border-[#DCE7DF] rounded-xl p-1 shrink-0 self-start">
          {(['All', 'Kerala', 'India'] as GovScopeFilter[]).map((scope) => (
            <button
              key={scope}
              type="button"
              onClick={() => setScopeFilter(scope)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                scopeFilter === scope
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A]'
              }`}
            >
              {scope === 'All' ? 'All (Kerala & India)' : scope}
            </button>
          ))}
        </div>

        <div className="flex-1 min-w-0 flex items-center bg-white border border-[#D4E2D9] focus-within:border-[#07203F] rounded-xl px-3 min-h-[42px]">
          <Search className="w-4 h-4 text-[#54685D] shrink-0 mr-2" aria-hidden="true" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter portals (e.g. e-District, K-SMART, Land Tax, Court, Parivahan, MLA)..."
            aria-label="Filter official government portals"
            className="flex-1 min-w-0 bg-transparent text-sm text-[#12241C] placeholder:text-[#667B70] focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="p-1 text-[#54685D] hover:text-[#12241C]"
              aria-label="Clear portal filter"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Portal Domain Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-0.5 px-0.5 shrink-0"
        role="tablist"
        aria-label="Official portal categories"
      >
        {GOV_PORTAL_CATEGORIES.map((cat) => {
          const isActive = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setCategoryFilter(cat.id)}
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
          <Globe className="w-8 h-8 text-[#8AA095] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0B1F3A]">No official portals matched</p>
          <p className="text-xs text-[#54685D]">
            Try clearing your search or switching to All (Kerala &amp; India).
          </p>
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
                    <span>Official {portal.scope} Portal</span>
                  </span>
                  <span className="font-mono text-[#475D78] truncate">{portal.domainLabel}</span>
                </div>

                <h3 className="text-sm sm:text-[15px] font-bold text-[#0B1F3A] leading-snug">
                  {portal.name}
                </h3>
                <p className="text-xs font-semibold text-[#15803D]">{portal.malayalamName}</p>
                <p className="text-xs text-[#4B5F54] leading-relaxed">{portal.description}</p>

                <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold">
                  {portal.supportsTracking && (
                    <span className="text-[#0B6E4F]">Status tracking available on portal</span>
                  )}
                  {portal.helpline && (
                    <a
                      href={sanitizeTelHref(portal.helpline)}
                      className="text-[#B91C1C] hover:underline inline-flex items-center gap-1 tabular-nums"
                    >
                      <Phone className="w-3 h-3" aria-hidden="true" />
                      <span>Helpline {portal.helpline}</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EDF3EF]">
                <a
                  href={portal.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Official Portal</span>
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

/**
 * Tab 3: Plain-Language Citizen Procedure Guides (General Guidance, Clearly Separated from Official Legal Advice).
 */
function ProcedureGuidesTab({
  onAskKuttappi,
}: {
  onAskKuttappi: (prompt: string) => void;
}) {
  const [scopeFilter, setScopeFilter] = useState<GovScopeFilter>('All');

  const filteredGuides = useMemo(
    () =>
      GOV_PROCEDURE_GUIDES.filter(
        (guide) => scopeFilter === 'All' || guide.scope === scopeFilter
      ),
    [scopeFilter]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3.5 overflow-y-auto pr-0.5 pb-4">
      {/* Clear Distinction: General Guidance vs Official Government Rules & Legal Advice */}
      <div className="p-3.5 rounded-2xl bg-[#FDF8EC] border border-[#EED7A1] text-[#5E3F07] flex items-start gap-2.5 text-xs leading-relaxed">
        <Info className="w-4 h-4 text-[#8B6111] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-bold text-[#4F3405]">
            General Citizen Guidance — Not Formal Legal Advice · പൊതു മാർഗ്ഗനിർദ്ദേശം മാത്രം
          </p>
          <p>
            These simple checklists help you prepare before visiting an office or official portal.
            Exact fees, eligibility rules, and deadlines can change — always verify final details on
            the official <span className="font-mono">.gov.in</span> portal. For legal disputes or
            court representation, consult a qualified advocate or call Free Legal Aid at{' '}
            <a href="tel:15100" className="font-bold underline text-[#4F3405]">
              15100
            </a>
            .
          </p>
        </div>
      </div>

      {/* Scope Filter */}
      <div className="inline-flex items-center bg-white border border-[#DCE7DF] rounded-xl p-1 self-start">
        {(['All', 'Kerala', 'India'] as GovScopeFilter[]).map((scope) => (
          <button
            key={scope}
            type="button"
            onClick={() => setScopeFilter(scope)}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
              scopeFilter === scope
                ? 'bg-[#07203F] text-white'
                : 'text-[#4B5F54] hover:text-[#0B1F3A]'
            }`}
          >
            {scope === 'All' ? 'All Guides' : `${scope} Guides`}
          </button>
        ))}
      </div>

      {/* Guides List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filteredGuides.map((guide) => (
          <article
            key={guide.id}
            className="bg-white border border-[#DCE7DF] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5"
          >
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="text-[#8B6111]">General Guidance · {guide.scope}</span>
                  <span className="font-mono text-[#475D78]">{guide.officialPortalName}</span>
                </div>
                <h3 className="mt-1 text-sm sm:text-base font-bold text-[#0B1F3A] leading-snug">
                  {guide.title}
                </h3>
                <p className="text-xs font-semibold text-[#15803D] mt-0.5">
                  {guide.malayalamTitle}
                </p>
              </div>

              <div className="bg-[#F7FAF8] border border-[#E6EEE8] rounded-xl p-3 space-y-1.5">
                <p className="text-xs font-bold text-[#0B1F3A] inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                  <span>Commonly Required Documents (verify on portal)</span>
                </p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-[#375144] leading-relaxed">
                  {guide.typicalDocuments.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#0B1F3A]">Simple Steps</p>
                <ol className="list-decimal pl-4 space-y-1 text-xs text-[#4B5F54] leading-relaxed">
                  {guide.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              <p className="text-[11px] text-[#314A68] bg-[#EEF5FB] rounded-xl px-3 py-2 leading-snug">
                <strong>Tracking:</strong> {guide.trackingNote}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EDF3EF]">
              <a
                href={guide.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open {guide.officialPortalName}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => onAskKuttappi(guide.askKuttappiPrompt)}
                className="min-h-[38px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explain in Malayalam</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function MapsKeyMissingFallback({
  onSwitchToPortals,
}: {
  onSwitchToPortals: () => void;
}) {
  return (
    <div className="flex-1 min-h-0 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#DCE7DF] rounded-3xl p-6 text-center space-y-3">
        <Landmark className="w-10 h-10 text-[#07203F] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-[#0B1F3A]">Live Office Map Requires Google Maps</h2>
        <p className="text-sm text-[#4B5F54] leading-relaxed">
          Nearby office search and directions need an active Google Maps API key. You can still use
          all verified Kerala &amp; India Official Portals, Tracking links, and Procedure Guides
          right now.
        </p>
        <div className="pt-2 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={onSwitchToPortals}
            className="min-h-[42px] px-4 rounded-xl bg-[#07203F] text-white text-xs font-semibold"
          >
            Open Official Portals
          </button>
        </div>
      </div>
    </div>
  );
}

function GovernmentServicesShell({
  onBackToVoice,
  onAskKuttappi,
  mapsReady,
}: GovernmentServicesPageProps & { mapsReady: boolean }) {
  const [activeTab, setActiveTab] = useState<GovTabId>('offices');
  const [location, setLocation] = useState<GovLocationPoint>(DEFAULT_KERALA_CIVIC_LOCATION);
  const [activeOfficeCategory, setActiveOfficeCategory] =
    useState<GovOfficeCategoryId>('police');

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F5F8F6] overflow-y-auto lg:overflow-hidden">
      {/* Verified Public Emergency & Legal Aid Helplines Strip */}
      <div className="shrink-0 bg-[#07203F] text-white border-b border-[#14345E] px-4 lg:px-6 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D8E5F4]">
            <ShieldAlert className="w-4 h-4 text-[#F87171] shrink-0" aria-hidden="true" />
            <span>Verified India &amp; Kerala Helplines:</span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {VERIFIED_PUBLIC_HELPLINES.map((helpline) => (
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
        {/* Page Header + Sub-Navigation Tabs */}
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
                Government, Legal &amp; Public Services
              </h1>
              <p className="text-xs text-[#475D78]">
                സർക്കാർ, നിയമ &amp; പൊതു സേവനങ്ങൾ · Kerala &amp; India
              </p>
            </div>
          </div>

          {/* 3-Tab Sub-Navigation */}
          <div
            role="tablist"
            aria-label="Government services sections"
            className="inline-flex items-center bg-white border border-[#DCE7DF] rounded-2xl p-1 gap-1 self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'offices'}
              onClick={() => setActiveTab('offices')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'offices'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A] hover:bg-[#F2F7F4]'
              }`}
            >
              <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nearby Offices</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'portals'}
              onClick={() => setActiveTab('portals')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'portals'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A] hover:bg-[#F2F7F4]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Official Portals</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'guides'}
              onClick={() => setActiveTab('guides')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeTab === 'guides'
                  ? 'bg-[#07203F] text-white'
                  : 'text-[#4B5F54] hover:text-[#0B1F3A] hover:bg-[#F2F7F4]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Guides</span>
            </button>
          </div>
        </div>

        {/* Active Section */}
        {activeTab === 'offices' ? (
          mapsReady ? (
            <GovOfficeLocatorTab
              location={location}
              onLocationChange={setLocation}
              activeCategory={activeOfficeCategory}
              onCategoryChange={setActiveOfficeCategory}
              onAskKuttappi={onAskKuttappi}
            />
          ) : (
            <MapsKeyMissingFallback onSwitchToPortals={() => setActiveTab('portals')} />
          )
        ) : activeTab === 'portals' ? (
          <OfficialPortalsTab onAskKuttappi={onAskKuttappi} />
        ) : (
          <ProcedureGuidesTab onAskKuttappi={onAskKuttappi} />
        )}
      </div>

      {/* Subtle Bottom Legal Distinction Footer on Guides/Portals */}
      {activeTab !== 'offices' && (
        <div className="shrink-0 bg-white border-t border-[#E1EAE4] px-4 lg:px-6 py-2 text-[11px] text-[#54685D] text-center">
          <span className="inline-flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-[#07203F]" aria-hidden="true" />
            <span>
              KUTTAPPI AI connects you to official Kerala &amp; India portals and explains general
              steps — always confirm official rules, fees, and legal advice directly with the
              relevant authority.
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

export function GovernmentServicesPage({
  onBackToVoice,
  onAskKuttappi,
}: GovernmentServicesPageProps) {
  if (!MAPS_API_KEY) {
    return (
      <GovernmentServicesShell
        onBackToVoice={onBackToVoice}
        onAskKuttappi={onAskKuttappi}
        mapsReady={false}
      />
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'marker', 'routes', 'geometry']}
      language="en"
      region="IN"
    >
      <GovernmentServicesShell
        onBackToVoice={onBackToVoice}
        onAskKuttappi={onAskKuttappi}
        mapsReady={true}
      />
    </APIProvider>
  );
}

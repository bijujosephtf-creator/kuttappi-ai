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
  Clock,
  Compass,
  ExternalLink,
  Globe,
  Hospital,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  Star,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  DEFAULT_KERALA_LOCATION,
  MEDICAL_CATEGORIES,
  type MedicalCategoryId,
  type MedicalFacility,
  type MedicalLocationPoint,
  type MedicalRouteSummary,
} from '../types/medical';

interface MedicalServicesPageProps {
  onBackToVoice: () => void;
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

function detect24Hours(weekdayDescriptions?: string[]): boolean {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return false;
  return weekdayDescriptions.some((line) => /open 24 hours/i.test(line));
}

function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '#';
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

function mapPlaceToFacility(
  place: google.maps.places.Place,
  origin: { lat: number; lng: number }
): MedicalFacility | null {
  const loc = place.location;
  if (!loc) return null;

  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const weekdayDescriptions = place.regularOpeningHours?.weekdayDescriptions ?? undefined;
  const is24Hours = detect24Hours(weekdayDescriptions);

  // Extract open status if available without making extra billing requests
  let isOpenNow: boolean | null = null;
  if (is24Hours) {
    isOpenNow = true;
  }

  return {
    id: place.id || `${lat.toFixed(5)},${lng.toFixed(5)}`,
    displayName: place.displayName || 'Medical Facility',
    formattedAddress: place.formattedAddress || 'Address available on Google Maps',
    location: { lat, lng },
    primaryTypeDisplayName: place.primaryTypeDisplayName || undefined,
    types: Array.isArray(place.types) ? place.types : [],
    businessStatus: place.businessStatus ? String(place.businessStatus) : undefined,
    googleMapsURI: place.googleMapsURI || undefined,
    nationalPhoneNumber: place.nationalPhoneNumber || undefined,
    internationalPhoneNumber: place.internationalPhoneNumber || undefined,
    websiteURI: place.websiteURI || undefined,
    rating: typeof place.rating === 'number' ? place.rating : undefined,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
    isOpenNow,
    is24Hours,
    weekdayDescriptions,
    distanceKm: haversineKm(origin, { lat, lng }),
  };
}

/**
 * Imperative PlaceAutocompleteElement wrapper (CF8 compliant) allowing users
 * to search any city, town, or locality without needing GPS permission.
 */
function AreaSearchAutocomplete({
  onSelectArea,
}: {
  onSelectArea: (point: MedicalLocationPoint) => void;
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
      aria-label="Search town or city for nearby hospitals"
    />
  );
}

/**
 * Anchored AdvancedMarker + InfoWindow for each verified medical facility.
 */
function FacilityMarker({
  facility,
  isSelected,
  isEmergencyMode,
  onSelect,
  onClearSelection,
  onRequestRoute,
}: {
  facility: MedicalFacility;
  isSelected: boolean;
  isEmergencyMode: boolean;
  onSelect: (facility: MedicalFacility) => void;
  onClearSelection: () => void;
  onRequestRoute: (facility: MedicalFacility) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const pinColor = isSelected
    ? '#DC2626'
    : isEmergencyMode || facility.is24Hours
      ? '#B91C1C'
      : '#07203F';
  const borderColor = isSelected ? '#7F1D1D' : '#FFFFFF';
  const phone = facility.nationalPhoneNumber || facility.internationalPhoneNumber;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={facility.location}
        title={facility.displayName}
        zIndex={isSelected ? 50 : 10}
        onClick={() => onSelect(facility)}
      >
        <Pin
          background={pinColor}
          borderColor={borderColor}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={onClearSelection}
        >
          <div className="text-[#12241C] space-y-1.5 py-0.5">
            <p className="text-sm font-bold leading-snug text-[#0B1F3A]">
              {facility.displayName}
            </p>
            <p className="text-xs text-[#4B5F54] leading-snug">
              {facility.formattedAddress}
            </p>
            {facility.is24Hours && (
              <p className="text-xs font-semibold text-[#15803D]">Open 24 hours</p>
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
                onClick={() => onRequestRoute(facility)}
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
 * Modern Routes API renderer using `Route.computeRoutes()` + `createPolylines()`.
 * Uses primitive dependency keys, `useRef` polyline storage, and latched error handling.
 */
function MedicalRouteLayer({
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
  onRouteSummary: (summary: MedicalRouteSummary | null) => void;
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
            'No road route found between these points. Try opening Google Maps navigation directly.'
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
        // Latch failed key so failed or rate-limited requests never auto-retry
        lastFetchedKeyRef.current = requestKey;
        callbacksRef.current.onLoadingChange(false);
        callbacksRef.current.onRouteSummary(null);
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        callbacksRef.current.onRouteError(
          quotaHit
            ? 'Map routing quota reached. You can still open directions directly in Google Maps.'
            : 'Unable to calculate the route right now. Use Google Maps Navigation below.'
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
 * Inner Map + Places API (New) controller running inside <APIProvider>.
 */
function MedicalServicesWorkspace({ onBackToVoice }: MedicalServicesPageProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');

  const [location, setLocation] = useState<MedicalLocationPoint>(DEFAULT_KERALA_LOCATION);
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<MedicalCategoryId>('emergency');
  const [customQueryInput, setCustomQueryInput] = useState('');
  const [submittedCustomQuery, setSubmittedCustomQuery] = useState('');
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [facilities, setFacilities] = useState<MedicalFacility[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedFacility, setSelectedFacility] = useState<MedicalFacility | null>(null);
  const [routeTarget, setRouteTarget] = useState<MedicalFacility | null>(null);
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<MedicalRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Deduplication refs for Places API (New) search calls
  const lastSearchKeyRef = useRef<string | null>(null);
  const inFlightSearchRef = useRef<{
    key: string;
    promise: Promise<MedicalFacility[]>;
  } | null>(null);

  const activeCategoryMeta = useMemo(
    () =>
      MEDICAL_CATEGORIES.find((item) => item.id === activeCategory) ?? MEDICAL_CATEGORIES[0],
    [activeCategory]
  );

  // Recenter map when user updates location (GPS or manual search)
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
        'Location services are not supported in this browser. Please search your town or city below.'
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
        setLocation({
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
            'Location permission was denied. You can allow location access in browser settings or search your town below.'
          );
        } else {
          setLocationError(
            'Could not detect your GPS location right now. Please search your town or city below.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  const handleClearGpsLocation = useCallback(() => {
    setRouteTarget(null);
    setRouteSummary(null);
    setSelectedFacility(null);
    setLocationError(null);
    setLocation(DEFAULT_KERALA_LOCATION);
  }, []);

  // Execute verified Places API (New) search using primitive dependency keys only
  const searchKey = `${locationLat.toFixed(4)},${locationLng.toFixed(4)}|${activeCategory}|${submittedCustomQuery}|${onlyOpenNow ? 'open' : 'all'}|${refreshNonce}`;

  useEffect(() => {
    if (!placesLib) return;
    if (lastSearchKeyRef.current === searchKey) return;

    let cancelled = false;
    const origin = { lat: locationLat, lng: locationLng };

    const runSearch = async (): Promise<MedicalFacility[]> => {
      const fields = [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'primaryTypeDisplayName',
        'types',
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
            radius: 15000,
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
          ? `${submittedCustomQuery} doctor hospital clinic`
          : activeCategoryMeta.searchQuery;

        const res = await placesLib.Place.searchByText({
          textQuery: queryText,
          fields,
          locationBias: {
            center: origin,
            radius: 18000,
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
        .map((place) => mapPlaceToFacility(place, origin))
        .filter((item): item is MedicalFacility => item !== null)
        .filter((item) => item.businessStatus !== 'CLOSED_PERMANENTLY');

      // Sort: prioritize 24-hour hospitals when in Emergency mode, otherwise nearest distance
      mapped.sort((a, b) => {
        if (activeCategoryMeta.isEmergencyPriority && !submittedCustomQuery) {
          const a24 = a.is24Hours ? 1 : 0;
          const b24 = b.is24Hours ? 1 : 0;
          if (a24 !== b24) return b24 - a24;
        }
        return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
      });

      return mapped;
    };

    let activePromise: Promise<MedicalFacility[]>;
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
        setFacilities(results);
        setSelectedFacility((prev) =>
          prev && results.some((r) => r.id === prev.id) ? prev : null
        );
        setRouteTarget(null);
        setRouteSummary(null);

        // Fit map bounds around origin + nearby results when available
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
        // Latch failed key so errors / 429 never auto-retry
        lastSearchKeyRef.current = searchKey;
        setSearching(false);
        setFacilities([]);
        const quotaHit = notifyQuotaExceededIfApplicable(err);
        setSearchError(
          quotaHit
            ? 'Google Maps quota reached for today. Please try again later or update the project billing account.'
            : 'Unable to load verified nearby hospitals right now. Please check your connection and tap Refresh.'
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

  const handleSelectCategory = (categoryId: MedicalCategoryId) => {
    setSubmittedCustomQuery('');
    setCustomQueryInput('');
    setSelectedFacility(null);
    setRouteTarget(null);
    setRouteSummary(null);
    setActiveCategory(categoryId);
  };

  const handleSubmitCustomSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = customQueryInput.trim();
    setSelectedFacility(null);
    setRouteTarget(null);
    setRouteSummary(null);
    setSubmittedCustomQuery(trimmed);
  };

  const handleSelectFacility = (facility: MedicalFacility) => {
    setSelectedFacility(facility);
    if (map) {
      map.panTo(facility.location);
      if ((map.getZoom() ?? 13) < 14) {
        map.setZoom(14);
      }
    }
  };

  const handleRequestRoute = (facility: MedicalFacility) => {
    setSelectedFacility(facility);
    setRouteTarget(facility);
  };

  const handleManualRefresh = () => {
    lastSearchKeyRef.current = null;
    setRefreshNonce((n) => n + 1);
  };

  const getExternalDirectionsUrl = (facility: MedicalFacility) => {
    const dest = `${facility.location.lat},${facility.location.lng}`;
    const orig = `${location.lat},${location.lng}`;
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
      orig
    )}&destination=${encodeURIComponent(dest)}&travelmode=${
      travelMode === 'WALKING' ? 'walking' : 'driving'
    }`;
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F5F8F6] overflow-y-auto lg:overflow-hidden">
      {/* Top Emergency & Safety Header */}
      <div className="shrink-0 bg-[#FEF2F2] border-b border-[#FECACA] px-4 lg:px-6 py-2.5">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle
              className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#7F1D1D] leading-snug">
                അടിയന്തര സാഹചര്യം? ഉടൻ 112 വിളിക്കൂ · Medical Emergency? Call 112 Immediately
              </p>
              <p className="text-[11px] sm:text-xs text-[#991B1B] leading-snug">
                For chest pain, severe breathing difficulty, stroke symptoms, or heavy bleeding,
                never wait — seek immediate emergency medical care.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="tel:112"
              className="min-h-[40px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Call 112</span>
            </a>
            <a
              href="tel:108"
              className="min-h-[40px] px-3 rounded-xl bg-white border border-[#FCA5A5] hover:bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ambulance 108</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="flex-1 min-h-0 max-w-6xl w-full mx-auto px-4 lg:px-6 py-4 flex flex-col gap-3.5 lg:overflow-hidden">
        {/* Page Header + Location Consent Controls */}
        <div className="shrink-0 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onBackToVoice}
                className="min-h-[40px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Talk</span>
              </button>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#0B1F3A] leading-tight">
                  Hospitals &amp; Medical Services
                </h1>
                <p className="text-xs text-[#475D78]">
                  ആശുപത്രികളും വിദഗ്ധ ഡോക്ടർമാരും · Verified nearby care
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRequestGpsLocation}
                disabled={locatingGps}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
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
                  onClick={handleClearGpsLocation}
                  className="min-h-[40px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#F2F7F4] text-[#4B5F54] text-xs font-semibold inline-flex items-center gap-1"
                  title="Clear current location from this session"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Search Row: Area Picker + Custom Specialist Search + Open Now */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2.5 items-center">
            <div className="min-w-0">
              <AreaSearchAutocomplete
                onSelectArea={(point) => {
                  setLocationError(null);
                  setRouteTarget(null);
                  setRouteSummary(null);
                  setLocation(point);
                }}
              />
            </div>

            <form onSubmit={handleSubmitCustomSearch} className="flex items-center gap-1.5">
              <div className="flex-1 min-w-0 flex items-center bg-white border border-[#D4E2D9] focus-within:border-[#07203F] rounded-xl px-3 min-h-[44px]">
                <Stethoscope
                  className="w-4 h-4 text-[#54685D] shrink-0 mr-2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={customQueryInput}
                  onChange={(e) => setCustomQueryInput(e.target.value)}
                  placeholder="Other specialist (e.g. Urologist, Oncologist, Lab)..."
                  aria-label="Search other medical specialists or clinics"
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
                    aria-label="Clear specialist search"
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

          {/* Privacy & Active Location Line */}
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

          {/* Specialty & Emergency Filter Bar */}
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
            role="tablist"
            aria-label="Medical specialties and hospital types"
          >
            {MEDICAL_CATEGORIES.map((category) => {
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
                      ? category.isEmergencyPriority
                        ? 'bg-[#DC2626] border-[#DC2626] text-white'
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

        {/* Split Workspace: Interactive Google Map + Verified Results List */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[1.15fr_1fr] gap-4 lg:overflow-hidden">
          {/* Interactive Map Panel (CF2: explicit height on mobile & desktop) */}
          <div className="shrink-0 lg:shrink h-[300px] sm:h-[340px] lg:h-full min-h-[300px] bg-white border border-[#DCE7DF] rounded-3xl overflow-hidden relative flex flex-col">
            <div className="flex-1 min-h-0 w-full relative">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={{ lat: DEFAULT_KERALA_LOCATION.lat, lng: DEFAULT_KERALA_LOCATION.lng }}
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

                {/* Verified Nearby Medical Facility Markers */}
                {facilities.map((facility) => (
                  <FacilityMarker
                    key={facility.id}
                    facility={facility}
                    isSelected={selectedFacility?.id === facility.id}
                    isEmergencyMode={Boolean(activeCategoryMeta.isEmergencyPriority)}
                    onSelect={handleSelectFacility}
                    onClearSelection={() => setSelectedFacility(null)}
                    onRequestRoute={handleRequestRoute}
                  />
                ))}

                {/* Modern Routes API Overlay */}
                <MedicalRouteLayer
                  origin={routeTarget ? { lat: location.lat, lng: location.lng } : null}
                  destination={routeTarget ? routeTarget.location : null}
                  travelMode={travelMode}
                  onRouteSummary={setRouteSummary}
                  onRouteError={setRouteError}
                  onLoadingChange={setRouteLoading}
                />
              </GoogleMap>
            </div>

            {/* Active Route Summary Strip */}
            {routeTarget && (
              <div className="shrink-0 bg-[#07203F] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    Route to {routeTarget.displayName}
                  </p>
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
                    {travelMode === 'DRIVING' ? 'Switch to Walk' : 'Switch to Drive'}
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

          {/* Verified Hospital & Specialist Results List */}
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
                    : `${facilities.length} verified place${facilities.length === 1 ? '' : 's'} found nearby`}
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
                  <Loader2 className="w-6 h-6 animate-spin text-[#16A34A]" aria-hidden="true" />
                  <p className="text-sm font-medium">Finding verified medical services nearby...</p>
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
              ) : facilities.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2">
                  <Hospital className="w-8 h-8 text-[#8AA095] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#0B1F3A]">
                    No verified listings matched right here
                  </p>
                  <p className="text-xs text-[#54685D] max-w-xs mx-auto leading-relaxed">
                    Try turning off &ldquo;Open Now&rdquo;, choosing Hospitals, or searching a nearby
                    town above. KUTTAPPI only shows verified real-world listings.
                  </p>
                </div>
              ) : (
                facilities.map((facility) => {
                  const isSelected = selectedFacility?.id === facility.id;
                  const phone =
                    facility.nationalPhoneNumber || facility.internationalPhoneNumber;
                  return (
                    <article
                      key={facility.id}
                      onClick={() => handleSelectFacility(facility)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#F2F8F4] border-[#16A34A] ring-1 ring-[#16A34A]/30'
                          : 'bg-[#FAFDFB] border-[#E4EDE7] hover:border-[#BFD4C7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0B1F3A] leading-snug">
                            {facility.displayName}
                          </h3>
                          <p className="text-xs text-[#4B5F54] mt-0.5 leading-snug">
                            {facility.formattedAddress}
                          </p>
                        </div>
                        {typeof facility.distanceKm === 'number' && (
                          <span className="text-xs font-semibold text-[#15803D] whitespace-nowrap tabular-nums shrink-0">
                            {facility.distanceKm < 1
                              ? `${Math.round(facility.distanceKm * 1000)} m`
                              : `${facility.distanceKm.toFixed(1)} km`}
                          </span>
                        )}
                      </div>

                      {/* Verified Metadata Line */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475D78]">
                        {facility.primaryTypeDisplayName && (
                          <span className="font-medium text-[#12241C]">
                            {facility.primaryTypeDisplayName}
                          </span>
                        )}
                        {facility.is24Hours && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>24 Hours</span>
                          </span>
                        )}
                        {typeof facility.rating === 'number' && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Star
                              className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]"
                              aria-hidden="true"
                            />
                            <span className="font-semibold text-[#12241C]">
                              {facility.rating.toFixed(1)}
                            </span>
                            {typeof facility.userRatingCount === 'number' && (
                              <span>({facility.userRatingCount})</span>
                            )}
                          </span>
                        )}
                      </div>

                      {phone && (
                        <p className="mt-1.5 text-xs font-semibold text-[#0B1F3A] tabular-nums">
                          Phone: {phone}
                        </p>
                      )}

                      {/* Action Row: Call, Map Route, External Google Maps Navigation, Official Website */}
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
                          onClick={() => handleRequestRoute(facility)}
                          className="min-h-[38px] px-3 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <RouteIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Map Route</span>
                        </button>

                        <a
                          href={getExternalDirectionsUrl(facility)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Directions</span>
                        </a>

                        {facility.websiteURI && (
                          <a
                            href={facility.websiteURI}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE7DF] hover:bg-[#EEF6F1] text-[#0B1F3A] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Website / Appointments</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Honest Appointment & Data Verification Footer */}
            <div className="shrink-0 px-4 py-2.5 bg-[#F7FAF8] border-t border-[#E6EEE8] text-[11px] text-[#54685D] leading-snug space-y-1">
              <p>
                <strong>Appointments &amp; Availability:</strong> Call the hospital directly or use
                their official website to confirm doctor timings and bookings. KUTTAPPI never marks
                an appointment as booked unless officially confirmed.
              </p>
              <p>
                Live place and route data powered by{' '}
                <a
                  href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-[#0B1F3A]"
                >
                  Google Maps Platform
                </a>
                . For general informational navigation only — in emergencies always call 112.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MedicalServicesPage({ onBackToVoice }: MedicalServicesPageProps) {
  if (!MAPS_API_KEY) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-6 bg-[#F5F8F6]">
        <div className="max-w-md w-full bg-white border border-[#DCE7DF] rounded-3xl p-6 text-center space-y-3">
          <Hospital className="w-10 h-10 text-[#07203F] mx-auto" aria-hidden="true" />
          <h1 className="text-lg font-bold text-[#0B1F3A]">
            Google Maps Setup Required
          </h1>
          <p className="text-sm text-[#4B5F54] leading-relaxed">
            Real-time nearby hospital search and map directions require an active Google Maps API
            key. For any medical emergency in India, please call <strong>112</strong> immediately.
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <a
              href="tel:112"
              className="min-h-[44px] px-4 rounded-xl bg-[#DC2626] text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              <span>Call 112</span>
            </a>
            <button
              type="button"
              onClick={onBackToVoice}
              className="min-h-[44px] px-4 rounded-xl bg-[#07203F] text-white text-sm font-semibold"
            >
              Back to Talk
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'marker', 'routes', 'geometry']}
      language="en"
      region="IN"
    >
      <MedicalServicesWorkspace onBackToVoice={onBackToVoice} />
    </APIProvider>
  );
}

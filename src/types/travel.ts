export type TravelNearbyCategoryId =
  | 'train_station'
  | 'bus_station'
  | 'taxi_auto'
  | 'airport'
  | 'petrol_pump'
  | 'ev_charging'
  | 'restaurant'
  | 'hotel'
  | 'parking'
  | 'rest_stop';

export interface TravelNearbyCategoryOption {
  id: TravelNearbyCategoryId;
  label: string;
  malayalam: string;
  searchQuery: string;
  useNearbyTypes?: string[];
  pinColor: string;
}

export interface TravelLocationPoint {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'search' | 'default';
}

export interface TravelPlaceResult {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  primaryTypeDisplayName?: string;
  businessStatus?: string;
  googleMapsURI?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteURI?: string;
  rating?: number;
  userRatingCount?: number;
  weekdayDescriptions?: string[];
  distanceKm?: number;
}

export type TravelRouteMode = 'DRIVING' | 'TRANSIT' | 'WALKING';

export interface TravelRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  staticDurationMillis?: number | null;
  travelMode: TravelRouteMode;
  avoidTolls: boolean;
  description?: string;
  hasTolls: boolean;
  tollEstimatedText?: string | null;
  transitFareText?: string | null;
  warnings: string[];
}

export type TravelPortalCategoryId =
  | 'all'
  | 'railway'
  | 'bus'
  | 'flight'
  | 'taxi_auto'
  | 'road_toll';

export interface OfficialTravelPortal {
  id: string;
  category: Exclude<TravelPortalCategoryId, 'all'>;
  providerType: 'Official Government' | 'Authorized Booking' | 'Official Airport / Airline';
  name: string;
  malayalamName: string;
  domainLabel: string;
  officialUrl: string;
  description: string;
  capabilities: string[];
  helpline?: string;
  askKuttappiPrompt: string;
}

export interface TravelHelpline {
  number: string;
  label: string;
  malayalam: string;
  urgent?: boolean;
}

export type TravelLookupMode = 'railway' | 'bus' | 'flight' | 'trip_plan';

export interface TravelLookupCitation {
  title: string;
  url: string;
}

export interface TravelLookupResponse {
  mode: TravelLookupMode;
  language: 'ml' | 'en';
  summary: string;
  disclaimer: string;
  groundedWithSearch: boolean;
  citations: TravelLookupCitation[];
}

export const DEFAULT_KERALA_TRAVEL_LOCATION: TravelLocationPoint = {
  lat: 9.9312,
  lng: 76.2673,
  label: 'Kochi, Kerala (Default area)',
  source: 'default',
};

export const VERIFIED_TRAVEL_HELPLINES: TravelHelpline[] = [
  { number: '112', label: 'Emergency', malayalam: 'അടിയന്തര സഹായം', urgent: true },
  { number: '139', label: 'Railways & PNR', malayalam: 'റെയിൽവേ സഹായം' },
  { number: '1033', label: 'Highway Helpline', malayalam: 'ഹൈവേ സഹായം' },
  { number: '108', label: 'Ambulance', malayalam: 'ആംബുലൻസ്' },
];

export const TRAVEL_NEARBY_CATEGORIES: TravelNearbyCategoryOption[] = [
  {
    id: 'train_station',
    label: 'Railway Stations',
    malayalam: 'റെയിൽവേ സ്റ്റേഷൻ',
    searchQuery: 'railway station train station',
    useNearbyTypes: ['train_station'],
    pinColor: '#07203F',
  },
  {
    id: 'bus_station',
    label: 'Bus Stands / KSRTC',
    malayalam: 'ബസ് സ്റ്റാൻഡ് / KSRTC',
    searchQuery: 'KSRTC bus stand bus station',
    useNearbyTypes: ['bus_station'],
    pinColor: '#15803D',
  },
  {
    id: 'taxi_auto',
    label: 'Taxi & Auto Stands',
    malayalam: 'ടാക്സി & ഓട്ടോ സ്റ്റാൻഡ്',
    searchQuery: 'taxi stand auto rickshaw stand cab service',
    pinColor: '#B45309',
  },
  {
    id: 'airport',
    label: 'Airports',
    malayalam: 'വിമാനത്താവളം',
    searchQuery: 'airport international airport',
    useNearbyTypes: ['airport'],
    pinColor: '#1D4ED8',
  },
  {
    id: 'petrol_pump',
    label: 'Petrol & Fuel',
    malayalam: 'പെട്രോൾ പമ്പ്',
    searchQuery: 'petrol pump fuel station',
    useNearbyTypes: ['gas_station'],
    pinColor: '#B91C1C',
  },
  {
    id: 'ev_charging',
    label: 'EV Charging',
    malayalam: 'ഇ.വി ചാർജിംഗ്',
    searchQuery: 'EV charging station electric vehicle charger',
    useNearbyTypes: ['electric_vehicle_charging_station'],
    pinColor: '#047857',
  },
  {
    id: 'restaurant',
    label: 'Restaurants',
    malayalam: 'ഭക്ഷണശാലകൾ',
    searchQuery: 'restaurant family dining food',
    useNearbyTypes: ['restaurant'],
    pinColor: '#C2410C',
  },
  {
    id: 'hotel',
    label: 'Hotels & Stays',
    malayalam: 'ഹോട്ടലുകൾ & താമസം',
    searchQuery: 'hotel lodge resort stay',
    useNearbyTypes: ['lodging'],
    pinColor: '#4338CA',
  },
  {
    id: 'parking',
    label: 'Parking',
    malayalam: 'പാർക്കിംഗ്',
    searchQuery: 'public parking car parking',
    useNearbyTypes: ['parking'],
    pinColor: '#334155',
  },
  {
    id: 'rest_stop',
    label: 'Rest Stops',
    malayalam: 'വിശ്രമ കേന്ദ്രം',
    searchQuery: 'highway rest stop travel plaza refreshment',
    useNearbyTypes: ['rest_stop'],
    pinColor: '#0F766E',
  },
];

export const TRAVEL_PORTAL_CATEGORIES: Array<{
  id: TravelPortalCategoryId;
  label: string;
  malayalam: string;
}> = [
  { id: 'all', label: 'All Transport', malayalam: 'എല്ലാ യാത്രാ സേവനങ്ങളും' },
  { id: 'railway', label: 'Railway', malayalam: 'റെയിൽവേ & ട്രെയിൻ' },
  { id: 'bus', label: 'Bus & KSRTC', malayalam: 'ബസ് & KSRTC' },
  { id: 'flight', label: 'Flights & Airports', malayalam: 'വിമാന യാത്ര' },
  { id: 'taxi_auto', label: 'Taxi & Auto', malayalam: 'ടാക്സി & ഓട്ടോ' },
  { id: 'road_toll', label: 'Highways & Tolls', malayalam: 'റോഡ് & ടോൾ' },
];

export const OFFICIAL_TRAVEL_PORTALS: OfficialTravelPortal[] = [
  // RAILWAY
  {
    id: 'irctc-official',
    category: 'railway',
    providerType: 'Official Government',
    name: 'IRCTC — Official Indian Railways Ticket Booking',
    malayalamName: 'ഐ.ആർ.സി.ടി.സി (ഔദ്യോഗിക ട്രെയിൻ ബുക്കിംഗ്)',
    domainLabel: 'irctc.co.in',
    officialUrl: 'https://www.irctc.co.in/',
    description:
      'Official Indian Railways portal to check live train schedules, routes, seat availability, exact class-wise fares, and book confirmed tickets.',
    capabilities: ['Schedules & Routes', 'Live Seat Availability', 'Exact Fares', 'Official Booking'],
    helpline: '139',
    askKuttappiPrompt:
      'IRCTC വഴി ട്രെയിൻ ടിക്കറ്റ് ബുക്ക് ചെയ്യാനും സീറ്റ് ലഭ്യതയും നിരക്കും പരിശോധിക്കാനും ഉള്ള ഘട്ടങ്ങൾ മലയാളത്തിൽ ലളിതമായി പറഞ്ഞു തരൂ.',
  },
  {
    id: 'ntes-running-status',
    category: 'railway',
    providerType: 'Official Government',
    name: 'NTES — Live Train Running Status & Station Schedules',
    malayalamName: 'എൻ.ടി.ഇ.എസ് (ട്രെയിൻ ലൈവ് സ്റ്റാറ്റസ്)',
    domainLabel: 'enquiry.indianrail.gov.in',
    officialUrl: 'https://enquiry.indianrail.gov.in/',
    description:
      'National Train Enquiry System by Indian Railways for real-time train running status, platform numbers, station arrivals/departures, and diversions.',
    capabilities: ['Live Train Tracking', 'Station Timetables', 'Platform Info'],
    helpline: '139',
    askKuttappiPrompt:
      'NTES പോർട്ടൽ അല്ലെങ്കിൽ 139 വഴി എന്റെ ട്രെയിൻ ഇപ്പോൾ എവിടെ എത്തി എന്നും സ്റ്റേഷൻ സമയവും എങ്ങനെ പരിശോധിക്കാം?',
  },
  {
    id: 'indianrail-pnr',
    category: 'railway',
    providerType: 'Official Government',
    name: 'Indian Railways — Official PNR Status & Fare Enquiry',
    malayalamName: 'ഇന്ത്യൻ റെയിൽവേ PNR സ്റ്റാറ്റസ്',
    domainLabel: 'indianrail.gov.in',
    officialUrl: 'https://www.indianrail.gov.in/enquiry/PNR/PnrEnquiry.html',
    description:
      'Check verified 10-digit PNR confirmation status, coach/berth updates, and official train fare tables directly from Indian Railways.',
    capabilities: ['Official PNR Status', 'Fare Enquiry', 'Seat Chart Info'],
    helpline: '139',
    askKuttappiPrompt:
      'എന്റെ 10 അക്ക PNR നമ്പർ ഉപയോഗിച്ച് ട്രെയിൻ ടിക്കറ്റ് കൺഫേം ആയോ എന്ന് ഔദ്യോഗികമായി എങ്ങനെ പരിശോധിക്കാം?',
  },
  {
    id: 'railmadad-official',
    category: 'railway',
    providerType: 'Official Government',
    name: 'RailMadad — Official Railway Passenger Support',
    malayalamName: 'റെയിൽമദദ് (യാത്രക്കാരുടെ സഹായം)',
    domainLabel: 'railmadad.indianrailways.gov.in',
    officialUrl: 'https://railmadad.indianrailways.gov.in/',
    description:
      'Official Indian Railways portal for passenger complaints, medical/security help on trains, refund queries, and station facility support.',
    capabilities: ['On-Board Assistance', 'Track Grievances', 'Helpline 139'],
    helpline: '139',
    askKuttappiPrompt:
      'ട്രെയിൻ യാത്രയിൽ അടിയന്തര സഹായത്തിനോ പരാതി നൽകാനോ RailMadad അല്ലെങ്കിൽ 139 എങ്ങനെ ഉപയോഗിക്കാം?',
  },

  // BUS
  {
    id: 'ksrtc-online-booking',
    category: 'bus',
    providerType: 'Official Government',
    name: 'KSRTC Kerala — Official Online Bus Ticket Booking',
    malayalamName: 'കെ.എസ്.ആർ.ടി.സി ഓൺലൈൻ ടിക്കറ്റ് ബുക്കിംഗ്',
    domainLabel: 'online.keralartc.com',
    officialUrl: 'https://online.keralartc.com/',
    description:
      'Official Kerala State Road Transport Corporation & KSRTC SWIFT portal for live bus schedules, routes, seat maps, fares, and online ticket booking.',
    capabilities: ['KSRTC & SWIFT Routes', 'Live Seats & Fares', 'Official Ticket Booking'],
    askKuttappiPrompt:
      'KSRTC കേരളത്തിന്റെ ഔദ്യോഗിക വെബ്സൈറ്റ് വഴി ബസ് സമയവും സീറ്റും നോക്കി ടിക്കറ്റ് എങ്ങനെ ബുക്ക് ചെയ്യാം?',
  },
  {
    id: 'ksrtc-info-portal',
    category: 'bus',
    providerType: 'Official Government',
    name: 'KSRTC Kerala — Depots, Schedules & Services',
    malayalamName: 'കെ.എസ്.ആർ.ടി.സി ഡിപ്പോ & വിവരങ്ങൾ',
    domainLabel: 'keralartc.com',
    officialUrl: 'https://www.keralartc.com/',
    description:
      'Official KSRTC website for Kerala bus depot enquiries, inter-state services (Bengaluru, Mysuru, Chennai, Coimbatore), and budget tourism packages.',
    capabilities: ['Depot Directory', 'Inter-State Services', 'Official Notices'],
    askKuttappiPrompt:
      'കേരളത്തിലെ KSRTC അന്തർസംസ്ഥാന ബസ് സർവീസുകളെക്കുറിച്ചും ഡിപ്പോ അന്വേഷണങ്ങളെക്കുറിച്ചും പറഞ്ഞു തരൂ.',
  },
  {
    id: 'redbus-authorized',
    category: 'bus',
    providerType: 'Authorized Booking',
    name: 'redBus — Private & State Bus Schedules & Booking',
    malayalamName: 'റെഡ്ബസ് (സ്വകാര്യ & സ്റ്റേറ്റ് ബസ് ബുക്കിംഗ്)',
    domainLabel: 'redbus.in',
    officialUrl: 'https://www.redbus.in/',
    description:
      'Compare live private sleeper, AC Volvo, and state RTC bus timings, boarding points, live seat availability, and confirmed ticket booking across India.',
    capabilities: ['Private & RTC Buses', 'Live Seat Maps', 'Authorized Booking'],
    askKuttappiPrompt:
      'സ്വകാര്യ ബസുകളിലും KSRTC-യിലും ടിക്കറ്റ് ബുക്ക് ചെയ്യുമ്പോൾ ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങളും മികച്ച ഓപ്ഷനുകളും പറഞ്ഞു തരൂ.',
  },
  {
    id: 'abhibus-authorized',
    category: 'bus',
    providerType: 'Authorized Booking',
    name: 'AbhiBus — Bus Route Comparison & Booking',
    malayalamName: 'അഭിബസ് (ബസ് ടിക്കറ്റ് ബുക്കിംഗ്)',
    domainLabel: 'abhibus.com',
    officialUrl: 'https://www.abhibus.com/',
    description:
      'Authorized platform to compare routes, live bus schedules, fares, and book seats on private operators and state transport corporations.',
    capabilities: ['Route Comparison', 'Live Timings', 'Authorized Booking'],
    askKuttappiPrompt:
      'കേരളത്തിൽ നിന്ന് ബെംഗളൂരു അല്ലെങ്കിൽ ചെന്നൈയിലേക്ക് ബസ് യാത്ര പ്ലാൻ ചെയ്യാൻ സഹായിക്കാമോ?',
  },

  // FLIGHTS
  {
    id: 'google-flights',
    category: 'flight',
    providerType: 'Authorized Booking',
    name: 'Google Flights — Domestic & International Flight Search',
    malayalamName: 'ഗൂഗിൾ ഫ്ലൈറ്റ്സ് (വിമാന നിരക്ക് താരതമ്യം)',
    domainLabel: 'google.com/travel/flights',
    officialUrl: 'https://www.google.com/travel/flights',
    description:
      'Compare live flight schedules, routes, baggage rules, and real-time fares across domestic India and international airlines, with direct airline booking links.',
    capabilities: ['Live Flight Fares', 'Global Routes', 'Direct Airline Links'],
    askKuttappiPrompt:
      'കൊച്ചി, തിരുവനന്തപുരം, കോഴിക്കോട് അല്ലെങ്കിൽ കണ്ണൂർ വിമാനത്താവളങ്ങളിൽ നിന്നുള്ള വിമാന യാത്ര പ്ലാൻ ചെയ്യാനും കുറഞ്ഞ നിരക്കിൽ ടിക്കറ്റ് കണ്ടെത്താനും ഉള്ള ടിപ്പുകൾ പറഞ്ഞു തരൂ.',
  },
  {
    id: 'cial-kochi-airport',
    category: 'flight',
    providerType: 'Official Airport / Airline',
    name: 'CIAL — Cochin International Airport (COK)',
    malayalamName: 'കൊച്ചി അന്താരാഷ്ട്ര വിമാനത്താവളം (CIAL)',
    domainLabel: 'cial.aero',
    officialUrl: 'https://cial.aero/',
    description:
      'Official Cochin International Airport portal for live domestic & international flight arrivals/departures, terminal info, parking, and airport facilities.',
    capabilities: ['Live COK Flight Status', 'Terminal Info', 'Airport Services'],
    askKuttappiPrompt:
      'കൊച്ചി അന്താരാഷ്ട്ര വിമാനത്താവളത്തിൽ (CIAL) എത്തേണ്ട സമയവും ചെക്ക്-ഇൻ വിവരങ്ങളും പറഞ്ഞു തരൂ.',
  },
  {
    id: 'aai-airports-india',
    category: 'flight',
    providerType: 'Official Government',
    name: 'AAI — Airports Authority of India (Calicut, Trivandrum & More)',
    malayalamName: 'എയർപോർട്ട് അതോറിറ്റി ഓഫ് ഇന്ത്യ (AAI)',
    domainLabel: 'aai.aero',
    officialUrl: 'https://www.aai.aero/',
    description:
      'Official Airports Authority of India portal for airport guides, passenger services, and live information across Calicut (CCJ) and major Indian airports.',
    capabilities: ['Indian Airports Guide', 'Passenger Info', 'Official Notices'],
    askKuttappiPrompt:
      'കേരളത്തിലെ വിമാനത്താവളങ്ങളും (COK, TRV, CCJ, CNN) ആഭ്യന്തര/അന്താരാഷ്ട്ര യാത്രാ രേഖകളും പറഞ്ഞു തരൂ.',
  },
  {
    id: 'airsewa-gov',
    category: 'flight',
    providerType: 'Official Government',
    name: 'AirSewa — Ministry of Civil Aviation Flight & Passenger Portal',
    malayalamName: 'എയർസേവ (സിവിൽ ഏവിയേഷൻ മന്ത്രാലയം)',
    domainLabel: 'airsewa.gov.in',
    officialUrl: 'https://airsewa.gov.in/',
    description:
      'Official Government of India portal for verified flight schedules, airport facilities, passenger rights (delay/cancellation), and grievance redressal.',
    capabilities: ['Official Flight Schedules', 'Passenger Rights', 'Grievance Portal'],
    askKuttappiPrompt:
      'വിമാനം വൈകുകയോ റദ്ദാക്കുകയോ ചെയ്താൽ AirSewa വഴി യാത്രക്കാർക്കുള്ള അവകാശങ്ങളും പരാതി നൽകുന്ന രീതിയും പറഞ്ഞു തരൂ.',
  },
  {
    id: 'indigo-airline',
    category: 'flight',
    providerType: 'Official Airport / Airline',
    name: 'IndiGo — Official Airline Booking & Web Check-In',
    malayalamName: 'ഇൻഡിഗോ എയർലൈൻസ്',
    domainLabel: 'goindigo.in',
    officialUrl: 'https://www.goindigo.in/',
    description:
      'Direct airline booking, live flight status, baggage allowance check, and web check-in for domestic and international routes.',
    capabilities: ['Direct Booking', 'Live Flight Status', 'Web Check-In'],
    askKuttappiPrompt:
      'ഫ്ലൈറ്റ് വെബ് ചെക്ക്-ഇൻ ചെയ്യാനും ബാഗേജ് പരിധി പരിശോധിക്കാനും ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങൾ എന്തൊക്കെയാണ്?',
  },
  {
    id: 'airindia-airline',
    category: 'flight',
    providerType: 'Official Airport / Airline',
    name: 'Air India — Domestic & International Flights',
    malayalamName: 'എയർ ഇന്ത്യ',
    domainLabel: 'airindia.com',
    officialUrl: 'https://www.airindia.com/',
    description:
      'Official Air India portal for domestic and international schedules (Gulf, Europe, US, Asia), live fares, manage booking, and flight status.',
    capabilities: ['International & Domestic', 'Direct Booking', 'Flight Status'],
    askKuttappiPrompt:
      'അന്താരാഷ്ട്ര വിമാന യാത്രയ്ക്ക് പാസ്പോർട്ട്, വിസ, ബാഗേജ് എന്നിവ തയ്യാറാക്കാൻ ഒരു ചെക്ക്‌ലിസ്റ്റ് തരാമോ?',
  },

  // TAXI & AUTO
  {
    id: 'uber-india',
    category: 'taxi_auto',
    providerType: 'Authorized Booking',
    name: 'Uber — Authorized Cab, Auto & Intercity Booking',
    malayalamName: 'ഊബർ (ടാക്സി & ഓട്ടോ ബുക്കിംഗ്)',
    domainLabel: 'm.uber.com',
    officialUrl: 'https://m.uber.com/',
    description:
      'Check live nearby cab/auto availability, upfront fare quotes, and book rides across major Kerala and Indian cities.',
    capabilities: ['Live Upfront Fares', 'Cab & Auto Rides', 'Intercity Cabs'],
    askKuttappiPrompt:
      'കേരളത്തിൽ ഓട്ടോറിക്ഷയും ടാക്സിയും ബുക്ക് ചെയ്യുമ്പോൾ നിരക്കും സുരക്ഷയും എങ്ങനെ ഉറപ്പാക്കാം?',
  },
  {
    id: 'ola-cabs',
    category: 'taxi_auto',
    providerType: 'Authorized Booking',
    name: 'Ola — Cabs, Auto & Outstation Rentals',
    malayalamName: 'ഓല ക്യാബ്സ് & ഓട്ടോ',
    domainLabel: 'olacabs.com',
    officialUrl: 'https://www.olacabs.com/',
    description:
      'Authorized booking for city cabs, auto-rickshaws, hourly rentals, and outstation taxi trips with live provider pricing.',
    capabilities: ['City & Outstation', 'Live Fare Quotes', 'Auto & Cab Booking'],
    askKuttappiPrompt:
      'ഔട്ട്‌സ്റ്റേഷൻ ടാക്സി അല്ലെങ്കിൽ എയർപോർട്ട് ക്യാബ് ബുക്ക് ചെയ്യുമ്പോൾ ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങൾ പറഞ്ഞു തരൂ.',
  },
  {
    id: 'rapido-rides',
    category: 'taxi_auto',
    providerType: 'Authorized Booking',
    name: 'Rapido — Auto & Cab Rides',
    malayalamName: 'റാപ്പിഡോ (ഓട്ടോ & ക്യാബ്)',
    domainLabel: 'rapido.bike',
    officialUrl: 'https://www.rapido.bike/',
    description:
      'Quick local auto-rickshaw and cab rides with live provider availability and fare quotes in supported cities.',
    capabilities: ['Local Auto & Cab', 'Live Availability', 'Provider Fares'],
    askKuttappiPrompt:
      'ചെറിയ ദൂര യാത്രകൾക്ക് ഓട്ടോ, ടാക്സി, പൊതുഗതാഗതം എന്നിവയിൽ ഏതാണ് കൂടുതൽ ലാഭകരം?',
  },

  // ROAD & TOLL
  {
    id: 'nhai-tis-tolls',
    category: 'road_toll',
    providerType: 'Official Government',
    name: 'NHAI Toll Information System (TIS) — Official Toll Rates',
    malayalamName: 'എൻ.എച്ച്.എ.ഐ ടോൾ നിരക്ക് പോർട്ടൽ',
    domainLabel: 'tis.nhai.gov.in',
    officialUrl: 'https://tis.nhai.gov.in/',
    description:
      'Official National Highways Authority of India portal to verify exact toll plaza locations, car/bus/truck FASTag toll fees, and highway facilities.',
    capabilities: ['Verified Toll Plazas', 'Exact FASTag Fees', 'Official NHAI Data'],
    helpline: '1033',
    askKuttappiPrompt:
      'കേരളത്തിലെ ദേശീയപാതകളിലെ ടോൾ പ്ലാസകളെയും FASTag നിയമങ്ങളെയും കുറിച്ച് ലളിതമായി പറഞ്ഞു തരൂ.',
  },
  {
    id: 'nhai-highway-portal',
    category: 'road_toll',
    providerType: 'Official Government',
    name: 'NHAI — National Highways & 1033 Emergency Assistance',
    malayalamName: 'ദേശീയപാത അതോറിറ്റി (NHAI · 1033)',
    domainLabel: 'nhai.gov.in',
    officialUrl: 'https://nhai.gov.in/',
    description:
      'Official NHAI portal for National Highway updates, FASTag guidance, and 24x7 highway emergency helpline 1033.',
    capabilities: ['Highway Updates', '24x7 Helpline 1033', 'FASTag Info'],
    helpline: '1033',
    askKuttappiPrompt:
      'ദീർഘദൂര കാർ യാത്രയ്ക്ക് മുമ്പ് ശ്രദ്ധിക്കേണ്ട സുരക്ഷാ കാര്യങ്ങളും FASTag, ഇന്ധനം എന്നിവയുടെ പ്ലാനിംഗും പറഞ്ഞു തരൂ.',
  },
];

export interface QuickTravelPreset {
  id: string;
  label: string;
  origin: TravelLocationPoint;
  destination: TravelLocationPoint;
}

export const QUICK_TRAVEL_PRESETS: QuickTravelPreset[] = [
  {
    id: 'kochi-tvm',
    label: 'Kochi → Thiruvananthapuram',
    origin: { lat: 9.9312, lng: 76.2673, label: 'Kochi, Kerala', source: 'search' },
    destination: { lat: 8.5241, lng: 76.9366, label: 'Thiruvananthapuram, Kerala', source: 'search' },
  },
  {
    id: 'kochi-munnar',
    label: 'Kochi → Munnar',
    origin: { lat: 9.9312, lng: 76.2673, label: 'Kochi, Kerala', source: 'search' },
    destination: { lat: 10.0889, lng: 77.0595, label: 'Munnar, Kerala', source: 'search' },
  },
  {
    id: 'kochi-cial',
    label: 'Kochi → Cochin Airport (COK)',
    origin: { lat: 9.9312, lng: 76.2673, label: 'Kochi, Kerala', source: 'search' },
    destination: { lat: 10.152, lng: 76.4019, label: 'Cochin International Airport (COK)', source: 'search' },
  },
  {
    id: 'kochi-blr',
    label: 'Kochi → Bengaluru',
    origin: { lat: 9.9312, lng: 76.2673, label: 'Kochi, Kerala', source: 'search' },
    destination: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, Karnataka', source: 'search' },
  },
];

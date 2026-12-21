export type MedicalCategoryId =
  | 'emergency'
  | 'hospitals'
  | 'clinics'
  | 'cardiologist'
  | 'orthopaedic'
  | 'neurologist'
  | 'general_physician'
  | 'paediatrician'
  | 'gynaecologist'
  | 'dermatologist'
  | 'ent'
  | 'ophthalmologist'
  | 'dentist';

export interface MedicalCategoryOption {
  id: MedicalCategoryId;
  label: string;
  malayalam: string;
  searchQuery: string;
  useNearbyTypes?: string[];
  isEmergencyPriority?: boolean;
}

export interface MedicalLocationPoint {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'search' | 'default';
}

export interface MedicalFacility {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  primaryTypeDisplayName?: string;
  types: string[];
  businessStatus?: string;
  googleMapsURI?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteURI?: string;
  rating?: number;
  userRatingCount?: number;
  isOpenNow?: boolean | null;
  is24Hours?: boolean;
  weekdayDescriptions?: string[];
  distanceKm?: number;
}

export interface MedicalRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  travelMode: 'DRIVING' | 'WALKING';
}

export const MEDICAL_CATEGORIES: MedicalCategoryOption[] = [
  {
    id: 'emergency',
    label: '24/7 Emergency',
    malayalam: 'അടിയന്തര ചികിത്സ',
    searchQuery: '24 hour emergency hospital casualty',
    isEmergencyPriority: true,
  },
  {
    id: 'hospitals',
    label: 'Hospitals',
    malayalam: 'ആശുപത്രികൾ',
    searchQuery: 'hospital',
    useNearbyTypes: ['hospital'],
  },
  {
    id: 'clinics',
    label: 'Clinics',
    malayalam: 'ക്ലിനിക്കുകൾ',
    searchQuery: 'medical clinic health centre',
    useNearbyTypes: ['medical_clinic', 'doctor'],
  },
  {
    id: 'cardiologist',
    label: 'Cardiologist',
    malayalam: 'ഹൃദ്രോഗം (Heart)',
    searchQuery: 'cardiologist heart specialist hospital clinic',
  },
  {
    id: 'orthopaedic',
    label: 'Orthopaedic',
    malayalam: 'അസ്ഥിരോഗം (Bone)',
    searchQuery: 'orthopaedic doctor bone and joint hospital clinic',
  },
  {
    id: 'neurologist',
    label: 'Neurologist',
    malayalam: 'നാഡീരോഗം (Neuro)',
    searchQuery: 'neurologist neurology hospital clinic',
  },
  {
    id: 'general_physician',
    label: 'General Physician',
    malayalam: 'ജനറൽ ഫിസിഷ്യൻ',
    searchQuery: 'general physician internal medicine doctor clinic',
  },
  {
    id: 'paediatrician',
    label: 'Paediatrician',
    malayalam: 'ശിശുരോഗം (Child)',
    searchQuery: 'paediatrician child specialist hospital clinic',
  },
  {
    id: 'gynaecologist',
    label: 'Gynaecologist',
    malayalam: 'സ്ത്രീരോഗം',
    searchQuery: 'gynaecologist obstetrics maternity hospital clinic',
  },
  {
    id: 'dermatologist',
    label: 'Dermatologist',
    malayalam: 'ചർമ്മരോഗം (Skin)',
    searchQuery: 'dermatologist skin specialist clinic',
  },
  {
    id: 'ent',
    label: 'ENT Specialist',
    malayalam: 'ഇ.എൻ.ടി',
    searchQuery: 'ENT specialist ear nose throat hospital clinic',
  },
  {
    id: 'ophthalmologist',
    label: 'Eye Specialist',
    malayalam: 'നേത്രരോഗം',
    searchQuery: 'ophthalmologist eye hospital clinic',
  },
  {
    id: 'dentist',
    label: 'Dentist',
    malayalam: 'ദന്തരോഗം',
    searchQuery: 'dental clinic dentist',
    useNearbyTypes: ['dentist', 'dental_clinic'],
  },
];

// Default map focal point (Kochi, Kerala) used only until the user grants GPS or searches their area
export const DEFAULT_KERALA_LOCATION: MedicalLocationPoint = {
  lat: 9.9312,
  lng: 76.2673,
  label: 'Kochi, Kerala (Default area)',
  source: 'default',
};

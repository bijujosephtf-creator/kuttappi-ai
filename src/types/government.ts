export type GovOfficeCategoryId =
  | 'police'
  | 'court'
  | 'lawyer'
  | 'panchayat'
  | 'municipality'
  | 'village_office'
  | 'taluk_office'
  | 'rdo_office'
  | 'collectorate'
  | 'rto'
  | 'akshaya';

export interface GovOfficeCategoryOption {
  id: GovOfficeCategoryId;
  label: string;
  malayalam: string;
  searchQuery: string;
  useNearbyTypes?: string[];
}

export interface GovLocationPoint {
  lat: number;
  lng: number;
  label: string;
  source: 'gps' | 'search' | 'default';
}

export interface GovOfficeResult {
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
  weekdayDescriptions?: string[];
  distanceKm?: number;
}

export interface GovRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  travelMode: 'DRIVING' | 'WALKING';
}

export type GovPortalCategoryId =
  | 'all'
  | 'police_emergency'
  | 'courts_legal'
  | 'local_bodies'
  | 'revenue_land'
  | 'rto_mvd'
  | 'ministers_depts'
  | 'certificates_welfare'
  | 'grievance_tracking';

export interface OfficialGovPortal {
  id: string;
  category: Exclude<GovPortalCategoryId, 'all'>;
  scope: 'Kerala' | 'India';
  name: string;
  malayalamName: string;
  domainLabel: string;
  officialUrl: string;
  description: string;
  supportsTracking?: boolean;
  helpline?: string;
  askKuttappiPrompt: string;
}

export interface GovProcedureGuide {
  id: string;
  category: Exclude<GovPortalCategoryId, 'all'>;
  scope: 'Kerala' | 'India';
  title: string;
  malayalamTitle: string;
  officialPortalName: string;
  officialPortalUrl: string;
  typicalDocuments: string[];
  steps: string[];
  trackingNote: string;
  askKuttappiPrompt: string;
}

export interface GovHelpline {
  number: string;
  label: string;
  malayalam: string;
  urgent?: boolean;
}

export const DEFAULT_KERALA_CIVIC_LOCATION: GovLocationPoint = {
  lat: 9.9312,
  lng: 76.2673,
  label: 'Kochi, Kerala (Default area)',
  source: 'default',
};

export const VERIFIED_PUBLIC_HELPLINES: GovHelpline[] = [
  { number: '112', label: 'Emergency', malayalam: 'അടിയന്തര സഹായം', urgent: true },
  { number: '1930', label: 'Cyber Crime', malayalam: 'സൈബർ ക്രൈം' },
  { number: '181', label: 'Women Helpline', malayalam: 'വനിതാ സഹായം' },
  { number: '1098', label: 'Childline', malayalam: 'ചൈൽഡ് ലൈൻ' },
  { number: '15100', label: 'Legal Aid', malayalam: 'സൗജന്യ നിയമസഹായം' },
];

export const GOV_OFFICE_CATEGORIES: GovOfficeCategoryOption[] = [
  {
    id: 'police',
    label: 'Police Station',
    malayalam: 'പോലീസ് സ്റ്റേഷൻ',
    searchQuery: 'police station',
    useNearbyTypes: ['police'],
  },
  {
    id: 'village_office',
    label: 'Village Office',
    malayalam: 'വില്ലേജ് ഓഫീസ്',
    searchQuery: 'village office revenue kerala',
  },
  {
    id: 'panchayat',
    label: 'Gram Panchayat',
    malayalam: 'ഗ്രാമപഞ്ചായത്ത്',
    searchQuery: 'grama panchayat office',
  },
  {
    id: 'municipality',
    label: 'Municipality / Corp',
    malayalam: 'മുനിസിപ്പാലിറ്റി / കോർപ്പറേഷൻ',
    searchQuery: 'municipality municipal corporation office',
  },
  {
    id: 'taluk_office',
    label: 'Taluk Office',
    malayalam: 'താലൂക്ക് ഓഫീസ്',
    searchQuery: 'taluk office tahsildar',
  },
  {
    id: 'rdo_office',
    label: 'RDO Office',
    malayalam: 'ആർ.ഡി.ഒ ഓഫീസ്',
    searchQuery: 'RDO office revenue divisional office',
  },
  {
    id: 'collectorate',
    label: 'Collectorate',
    malayalam: 'കളക്ടറേറ്റ്',
    searchQuery: 'district collectorate civil station',
  },
  {
    id: 'rto',
    label: 'RTO / MVD',
    malayalam: 'ആർ.ടി.ഒ / എം.വി.ഡി',
    searchQuery: 'RTO sub RTO motor vehicles department office',
  },
  {
    id: 'court',
    label: 'Courts & Legal Aid',
    malayalam: 'കോടതി / ലീഗൽ സർവീസ്',
    searchQuery: 'court district court magistrate court legal services authority',
    useNearbyTypes: ['courthouse'],
  },
  {
    id: 'lawyer',
    label: 'Lawyers / Advocates',
    malayalam: 'അഭിഭാഷകർ',
    searchQuery: 'advocate lawyer legal office',
    useNearbyTypes: ['lawyer'],
  },
  {
    id: 'akshaya',
    label: 'Akshaya / e-Seva',
    malayalam: 'അക്ഷയ കേന്ദ്രം',
    searchQuery: 'akshaya centre common service centre',
  },
];

export const GOV_PORTAL_CATEGORIES: Array<{
  id: GovPortalCategoryId;
  label: string;
  malayalam: string;
}> = [
  { id: 'all', label: 'All Portals', malayalam: 'എല്ലാ സേവനങ്ങളും' },
  { id: 'police_emergency', label: 'Police & Safety', malayalam: 'പോലീസ് & സുരക്ഷ' },
  { id: 'courts_legal', label: 'Courts & Legal', malayalam: 'കോടതി & നിയമം' },
  { id: 'local_bodies', label: 'Local Bodies', malayalam: 'പഞ്ചായത്ത് & നഗരസഭ' },
  { id: 'revenue_land', label: 'Revenue & Land', malayalam: 'റവന്യൂ & ഭൂമി' },
  { id: 'rto_mvd', label: 'RTO & MVD', malayalam: 'ആർ.ടി.ഒ & വാഹനങ്ങൾ' },
  { id: 'ministers_depts', label: 'Depts & Ministers', malayalam: 'വകുപ്പുകൾ & മന്ത്രിമാർ' },
  { id: 'certificates_welfare', label: 'Certificates & Welfare', malayalam: 'സർട്ടിഫിക്കറ്റുകൾ' },
  { id: 'grievance_tracking', label: 'Grievances', malayalam: 'പരാതി പരിഹാരം' },
];

export const OFFICIAL_GOV_PORTALS: OfficialGovPortal[] = [
  {
    id: 'edistrict-kerala',
    category: 'certificates_welfare',
    scope: 'Kerala',
    name: 'e-District Kerala',
    malayalamName: 'ഇ-ഡിസ്ട്രിക്റ്റ് കേരളം',
    domainLabel: 'edistrict.kerala.gov.in',
    officialUrl: 'https://edistrict.kerala.gov.in',
    description:
      'Apply and track official Income, Caste, Nativity, Possession, Residence, and other Revenue/Village certificates.',
    supportsTracking: true,
    askKuttappiPrompt:
      'ഇ-ഡിസ്ട്രിക്റ്റ് കേരളം വഴി സർട്ടിഫിക്കറ്റുകൾ (Income/Nativity/Caste) എങ്ങനെ അപേക്ഷിക്കാം? വേണ്ട രേഖകളും ഘട്ടങ്ങളും ലളിതമായി പറഞ്ഞു തരൂ.',
  },
  {
    id: 'ksmart-lsgd',
    category: 'local_bodies',
    scope: 'Kerala',
    name: 'K-SMART (LSGD Kerala)',
    malayalamName: 'കെ-സ്മാർട്ട് (തദ്ദേശ സ്വയംഭരണം)',
    domainLabel: 'ksmart.lsgkerala.gov.in',
    officialUrl: 'https://ksmart.lsgkerala.gov.in',
    description:
      'Unified Kerala portal for Gram Panchayats, Municipalities & Corporations — Birth/Death/Marriage registration, property tax, and building permits.',
    supportsTracking: true,
    askKuttappiPrompt:
      'കെ-സ്മാർട്ട് (K-SMART) വഴി പഞ്ചായത്ത്/മുനിസിപ്പാലിറ്റി സേവനങ്ങൾ (ജനന/വിവാഹ സർട്ടിഫിക്കറ്റ്, കെട്ടിട നികുതി, പെർമിറ്റ്) എങ്ങനെ ഉപയോഗിക്കാം?',
  },
  {
    id: 'revenue-kerala',
    category: 'revenue_land',
    scope: 'Kerala',
    name: 'Kerala Revenue & Land Records (ReLIS)',
    malayalamName: 'കേരള റവന്യൂ വകുപ്പ് & ഭൂനികുതി',
    domainLabel: 'revenue.kerala.gov.in',
    officialUrl: 'https://revenue.kerala.gov.in',
    description:
      'Official Kerala Revenue Department services for online land tax payment, Pokkuvaravu (mutation), Thandaper, and Village/Taluk/RDO services.',
    supportsTracking: true,
    askKuttappiPrompt:
      'കേരള റവന്യൂ പോർട്ടൽ വഴി ഓൺലൈനായി ഭൂനികുതി (Land Tax) അടയ്ക്കാനും പോക്കുവരവ് (Pokkuvaravu) അപേക്ഷിക്കാനും ഉള്ള ഘട്ടങ്ങൾ പറഞ്ഞു തരൂ.',
  },
  {
    id: 'clr-kerala',
    category: 'revenue_land',
    scope: 'Kerala',
    name: 'Land Revenue Commissionerate Kerala',
    malayalamName: 'ലാൻഡ് റവന്യൂ കമ്മീഷണറേറ്റ്',
    domainLabel: 'clr.kerala.gov.in',
    officialUrl: 'https://clr.kerala.gov.in',
    description:
      'Official portal of the Commissionerate of Land Revenue covering District Collectorates, RDOs, Taluk Offices, and Village Offices.',
    askKuttappiPrompt:
      'വില്ലേജ് ഓഫീസ്, താലൂക്ക് ഓഫീസ്, ആർ.ഡി.ഒ ഓഫീസ്, കളക്ടറേറ്റ് എന്നിവ തമ്മിലുള്ള വ്യത്യാസവും ഓരോ ഓഫീസിൽ നിന്നും ലഭിക്കുന്ന സേവനങ്ങളും ലളിതമായി വിശദീകരിക്കൂ.',
  },
  {
    id: 'thuna-police',
    category: 'police_emergency',
    scope: 'Kerala',
    name: 'Kerala Police Citizen Portal (THUNA)',
    malayalamName: 'കേരള പോലീസ് തുണ പോർട്ടൽ',
    domainLabel: 'thuna.keralapolice.gov.in',
    officialUrl: 'https://thuna.keralapolice.gov.in',
    description:
      'Submit online petitions/complaints, check petition status, download FIR copies, and apply for Police Clearance Certificates (PCC).',
    supportsTracking: true,
    helpline: '112',
    askKuttappiPrompt:
      'കേരള പോലീസ് തുണ (THUNA) പോർട്ടൽ വഴി ഓൺലൈൻ പരാതി നൽകാനും സ്റ്റാറ്റസ് പരിശോധിക്കാനും എങ്ങനെ കഴിയും?',
  },
  {
    id: 'cybercrime-india',
    category: 'police_emergency',
    scope: 'India',
    name: 'National Cyber Crime Reporting Portal',
    malayalamName: 'ദേശീയ സൈബർ ക്രൈം പോർട്ടൽ',
    domainLabel: 'cybercrime.gov.in',
    officialUrl: 'https://www.cybercrime.gov.in',
    description:
      'Official Government of India portal to report online financial fraud, UPI scams, and cybercrime, and track complaint status.',
    supportsTracking: true,
    helpline: '1930',
    askKuttappiPrompt:
      'ഓൺലൈൻ സാമ്പത്തിക തട്ടിപ്പ് അല്ലെങ്കിൽ സൈബർ ക്രൈം നടന്നാൽ 1930-ലോ cybercrime.gov.in-ലോ ഉടൻ എങ്ങനെ പരാതി നൽകാം?',
  },
  {
    id: 'ecourts-services',
    category: 'courts_legal',
    scope: 'India',
    name: 'eCourts India — Case Status & Orders',
    malayalamName: 'ഇ-കോർട്ട്സ് കേസ് സ്റ്റാറ്റസ്',
    domainLabel: 'services.ecourts.gov.in',
    officialUrl: 'https://services.ecourts.gov.in',
    description:
      'Check verified court case status by CNR number, party name, or case number, view cause lists, and download court orders across Kerala & India.',
    supportsTracking: true,
    askKuttappiPrompt:
      'eCourts പോർട്ടലിൽ CNR നമ്പർ ഉപയോഗിച്ച് കോടതി കേസ് സ്റ്റാറ്റസും ഉത്തരവുകളും എങ്ങനെ പരിശോധിക്കാം?',
  },
  {
    id: 'highcourt-kerala',
    category: 'courts_legal',
    scope: 'Kerala',
    name: 'High Court of Kerala',
    malayalamName: 'കേരള ഹൈക്കോടതി',
    domainLabel: 'highcourt.kerala.gov.in',
    officialUrl: 'https://highcourt.kerala.gov.in',
    description:
      'Official High Court of Kerala portal for case status, daily cause lists, judgments, and district judiciary links.',
    supportsTracking: true,
    askKuttappiPrompt:
      'കേരള ഹൈക്കോടതി വെബ്സൈറ്റിൽ കേസ് വിവരങ്ങളും വിധിന്യായങ്ങളും എങ്ങനെ പരിശോധിക്കാം?',
  },
  {
    id: 'kelsa-legal-aid',
    category: 'courts_legal',
    scope: 'Kerala',
    name: 'KeLSA — Kerala State Legal Services Authority',
    malayalamName: 'കേരള സംസ്ഥാന നിയമ സേവന അതോറിറ്റി',
    domainLabel: 'kelsa.keralacourts.in',
    officialUrl: 'https://kelsa.keralacourts.in',
    description:
      'Official portal for free legal aid, Lok Adalat services, and District Legal Services Authorities (DLSA) in Kerala.',
    helpline: '15100',
    askKuttappiPrompt:
      'ആർക്കൊക്കെയാണ് KeLSA / NALSA വഴി സൗജന്യ നിയമസഹായം (Free Legal Aid) ലഭിക്കുന്നത്? എങ്ങനെ അപേക്ഷിക്കാം?',
  },
  {
    id: 'nalsa-india',
    category: 'courts_legal',
    scope: 'India',
    name: 'NALSA — National Legal Services Authority',
    malayalamName: 'ദേശീയ നിയമ സേവന അതോറിറ്റി',
    domainLabel: 'nalsa.gov.in',
    officialUrl: 'https://nalsa.gov.in',
    description:
      'National free legal aid application portal, legal awareness schemes, and 15100 national legal aid helpline.',
    supportsTracking: true,
    helpline: '15100',
    askKuttappiPrompt:
      'NALSA വഴി സൗജന്യ നിയമസഹായവും ലോക് അദാലത്ത് സേവനങ്ങളും എങ്ങനെ പ്രയോജനപ്പെടുത്താം?',
  },
  {
    id: 'parivahan-india',
    category: 'rto_mvd',
    scope: 'India',
    name: 'Parivahan Sewa (Vahan & Sarathi)',
    malayalamName: 'പരിവാഹൻ സേവ (ലൈസൻസ് & ആർ.സി)',
    domainLabel: 'parivahan.gov.in',
    officialUrl: 'https://parivahan.gov.in',
    description:
      'Official MoRTH portal for Driving Licence (Sarathi), Vehicle RC, ownership transfer, tax, fitness, permits, and e-Challan across Kerala & India.',
    supportsTracking: true,
    askKuttappiPrompt:
      'പരിവാഹൻ (Parivahan) പോർട്ടൽ വഴി ഡ്രൈവിംഗ് ലൈസൻസ് പുതുക്കാനും വാഹന RC സേവനങ്ങൾക്കും എങ്ങനെ അപേക്ഷിക്കാം?',
  },
  {
    id: 'mvd-kerala',
    category: 'rto_mvd',
    scope: 'Kerala',
    name: 'Motor Vehicles Department Kerala (MVD)',
    malayalamName: 'കേരള മോട്ടോർ വാഹന വകുപ്പ്',
    domainLabel: 'mvd.kerala.gov.in',
    officialUrl: 'https://mvd.kerala.gov.in',
    description:
      'Official Kerala MVD website for RTO/Sub-RTO office directories, road safety notices, permits, and transport rules.',
    askKuttappiPrompt:
      'കേരള എം.വി.ഡി (MVD) / ആർ.ടി.ഒ ഓഫീസുകളിൽ നിന്ന് ലഭിക്കുന്ന പ്രധാന സേവനങ്ങൾ എന്തൊക്കെയാണ്?',
  },
  {
    id: 'kerala-gov-portal',
    category: 'ministers_depts',
    scope: 'Kerala',
    name: 'Government of Kerala Official Portal',
    malayalamName: 'കേരള സർക്കാർ ഔദ്യോഗിക പോർട്ടൽ',
    domainLabel: 'kerala.gov.in',
    officialUrl: 'https://kerala.gov.in',
    description:
      'Official directory of Kerala Government departments, ministers, district portals, public services, and government orders.',
    askKuttappiPrompt:
      'കേരള സർക്കാരിന്റെ വിവിധ വകുപ്പുകളുടെയും മന്ത്രിമാരുടെയും ഔദ്യോഗിക ബന്ധപ്പെടൽ വിവരങ്ങൾ kerala.gov.in-ൽ എങ്ങനെ കണ്ടെത്താം?',
  },
  {
    id: 'niyamasabha-kerala',
    category: 'ministers_depts',
    scope: 'Kerala',
    name: 'Kerala Niyamasabha (MLAs & Ministers Directory)',
    malayalamName: 'കേരള നിയമസഭ (എം.എൽ.എ & മന്ത്രിമാർ)',
    domainLabel: 'niyamasabha.org',
    officialUrl: 'https://www.niyamasabha.org',
    description:
      'Official Kerala Legislative Assembly directory with verified contacts for MLAs, constituencies, and the Council of Ministers.',
    askKuttappiPrompt:
      'എന്റെ മണ്ഡലത്തിലെ എം.എൽ.എ-യുടെയും മന്ത്രിമാരുടെയും ഔദ്യോഗിക കോൺടാക്റ്റ് വിവരങ്ങൾ എങ്ങനെ കണ്ടെത്താം?',
  },
  {
    id: 'cmo-grievance',
    category: 'grievance_tracking',
    scope: 'Kerala',
    name: 'Chief Minister’s Grievance Portal (CMO Kerala)',
    malayalamName: 'മുഖ്യമന്ത്രിയുടെ പരാതി പരിഹാര പോർട്ടൽ',
    domainLabel: 'cmo.kerala.gov.in',
    officialUrl: 'https://cmo.kerala.gov.in',
    description:
      'Submit public grievances and CMDRF assistance requests to the Chief Minister of Kerala and track docket status online.',
    supportsTracking: true,
    askKuttappiPrompt:
      'മുഖ്യമന്ത്രിയുടെ പരാതി പരിഹാര പോർട്ടൽ (cmo.kerala.gov.in) വഴി പരാതി സമർപ്പിക്കാനും സ്റ്റാറ്റസ് ട്രാക്ക് ചെയ്യാനും എങ്ങനെ കഴിയും?',
  },
  {
    id: 'cpgrams-india',
    category: 'grievance_tracking',
    scope: 'India',
    name: 'CPGRAMS (Central Public Grievance Portal)',
    malayalamName: 'കേന്ദ്ര പൊതുപരാതി പരിഹാര പോർട്ടൽ',
    domainLabel: 'pgportal.gov.in',
    officialUrl: 'https://pgportal.gov.in',
    description:
      'Official Government of India portal to lodge and track grievances related to Central ministries, railways, banking, post, passport, and public services.',
    supportsTracking: true,
    askKuttappiPrompt:
      'CPGRAMS (pgportal.gov.in) വഴി കേന്ദ്ര സർക്കാർ സേവനങ്ങളെക്കുറിച്ച് എങ്ങനെ പരാതി നൽകാനും ട്രാക്ക് ചെയ്യാനും കഴിയും?',
  },
  {
    id: 'akshaya-kerala',
    category: 'certificates_welfare',
    scope: 'Kerala',
    name: 'Akshaya Kerala Citizen Services',
    malayalamName: 'അക്ഷയ കേരളം',
    domainLabel: 'akshaya.kerala.gov.in',
    officialUrl: 'https://akshaya.kerala.gov.in',
    description:
      'Official Akshaya portal for assisted e-Governance applications, certificates, Aadhaar updates, and welfare registrations across Kerala.',
    askKuttappiPrompt:
      'അക്ഷയ കേന്ദ്രം വഴി ലഭിക്കുന്ന പ്രധാന സർക്കാർ സേവനങ്ങൾ എന്തൊക്കെയാണ്?',
  },
  {
    id: 'myscheme-india',
    category: 'certificates_welfare',
    scope: 'India',
    name: 'myScheme — Government Welfare Schemes Finder',
    malayalamName: 'മൈ-സ്കീം (ക്ഷേമ പദ്ധതികൾ)',
    domainLabel: 'myscheme.gov.in',
    officialUrl: 'https://www.myscheme.gov.in',
    description:
      'Official Government of India platform to discover Central and State welfare schemes, scholarships, pensions, and eligibility criteria.',
    askKuttappiPrompt:
      'myScheme.gov.in വഴി എനിക്ക് അർഹതയുള്ള സർക്കാർ ക്ഷേമ പദ്ധതികളും സ്കോളർഷിപ്പുകളും എങ്ങനെ കണ്ടെത്താം?',
  },
  {
    id: 'digilocker-india',
    category: 'certificates_welfare',
    scope: 'India',
    name: 'DigiLocker — Official Digital Documents',
    malayalamName: 'ഡിജിലോക്കർ',
    domainLabel: 'digilocker.gov.in',
    officialUrl: 'https://www.digilocker.gov.in',
    description:
      'Access authentic government-issued certificates, Driving Licence, RC, SSLC/Plus Two marksheets, and Aadhaar digitally.',
    askKuttappiPrompt:
      'ഡിജിലോക്കറിൽ (DigiLocker) സർക്കാർ സർട്ടിഫിക്കറ്റുകളും ഡ്രൈവിംഗ് ലൈസൻസും സുരക്ഷിതമായി എങ്ങനെ സൂക്ഷിക്കാം?',
  },
];

export const GOV_PROCEDURE_GUIDES: GovProcedureGuide[] = [
  {
    id: 'guide-edistrict-certs',
    category: 'certificates_welfare',
    scope: 'Kerala',
    title: 'Income, Caste, Nativity & Residence Certificates',
    malayalamTitle: 'വരുമാന, ജാതി, നേറ്റിവിറ്റി സർട്ടിഫിക്കറ്റുകൾ (e-District)',
    officialPortalName: 'edistrict.kerala.gov.in',
    officialPortalUrl: 'https://edistrict.kerala.gov.in',
    typicalDocuments: [
      'Aadhaar Card or Government Photo ID',
      'Ration Card / Address Proof',
      'Supporting proof depending on certificate (e.g. SSLC book for Caste/Nativity, salary or income declaration for Income)',
    ],
    steps: [
      'Visit edistrict.kerala.gov.in directly or visit your nearest Akshaya Centre.',
      'Register/sign in as a Citizen and create or select your One-Time Registration profile.',
      'Choose the required certificate, fill in verified details, and upload clear supporting documents.',
      'Pay only the official fee shown on the e-District portal and save your Application Number.',
    ],
    trackingNote:
      'Track verification status anytime using your Application Number on edistrict.kerala.gov.in.',
    askKuttappiPrompt:
      'കേരളത്തിൽ വരുമാന സർട്ടിഫിക്കറ്റും നേറ്റിവിറ്റി സർട്ടിഫിക്കറ്റും ഇ-ഡിസ്ട്രിക്റ്റ് വഴി എടുക്കുന്നതിനുള്ള ലളിതമായ ഘട്ടങ്ങൾ പറഞ്ഞു തരൂ.',
  },
  {
    id: 'guide-ksmart-local',
    category: 'local_bodies',
    scope: 'Kerala',
    title: 'Birth/Death/Marriage Registration, Property Tax & Permits',
    malayalamTitle: 'പഞ്ചായത്ത് & നഗരസഭ സേവനങ്ങൾ (K-SMART)',
    officialPortalName: 'ksmart.lsgkerala.gov.in',
    officialPortalUrl: 'https://ksmart.lsgkerala.gov.in',
    typicalDocuments: [
      'Applicant Mobile Number & Aadhaar/ID for Citizen Login',
      'Hospital discharge/birth/death report or marriage proof (for civil registration)',
      'Building / property assessment number & land tax receipt (for tax or building permits)',
    ],
    steps: [
      'Open ksmart.lsgkerala.gov.in and log in with Citizen Login.',
      'Select your Gram Panchayat, Municipality, or Corporation service category.',
      'Submit the online form with required attachments and verify official fee details directly on K-SMART.',
      'Download the official acknowledgment receipt for status tracking.',
    ],
    trackingNote:
      'Track application progress and download signed digital certificates directly from your K-SMART dashboard.',
    askKuttappiPrompt:
      'കെ-സ്മാർട്ട് (K-SMART) വഴി വിവാഹ സർട്ടിഫിക്കറ്റും കെട്ടിട നികുതിയും ഓൺലൈനായി എങ്ങനെ ചെയ്യാം?',
  },
  {
    id: 'guide-revenue-land',
    category: 'revenue_land',
    scope: 'Kerala',
    title: 'Land Tax Payment & Pokkuvaravu (Mutation)',
    malayalamTitle: 'ഭൂനികുതി അടയ്ക്കലും പോക്കുവരവും (Revenue Kerala)',
    officialPortalName: 'revenue.kerala.gov.in',
    officialPortalUrl: 'https://revenue.kerala.gov.in',
    typicalDocuments: [
      'Previous Land Tax Receipt (Thandaper number, Survey / Block details)',
      'Registered Sale / Partition / Gift Deed (for Pokkuvaravu)',
      'Identity proof of the applicant',
    ],
    steps: [
      'Go to revenue.kerala.gov.in and sign in to the Revenue e-Services portal.',
      'Select your District, Taluk, and Village to look up your Thandaper account.',
      'Verify land details carefully before paying official land tax or applying for mutation.',
      'For complex corrections or RDO/Taluk matters, contact your nearest Village Office or Taluk Office.',
    ],
    trackingNote:
      'Download official digital land tax receipts and track mutation status inside revenue.kerala.gov.in.',
    askKuttappiPrompt:
      'ഓൺലൈനായി ഭൂനികുതി (Land Tax) അടയ്ക്കുന്നതും പോക്കുവരവ് (Mutation) പരിശോധിക്കുന്നതും എങ്ങനെയെന്ന് പറഞ്ഞു തരൂ.',
  },
  {
    id: 'guide-rto-parivahan',
    category: 'rto_mvd',
    scope: 'India',
    title: 'Driving Licence, RC Transfer & Vehicle Tax (RTO / MVD)',
    malayalamTitle: 'ഡ്രൈവിംഗ് ലൈസൻസ് & വാഹന ആർ.സി (Parivahan / MVD)',
    officialPortalName: 'parivahan.gov.in',
    officialPortalUrl: 'https://parivahan.gov.in',
    typicalDocuments: [
      'Aadhaar / Address & Age Proof',
      'Existing Driving Licence or Vehicle RC number',
      'Valid Insurance, PUC Certificate, and Medical Certificate (Form 1A where required)',
    ],
    steps: [
      'Open parivahan.gov.in and choose Driving Licence Related Services (Sarathi) or Vehicle Related Services (Vahan).',
      'Select Kerala (or your state) and pick the exact service needed.',
      'Complete Aadhaar/OTP verification, upload documents, and pay only the official fee shown on Parivahan.',
      'Book your RTO slot if physical verification or test is required.',
    ],
    trackingNote:
      'Check application approval and card dispatch status using your Application Number on parivahan.gov.in.',
    askKuttappiPrompt:
      'പരിവാഹൻ വഴി ഡ്രൈവിംഗ് ലൈസൻസ് പുതുക്കാനും വാഹനത്തിന്റെ ഉടമസ്ഥാവകാശം മാറ്റാനും എന്ത് രേഖകളാണ് വേണ്ടത്?',
  },
  {
    id: 'guide-police-cyber',
    category: 'police_emergency',
    scope: 'Kerala',
    title: 'Filing a Police Complaint or Cybercrime Report',
    malayalamTitle: 'പോലീസ് പരാതിയും സൈബർ തട്ടിപ്പ് റിപ്പോർട്ടിംഗും',
    officialPortalName: 'thuna.keralapolice.gov.in',
    officialPortalUrl: 'https://thuna.keralapolice.gov.in',
    typicalDocuments: [
      'Clear summary of incident with date, time, and location',
      'Transaction IDs, bank/UPI screenshots, phone numbers, or URLs (for cyber fraud)',
      'Government Photo ID of the complainant',
    ],
    steps: [
      'For any immediate danger or ongoing crime, call 112 right away.',
      'For online financial/UPI fraud, immediately dial 1930 and submit evidence on cybercrime.gov.in.',
      'For non-emergency petitions, lost documents, or PCC in Kerala, register on thuna.keralapolice.gov.in.',
      'Keep your official Petition / Acknowledgment Number safe for follow-up.',
    ],
    trackingNote:
      'Track petition updates on thuna.keralapolice.gov.in or cyber complaints on cybercrime.gov.in.',
    askKuttappiPrompt:
      'സൈബർ തട്ടിപ്പ് അല്ലെങ്കിൽ രേഖകൾ നഷ്ടപ്പെട്ടാൽ പോലീസിൽ ഓൺലൈനായി എങ്ങനെ പരാതി നൽകാം?',
  },
  {
    id: 'guide-courts-legal',
    category: 'courts_legal',
    scope: 'India',
    title: 'Checking Case Status & Applying for Free Legal Aid',
    malayalamTitle: 'കേസ് സ്റ്റാറ്റസും സൗജന്യ നിയമസഹായവും (eCourts / KeLSA)',
    officialPortalName: 'services.ecourts.gov.in',
    officialPortalUrl: 'https://services.ecourts.gov.in',
    typicalDocuments: [
      '16-digit CNR Number or Case Type / Year / Court Complex name',
      'Eligibility documents (income certificate / category proof) when applying for Free Legal Aid',
    ],
    steps: [
      'Visit services.ecourts.gov.in (or highcourt.kerala.gov.in for High Court cases) to view verified case status and hearing dates.',
      'If you cannot afford a lawyer, check Free Legal Aid eligibility via kelsa.keralacourts.in, nalsa.gov.in, or helpline 15100.',
      'For specific legal advice about your rights or dispute, consult a qualified advocate or your District Legal Services Authority (DLSA).',
    ],
    trackingNote:
      'Case hearing dates, orders, and legal aid applications can be tracked on eCourts and NALSA portals.',
    askKuttappiPrompt:
      'കോടതി കേസ് സ്റ്റാറ്റസ് പരിശോധിക്കുന്നതും സൗജന്യ നിയമസഹായത്തിന് അപേക്ഷിക്കുന്നതും എങ്ങനെയെന്ന് ലളിതമായി പറഞ്ഞു തരൂ.',
  },
  {
    id: 'guide-grievance',
    category: 'grievance_tracking',
    scope: 'Kerala',
    title: 'Submitting & Tracking Government Grievances',
    malayalamTitle: 'സർക്കാർ പരാതി സമർപ്പണവും ട്രാക്കിംഗും (CMO / CPGRAMS)',
    officialPortalName: 'cmo.kerala.gov.in',
    officialPortalUrl: 'https://cmo.kerala.gov.in',
    typicalDocuments: [
      'Clear written explanation of the issue and previous office reference number (if any)',
      'Copies of relevant applications or receipts (avoid sharing unnecessary sensitive data)',
    ],
    steps: [
      'For Kerala State departments or CMDRF requests, use cmo.kerala.gov.in.',
      'For Central Government departments (Post, Railways, Passport, Banks, etc.), use pgportal.gov.in (CPGRAMS).',
      'Submit factual details clearly and save the official Docket / Registration Number generated by the portal.',
    ],
    trackingNote:
      'Use your Docket / Registration Number on cmo.kerala.gov.in or pgportal.gov.in to check official action taken.',
    askKuttappiPrompt:
      'സർക്കാർ ഓഫീസുകളിലെ സേവന വൈകല്യങ്ങളെക്കുറിച്ച് CMO പോർട്ടലിലോ CPGRAMS-ലോ എങ്ങനെ പരാതി നൽകാം?',
  },
];

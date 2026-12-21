export type UtilityTabId = 'lookup' | 'electricity' | 'water' | 'offices';
export type UtilityLookupTopic =
  | 'general'
  | 'water'
  | 'electricity'
  | 'outage'
  | 'solar'
  | 'conservation';

export type UtilityOfficeCategoryId = 'kseb' | 'kwa' | 'akshaya';

export interface UtilityEmergencyContact {
  id: string;
  labelEn: string;
  labelMl: string;
  number: string;
  telHref: string;
  whatsappUrl?: string;
  descriptionMl: string;
  descriptionEn: string;
  tone: 'danger' | 'electricity' | 'water' | 'general';
}

export interface OfficialUtilityPortal {
  id: string;
  utility: 'water' | 'electricity';
  titleEn: string;
  titleMl: string;
  descriptionMl: string;
  descriptionEn: string;
  url: string;
  agency: string;
}

export interface UtilityGuide {
  id: string;
  utility: 'water' | 'electricity';
  titleMl: string;
  titleEn: string;
  summaryMl: string;
  summaryEn: string;
  stepsMl: string[];
  stepsEn: string[];
  officialUrl?: string;
  officialLabel?: string;
  helpline?: string;
  voicePrompt: string;
}

export interface ElectricalSafetyRule {
  id: string;
  titleMl: string;
  titleEn: string;
  detailMl: string;
  detailEn: string;
}

export interface UtilityOfficeCategory {
  id: UtilityOfficeCategoryId;
  labelMl: string;
  labelEn: string;
  textQuery: string;
  pinColor: string;
}

export interface UtilityOfficeResult {
  id: string;
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  distanceKm: number;
  phoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  openNow?: boolean;
  weekdayDescriptions?: string[];
  categoryId: UtilityOfficeCategoryId;
}

export interface UtilityLookupCitation {
  title: string;
  url: string;
}

export interface UtilityLookupResponse {
  topic: UtilityLookupTopic;
  language: 'ml' | 'en';
  summary: string;
  disclaimer: string;
  groundedWithSearch: boolean;
  citations: UtilityLookupCitation[];
}

export interface KsebBillEstimate {
  biMonthlyUnits: number;
  monthlyEquivalentUnits: number;
  isNonTelescopic: boolean;
  estimatedEnergyCharge: number;
  estimatedFixedCharge: number;
  estimatedDuty: number;
  estimatedTotal: number;
  tipMl: string;
  tipEn: string;
}

export const DEFAULT_KERALA_UTILITY_LOCATION = {
  lat: 9.9312,
  lng: 76.2673,
  label: 'Kochi, Kerala',
};

export const UTILITY_EMERGENCY_CONTACTS: UtilityEmergencyContact[] = [
  {
    id: 'kseb-1912',
    labelEn: 'KSEB 24×7 Power Emergency',
    labelMl: 'KSEB വൈദ്യുതി എമർജൻസി & പരാതി',
    number: '1912',
    telHref: 'tel:1912',
    descriptionMl: 'വൈദ്യുതി തടസ്സം, ലൈൻ പൊട്ടൽ, ഷോക്ക് അപകടം',
    descriptionEn: 'Power outages, fallen lines & electrical hazards',
    tone: 'electricity',
  },
  {
    id: 'kseb-whatsapp',
    labelEn: 'KSEB Official WhatsApp',
    labelMl: 'KSEB വാട്സാപ്പ് പരാതി',
    number: '9496001912',
    telHref: 'tel:+919496001912',
    whatsappUrl: 'https://wa.me/919496001912',
    descriptionMl: 'പവർ കട്ട് & ബിൽ സംശയങ്ങൾ വാട്സാപ്പിൽ അറിയിക്കാം',
    descriptionEn: 'Register outages & get KSEB support on WhatsApp',
    tone: 'electricity',
  },
  {
    id: 'kwa-1916',
    labelEn: 'Kerala Water Authority 24×7',
    labelMl: 'വാട്ടർ അതോറിറ്റി (KWA) ഹെൽപ്‌ലൈൻ',
    number: '1916',
    telHref: 'tel:1916',
    descriptionMl: 'പൈപ്പ് പൊട്ടൽ, ജലചോർച്ച, കുടിവെള്ള തടസ്സം',
    descriptionEn: 'Pipe bursts, water leakage & supply interruptions',
    tone: 'water',
  },
  {
    id: 'emergency-112',
    labelEn: 'National Emergency / Fire / Ambulance',
    labelMl: 'അടിയന്തര സഹായം (പോലീസ് / ഫയർ / ആംബുലൻസ്)',
    number: '112',
    telHref: 'tel:112',
    descriptionMl: 'വൈദ്യുതി ഷോക്ക്, തീപിടുത്തം, ജീവൻ അപകടത്തിൽ — ഉടൻ 112 / 101 / 108',
    descriptionEn: 'Immediate life safety, electric shock (108) & electrical fire (101)',
    tone: 'danger',
  },
];

export const OFFICIAL_UTILITY_PORTALS: OfficialUtilityPortal[] = [
  {
    id: 'kseb-quickpay',
    utility: 'electricity',
    titleEn: 'KSEB QuickPay Bill Payment',
    titleMl: 'KSEB ഓൺലൈൻ ബിൽ പേയ്മെന്റ്',
    descriptionMl: 'കൺസ്യൂമർ നമ്പർ ഉപയോഗിച്ച് ലോഗിൻ ഇല്ലാതെ വേഗത്തിൽ വൈദ്യുതി ബിൽ അടയ്ക്കാം.',
    descriptionEn: 'Pay your KSEB electricity bill quickly using Consumer Number without login.',
    url: 'https://quickpay.kseb.in/',
    agency: 'KSEB Limited',
  },
  {
    id: 'kseb-wss',
    utility: 'electricity',
    titleEn: 'KSEB Web Self Service (WSS)',
    titleMl: 'KSEB വെബ് സെൽഫ് സർവീസ് & പരാതി',
    descriptionMl: 'പവർ കട്ട് പരാതി, ബിൽ ഹിസ്റ്ററി, മൊബൈൽ നമ്പർ അപ്ഡേറ്റ്, ഉപഭോക്തൃ സേവനങ്ങൾ.',
    descriptionEn: 'Outage complaints, bill history, mobile registration & consumer services.',
    url: 'https://wss.kseb.in/',
    agency: 'KSEB Limited',
  },
  {
    id: 'kseb-new-connection',
    utility: 'electricity',
    titleEn: 'KSEB New Connection Portal',
    titleMl: 'പുതിയ വൈദ്യുതി കണക്ഷൻ അപേക്ഷ',
    descriptionMl: 'വീടിനോ കടയ്ക്കോ പുതിയ KSEB കണക്ഷൻ, ലോഡ് മാറ്റം, ഉടമസ്ഥാവകാശ മാറ്റം.',
    descriptionEn: 'Apply online for new KSEB electricity connections, load change, or ownership transfer.',
    url: 'https://ec.kseb.in/',
    agency: 'KSEB Limited',
  },
  {
    id: 'pm-surya-ghar',
    utility: 'electricity',
    titleEn: 'PM Surya Ghar Rooftop Solar',
    titleMl: 'റൂഫ്‌ടോപ്പ് സോളാർ & സബ്സിഡി പോർട്ടൽ',
    descriptionMl: 'വീടുകളിൽ റൂഫ്‌ടോപ്പ് സോളാർ സ്ഥാപിക്കാനും കേന്ദ്ര സബ്സിഡിക്കും KSEB നെറ്റ്-മീറ്ററിങ്ങിനും.',
    descriptionEn: 'National portal for residential rooftop solar installation, subsidy & KSEB net metering.',
    url: 'https://pmsuryaghar.gov.in/',
    agency: 'MNRE / KSEB',
  },
  {
    id: 'kseb-official',
    utility: 'electricity',
    titleEn: 'KSEB Official Website & Tariffs',
    titleMl: 'KSEB ഔദ്യോഗിക വെബ്സൈറ്റ്',
    descriptionMl: 'ഔദ്യോഗിക വൈദ്യുതി നിരക്കുകൾ, സൗര പദ്ധതി, സുരക്ഷാ അറിയിപ്പുകൾ.',
    descriptionEn: 'Official Kerala electricity tariff orders, Soura updates & notices.',
    url: 'https://kseb.in/',
    agency: 'KSEB Limited',
  },
  {
    id: 'kwa-epay',
    utility: 'water',
    titleEn: 'KWA Online Water Bill Payment',
    titleMl: 'വാട്ടർ അതോറിറ്റി ഓൺലൈൻ ബിൽ അടയ്ക്കൽ',
    descriptionMl: 'കൺസ്യൂമർ ഐഡി ഉപയോഗിച്ച് KWA കുടിവെള്ള ബിൽ കാണാനും ഓൺലൈനായി അടയ്ക്കാനും.',
    descriptionEn: 'View and pay Kerala Water Authority water bills online using Consumer ID.',
    url: 'https://epay.kwa.kerala.gov.in/',
    agency: 'Kerala Water Authority',
  },
  {
    id: 'kwa-econnection',
    utility: 'water',
    titleEn: 'KWA New Water Connection (eConnection)',
    titleMl: 'പുതിയ കുടിവെള്ള കണക്ഷൻ അപേക്ഷ',
    descriptionMl: 'ഗാർഹിക/വാണിജ്യ കുടിവെള്ള കണക്ഷന് ഓൺലൈനായി അപേക്ഷിക്കാനും സ്റ്റാറ്റസ് അറിയാനും.',
    descriptionEn: 'Apply online for domestic or commercial KWA water connections and track status.',
    url: 'https://econnection.kwa.kerala.gov.in/',
    agency: 'Kerala Water Authority',
  },
  {
    id: 'kwa-official',
    utility: 'water',
    titleEn: 'Kerala Water Authority Official Portal',
    titleMl: 'കേരള വാട്ടർ അതോറിറ്റി ഔദ്യോഗിക സൈറ്റ്',
    descriptionMl: 'കുടിവെള്ള വിതരണ അറിയിപ്പുകൾ, നിരക്കുകൾ, പരാതികൾ, ഡിവിഷൻ വിവരങ്ങൾ.',
    descriptionEn: 'Official KWA notices, water tariff details, grievances & division contacts.',
    url: 'https://kwa.kerala.gov.in/',
    agency: 'Kerala Water Authority',
  },
];

export const WATER_GUIDES: UtilityGuide[] = [
  {
    id: 'kwa-drinking-water-supply',
    utility: 'water',
    titleMl: 'കുടിവെള്ള ലഭ്യതയും വിതരണ സമയവും (Drinking Water Supply)',
    titleEn: 'Drinking Water Availability & Supply Information',
    summaryMl: 'KWA പൈപ്പ് വിതരണം, ജലനിധി / ജൽ ജീവൻ മിഷൻ, പ്രാദേശിക വിതരണ സമയം, ശുദ്ധജല സുരക്ഷ.',
    summaryEn: 'Check KWA supply routines, rural Jalanidhi schemes, local tanker help & water safety.',
    stepsMl: [
      'നഗര-ഗ്രാമ പ്രദേശങ്ങളിലെ പൈപ്പ് കുടിവെള്ള വിതരണ സമയം അതത് KWA സെക്ഷൻ ഓഫീസോ ജലനിധി സമിതിയോ ആണ് നിശ്ചയിക്കുന്നത്.',
      'വിതരണം പതിവിലും വൈകുകയോ പ്രഷർ കുറയുകയോ ചെയ്താൽ KWA 1916-ൽ വിളിച്ചോ അടുത്തുള്ള KWA സെക്ഷൻ ഓഫീസിൽ (Nearby Offices ടാബ്) അന്വേഷിക്കുകയോ ചെയ്യാം.',
      'മഴക്കാലത്ത് ചെളിയോ നിറവ്യത്യാസമോ തോന്നിയാൽ വെള്ളം തിളപ്പിച്ച് ആറിയ ശേഷം മാത്രം കുടിക്കുകയും KWA-യിൽ റിപ്പോർട്ട് ചെയ്യുകയും ചെയ്യുക.',
      'വരൾച്ചയോ കുടിവെള്ള ക്ഷാമമോ ഉള്ള വാർഡുകളിൽ ഗ്രാമപഞ്ചായത്ത്/മുനിസിപ്പാലിറ്റി വഴി കുടിവെള്ള ടാങ്കർ സഹായത്തിന് അപേക്ഷിക്കാം.',
    ],
    stepsEn: [
      'Piped drinking water supply timings are set locally by your KWA Section Office or rural Jalanidhi / Jal Jeevan committee.',
      'If supply is delayed or pressure drops, call KWA 24×7 helpline 1916 or contact your nearest KWA Section Office from the Nearby Offices tab.',
      'During monsoon turbidity or unusual odour, boil drinking water thoroughly before use and report water quality concerns to KWA.',
      'During summer shortages, request emergency drinking water tankers through your local Gram Panchayat or Municipality ward office.',
    ],
    officialUrl: 'https://kwa.kerala.gov.in/',
    officialLabel: 'Visit KWA Official Site',
    helpline: '1916',
    voicePrompt: 'എന്റെ പ്രദേശത്തെ കുടിവെള്ള വിതരണവും KWA / ജലനിധി സേവനങ്ങളും എങ്ങനെ അറിയാം?',
  },
  {
    id: 'kwa-new-connection',
    utility: 'water',
    titleMl: 'പുതിയ കുടിവെള്ള കണക്ഷൻ എങ്ങനെ അപേക്ഷിക്കാം?',
    titleEn: 'New KWA Water Connection Procedure',
    summaryMl: 'ഗാർഹിക കുടിവെള്ള കണക്ഷന് ഓൺലൈനായോ അക്ഷയ കേന്ദ്രം വഴിയോ എളുപ്പത്തിൽ അപേക്ഷിക്കാം.',
    summaryEn: 'Apply online via KWA eConnection or through your nearest Akshaya centre.',
    stepsMl: [
      'ആവശ്യമായ രേഖകൾ തയ്യാറാക്കുക: ഉടമസ്ഥാവകാശ സർട്ടിഫിക്കറ്റ് അല്ലെങ്കിൽ കെട്ടിട നികുതി രസീത്, തിരിച്ചറിയൽ രേഖ (ആധാർ), ഫോട്ടോ, ലൊക്കേഷൻ സ്കെച്ച്.',
      'econnection.kwa.kerala.gov.in പോർട്ടലിൽ രജിസ്റ്റർ ചെയ്ത് Domestic / Non-Domestic കണക്ഷൻ തിരഞ്ഞെടുക്കുക.',
      'രേഖകൾ അപ്‌ലോഡ് ചെയ്ത് അപേക്ഷ സമർപ്പിക്കുക; ലൈസൻസുള്ള പ്ലംബർ വഴി പൈപ്പ് ലൈൻ പരിശോധനയും എസ്റ്റിമേറ്റും പൂർത്തിയാകും.',
      'അംഗീകാരത്തിന് ശേഷം കണക്ഷൻ ഫീസ് ഓൺലൈനായി അടച്ചാൽ KWA സെക്ഷൻ ഓഫീസ് കണക്ഷൻ നൽകും.',
    ],
    stepsEn: [
      'Prepare documents: Building tax receipt or ownership certificate, photo ID (Aadhaar), passport photo, and route/location sketch.',
      'Register on econnection.kwa.kerala.gov.in and select Domestic or Non-Domestic connection.',
      'Submit documents; a licensed plumber / KWA official inspects proximity to the main line and prepares the estimate.',
      'Pay the approved fee online; your local KWA section office schedules meter fitting and water supply activation.',
    ],
    officialUrl: 'https://econnection.kwa.kerala.gov.in/',
    officialLabel: 'Open KWA eConnection',
    helpline: '1916',
    voicePrompt: 'കേരള വാട്ടർ അതോറിറ്റിയിൽ പുതിയ കുടിവെള്ള കണക്ഷൻ എടുക്കാൻ എന്തൊക്കെ രേഖകളും നടപടികളുമാണ് വേണ്ടത്?',
  },
  {
    id: 'kwa-bill-payment',
    utility: 'water',
    titleMl: 'കുടിവെള്ള ബിൽ പരിശോധനയും ഓൺലൈൻ പേയ്മെന്റും',
    titleEn: 'Water Bill Info & Online Payment',
    summaryMl: 'ബില്ലിലെ Consumer ID ഉപയോഗിച്ച് epay.kwa.kerala.gov.in വഴി വീട്ടിലിരുന്ന് ബിൽ അടയ്ക്കാം.',
    summaryEn: 'Check bi-monthly KWA bills and pay safely via UPI, card, or net banking.',
    stepsMl: [
      'പഴയ വാട്ടർ ബില്ലിലെ 10 അക്ക Consumer ID (അല്ലെങ്കിൽ Consumer Number) എടുത്തുവെക്കുക.',
      'epay.kwa.kerala.gov.in തുറന്ന് Quick Pay തിരഞ്ഞെടുത്ത് Consumer ID നൽകുക.',
      'പേരും ബിൽ തുകയും അവസാന തീയതിയും ശരിയാണെന്ന് ഉറപ്പാക്കിയ ശേഷം UPI/കാർഡ് വഴി അടയ്ക്കുക.',
      'അമിത ബിൽ വന്നാൽ മീറ്റർ റീഡിംഗ് ഫോട്ടോ എടുത്ത് അടുത്തുള്ള KWA സെക്ഷൻ ഓഫീസിൽ പരിശോധനയ്ക്ക് അപേക്ഷിക്കാം.',
    ],
    stepsEn: [
      'Keep your 10-digit Consumer ID from any previous KWA water bill ready.',
      'Open epay.kwa.kerala.gov.in, choose Quick Pay, and enter your Consumer ID.',
      'Verify consumer name, due date, and exact payable amount before paying via UPI, card, or net banking.',
      'If a bill seems unusually high, check for hidden tank/pipe leaks and contact your local KWA office with a photo of the meter reading.',
    ],
    officialUrl: 'https://epay.kwa.kerala.gov.in/',
    officialLabel: 'Pay KWA Bill Online',
    helpline: '1916',
    voicePrompt: 'KWA കുടിവെള്ള ബിൽ എങ്ങനെ ഓൺലൈനായി അടയ്ക്കാം? ബിൽ കൂടുതലായി വന്നാൽ എന്ത് ചെയ്യണം?',
  },
  {
    id: 'kwa-leakage-shortage',
    utility: 'water',
    titleMl: 'പൈപ്പ് പൊട്ടൽ, ജലചോർച്ച & കുടിവെള്ള തടസ്സ പരാതികൾ',
    titleEn: 'Water Leakage, Shortage & Supply Complaints',
    summaryMl: 'റോഡിലോ ലൈനിലോ വെള്ളം പാഴാകുന്നതോ കുടിവെള്ളം കിട്ടാത്തതോ ഉടൻ 1916-ൽ അറിയിക്കാം.',
    summaryEn: 'Report pipe bursts, leakages, low pressure, or supply interruptions 24×7 via 1916.',
    stepsMl: [
      'ഉടൻ KWA 24×7 ടോൾ-ഫ്രീ നമ്പർ 1916-ലേക്ക് വിളിക്കുക.',
      'കൃത്യമായ സ്ഥലം, ലാൻഡ്‌മാർക്ക്, വാർഡ്/പഞ്ചായത്ത്/മുനിസിപ്പാലിറ്റി, കൺസ്യൂമർ നമ്പർ എന്നിവ പറയുക.',
      'പരാതി രജിസ്റ്റർ ചെയ്തതിന്റെ ടോക്കൺ/ഡോക്കറ്റ് നമ്പർ കുറിച്ചുവെക്കുക.',
      'വേനൽക്കാല ജലക്ഷാമമോ കുടിവെള്ള ടാങ്കർ ആവശ്യമോ ഉണ്ടെങ്കിൽ തദ്ദേശ സ്ഥാപനത്തെയോ (പഞ്ചായത്ത്/മുനിസിപ്പാലിറ്റി) KWA സെക്ഷൻ ഓഫീസിനെയോ ബന്ധപ്പെടുക.',
    ],
    stepsEn: [
      'Call the 24×7 toll-free Kerala Water Authority helpline 1916 immediately.',
      'Share exact road/landmark, ward/panchayat/municipality, and your Consumer ID if it is a household supply issue.',
      'Note down the complaint docket number for follow-up.',
      'For prolonged summer shortages or emergency tanker requests, also contact your local Panchayat/Municipality ward member and KWA section office.',
    ],
    officialUrl: 'https://kwa.kerala.gov.in/',
    officialLabel: 'Visit KWA Portal',
    helpline: '1916',
    voicePrompt: 'എന്റെ പ്രദേശത്ത് കുടിവെള്ള പൈപ്പ് പൊട്ടുകയോ വെള്ളം കിട്ടാതിരിക്കുകയോ ചെയ്താൽ എവിടെ, എങ്ങനെ പരാതി നൽകണം?',
  },
  {
    id: 'water-conservation-rwh',
    utility: 'water',
    titleMl: 'ജലസംരക്ഷണവും മഴവെള്ള സംഭരണവും (Rainwater Harvesting)',
    titleEn: 'Water Conservation & Rainwater Harvesting',
    summaryMl: 'കേരളത്തിലെ മഴവെള്ളം കിണർ റീചാർജിങ്ങിനും വീട്ടാവശ്യങ്ങൾക്കും ശാസ്ത്രീയമായി ഉപയോഗിക്കാം.',
    summaryEn: 'Practical Kerala rooftop rainwater harvesting and everyday household water-saving tips.',
    stepsMl: [
      'മേൽക്കൂരയിൽ നിന്നുള്ള മഴവെള്ളം പൈപ്പ് വഴി ഫസ്റ്റ്-ഫ്ലഷ് ഫിൽട്ടറും മണൽ-ചരൽ-കരി ഫിൽട്ടറും കടത്തി കിണറിലേക്ക് റീചാർജ് ചെയ്യുക.',
      'മഴക്കാലം തുടങ്ങുമ്പോൾ ആദ്യത്തെ 10–15 മിനിറ്റ് മഴവെള്ളം മേൽക്കൂരയിലെ പൊടി കഴുകി കളയാൻ പുറത്തേക്ക് ഒഴുക്കിവിടുക.',
      'ടാപ്പുകളിലും ഫ്ലഷ് ടാങ്കുകളിലും ചെറിയ ചോർച്ച കണ്ടാൽ ഉടൻ വാഷർ മാറ്റുക — ദിവസം നൂറുകണക്കിന് ലിറ്റർ ലാഭിക്കാം.',
      'ചെടികൾക്ക് രാവിലെയോ വൈകുന്നേരമോ നനയ്ക്കുകയും അടുക്കളയിലെ പച്ചക്കറി കഴുകിയ വെള്ളം തോട്ടത്തിലേക്ക് ഉപയോഗിക്കുകയും ചെയ്യുക.',
    ],
    stepsEn: [
      'Channel rooftop rainwater through a first-flush diverter and a sand-gravel-charcoal filter chamber into your open well for recharge.',
      'Always flush away the first 10–15 minutes of rain to clear rooftop dust before collecting water.',
      'Fix dripping taps and leaking toilet cisterns immediately — even a slow drip wastes hundreds of litres weekly.',
      'Water plants early morning or evening and reuse clean rinse water for garden beds.',
    ],
    voicePrompt: 'വീട്ടിൽ എളുപ്പത്തിൽ ചെയ്യാവുന്ന മഴവെള്ള സംഭരണവും കിണർ റീചാർജിങ്ങും ജലസംരക്ഷണ മാർഗ്ഗങ്ങളും മലയാളത്തിൽ പറഞ്ഞുതരാമോ?',
  },
];

export const ELECTRICITY_GUIDES: UtilityGuide[] = [
  {
    id: 'kseb-outage-complaint',
    utility: 'electricity',
    titleMl: 'വൈദ്യുതി തടസ്സം (Power Cut) പരാതി എങ്ങനെ രജിസ്റ്റർ ചെയ്യാം?',
    titleEn: 'Power Failure & Outage Complaint Registration',
    summaryMl: '1912 വിളിച്ചോ KSEB വാട്സാപ്പ് (9496001912) വഴിയോ wss.kseb.in വഴിയോ വേഗത്തിൽ പരാതി നൽകാം.',
    summaryEn: 'Register power failures quickly via 1912, KSEB WhatsApp 9496001912, or wss.kseb.in.',
    stepsMl: [
      'ആദ്യം വീട്ടിലെ മെയിൻ സ്വിച്ചും MCB / ELCB / RCCB ട്രിപ്പ് ആയിട്ടുണ്ടോ എന്ന് സുരക്ഷിതമായി (കൈ ഉണങ്ങിയിരിക്കുമ്പോൾ) പരിശോധിക്കുക.',
      'അയൽവീടുകളിലും വൈദ്യുതി ഇല്ലെങ്കിൽ KSEB 24×7 ഹെൽപ്‌ലൈൻ 1912-ലേക്ക് വിളിക്കുകയോ 9496001912 എന്ന നമ്പറിലേക്ക് വാട്സാപ്പ് സന്ദേശം അയക്കുകയോ ചെയ്യുക.',
      'നിങ്ങളുടെ 13 അക്ക KSEB Consumer Number അല്ലെങ്കിൽ രജിസ്റ്റർ ചെയ്ത മൊബൈൽ നമ്പർ നൽകിയാൽ പരാതി നേരിട്ട് സെക്ഷൻ ഓഫീസിൽ എത്തും.',
      'ലൈൻ പൊട്ടിയതോ ട്രാൻസ്ഫോർമറിൽ തീപ്പൊരിയോ ഉണ്ടെങ്കിൽ അപകട വിവരം ആദ്യം തന്നെ അറിയിക്കുക.',
    ],
    stepsEn: [
      'Safely check (with dry hands) whether your home MCB or ELCB/RCCB has tripped.',
      'If the outage affects your street or incoming supply, call 1912 or message KSEB Official WhatsApp at 9496001912.',
      'Keep your 13-digit KSEB Consumer Number or registered mobile number ready so the ticket routes directly to your Section Office.',
      'If there is a fallen line or sparking transformer, report it immediately as a safety emergency.',
    ],
    officialUrl: 'https://wss.kseb.in/',
    officialLabel: 'Open KSEB WSS',
    helpline: '1912',
    voicePrompt: 'വീട്ടിൽ കറന്റ് പോയാൽ KSEB-യിൽ എങ്ങനെ വേഗത്തിൽ പരാതി രജിസ്റ്റർ ചെയ്യാം?',
  },
  {
    id: 'kseb-meter-billing',
    utility: 'electricity',
    titleMl: 'മീറ്റർ റീഡിംഗും വൈദ്യുതി ബില്ലും എങ്ങനെ മനസ്സിലാക്കാം?',
    titleEn: 'Meter Reading & Electricity Bill Explained',
    summaryMl: 'KSEB ബില്ലിലെ യൂണിറ്റ്, Fixed Charge, Energy Charge, Fuel Surcharge എന്നിവ ലളിതമായി മനസ്സിലാക്കാം.',
    summaryEn: 'Understand kWh units, bi-monthly billing slabs, fixed charges, fuel surcharge & duty.',
    stepsMl: [
      'ഡിജിറ്റൽ മീറ്ററിലെ "kWh" എന്നെഴുതിയ സംഖ്യയാണ് ആകെ ഉപയോഗിച്ച യൂണിറ്റ്. നിലവിലെ റീഡിംഗിൽ നിന്ന് കഴിഞ്ഞ ബില്ലിലെ റീഡിംഗ് കുറച്ചാൽ ഈ 2 മാസത്തെ യൂണിറ്റ് ലഭിക്കും.',
      'കേരളത്തിൽ ഗാർഹിക ബിൽ സാധാരണ 2 മാസത്തിലൊരിക്കലാണ് (Bi-monthly). ഉപയോഗം 250 യൂണിറ്റ്/മാസം (500 യൂണിറ്റ്/2 മാസം) കടന്നാൽ Non-Telescopic നിരക്ക് ബാധകമാകാം.',
      'ബില്ലിൽ Energy Charge (യൂണിറ്റ് ചാർജ്), Fixed Charge (കണക്ഷൻ ഫീസ്), Electricity Duty, Fuel Surcharge എന്നിവ ഉൾപ്പെടുന്നു.',
      'കൃത്യമായ ബിൽ തുകയും പേയ്മെന്റ് രസീതും എപ്പോഴും quickpay.kseb.in അല്ലെങ്കിൽ wss.kseb.in വഴി പരിശോധിക്കാം.',
    ],
    stepsEn: [
      'Check the "kWh" reading on your digital meter. Subtract the previous bill reading from the current reading to get units consumed.',
      'Kerala domestic bills are typically bi-monthly. Staying below slab thresholds keeps per-unit costs significantly lower.',
      'Your bill consists of Energy Charge (units), Fixed Charge, Electricity Duty, and any approved Fuel Surcharge.',
      'Always verify the exact official payable amount on quickpay.kseb.in or wss.kseb.in.',
    ],
    officialUrl: 'https://quickpay.kseb.in/',
    officialLabel: 'Check / Pay KSEB Bill',
    helpline: '1912',
    voicePrompt: 'KSEB വൈദ്യുതി മീറ്റർ റീഡിംഗ് എങ്ങനെ നോക്കാം? വൈദ്യുതി ബിൽ കുറയ്ക്കാൻ എന്ത് ചെയ്യാം?',
  },
  {
    id: 'kseb-new-connection',
    utility: 'electricity',
    titleMl: 'പുതിയ KSEB വൈദ്യുതി കണക്ഷൻ നടപടിക്രമങ്ങൾ',
    titleEn: 'New Electricity Connection Procedure',
    summaryMl: 'ec.kseb.in പോർട്ടൽ വഴി പുതിയ ഗാർഹിക/വാണിജ്യ കണക്ഷൻ ഓൺലൈനായി അപേക്ഷിക്കാം.',
    summaryEn: 'Step-by-step process to apply for a new domestic or commercial KSEB connection.',
    stepsMl: [
      'ലൈസൻസുള്ള ഇലക്ട്രിക്കൽ വയർമാൻ/കോൺട്രാക്ടർ മുഖേന വീട്ടിലെ വയറിംഗ് പൂർത്തിയാക്കി Wiring Completion Report വാങ്ങുക.',
      'ഉടമസ്ഥാവകാശ രേഖ / കെട്ടിട നികുതി രസീത്, തിരിച്ചറിയൽ രേഖ (ആധാർ), ഫോട്ടോ എന്നിവ തയ്യാറാക്കുക.',
      'ec.kseb.in വഴി ഓൺലൈനായി അപേക്ഷിച്ച് അപേക്ഷാ ഫീസ് അടയ്ക്കുക.',
      'KSEB സെക്ഷൻ ഉദ്യോഗസ്ഥൻ സ്ഥലം പരിശോധിച്ച് എസ്റ്റിമേറ്റ് നൽകിയ ശേഷം ഫീസ് അടച്ചാൽ മീറ്റർ സ്ഥാപിച്ച് കണക്ഷൻ നൽകും.',
    ],
    stepsEn: [
      'Complete internal wiring with a licensed wireman/contractor and obtain the Wiring Completion Report.',
      'Gather ownership proof / building tax receipt, valid photo ID (Aadhaar), and passport photo.',
      'Submit your application online at ec.kseb.in and pay the application fee.',
      'After KSEB section inspection and payment of the service connection estimate, KSEB installs the meter and energizes supply.',
    ],
    officialUrl: 'https://ec.kseb.in/',
    officialLabel: 'Apply on KSEB eC',
    helpline: '1912',
    voicePrompt: 'പുതിയ KSEB വൈദ്യുതി കണക്ഷൻ എടുക്കാനുള്ള രേഖകളും ഓൺലൈൻ നടപടികളും പറഞ്ഞുതരാമോ?',
  },
  {
    id: 'kseb-rooftop-solar',
    utility: 'electricity',
    titleMl: 'റൂഫ്‌ടോപ്പ് സോളാർ (PM Surya Ghar & KSEB Soura)',
    titleEn: 'Rooftop Solar & Net-Metering Guide',
    summaryMl: 'വീട്ടിൽ സോളാർ പാനൽ സ്ഥാപിച്ച് വൈദ്യുതി ബിൽ കുറയ്ക്കാനും സബ്സിഡി നേടാനും ഔദ്യോഗിക വഴി.',
    summaryEn: 'Install grid-connected rooftop solar in Kerala via PM Surya Ghar & KSEB net metering.',
    stepsMl: [
      'pmsuryaghar.gov.in എന്ന ഔദ്യോഗിക കേന്ദ്ര പോർട്ടലിൽ നിങ്ങളുടെ KSEB Consumer Number ഉപയോഗിച്ച് രജിസ്റ്റർ ചെയ്യുക.',
      'KSEB-യുടെ ഓൺലൈൻ ടെക്നിക്കൽ ഫീസിബിലിറ്റി അംഗീകാരം ലഭിച്ച ശേഷം അംഗീകൃത (Empanelled) വെണ്ടർ മുഖേന സോളാർ പ്ലാന്റ് സ്ഥാപിക്കുക.',
      'നെറ്റ്-മീറ്റർ (Bi-directional meter) സ്ഥാപിച്ച് KSEB പരിശോധന പൂർത്തിയായാൽ കമ്മീഷനിംഗ് സർട്ടിഫിക്കറ്റ് ലഭിക്കും.',
      'ബാങ്ക് വിവരങ്ങൾ പോർട്ടലിൽ നൽകിയാൽ അർഹമായ സബ്സിഡി നേരിട്ട് ബാങ്ക് അക്കൗണ്ടിലേക്ക് ലഭിക്കും (നിലവിലെ സബ്സിഡി നിരക്കുകൾ pmsuryaghar.gov.in-ൽ ഉറപ്പാക്കുക).',
    ],
    stepsEn: [
      'Register on the official national portal pmsuryaghar.gov.in using your KSEB Consumer Number.',
      'Once KSEB approves technical feasibility, get the system installed through a KSEB/MNRE empanelled vendor.',
      'Apply for net-meter installation; KSEB inspects and issues the commissioning certificate.',
      'Submit bank details on the portal for direct subsidy transfer (always verify current subsidy norms on pmsuryaghar.gov.in).',
    ],
    officialUrl: 'https://pmsuryaghar.gov.in/',
    officialLabel: 'Open PM Surya Ghar',
    helpline: '1912',
    voicePrompt: 'കേരളത്തിൽ വീട്ടിൽ റൂഫ്‌ടോപ്പ് സോളാർ വയ്ക്കാൻ PM Surya Ghar സബ്സിഡിയും KSEB നടപടികളും എന്തൊക്കെയാണ്?',
  },
];

export const ELECTRICAL_SAFETY_RULES: ElectricalSafetyRule[] = [
  {
    id: 'fallen-wire',
    titleMl: 'പൊട്ടിവീണ വൈദ്യുതി കമ്പി കണ്ടാൽ',
    titleEn: 'Fallen Live Wires',
    detailMl: 'കുറഞ്ഞത് 10 മീറ്റർ അകലം പാലിക്കുക. ഒരിക്കലും കമ്പിയിലോ സമീപത്തെ നനഞ്ഞ മരങ്ങളിലോ വെള്ളത്തിലോ തൊടരുത്. ഉടൻ 1912-ലും 112-ലും വിളിക്കുക.',
    detailEn: 'Stay at least 10 meters away. Never touch fallen lines, nearby wet trees, or puddles. Call 1912 and 112 immediately.',
  },
  {
    id: 'rain-flood',
    titleMl: 'മഴയും വെള്ളപ്പൊക്കവും ഇടിമിന്നലും',
    titleEn: 'Rain, Lightning & Flooded Homes',
    detailMl: 'വെള്ളം കയറുന്ന സാഹചര്യത്തിൽ നനയാത്ത അവസ്ഥയിൽ മെയിൻ സ്വിച്ച് ഓഫ് ചെയ്യുക. നനഞ്ഞ കൈകൊണ്ട് സ്വിച്ചുകളോ പ്ലഗ്ഗുകളോ തൊടരുത്. ഇടിമിന്നലിൽ TV/ചാർജർ പ്ലഗ്ഗുകൾ ഊരിയിടുക.',
    detailEn: 'If floodwater rises, switch off the main breaker only if dry and safe. Never touch switches with wet hands. Unplug electronics during lightning.',
  },
  {
    id: 'elcb-rccb',
    titleMl: 'ELCB / RCCB ജീവൻ രക്ഷാ ഉപകരണം',
    titleEn: 'Test Your ELCB / RCCB Monthly',
    detailMl: 'വീട്ടിൽ 30mA ELCB/RCCB നിർബന്ധമായും സ്ഥാപിക്കുകയും മാസത്തിലൊരിക്കൽ "Test" ബട്ടൺ അമർത്തി പ്രവർത്തിക്കുന്നുണ്ടോ എന്ന് ഉറപ്പാക്കുകയും ചെയ്യുക.',
    detailEn: 'Ensure a working 30mA ELCB/RCCB is installed at your distribution board and press its Test button once a month.',
  },
  {
    id: 'electric-shock',
    titleMl: 'വൈദ്യുതി ഷോക്ക് ഏറ്റാൽ',
    titleEn: 'In Case of Electric Shock',
    detailMl: 'വ്യക്തിയെ വെറും കൈകൊണ്ട് പിടിക്കരുത്! ആദ്യം മെയിൻ സ്വിച്ച് ഓഫ് ചെയ്യുക അല്ലെങ്കിൽ ഉണങ്ങിയ മരക്കമ്പ് കൊണ്ട് ബന്ധം വിച്ഛേദിക്കുക. ഉടൻ 108 / 112 വിളിക്കുക.',
    detailEn: 'Never touch the victim with bare hands. Turn off the power source first or separate using dry wood/non-conductive material. Call 108 / 112 immediately.',
  },
];

export const EMERGENCY_REPORTING_STEPS: Array<{
  id: string;
  utility: 'electricity' | 'water';
  titleMl: string;
  titleEn: string;
  stepsMl: string[];
  stepsEn: string[];
}> = [
  {
    id: 'report-electric-emergency',
    utility: 'electricity',
    titleMl: 'വൈദ്യുതി അപകടം എങ്ങനെ ഉടൻ റിപ്പോർട്ട് ചെയ്യാം?',
    titleEn: 'How to Report an Electrical Emergency',
    stepsMl: [
      'പൊട്ടിവീണ കമ്പി, തീപ്പൊരി, മരം വീണ ലൈൻ എന്നിവയിൽ നിന്ന് കുറഞ്ഞത് 10 മീറ്റർ മാറി നിൽക്കുക.',
      'ഉടൻ KSEB 1912 വിളിക്കുക; തീപിടുത്തമുണ്ടെങ്കിൽ 101 (ഫയർ), പരിക്കുണ്ടെങ്കിൽ 108 / 112 വിളിക്കുക.',
      'പോസ്റ്റ് നമ്പർ (കമ്പിത്തൂണിലെ നമ്പർ), റോഡിന്റെ പേര്, അടുത്ത ലാൻഡ്‌മാർക്ക് എന്നിവ വ്യക്തമായി പറയുക.',
    ],
    stepsEn: [
      'Move everyone at least 10 meters away from fallen lines, sparking poles, or flooded electrical panels.',
      'Call KSEB 1912 immediately; call 101 for electrical fire and 108 / 112 for electric shock injuries.',
      'Share the nearest electric post number (if safely visible from afar), road name, and landmark.',
    ],
  },
  {
    id: 'report-water-emergency',
    utility: 'water',
    titleMl: 'വലിയ പൈപ്പ് പൊട്ടലും ജലമലിനീകരണവും എങ്ങനെ അറിയിക്കാം?',
    titleEn: 'How to Report a Water Emergency',
    stepsMl: [
      'റോഡിലെ പ്രധാന പൈപ്പ് പൊട്ടിയാലോ വെള്ളത്തിൽ മലിനീകരണം കണ്ടാലോ ഉടൻ KWA 1916-ൽ വിളിക്കുക.',
      'സ്ഥലത്തിന്റെ പേര്, അടുത്ത ലാൻഡ്‌മാർക്ക്, വാർഡ്/പഞ്ചായത്ത് എന്നിവ നൽകി ഡോക്കറ്റ് നമ്പർ വാങ്ങുക.',
      'വൈദ്യുതി പോസ്റ്റിനോ മീറ്റർ ബോർഡിനോ സമീപം വെള്ളം കയറുന്നുണ്ടെങ്കിൽ KSEB 1912-ലും അറിയിക്കുക.',
    ],
    stepsEn: [
      'Call KWA 1916 immediately for major main-line bursts, severe road flooding, or suspected water contamination.',
      'Provide exact street/landmark and ward/panchayat details, and keep the complaint docket number.',
      'If leaking water threatens nearby electric poles or meter boards, also alert KSEB 1912 right away.',
    ],
  },
];

export const UTILITY_OFFICE_CATEGORIES: UtilityOfficeCategory[] = [
  {
    id: 'kseb',
    labelMl: 'KSEB സെക്ഷൻ ഓഫീസ്',
    labelEn: 'KSEB Section Office',
    textQuery: 'KSEB Section Office Kerala State Electricity Board',
    pinColor: '#C8922A',
  },
  {
    id: 'kwa',
    labelMl: 'വാട്ടർ അതോറിറ്റി (KWA)',
    labelEn: 'KWA Water Office',
    textQuery: 'Kerala Water Authority Office KWA',
    pinColor: '#0284C7',
  },
  {
    id: 'akshaya',
    labelMl: 'അക്ഷയ / ബിൽ കേന്ദ്രം',
    labelEn: 'Akshaya Bill Centre',
    textQuery: 'Akshaya Centre Kerala',
    pinColor: '#0B6E4F',
  },
];

export const UTILITY_QUICK_LOOKUPS: Array<{
  id: string;
  topic: UtilityLookupTopic;
  labelMl: string;
  labelEn: string;
  queryMl: string;
  queryEn: string;
}> = [
  {
    id: 'outage-check',
    topic: 'outage',
    labelMl: 'പവർ കട്ട് / ഷട്ട്ഡൗൺ',
    labelEn: 'Power outage alert',
    queryMl: 'ഇന്ന് KSEB പവർ കട്ട് അല്ലെങ്കിൽ മെയിന്റനൻസ് ഷട്ട്ഡൗൺ അറിയിപ്പുകൾ ഉണ്ടോ? പരാതി നൽകാനുള്ള വഴി എന്താണ്?',
    queryEn: 'Are there any announced KSEB power shutdown notices today, and how do I report an outage?',
  },
  {
    id: 'water-supply',
    topic: 'water',
    labelMl: 'കുടിവെള്ള വിതരണം / KWA',
    labelEn: 'KWA water supply',
    queryMl: 'KWA കുടിവെള്ള വിതരണ തടസ്സമോ പൈപ്പ് പൊട്ടലോ ഉണ്ടെങ്കിൽ എങ്ങനെ അറിയിക്കാം?',
    queryEn: 'Are there any KWA water supply interruption notices, and how do I report a pipe leak?',
  },
  {
    id: 'solar-subsidy',
    topic: 'solar',
    labelMl: 'സോളാർ സബ്സിഡി (PM Surya Ghar)',
    labelEn: 'Rooftop solar subsidy',
    queryMl: 'കേരളത്തിൽ PM Surya Ghar റൂഫ്‌ടോപ്പ് സോളാർ സബ്സിഡിയും KSEB നെറ്റ്-മീറ്ററിംഗ് നടപടികളും വിശദീകരിക്കൂ.',
    queryEn: 'Explain PM Surya Ghar rooftop solar subsidy and KSEB net-metering steps in Kerala.',
  },
  {
    id: 'rainwater',
    topic: 'conservation',
    labelMl: 'മഴവെള്ള സംഭരണം',
    labelEn: 'Rainwater harvesting',
    queryMl: 'വീട്ടിൽ കിണർ റീചാർജിംഗും മഴവെള്ള സംഭരണവും എങ്ങനെ കുറഞ്ഞ ചെലവിൽ ചെയ്യാം?',
    queryEn: 'How can a Kerala household set up affordable rainwater harvesting and well recharge?',
  },
];

/**
 * Provides an approximate educational estimate of a bi-monthly Kerala domestic KSEB bill.
 * Clearly presented as an estimate only — users must verify exact amounts on quickpay.kseb.in.
 */
export function estimateKsebDomesticBill(
  biMonthlyUnitsInput: number,
  phase: 'single' | 'three'
): KsebBillEstimate {
  const biMonthlyUnits = Math.max(0, Math.min(10000, Math.round(biMonthlyUnitsInput)));
  const monthlyUnits = biMonthlyUnits / 2;

  let monthlyEnergy = 0;
  let isNonTelescopic = false;

  if (monthlyUnits <= 250) {
    // Telescopic approximate Kerala domestic slab structure (illustrative)
    const slabs: Array<{ limit: number; rate: number }> = [
      { limit: 50, rate: 3.25 },
      { limit: 50, rate: 4.05 },
      { limit: 50, rate: 5.1 },
      { limit: 50, rate: 6.95 },
      { limit: 50, rate: 8.2 },
    ];
    let remaining = monthlyUnits;
    for (const slab of slabs) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, slab.limit);
      monthlyEnergy += take * slab.rate;
      remaining -= take;
    }
  } else {
    // Non-telescopic approximate higher-consumption tiers
    isNonTelescopic = true;
    let flatRate = 6.4;
    if (monthlyUnits <= 300) flatRate = 6.4;
    else if (monthlyUnits <= 350) flatRate = 7.25;
    else if (monthlyUnits <= 400) flatRate = 7.6;
    else if (monthlyUnits <= 500) flatRate = 7.9;
    else flatRate = 8.8;
    monthlyEnergy = monthlyUnits * flatRate;
  }

  // Approximate bi-monthly fixed charge (illustrative single/three phase bands)
  let monthlyFixed = phase === 'three' ? 140 : 40;
  if (monthlyUnits > 50 && monthlyUnits <= 100) monthlyFixed = phase === 'three' ? 160 : 65;
  else if (monthlyUnits > 100 && monthlyUnits <= 150) monthlyFixed = phase === 'three' ? 185 : 85;
  else if (monthlyUnits > 150 && monthlyUnits <= 200) monthlyFixed = phase === 'three' ? 210 : 120;
  else if (monthlyUnits > 200 && monthlyUnits <= 250) monthlyFixed = phase === 'three' ? 240 : 130;
  else if (monthlyUnits > 250 && monthlyUnits <= 400) monthlyFixed = phase === 'three' ? 270 : 175;
  else if (monthlyUnits > 400) monthlyFixed = phase === 'three' ? 305 : 225;

  const estimatedEnergyCharge = Math.round(monthlyEnergy * 2);
  const estimatedFixedCharge = Math.round(monthlyFixed * 2);
  const estimatedDuty = Math.round(estimatedEnergyCharge * 0.1);
  const estimatedTotal = estimatedEnergyCharge + estimatedFixedCharge + estimatedDuty;

  let tipMl = 'മികച്ച ഉപയോഗ നിയന്ത്രണം! LED ബൾബുകളും 5-സ്റ്റാർ ഫാനുകളും തുടരുക.';
  let tipEn = 'Great energy efficiency! Keep using LED lighting and 5-star fans.';

  if (biMonthlyUnits > 500) {
    tipMl =
      '500 യൂണിറ്റ്/2 മാസം കടന്നതിനാൽ Non-Telescopic നിരക്ക് വരാം. AC 25–26°C-ൽ വെയ്ക്കുന്നതും റൂഫ്‌ടോപ്പ് സോളാറും ബിൽ ഗണ്യമായി കുറയ്ക്കും.';
    tipEn =
      'Usage above 500 units/2 months can enter non-telescopic billing. Setting AC to 25–26°C or adding rooftop solar can cut bills noticeably.';
  } else if (biMonthlyUnits > 300) {
    tipMl =
      'വൈകുന്നേരം 6–10 പീക്ക് സമയത്ത് വാഷിംഗ് മെഷീൻ/ഇസ്തിരിപ്പെട്ടി കുറച്ചാൽ യൂണിറ്റും ബില്ലും ലാഭിക്കാം.';
    tipEn =
      'Shifting heavy appliances like iron/washing machine outside peak evening hours (6–10 PM) helps reduce monthly consumption.';
  }

  return {
    biMonthlyUnits,
    monthlyEquivalentUnits: Number(monthlyUnits.toFixed(1)),
    isNonTelescopic,
    estimatedEnergyCharge,
    estimatedFixedCharge,
    estimatedDuty,
    estimatedTotal,
    tipMl,
    tipEn,
  };
}

import type { DailyUsageStatus } from './monetization';

export type AgriTabId = 'crops' | 'farming' | 'markets_schemes' | 'offices';

export type AgriLookupTopic =
  | 'crops'
  | 'soil_fertilizer'
  | 'pest_disease'
  | 'irrigation_machinery'
  | 'livestock_allied'
  | 'market_schemes'
  | 'weather_business'
  | 'general';

export type AgriOfficeCategoryId =
  | 'krishi_bhavan'
  | 'kvk_research'
  | 'soil_lab'
  | 'veterinary_dairy'
  | 'agri_market'
  | 'machinery_seeds';

export interface AgriCropGuide {
  id: string;
  nameEn: string;
  nameMl: string;
  seasonEn: string;
  seasonMl: string;
  soilAndWaterEn: string;
  soilAndWaterMl: string;
  varietiesEn: string;
  varietiesMl: string;
  fertilizerOrganicEn: string;
  fertilizerOrganicMl: string;
  pestDiseaseIpmEn: string;
  pestDiseaseIpmMl: string;
  askPromptMl: string;
  askPromptEn: string;
}

export interface AgriPracticeGuide {
  id: string;
  group:
    | 'modern_soil'
    | 'organic_pest'
    | 'irrigation_machinery'
    | 'livestock_allied'
    | 'weather_business';
  titleEn: string;
  titleMl: string;
  summaryEn: string;
  summaryMl: string;
  stepsEn: string[];
  stepsMl: string[];
  officialNoteEn?: string;
  officialNoteMl?: string;
  portalUrl?: string;
  portalLabel?: string;
  askPromptMl: string;
  askPromptEn: string;
}

export interface AgriSchemeOrPortal {
  id: string;
  category: 'scheme' | 'market' | 'kerala_portal' | 'weather_advisory';
  nameEn: string;
  nameMl: string;
  descriptionEn: string;
  descriptionMl: string;
  url: string;
  hostLabel: string;
  helpline?: string;
}

export interface AgriOfficeCategory {
  id: AgriOfficeCategoryId;
  labelEn: string;
  labelMl: string;
  searchQuery: string;
  pinColor: string;
  descriptionEn: string;
  descriptionMl: string;
}

export interface AgriOfficeResult {
  id: string;
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  distanceKm: number;
  phoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  isOpenNow?: boolean;
  weekdayDescriptions?: string[];
  rating?: number;
  userRatingCount?: number;
}

export interface AgriLookupResponse {
  topic: AgriLookupTopic;
  language: 'ml' | 'en';
  summary: string;
  disclaimer: string;
  groundedWithSearch: boolean;
  citations: Array<{ title: string; url: string }>;
  usage?: DailyUsageStatus;
}

export const DEFAULT_KERALA_AGRI_LOCATION = {
  lat: 10.5276,
  lng: 76.2144,
  label: 'Thrissur, Kerala',
};

export const AGRI_HELPLINES = [
  {
    id: 'kisan-call',
    number: '1800-180-1551',
    dialNumber: '18001801551',
    titleEn: 'Kisan Call Centre (Toll-Free)',
    titleMl: 'കിസാൻ കോൾ സെന്റർ (ടോൾ-ഫ്രീ)',
    noteEn: 'Daily 6 AM – 10 PM · Malayalam & Indian languages farming advice',
    noteMl: 'രാവിലെ 6 മുതൽ രാത്രി 10 വരെ · മലയാളത്തിൽ കൃഷി വിദഗ്ധ സഹായം',
  },
  {
    id: 'kau-helpline',
    number: '0487-2438011',
    dialNumber: '04872438011',
    titleEn: 'Kerala Agricultural University (KAU)',
    titleMl: 'കേരള കാർഷിക സർവകലാശാല (KAU)',
    noteEn: 'Thrissur HQ · Research, soil, seed & KVK guidance',
    noteMl: 'തൃശൂർ ആസ്ഥാനം · ഗവേഷണം, വിത്ത്, മണ്ണ് പരിശോധന വിവരങ്ങൾ',
  },
  {
    id: 'animal-helpline',
    number: '1962',
    dialNumber: '1962',
    titleEn: 'Animal Husbandry / Mobile Veterinary',
    titleMl: 'മൃഗസംരക്ഷണ / വെറ്ററിനറി സഹായം',
    noteEn: 'Livestock emergency & dairy animal support (check district coverage)',
    noteMl: 'കന്നുകാലി അടിയന്തര ചികിത്സയ്ക്കും വെറ്ററിനറി സഹായത്തിനും',
  },
];

export const AGRI_QUICK_LOOKUPS: Array<{
  id: string;
  topic: AgriLookupTopic;
  labelMl: string;
  labelEn: string;
  queryMl: string;
  queryEn: string;
}> = [
  {
    id: 'coconut-care',
    topic: 'crops',
    labelMl: 'തെങ്ങ് പരിപാലനവും വളപ്രയോഗവും',
    labelEn: 'Coconut care & nutrition',
    queryMl: 'കേരളത്തിൽ തെങ്ങിന് ജൈവവളവും മണ്ണ് പരിപാലനവും മഞ്ഞളിപ്പ് തടയാനുള്ള വഴികളും എന്തെല്ലാം?',
    queryEn: 'How to manage coconut palm nutrition, soil health, and yellowing organically in Kerala?',
  },
  {
    id: 'pepper-wilt',
    topic: 'pest_disease',
    labelMl: 'കുരുമുളക് ദ്രുതവാട്ടം നിയന്ത്രണം',
    labelEn: 'Black pepper quick wilt IPM',
    queryMl: 'കുരുമുളകിലെ ദ്രുതവാട്ടം തടയാൻ മഴക്കാലത്തിന് മുമ്പ് ചെയ്യേണ്ട ജൈവ പ്രതിരോധ മാർഗ്ഗങ്ങൾ എന്തൊക്കെയാണ്?',
    queryEn: 'What preventive bio-control and drainage steps protect black pepper from quick wilt before monsoon?',
  },
  {
    id: 'soil-test',
    topic: 'soil_fertilizer',
    labelMl: 'മണ്ണ് പരിശോധനയും കുമ്മായ പ്രയോഗവും',
    labelEn: 'Soil testing & liming acidic soil',
    queryMl: 'കൃഷിഭവനിലൂടെ മണ്ണ് പരിശോധന എങ്ങനെ ചെയ്യാം? അമ്ലത്വമുള്ള മണ്ണിൽ കുമ്മായം എപ്പോഴാണ് ഇടേണ്ടത്?',
    queryEn: 'How do I get my farm soil tested through Krishi Bhavan and manage acidic soil pH safely?',
  },
  {
    id: 'dairy-mushroom',
    topic: 'livestock_allied',
    labelMl: 'പശുവളർത്തൽ, കൂൺകൃഷി & തേനീച്ച',
    labelEn: 'Dairy, mushroom & beekeeping',
    queryMl: 'വീട്ടുമുറ്റത്ത് കുറഞ്ഞ മുതൽമുടക്കിൽ കൂൺകൃഷിയും തേനീച്ച വളർത്തലും എങ്ങനെ തുടങ്ങാം?',
    queryEn: 'How to start low-investment oyster mushroom farming and beekeeping at home in Kerala?',
  },
  {
    id: 'schemes-kcc',
    topic: 'market_schemes',
    labelMl: 'കൃഷി സബ്സിഡികളും KCC വായ്പയും',
    labelEn: 'Agri schemes & KCC loans',
    queryMl: 'കേരളത്തിലെ കർഷകർക്ക് AIMS പോർട്ടൽ, PM-KISAN, കിസാൻ ക്രെഡിറ്റ് കാർഡ് എന്നിവയ്ക്ക് എങ്ങനെ അപേക്ഷിക്കാം?',
    queryEn: 'How can Kerala farmers apply for AIMS Kerala benefits, PM-KISAN, and Kisan Credit Card?',
  },
  {
    id: 'weather-value',
    topic: 'weather_business',
    labelMl: 'മൂല്യവർദ്ധിത ഉൽപ്പന്നങ്ങളും വിപണനവും',
    labelEn: 'Food processing & farm business',
    queryMl: 'കാർഷിക ഉൽപ്പന്നങ്ങളിൽ നിന്ന് മൂല്യവർദ്ധിത ഭക്ഷ്യ ഉൽപ്പന്നങ്ങൾ ഉണ്ടാക്കി FSSAI അനുമതിയോടെ എങ്ങനെ വിപണനം ചെയ്യാം?',
    queryEn: 'How to start a small farm food-processing and value-added business with FSSAI registration?',
  },
];

export const KERALA_CROP_GUIDES: AgriCropGuide[] = [
  {
    id: 'coconut',
    nameEn: 'Coconut (Thengu)',
    nameMl: 'തെങ്ങ് (Coconut)',
    seasonEn: 'Planting: May–June (onset of monsoon) or September–October with irrigation',
    seasonMl: 'നടീൽ സമയം: മേയ്–ജൂൺ (മഴക്കാലാരംഭം) അല്ലെങ്കിൽ ജലസേചന സൗകര്യമുണ്ടെങ്കിൽ സെപ്റ്റംബർ–ഒക്ടോബർ',
    soilAndWaterEn: 'Well-drained sandy loam, red loam, or laterite soil; basin irrigation or drip in summer (Nov–May) with coconut husk mulching.',
    soilAndWaterMl: 'നീർവാർച്ചയുള്ള മണൽ കലർന്ന മണ്ണോ ലാറ്ററൈറ്റ് മണ്ണോ അനുയോജ്യം. വേനലിൽ തടത്തിൽ തൊണ്ട് അടുക്കി ഡ്രിപ്പ്/തട ജലസേചനം നൽകുക.',
    varietiesEn: 'WCT (West Coast Tall), Chandra Sankara, Kera Sankara, Chowghat Orange Dwarf (tender coconut).',
    varietiesMl: 'പശ്ചിമതീര നെടിയ ഇനം (WCT), ചന്ദ്രസങ്കര, കേരസങ്കര, ചാവക്കാട് ഓറഞ്ച് കുള്ളൻ (ഇളനീരിന്).',
    fertilizerOrganicEn: '25–50 kg organic manure/compost or green leaf manure per palm annually in circular basins; test soil before deciding NPK & magnesium.',
    fertilizerOrganicMl: 'വർഷത്തിൽ 25–50 കിലോ ജൈവവളം/കമ്പോസ്റ്റ് തടത്തിൽ നൽകുക. മണ്ണ് പരിശോധന പ്രകാരം മാത്രം രാസവളവും മഗ്നീഷ്യവും നിശ്ചയിക്കുക.',
    pestDiseaseIpmEn: 'Watch for Rhinoceros beetle, Red Palm Weevil, Eriophyid mite, and Bud Rot. Use pheromone traps, clean crown hygiene, and Metarhizium/neem cake; consult Krishi Bhavan for bud rot.',
    pestDiseaseIpmMl: 'കൊമ്പൻ ചെല്ലി, ചെമ്പൻ ചെല്ലി, മണ്ഡരി, കൂമ്പുചീയൽ എന്നിവ ശ്രദ്ധിക്കുക. ഫെറമോൺ കെണികൾ, വേപ്പിൻ പിണ്ണാക്ക്, മെറ്റാറൈസിയം എന്നിവ ഉപയോഗിക്കുക.',
    askPromptMl: 'തെങ്ങിന്റെ വളപ്രയോഗവും കൊമ്പൻ ചെല്ലി, കൂമ്പുചീയൽ പ്രതിരോധ മാർഗ്ഗങ്ങളും വിശദമാക്കാമോ?',
    askPromptEn: 'Explain coconut palm seasonal care, organic manuring, and pest prevention in Kerala.',
  },
  {
    id: 'rubber',
    nameEn: 'Rubber',
    nameMl: 'റബ്ബർ (Rubber)',
    seasonEn: 'Planting: June–July (Southwest monsoon); Rain-guarding before heavy rains',
    seasonMl: 'നടീൽ സമയം: ജൂൺ–ജൂലൈ; മഴക്കാലത്തിന് മുമ്പ് റെയിൻ ഗാർഡിംഗ് ഉറപ്പാക്കുക',
    soilAndWaterEn: 'Deep well-drained acidic laterite soils (pH 4.5–6.0) with contour terraces and cover crops (Mucuna / Pueraria) to stop erosion.',
    soilAndWaterMl: 'നീർവാർച്ചയുള്ള ആഴമുള്ള ലാറ്ററൈറ്റ് മണ്ണ് (pH 4.5–6.0). മണ്ണൊലിപ്പ് തടയാൻ തട്ടുകൾ തിരിച്ച് പയറുവർഗ്ഗ ആവരണവിളകൾ നടുക.',
    varietiesEn: 'RRII 105, RRII 414, RRII 430 (confirm clone suitability for your district with Rubber Board).',
    varietiesMl: 'RRII 105, RRII 414, RRII 430 (നിങ്ങളുടെ പ്രദേശത്തിന് അനുയോജ്യമായ ക്ലോൺ റബ്ബർ ബോർഡിൽ ഉറപ്പാക്കുക).',
    fertilizerOrganicEn: 'Apply compost in planting pits; follow Rubber Board soil/leaf test recommendations for immature and mature plantations.',
    fertilizerOrganicMl: 'നടീൽ കുഴികളിൽ ജൈവവളം ചേർക്കുക; വളർച്ചയുടെ ഘട്ടമനുസരിച്ച് റബ്ബർ ബോർഡ് മണ്ണ്/ഇല പരിശോധന പ്രകാരം വളം നൽകുക.',
    pestDiseaseIpmEn: 'Abnormal leaf fall and tapping panel dryness are common. Maintain clean tapping knives, proper tapping depth, and consult Rubber Board before monsoon spraying.',
    pestDiseaseIpmMl: 'അകാല ഇലകൊഴിച്ചിലും പട്ടമരവിപ്പും ശ്രദ്ധിക്കുക. ടാപ്പിംഗ് കത്തി ശുചിയായി സൂക്ഷിക്കുക; മഴക്കാല പ്രതിരോധത്തിന് റബ്ബർ ബോർഡ് നിർദ്ദേശം തേടുക.',
    askPromptMl: 'റബ്ബർ കൃഷിയിലെ അകാല ഇലകൊഴിച്ചിലും പട്ടമരവിപ്പും എങ്ങനെ തടയാം? റബ്ബർ ബോർഡ് സഹായങ്ങൾ എന്തൊക്കെ?',
    askPromptEn: 'How to prevent abnormal leaf fall and tapping panel dryness in rubber plantations?',
  },
  {
    id: 'pepper',
    nameEn: 'Black Pepper (Kurumulaku)',
    nameMl: 'കുരുമുളക് (Black Pepper)',
    seasonEn: 'Planting rooted cuttings: May–June on live standards (Erythrina, Glyricidia, Silver Oak) or coconut/arecanut palms',
    seasonMl: 'വേരുപിടിപ്പിച്ച വള്ളികൾ മേയ്–ജൂണിൽ മുരിക്ക്, ശീമക്കൊന്ന അല്ലെങ്കിൽ തെങ്ങ്/കമുക് താങ്ങുമരങ്ങളിൽ നടുക',
    soilAndWaterEn: 'Humus-rich well-drained soil. Good drainage during monsoon is critical to prevent root rot; light summer irrigation boosts spike setting.',
    soilAndWaterMl: 'ജൈവാംശമുള്ള നീർവാർച്ചയുള്ള മണ്ണ്. മഴക്കാലത്ത് വെള്ളം കെട്ടിനിൽക്കാതെ ശ്രദ്ധിക്കണം; വേനലിൽ നേരിയ നന കായ്ഫലം കൂട്ടും.',
    varietiesEn: 'Panniyur-1 to Panniyur-8, Karimunda, Subhakara, IISR Sreekara, IISR Thevam.',
    varietiesMl: 'പന്നിയൂർ 1–8, കരിമുണ്ട, ശുഭകര, IISR ശ്രീകര, IISR തേവം.',
    fertilizerOrganicEn: '10 kg compost/FYM + 1 kg neem cake enriched with Trichoderma per vine annually; apply lime if soil is strongly acidic.',
    fertilizerOrganicMl: 'ഒരു കൊടിക്ക് വർഷത്തിൽ 10 കിലോ ജൈവവളവും ട്രൈക്കോഡെർമ സമ്പുഷ്ടമാക്കിയ 1 കിലോ വേപ്പിൻ പിണ്ണാക്കും നൽകുക.',
    pestDiseaseIpmEn: 'Phytophthora Quick Wilt & Pollu beetle are major risks. Ensure drainage, shade regulation, Trichoderma-enriched organic matter, and KAU/Krishi Bhavan guidance before monsoon.',
    pestDiseaseIpmMl: 'ദ്രുതവാട്ടവും പൊള്ളുവണ്ടും പ്രധാന ഭീഷണിയാണ്. നീർവാർച്ച, തണൽ നിയന്ത്രണം, ട്രൈക്കോഡെർമ പ്രയോഗം എന്നിവ മഴയ്ക്ക് മുമ്പേ ചെയ്യുക.',
    askPromptMl: 'കുരുമുളക് കൃഷിയിൽ ട്രൈക്കോഡെർമയും വേപ്പിൻ പിണ്ണാക്കും ഉപയോഗിച്ച് ദ്രുതവാട്ടം എങ്ങനെ തടയാം?',
    askPromptEn: 'How to grow high-yield black pepper and prevent quick wilt using Trichoderma and drainage?',
  },
  {
    id: 'cardamom',
    nameEn: 'Cardamom (Elam)',
    nameMl: 'ഏലം (Cardamom)',
    seasonEn: 'High-range humid forest-shade crop (Idukki, Wayanad, Nelliyampathy); planting June–July',
    seasonMl: 'ഇടുക്കി, വയനാട് തുടങ്ങിയ ഹൈറേഞ്ച് തണൽ പ്രദേശങ്ങൾക്ക് അനുയോജ്യം; നടീൽ ജൂൺ–ജൂലൈ',
    soilAndWaterEn: 'Rich forest loam (pH 5.0–6.5) under filtered 50–60% shade; sprinkler/drip irrigation in dry spells; heavy organic mulching.',
    soilAndWaterMl: '50–60% തണലും ജൈവാംശവുമുള്ള മണ്ണ് (pH 5.0–6.5). വരണ്ട മാസങ്ങളിൽ സ്പ്രിംഗ്ളർ/ഡ്രിപ്പ് നനയും കരിയില പുതയും അത്യാവശ്യം.',
    varietiesEn: 'Njallani (Green Gold), ICRI-1, ICRI-2, IISR Avinash, IISR Vijetha (confirm with Spices Board).',
    varietiesMl: 'ഞള്ളാനി, ICRI-1, ICRI-2, IISR അവിനാഷ്, IISR വിജേത (സ്പൈസസ് ബോർഡ് നിർദ്ദേശം തേടുക).',
    fertilizerOrganicEn: 'Well-rotted farmyard manure/vermicompost + leaf litter mulch; split nutrient doses based on Spices Board soil testing.',
    fertilizerOrganicMl: 'നന്നായി അഴുകിയ ചാണകപ്പൊടി/മണ്ണിര കമ്പോസ്റ്റ് + കരിയില പുത. സ്പൈസസ് ബോർഡ് മണ്ണ് പരിശോധന പ്രകാരം വളം നൽകുക.',
    pestDiseaseIpmEn: 'Watch for Thrips, Shoot/Capsule Borer, Azhukal (capsule rot), and Katte viral disease. Remove infected clumps early, regulate shade, and keep bee pollinators safe.',
    pestDiseaseIpmMl: 'ഇലപ്പേൻ, തണ്ടുതുരപ്പൻ, അഴുകൽ, കട്ടെ വൈറസ് എന്നിവ ശ്രദ്ധിക്കുക. രോഗം ബാധിച്ച ചെടികൾ മാറ്റുക; പരാഗണത്തിന് തേനീച്ചകളെ സംരക്ഷിക്കുക.',
    askPromptMl: 'ഏലം കൃഷിയിൽ അഴുകൽ രോഗവും തണ്ടുതുരപ്പനും എങ്ങനെ നിയന്ത്രിക്കാം? സ്പൈസസ് ബോർഡ് സേവനങ്ങൾ എന്തൊക്കെ?',
    askPromptEn: 'Explain cardamom shade management, capsule rot prevention, and Spices Board support.',
  },
  {
    id: 'paddy',
    nameEn: 'Paddy (Nellu / Rice)',
    nameMl: 'നെല്ല് (Paddy)',
    seasonEn: 'Virippu (Apr–May), Mundakan (Sep–Oct), Puncha (Dec–Jan) — plus Pokkali & Kaipad saline systems',
    seasonMl: 'വിരിപ്പ് (ഏപ്രിൽ–മേയ്), മുണ്ടകൻ (സെപ്റ്റംബർ–ഒക്ടോബർ), പുഞ്ച (ഡിസംബർ–ജനുവരി) · പൊക്കാളി & കൈപ്പാട്',
    soilAndWaterEn: 'Clayey/alluvial wetland soils; maintain 2–5 cm shallow water during vegetative/flowering stages and drain before harvest.',
    soilAndWaterMl: 'കളിമൺ/എക്കൽ നിലങ്ങൾ; വളർച്ചാ-പൂവിടൽ ഘട്ടങ്ങളിൽ 2–5 സെ.മീ വെള്ളം നിലനിർത്തി കൊയ്ത്തിന് മുമ്പ് വാർത്തുവിടുക.',
    varietiesEn: 'Uma (MO-16), Jyothi, Jaya, Matta Triveni, Prathyasha, Vyttila Pokkali varieties (KAU).',
    varietiesMl: 'ഉമ (MO-16), ജ്യോതി, ജയ, മട്ട ത്രിവേണി, പ്രത്യാശ, വൈറ്റില പൊക്കാളി ഇനങ്ങൾ (KAU).',
    fertilizerOrganicEn: 'Green manuring (Daincha/Cowpea) before puddling, Azolla bio-fertilizer, and split application per KAU Package of Practices.',
    fertilizerOrganicMl: 'നിലമൊരുക്കുമ്പോൾ ഡൈഞ്ച/പയർ പച്ചിലവളവും അസോള ജൈവവളവും ഉപയോഗിക്കുക; KAU ശുപാർശ പ്രകാരം വളം നൽകുക.',
    pestDiseaseIpmEn: 'Brown Plant Hopper (BPH), Leaf Folder, Stem Borer, and Blast/Sheath Blight. Use light/pheromone traps, Trichogramma egg cards, and Pseudomonas seed treatment.',
    pestDiseaseIpmMl: 'മുഞ്ഞ, ഇലചുരുട്ടി, തണ്ടുതുരപ്പൻ, പോളരോഗം എന്നിവയ്ക്ക് സ്യൂഡോമോണാസ് വിത്തുപചാരം, ഫെറമോൺ കെണികൾ, ട്രൈക്കോഗ്രാമ കാർഡുകൾ ഉപയോഗിക്കുക.',
    askPromptMl: 'നെൽകൃഷിയിൽ ഉമ/ജ്യോതി ഇനങ്ങളുടെ വിത്തുപചാരവും മുഞ്ഞ, ഇലചുരുട്ടി ജൈവ നിയന്ത്രണവും പറയാമോ?',
    askPromptEn: 'Give Kerala paddy cultivation tips for Uma/Jyothi varieties and organic BPH/leaf folder IPM.',
  },
  {
    id: 'banana',
    nameEn: 'Banana (Vazha)',
    nameMl: 'വാഴ (Banana)',
    seasonEn: 'Nendran: Sep–Oct (Onam crop) or Apr–May; Tissue-culture plants grow uniformly year-round with irrigation',
    seasonMl: 'നേന്ത്രൻ: സെപ്റ്റംബർ–ഒക്ടോബർ (ഓണക്കൃഷി) അല്ലെങ്കിൽ ഏപ്രിൽ–മേയ്; ടിഷ്യുകൾച്ചർ തൈകൾ നനയുണ്ടെങ്കിൽ എപ്പോഴും നടാം',
    soilAndWaterEn: 'Fertile well-drained loam; consistent moisture through drip irrigation + thick organic mulching; prop bunches against wind.',
    soilAndWaterMl: 'നീർവാർച്ചയുള്ള ഫലഭൂയിഷ്ഠമായ മണ്ണ്. ഡ്രിപ്പ് നനയും പുതയിടലും നൽകുക; കാറ്റിൽ വീഴാതിരിക്കാൻ താങ്ങ് കൊടുക്കുക.',
    varietiesEn: 'Nendran (Chengalikodan, Quintal), Robusta, Poovan, Njalipoovan, Grand Naine, Red Banana.',
    varietiesMl: 'നേന്ത്രൻ (ചെങ്ങാലിക്കോടൻ), ഞാലിപ്പൂവൻ, പൂവൻ, റോബസ്റ്റ, ഗ്രാൻഡ് നൈൻ, ചെങ്കദളി.',
    fertilizerOrganicEn: '10–15 kg compost/cow dung + ash/neem cake in pits; apply Pseudomonas & VAM for healthy roots.',
    fertilizerOrganicMl: 'കുഴികളിൽ 10–15 കിലോ ചാണകം/കമ്പോസ്റ്റ് + വേപ്പിൻ പിണ്ണാക്ക്; വേരുകളുടെ ആരോഗ്യത്തിന് സ്യൂഡോമോണാസ്, VAM എന്നിവ നൽകുക.',
    pestDiseaseIpmEn: 'Pseudostem weevil (Pindi Puzhu), Sigatoka leaf spot, and Bunchy Top virus. Use clean suckers/tissue culture, trap old stems, and remove Bunchy Top plants immediately.',
    pestDiseaseIpmMl: 'പിണ്ടിപ്പുഴു, ഇലപ്പുള്ളി, കുറുനാമ്പ് രോഗം എന്നിവ ശ്രദ്ധിക്കുക. രോഗമില്ലാത്ത കന്നുകൾ നടുക; കുറുനാമ്പ് കണ്ടാൽ ഉടൻ നശിപ്പിക്കുക.',
    askPromptMl: 'നേന്ത്രവാഴ കൃഷിയിൽ പിണ്ടിപ്പുഴുവും ഇലപ്പുള്ളി രോഗവും തടയാനുള്ള ജൈവ മാർഗ്ഗങ്ങൾ എന്തൊക്കെ?',
    askPromptEn: 'How to prevent banana pseudostem weevil and Sigatoka leaf spot in Kerala Nendran farming?',
  },
  {
    id: 'vegetables',
    nameEn: 'Vegetables (Pachakkarikal)',
    nameMl: 'പച്ചക്കറികൾ (Vegetables)',
    seasonEn: 'Cool-season & post-monsoon (Sep–Feb) is ideal; rain-shelters allow year-round terrace & homestead farming',
    seasonMl: 'സെപ്റ്റംബർ–ഫെബ്രുവരി ഏറ്റവും അനുയോജ്യം; മഴമറയിൽ വർഷം മുഴുവൻ ടെറസ്/അടുക്കളത്തോട്ട കൃഷി ചെയ്യാം',
    soilAndWaterEn: 'Grow-bag mix: 1:1:1 soil, coir pith/sand, and compost/vermicompost + Trichoderma; daily gentle watering without waterlogging.',
    soilAndWaterMl: 'ഗ്രോബാഗിൽ മണ്ണ്, ചകിരിച്ചോറ്, ചാണകപ്പൊടി/കമ്പോസ്റ്റ് തുല്യ അളവിൽ + ട്രൈക്കോഡെർമ; വെള്ളം കെട്ടിനിൽക്കാതെ നനയ്ക്കുക.',
    varietiesEn: 'KAU varieties: Vellayani Jyothika (cowpea), Haritha (brinjal), Anugraha (chilli), Sakthi (tomato), Arun (amaranthus), Preethi (bitter gourd).',
    varietiesMl: 'KAU ഇനങ്ങൾ: വെള്ളായണി ജ്യോതിക (പയർ), ഹരിത (വഴുതന), അനുഗ്രഹ (മുളക്), അരുൺ (ചീര), പ്രീതി (പാവൽ).',
    fertilizerOrganicEn: 'Weekly diluted cow dung slurry / panchagavya / fish amino acid + wood ash & bone meal at flowering.',
    fertilizerOrganicMl: 'ആഴ്ചയിലൊരിക്കൽ ചാണകത്തെളി, ഫിഷ് അമിനോ ആസിഡ്, പഞ്ചഗവ്യം; പൂവിടുമ്പോൾ ചാരവും എല്ലുപൊടിയും നൽകുക.',
    pestDiseaseIpmEn: 'Fruit fly (use cue-lure / banana traps), aphids & whiteflies (yellow sticky traps + neem oil-garlic-soap emulsion), bacterial wilt (grafted seedlings + Pseudomonas).',
    pestDiseaseIpmMl: 'കായീച്ചയ്ക്ക് ഫെറമോൺ/പഴക്കെണികൾ, വെള്ളീച്ചയ്ക്ക് മഞ്ഞക്കെണിയും വേപ്പെണ്ണ-വെളുത്തുള്ളി മിശ്രിതവും, വാട്ടത്തിന് സ്യൂഡോമോണാസും ഉപയോഗിക്കുക.',
    askPromptMl: 'ടെറസിലും അടുക്കളത്തോട്ടത്തിലും ജൈവ പച്ചക്കറി കൃഷിയും കീടനിയന്ത്രണവും എങ്ങനെ വിജയകരമാക്കാം?',
    askPromptEn: 'Give a complete terrace and homestead organic vegetable gardening guide for Kerala.',
  },
  {
    id: 'fruits',
    nameEn: 'Tropical Fruits (Pazhavargangal)',
    nameMl: 'പഴവർഗ്ഗങ്ങൾ (Fruits)',
    seasonEn: 'Mango, Jackfruit, Rambutan, Mangosteen, Guava, Papaya, Pineapple, Passion Fruit — plant layered/grafted saplings in June–Aug',
    seasonMl: 'മാവ്, പ്ലാവ്, റംബുട്ടാൻ, മാംഗോസ്റ്റീൻ, പേര, പപ്പായ, പൈനാപ്പിൾ, പാഷൻ ഫ്രൂട്ട് — ഗ്രാഫ്റ്റ്/ലെയർ തൈകൾ ജൂൺ–ഓഗസ്റ്റിൽ നടാം',
    soilAndWaterEn: 'Deep well-drained pits (60–75 cm) enriched with compost; protect young grafts from harsh summer sun; prune for airflow.',
    soilAndWaterMl: 'നീർവാർച്ചയുള്ള ആഴമുള്ള കുഴികളിൽ ജൈവവളം നിറച്ച് നടുക; തൈകൾക്ക് വേനലിൽ തണലും ക്രമമായ കൊമ്പുകോതലും നൽകുക.',
    varietiesEn: 'Prior, Moovandan, Malgoa (mango); Vietnam Super Early, Varikka (jackfruit); N18 (rambutan); Red Lady (papaya); Mauritius (pineapple).',
    varietiesMl: 'പ്രിയൂർ, മൂവാണ്ടൻ (മാവ്), വിയറ്റ്നാം ഏർളി/വരിക്ക (പ്ലാവ്), N18 (റംബുട്ടാൻ), റെഡ് ലേഡി (പപ്പായ), മൗറീഷ്യസ് (പൈനാപ്പിൾ).',
    fertilizerOrganicEn: 'Generous compost + neem cake + bone meal before monsoon and post-harvest; bio-fertilizers improve fruit sweetness and root vigor.',
    fertilizerOrganicMl: 'മഴയ്ക്ക് മുമ്പും വിളവെടുപ്പിന് ശേഷവും ജൈവവളവും വേപ്പിൻ പിണ്ണാക്കും എല്ലുപൊടിയും നൽകുക.',
    pestDiseaseIpmEn: 'Bag developing fruits (guava/mango/jackfruit) to stop fruit flies without chemicals; use pheromone traps and remove fallen infested fruits.',
    pestDiseaseIpmMl: 'കായീച്ചയെ രാസവസ്തുക്കളില്ലാതെ തടയാൻ പേര, മാങ്ങ തുടങ്ങിയവയ്ക്ക് കവറിംഗ് ചെയ്യുക; വീണുപോയ കായ്കൾ നശിപ്പിക്കുക.',
    askPromptMl: 'കേരളത്തിൽ റംബുട്ടാൻ, വിയറ്റ്നാം ഏർളി പ്ലാവ്, മാവ് എന്നിവയുടെ പരിപാലനവും കായീച്ച നിയന്ത്രണവും പറയാമോ?',
    askPromptEn: 'How to cultivate rambutan, jackfruit, mango, and papaya profitably in Kerala?',
  },
];

export const AGRI_PRACTICE_GUIDES: AgriPracticeGuide[] = [
  {
    id: 'modern-agritech',
    group: 'modern_soil',
    titleEn: 'Modern Farming Methods & Agri-Tech',
    titleMl: 'ആധുനിക കൃഷിരീതികളും സാങ്കേതികവിദ്യയും',
    summaryEn: 'Precision farming, rain shelters, polyhouses, hydroponics, and smart soil/weather monitoring for higher yield in small plots.',
    summaryMl: 'കുറഞ്ഞ സ്ഥലത്ത് കൂടുതൽ വിളവ് നേടാൻ മഴമറ, പോളിഹൗസ്, കൃത്യതാ കൃഷി, ഹൈഡ്രോപോണിക്സ്, സ്മാർട്ട് സെൻസറുകൾ.',
    stepsEn: [
      'Start with low-cost UV-sheet rain shelters for high-value vegetables (tomato, salad cucumber, capsicum) during Kerala monsoons.',
      'Combine raised beds, plastic/organic mulching, and drip fertigation (Precision Farming) to cut water and weed costs.',
      'Explore hydroponics or vertical towers for leafy greens in urban homes; validate unit economics before scaling commercially.',
      'Check Krishi Bhavan / SHM (State Horticulture Mission) for current protected-cultivation training before investing.',
    ],
    stepsMl: [
      'മഴക്കാലത്തും പച്ചക്കറികൾ വിളയിക്കാൻ കുറഞ്ഞ ചെലവിലുള്ള UV ഷീറ്റ് മഴമറകളിൽ നിന്ന് തുടങ്ങാം.',
      'ഉയർന്ന തടങ്ങൾ, പുതയിടൽ, ഡ്രിപ്പ് ഫെർട്ടിഗേഷൻ എന്നിവ ചേർന്ന കൃത്യതാ കൃഷി വെള്ളവും കളശല്യവും കുറയ്ക്കും.',
      'നഗരങ്ങളിലെ വീടുകളിൽ ഇലക്കറികൾക്കായി ഹൈഡ്രോപോണിക്സ് / വെർട്ടിക്കൽ കൃഷി പരീക്ഷിക്കാം.',
      'വലിയ മുതൽമുടക്കിന് മുമ്പ് കൃഷിഭവൻ / ഹോർട്ടികൾച്ചർ മിഷൻ വഴി പരിശീലനവും നിലവിലെ സബ്സിഡിയും ഉറപ്പാക്കുക.',
    ],
    portalUrl: 'https://aims.kerala.gov.in/',
    portalLabel: 'AIMS Kerala',
    askPromptMl: 'കേരളത്തിൽ മഴമറ കൃഷിയും കൃത്യതാ കൃഷിയും കുറഞ്ഞ ചെലവിൽ എങ്ങനെ തുടങ്ങാം?',
    askPromptEn: 'How to start rain-shelter and precision farming affordably in Kerala?',
  },
  {
    id: 'soil-testing-health',
    group: 'modern_soil',
    titleEn: 'Soil Testing & Soil Improvement',
    titleMl: 'മണ്ണ് പരിശോധനയും മണ്ണിന്റെ ആരോഗ്യവും',
    summaryEn: 'Most Kerala soils are acidic laterite. Testing soil pH and nutrients saves fertilizer money and boosts crop uptake.',
    summaryMl: 'കേരളത്തിലെ മിക്ക മണ്ണും അമ്ലത്വമുള്ളതാണ്. മണ്ണ് പരിശോധിച്ചാൽ വളച്ചെലവ് കുറയ്ക്കാനും വിളവ് കൂട്ടാനും കഴിയും.',
    stepsEn: [
      'Collect soil samples in a V-shape (15 cm depth for seasonal crops, 30 cm for trees) from 8–10 spots in your plot, mix, shade-dry, and take ~500 g.',
      'Submit the sample at your nearest Krishi Bhavan or District Soil Testing Laboratory for a Soil Health Card.',
      'If pH is below 5.5, apply agricultural lime or dolomite as advised in the test report, leaving 14 days before applying fertilizers.',
      'Build organic carbon using compost, green leaf manure, biochar, and crop residue mulching.',
    ],
    stepsMl: [
      'കൃഷിയിടത്തിന്റെ 8–10 ഭാഗങ്ങളിൽ നിന്ന് V ആകൃതിയിൽ (15–30 സെ.മീ ആഴത്തിൽ) മണ്ണെടുത്ത് കലർത്തി തണലിൽ ഉണക്കി 500 ഗ്രാം എടുക്കുക.',
      'ഈ സാമ്പിൾ അടുത്തുള്ള കൃഷിഭവനിലോ ജില്ലാ മണ്ണ് പരിശോധന ലാബിലോ നൽകി സോയിൽ ഹെൽത്ത് കാർഡ് നേടുക.',
      'pH 5.5-ൽ താഴെയാണെങ്കിൽ റിപ്പോർട്ട് പ്രകാരം കുമ്മായം/ഡോളോമൈറ്റ് ഇടുക; 14 ദിവസത്തിന് ശേഷമേ വളം നൽകാവൂ.',
      'കമ്പോസ്റ്റ്, പച്ചിലവളം, പുതയിടൽ എന്നിവയിലൂടെ മണ്ണിലെ ജൈവാംശം തുടർച്ചയായി വർദ്ധിപ്പിക്കുക.',
    ],
    portalUrl: 'https://soilhealth.dac.gov.in/',
    portalLabel: 'Soil Health Card',
    askPromptMl: 'മണ്ണ് പരിശോധനയ്ക്കായി സാമ്പിൾ എങ്ങനെ ശേഖരിക്കണം? അമ്ലത്വമുള്ള മണ്ണ് എങ്ങനെ മെച്ചപ്പെടുത്താം?',
    askPromptEn: 'How to collect a farm soil sample for testing and correct acidic soil pH?',
  },
  {
    id: 'organic-biofertilizers',
    group: 'organic_pest',
    titleEn: 'Fertilizers, Organic Farming & Bio-Fertilizers',
    titleMl: 'വളപ്രയോഗം, ജൈവകൃഷി & ജീവാണുവളങ്ങൾ',
    summaryEn: 'Combine composting, vermicompost, and beneficial microbes like Trichoderma, Pseudomonas, and Azospirillum safely.',
    summaryMl: 'കമ്പോസ്റ്റ്, മണ്ണിര കമ്പോസ്റ്റ്, ട്രൈക്കോഡെർമ, സ്യൂഡോമോണാസ്, അസോസ്പൈറില്ലം എന്നിവ ശാസ്ത്രീയമായി ഉപയോഗിക്കാം.',
    stepsEn: [
      'Prepare nutrient-rich vermicompost or pipe/ring compost from kitchen waste, cow dung, and dry leaves.',
      'Enrich 90 kg cow dung + 10 kg neem cake with 1 kg Trichoderma viride in shade for 15 days to protect roots from fungal rot.',
      'Never mix bio-fertilizers (Pseudomonas, Azospirillum, Rhizobium, VAM) directly with chemical fertilizers or fungicides — keep a 10–14 day gap.',
      'Use soil-test-based balanced nutrition; avoid over-applying urea, which invites sucking pests and lodging.',
    ],
    stepsMl: [
      'അടുക്കള മാലിന്യം, ചാണകം, കരിയില എന്നിവ ചേർത്ത് മണ്ണിര കമ്പോസ്റ്റോ റിംഗ് കമ്പോസ്റ്റോ തയ്യാറാക്കാം.',
      '90 കിലോ ചാണകപ്പൊടി + 10 കിലോ വേപ്പിൻ പിണ്ണാക്ക് + 1 കിലോ ട്രൈക്കോഡെർമ തണലിൽ 15 ദിവസം വച്ച് സമ്പുഷ്ടമാക്കാം.',
      'ജീവാണുവളങ്ങൾ (സ്യൂഡോമോണാസ്, അസോസ്പൈറില്ലം, VAM) രാസവളങ്ങളുമായോ കുമിൾനാശിനികളുമായോ ചേർത്ത് ഇടരുത് (10–14 ദിവസം ഇടവേള വയ്ക്കുക).',
      'മണ്ണ് പരിശോധന പ്രകാരം മാത്രം രാസവളം ഉപയോഗിക്കുക; അമിത യൂറിയ കീടബാധ വർദ്ധിപ്പിക്കും.',
    ],
    portalUrl: 'https://kau.in/',
    portalLabel: 'KAU Kerala',
    askPromptMl: 'ട്രൈക്കോഡെർമ സമ്പുഷ്ടീകരണവും ജീവാണുവളങ്ങളുടെ ശരിയായ ഉപയോഗവും വിശദമാക്കാമോ?',
    askPromptEn: 'How do I enrich organic manure with Trichoderma and use bio-fertilizers properly?',
  },
  {
    id: 'pest-disease-ipm',
    group: 'organic_pest',
    titleEn: 'Pest & Disease Identification & IPM',
    titleMl: 'കീട-രോഗ തിരിച്ചറിയലും നിയന്ത്രണവും (IPM)',
    summaryEn: 'Follow safe Integrated Pest Management: early scouting, traps, bio-controls, and expert Krishi Bhavan verification.',
    summaryMl: 'നേരത്തെയുള്ള നിരീക്ഷണം, കെണികൾ, ജൈവ നിയന്ത്രണം, കൃഷിഭവൻ വിദഗ്ധ പരിശോധന എന്നിവയിലൂടെ സുരക്ഷിത കീടനിയന്ത്രണം.',
    stepsEn: [
      'Inspect leaf undersides, shoots, and stems twice a week early in the morning to catch pests before outbreaks.',
      'Use mechanical & trap controls first: yellow/blue sticky traps (whiteflies/thrips), pheromone traps (fruit fly/rhinoceros beetle), and fruit bagging.',
      'Try safe bio-sprays like neem oil-garlic-soap emulsion, Beauveria, Verticillium, or Pseudomonas fluorescence in late afternoon (never midday sun).',
      'If infection spreads rapidly, take a clear leaf/stem sample to your Krishi Bhavan or KVK before using any chemical pesticide; always wear gloves/mask and observe waiting periods.',
    ],
    stepsMl: [
      'ആഴ്ചയിൽ രണ്ടുതവണ രാവിലെ ഇലകളുടെ അടിവശവും തണ്ടും പരിശോധിച്ചാൽ കീടബാധ തുടക്കത്തിലേ കണ്ടെത്താം.',
      'ആദ്യം സുരക്ഷിത കെണികൾ: മഞ്ഞ/നീല ഒട്ടുകെണികൾ, ഫെറമോൺ കെണികൾ, പഴക്കെണികൾ, കായ് കവറിംഗ്.',
      'വേപ്പെണ്ണ-വെളുത്തുള്ളി-സോപ്പ് ലായനി, ബ്യൂവേറിയ, വെർട്ടിസീലിയം, സ്യൂഡോമോണാസ് എന്നിവ വൈകുന്നേരങ്ങളിൽ മാത്രം തളിക്കുക.',
      'രോഗം വ്യാപിച്ചാൽ സാമ്പിൾ കൃഷിഭവനിലോ KVK-യിലോ കാണിച്ച് മാത്രം മരുന്ന് തിരഞ്ഞെടുക്കുക; കയ്യുറയും മാസ്കും നിർബന്ധം.',
    ],
    askPromptMl: 'എന്റെ വിളയിലെ ഇലമഞ്ഞളിപ്പും കീടബാധയും എങ്ങനെ തിരിച്ചറിഞ്ഞ് ജൈവരീതിയിൽ നിയന്ത്രിക്കാം?',
    askPromptEn: 'How can I identify crop pests and apply safe Integrated Pest Management steps?',
  },
  {
    id: 'irrigation-water',
    group: 'irrigation_machinery',
    titleEn: 'Irrigation & Water Conservation',
    titleMl: 'ജലസേചനവും ജലസംരക്ഷണവും',
    summaryEn: 'Save up to 50–60% farm water using drip irrigation, micro-sprinklers, mulching, and monsoon well recharging.',
    summaryMl: 'ഡ്രിപ്പ് നന, മൈക്രോ സ്പ്രിംഗ്ളർ, പുതയിടൽ, കിണർ റീചാർജിംഗ് എന്നിവയിലൂടെ കൃഷിക്ക് 50–60% വരെ വെള്ളം ലാഭിക്കാം.',
    stepsEn: [
      'Use drip irrigation for coconut, banana, pepper, and vegetables to deliver water directly to roots with minimal evaporation.',
      'Cover soil around stems with dry leaves, coconut husks, or coir pith mulch before summer begins in December.',
      'Dig contour trenches, recharge pits, or farm ponds in sloped land to capture Kerala monsoon rain and replenish borewells/open wells.',
      'Check PMKSY (Per Drop More Crop) micro-irrigation assistance via AIMS Kerala / local Krishi Bhavan.',
    ],
    stepsMl: [
      'തെങ്ങ്, വാഴ, കുരുമുളക്, പച്ചക്കറി എന്നിവയ്ക്ക് തുള്ളിനന (Drip) നൽകിയാൽ ബാഷ്പീകരണം കുറച്ച് വെള്ളം ലാഭിക്കാം.',
      'ഡിസംബർ മുതൽ തടങ്ങളിൽ കരിയില, തൊണ്ട്, ചകിരിച്ചോറ് എന്നിവകൊണ്ട് പുതയിടുക.',
      'ചരിവുള്ള ഭൂമിയിൽ മഴക്കുഴികളും കിണർ റീചാർജിംഗും ചെയ്താൽ വേനലിൽ ജലക്ഷാമം ഒഴിവാക്കാം.',
      'PMKSY മൈക്രോ-ഇറിഗേഷൻ സബ്സിഡി വിവരങ്ങൾക്ക് കൃഷിഭവൻ / AIMS പോർട്ടൽ പരിശോധിക്കുക.',
    ],
    portalUrl: 'https://pmksy.gov.in/',
    portalLabel: 'PMKSY Portal',
    askPromptMl: 'എന്റെ കൃഷിയിടത്തിൽ തുള്ളിനനയും (Drip) മഴക്കുഴിയും എങ്ങനെ ചെയ്യാം? സബ്സിഡി ഉണ്ടോ?',
    askPromptEn: 'How to set up drip irrigation and rainwater conservation on a small Kerala farm?',
  },
  {
    id: 'machinery-equipment',
    group: 'irrigation_machinery',
    titleEn: 'Agricultural Machinery & Equipment',
    titleMl: 'കാർഷിക യന്ത്രങ്ങളും ഉപകരണങ്ങളും',
    summaryEn: 'Reduce labour shortages with power tillers, brush cutters, coconut tree climbers, sprayers, and custom hiring centres.',
    summaryMl: 'തൊഴിലാളി ക്ഷാമം മറികടക്കാൻ പവർ ടില്ലർ, ബ്രഷ് കട്ടർ, തെങ്ങുകയറ്റ യന്ത്രം, സ്പ്രേയറുകൾ, കസ്റ്റം ഹയറിംഗ് കേന്ദ്രങ്ങൾ.',
    stepsEn: [
      'For small farms, rent costly tools (power tiller, mini harvester, shredder) from Krishi Bhavan / Karshika Karma Sena / Agro Service Centres before buying.',
      'Battery-operated knapsack sprayers, brush cutters, and mechanical coconut climbers cut daily farm effort safely.',
      'Explore SMAM (Sub-Mission on Agricultural Mechanization) portal and AIMS Kerala for current machinery subsidy windows — confirm eligibility before purchase.',
    ],
    stepsMl: [
      'ചെറുകിട കർഷകർക്ക് പവർ ടില്ലർ, കൊയ്ത്തുയന്ത്രം തുടങ്ങിയവ കാർഷിക കർമ്മസേന / അഗ്രോ സർവീസ് സെന്ററുകളിൽ നിന്ന് വാടകയ്ക്ക് എടുക്കാം.',
      'ബാറ്ററി സ്പ്രേയർ, ബ്രഷ് കട്ടർ, തെങ്ങുകയറ്റ യന്ത്രം എന്നിവ ദിവസച്ചെലവ് കുറയ്ക്കാൻ സഹായിക്കും.',
      'യന്ത്രങ്ങൾ വാങ്ങുന്നതിന് മുമ്പ് SMAM പോർട്ടലിലും കൃഷിഭവനിലും നിലവിലെ സബ്സിഡി മാനദണ്ഡങ്ങൾ ഉറപ്പാക്കുക.',
    ],
    portalUrl: 'https://agrimachinery.nic.in/',
    portalLabel: 'SMAM Machinery',
    askPromptMl: 'കാർഷിക യന്ത്രങ്ങൾ വാടകയ്ക്കെടുക്കാനും SMAM സബ്സിഡി വഴി വാങ്ങാനും എന്താണ് നടപടിക്രമം?',
    askPromptEn: 'How to rent farm machines or check SMAM agricultural machinery subsidies in Kerala?',
  },
  {
    id: 'dairy-poultry-fish',
    group: 'livestock_allied',
    titleEn: 'Dairy, Poultry, Fish Farming & Animal Husbandry',
    titleMl: 'ക്ഷീരകൃഷി, കോഴിവളർത്തൽ, മത്സ്യകൃഷി & മൃഗസംരക്ഷണം',
    summaryEn: 'Steady monthly farm income from dairy cattle/goats, backyard poultry, and pond or biofloc aquaculture.',
    summaryMl: 'സ്ഥിരമായ മാസവരുമാനത്തിന് പശു/ആട് വളർത്തൽ, വീട്ടുമുറ്റ കോഴിവളർത്തൽ, കുളം/ബയോഫ്ലോക്ക് മത്സ്യകൃഷി.',
    stepsEn: [
      'Dairy & Goats: Keep sheds airy, dry, and clean; grow CO-3/CO-4/Super Napier green fodder to cut feed costs; maintain timely vaccinations via local Veterinary Hospital.',
      'Poultry: Start with hardy breeds like Gramasree, Gramalakshmi, or BV-380; ensure predator-proof coops, clean water, and biosecurity.',
      'Fish Farming: Tilapia, Pearl Spot (Karimeen), Catla, Rohu, or Murrel work well in lined ponds/tanks; monitor dissolved oxygen, ammonia, and pH daily.',
      'Contact Dairy Development Dept / Milma, KVASU, or Kerala Fisheries Dept (PMMSY) for verified training before large investment.',
    ],
    stepsMl: [
      'ക്ഷീരകൃഷി & ആട്: വായുസഞ്ചാരമുള്ള വൃത്തിയുള്ള തൊഴുത്ത്, CO-3/സൂപ്പർ നേപ്പിയർ തീറ്റപ്പുൽ കൃഷി, കൃത്യമായ വാക്സിനേഷൻ.',
      'കോഴിവളർത്തൽ: ഗ്രാമശ്രീ, ഗ്രാമലക്ഷ്മി, BV-380 ഇനങ്ങൾ അനുയോജ്യം; ശുദ്ധജലവും സുരക്ഷിത കൂടും ഉറപ്പാക്കുക.',
      'മത്സ്യകൃഷി: തിലാപ്പിയ, കരിമീൻ, കട്ല, രോഹു തുടങ്ങിയവയ്ക്ക് വെള്ളത്തിന്റെ pH, ഓക്സിജൻ, അമോണിയ എന്നിവ നിത്യവും പരിശോധിക്കുക.',
      'വലിയ സംരംഭത്തിന് മുമ്പ് ക്ഷീരവികസന വകുപ്പ്, മിൽമ, KVASU അല്ലെങ്കിൽ ഫിഷറീസ് വകുപ്പ് പരിശീലനം നേടുക.',
    ],
    portalUrl: 'https://www.kvasu.ac.in/',
    portalLabel: 'KVASU Kerala',
    askPromptMl: 'പശുവളർത്തൽ, കോഴിവളർത്തൽ അല്ലെങ്കിൽ ബയോഫ്ലോക്ക് മത്സ്യകൃഷി എങ്ങനെ ലാഭകരമായി തുടങ്ങാം?',
    askPromptEn: 'How to start profitable dairy, backyard poultry, or fish farming in Kerala?',
  },
  {
    id: 'mushroom-beekeeping',
    group: 'livestock_allied',
    titleEn: 'Mushroom Cultivation & Beekeeping',
    titleMl: 'കൂൺകൃഷിയും തേനീച്ച വളർത്തലും',
    summaryEn: 'Low-space, high-return homestead ventures ideal for families, youth, and women entrepreneurs.',
    summaryMl: 'കുറഞ്ഞ സ്ഥലത്തും മുതൽമുടക്കിലും മികച്ച വരുമാനം നൽകുന്ന കൂൺകൃഷിയും തേനീച്ച വളർത്തലും.',
    stepsEn: [
      'Mushroom Farming: Oyster (Chippikkoon) and Milky mushrooms thrive in Kerala humidity using sterilized paddy straw or sawdust beds and quality spawn from KAU/KVK.',
      'Maintain strict room hygiene, filtered light, and 80–85% humidity; plan local grocery/home-delivery buyers before scaling up.',
      'Beekeeping: Indian honeybee (Apis cerana indica) and Stingless bees (Cheruthen) fit rubber, coconut, and spice farms, boosting crop pollination too.',
      'Get hands-on 2–5 day training at your District KVK, Kerala Khadi Board, or Horticorp before purchasing bee boxes.',
    ],
    stepsMl: [
      'കൂൺകൃഷി: ചിപ്പിക്കൂൺ, പാൽകൂൺ എന്നിവ കേരളത്തിലെ കാലാവസ്ഥയ്ക്ക് അനുയോജ്യം; KAU/KVK-യിൽ നിന്ന് ഗുണമേന്മയുള്ള വിത്ത് വാങ്ങുക.',
      'മുറിയുടെ ശുചിത്വവും 80–85% ഈർപ്പവും നിലനിർത്തുക; പ്രാദേശിക വിപണനം നേരത്തെ ഉറപ്പാക്കുക.',
      'തേനീച്ച വളർത്തൽ: ഇന്ത്യൻ തേനീച്ചയും ചെറുതേനീച്ചയും റബ്ബർ-തെങ്ങ് തോട്ടങ്ങൾക്ക് അനുയോജ്യം; വിളകളുടെ പരാഗണവും കൂടും.',
      'തുടങ്ങുന്നതിന് മുമ്പ് KVK, ഖാദി ബോർഡ് അല്ലെങ്കിൽ ഹോർട്ടികോർപ്പ് വഴി പ്രായോഗിക പരിശീലനം നേടുക.',
    ],
    portalUrl: 'https://www.horticorp.kerala.gov.in/',
    portalLabel: 'Horticorp Kerala',
    askPromptMl: 'വീട്ടിൽ ചിപ്പിക്കൂൺ കൃഷിയും ചെറുതേനീച്ച വളർത്തലും തുടങ്ങാനുള്ള ചെലവും പരിശീലന കേന്ദ്രങ്ങളും പറയാമോ?',
    askPromptEn: 'Explain how to start oyster mushroom farming and stingless beekeeping in Kerala.',
  },
  {
    id: 'weather-business',
    group: 'weather_business',
    titleEn: 'Weather-Smart Farming, Food Processing & Marketing',
    titleMl: 'കാലാവസ്ഥാ നിർദ്ദേശങ്ങൾ, മൂല്യവർദ്ധനവ് & വിപണനം',
    summaryEn: 'Protect harvests from erratic rain/heat and multiply income through value-added products, FPOs, and direct marketing.',
    summaryMl: 'അപ്രതീക്ഷിത മഴ/ചൂടിൽ നിന്ന് വിളകളെ സംരക്ഷിക്കാനും മൂല്യവർദ്ധിത ഉൽപ്പന്നങ്ങളിലൂടെ വരുമാനം കൂട്ടാനും വഴികൾ.',
    stepsEn: [
      'Check IMD Mausam & Meghdoot agromet advisories before fertilizer application, spraying, or harvesting — never spray before heavy rain.',
      'Before southwest monsoon, clear drainage channels in pepper, ginger, turmeric, and banana plots to stop root/rhizome rot.',
      'Value Addition: Virgin coconut oil, dehydrated fruits, jackfruit flour, banana chips, spice powders, and honey earn 2–4x raw crop prices.',
      'For packaged food sales, obtain FSSAI Basic Registration, clean hygienic packaging, batch/expiry labels, and explore PMFME / Kudumbashree / VFPCK / FPO channels.',
    ],
    stepsMl: [
      'വളമിടുന്നതിനും തളിക്കുന്നതിനും മുമ്പ് IMD മൗസം / മേഘ്ദൂത് കാലാവസ്ഥാ മുന്നറിയിപ്പുകൾ പരിശോധിക്കുക; കനത്ത മഴയ്ക്ക് മുമ്പ് സ്പ്രേ ചെയ്യരുത്.',
      'മഴക്കാലത്തിന് മുമ്പേ കുരുമുളക്, ഇഞ്ചി, മഞ്ഞൾ, വാഴ തോട്ടങ്ങളിൽ നീർവാർച്ചാ ചാലുകൾ തുറക്കുക.',
      'മൂല്യവർദ്ധനവ്: വെർജിൻ കോക്കനട്ട് ഓയിൽ, ചക്കപ്പൊടി, സുഗന്ധവ്യഞ്ജന പൊടികൾ, തേൻ എന്നിവ മികച്ച ലാഭം നൽകും.',
      'ഭക്ഷ്യ ഉൽപ്പന്ന വിൽപ്പനയ്ക്ക് FSSAI രജിസ്ട്രേഷൻ, വൃത്തിയുള്ള പാക്കിംഗ്, PMFME / FPO / VFPCK വിപണന മാർഗ്ഗങ്ങൾ പ്രയോജനപ്പെടുത്തുക.',
    ],
    portalUrl: 'https://mausam.imd.gov.in/',
    portalLabel: 'IMD Mausam',
    askPromptMl: 'കാർഷിക ഉൽപ്പന്നങ്ങളുടെ മൂല്യവർദ്ധനവും FSSAI രജിസ്ട്രേഷനും PMFME വായ്പാ സഹായവും എങ്ങനെ നേടാം?',
    askPromptEn: 'How to start a farm food-processing business with FSSAI registration and PMFME support?',
  },
];

export const AGRI_SCHEMES_AND_PORTALS: AgriSchemeOrPortal[] = [
  {
    id: 'aims-kerala',
    category: 'kerala_portal',
    nameEn: 'AIMS Kerala (Agriculture Dept Portal)',
    nameMl: 'AIMS കേരള (കൃഷി വകുപ്പ് ഓൺലൈൻ പോർട്ടൽ)',
    descriptionEn: 'Official Kerala portal for farmer registration, Krishi Bhavan schemes, crop loss assistance, and subsidies.',
    descriptionMl: 'കർഷക രജിസ്ട്രേഷൻ, കൃഷിഭവൻ ആനുകൂല്യങ്ങൾ, വിളനാശ നഷ്ടപരിഹാരം എന്നിവയ്ക്കുള്ള കേരള സർക്കാർ പോർട്ടൽ.',
    url: 'https://aims.kerala.gov.in/',
    hostLabel: 'aims.kerala.gov.in',
  },
  {
    id: 'kerala-agri-dept',
    category: 'kerala_portal',
    nameEn: 'Department of Agriculture, Kerala',
    nameMl: 'കേരള കൃഷി വികസന & കർഷകക്ഷേമ വകുപ്പ്',
    descriptionEn: 'Official schemes, Krishi Bhavan contacts, Subhiksha Keralam initiatives, and farming advisories.',
    descriptionMl: 'ഔദ്യോഗിക പദ്ധതികൾ, കൃഷിഭവൻ വിവരങ്ങൾ, സുഭിക്ഷ കേരളം, കാർഷിക നിർദ്ദേശങ്ങൾ.',
    url: 'https://keralaagriculture.gov.in/',
    hostLabel: 'keralaagriculture.gov.in',
  },
  {
    id: 'pm-kisan',
    category: 'scheme',
    nameEn: 'PM-KISAN Samman Nidhi',
    nameMl: 'പി.എം-കിസാൻ സമ്മാൻ നിധി (PM-KISAN)',
    descriptionEn: 'Central farmer income support scheme, e-KYC, beneficiary status, and registration verification.',
    descriptionMl: 'കേന്ദ്ര കർഷക ധനസഹായ പദ്ധതി, e-KYC, ഗുണഭോക്തൃ സ്റ്റാറ്റസ് പരിശോധന.',
    url: 'https://pmkisan.gov.in/',
    hostLabel: 'pmkisan.gov.in',
    helpline: '155261',
  },
  {
    id: 'pmfby',
    category: 'scheme',
    nameEn: 'PMFBY Crop Insurance',
    nameMl: 'പ്രധാനമന്ത്രി ഫസൽ ബീമ യോജന (വിള ഇൻഷുറൻസ്)',
    descriptionEn: 'Official crop insurance portal for checking notified crops, premium calculator, and claim process.',
    descriptionMl: 'വിള ഇൻഷുറൻസ് പദ്ധതി, പ്രീമിയം വിവരങ്ങൾ, നഷ്ടപരിഹാര അപേക്ഷ.',
    url: 'https://pmfby.gov.in/',
    hostLabel: 'pmfby.gov.in',
    helpline: '14447',
  },
  {
    id: 'kcc-jansamarth',
    category: 'scheme',
    nameEn: 'Kisan Credit Card (KCC) & Agri Loans',
    nameMl: 'കിസാൻ ക്രെഡിറ്റ് കാർഡ് (KCC) & കാർഷിക വായ്പ',
    descriptionEn: 'Check official Kisan Credit Card and central agricultural credit schemes via JanSamarth / bank branches.',
    descriptionMl: 'കിസാൻ ക്രെഡിറ്റ് കാർഡ്, കാർഷിക വായ്പാ പദ്ധതികൾ (ജൻസമർത്ത് / ബാങ്കുകൾ വഴി).',
    url: 'https://www.jansamarth.in/',
    hostLabel: 'jansamarth.in',
  },
  {
    id: 'agmarknet',
    category: 'market',
    nameEn: 'Agmarknet Daily Mandi Prices',
    nameMl: 'അഗ്‌മാർക്ക്‌നെറ്റ് (ദൈനംദിന കാർഷിക വിപണി വില)',
    descriptionEn: 'Official Government of India portal for verified daily commodity prices and arrivals across markets.',
    descriptionMl: 'ഇന്ത്യയിലെ വിവിധ വിപണികളിലെ ഔദ്യോഗിക ദൈനംദിന കാർഷിക ഉൽപ്പന്ന വിലകൾ.',
    url: 'https://agmarknet.gov.in/',
    hostLabel: 'agmarknet.gov.in',
  },
  {
    id: 'enam',
    category: 'market',
    nameEn: 'e-NAM National Agriculture Market',
    nameMl: 'ഇ-നാം (ദേശീയ കാർഷിക വിപണി പോർട്ടൽ)',
    descriptionEn: 'Pan-India electronic trading portal connecting APMC mandis for transparent crop bidding.',
    descriptionMl: 'സുതാര്യമായ വിള വിൽപ്പനയ്ക്കുള്ള ദേശീയ ഓൺലൈൻ കാർഷിക വിപണി.',
    url: 'https://enam.gov.in/',
    hostLabel: 'enam.gov.in',
    helpline: '1800-270-0224',
  },
  {
    id: 'vfpck',
    category: 'market',
    nameEn: 'VFPCK Kerala (Vegetable & Fruit Council)',
    nameMl: 'വി.എഫ്.പി.സി.കെ (പച്ചക്കറി-പഴം പ്രമോഷൻ കൗൺസിൽ)',
    descriptionEn: 'Farmer markets (Swasraya Karshaka Samithi), quality seeds, and Kerala fruit/vegetable prices.',
    descriptionMl: 'സ്വാശ്രയ കർഷക വിപണികൾ, ഗുണമേന്മയുള്ള വിത്തുകൾ, കേരള പച്ചക്കറി വിലവിവരം.',
    url: 'https://www.vfpck.org/',
    hostLabel: 'vfpck.org',
  },
  {
    id: 'rubber-spices',
    category: 'market',
    nameEn: 'Rubber Board & Spices Board India',
    nameMl: 'റബ്ബർ ബോർഡ് & സ്പൈസസ് ബോർഡ്',
    descriptionEn: 'Official daily rubber sheet/latex prices, spice auctions (cardamom, pepper), and grower support.',
    descriptionMl: 'ഔദ്യോഗിക റബ്ബർ വില, ഏലം-കുരുമുളക് ലേല വിവരങ്ങൾ, കർഷക സഹായങ്ങൾ.',
    url: 'https://rubberboard.gov.in/',
    hostLabel: 'rubberboard.gov.in',
  },
  {
    id: 'spices-board',
    category: 'market',
    nameEn: 'Spices Board India (Cardamom & Pepper)',
    nameMl: 'സ്പൈസസ് ബോർഡ് ഇന്ത്യ (ഏലം & കുരുമുളക്)',
    descriptionEn: 'Official cardamom auction prices, quality standards, export registration, and spice farming tips.',
    descriptionMl: 'ഏലം ലേല വില, ഗുണനിലവാര മാനദണ്ഡങ്ങൾ, കയറ്റുമതി രജിസ്ട്രേഷൻ.',
    url: 'https://www.indianspices.com/',
    hostLabel: 'indianspices.com',
  },
  {
    id: 'imd-mausam',
    category: 'weather_advisory',
    nameEn: 'IMD Mausam & Agromet Weather',
    nameMl: 'IMD മൗസം & കാർഷിക കാലാവസ്ഥാ മുന്നറിയിപ്പ്',
    descriptionEn: 'Official district weather forecasts, heavy rain/heat alerts, and farmer agromet advisories.',
    descriptionMl: 'ജില്ലാതല കാലാവസ്ഥാ പ്രവചനം, മഴ-ചൂട് മുന്നറിയിപ്പുകൾ, കാർഷിക കാലാവസ്ഥാ നിർദ്ദേശങ്ങൾ.',
    url: 'https://mausam.imd.gov.in/',
    hostLabel: 'mausam.imd.gov.in',
  },
  {
    id: 'soil-health-card',
    category: 'weather_advisory',
    nameEn: 'Soil Health Card & KAU Portal',
    nameMl: 'സോയിൽ ഹെൽത്ത് കാർഡ് & KAU പോർട്ടൽ',
    descriptionEn: 'Official soil testing labs directory and Kerala Agricultural University crop package of practices.',
    descriptionMl: 'മണ്ണ് പരിശോധന ലാബുകളും കേരള കാർഷിക സർവകലാശാലയുടെ വിള ശുപാർശകളും.',
    url: 'https://soilhealth.dac.gov.in/',
    hostLabel: 'soilhealth.dac.gov.in',
  },
];

export const AGRI_OFFICE_CATEGORIES: AgriOfficeCategory[] = [
  {
    id: 'krishi_bhavan',
    labelEn: 'Krishi Bhavan',
    labelMl: 'കൃഷിഭവൻ',
    searchQuery: 'Krishi Bhavan Agriculture Office',
    pinColor: '#15803D',
    descriptionEn: 'Panchayat/Municipality Krishi Bhavans for schemes, seeds & field officers',
    descriptionMl: 'പദ്ധതികൾ, വിത്തുകൾ, കൃഷി ഓഫീസർ സഹായം എന്നിവയ്ക്ക്',
  },
  {
    id: 'kvk_research',
    labelEn: 'KVK & Agri Research',
    labelMl: 'KVK / ഗവേഷണ കേന്ദ്രം',
    searchQuery: 'Krishi Vigyan Kendra Agricultural University Research Station',
    pinColor: '#0B6E4F',
    descriptionEn: 'Krishi Vigyan Kendras, KAU stations & farmer training centres',
    descriptionMl: 'കൃഷി വിജ്ഞാൻ കേന്ദ്രങ്ങൾ, KAU പരിശീലന-ഗവേഷണ കേന്ദ്രങ്ങൾ',
  },
  {
    id: 'soil_lab',
    labelEn: 'Soil Testing Lab',
    labelMl: 'മണ്ണ് പരിശോധന ലാബ്',
    searchQuery: 'Soil Testing Laboratory Agriculture Department',
    pinColor: '#9A6A12',
    descriptionEn: 'Government & accredited soil and water testing laboratories',
    descriptionMl: 'സർക്കാർ മണ്ണ്-ജല പരിശോധന ലബോറട്ടറികൾ',
  },
  {
    id: 'veterinary_dairy',
    labelEn: 'Veterinary & Dairy',
    labelMl: 'വെറ്ററിനറി & ക്ഷീരകേന്ദ്രം',
    searchQuery: 'Government Veterinary Hospital Dairy Development Office',
    pinColor: '#0F766E',
    descriptionEn: 'Veterinary hospitals, livestock clinics & dairy extension offices',
    descriptionMl: 'വെറ്ററിനറി ആശുപത്രികൾ, ക്ഷീരവികസന ഓഫീസുകൾ',
  },
  {
    id: 'agri_market',
    labelEn: 'Agri Market / VFPCK',
    labelMl: 'കാർഷിക വിപണി / VFPCK',
    searchQuery: 'VFPCK Farmers Market Agricultural Wholesale Market',
    pinColor: '#B45309',
    descriptionEn: 'Farmers markets, VFPCK centres & agricultural produce markets',
    descriptionMl: 'സ്വാശ്രയ കർഷക വിപണികൾ, കാർഷിക ചന്തകൾ',
  },
  {
    id: 'machinery_seeds',
    labelEn: 'Seeds & Machinery',
    labelMl: 'വിത്ത് & യന്ത്ര കേന്ദ്രം',
    searchQuery: 'Agro Service Centre Seed Nursery Agricultural Machinery',
    pinColor: '#1D4ED8',
    descriptionEn: 'Agro service centres, certified plant nurseries & equipment hiring',
    descriptionMl: 'അഗ്രോ സർവീസ് സെന്ററുകൾ, നഴ്സറികൾ, യന്ത്ര വാടക കേന്ദ്രങ്ങൾ',
  },
];

export interface SoilPhGuidanceResult {
  statusEn: string;
  statusMl: string;
  actionEn: string;
  actionMl: string;
  cautionEn: string;
  cautionMl: string;
}

export function getSoilPhGuidance(ph: number): SoilPhGuidanceResult {
  const safePh = Number.isFinite(ph) ? Math.max(3.5, Math.min(9.0, ph)) : 5.5;
  if (safePh < 5.0) {
    return {
      statusEn: 'Strongly Acidic (Common in Kerala laterite/hill soils)',
      statusMl: 'അധിക അമ്ലത്വമുള്ള മണ്ണ് (കേരളത്തിലെ ലാറ്ററൈറ്റ് മണ്ണിൽ സാധാരണം)',
      actionEn:
        'Nutrients like phosphorus, calcium, and magnesium become locked up. Apply agricultural lime or dolomite based on your official Soil Health Card test, add generous compost, and wait 14 days before fertilizer application.',
      actionMl:
        'ഫോസ്ഫറസ്, കാൽസ്യം, മഗ്നീഷ്യം എന്നിവ ചെടികൾക്ക് കിട്ടാതെ പോകും. മണ്ണ് പരിശോധന റിപ്പോർട്ട് പ്രകാരം കുമ്മായം/ഡോളോമൈറ്റ് ഇടുക; 14 ദിവസത്തിന് ശേഷം മാത്രം വളം നൽകുക.',
      cautionEn:
        'Exact kg/cent lime dosage depends on soil texture and crop (note: rubber & tea prefer acidic soil). Always confirm with your Krishi Bhavan / Soil Lab.',
      cautionMl:
        'കൃത്യമായ കുമ്മായ അളവ് മണ്ണിന്റെ ഘടനയും വിളയും അനുസരിച്ചാണ് (റബ്ബറിനും തേയിലയ്ക്കും അമ്ലത്വം ആവശ്യമാണ്). കൃഷിഭവൻ ലാബ് റിപ്പോർട്ട് ഉറപ്പാക്കുക.',
    };
  }
  if (safePh < 5.8) {
    return {
      statusEn: 'Moderately Acidic',
      statusMl: 'മിതമായ അമ്ലത്വമുള്ള മണ്ണ്',
      actionEn:
        'Suitable for rubber, cardamom, pepper, and pineapple; for vegetables, banana, and paddy, moderate liming and organic compost improve nutrient uptake.',
      actionMl:
        'റബ്ബർ, ഏലം, കുരുമുളക്, പൈനാപ്പിൾ എന്നിവയ്ക്ക് അനുയോജ്യം; പച്ചക്കറി, വാഴ, നെല്ല് എന്നിവയ്ക്ക് മിതമായ കുമ്മായവും ജൈവവളവും ഗുണം ചെയ്യും.',
      cautionEn:
        'Verify exact lime quantity via a Soil Health Card test before applying.',
      cautionMl:
        'കൃത്യമായ അളവിനായി കൃഷിഭവനിലൂടെ മണ്ണ് പരിശോധന നടത്തുക.',
    };
  }
  if (safePh <= 7.2) {
    return {
      statusEn: 'Near Neutral (Ideal for Most Crops)',
      statusMl: 'സന്തുലിത pH (മിക്ക വിളകൾക്കും ഏറ്റവും അനുയോജ്യം)',
      actionEn:
        'Most vegetables, coconut, banana, pulses, and fruit crops absorb nutrients efficiently here. Maintain soil life with compost, bio-fertilizers, and mulching.',
      actionMl:
        'പച്ചക്കറികൾ, തെങ്ങ്, വാഴ, പഴവർഗ്ഗങ്ങൾ എന്നിവയ്ക്ക് വളം നന്നായി വലിച്ചെടുക്കാൻ ഏറ്റവും അനുയോജ്യമായ അവസ്ഥ. കമ്പോസ്റ്റും പുതയിടലും തുടരുക.',
      cautionEn:
        'No liming is typically needed; re-test soil every 2–3 years.',
      cautionMl:
        'സാധാരണയായി കുമ്മായം ആവശ്യമില്ല; 2–3 വർഷത്തിലൊരിക്കൽ മണ്ണ് പരിശോധിക്കുക.',
    };
  }
  return {
    statusEn: 'Alkaline Soil',
    statusMl: 'ക്ഷാരത്വമുള്ള മണ്ണ് (Alkaline)',
    actionEn:
      'Iron and zinc deficiency can appear as leaf yellowing. Increase organic matter (compost, green manure, coir pith) and consult your Soil Testing Lab for gypsum or micronutrient advice.',
    actionMl:
      'ഇരുമ്പ്, സിങ്ക് കുറവ് കാരണം ഇലമഞ്ഞളിപ്പ് വരാം. ജൈവവളം, പച്ചിലവളം, ചകിരിച്ചോറ് കമ്പോസ്റ്റ് എന്നിവ ചേർക്കുക; ലാബ് നിർദ്ദേശം തേടുക.',
    cautionEn:
      'Avoid applying lime or wood ash on alkaline soil. Confirm treatment with your nearest Soil Lab.',
    cautionMl:
      'ക്ഷാരത്വമുള്ള മണ്ണിൽ കുമ്മായമോ ചാരമോ ഇടരുത്. മണ്ണ് പരിശോധന ലാബുമായി ബന്ധപ്പെടുക.',
  };
}

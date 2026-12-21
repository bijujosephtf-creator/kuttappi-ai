import type { DailyUsageStatus } from './monetization';

/**
 * Modular Regional Scope — designed for progressive expansion.
 * Current development phase focuses exclusively on Kerala ('kerala').
 * Future phases can register 'india' and 'world' datasets without rebuilding core UI/API flows.
 */
export type KnowledgeRegionScope = 'kerala' | 'india' | 'world';
export const ACTIVE_KNOWLEDGE_REGION: KnowledgeRegionScope = 'kerala';

export type KeralaHubTabId = 'explore' | 'districts' | 'weather_portals' | 'locality_map';

export type KeralaDistrictId =
  | 'all_kerala'
  | 'thiruvananthapuram'
  | 'kollam'
  | 'pathanamthitta'
  | 'alappuzha'
  | 'kottayam'
  | 'idukki'
  | 'ernakulam'
  | 'thrissur'
  | 'palakkad'
  | 'malappuram'
  | 'kozhikode'
  | 'wayanad'
  | 'kannur'
  | 'kasaragod';

export type KeralaCategoryId =
  | 'geography_admin'
  | 'transportation'
  | 'healthcare'
  | 'education'
  | 'agriculture'
  | 'tourism'
  | 'rivers_nature'
  | 'religious_places'
  | 'government_services'
  | 'police_emergency'
  | 'employment_skills'
  | 'art_culture_history'
  | 'food_festivals'
  | 'water_electricity'
  | 'industries_commerce'
  | 'environment_weather'
  | 'small_business_coop'
  | 'local_community';

export type LinkedKuttappiModule =
  | 'medical'
  | 'government'
  | 'travel'
  | 'utilities'
  | 'agriculture'
  | 'education';

export interface KeralaDistrictProfile {
  id: Exclude<KeralaDistrictId, 'all_kerala'>;
  order: number;
  nameEn: string;
  nameMl: string;
  headquartersEn: string;
  headquartersMl: string;
  regionZone: 'South Kerala' | 'Central Kerala' | 'North Kerala (Malabar)';
  lat: number;
  lng: number;
  taluks: string[];
  localBodiesNoteEn: string;
  localBodiesNoteMl: string;
  notableLocalities: string[];
  riversAndNatureEn: string;
  riversAndNatureMl: string;
  tourismHighlightsEn: string;
  tourismHighlightsMl: string;
  religiousHeritageEn: string;
  religiousHeritageMl: string;
  cultureFoodFestivalsEn: string;
  cultureFoodFestivalsMl: string;
  economyIndustriesEn: string;
  economyIndustriesMl: string;
  officialPortalUrl: string;
  officialPortalHost: string;
}

export interface KeralaKnowledgeCategory {
  id: KeralaCategoryId;
  number: number;
  nameEn: string;
  nameMl: string;
  summaryEn: string;
  summaryMl: string;
  mapSearchQuery: string;
  pinColor: string;
  officialPortalName: string;
  officialPortalUrl: string;
  sampleQueryMl: string;
  sampleQueryEn: string;
  linkedModule?: LinkedKuttappiModule;
  linkedModuleLabelMl?: string;
  linkedModuleLabelEn?: string;
}

export interface KeralaWeatherSnapshot {
  districtId: string;
  locationLabel: string;
  lat: number;
  lng: number;
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  humidityPercent: number | null;
  precipitationMm: number | null;
  windSpeedKmh: number | null;
  weatherCode: number | null;
  conditionEn: string;
  conditionMl: string;
  rainProbabilityPercent: number | null;
  todayMaxC: number | null;
  todayMinC: number | null;
  observedAtIso: string;
  sourceLabel: string;
  advisoryNoteMl: string;
  advisoryNoteEn: string;
}

export interface KeralaLookupResponse {
  regionScope: KnowledgeRegionScope;
  districtId: KeralaDistrictId;
  categoryId: KeralaCategoryId;
  language: 'ml' | 'en';
  summary: string;
  disclaimer: string;
  groundedWithSearch: boolean;
  citations: Array<{ title: string; url: string }>;
  usage?: DailyUsageStatus;
}

export interface KeralaPlaceResult {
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

export const KERALA_DISTRICTS: KeralaDistrictProfile[] = [
  {
    id: 'thiruvananthapuram',
    order: 1,
    nameEn: 'Thiruvananthapuram',
    nameMl: 'തിരുവനന്തപുരം',
    headquartersEn: 'Thiruvananthapuram',
    headquartersMl: 'തിരുവനന്തപുരം',
    regionZone: 'South Kerala',
    lat: 8.5241,
    lng: 76.9366,
    taluks: ['Thiruvananthapuram', 'Neyyattinkara', 'Nedumangad', 'Chirayinkeezhu', 'Varkala', 'Kattakada'],
    localBodiesNoteEn: 'Thiruvananthapuram Corporation, Municipalities (Attingal, Nedumangad, Neyyattinkara, Varkala) & Gram Panchayats',
    localBodiesNoteMl: 'തിരുവനന്തപുരം കോർപ്പറേഷൻ, ആറ്റിങ്ങൽ/നെടുമങ്ങാട്/നെയ്യാറ്റിൻകര/വർക്കല നഗരസഭകൾ, ഗ്രാമപഞ്ചായത്തുകൾ',
    notableLocalities: ['Kovalam', 'Varkala', 'Ponmudi', 'Vizhinjam', 'Technopark Kazhakootam', 'Attingal', 'Poovar', 'Balaramapuram'],
    riversAndNatureEn: 'Karamana, Neyyar & Vamanapuram rivers; Neyyar & Peppara reservoirs; Agasthyamala biosphere',
    riversAndNatureMl: 'കരമന, നെയ്യാർ, വാമനപുരം നദികൾ; നെയ്യാർ-പേപ്പാറ അണക്കെട്ടുകൾ; അഗസ്ത്യമല വനം',
    tourismHighlightsEn: 'Kovalam & Varkala cliffs, Ponmudi hills, Napier Museum, Poovar backwaters, Neyyar Wildlife Sanctuary',
    tourismHighlightsMl: 'കോവളം, വർക്കല പാപനാശം, പൊന്മുടി, നേപ്പിയർ മ്യൂസിയം, പൂവാർ, നെയ്യാർ വന്യജീവി സങ്കേതം',
    religiousHeritageEn: 'Sree Padmanabhaswamy Temple, Attukal Temple, Sivagiri Mutt, Vettucaud Church, Beemapally & Palayam Juma Masjid',
    religiousHeritageMl: 'ശ്രീ പത്മനാഭസ്വാമി ക്ഷേത്രം, ആറ്റുകാൽ, ശിവഗിരി മഠം, വെട്ടുകാട് പള്ളി, ബീമാപള്ളി & പാളയം ജുമാ മസ്ജിദ്',
    cultureFoodFestivalsEn: 'Attukal Pongala, Navaratri Sangeetholsavam, Travancore Sadya, Boli & Palpayasam, Vizhinjam seafood',
    cultureFoodFestivalsMl: 'ആറ്റുകാൽ പൊങ്കാല, നവരാത്രി സംഗീതോത്സവം, തിരുവിതാംകൂർ സദ്യ, ബോളി & പാൽപ്പായസം',
    economyIndustriesEn: 'State capital administration, Technopark IT hub, Vizhinjam International Seaport, Balaramapuram handloom, ISRO VSSC',
    economyIndustriesMl: 'സംസ്ഥാന ഭരണകേന്ദ്രം, ടെക്നോപാർക്ക് IT ഹബ്, വിഴിഞ്ഞം തുറമുഖം, ബാലരാമപുരം കൈത്തറി, VSSC',
    officialPortalUrl: 'https://trivandrum.nic.in/',
    officialPortalHost: 'trivandrum.nic.in',
  },
  {
    id: 'kollam',
    order: 2,
    nameEn: 'Kollam',
    nameMl: 'കൊല്ലം',
    headquartersEn: 'Kollam',
    headquartersMl: 'കൊല്ലം',
    regionZone: 'South Kerala',
    lat: 8.8932,
    lng: 76.6141,
    taluks: ['Kollam', 'Kottarakkara', 'Karunagappally', 'Kunnathur', 'Pathanapuram', 'Punalur'],
    localBodiesNoteEn: 'Kollam Corporation, Municipalities (Karunagappally, Kottarakkara, Paravur, Punalur) & Gram Panchayats',
    localBodiesNoteMl: 'കൊല്ലം കോർപ്പറേഷൻ, കരുനാഗപ്പള്ളി/കൊട്ടാരക്കര/പരവൂർ/പുനലൂർ നഗരസഭകൾ, ഗ്രാമപഞ്ചായത്തുകൾ',
    notableLocalities: ['Ashtamudi', 'Munroe Island', 'Jatayu Earth’s Center Chadayamangalam', 'Thenmala', 'Punalur', 'Kottarakkara', 'Neendakara'],
    riversAndNatureEn: 'Kallada & Ithikkara rivers; Ashtamudi Lake, Sasthamkotta freshwater lake, Thenmala dam & Shendurney forest',
    riversAndNatureMl: 'കല്ലട, ഇത്തിക്കര നദികൾ; അഷ്ടമുടിക്കായൽ, ശാസ്താംകോട്ട ശുദ്ധജല തടാകം, തെന്മല ഡാം & ശെന്തുരുണി',
    tourismHighlightsEn: 'Ashtamudi backwaters, Munroe Island canals, Jatayu Nature Park, Thenmala Eco-tourism, Palaruvi waterfalls, Thangassery Lighthouse',
    tourismHighlightsMl: 'അഷ്ടമുടിക്കായൽ, മൺറോതുരുത്ത്, ജടായുപ്പാറ, തെന്മല ഇക്കോടൂറിസം, പാലരുവി വെള്ളച്ചാട്ടം, തങ്കശ്ശേരി വിളക്കുമാടം',
    religiousHeritageEn: 'Kottarakkara Maha Ganapathy Temple, Ochira Parabrahma Temple, Kottankulangara, Thangassery Infant Jesus Cathedral, Jonakappuram Mosque',
    religiousHeritageMl: 'കൊട്ടാരക്കര ഗണപതി ക്ഷേത്രം, ഓച്ചിറ പരബ്രഹ്മ ക്ഷേത്രം, തങ്കശ്ശേരി കത്തീഡ്രൽ, ജോനകപ്പുറം പള്ളി',
    cultureFoodFestivalsEn: 'Birthplace of Kathakali (Kottarakkara), Ochira Kali, President’s Trophy Boat Race, Kollam cashew & fish curry',
    cultureFoodFestivalsMl: 'കഥകളിയുടെ ജന്മദേശം (കൊട്ടാരക്കര), ഓച്ചിറക്കളി, പ്രസിഡന്റ്സ് ട്രോഫി വള്ളംകളി, കൊല്ലം കശുവണ്ടി വിഭവങ്ങൾ',
    economyIndustriesEn: 'Cashew processing hub, coir, marine fisheries (Neendakara/Sakthikulangara), KMML Chavara minerals, timber & trade',
    economyIndustriesMl: 'കശുവണ്ടി വ്യവസായം, കയർ, നീണ്ടകര മത്സ്യബന്ധന തുറമുഖം, KMML ചവറ, വ്യാപാര കേന്ദ്രം',
    officialPortalUrl: 'https://kollam.nic.in/',
    officialPortalHost: 'kollam.nic.in',
  },
  {
    id: 'pathanamthitta',
    order: 3,
    nameEn: 'Pathanamthitta',
    nameMl: 'പത്തനംതിട്ട',
    headquartersEn: 'Pathanamthitta',
    headquartersMl: 'പത്തനംതിട്ട',
    regionZone: 'South Kerala',
    lat: 9.2648,
    lng: 76.787,
    taluks: ['Kozhencherry', 'Mallappally', 'Ranni', 'Adoor', 'Thiruvalla', 'Konni'],
    localBodiesNoteEn: 'Municipalities (Pathanamthitta, Adoor, Thiruvalla, Pandalam) & Rural Gram Panchayats',
    localBodiesNoteMl: 'പത്തനംതിട്ട, അടൂർ, തിരുവല്ല, പന്തളം നഗരസഭകളും ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Sabarimala', 'Aranmula', 'Gavi', 'Konni', 'Thiruvalla', 'Pandalam', 'Maramon', 'Ranni'],
    riversAndNatureEn: 'Pamba, Achankovil & Manimala rivers; Kakki, Moozhiyar & Sabarigiri hydroelectric reservoirs; Periyar/Ranni forest belt',
    riversAndNatureMl: 'പമ്പ, അച്ചൻകോവിൽ, മണിമല നദികൾ; കക്കി-ശബരിഗിരി ജലവൈദ്യുത പദ്ധതികൾ; ഗവി വനമേഖല',
    tourismHighlightsEn: 'Gavi eco-tourism, Konni Elephant Training Centre, Adavi bowl-boat rafting, Aranmula heritage village, Perunthenaruvi',
    tourismHighlightsMl: 'ഗവി ഇക്കോടൂറിസം, കോന്നി ആനക്കൂട്, അടവി കുട്ടവഞ്ചി സവാരി, ആറന്മുള പൈതൃക ഗ്രാമം, പെരുന്തേനരുവി',
    religiousHeritageEn: 'Sabarimala Sree Ayyappa Temple, Aranmula Parthasarathy Temple, Maramon Convention, Parumala Church, Pandalam Valiyakoyikkal, Pathanamthitta Mosques',
    religiousHeritageMl: 'ശബരിമല ശ്രീ അയ്യപ്പക്ഷേത്രം, ആറന്മുള ക്ഷേത്രം, മാരാമൺ കൺവെൻഷൻ, പരുമല പള്ളി, പന്തളം കൊട്ടാരം',
    cultureFoodFestivalsEn: 'Aranmula Vallamkali (Snake Boat Race) & Vallasadya, Aranmula Kannadi (metal mirror), Padayani folk ritual',
    cultureFoodFestivalsMl: 'ആറന്മുള ഉത്രട്ടാതി വള്ളംകളി & വള്ളസദ്യ, ആറന്മുള കണ്ണാടി, പടയണി കലാരൂപം',
    economyIndustriesEn: 'Rubber & spice plantations, NRI remittances, pilgrimage economy, agriculture & dairy cooperatives',
    economyIndustriesMl: 'റബ്ബർ-സുഗന്ധവ്യഞ്ജന കൃഷി, പ്രവാസി സമ്പദ്‌വ്യവസ്ഥ, തീർത്ഥാടന ടൂറിസം, ക്ഷീര സഹകരണ സംഘങ്ങൾ',
    officialPortalUrl: 'https://pathanamthitta.nic.in/',
    officialPortalHost: 'pathanamthitta.nic.in',
  },
  {
    id: 'alappuzha',
    order: 4,
    nameEn: 'Alappuzha',
    nameMl: 'ആലപ്പുഴ',
    headquartersEn: 'Alappuzha',
    headquartersMl: 'ആലപ്പുഴ',
    regionZone: 'South Kerala',
    lat: 9.4981,
    lng: 76.3388,
    taluks: ['Ambalappuzha', 'Cherthala', 'Karthikappally', 'Kuttanad', 'Mavelikkara', 'Chengannur'],
    localBodiesNoteEn: 'Municipalities (Alappuzha, Cherthala, Kayamkulam, Mavelikkara, Chengannur, Haripad) & Kuttanad Gram Panchayats',
    localBodiesNoteMl: 'ആലപ്പുഴ, ചേർത്തല, കായംകുളം, മാവേലിക്കര, ചെങ്ങന്നൂർ, ഹരിപ്പാട് നഗരസഭകളും കുട്ടനാട് പഞ്ചായത്തുകളും',
    notableLocalities: ['Kuttanad', 'Mararikulam', 'Ambalappuzha', 'Haripad', 'Kayamkulam', 'Chengannur', 'Cherthala', 'Champakulam'],
    riversAndNatureEn: 'Pamba, Manimala & Achankovil deltas; Vembanad Lake, Kayamkulam Kayal, below-sea-level Kuttanad wetlands',
    riversAndNatureMl: 'വേമ്പനാട് കായൽ, കായംകുളം കായൽ, സമുദ്രനിരപ്പിന് താഴെയുള്ള കുട്ടനാട് പാടശേഖരങ്ങൾ',
    tourismHighlightsEn: 'Alappuzha houseboats & canals, Marari Beach, Pathiramanal Island, Krishnapuram Palace, Alappuzha Lighthouse',
    tourismHighlightsMl: 'ആലപ്പുഴ ഹൗസ്ബോട്ടുകൾ, മാരാരി ബീച്ച്, പാതിരാമണൽ ദ്വീപ്, കൃഷ്ണപുരം കൊട്ടാരം, വിളക്കുമാടം',
    religiousHeritageEn: 'Ambalappuzha Sree Krishna Temple, Mannarasala, Haripad, Arthunkal St. Andrew’s Basilica, Edathua Church, Chavara Bhavan, Kayamkulam Mosques',
    religiousHeritageMl: 'അമ്പലപ്പുഴ ശ്രീകൃഷ്ണ ക്ഷേത്രം, മണ്ണാറശ്ശാല, അർത്തുങ്കൽ ബസിലിക്ക, എടത്വ പള്ളി, ചാവറ ഭവൻ',
    cultureFoodFestivalsEn: 'Nehru Trophy Boat Race (Punnamada), Ambalappuzha Palpayasam, Kuttanad duck curry & Karimeen Pollichathu',
    cultureFoodFestivalsMl: 'നെഹ്റു ട്രോഫി വള്ളംകളി, അമ്പലപ്പുഴ പാൽപ്പായസം, കുട്ടനാടൻ താറാവ് കറി & കരിമീൻ പൊള്ളിച്ചത്',
    economyIndustriesEn: 'Coir & coir-mat exports, Kuttanad paddy cultivation, backwater houseboat tourism, fisheries & small cooperatives',
    economyIndustriesMl: 'കയർ വ്യവസായം, കുട്ടനാട് നെൽകൃഷി, കായൽ ടൂറിസം, മത്സ്യബന്ധനം, സഹകരണ സംഘങ്ങൾ',
    officialPortalUrl: 'https://alappuzha.nic.in/',
    officialPortalHost: 'alappuzha.nic.in',
  },
  {
    id: 'kottayam',
    order: 5,
    nameEn: 'Kottayam',
    nameMl: 'കോട്ടയം',
    headquartersEn: 'Kottayam',
    headquartersMl: 'കോട്ടയം',
    regionZone: 'Central Kerala',
    lat: 9.5916,
    lng: 76.5222,
    taluks: ['Kottayam', 'Changanassery', 'Vaikom', 'Meenachil', 'Kanjirappally'],
    localBodiesNoteEn: 'Municipalities (Kottayam, Changanassery, Pala, Vaikom, Ettumanoor, Erattupetta) & Gram Panchayats',
    localBodiesNoteMl: 'കോട്ടയം, ചങ്ങനാശ്ശേരി, പാലാ, വൈക്കം, ഏറ്റുമാനൂർ, ഈരാറ്റുപേട്ട നഗരസഭകളും ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Kumarakom', 'Pala', 'Vaikom', 'Ettumanoor', 'Changanassery', 'Vagamon border', 'Ilaveezhapoonchira', 'Erattupetta'],
    riversAndNatureEn: 'Meenachil, Manimala & Muvattupuzha rivers; Vembanad Lake & Kumarakom Bird Sanctuary wetlands',
    riversAndNatureMl: 'മീനച്ചിൽ, മണിമല, മൂവാറ്റുപുഴ നദികൾ; വേമ്പനാട് കായൽ, കുമരകം പക്ഷിസങ്കേതം',
    tourismHighlightsEn: 'Kumarakom backwaters & bird sanctuary, Ilaveezhapoonchira, Illikkal Kallu, Marmala waterfalls, Vaikom lakeside',
    tourismHighlightsMl: 'കുമരകം കായൽ & പക്ഷിസങ്കേതം, ഇലവീഴാപൂഞ്ചിറ, ഇല്ലിക്കൽ കല്ല്, മാർമ്മല അരുവി, വൈക്കം',
    religiousHeritageEn: 'Vaikom & Ettumanoor Mahadeva Temples, Bharananganam St. Alphonsa Shrine, Manarcad & Athirampuzha Churches, Thazhathangady Juma Masjid',
    religiousHeritageMl: 'വൈക്കം & ഏറ്റുമാനൂർ മഹാദേവ ക്ഷേത്രങ്ങൾ, ഭരണങ്ങാനം, മണർകാട് പള്ളി, താഴത്തങ്ങാടി ജുമാ മസ്ജിദ്',
    cultureFoodFestivalsEn: 'Akshara Nagari (land of letters, printing & journalism), Kottayam fish curry, Kappa & Meen, Vaikom Ashtami',
    cultureFoodFestivalsMl: 'അക്ഷരനഗരി (അച്ചടി-സാഹിത്യ പൈതൃകം), കോട്ടയം മീൻകറി, കപ്പയും മീനും, വൈക്കത്തഷ്ടമി',
    economyIndustriesEn: 'Rubber Board HQ & natural rubber trade, publishing/media, education hub (MG University), spices & dairy farming',
    economyIndustriesMl: 'റബ്ബർ ബോർഡ് ആസ്ഥാനം, അച്ചടി-മാധ്യമ മേഖല, എം.ജി യൂണിവേഴ്സിറ്റി, സുഗന്ധവ്യഞ്ജന-ക്ഷീര കൃഷി',
    officialPortalUrl: 'https://kottayam.nic.in/',
    officialPortalHost: 'kottayam.nic.in',
  },
  {
    id: 'idukki',
    order: 6,
    nameEn: 'Idukki',
    nameMl: 'ഇടുക്കി',
    headquartersEn: 'Painavu (Kuyilimala)',
    headquartersMl: 'പൈനാവ് (കുയിലിമല)',
    regionZone: 'Central Kerala',
    lat: 9.8495,
    lng: 76.972,
    taluks: ['Thodupuzha', 'Devikulam', 'Udumbanchola', 'Peerumade', 'Idukki'],
    localBodiesNoteEn: 'Municipalities (Thodupuzha, Kattappana) & High-Range Rural Gram Panchayats',
    localBodiesNoteMl: 'തൊടുപുഴ, കട്ടപ്പന നഗരസഭകളും ഹൈറേഞ്ച് ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Munnar', 'Thekkady / Kumily', 'Vagamon', 'Thodupuzha', 'Kattappana', 'Marayoor', 'Ramakkalmedu', 'Adimali'],
    riversAndNatureEn: 'Periyar, Thodupuzhayar & Thalayar rivers; Idukki Arch Dam, Mullaperiyar, Cheruthoni, Kulamavu, Anamudi peak, Eravikulam & Periyar Tiger Reserve',
    riversAndNatureMl: 'പെരിയാർ നദി, ഇടുക്കി ആർച്ച് ഡാം, ചെറുതോണി, മുല്ലപ്പെരിയാർ, ആനമുടി, ഇരവികുളം & പെരിയാർ കടുവ സങ്കേതം',
    tourismHighlightsEn: 'Munnar tea hills & Eravikulam National Park, Thekkady boating, Vagamon meadows, Marayoor sandalwood & dolmens, Ramakkalmedu',
    tourismHighlightsMl: 'മൂന്നാർ, ഇരവികുളം, തേക്കടി, വാഗമൺ, മറയൂർ ചന്ദനക്കാട് & മുനിയറകൾ, രാമക്കൽമേട്',
    religiousHeritageEn: 'Mangala Devi Temple, Kurisumala Vagamon, Kanjiramattom/Thodupuzha heritage shrines, Munnar CSI Church & historic mosques',
    religiousHeritageMl: 'മംഗളാദേവി ക്ഷേത്രം, വാഗമൺ കുരിശുമല, മൂന്നാർ CSI പള്ളി, തൊടുപുഴ-കട്ടപ്പന ആരാധനാലയങ്ങൾ',
    cultureFoodFestivalsEn: 'High-range spice & plantation heritage, Marayoor jaggery (GI), tribal traditions (Muthuvan/Mannan), Neelakurinji blooms',
    cultureFoodFestivalsMl: 'ഹൈറേഞ്ച് സുഗന്ധവ്യഞ്ജന പൈതൃകം, മറയൂർ ശർക്കര (GI), ആദിവാസി കലകൾ, നീലക്കുറിഞ്ഞി',
    economyIndustriesEn: 'Cardamom (Idukki Cardamom Hills), black pepper, tea, coffee, hydroelectric power generation, eco-tourism',
    economyIndustriesMl: 'ഏലം, കുരുമുളക്, തേയില, കാപ്പി കൃഷി, ജലവൈദ്യുത ഉൽപ്പാദനം, ഹൈറേഞ്ച് ടൂറിസം',
    officialPortalUrl: 'https://idukki.nic.in/',
    officialPortalHost: 'idukki.nic.in',
  },
  {
    id: 'ernakulam',
    order: 7,
    nameEn: 'Ernakulam',
    nameMl: 'എറണാകുളം',
    headquartersEn: 'Kakkanad (Kochi)',
    headquartersMl: 'കാക്കനാട് (കൊച്ചി)',
    regionZone: 'Central Kerala',
    lat: 9.9816,
    lng: 76.2999,
    taluks: ['Kanayannur', 'Kochi', 'Aluva', 'Paravur', 'Kunnathunad', 'Muvattupuzha', 'Kothamangalam'],
    localBodiesNoteEn: 'Kochi Municipal Corporation, 13 Municipalities (Aluva, Angamaly, Kalamassery, Thrikkakara, Tripunithura, Muvattupuzha, Perumbavoor, etc.) & Gram Panchayats',
    localBodiesNoteMl: 'കൊച്ചി കോർപ്പറേഷൻ, ആലുവ/അങ്കമാലി/കളമശ്ശേരി/തൃക്കാക്കര/തൃപ്പൂണിത്തുറ/മൂവാറ്റുപുഴ/പെരുമ്പാവൂർ ഉൾപ്പെടെ 13 നഗരസഭകൾ, ഗ്രാമപഞ്ചായത്തുകൾ',
    notableLocalities: ['Fort Kochi', 'Edappally', 'Kakkanad Infopark', 'Aluva', 'Angamaly', 'Nedumbassery (CIAL)', 'Tripunithura', 'Kothamangalam', 'Kalady'],
    riversAndNatureEn: 'Periyar, Muvattupuzha & Chalakudy river basins; Vembanad estuary, Thattekkad Bird Sanctuary, Bhoothathankettu',
    riversAndNatureMl: 'പെരിയാർ, മൂവാറ്റുപുഴ നദികൾ; വേമ്പനാട് അഴിമുഖം, തട്ടേക്കാട് പക്ഷിസങ്കേതം, ഭൂതത്താൻകെട്ട്',
    tourismHighlightsEn: 'Fort Kochi Chinese Fishing Nets, Mattancherry Palace, Kochi Water Metro, Cherai Beach, Hill Palace, Thattekkad & Paniyeli Poru',
    tourismHighlightsMl: 'ഫോർട്ട് കൊച്ചി, മട്ടാഞ്ചേരി കൊട്ടാരം, കൊച്ചി വാട്ടർ മെട്രോ, ചെറായി ബീച്ച്, ഹിൽ പാലസ്, തട്ടേക്കാട്',
    religiousHeritageEn: 'Chottanikkara Temple, Thrikkakara Vamanamoorthy Temple, Kalady Adi Sankara birthplace, Malayattoor & Vallarpadam Basilicas, Paradesi Synagogue, Cheraman-linked & Ernakulam Juma Masjids',
    religiousHeritageMl: 'ചോറ്റാനിക്കര, തൃക്കാക്കര ക്ഷേത്രം, കാലടി, മലയാറ്റൂർ & വല്ലാർപാടം ബസിലിക്ക, പരദേശി സിനഗോഗ്, എറണാകുളം ജുമാ മസ്ജിദ്',
    cultureFoodFestivalsEn: 'Kochi-Muziris Biennale, Cochin Carnival, Athachamayam, Kochi seafood & multicultural culinary heritage',
    cultureFoodFestivalsMl: 'കൊച്ചി-മുസിരിസ് ബിനാലെ, കൊച്ചിൻ കാർണിവൽ, അത്തച്ചമയം, കൊച്ചി തനത് ഭക്ഷ്യവൈവിധ്യം',
    economyIndustriesEn: 'Kerala commercial capital, Kochi Metro & Water Metro, Cochin Port & Shipyard, CIAL airport, Infopark IT, BPCL Kochi Refinery, FACT, Perumbavoor plywood',
    economyIndustriesMl: 'കേരളത്തിന്റെ വാണിജ്യ തലസ്ഥാനം, കൊച്ചി മെട്രോ, തുറമുഖം & കപ്പൽശാല, CIAL, ഇൻഫോപാർക്ക്, BPCL, FACT',
    officialPortalUrl: 'https://ernakulam.nic.in/',
    officialPortalHost: 'ernakulam.nic.in',
  },
  {
    id: 'thrissur',
    order: 8,
    nameEn: 'Thrissur',
    nameMl: 'തൃശ്ശൂർ',
    headquartersEn: 'Thrissur',
    headquartersMl: 'തൃശ്ശൂർ',
    regionZone: 'Central Kerala',
    lat: 10.5276,
    lng: 76.2144,
    taluks: ['Thrissur', 'Chalakudy', 'Chavakkad', 'Kodungallur', 'Kunnamkulam', 'Mukundapuram', 'Thalapilly'],
    localBodiesNoteEn: 'Thrissur Corporation, Municipalities (Chalakudy, Chavakkad, Guruvayur, Irinjalakuda, Kodungallur, Kunnamkulam, Wadakkanchery) & Gram Panchayats',
    localBodiesNoteMl: 'തൃശ്ശൂർ കോർപ്പറേഷൻ, ഗുരുവായൂർ/ചാലക്കുടി/ഇരിങ്ങാലക്കുട/കൊടുങ്ങല്ലൂർ/കുന്നംകുളം/വടക്കാഞ്ചേരി നഗരസഭകൾ, ഗ്രാമപഞ്ചായത്തുകൾ',
    notableLocalities: ['Swaraj Round', 'Guruvayur', 'Athirappilly', 'Kodungallur (Muziris)', 'Chalakudy', 'Irinjalakuda', 'Kunnamkulam', 'Peechi'],
    riversAndNatureEn: 'Bharathappuzha, Chalakudy & Karuvannur rivers; Peechi, Vazhani, Chimmini & Poringalkuthu dams; Kole wetlands',
    riversAndNatureMl: 'ചാലക്കുടി, കരുവന്നൂർ, ഭാരതപ്പുഴ നദികൾ; പീച്ചി, വാഴാനി, ചിമ്മിനി ഡാമുകൾ; കോൾ നിലങ്ങൾ',
    tourismHighlightsEn: 'Athirappilly & Vazhachal waterfalls, Vadakkunnathan Swaraj Round, Muziris Heritage Project, Peechi Dam, Snehatheeram Beach, Kerala Kalamandalam',
    tourismHighlightsMl: 'അതിരപ്പിള്ളി & വാഴച്ചാൽ, സ്വരാജ് റൗണ്ട്, മുസിരിസ് പൈതൃക പദ്ധതി, പീച്ചി ഡാം, സ്നേഹതീരം ബീച്ച്, കലാമണ്ഡലം',
    religiousHeritageEn: 'Vadakkunnathan Temple, Guruvayur Sree Krishna Temple, Kodungallur Bhagavathy, Cheraman Juma Masjid (India’s oldest mosque heritage), Our Lady of Dolours Basilica & St. Thomas Kodungallur',
    religiousHeritageMl: 'വടക്കുന്നാഥൻ ക്ഷേത്രം, ഗുരുവായൂർ, കൊടുങ്ങല്ലൂർ, ചേരമാൻ ജുമാ മസ്ജിദ്, പുത്തൻപള്ളി ബസിലിക്ക',
    cultureFoodFestivalsEn: 'Cultural Capital of Kerala — Thrissur Pooram, Pulikali, Kerala Kalamandalam, Sahitya/Sangeetha Nataka Akademis, Nendran chips & Vellayappam',
    cultureFoodFestivalsMl: 'കേരളത്തിന്റെ സാംസ്കാരിക തലസ്ഥാനം — തൃശ്ശൂർ പൂരം, പുലിക്കളി, കലാമണ്ഡലം, സാഹിത്യ അക്കാദമി',
    economyIndustriesEn: 'Gold jewellery manufacturing, banking/chit finance hub, Kerala Agricultural University (KAU), KFRI Peechi, textiles & tile/clay industries',
    economyIndustriesMl: 'സ്വർണ്ണാഭരണ നിർമ്മാണം, ബാങ്കിംഗ് മേഖല, KAU കാർഷിക സർവകലാശാല, KFRI, വസ്ത്ര വ്യാപാരം',
    officialPortalUrl: 'https://thrissur.nic.in/',
    officialPortalHost: 'thrissur.nic.in',
  },
  {
    id: 'palakkad',
    order: 9,
    nameEn: 'Palakkad',
    nameMl: 'പാലക്കാട്',
    headquartersEn: 'Palakkad',
    headquartersMl: 'പാലക്കാട്',
    regionZone: 'Central Kerala',
    lat: 10.7867,
    lng: 76.6548,
    taluks: ['Palakkad', 'Alathur', 'Chittur', 'Mannarkkad', 'Ottapalam', 'Pattambi', 'Attappady'],
    localBodiesNoteEn: 'Municipalities (Palakkad, Chittur-Thathamangalam, Ottapalam, Shoranur, Pattambi, Mannarkkad, Cherpulassery) & Gram Panchayats',
    localBodiesNoteMl: 'പാലക്കാട്, ചിറ്റൂർ, ഒറ്റപ്പാലം, ഷൊർണൂർ, പട്ടാമ്പി, മണ്ണാർക്കാട്, ചെർപ്പുളശ്ശേരി നഗരസഭകളും ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Malampuzha', 'Silent Valley', 'Nelliyampathy', 'Attappady', 'Ottapalam', 'Shoranur', 'Kalpathy', 'Kanjikode', 'Kollengode'],
    riversAndNatureEn: 'Bharathappuzha (Nila) & Bhavani rivers; Malampuzha, Walayar, Pothundi, Mangalam, Siruvani & Parambikulam reservoirs; Silent Valley National Park',
    riversAndNatureMl: 'ഭാരതപ്പുഴ (നിള), ഭവാനി നദികൾ; മലമ്പുഴ, പോത്തുണ്ടി, പറമ്പിക്കുളം ഡാമുകൾ; സൈലന്റ് വാലി ദേശീയോദ്യാനം',
    tourismHighlightsEn: 'Palakkad Fort (Tipu’s Fort), Malampuzha Dam & Gardens, Nelliyampathy hills, Silent Valley, Parambikulam Tiger Reserve, Kollengode paddy landscapes',
    tourismHighlightsMl: 'പാലക്കാട് കോട്ട, മലമ്പുഴ ഡാം, നെല്ലിയാമ്പതി, സൈലന്റ് വാലി, പറമ്പിക്കുളം, കൊല്ലങ്കോട്',
    religiousHeritageEn: 'Kalpathy Viswanathaswamy Temple, Jainimedu Jain Temple, Manappullikavu, Pallippuram & Pattambi historic mosques, St. Raphael’s Cathedral',
    religiousHeritageMl: 'കൽപ്പാത്തി ക്ഷേത്രം, ജൈനിമേട്, മണപ്പുള്ളിക്കാവ്, പട്ടാമ്പി നേർച്ച, സെന്റ് റാഫേൽ കത്തീഡ്രൽ',
    cultureFoodFestivalsEn: 'Kalpathy Ratholsavam, Nila river literary & Carnatic music heritage, Palakkad Matta rice (GI), Ramassery Idli, Pavakoothu',
    cultureFoodFestivalsMl: 'കൽപ്പാത്തി രഥോത്സവം, നിളാ സാംസ്കാരിക പൈതൃകം, പാലക്കാടൻ മട്ട അരി, രാമശ്ശേരി ഇഡ്ഡലി, തോൽപ്പാവക്കൂത്ത്',
    economyIndustriesEn: 'Granary of Kerala (paddy & coconut), IIT Palakkad, Kanjikode Industrial Corridor, Shoranur railway junction & metal tools, dairy',
    economyIndustriesMl: 'കേരളത്തിന്റെ നെല്ലറ, IIT പാലക്കാട്, കഞ്ചിക്കോട് വ്യവസായ മേഖല, ഷൊർണൂർ റെയിൽവേ ജംഗ്ഷൻ',
    officialPortalUrl: 'https://palakkad.nic.in/',
    officialPortalHost: 'palakkad.nic.in',
  },
  {
    id: 'malappuram',
    order: 10,
    nameEn: 'Malappuram',
    nameMl: 'മലപ്പുറം',
    headquartersEn: 'Malappuram',
    headquartersMl: 'മലപ്പുറം',
    regionZone: 'North Kerala (Malabar)',
    lat: 11.051,
    lng: 76.0711,
    taluks: ['Eranad', 'Kondotty', 'Nilambur', 'Perinthalmanna', 'Ponnani', 'Tirur', 'Tirurangadi'],
    localBodiesNoteEn: '12 Municipalities (Malappuram, Manjeri, Perinthalmanna, Tirur, Ponnani, Nilambur, Kottakkal, Kondotty, etc.) & 94 Gram Panchayats',
    localBodiesNoteMl: 'മലപ്പുറം, മഞ്ചേരി, പെരിന്തൽമണ്ണ, തിരൂർ, പൊന്നാനി, നിലമ്പൂർ, കോട്ടയ്ക്കൽ, കൊണ്ടോട്ടി ഉൾപ്പെടെ 12 നഗരസഭകളും 94 ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Nilambur', 'Kottakkal', 'Tirur', 'Ponnani', 'Perinthalmanna', 'Manjeri', 'Kondotty (Calicut Airport)', 'Mini Ooty (Arimbra)'],
    riversAndNatureEn: 'Chaliyar, Kadalundi & Bharathappuzha rivers; Nilambur Teak forests (Conolly’s Plot), Kadalundi Bird Sanctuary, Biyyam Kayal',
    riversAndNatureMl: 'ചാലിയാർ, കടലുണ്ടി, ഭാരതപ്പുഴ നദികൾ; നിലമ്പൂർ തേക്ക് തോട്ടങ്ങൾ, കടലുണ്ടി പക്ഷിസങ്കേതം, ബിയ്യം കായൽ',
    tourismHighlightsEn: 'Nilambur Teak Museum & Adyanpara waterfalls, Kottakkunnu, Mini Ooty Arimbra Hills, Kodikuthimala, Ponnani beach & Biyyam Kayal',
    tourismHighlightsMl: 'നിലമ്പൂർ തേക്ക് മ്യൂസിയം, ആഢ്യൻപാറ, കോട്ടക്കുന്ന്, മിനി ഊട്ടി, കൊടികുത്തിമല, പൊന്നാനി',
    religiousHeritageEn: 'Thirunavaya Navamukunda Temple, Kadampuzha Temple, Ponnani Valiya Juma Masjid, Mamburam Maqam, Kondotty & Malappuram heritage churches/mosques',
    religiousHeritageMl: 'തിരുന്നാവായ, കാടാമ്പുഴ ക്ഷേത്രം, പൊന്നാനി വലിയ ജുമാ മസ്ജിദ്, മമ്പുറം മഖാം, പൈതൃക ദേവാലയങ്ങൾ',
    cultureFoodFestivalsEn: 'Thunchan Parambu Tirur (birthplace of Malayalam father Ezhuthachan), Mappilappattu & Oppana, Sevens football passion, Malabar biryani & Pathiri',
    cultureFoodFestivalsMl: 'തുഞ്ചൻപറമ്പ് (തിരൂർ), മാപ്പിളപ്പാട്ട് & ഒപ്പന, സെവൻസ് ഫുട്ബോൾ, മലബാർ ബിരിയാണി & പത്തിരി',
    economyIndustriesEn: 'Kottakkal Arya Vaidya Sala (Ayurveda), Calicut International Airport (Karipur), NRI trade, education (Calicut Univ, AMU Centre, EFLU, Malayalam Univ), timber & spices',
    economyIndustriesMl: 'കോട്ടയ്ക്കൽ ആര്യവൈദ്യശാല, കരിപ്പൂർ വിമാനത്താവളം, മലയാളം & കാലിക്കറ്റ് സർവകലാശാലകൾ, വ്യാപാരം',
    officialPortalUrl: 'https://malappuram.nic.in/',
    officialPortalHost: 'malappuram.nic.in',
  },
  {
    id: 'kozhikode',
    order: 11,
    nameEn: 'Kozhikode',
    nameMl: 'കോഴിക്കോട്',
    headquartersEn: 'Kozhikode',
    headquartersMl: 'കോഴിക്കോട്',
    regionZone: 'North Kerala (Malabar)',
    lat: 11.2588,
    lng: 75.7804,
    taluks: ['Kozhikode', 'Koyilandy', 'Thamarassery', 'Vatakara'],
    localBodiesNoteEn: 'Kozhikode Corporation, Municipalities (Vatakara, Koyilandy, Feroke, Ramanattukara, Mukkam, Koduvally, Payyoli) & Gram Panchayats',
    localBodiesNoteMl: 'കോഴിക്കോട് കോർപ്പറേഷൻ, വടകര/കൊയിലാണ്ടി/ഫറോക്ക്/രാമനാട്ടുകര/മുക്കം/കൊടുവള്ളി/പയ്യോളി നഗരസഭകൾ, ഗ്രാമപഞ്ചായത്തുകൾ',
    notableLocalities: ['SM Street (Mittayi Theruvu)', 'Beypore', 'Kappad', 'Thamarassery', 'Vatakara', 'Koyilandy', 'Kakkayam', 'UL Cyberpark'],
    riversAndNatureEn: 'Chaliyar, Kallayi, Korapuzha & Kuttiyadi rivers; Kakkayam & Peruvannamuzhi dams; Malabar Wildlife Sanctuary & Kadalundi estuary',
    riversAndNatureMl: 'ചാലിയാർ, കല്ലായി, കോരപ്പുഴ, കുറ്റ്യാടി നദികൾ; കക്കയം-പെരുവണ്ണാമൂഴി ഡാമുകൾ; മലബാർ വന്യജീവി സങ്കേതം',
    tourismHighlightsEn: 'Kozhikode Beach, Kappad historic beach, Beypore Uru boatyard, Thusharagiri waterfalls, Kakkayam Dam, Mananchira Square, Pazhassi Raja Museum',
    tourismHighlightsMl: 'കോഴിക്കോട് ബീച്ച്, കാപ്പാട്, ബേപ്പൂർ ഉരു നിർമ്മാണശാല, തുഷാരഗിരി, കക്കയം, മാനാഞ്ചിറ',
    religiousHeritageEn: 'Tali Maha Shiva Temple, Lokanarkavu (Vatakara), Mishkal Mosque & Kuttichira heritage mosques, Mother of God Cathedral',
    religiousHeritageMl: 'തളി മഹാക്ഷേത്രം, ലോകനാർകാവ്, മിശ്കാൽ പള്ളി (കുറ്റിച്ചിറ), മദർ ഓഫ് ഗോഡ് കത്തീഡ്രൽ',
    cultureFoodFestivalsEn: 'UNESCO City of Literature — Kozhikode Halwa, Malabar Dum Biryani, Kallummakkaya, Kalaripayattu (Vadakkan Kalari) & Kerala Literature Festival',
    cultureFoodFestivalsMl: 'യുനെസ്കോ സാഹിത്യ നഗരം — കോഴിക്കോടൻ ഹൽവ, മലബാർ ബിരിയാണി, കല്ലുമ്മക്കായ, കളരിപ്പയറ്റ്, KLF',
    economyIndustriesEn: 'NIT Calicut, IIM Kozhikode, Cyberpark & UL Cyberpark IT, Beypore shipbuilding, Feroke tile heritage, spice trade & healthcare hub',
    economyIndustriesMl: 'NIT കോഴിക്കോട്, IIM കോഴിക്കോട്, സൈബർപാർക്ക്, ബേപ്പൂർ ഉരു, വ്യാപാര-ആരോഗ്യ കേന്ദ്രം',
    officialPortalUrl: 'https://kozhikode.nic.in/',
    officialPortalHost: 'kozhikode.nic.in',
  },
  {
    id: 'wayanad',
    order: 12,
    nameEn: 'Wayanad',
    nameMl: 'വയനാട്',
    headquartersEn: 'Kalpetta',
    headquartersMl: 'കൽപ്പറ്റ',
    regionZone: 'North Kerala (Malabar)',
    lat: 11.6854,
    lng: 76.132,
    taluks: ['Vythiri', 'Mananthavady', 'Sulthan Bathery'],
    localBodiesNoteEn: 'Municipalities (Kalpetta, Mananthavady, Sulthan Bathery) & 23 Gram Panchayats',
    localBodiesNoteMl: 'കൽപ്പറ്റ, മാനന്തവാടി, സുൽത്താൻ ബത്തേരി നഗരസഭകളും 23 ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Kalpetta', 'Sulthan Bathery', 'Mananthavady', 'Vythiri', 'Meppadi', 'Edakkal', 'Pulpally', 'Thirunelli'],
    riversAndNatureEn: 'Kabini river (east-flowing) & tributaries; Banasura Sagar & Karapuzha dams; Wayanad Wildlife Sanctuary, Chembra Peak & Pookode Lake',
    riversAndNatureMl: 'കബനി നദി, ബാണാസുര സാഗർ & കാരാപ്പുഴ അണക്കെട്ടുകൾ, വയനാട് വന്യജീവി സങ്കേതം, ചെമ്പ്ര കൊടുമുടി, പൂക്കോട് തടാകം',
    tourismHighlightsEn: 'Edakkal Caves (prehistoric petroglyphs), Banasura Sagar Dam, Pookode Lake, Soochippara & Meenmutty waterfalls, Kuruva Island, Muthanga/Tholpetty safaris',
    tourismHighlightsMl: 'എടയ്ക്കൽ ഗുഹകൾ, ബാണാസുര സാഗർ ഡാം, പൂക്കോട് തടാകം, സൂചിപ്പാറ, കുറുവ ദ്വീപ്, മുത്തങ്ങ വന്യജീവി സങ്കേതം',
    religiousHeritageEn: 'Thirunelli Mahavishnu Temple, Bathery Jain Temple, Pallikkunnu Church, Korome Mosque & Pazhassi Raja Memorial',
    religiousHeritageMl: 'തിരുനെല്ലി ക്ഷേത്രം, ബത്തേരി ജൈനക്ഷേത്രം, പള്ളിക്കുന്ന് പള്ളി, കോറോം പള്ളി, പഴശ്ശി സ്മാരകം',
    cultureFoodFestivalsEn: 'Rich tribal heritage (Paniya, Kurichya, Adiya, Kattunayakan), Wayanad Robusta coffee, bamboo rice payasam, traditional archery & folk music',
    cultureFoodFestivalsMl: 'ആദിവാസി സാംസ്കാരിക പൈതൃകം, വയനാട് റോബസ്റ്റ കാപ്പി, മുളയരി പായസം, നാടൻ കലകൾ',
    economyIndustriesEn: 'Coffee, black pepper, cardamom, ginger, turmeric, tea plantations, KVASU Pookode, eco-tourism & spice cooperatives',
    economyIndustriesMl: 'കാപ്പി, കുരുമുളക്, ഇഞ്ചി, മഞ്ഞൾ, തേയില കൃഷി, KVASU പൂക്കോട്, ഇക്കോ-ടൂറിസം',
    officialPortalUrl: 'https://wayanad.nic.in/',
    officialPortalHost: 'wayanad.nic.in',
  },
  {
    id: 'kannur',
    order: 13,
    nameEn: 'Kannur',
    nameMl: 'കണ്ണൂർ',
    headquartersEn: 'Kannur',
    headquartersMl: 'കണ്ണൂർ',
    regionZone: 'North Kerala (Malabar)',
    lat: 11.8745,
    lng: 75.3704,
    taluks: ['Kannur', 'Thalassery', 'Taliparamba', 'Iritty', 'Payyanur'],
    localBodiesNoteEn: 'Kannur Corporation, Municipalities (Thalassery, Taliparamba, Payyanur, Mattannur, Iritty, Koothuparamba, Anthoor, Sreekandapuram, Panoor) & Gram Panchayats',
    localBodiesNoteMl: 'കണ്ണൂർ കോർപ്പറേഷൻ, തലശ്ശേരി/തളിപ്പറമ്പ്/പയ്യന്നൂർ/മട്ടന്നൂർ/ഇരിട്ടി/കൂത്തുപറമ്പ് നഗരസഭകൾ, ഗ്രാമപഞ്ചായത്തുകൾ',
    notableLocalities: ['Thalassery', 'Payyanur', 'Taliparamba', 'Mattannur (Kannur Airport)', 'Muzhappilangad', 'Paithalmala', 'Ezhimala', 'Iritty'],
    riversAndNatureEn: 'Valapattanam, Kuppam, Mahe, Anjarakkandy & Kavvayi backwaters; Pazhassi Dam, Aralam Wildlife Sanctuary & Paithalmala hills',
    riversAndNatureMl: 'വളപട്ടണം, കുപ്പം, അഞ്ചരക്കണ്ടി നദികൾ; കവ്വായി കായൽ, പഴശ്ശി ഡാം, ആറളം വന്യജീവി സങ്കേതം, പൈതൽമല',
    tourismHighlightsEn: 'Muzhappilangad Drive-in Beach, St. Angelo Fort, Arakkal Museum, Paithalmala, Kavvayi backwaters, Dharmadam Island, Kannur International Airport',
    tourismHighlightsMl: 'മുഴപ്പിലങ്ങാട് ഡ്രൈവ്-ഇൻ ബീച്ച്, സെന്റ് ആഞ്ചലോ കോട്ട, അറയ്ക്കൽ മ്യൂസിയം, പൈതൽമല, കവ്വായി കായൽ',
    religiousHeritageEn: 'Parassinikkadavu Muthappan Temple, Rajarajeshwara Temple Taliparamba, Kottiyoor, Madayi Palli, Odathil Palli Thalassery, Holy Trinity Cathedral',
    religiousHeritageMl: 'പറശ്ശിനിക്കടവ് മുത്തപ്പൻ മടപ്പുര, തളിപ്പറമ്പ് രാജരാജേശ്വര ക്ഷേത്രം, കൊട്ടിയൂർ, മാടായി പള്ളി, ഓടത്തിൽ പള്ളി',
    cultureFoodFestivalsEn: 'Land of Looms & Lores — Theyyam ritual art, Thalassery Biryani, Malabar snacks (Unnakkaya, Chattipathiri), Payyanur Pavithra Mothiram',
    cultureFoodFestivalsMl: 'തെയ്യങ്ങളുടെയും കൈത്തറിയുടെയും നാട് — തെയ്യം, തലശ്ശേരി ബിരിയാണി, ഉന്നക്കായ, പയ്യന്നൂർ പവിത്രമോതിരം',
    economyIndustriesEn: 'Kannur handloom exports, Kannur International Airport (Mattannur), Indian Naval Academy Ezhimala, Kannur University, cashew, plywood & spice trade',
    economyIndustriesMl: 'കണ്ണൂർ കൈത്തറി കയറ്റുമതി, കണ്ണൂർ അന്താരാഷ്ട്ര വിമാനത്താവളം, ഏഴിമല നാവിക അക്കാദമി, കണ്ണൂർ യൂണിവേഴ്സിറ്റി',
    officialPortalUrl: 'https://kannur.nic.in/',
    officialPortalHost: 'kannur.nic.in',
  },
  {
    id: 'kasaragod',
    order: 14,
    nameEn: 'Kasaragod',
    nameMl: 'കാസർകോട്',
    headquartersEn: 'Kasaragod',
    headquartersMl: 'കാസർകോട്',
    regionZone: 'North Kerala (Malabar)',
    lat: 12.4996,
    lng: 74.9869,
    taluks: ['Kasaragod', 'Hosdurg', 'Vellarikundu', 'Manjeshwaram'],
    localBodiesNoteEn: 'Municipalities (Kasaragod, Kanhangad, Nileshwaram) & 38 Gram Panchayats',
    localBodiesNoteMl: 'കാസർകോട്, കാഞ്ഞങ്ങാട്, നീലേശ്വരം നഗരസഭകളും 38 ഗ്രാമപഞ്ചായത്തുകളും',
    notableLocalities: ['Bekal', 'Kanhangad', 'Nileshwaram', 'Ranipuram', 'Manjeshwaram', 'Chandragiri', 'Kumbala', 'Valiyaparamba'],
    riversAndNatureEn: '12 rivers including Chandragiri, Karyangode & Shiriya; Valiyaparamba backwaters, Ranipuram evergreen hills & Kasaragod coast',
    riversAndNatureMl: 'ചന്ദ്രഗിരി, കാര്യങ്കോട് ഉൾപ്പെടെ 12 നദികൾ; വലിയപറമ്പ് കായൽ, റാണിപുരം മലനിരകൾ',
    tourismHighlightsEn: 'Bekal Fort & Beach, Ranipuram hill station, Valiyaparamba backwaters, Chandragiri Fort, Kappil Beach, Nileshwaram cultural town',
    tourismHighlightsMl: 'ബേക്കൽ കോട്ട & ബീച്ച്, റാണിപുരം, വലിയപറമ്പ് കായൽ, ചന്ദ്രഗിരി കോട്ട, കാപ്പിൽ ബീച്ച്',
    religiousHeritageEn: 'Ananthapura Lake Temple, Madhur Siddhivinayaka Temple, Malik Dinar Mosque (Thalangara), Bela Our Lady of Sorrows Church, Anandashram Kanhangad',
    religiousHeritageMl: 'അനന്തപുര തടാക ക്ഷേത്രം, മധൂർ ക്ഷേത്രം, മാലിക് ദീനാർ പള്ളി, ബേള പള്ളി, ആനന്ദാശ്രമം കാഞ്ഞങ്ങാട്',
    cultureFoodFestivalsEn: 'Sapta Bhasha Sangama Bhoomi (7-language cultural harmony), Yakshagana, Theyyam, Kasaragod Saree (GI), Kori Rotti & Malabar cuisine',
    cultureFoodFestivalsMl: 'സപ്തഭാഷാ സംഗമഭൂമി — യക്ഷഗാനം, തെയ്യം, കാസർകോട് സാരി (GI), തനത് മലബാർ-തുളു വിഭവങ്ങൾ',
    economyIndustriesEn: 'CPCRI (Central Plantation Crops Research Institute), Central University of Kerala (Periye), arecanut, coconut, cashew, handloom & coir',
    economyIndustriesMl: 'CPCRI ഗവേഷണ കേന്ദ്രം, കേന്ദ്ര സർവകലാശാല (പെരിയ), അടയ്ക്ക-തെങ്ങ്-കശുവണ്ടി കൃഷി, കൈത്തറി',
    officialPortalUrl: 'https://kasaragod.nic.in/',
    officialPortalHost: 'kasaragod.nic.in',
  },
];

export const KERALA_KNOWLEDGE_CATEGORIES: KeralaKnowledgeCategory[] = [
  {
    id: 'geography_admin',
    number: 1,
    nameEn: 'Local Geography & Administration',
    nameMl: 'പ്രാദേശിക ഭൂമിശാസ്ത്രവും ഭരണകൂടവും',
    summaryEn: '14 districts, taluks, revenue villages, Gram Panchayats, Municipalities, Corporations & local wards.',
    summaryMl: '14 ജില്ലകൾ, താലൂക്കുകൾ, വില്ലേജുകൾ, ഗ്രാമപഞ്ചായത്തുകൾ, നഗരസഭകൾ, കോർപ്പറേഷനുകൾ.',
    mapSearchQuery: 'Gram Panchayat Municipality Village Office Taluk Office Kerala',
    pinColor: '#0B6E4F',
    officialPortalName: 'LSGD Kerala',
    officialPortalUrl: 'https://lsgkerala.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ താലൂക്കുകളും പ്രധാന പഞ്ചായത്തുകളും വില്ലേജ് ഓഫീസ് സേവനങ്ങളും എന്തെല്ലാം?',
    sampleQueryEn: 'List the taluks, major local bodies, and administrative headquarters of this district.',
    linkedModule: 'government',
    linkedModuleLabelMl: 'സർക്കാർ സേവനങ്ങൾ തുറക്കൂ',
    linkedModuleLabelEn: 'Open Gov Services',
  },
  {
    id: 'transportation',
    number: 2,
    nameEn: 'Transportation',
    nameMl: 'ഗതാഗതവും യാത്രയും',
    summaryEn: 'National/State highways, bridges, railways, KSRTC & private buses, taxis, Kochi Metro/Water Metro & 4 airports.',
    summaryMl: 'ഹൈവേകൾ, പാലങ്ങൾ, റെയിൽവേ സ്റ്റേഷനുകൾ, KSRTC & സ്വകാര്യ ബസുകൾ, വിമാനത്താവളങ്ങൾ, വാട്ടർ മെട്രോ.',
    mapSearchQuery: 'KSRTC Bus Stand Railway Station Airport Kerala',
    pinColor: '#047857',
    officialPortalName: 'KSRTC Online',
    officialPortalUrl: 'https://online.keralartc.com/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രധാന റെയിൽവേ സ്റ്റേഷനുകൾ, KSRTC ഡിപ്പോകൾ, അടുത്തുള്ള വിമാനത്താവളം എന്നിവ ഏതെല്ലാം?',
    sampleQueryEn: 'What are the major railway stations, KSRTC depots, highways, and nearest airport for this district?',
    linkedModule: 'travel',
    linkedModuleLabelMl: 'യാത്രാ സഹായി തുറക്കൂ',
    linkedModuleLabelEn: 'Open Travel Hub',
  },
  {
    id: 'healthcare',
    number: 3,
    nameEn: 'Healthcare',
    nameMl: 'ആരോഗ്യവും ആശുപത്രികളും',
    summaryEn: 'Medical colleges, District/Taluk hospitals, PHCs/FHCs, private hospitals, 108 ambulance & Disha 1056.',
    summaryMl: 'മെഡിക്കൽ കോളേജുകൾ, ജില്ലാ/താലൂക്ക് ആശുപത്രികൾ, FHC/PHC, 108 ആംബുലൻസ്, ദിശ 1056.',
    mapSearchQuery: 'Government Hospital Medical College Family Health Centre Kerala',
    pinColor: '#B91C1C',
    officialPortalName: 'DHS Kerala / eHealth',
    officialPortalUrl: 'https://dhs.kerala.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രധാന സർക്കാർ മെഡിക്കൽ കോളേജുകളും ജില്ലാ/താലൂക്ക് ആശുപത്രികളും അടിയന്തര നമ്പറുകളും എന്തെല്ലാം?',
    sampleQueryEn: 'Which major government hospitals, medical colleges, and emergency helplines serve this district?',
    linkedModule: 'medical',
    linkedModuleLabelMl: 'ആശുപത്രികൾ തുറക്കൂ',
    linkedModuleLabelEn: 'Open Hospitals Map',
  },
  {
    id: 'education',
    number: 4,
    nameEn: 'Education',
    nameMl: 'വിദ്യാഭ്യാസം',
    summaryEn: 'SCERT/CBSE schools, colleges, Kerala universities, KEAM/NEET, e-Grantz scholarships & career paths.',
    summaryMl: 'സ്കൂളുകൾ, കോളേജുകൾ, സർവകലാശാലകൾ, പ്രവേശന പരീക്ഷകൾ, സ്കോളർഷിപ്പുകൾ, കരിയർ സഹായം.',
    mapSearchQuery: 'Government College University Polytechnic Higher Secondary School Kerala',
    pinColor: '#1D4ED8',
    officialPortalName: 'CEE Kerala / Higher Ed',
    officialPortalUrl: 'https://cee.kerala.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രമുഖ കോളേജുകളും സർവകലാശാലകളും പോളിടെക്നിക്കുകളും സ്കോളർഷിപ്പ് വിവരങ്ങളും പറയാമോ?',
    sampleQueryEn: 'What prominent universities, government colleges, and polytechnics are located in this district?',
    linkedModule: 'education',
    linkedModuleLabelMl: 'വിദ്യാഭ്യാസ സഹായി തുറക്കൂ',
    linkedModuleLabelEn: 'Open Education Hub',
  },
  {
    id: 'agriculture',
    number: 5,
    nameEn: 'Agriculture',
    nameMl: 'കൃഷിയും കർഷകസഹായവും',
    summaryEn: 'Kerala crops, plantations, soil health, bio-fertilizers, irrigation, Krishi Bhavans, AIMS subsidies & markets.',
    summaryMl: 'വിളകൾ, മണ്ണ് പരിശോധന, ജൈവവളം, ജലസേചനം, കൃഷിഭവനുകൾ, സബ്സിഡികൾ, കാർഷിക വിപണികൾ.',
    mapSearchQuery: 'Krishi Bhavan Krishi Vigyan Kendra VFPCK Market Kerala',
    pinColor: '#15803D',
    officialPortalName: 'AIMS Kerala',
    officialPortalUrl: 'https://aims.kerala.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രധാന വിളകളും കൃഷിഭവൻ / KVK സേവനങ്ങളും കർഷക വിപണികളും ഏതെല്ലാം?',
    sampleQueryEn: 'What are the major crops, agricultural offices, KVKs, and farmer markets in this district?',
    linkedModule: 'agriculture',
    linkedModuleLabelMl: 'കൃഷി സഹായി തുറക്കൂ',
    linkedModuleLabelEn: 'Open Agriculture Hub',
  },
  {
    id: 'tourism',
    number: 6,
    nameEn: 'Tourism',
    nameMl: 'ടൂറിസം & വിനോദസഞ്ചാരം',
    summaryEn: 'Beaches, dams, hill stations, waterfalls, wildlife sanctuaries, backwaters, forts & Responsible Tourism.',
    summaryMl: 'ബീച്ചുകൾ, അണക്കെട്ടുകൾ, വെള്ളച്ചാട്ടങ്ങൾ, വന്യജീവി സങ്കേതങ്ങൾ, കായലുകൾ, ചരിത്രസ്മാരകങ്ങൾ.',
    mapSearchQuery: 'Tourist Attraction Waterfall Beach Wildlife Sanctuary Hill Station Kerala',
    pinColor: '#0F766E',
    officialPortalName: 'Kerala Tourism',
    officialPortalUrl: 'https://www.keralatourism.org/',
    sampleQueryMl: 'ഈ ജില്ലയിൽ കുടുംബത്തോടൊപ്പം കാണാൻ പറ്റുന്ന പ്രധാന ടൂറിസം കേന്ദ്രങ്ങളും പ്രകൃതിഭംഗിയുള്ള സ്ഥലങ്ങളും ഏതെല്ലാം?',
    sampleQueryEn: 'What are the best beaches, hill stations, waterfalls, dams, and heritage spots to visit in this district?',
  },
  {
    id: 'rivers_nature',
    number: 7,
    nameEn: 'Rivers & Natural Resources',
    nameMl: 'നദികളും പ്രകൃതിവിഭവങ്ങളും',
    summaryEn: '44 rivers of Kerala, backwater lakes, reservoirs, dams, canals, Western Ghats forests & Ramsar wetlands.',
    summaryMl: 'കേരളത്തിലെ 44 നദികൾ, കായലുകൾ, അണക്കെട്ടുകൾ, കനാലുകൾ, പശ്ചിമഘട്ട വനങ്ങൾ, തണ്ണീർത്തടങ്ങൾ.',
    mapSearchQuery: 'Dam Reservoir Lake River Wildlife Sanctuary National Park Kerala',
    pinColor: '#0369A1',
    officialPortalName: 'Kerala Irrigation / Forest Dept',
    officialPortalUrl: 'https://forest.kerala.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലൂടെ ഒഴുകുന്ന പ്രധാന നദികൾ, അണക്കെട്ടുകൾ, കായലുകൾ, സംരക്ഷിത വനങ്ങൾ എന്നിവ ഏതെല്ലാം?',
    sampleQueryEn: 'Which major rivers, dams, reservoirs, wetlands, and forest reserves are in this district?',
  },
  {
    id: 'religious_places',
    number: 8,
    nameEn: 'Religious Places',
    nameMl: 'ആരാധനാലയങ്ങളും തീർത്ഥാടന കേന്ദ്രങ്ങളും',
    summaryEn: 'Temples, churches, mosques, synagogues, Jain shrines & pilgrimage heritage of all communities in Kerala.',
    summaryMl: 'എല്ലാ മതവിഭാഗങ്ങളുടെയും ചരിത്രപ്രസിദ്ധ ക്ഷേത്രങ്ങൾ, പള്ളികൾ, മസ്ജിദുകൾ, തീർത്ഥാടന കേന്ദ്രങ്ങൾ.',
    mapSearchQuery: 'Historic Temple Church Mosque Pilgrimage Centre Kerala',
    pinColor: '#9A6A12',
    officialPortalName: 'Kerala Pilgrim Heritage',
    officialPortalUrl: 'https://www.keralatourism.org/pilgrimage/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രധാന ക്ഷേത്രങ്ങൾ, ക്രൈസ്തവ ദേവാലയങ്ങൾ, ജുമാ മസ്ജിദുകൾ, തീർത്ഥാടന കേന്ദ്രങ്ങൾ എന്നിവ പരിചയപ്പെടുത്താമോ?',
    sampleQueryEn: 'Share prominent temples, churches, mosques, and pilgrimage heritage centres across all communities in this district.',
  },
  {
    id: 'government_services',
    number: 9,
    nameEn: 'Government Services',
    nameMl: 'സർക്കാർ സേവനങ്ങളും ക്ഷേമപദ്ധതികളും',
    summaryEn: 'Collectorates, Taluk/Village offices, Akshaya, e-District certificates, K-SMART LSGD & welfare pensions.',
    summaryMl: 'കളക്ടറേറ്റ്, താലൂക്ക്/വില്ലേജ് ഓഫീസുകൾ, അക്ഷയ, ഇ-ഡിസ്ട്രിക്റ്റ്, കെ-സ്മാർട്ട്, ക്ഷേമ പെൻഷനുകൾ.',
    mapSearchQuery: 'District Collectorate Akshaya Centre Government Office Kerala',
    pinColor: '#0B3A63',
    officialPortalName: 'Kerala Govt / e-District',
    officialPortalUrl: 'https://edistrict.kerala.gov.in/',
    sampleQueryMl: 'കേരളത്തിൽ K-SMART, e-District, അക്ഷയ കേന്ദ്രങ്ങൾ വഴി സർട്ടിഫിക്കറ്റുകളും ക്ഷേമപദ്ധതികളും എങ്ങനെ നേടാം?',
    sampleQueryEn: 'How can citizens access Kerala K-SMART, e-District certificates, and Collectorate/Akshaya services?',
    linkedModule: 'government',
    linkedModuleLabelMl: 'സർക്കാർ പോർട്ടലുകൾ തുറക്കൂ',
    linkedModuleLabelEn: 'Open Gov Services',
  },
  {
    id: 'police_emergency',
    number: 10,
    nameEn: 'Police & Emergency Services',
    nameMl: 'പോലീസ് & അടിയന്തര സേവനങ്ങൾ',
    summaryEn: 'Kerala Police stations, Pol-App, Fire & Rescue (101), KSDMA Disaster Management (1077/1070), 112 & 1930.',
    summaryMl: 'പോലീസ് സ്റ്റേഷനുകൾ, ഫയർ & റെസ്ക്യൂ (101), ദുരന്തനിവാരണം (1077), 112, സൈബർ സഹായം 1930.',
    mapSearchQuery: 'Police Station Fire and Rescue Station Kerala',
    pinColor: '#991B1B',
    officialPortalName: 'Kerala Police / KSDMA',
    officialPortalUrl: 'https://keralapolice.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രധാന അടിയന്തര നമ്പറുകളും പോലീസ്, ഫയർ ഫോഴ്സ്, ദുരന്തനിവാരണ (1077) സേവനങ്ങളും എങ്ങനെ ഉപയോഗിക്കാം?',
    sampleQueryEn: 'Explain Kerala Police, Fire & Rescue, and KSDMA district disaster management emergency procedures.',
    linkedModule: 'government',
    linkedModuleLabelMl: 'പോലീസ് & നിയമ സഹായം',
    linkedModuleLabelEn: 'Police & Legal Help',
  },
  {
    id: 'employment_skills',
    number: 11,
    nameEn: 'Employment & Skill Development',
    nameMl: 'തൊഴിലും നൈപുണ്യ വികസനവും',
    summaryEn: 'Kerala PSC, District Employment Exchanges, DWMS Kerala Knowledge Economy Mission, ASAP Kerala & ITIs.',
    summaryMl: 'കേരള PSC, എംപ്ലോയ്മെന്റ് എക്സ്ചേഞ്ച്, DWMS, ASAP കേരള, ITI & തൊഴിൽ പരിശീലനം.',
    mapSearchQuery: 'District Employment Exchange ASAP Community Skill Park ITI Kerala',
    pinColor: '#4338CA',
    officialPortalName: 'Kerala PSC / DWMS',
    officialPortalUrl: 'https://knowledgemission.kerala.gov.in/',
    sampleQueryMl: 'കേരളത്തിലെ യുവജനങ്ങൾക്ക് എംപ്ലോയ്മെന്റ് എക്സ്ചേഞ്ച്, DWMS, ASAP കേരള, PSC വഴി തൊഴിലും പരിശീലനവും എങ്ങനെ നേടാം?',
    sampleQueryEn: 'How can Kerala job seekers register with Employment Exchange, DWMS, ASAP Kerala, and Kerala PSC?',
    linkedModule: 'education',
    linkedModuleLabelMl: 'കരിയർ & സ്കിൽ സഹായി',
    linkedModuleLabelEn: 'Open Career & Skills',
  },
  {
    id: 'art_culture_history',
    number: 12,
    nameEn: 'Art, Culture & History',
    nameMl: 'കല, സംസ്കാരം & ചരിത്രം',
    summaryEn: 'Kathakali, Theyyam, Mohiniyattam, Kalaripayattu, Malayalam literature, museums, palaces & folklore.',
    summaryMl: 'കഥകളി, തെയ്യം, മോഹിനിയാട്ടം, കളരിപ്പയറ്റ്, മലയാള സാഹിത്യം, മ്യൂസിയങ്ങൾ, നാടൻ കലകൾ.',
    mapSearchQuery: 'Museum Cultural Centre Heritage Palace Art Gallery Kerala',
    pinColor: '#7C2D12',
    officialPortalName: 'Kerala Culture Dept',
    officialPortalUrl: 'https://www.keralaculture.org/',
    sampleQueryMl: 'ഈ ജില്ലയുടെ പ്രധാന ചരിത്ര പൈതൃകം, പരമ്പരാഗത കലാരൂപങ്ങൾ, മ്യൂസിയങ്ങൾ, സാഹിത്യ സംഭാവനകൾ എന്നിവ പറയാമോ?',
    sampleQueryEn: 'Tell me about the history, traditional art forms, museums, and cultural landmarks of this district.',
  },
  {
    id: 'food_festivals',
    number: 13,
    nameEn: 'Food & Festivals',
    nameMl: 'ഭക്ഷണവും ഉത്സവങ്ങളും',
    summaryEn: 'Kerala Sadya, regional Malabar/Central/Travancore specialties, Onam, Vishu, Poorams, Boat Races, Eid & Christmas.',
    summaryMl: 'സദ്യ, പ്രാദേശിക രുചികൾ, ഓണം, വിഷു, പൂരങ്ങൾ, വള്ളംകളികൾ, പെരുന്നാളുകൾ, ഉത്സവങ്ങൾ.',
    mapSearchQuery: 'Traditional Kerala Restaurant Heritage Food Market Kerala',
    pinColor: '#B45309',
    officialPortalName: 'Kerala Festival Calendar',
    officialPortalUrl: 'https://www.keralatourism.org/event/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രശസ്തമായ തനത് ഭക്ഷണ വിഭവങ്ങളും പ്രധാന ഉത്സവങ്ങളും സാംസ്കാരിക ആഘോഷങ്ങളും ഏതെല്ലാം?',
    sampleQueryEn: 'What are the signature local foods, traditional delicacies, and major festivals of this district?',
  },
  {
    id: 'water_electricity',
    number: 14,
    nameEn: 'Water & Electricity',
    nameMl: 'ജലവും വൈദ്യുതിയും (KWA & KSEB)',
    summaryEn: 'KSEB 1912 power support, KWA 1916 water supply, online bills, outage complaints, rooftop solar & safety.',
    summaryMl: 'KSEB (1912), കേരള വാട്ടർ അതോറിറ്റി (1916), ബിൽ അടവ്, പരാതികൾ, സോളാർ, സുരക്ഷ.',
    mapSearchQuery: 'KSEB Section Office Kerala Water Authority Office',
    pinColor: '#A16207',
    officialPortalName: 'KSEB / KWA Kerala',
    officialPortalUrl: 'https://kseb.in/',
    sampleQueryMl: 'കേരളത്തിൽ KSEB വൈദ്യുതി തടസ്സവും KWA കുടിവെള്ള പരാതിയും എങ്ങനെ ഓൺലൈനായും ഫോണിലും അറിയിക്കാം?',
    sampleQueryEn: 'How to contact local KSEB and Kerala Water Authority offices for bills, connections, and outage complaints?',
    linkedModule: 'utilities',
    linkedModuleLabelMl: 'ജലവും വൈദ്യുതിയും തുറക്കൂ',
    linkedModuleLabelEn: 'Open Water & Power',
  },
  {
    id: 'industries_commerce',
    number: 15,
    nameEn: 'Industries & Commerce',
    nameMl: 'വ്യവസായവും വാണിജ്യവും',
    summaryEn: 'IT Parks, MSMEs, KSIDC, KINFRA, DIC district industries centres, K-SWIFT single window, coir, handloom & markets.',
    summaryMl: 'IT പാർക്കുകൾ, MSME, KSIDC, KINFRA, ജില്ലാ വ്യവസായ കേന്ദ്രം (DIC), K-SWIFT, വ്യാപാര കേന്ദ്രങ്ങൾ.',
    mapSearchQuery: 'District Industries Centre KINFRA Industrial Park Trade Market Kerala',
    pinColor: '#1E40AF',
    officialPortalName: 'Kerala Industries / K-SWIFT',
    officialPortalUrl: 'https://kswift.kerala.gov.in/',
    sampleQueryMl: 'ഈ ജില്ലയിലെ പ്രധാന വ്യവസായ മേഖലകളും പുതിയ സംരംഭം തുടങ്ങാൻ DIC / K-SWIFT വഴിയുള്ള സഹായങ്ങളും എന്തെല്ലാം?',
    sampleQueryEn: 'What are the key industries, KINFRA/IT parks, and DIC/K-SWIFT startup supports in this district?',
  },
  {
    id: 'environment_weather',
    number: 16,
    nameEn: 'Environment & Weather',
    nameMl: 'പരിസ്ഥിതിയും കാലാവസ്ഥയും',
    summaryEn: 'Live Kerala district weather, southwest/northeast monsoon alerts, KSDMA landslide/flood readiness & Haritha Keralam.',
    summaryMl: 'തത്സമയ കാലാവസ്ഥ, മഴ മുന്നറിയിപ്പുകൾ, ഉരുൾപൊട്ടൽ/വെള്ളപ്പൊക്ക ജാഗ്രത, ഹരിത കേരളം, മാലിന്യ സംസ്കരണം.',
    mapSearchQuery: 'Haritha Karma Sena Biodiversity Park Weather Observatory Kerala',
    pinColor: '#0D9488',
    officialPortalName: 'KSDMA / IMD Kerala',
    officialPortalUrl: 'https://sdma.kerala.gov.in/',
    sampleQueryMl: 'കേരളത്തിലെ മഴക്കാല/വേനൽക്കാല കാലാവസ്ഥാ മുന്നറിയിപ്പുകളും KSDMA സുരക്ഷാ നിർദ്ദേശങ്ങളും എങ്ങനെ പരിശോധിക്കാം?',
    sampleQueryEn: 'How do Kerala residents check official IMD rainfall alerts, KSDMA landslide warnings, and environmental guidelines?',
  },
  {
    id: 'small_business_coop',
    number: 17,
    nameEn: 'Small Businesses & Cooperatives',
    nameMl: 'ചെറുകിട സംരംഭങ്ങളും സഹകരണ സംഘങ്ങളും',
    summaryEn: 'Kudumbashree units, Kerala Bank & Primary Agricultural Credit Societies, SHGs, micro-enterprises & startup loans.',
    summaryMl: 'കുടുംബശ്രീ സംരംഭങ്ങൾ, സഹകരണ ബാങ്കുകൾ, സ്വയംസഹായ സംഘങ്ങൾ, ചെറുകിട വായ്പാ പദ്ധതികൾ.',
    mapSearchQuery: 'Kudumbashree Office Cooperative Bank Service Cooperative Society Kerala',
    pinColor: '#0F766E',
    officialPortalName: 'Kudumbashree Kerala',
    officialPortalUrl: 'https://www.kudumbashree.org/',
    sampleQueryMl: 'കുടുംബശ്രീ വഴിയും സഹകരണ സംഘങ്ങൾ വഴിയും ചെറുകിട ബിസിനസുകൾക്കും വനിതാ സംരംഭങ്ങൾക്കും എന്തെല്ലാം സഹായങ്ങൾ ലഭിക്കും?',
    sampleQueryEn: 'How do Kudumbashree micro-enterprises, SHGs, and Kerala cooperative societies support small local businesses?',
  },
  {
    id: 'local_community',
    number: 18,
    nameEn: 'Local Information & Community Life',
    nameMl: 'പ്രാദേശിക വിവരങ്ങളും സമൂഹജീവിതവും',
    summaryEn: 'Kerala State Library Council (Grandhasalas), community halls, sports clubs, Akshaya, post offices & civic events.',
    summaryMl: 'ഗ്രന്ഥശാലകൾ (ലൈബ്രറികൾ), കമ്മ്യൂണിറ്റി ഹാളുകൾ, കായിക കേന്ദ്രങ്ങൾ, പോസ്റ്റ് ഓഫീസുകൾ, പ്രാദേശിക സേവനങ്ങൾ.',
    mapSearchQuery: 'Public Library Grandhasala Community Hall Post Office Kerala',
    pinColor: '#6D28D9',
    officialPortalName: 'Kerala Library Council / PRD',
    officialPortalUrl: 'https://prd.kerala.gov.in/',
    sampleQueryMl: 'കേരളത്തിലെ പൊതു ഗ്രന്ഥശാലകൾ, കമ്മ്യൂണിറ്റി സെന്ററുകൾ, പ്രാദേശിക സർക്കാർ അറിയിപ്പുകൾ (PRD) എന്നിവ എങ്ങനെ കണ്ടെത്താം?',
    sampleQueryEn: 'How can residents find local public libraries (Grandhasalas), community centres, and Kerala PRD public announcements?',
  },
];

export const KERALA_EMERGENCY_NUMBERS = [
  { number: '112', labelMl: 'ദേശീയ അടിയന്തര സഹായം (പോലീസ്/അപകടം)', labelEn: 'All-in-One Emergency (Police/Rescue)' },
  { number: '101', labelMl: 'ഫയർ & റെസ്ക്യൂ (അഗ്നിരക്ഷാസേന)', labelEn: 'Kerala Fire & Rescue Services' },
  { number: '108', labelMl: 'കനിവ് 108 ആംബുലൻസ്', labelEn: 'Kaniv 108 Emergency Ambulance' },
  { number: '1077', labelMl: 'ജില്ലാ ദുരന്തനിവാരണ കേന്ദ്രം (KSDMA)', labelEn: 'District Disaster Control Room (KSDMA)' },
  { number: '1056', labelMl: 'ദിശ ആരോഗ്യ ഹെൽപ്പ്‌ലൈൻ', labelEn: 'Disha Kerala Health Helpline' },
  { number: '1912', labelMl: 'KSEB വൈദ്യുതി 24x7', labelEn: 'KSEB Electricity Helpline' },
  { number: '1916', labelMl: 'KWA കുടിവെള്ളം 24x7', labelEn: 'Kerala Water Authority Helpline' },
  { number: '1930', labelMl: 'സൈബർ സാമ്പത്തിക തട്ടിപ്പ്', labelEn: 'Cyber Financial Fraud Helpline' },
];

export const KERALA_OFFICIAL_PORTALS_DIRECTORY = [
  {
    nameEn: 'Kerala Government Official Portal',
    nameMl: 'കേരള സർക്കാർ ഔദ്യോഗിക പോർട്ടൽ',
    url: 'https://kerala.gov.in/',
    host: 'kerala.gov.in',
    groupEn: 'Governance',
    groupMl: 'ഭരണം',
  },
  {
    nameEn: 'LSGD & K-SMART (Panchayat / Municipality)',
    nameMl: 'തദ്ദേശ സ്വയംഭരണ വകുപ്പ് & K-SMART',
    url: 'https://lsgkerala.gov.in/',
    host: 'lsgkerala.gov.in',
    groupEn: 'Local Bodies',
    groupMl: 'തദ്ദേശ സ്ഥാപനങ്ങൾ',
  },
  {
    nameEn: 'Kerala I&PRD Public Announcements',
    nameMl: 'PRD ഔദ്യോഗിക സർക്കാർ അറിയിപ്പുകൾ',
    url: 'https://prd.kerala.gov.in/',
    host: 'prd.kerala.gov.in',
    groupEn: 'Announcements',
    groupMl: 'അറിയിപ്പുകൾ',
  },
  {
    nameEn: 'KSDMA Kerala Disaster Management',
    nameMl: 'കേരള ദുരന്തനിവാരണ അതോറിറ്റി (KSDMA)',
    url: 'https://sdma.kerala.gov.in/',
    host: 'sdma.kerala.gov.in',
    groupEn: 'Weather & Safety',
    groupMl: 'ദുരന്തനിവാരണം',
  },
  {
    nameEn: 'Kerala Tourism Official Guide',
    nameMl: 'കേരള ടൂറിസം ഔദ്യോഗിക പോർട്ടൽ',
    url: 'https://www.keralatourism.org/',
    host: 'keralatourism.org',
    groupEn: 'Tourism & Culture',
    groupMl: 'ടൂറിസം & സംസ്കാരം',
  },
  {
    nameEn: 'Kudumbashree State Mission',
    nameMl: 'കുടുംബശ്രീ സംസ്ഥാന മിഷൻ',
    url: 'https://www.kudumbashree.org/',
    host: 'kudumbashree.org',
    groupEn: 'Cooperatives & SHG',
    groupMl: 'കുടുംബശ്രീ & സംരംഭം',
  },
  {
    nameEn: 'K-SWIFT Single Window (Industries)',
    nameMl: 'കെ-സ്വിഫ്റ്റ് വ്യവസായ അനുമതി പോർട്ടൽ',
    url: 'https://kswift.kerala.gov.in/',
    host: 'kswift.kerala.gov.in',
    groupEn: 'Industries',
    groupMl: 'വ്യവസായം',
  },
  {
    nameEn: 'Kerala Knowledge Economy Mission (DWMS)',
    nameMl: 'വിജ്ഞാന കേരളം തൊഴിൽ പോർട്ടൽ (DWMS)',
    url: 'https://knowledgemission.kerala.gov.in/',
    host: 'knowledgemission.kerala.gov.in',
    groupEn: 'Jobs & Skills',
    groupMl: 'തൊഴിലും നൈപുണ്യവും',
  },
  {
    nameEn: 'Kerala Police Official Portal',
    nameMl: 'കേരള പോലീസ് ഔദ്യോഗിക പോർട്ടൽ',
    url: 'https://keralapolice.gov.in/',
    host: 'keralapolice.gov.in',
    groupEn: 'Public Safety',
    groupMl: 'പോലീസ്',
  },
];

export function findNearestKeralaDistrict(lat: number, lng: number): KeralaDistrictProfile {
  let best = KERALA_DISTRICTS[6]; // Ernakulam fallback
  let minDist = Number.POSITIVE_INFINITY;
  for (const d of KERALA_DISTRICTS) {
    const dLat = d.lat - lat;
    const dLng = d.lng - lng;
    const score = dLat * dLat + dLng * dLng;
    if (score < minDist) {
      minDist = score;
      best = d;
    }
  }
  return best;
}

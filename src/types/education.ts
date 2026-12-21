import type { DailyUsageStatus } from './monetization';

export type EduTabId = 'study_tutor' | 'pathways' | 'exams_scholarships' | 'institutions';

export type EduLevelId =
  | 'primary'
  | 'high_school'
  | 'higher_secondary'
  | 'college_ug_pg'
  | 'job_seeker'
  | 'parent';

export type EduLookupMode = 'guidance' | 'study_explain' | 'practice_quiz';

export type EduLookupTopic =
  | 'school'
  | 'college_careers'
  | 'ai_tech'
  | 'exams'
  | 'scholarships'
  | 'study_skills'
  | 'vocational_abroad'
  | 'general';

export type EduInstitutionCategoryId =
  | 'schools'
  | 'colleges_universities'
  | 'polytechnic_iti'
  | 'libraries_study'
  | 'skill_training'
  | 'education_offices';

export interface EduLevelOption {
  id: EduLevelId;
  labelEn: string;
  labelMl: string;
  shortDescEn: string;
  shortDescMl: string;
}

export interface EduPathwayGuide {
  id: string;
  group: 'school' | 'careers' | 'ai_skills' | 'vocational_abroad';
  titleEn: string;
  titleMl: string;
  summaryEn: string;
  summaryMl: string;
  highlightsEn: string[];
  highlightsMl: string[];
  portalUrl?: string;
  portalLabel?: string;
  askPromptMl: string;
  askPromptEn: string;
}

export interface EduExamOrScholarship {
  id: string;
  kind: 'exam' | 'scholarship' | 'online_learning' | 'verification';
  nameEn: string;
  nameMl: string;
  scopeEn: string;
  scopeMl: string;
  descriptionEn: string;
  descriptionMl: string;
  url: string;
  hostLabel: string;
}

export interface EduInstitutionCategory {
  id: EduInstitutionCategoryId;
  labelEn: string;
  labelMl: string;
  searchQuery: string;
  pinColor: string;
  descriptionEn: string;
  descriptionMl: string;
}

export interface EduInstitutionResult {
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

export interface EduLookupResponse {
  topic: EduLookupTopic;
  level: EduLevelId;
  mode: EduLookupMode;
  language: 'ml' | 'en';
  summary: string;
  disclaimer: string;
  groundedWithSearch: boolean;
  citations: Array<{ title: string; url: string }>;
  usage?: DailyUsageStatus;
}

export const DEFAULT_KERALA_EDU_LOCATION = {
  lat: 9.9312,
  lng: 76.2673,
  label: 'Ernakulam / Kochi, Kerala',
};

export const EDU_LEVEL_OPTIONS: EduLevelOption[] = [
  {
    id: 'primary',
    labelEn: 'Primary (1–7)',
    labelMl: 'പ്രൈമറി (1–7)',
    shortDescEn: 'Fun simple stories & basics',
    shortDescMl: 'ലളിതമായ ഉദാഹരണങ്ങൾ',
  },
  {
    id: 'high_school',
    labelEn: 'High School (8–10)',
    labelMl: 'ഹൈസ്കൂൾ (8–10)',
    shortDescEn: 'SSLC / CBSE / ICSE clarity',
    shortDescMl: 'SSLC / CBSE അടിസ്ഥാനം',
  },
  {
    id: 'higher_secondary',
    labelEn: 'Plus One / Two',
    labelMl: 'പ്ലസ് വൺ / ടു',
    shortDescEn: 'Streams, KEAM, NEET, JEE, CUET',
    shortDescMl: 'സ്ട്രീം & പ്രവേശന പരീക്ഷ',
  },
  {
    id: 'college_ug_pg',
    labelEn: 'College (UG/PG)',
    labelMl: 'കോളേജ് (UG/PG)',
    shortDescEn: 'Degrees, AI skills, GATE/CAT',
    shortDescMl: 'ഡിഗ്രി, AI & കരിയർ',
  },
  {
    id: 'job_seeker',
    labelEn: 'Jobs & Skills',
    labelMl: 'തൊഴിൽ & നൈപുണ്യം',
    shortDescEn: 'PSC, upskilling, vocational',
    shortDescMl: 'PSC, തൊഴിൽ പരിശീലനം',
  },
  {
    id: 'parent',
    labelEn: 'Parent / Guardian',
    labelMl: 'രക്ഷിതാക്കൾ',
    shortDescEn: 'Admissions, scholarships, safety',
    shortDescMl: 'അഡ്മിഷൻ & സ്കോളർഷിപ്പ്',
  },
];

export const EDU_QUICK_STARTERS: Array<{
  id: string;
  topic: EduLookupTopic;
  mode: EduLookupMode;
  labelMl: string;
  labelEn: string;
  queryMl: string;
  queryEn: string;
}> = [
  {
    id: 'plus-two-careers',
    topic: 'college_careers',
    mode: 'guidance',
    labelMl: 'പ്ലസ് ടു കഴിഞ്ഞാൽ മികച്ച കോഴ്സുകൾ',
    labelEn: 'Best courses after Plus Two',
    queryMl: 'പ്ലസ് ടു സയൻസ്, കൊമേഴ്സ്, ഹ്യുമാനിറ്റീസ് കഴിഞ്ഞ വിദ്യാർത്ഥികൾക്ക് കേരളത്തിലും ഇന്ത്യയിലും മികച്ച കോഴ്സുകളും കരിയർ വഴികളും എന്തൊക്കെയാണ്?',
    queryEn: 'Compare strong degree, professional, and vocational career paths after Plus Two across Science, Commerce, and Humanities.',
  },
  {
    id: 'ai-cs-roadmap',
    topic: 'ai_tech',
    mode: 'guidance',
    labelMl: 'AI & കമ്പ്യൂട്ടർ സയൻസ് പഠനവഴി',
    labelEn: 'AI & Computer Science roadmap',
    queryMl: 'തുടക്കക്കാർക്ക് ആർട്ടിഫിഷ്യൽ ഇന്റലിജൻസ് (AI), പൈത്തൺ, ഡാറ്റാ സയൻസ് എന്നിവ സൗജന്യ ഔദ്യോഗിക കോഴ്സുകളിലൂടെ എങ്ങനെ പഠിച്ചു തുടങ്ങാം?',
    queryEn: 'Give a beginner-friendly roadmap to learn AI, Python, and Computer Science using trusted free platforms like SWAYAM and NPTEL.',
  },
  {
    id: 'science-explain',
    topic: 'study_skills',
    mode: 'study_explain',
    labelMl: 'പ്രകാശസംശ്ലേഷണം / ന്യൂട്ടൻ നിയമങ്ങൾ',
    labelEn: 'Explain Photosynthesis / Newton’s Laws',
    queryMl: 'പ്രകാശസംശ്ലേഷണം (Photosynthesis) വളരെ ലളിതമായി ദൈനംദിന ഉദാഹരണത്തോടെ പറഞ്ഞുതരാമോ?',
    queryEn: 'Explain Photosynthesis clearly step-by-step with a simple everyday example suited to my level.',
  },
  {
    id: 'practice-quiz',
    topic: 'study_skills',
    mode: 'practice_quiz',
    labelMl: 'പരിശീലന ചോദ്യങ്ങൾ (Practice Quiz)',
    labelEn: 'Generate Practice Questions',
    queryMl: 'അടിസ്ഥാന ഗണിതത്തിലും ശാസ്ത്രത്തിലും 3 ലളിതമായ പരിശീലന ചോദ്യങ്ങളും ഉത്തരസൂചികയും തരാമോ?',
    queryEn: 'Create 3 practice questions with an answer key in core Math and Science matched to my learning level.',
  },
  {
    id: 'scholarships-aid',
    topic: 'scholarships',
    mode: 'guidance',
    labelMl: 'സ്കോളർഷിപ്പുകളും വിദ്യാഭ്യാസ വായ്പയും',
    labelEn: 'Scholarships & Education Loans',
    queryMl: 'കേരളത്തിലെ വിദ്യാർത്ഥികൾക്ക് e-Grantz, National Scholarship Portal, Vidya Lakshmi വിദ്യാഭ്യാസ വായ്പ എന്നിവ എങ്ങനെ പരിശോധിക്കാം?',
    queryEn: 'How can students and parents check official Kerala e-Grantz, National Scholarship Portal, and Vidya Lakshmi loans safely?',
  },
  {
    id: 'abroad-vocational',
    topic: 'vocational_abroad',
    mode: 'guidance',
    labelMl: 'പോളിടെക്നിക്, ITI & വിദേശ പഠനം',
    labelEn: 'Polytechnic, ITI & Study Abroad',
    queryMl: 'പത്താം ക്ലാസ് അല്ലെങ്കിൽ പ്ലസ് ടു കഴിഞ്ഞാൽ പോളിടെക്നിക്, ITI, അല്ലെങ്കിൽ സുരക്ഷിതമായ വിദേശ പഠനം എന്നിവ തിരഞ്ഞെടുക്കുമ്പോൾ ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങൾ എന്തൊക്കെ?',
    queryEn: 'What should students check when choosing ITI/Polytechnic vocational training or safe study-abroad options?',
  },
];

export const EDU_PATHWAY_GUIDES: EduPathwayGuide[] = [
  {
    id: 'school-primary-hss',
    group: 'school',
    titleEn: 'School Education (Primary to Higher Secondary)',
    titleMl: 'സ്കൂൾ വിദ്യാഭ്യാസം (പ്രൈമറി മുതൽ ഹയർ സെക്കൻഡറി വരെ)',
    summaryEn: 'Strong foundation across Kerala SCERT, CBSE, and ICSE boards with free digital textbooks, Kite Victers lessons, and exam planning.',
    summaryMl: 'കേരള SCERT, CBSE, ICSE പാഠ്യപദ്ധതികളിൽ സൗജന്യ ഡിജിറ്റൽ പാഠപുസ്തകങ്ങളും പഠന രീതികളും.',
    highlightsEn: [
      'Primary (Classes 1–7): Focus on reading fluency in Malayalam & English, joyful numeracy, curiosity in science, and daily screen balance.',
      'High School (Classes 8–10 / SSLC): Use SCERT Samagra & NCERT DIKSHA for textbook exercises, concept maps, and past-year model papers.',
      'Higher Secondary (+1 / +2): Choose Science, Commerce, or Humanities based on interest and aptitude—not peer pressure; review Kerala HSCAP official allotment notices.',
      'Use spaced revision (15–25 min focused blocks) and teach concepts back to KUTTAPPI aloud to remember better.',
    ],
    highlightsMl: [
      'പ്രൈമറി (1–7): മലയാളം-ഇംഗ്ലീഷ് വായനാശീലം, അടിസ്ഥാന ഗണിതം, ശാസ്ത്ര കൗതുകം എന്നിവ വളർത്തുക.',
      'ഹൈസ്കൂൾ (8–10 / SSLC): SCERT സമഗ്ര, NCERT DIKSHA, മുൻവർഷ ചോദ്യപേപ്പറുകൾ എന്നിവ പ്രയോജനപ്പെടുത്തുക.',
      'ഹയർ സെക്കൻഡറി (+1/+2): താൽപ്പര്യവും കഴിവും അനുസരിച്ച് സയൻസ്, കൊമേഴ്സ്, ഹ്യുമാനിറ്റീസ് തിരഞ്ഞെടുക്കുക; ഔദ്യോഗിക HSCAP പോർട്ടൽ പിന്തുടരുക.',
      'പഠിച്ച കാര്യങ്ങൾ കുട്ടാപ്പിയോട് ശബ്ദത്തിൽ പറഞ്ഞു നോക്കിയാൽ ഓർമ്മശക്തി വർദ്ധിക്കും.',
    ],
    portalUrl: 'https://samagra.kite.kerala.gov.in/',
    portalLabel: 'SCERT Samagra',
    askPromptMl: 'SSLC അല്ലെങ്കിൽ പ്ലസ് ടു പരീക്ഷയ്ക്ക് മികച്ച മാർക്ക് നേടാൻ ദിവസേനയുള്ള പഠന ടൈംടേബിൾ തയ്യാറാക്കി തരാമോ?',
    askPromptEn: 'Help me build a balanced daily study plan and revision strategy for board exams.',
  },
  {
    id: 'colleges-universities',
    group: 'school',
    titleEn: 'Colleges, Universities & Accreditation Checks',
    titleMl: 'കോളേജുകൾ, സർവകലാശാലകൾ & അംഗീകാര പരിശോധന',
    summaryEn: 'Navigate Kerala & Indian universities (FYUGP 4-Year UG, PG, Research) and verify recognition before paying admission fees.',
    summaryMl: 'കേരളത്തിലെ സർവകലാശാലകളും 4-വർഷ ബിരുദ (FYUGP) കോഴ്സുകളും — ഫീസ് അടയ്ക്കും മുമ്പ് അംഗീകാരം ഉറപ്പാക്കാം.',
    highlightsEn: [
      'Kerala Public Universities: University of Kerala, MG University, University of Calicut, Kannur University, CUSAT, KTU (Tech), KUHS (Health), KAU (Agriculture), KVASU (Veterinary).',
      'National Institutes in Kerala: NIT Calicut, IISER Thiruvananthapuram, IIM Kozhikode, IIT Palakkad, IIIT Kottayam, Central University of Kerala.',
      'Before joining any private college, ALWAYS verify UGC / AICTE / NMC / INC / BCI approval and NIRF ranking on official portals.',
      'Compare total tuition, hostel costs, syllabus flexibility (FYUGP), internships, and verified placement records.',
    ],
    highlightsMl: [
      'കേരള സർവകലാശാലകൾ: കേരള, എം.ജി, കാലിക്കറ്റ്, കണ്ണൂർ, കുസാറ്റ്, കെ.ടി.യു (KTU), ആരോഗ്യ (KUHS), കാർഷിക (KAU), വെറ്ററിനറി (KVASU).',
      'ദേശീയ സ്ഥാപനങ്ങൾ: NIT കോഴിക്കോട്, IISER തിരുവനന്തപുരം, IIM കോഴിക്കോട്, IIT പാലക്കാട്, IIIT കോട്ടയം.',
      'സ്വകാര്യ കോളേജിൽ ചേരും മുമ്പ് UGC / AICTE / NMC / INC / BCI അംഗീകാരവും NIRF റാങ്കിംഗും ഔദ്യോഗിക സൈറ്റിൽ ഉറപ്പാക്കുക.',
      'ആകെ ഫീസ്, ഹോസ്റ്റൽ ചെലവ്, ഇന്റേൺഷിപ്പ്, പ്ലേസ്മെന്റ് വിവരങ്ങൾ നേരിട്ട് പരിശോധിക്കുക.',
    ],
    portalUrl: 'https://www.nirfindia.org/',
    portalLabel: 'NIRF Rankings',
    askPromptMl: 'കേരളത്തിലെ 4-വർഷ ബിരുദ (FYUGP) കോഴ്സുകളെക്കുറിച്ചും കോളേജ് അംഗീകാരം എങ്ങനെ പരിശോധിക്കാം എന്നും പറയാമോ?',
    askPromptEn: 'How does the 4-year UG (FYUGP) work in Kerala and how do I verify college accreditation?',
  },
  {
    id: 'professional-careers',
    group: 'careers',
    titleEn: 'Engineering, Medicine, Nursing, Agriculture & Law',
    titleMl: 'എഞ്ചിനീയറിംഗ്, മെഡിസിൻ, നഴ്സിംഗ്, കൃഷി & നിയമം',
    summaryEn: 'Clear entry routes, required subjects, and career outlooks across major professional streams.',
    summaryMl: 'പ്രധാന പ്രൊഫഷണൽ കോഴ്സുകളുടെ പ്രവേശന പരീക്ഷകളും യോഗ്യതാ വഴികളും.',
    highlightsEn: [
      'Engineering & Architecture: PCM in +2 -> KEAM (Kerala), JEE Main/Advanced, CUSAT CAT, or NATA (B.Arch).',
      'Medicine, Dental & AYUSH: PCB in +2 -> NEET-UG (NMC/AYUSH verified colleges; CEE Kerala for state counselling).',
      'Nursing & Allied Health: B.Sc Nursing, B.Pharm, Physiotherapy, Lab Tech, Optometry — check INC / LBS Kerala / KUHS recognition.',
      'Agriculture, Veterinary & Forestry: B.Sc (Hons) Agriculture, B.V.Sc, B.F.Sc via KEAM / NEET-UG / ICAR AIEEA.',
      'Law & Public Policy: 5-year Integrated LLB after +2 or 3-year LLB after degree via CLAT / KLEE (BCI-approved colleges only).',
    ],
    highlightsMl: [
      'എഞ്ചിനീയറിംഗ്: പ്ലസ് ടു PCM -> KEAM, JEE Main/Advanced, CUSAT CAT; ആർക്കിടെക്ചറിന് NATA.',
      'മെഡിസിൻ & ആയുഷ്: പ്ലസ് ടു PCB -> NEET-UG (NMC അംഗീകാരം ഉറപ്പാക്കുക; സംസ്ഥാന അലോട്ട്മെന്റിന് CEE കേരള).',
      'നഴ്സിംഗ് & പാരാമെഡിക്കൽ: B.Sc നഴ്സിംഗ്, ഫാർമസി, ഫിസിയോതെറാപ്പി — LBS കേരള / INC / KUHS അംഗീകാരം പരിശോധിക്കുക.',
      'കൃഷി & വെറ്ററിനറി: B.Sc അഗ്രികൾച്ചർ, B.V.Sc, ഫിഷറീസ് — KEAM / NEET / ICAR വഴി.',
      'നിയമപഠനം (Law): പ്ലസ് ടു കഴിഞ്ഞാൽ 5-വർഷ LLB അല്ലെങ്കിൽ ഡിഗ്രിക്ക് ശേഷം 3-വർഷ LLB (CLAT / KLEE, BCI അംഗീകാരം നിർബന്ധം).',
    ],
    portalUrl: 'https://cee.kerala.gov.in/',
    portalLabel: 'CEE Kerala',
    askPromptMl: 'എഞ്ചിനീയറിംഗ്, നഴ്സിംഗ്, അഗ്രികൾച്ചർ, നിയമപഠനം ഇവയിൽ ഏത് തിരഞ്ഞെടുക്കാം? ഓരോന്നിന്റെയും സാധ്യതകൾ പറയാമോ?',
    askPromptEn: 'Compare career paths in Engineering, Medicine, Nursing, Agriculture, and Law in India.',
  },
  {
    id: 'ai-cs-emerging',
    group: 'ai_skills',
    titleEn: 'AI, Computer Science & Emerging Technologies',
    titleMl: 'AI, കമ്പ്യൂട്ടർ സയൻസ് & പുത്തൻ സാങ്കേതികവിദ്യകൾ',
    summaryEn: 'Build real skills in Artificial Intelligence, Programming, Data Science, Cybersecurity, Cloud, and Robotics from any background.',
    summaryMl: 'ഏത് സ്ട്രീമിലുള്ളവർക്കും AI, പ്രോഗ്രാമിംഗ്, ഡാറ്റാ സയൻസ്, സൈബർ സെക്യൂരിറ്റി, ക്ലൗഡ് എന്നിവ പഠിക്കാനുള്ള വഴി.',
    highlightsEn: [
      'Start with logic & problem solving: Python fundamentals, Git/GitHub, SQL, and web development (HTML/CSS/TypeScript).',
      'AI & Data Science path: Statistics & linear algebra basics -> Python data libraries -> Machine Learning & Responsible Generative AI projects.',
      'High-demand tracks: Cybersecurity, Cloud & DevOps, Embedded Systems/IoT, UI/UX Design, and Digital Product Management.',
      'Learn affordably via NPTEL/SWAYAM (IIT/IISc faculty), ICT Academy of Kerala, ASAP Kerala, and open-source project portfolios.',
    ],
    highlightsMl: [
      'തുടക്കം: പൈത്തൺ പ്രോഗ്രാമിംഗ്, ലോജിക്, SQL, വെബ് ഡെവലപ്മെന്റ്, Git/GitHub അടിസ്ഥാനം.',
      'AI & ഡാറ്റാ സയൻസ്: അടിസ്ഥാന ഗണിതം/സ്റ്റാറ്റിസ്റ്റിക്സ് -> മെഷീൻ ലേണിംഗ് -> പ്രായോഗിക പ്രോജക്റ്റുകൾ.',
      'മികച്ച മേഖലകൾ: സൈബർ സെക്യൂരിറ്റി, ക്ലൗഡ് കമ്പ്യൂട്ടിംഗ്, റോബോട്ടിക്സ്/IoT, UI/UX ഡിസൈൻ.',
      'സൗജന്യവും വിശ്വസനീയവുമായ പഠനത്തിന് NPTEL, SWAYAM, ICT Academy of Kerala, ASAP Kerala പ്രയോജനപ്പെടുത്താം.',
    ],
    portalUrl: 'https://swayam.gov.in/',
    portalLabel: 'SWAYAM / NPTEL',
    askPromptMl: 'പൈത്തണും ആർട്ടിഫിഷ്യൽ ഇന്റലിജൻസും തുടക്കം മുതൽ 6 മാസം കൊണ്ട് എങ്ങനെ പഠിക്കാം?',
    askPromptEn: 'Create a practical 6-month learning plan for Python, Computer Science, and AI fundamentals.',
  },
  {
    id: 'online-career-jobs',
    group: 'ai_skills',
    titleEn: 'Online Learning, Skill Development & Career Readiness',
    titleMl: 'ഓൺലൈൻ പഠനം, നൈപുണ്യ വികസനം & തൊഴിൽ മാർഗ്ഗനിർദ്ദേശം',
    summaryEn: 'Bridge college degrees with job-ready skills, verified certificates, resumes, and government employment portals.',
    summaryMl: 'ഡിഗ്രിയോടൊപ്പം തൊഴിൽ നൈപുണ്യവും സർട്ടിഫിക്കറ്റുകളും സ്വന്തമാക്കി മികച്ച ജോലി നേടാം.',
    highlightsEn: [
      'Government skill platforms: Skill India Digital Hub, SWAYAM/NPTEL, ASAP Kerala, and Kerala Knowledge Economy Mission (DWMS).',
      'Build proof of work: 2–3 real mini-projects, internships, communication practice (English + Malayalam), and a clean 1-page resume.',
      'Use official job portals: National Career Service (ncs.gov.in), Kerala Employment Exchange, and Kerala PSC Thulasi for government posts.',
      'Beware of job scams: never pay upfront “registration fees” to unverified private recruiters.',
    ],
    highlightsMl: [
      'ഔദ്യോഗിക നൈപുണ്യ പോർട്ടലുകൾ: Skill India Digital, SWAYAM/NPTEL, ASAP Kerala, DWMS.',
      'പ്രായോഗിക പ്രോജക്റ്റുകൾ, ഇന്റേൺഷിപ്പ്, ആശയവിനിമയ ശേഷി, വൃത്തിയുള്ള 1-പേജ് റെസ്യൂമെ എന്നിവ തയ്യാറാക്കുക.',
      'തൊഴിൽ അവസരങ്ങൾക്ക് National Career Service (ncs.gov.in), എംപ്ലോയ്മെന്റ് എക്സ്ചേഞ്ച്, കേരള PSC എന്നിവ ഉപയോഗിക്കുക.',
      'വ്യാജ ജോലി വാഗ്ദാനങ്ങളിൽ വഞ്ചിതരാകരുത് — സ്ഥിരീകരിക്കാത്ത ഏജന്റുമാർക്ക് മുൻകൂർ പണം നൽകരുത്.',
    ],
    portalUrl: 'https://www.ncs.gov.in/',
    portalLabel: 'National Career Service',
    askPromptMl: 'പുതിയ ബിരുദധാരികൾക്ക് മികച്ച റെസ്യൂമെ തയ്യാറാക്കാനും ഇന്റർവ്യൂ ജയിക്കാനും നൈപുണ്യ കോഴ്സുകൾ തിരഞ്ഞെടുക്കാനും സഹായിക്കാമോ?',
    askPromptEn: 'How can fresh graduates build job-ready skills, a clean resume, and prepare for interviews?',
  },
  {
    id: 'vocational-abroad',
    group: 'vocational_abroad',
    titleEn: 'Vocational / Technical Education & Study Abroad',
    titleMl: 'വൊക്കേഷണൽ / സാങ്കേതിക വിദ്യാഭ്യാസവും വിദേശ പഠനവും',
    summaryEn: 'Fast-track technical careers via ITI, Polytechnics, VHSE — plus safe, verified checklists for studying in India & abroad.',
    summaryMl: 'ITI, പോളിടെക്നിക്, VHSE വഴി വേഗത്തിലുള്ള തൊഴിൽ — കൂടാതെ സുരക്ഷിതമായ വിദേശ പഠന മാർഗ്ഗനിർദ്ദേശം.',
    highlightsEn: [
      'Vocational & Technical: 3-year Kerala Polytechnic Diplomas (polyadmission.org), NCVT/SCVT ITIs (Electrician, Fitter, CNC, EV Tech, Refrigeration, Welder), and VHSE.',
      'Lateral Entry: Polytechnic diploma holders can enter 2nd year B.Tech via Kerala LET exam.',
      'Study Abroad Checklist: Research public/accredited universities directly (e.g., DAAD for Germany, official university portals for UK/Canada/Australia/US/Europe); check IELTS/TOEFL/GRE/SAT requirements.',
      'Safety First: Verify university accreditation, post-study work rules, living costs, and NORKA Roots / MEA advisories before paying any consultancy or tuition.',
    ],
    highlightsMl: [
      'സാങ്കേതിക പഠനം: കേരള പോളിടെക്നിക് ഡിപ്ലോമ (polyadmission.org), NCVT ITI ട്രേഡുകൾ (EV ടെക്, ഇലക്ട്രീഷ്യൻ, CNC), VHSE.',
      'ലാറ്ററൽ എൻട്രി: പോളിടെക്നിക് ഡിപ്ലോമ കഴിഞ്ഞവർക്ക് LET വഴി B.Tech രണ്ടാം വർഷത്തിലേക്ക് നേരിട്ട് ചേരാം.',
      'വിദേശ പഠനം: ജർമ്മനി (DAAD), യുകെ, കാനഡ, ഓസ്ട്രേലിയ, യൂറോപ്പ് തുടങ്ങിയ രാജ്യങ്ങളിലെ സർവകലാശാലകളുടെ ഔദ്യോഗിക സൈറ്റ് നേരിട്ട് പരിശോധിക്കുക; IELTS/TOEFL/GRE തയ്യാറെടുക്കുക.',
      'സുരക്ഷ: അംഗീകാരം, ജീവിതച്ചെലവ്, NORKA Roots / MEA നിർദ്ദേശങ്ങൾ എന്നിവ ഉറപ്പാക്കാതെ ഒരു ഏജൻസിക്കും പണം നൽകരുത്.',
    ],
    portalUrl: 'https://www.polyadmission.org/',
    portalLabel: 'Kerala Polyadmission',
    askPromptMl: 'വിദേശ പഠനത്തിന് പോകുമ്പോൾ കോളേജ് അംഗീകാരവും സ്കോളർഷിപ്പും സുരക്ഷയും എങ്ങനെ ഉറപ്പാക്കാം?',
    askPromptEn: 'Give a safe, step-by-step checklist for Indian students planning higher studies abroad.',
  },
];

export const EDU_EXAMS_AND_SCHOLARSHIPS: EduExamOrScholarship[] = [
  {
    id: 'cee-kerala',
    kind: 'exam',
    nameEn: 'CEE Kerala (KEAM, KLEE, PG Medical/Nursing)',
    nameMl: 'സി.ഇ.ഇ കേരള (KEAM, KLEE, പ്രൊഫഷണൽ പ്രവേശനം)',
    scopeEn: 'Kerala State Entrance Examinations',
    scopeMl: 'കേരള സംസ്ഥാന പ്രവേശന പരീക്ഷകൾ',
    descriptionEn: 'Official portal for KEAM (Engineering, Architecture, Pharmacy, Medical/Allied allotment) and KLEE (Law).',
    descriptionMl: 'എഞ്ചിനീയറിംഗ്, ഫാർമസി, മെഡിക്കൽ അലോട്ട്മെന്റ് (KEAM), നിയമം (KLEE) ഔദ്യോഗിക പോർട്ടൽ.',
    url: 'https://cee.kerala.gov.in/',
    hostLabel: 'cee.kerala.gov.in',
  },
  {
    id: 'nta-exams',
    kind: 'exam',
    nameEn: 'NTA (NEET-UG, JEE Main, CUET, UGC-NET)',
    nameMl: 'എൻ.ടി.എ (NEET, JEE Main, CUET, UGC-NET)',
    scopeEn: 'National Entrance Examinations',
    scopeMl: 'ദേശീയ പ്രവേശന പരീക്ഷകൾ',
    descriptionEn: 'Official schedules, syllabi, admit cards, and notifications for NEET, JEE Main, CUET, and UGC-NET.',
    descriptionMl: 'NEET, JEE Main, CUET, UGC-NET പരീക്ഷകളുടെ ഔദ്യോഗിക തീയതികളും സിലബസും.',
    url: 'https://www.nta.ac.in/',
    hostLabel: 'nta.ac.in',
  },
  {
    id: 'kerala-psc',
    kind: 'exam',
    nameEn: 'Kerala PSC (Thulasi Portal)',
    nameMl: 'കേരള പി.എസ്.സി (തുളസി പോർട്ടൽ)',
    scopeEn: 'Kerala Government Jobs & Competitive Exams',
    scopeMl: 'കേരള സർക്കാർ ജോലികൾ & മത്സര പരീക്ഷകൾ',
    descriptionEn: 'One-time registration, official notifications, exam calendar, syllabus, and rank lists.',
    descriptionMl: 'വൺ-ടൈം രജിസ്ട്രേഷൻ, വിജ്ഞാപനങ്ങൾ, പരീക്ഷാ കലണ്ടർ, സിലബസ്, റാങ്ക് ലിസ്റ്റ്.',
    url: 'https://www.keralapsc.gov.in/',
    hostLabel: 'keralapsc.gov.in',
  },
  {
    id: 'upsc-ssc',
    kind: 'exam',
    nameEn: 'UPSC & Central Civil Services',
    nameMl: 'യു.പി.എസ്.സി (സിവിൽ സർവീസ്, NDA, CDS)',
    scopeEn: 'IAS / IPS / IFS / NDA / CDS / GATE / CAT',
    scopeMl: 'ദേശീയ സിവിൽ സർവീസ് & പ്രതിരോധ പരീക്ഷകൾ',
    descriptionEn: 'Official calendar, eligibility rules, and notifications for UPSC Civil Services, NDA, CDS, and Engineering Services.',
    descriptionMl: 'IAS/IPS, NDA, CDS പരീക്ഷകളുടെ ഔദ്യോഗിക വിജ്ഞാപനങ്ങളും കലണ്ടറും.',
    url: 'https://upsc.gov.in/',
    hostLabel: 'upsc.gov.in',
  },
  {
    id: 'nsp-india',
    kind: 'scholarship',
    nameEn: 'National Scholarship Portal (NSP)',
    nameMl: 'ദേശീയ സ്കോളർഷിപ്പ് പോർട്ടൽ (NSP)',
    scopeEn: 'Central & UGC/AICTE Scholarships',
    scopeMl: 'കേന്ദ്ര-UGC/AICTE സ്കോളർഷിപ്പുകൾ',
    descriptionEn: 'Single official gateway for Pre-Matric, Post-Matric, Merit-cum-Means, Central Sector, and AICTE scholarships.',
    descriptionMl: 'പ്രീ-മെട്രിക്, പോസ്റ്റ്-മെട്രിക്, മെറിറ്റ്, AICTE സ്കോളർഷിപ്പുകൾക്കുള്ള ഔദ്യോഗിക പോർട്ടൽ.',
    url: 'https://scholarships.gov.in/',
    hostLabel: 'scholarships.gov.in',
  },
  {
    id: 'egrantz-kerala',
    kind: 'scholarship',
    nameEn: 'e-Grantz Kerala',
    nameMl: 'ഇ-ഗ്രാന്റ്സ് കേരള (e-Grantz)',
    scopeEn: 'Kerala State Student Educational Assistance',
    scopeMl: 'കേരള സർക്കാർ വിദ്യാഭ്യാസ ധനസഹായം',
    descriptionEn: 'Official Kerala portal for SC/ST/OEC/OBC/economically eligible post-matric educational grants and fee concessions.',
    descriptionMl: 'കേരളത്തിലെ അർഹരായ വിദ്യാർത്ഥികൾക്കുള്ള പോസ്റ്റ്-മെട്രിക് ഗ്രാന്റും ഫീസ് ആനുകൂല്യങ്ങളും.',
    url: 'https://egrantz.kerala.gov.in/',
    hostLabel: 'egrantz.kerala.gov.in',
  },
  {
    id: 'dce-kerala-scholarships',
    kind: 'scholarship',
    nameEn: 'Kerala Collegiate Education (DCE) Scholarships',
    nameMl: 'കേരള കോളേജ് വിദ്യാഭ്യാസ വകുപ്പ് സ്കോളർഷിപ്പുകൾ',
    scopeEn: 'CH Muhammed Koya, State Merit, Suvarna Jubilee',
    scopeMl: 'സംസ്ഥാന മെറിറ്റ് & കോളേജ് സ്കോളർഷിപ്പുകൾ',
    descriptionEn: 'Verify official notifications, eligibility, and application windows for Kerala higher education scholarships.',
    descriptionMl: 'കേരളത്തിലെ ഉന്നത വിദ്യാഭ്യാസ സ്കോളർഷിപ്പുകളുടെ ഔദ്യോഗിക വിജ്ഞാപനങ്ങളും അപേക്ഷയും.',
    url: 'https://dcescholarship.kerala.gov.in/',
    hostLabel: 'dcescholarship.kerala.gov.in',
  },
  {
    id: 'vidyalakshmi',
    kind: 'scholarship',
    nameEn: 'PM-Vidyalaxmi / Vidya Lakshmi Education Loans',
    nameMl: 'വിദ്യാലക്ഷ്മി വിദ്യാഭ്യാസ വായ്പാ പോർട്ടൽ',
    scopeEn: 'Official Bank Education Loans & Interest Subsidy',
    scopeMl: 'ബാങ്ക് വിദ്യാഭ്യാസ വായ്പയും പലിശ സബ്സിഡിയും',
    descriptionEn: 'Compare official education loan schemes across Indian banks and apply online transparently.',
    descriptionMl: 'വിവിധ ബാങ്കുകളുടെ വിദ്യാഭ്യാസ വായ്പകൾ താരതമ്യം ചെയ്ത് സുതാര്യമായി അപേക്ഷിക്കാം.',
    url: 'https://www.vidyalakshmi.co.in/',
    hostLabel: 'vidyalakshmi.co.in',
  },
  {
    id: 'diksha-ncert',
    kind: 'online_learning',
    nameEn: 'DIKSHA & NCERT Free Digital Learning',
    nameMl: 'ദീക്ഷ (DIKSHA) & NCERT സൗജന്യ പഠന വേദി',
    scopeEn: 'School Textbooks, Videos & Practice',
    scopeMl: 'സ്കൂൾ പാഠപുസ്തകങ്ങളും വീഡിയോ ക്ലാസുകളും',
    descriptionEn: 'Free interactive school lessons, QR textbook content, and practice worksheets across Indian languages.',
    descriptionMl: 'മലയാളം ഉൾപ്പെടെ വിവിധ ഭാഷകളിൽ സൗജന്യ സ്കൂൾ പാഠഭാഗങ്ങളും പരിശീലന ചോദ്യങ്ങളും.',
    url: 'https://diksha.gov.in/',
    hostLabel: 'diksha.gov.in',
  },
  {
    id: 'swayam-nptel',
    kind: 'online_learning',
    nameEn: 'SWAYAM & NPTEL (IIT / IISc / IIM Courses)',
    nameMl: 'സ്വയം (SWAYAM) & NPTEL സൗജന്യ കോഴ്സുകൾ',
    scopeEn: 'AI, Engineering, Science, Humanities, Law',
    scopeMl: 'AI, എഞ്ചിനീയറിംഗ്, ശാസ്ത്രം, മാനേജ്മെന്റ്',
    descriptionEn: 'Free university-level courses taught by IIT, IISc, and central university professors with optional proctored certificates.',
    descriptionMl: 'IIT, IISc അധ്യാപകരുടെ സൗജന്യ ഉന്നത വിദ്യാഭ്യാസ-AI കോഴ്സുകൾ.',
    url: 'https://swayam.gov.in/',
    hostLabel: 'swayam.gov.in',
  },
  {
    id: 'skill-india-asap',
    kind: 'online_learning',
    nameEn: 'Skill India Digital & ASAP Kerala',
    nameMl: 'സ്കിൽ ഇന്ത്യ ഡിജിറ്റൽ & ASAP കേരള',
    scopeEn: 'Job-Ready Skills & Industry Certifications',
    scopeMl: 'തൊഴിൽ നൈപുണ്യ പരിശീലനവും സർട്ടിഫിക്കറ്റുകളും',
    descriptionEn: 'Verified short-term technical, AI, healthcare, hospitality, and vocational skill courses.',
    descriptionMl: 'സാങ്കേതിക, AI, ആരോഗ്യ, തൊഴിൽ നൈപുണ്യ ഹ്രസ്വകാല കോഴ്സുകൾ.',
    url: 'https://www.skillindiadigital.gov.in/',
    hostLabel: 'skillindiadigital.gov.in',
  },
  {
    id: 'ugc-verification',
    kind: 'verification',
    nameEn: 'UGC & AICTE College Recognition Check',
    nameMl: 'UGC / AICTE കോളേജ് അംഗീകാര പരിശോധന',
    scopeEn: 'Verify Universities & Fake-University Alerts',
    scopeMl: 'സർവകലാശാലാ അംഗീകാരം ഉറപ്പാക്കാൻ',
    descriptionEn: 'Always verify that a university or degree programme is officially UGC-recognized before admission.',
    descriptionMl: 'പ്രവേശനത്തിന് മുമ്പ് സർവകലാശാലയ്ക്കും കോഴ്സിനും UGC അംഗീകാരമുണ്ടെന്ന് ഉറപ്പാക്കുക.',
    url: 'https://www.ugc.gov.in/',
    hostLabel: 'ugc.gov.in',
  },
];

export const EDU_INSTITUTION_CATEGORIES: EduInstitutionCategory[] = [
  {
    id: 'schools',
    labelEn: 'Schools (Primary–HSS)',
    labelMl: 'സ്കൂളുകൾ',
    searchQuery: 'Government Higher Secondary School CBSE School',
    pinColor: '#1D4ED8',
    descriptionEn: 'Primary, High Schools & Higher Secondary Schools nearby',
    descriptionMl: 'അടുത്തുള്ള പ്രൈമറി, ഹൈസ്കൂൾ, ഹയർ സെക്കൻഡറി സ്കൂളുകൾ',
  },
  {
    id: 'colleges_universities',
    labelEn: 'Colleges & Universities',
    labelMl: 'കോളേജുകൾ & യൂണിവേഴ്സിറ്റി',
    searchQuery: 'College University Engineering Medical Arts Science',
    pinColor: '#0B6E4F',
    descriptionEn: 'Arts & Science, Engineering, Medical, Nursing & Law colleges',
    descriptionMl: 'ആർട്സ് & സയൻസ്, എഞ്ചിനീയറിംഗ്, മെഡിക്കൽ, നഴ്സിംഗ് കോളേജുകൾ',
  },
  {
    id: 'polytechnic_iti',
    labelEn: 'Polytechnic & ITI',
    labelMl: 'പോളിടെക്നിക് & ITI',
    searchQuery: 'Government Polytechnic College Industrial Training Institute ITI',
    pinColor: '#0F766E',
    descriptionEn: 'Polytechnic colleges, ITIs & technical vocational institutes',
    descriptionMl: 'പോളിടെക്നിക് കോളേജുകളും ITI സാങ്കേതിക കേന്ദ്രങ്ങളും',
  },
  {
    id: 'libraries_study',
    labelEn: 'Libraries & Reading Rooms',
    labelMl: 'ലൈബ്രറികൾ',
    searchQuery: 'Public Library Reading Room Study Centre',
    pinColor: '#9A6A12',
    descriptionEn: 'Public libraries, quiet reading rooms & study spaces',
    descriptionMl: 'പൊതു ലൈബ്രറികളും വായനശാലകളും പഠന കേന്ദ്രങ്ങളും',
  },
  {
    id: 'skill_training',
    labelEn: 'Skill & Tech Centres',
    labelMl: 'സ്കിൽ & കമ്പ്യൂട്ടർ കേന്ദ്രം',
    searchQuery: 'ASAP Community Skill Park Computer Training Institute',
    pinColor: '#6D28D9',
    descriptionEn: 'ASAP Skill Parks, computer/AI training & exam study centres',
    descriptionMl: 'ASAP സ്കിൽ പാർക്കുകൾ, കമ്പ്യൂട്ടർ/നൈപുണ്യ പരിശീലന കേന്ദ്രങ്ങൾ',
  },
  {
    id: 'education_offices',
    labelEn: 'DEO / Akshaya Centres',
    labelMl: 'വിദ്യാഭ്യാസ ഓഫീസ് / അക്ഷയ',
    searchQuery: 'District Education Office DEO Akshaya Centre',
    pinColor: '#B45309',
    descriptionEn: 'District Education Offices & Akshaya centres for applications',
    descriptionMl: 'ജില്ലാ വിദ്യാഭ്യാസ ഓഫീസുകളും അപേക്ഷകൾക്കുള്ള അക്ഷയ കേന്ദ്രങ്ങളും',
  },
];

export const STUDENT_SUPPORT_HELPLINES = [
  {
    id: 'tele-manas',
    number: '14416',
    dialNumber: '14416',
    titleEn: 'Tele-MANAS Exam Stress & Wellbeing',
    titleMl: 'ടെലി-മാനസ് (പരീക്ഷാ സമ്മർദ്ദ സഹായം)',
    noteEn: 'Free 24x7 confidential counselling in Malayalam & Indian languages',
    noteMl: '24 മണിക്കൂറും സൗജന്യവും രഹസ്യവുമായ മലയാളം കൗൺസിലിംഗ്',
  },
  {
    id: 'childline',
    number: '1098',
    dialNumber: '1098',
    titleEn: 'Childline Student Safety',
    titleMl: 'ചൈൽഡ്‌ലൈൻ വിദ്യാർത്ഥി സുരക്ഷ',
    noteEn: '24x7 emergency help for children & school students',
    noteMl: 'കുട്ടികളുടെയും വിദ്യാർത്ഥികളുടെയും സുരക്ഷയ്ക്ക് 24x7 സഹായം',
  },
  {
    id: 'cyber-scam',
    number: '1930',
    dialNumber: '1930',
    titleEn: 'Fake Admission / Scholarship Fraud',
    titleMl: 'വ്യാജ അഡ്മിഷൻ / സ്കോളർഷിപ്പ് തട്ടിപ്പ്',
    noteEn: 'Report online admission, fee, or scholarship payment scams immediately',
    noteMl: 'ഓൺലൈൻ ഫീസ്/സ്കോളർഷിപ്പ് തട്ടിപ്പുകൾ ഉടൻ റിപ്പോർട്ട് ചെയ്യാം',
  },
];

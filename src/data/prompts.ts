import type { KuttappiVoiceName, QuickPrompt, VoiceGender } from '../types';

export const KUTTAPPI_AVATAR_URL = '/src/assets/images/kuttappi_kerala_mascot_1796733378726.jpg';

export const QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 'ml-greet',
    label: 'സുഖമാണോ കുട്ടാപ്പി?',
    sublabel: 'മലയാളം · സൗഹൃദ സംഭാഷണം',
    message: 'സുഖമാണോ കുട്ടാപ്പി?',
  },
  {
    id: 'ml-weather-live',
    label: 'ഇപ്പോഴത്തെ കേരള കാലാവസ്ഥ',
    sublabel: 'ലൈവ് കാലാവസ്ഥ · മഴയും ചൂടും',
    message: 'ഇപ്പോൾ എന്റെ സ്ഥലത്തെ (അല്ലെങ്കിൽ കൊച്ചിയിലെ) കാലാവസ്ഥ എങ്ങനെ ഉണ്ട്? ഇന്ന് മഴ പെയ്യാൻ സാധ്യതയുണ്ടോ?',
  },
  {
    id: 'ml-nearby-live',
    label: 'അടുത്തുള്ള ആശുപത്രിയും കടകളും',
    sublabel: 'ലൈവ് ലൊക്കേഷൻ · ഡോക്ടർ, ഫാർമസി, ഓഫീസ്',
    message: 'എന്റെ അടുത്തുള്ള പ്രധാന ആശുപത്രികളും മെഡിക്കൽ ഷോപ്പുകളും വില്ലേജ്/സർക്കാർ ഓഫീസുകളും ഏതൊക്കെയാണ്?',
  },
  {
    id: 'ml-kseb-kwa',
    label: 'കറന്റ് പോയാലും പൈപ്പ് പൊട്ടിയാലും?',
    sublabel: 'KSEB 1912 · KWA 1916 സഹായം',
    message:
      'കേരളത്തിൽ കറന്റ് പോയാലോ കുടിവെള്ള പൈപ്പ് പൊട്ടിയാലോ എങ്ങനെ വേഗത്തിൽ പരാതി നൽകാം? എന്റെ സ്ഥലത്തെ സേവന വിവരങ്ങളും പറഞ്ഞുതരാമോ?',
  },
  {
    id: 'ml-agri-help',
    label: 'തെങ്ങും കുരുമുളകും ജൈവകൃഷി',
    sublabel: 'കൃഷി സഹായി · മണ്ണ് & കൃഷിഭവൻ',
    message:
      'കേരളത്തിൽ തെങ്ങിനും കുരുമുളകിനും ജൈവവളവും ദ്രുതവാട്ട പ്രതിരോധവും മണ്ണ് പരിശോധനയും എങ്ങനെ ചെയ്യാം?',
  },
  {
    id: 'ml-edu-help',
    label: 'പ്ലസ് ടു കഴിഞ്ഞാൽ AI & കരിയർ',
    sublabel: 'വിദ്യാഭ്യാസ സഹായി · കോഴ്സ് & സ്കോളർഷിപ്പ്',
    message:
      'പ്ലസ് ടു കഴിഞ്ഞ വിദ്യാർത്ഥികൾക്ക് AI, എഞ്ചിനീയറിംഗ്, നഴ്സിംഗ് അല്ലെങ്കിൽ കൃഷി മേഖലകളിൽ മികച്ച കോഴ്സുകളും സ്കോളർഷിപ്പുകളും എങ്ങനെ തിരഞ്ഞെടുക്കാം?',
  },
];

export const DEFAULT_VOICE_BY_GENDER: Record<VoiceGender, KuttappiVoiceName> = {
  female: 'Kore',
  male: 'Puck',
};

export const KUTTAPPI_VOICES: Array<{
  id: KuttappiVoiceName;
  label: string;
  tone: string;
  gender: VoiceGender;
}> = [
  { id: 'Kore', label: 'Kore', tone: 'Warm female', gender: 'female' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Gentle female', gender: 'female' },
  { id: 'Puck', label: 'Puck', tone: 'Friendly male', gender: 'male' },
  { id: 'Charon', label: 'Charon', tone: 'Steady male', gender: 'male' },
];

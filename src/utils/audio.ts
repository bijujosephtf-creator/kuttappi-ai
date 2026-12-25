// Tiny valid silent WAV data URI used to unlock HTMLAudioElement during a user tap on mobile browsers
export const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    return '';
  }

  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];

  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to read recorded audio.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to process recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export function base64AudioToObjectUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

/**
 * Downsamples Float32 mic audio from any browser/Android hardware rate (48kHz, 44.1kHz, 16kHz)
 * into 16kHz signed 16-bit little-endian PCM encoded as base64 for Gemini Live API.
 */
export function downsampleTo16kPcmBase64(
  input: Float32Array,
  inputSampleRate: number
): string {
  const targetRate = 16000;
  let samples: Float32Array;

  if (inputSampleRate === targetRate) {
    samples = input;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    samples = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < newLength) {
      const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer; i += 1) {
        accum += input[i];
        count += 1;
      }
      samples[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult += 1;
      offsetBuffer = nextOffsetBuffer;
    }
  }

  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Decodes raw 24kHz signed 16-bit little-endian PCM base64 from Gemini Live API into Float32Array.
 */
export function pcm24kBase64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export function detectLanguageFromText(text: string): {
  detectedLanguage: string;
  languageCode: string;
} {
  const sample = text.trim();
  if (!sample) {
    return { detectedLanguage: 'Malayalam', languageCode: 'ml-IN' };
  }
  if (/[\u0D00-\u0D7F]/.test(sample)) {
    return { detectedLanguage: 'Malayalam', languageCode: 'ml-IN' };
  }
  if (/[\u0900-\u097F]/.test(sample)) {
    return { detectedLanguage: 'Hindi', languageCode: 'hi-IN' };
  }
  if (/[\u0B80-\u0BFF]/.test(sample)) {
    return { detectedLanguage: 'Tamil', languageCode: 'ta-IN' };
  }
  if (/[\u0C80-\u0CFF]/.test(sample)) {
    return { detectedLanguage: 'Kannada', languageCode: 'kn-IN' };
  }
  if (/[\u0C00-\u0C7F]/.test(sample)) {
    return { detectedLanguage: 'Telugu', languageCode: 'te-IN' };
  }
  if (/[\u0600-\u06FF]/.test(sample)) {
    return { detectedLanguage: 'Arabic', languageCode: 'ar-SA' };
  }
  if (
    /\b(ente|enikku|ningal|njan|evide|enthokke|entha|aano|undo|cheyyam|parayamo|parayu|sukhamano|kuttappi|innu|ippo|ivide|mazha|kalavastha|ashupathri|kada|veetil|nanri|nandi|tharam|povan|namaskaram|ethra|choodu|vandi|sthalam)\b/i.test(
      sample
    )
  ) {
    return { detectedLanguage: 'Manglish', languageCode: 'ml-IN' };
  }
  if (/^(hi|hello|hey|hai|ok|help|start|menu|test|[\d\s!?.,]+)$/i.test(sample)) {
    return { detectedLanguage: 'Malayalam', languageCode: 'ml-IN' };
  }
  return { detectedLanguage: 'English', languageCode: 'en-IN' };
}

export function formatTime(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRecordingDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function stopDeviceSynthesis(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

const FEMALE_VOICE_HINTS = [
  'female',
  'woman',
  'girl',
  'veena',
  'lekha',
  'heera',
  'kalpana',
  'swara',
  'neerja',
  'pallavi',
  'shreya',
  'sobhna',
  'samantha',
  'zira',
  'aria',
  'jenny',
  'karen',
  'moira',
  'tessa',
  'mld',
  'mla',
  'hie',
  'ena',
];

const MALE_VOICE_HINTS = [
  'male',
  'man',
  'boy',
  'rishi',
  'ravi',
  'hemant',
  'madhur',
  'prabhat',
  'valluvar',
  'midhun',
  'daniel',
  'david',
  'mark',
  'guy',
  'alex',
  'aaron',
  'mlb',
  'mlc',
  'hid',
  'enb',
];

function scoreDeviceVoice(
  voice: SpeechSynthesisVoice,
  targetLang: string,
  voiceGender: 'female' | 'male'
): number {
  const voiceLang = voice.lang.toLowerCase().replace('_', '-');
  const target = targetLang.toLowerCase().replace('_', '-');
  const primaryPrefix = target.split('-')[0];
  const nameLower = `${voice.name} ${voice.voiceURI}`.toLowerCase();

  let score = 0;
  if (voiceLang === target) {
    score += 100;
  } else if (voiceLang.startsWith(`${primaryPrefix}-`) || voiceLang === primaryPrefix) {
    score += 70;
  } else if (primaryPrefix === 'ml' && voiceLang.endsWith('-in')) {
    // Closest Indian regional voice fallback if Malayalam is not installed on device
    score += 25;
  }

  const wantedHints = voiceGender === 'female' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
  const oppositeHints = voiceGender === 'female' ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;

  if (wantedHints.some((hint) => nameLower.includes(hint))) {
    score += 30;
  }
  if (oppositeHints.some((hint) => nameLower.includes(hint))) {
    score -= 20;
  }

  if (voice.localService) {
    score += 5;
  }

  return score;
}

export function speakWithDeviceSynthesis(
  text: string,
  languageCode: string,
  voiceGender: 'female' | 'male' = 'female',
  onStart?: () => void,
  onEnd?: () => void,
  onError?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = languageCode || 'ml-IN';
    utterance.lang = targetLang;
    utterance.rate = 0.96;

    const voices = window.speechSynthesis.getVoices();
    let matchedGenderExplicitly = false;

    if (voices.length > 0) {
      const ranked = voices
        .map((v) => ({ voice: v, score: scoreDeviceVoice(v, targetLang, voiceGender) }))
        .sort((a, b) => b.score - a.score);

      const best = ranked[0];
      if (best && best.score > 0) {
        utterance.voice = best.voice;
        const nameLower = `${best.voice.name} ${best.voice.voiceURI}`.toLowerCase();
        const hints = voiceGender === 'female' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;
        matchedGenderExplicitly = hints.some((h) => nameLower.includes(h));
      }
    }

    // Gentle natural pitch hint only if device doesn't expose an explicit gendered voice
    utterance.pitch = matchedGenderExplicitly ? 1 : voiceGender === 'female' ? 1.08 : 0.88;

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onError?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onError?.();
    return false;
  }
}

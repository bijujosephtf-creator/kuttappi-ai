import type { DailyUsageStatus } from './types/monetization';

export type MessageRole = 'user' | 'assistant';

export type VoiceEngine = 'kuttappi' | 'device';

export type VoiceGender = 'female' | 'male';

export type KuttappiVoiceName = 'Kore' | 'Puck' | 'Zephyr' | 'Charon';

export type HandsFreeStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'muted';

export type HandsFreeEngine = 'live' | 'auto-vad';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  spokenText?: string;
  detectedLanguage?: string;
  languageCode?: string;
  source?: 'voice' | 'text';
  timestamp: string;
  audioUrl?: string;
  isError?: boolean;
}

export interface ChatHistoryTurn {
  role: MessageRole;
  text: string;
}

export interface ChatApiResponse {
  reply: string;
  spokenText: string;
  detectedLanguage: string;
  languageCode: string;
  usage?: DailyUsageStatus;
}

export interface TranscribeApiResponse {
  transcript: string;
  usage?: DailyUsageStatus;
}

export interface TtsApiResponse {
  audioBase64: string;
  mimeType: string;
  usage?: DailyUsageStatus;
}

export interface QuickPrompt {
  id: string;
  label: string;
  sublabel: string;
  message: string;
}

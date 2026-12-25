import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Compass,
  Crown,
  Gift,
  GraduationCap,
  Hospital,
  Landmark,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  MessageSquarePlus,
  Mic,
  MicOff,
  Shield,
  SlidersHorizontal,
  Sprout,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  ChatApiResponse,
  ChatHistoryTurn,
  ChatMessage,
  HandsFreeEngine,
  HandsFreeStatus,
  KuttappiVoiceName,
  LiveCoords,
  TranscribeApiResponse,
  TtsApiResponse,
  VoiceEngine,
  VoiceGender,
} from './types';
import {
  FREE_DAILY_LIMIT_MALAYALAM_MESSAGE,
  type DailyUsageStatus,
} from './types/monetization';
import { DEFAULT_VOICE_BY_GENDER, KUTTAPPI_VOICES, QUICK_PROMPTS } from './data/prompts';
import {
  base64AudioToObjectUrl,
  blobToBase64,
  detectLanguageFromText,
  formatTime,
  SILENT_WAV_DATA_URI,
  speakWithDeviceSynthesis,
  stopDeviceSynthesis,
} from './utils/audio';
import { useLiveVoiceAssistant, type LiveVoiceMetadata } from './hooks/useLiveVoiceAssistant';
import { useVoiceRecorder } from './hooks/useVoiceRecorder';
import { useAuth } from './contexts/AuthContext';
import { AdminDashboard } from './components/AdminDashboard';
import { AgricultureServicesPage } from './components/AgricultureServicesPage';
import { EducationServicesPage } from './components/EducationServicesPage';
import { GovernmentServicesPage } from './components/GovernmentServicesPage';
import { KeralaKnowledgePage } from './components/KeralaKnowledgePage';
import { KuttappiAvatar } from './components/KuttappiAvatar';
import { MedicalServicesPage } from './components/MedicalServicesPage';
import { MessageBubble } from './components/MessageBubble';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PremiumPage } from './components/PremiumPage';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReferralDashboard } from './components/ReferralDashboard';
import { TravelServicesPage } from './components/TravelServicesPage';
import { UtilitiesServicesPage } from './components/UtilitiesServicesPage';
import { VoiceComposer } from './components/VoiceComposer';
import { VoiceGenderSelector } from './components/VoiceGenderSelector';
import { VoiceSettingsPanel } from './components/VoiceSettingsPanel';

type BusyStage = null | 'transcribing' | 'thinking';
type AppView =
  | 'voice'
  | 'kerala'
  | 'medical'
  | 'government'
  | 'travel'
  | 'utilities'
  | 'agriculture'
  | 'education'
  | 'premium'
  | 'referrals'
  | 'admin';

const VOICE_GENDER_STORAGE_KEY = 'kuttappi_voice_gender';
const VOICE_NAME_STORAGE_KEY = 'kuttappi_voice_name';

function loadSavedVoiceGender(): VoiceGender {
  try {
    const saved = window.localStorage.getItem(VOICE_GENDER_STORAGE_KEY);
    if (saved === 'male' || saved === 'female') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'female';
}

function loadSavedVoiceName(gender: VoiceGender): KuttappiVoiceName {
  try {
    const saved = window.localStorage.getItem(VOICE_NAME_STORAGE_KEY);
    const matched = KUTTAPPI_VOICES.find((v) => v.id === saved && v.gender === gender);
    if (matched) return matched.id;
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_VOICE_BY_GENDER[gender];
}

function formatRemainingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'ക്ഷമിക്കണം, മറുപടി ലഭിക്കാൻ സമയം കൂടുതലെടുക്കുന്നു. ദയവായി വീണ്ടും ശ്രമിക്കൂ. · Request timed out. Please try again.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export default function App() {
  const {
    firebaseUser,
    userAccount,
    isAdmin,
    signingIn,
    monetizationConfig,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  const [activeView, setActiveView] = useState<AppView>('voice');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [userLocation, setUserLocation] = useState<LiveCoords | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const userLocationRef = useRef<LiveCoords | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busyStage, setBusyStage] = useState<BusyStage>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [dailyUsage, setDailyUsage] = useState<DailyUsageStatus | null>(null);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  const [handsFreeEngine, setHandsFreeEngine] = useState<HandsFreeEngine>('live');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceEngine, setVoiceEngine] = useState<VoiceEngine>('kuttappi');
  const [voiceGender, setVoiceGender] = useState<VoiceGender>(() => loadSavedVoiceGender());
  const [voiceName, setVoiceName] = useState<KuttappiVoiceName>(() =>
    loadSavedVoiceName(loadSavedVoiceGender())
  );
  const [isSettingsSheetOpen, setIsSettingsSheetOpen] = useState(false);

  // Auto-VAD hands-free loop state (used when handsFreeEngine === 'auto-vad' or as seamless fallback)
  const [vadHandsFreeActive, setVadHandsFreeActive] = useState(false);
  const [vadMuted, setVadMuted] = useState(false);
  const vadHandsFreeActiveRef = useRef(false);
  const vadMutedRef = useRef(false);

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingAudioMessageId, setLoadingAudioMessageId] = useState<string | null>(null);
  const [blockedAudioMessageId, setBlockedAudioMessageId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const playbackSessionRef = useRef(0);

  // Refs for streaming live transcript bubbles cleanly
  const liveUserMsgIdRef = useRef<string | null>(null);
  const liveAssistantMsgIdRef = useRef<string | null>(null);

  // Keep latest recorder callbacks in refs for post-playback auto-resume and limit cutoff
  const resumeVadRef = useRef<() => void>(() => {});
  const cancelRecorderRef = useRef<() => void>(() => {});

  useEffect(() => {
    userLocationRef.current = userLocation;
  }, [userLocation]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !navigator.permissions?.query) {
      return;
    }
    let cancelled = false;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (cancelled || status.state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (cancelled) return;
            const coords: LiveCoords = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            };
            userLocationRef.current = coords;
            setUserLocation(coords);
          },
          () => {
            // Silently ignore passive geolocation errors
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
        );
      })
      .catch(() => {
        // Ignore Permissions API errors in older browsers
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioElementRef.current = audio;

    return () => {
      stopDeviceSynthesis();
      audio.pause();
      audio.src = '';
      audioCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioCacheRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const handleMapsQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleMapsQuota);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleMapsQuota);
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busyStage]);

  const unlockMobileAudio = useCallback(() => {
    const audio = audioElementRef.current;
    if (!audio || audioUnlockedRef.current) return;
    audioUnlockedRef.current = true;
    try {
      audio.src = SILENT_WAV_DATA_URI;
      audio.volume = 0.01;
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.volume = 1;
          })
          .catch(() => {
            audioUnlockedRef.current = false;
            audio.volume = 1;
          });
      }
    } catch {
      audioUnlockedRef.current = false;
      audio.volume = 1;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    playbackSessionRef.current += 1;
    stopDeviceSynthesis();
    const audio = audioElementRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.currentTime = 0;
    }
    setSpeakingMessageId(null);
    setLoadingAudioMessageId(null);
    setBlockedAudioMessageId(null);
  }, []);

  const getAuthToken = useCallback(async (): Promise<string | null> => {
    if (!firebaseUser) return null;
    try {
      return await firebaseUser.getIdToken();
    } catch {
      return null;
    }
  }, [firebaseUser]);

  const buildApiHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = await getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }, [getAuthToken]);

  const applyUsageSnapshot = useCallback((usage?: DailyUsageStatus | null) => {
    if (!usage) return;
    setDailyUsage(usage);
    if (usage.isLimitReached) {
      setLimitNotice(usage.limitMessage || FREE_DAILY_LIMIT_MALAYALAM_MESSAGE);
    } else {
      setLimitNotice(null);
    }
  }, []);

  const refreshDailyUsage = useCallback(async () => {
    try {
      const token = await getAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/usage/status', {
        credentials: 'same-origin',
        headers,
      });
      if (!res.ok) return;
      const data = (await res.json()) as DailyUsageStatus;
      applyUsageSnapshot(data);
    } catch {
      // Ignore transient network errors when refreshing usage status
    }
  }, [applyUsageSnapshot, getAuthToken]);

  useEffect(() => {
    void refreshDailyUsage();
  }, [refreshDailyUsage, activeView, userAccount?.plan]);

  const handleLimitReached = useCallback(
    (message?: string, usage?: DailyUsageStatus) => {
      vadHandsFreeActiveRef.current = false;
      vadMutedRef.current = false;
      setVadHandsFreeActive(false);
      setVadMuted(false);
      cancelRecorderRef.current();
      stopPlayback();
      setBusyStage(null);
      setErrorBanner(null);

      if (usage) {
        setDailyUsage(usage);
      } else {
        setDailyUsage((prev) =>
          prev
            ? {
                ...prev,
                usedSeconds: prev.limitSeconds,
                remainingSeconds: 0,
                isLimitReached: true,
              }
            : prev
        );
      }
      setLimitNotice(message || usage?.limitMessage || FREE_DAILY_LIMIT_MALAYALAM_MESSAGE);
    },
    [stopPlayback]
  );

  const maybeResumeVadListening = useCallback(() => {
    if (vadHandsFreeActiveRef.current && !vadMutedRef.current) {
      window.setTimeout(() => {
        if (vadHandsFreeActiveRef.current && !vadMutedRef.current) {
          resumeVadRef.current();
        }
      }, 280);
    }
  }, []);

  const playMessageAudio = useCallback(
    async (
      message: ChatMessage,
      options?: {
        overrideEngine?: VoiceEngine;
        overrideVoiceName?: KuttappiVoiceName;
        resumeAfter?: boolean;
      }
    ) => {
      const textToSpeak = (message.spokenText || message.text).trim();
      if (!textToSpeak) {
        if (options?.resumeAfter) maybeResumeVadListening();
        return;
      }

      stopPlayback();
      const sessionId = playbackSessionRef.current;
      const activeEngine = options?.overrideEngine ?? voiceEngine;
      const activeVoice = options?.overrideVoiceName ?? voiceName;
      const languageCode = message.languageCode || 'ml-IN';

      const handleFinish = () => {
        if (playbackSessionRef.current === sessionId) {
          setSpeakingMessageId(null);
          if (options?.resumeAfter) {
            maybeResumeVadListening();
          }
        }
      };

      if (activeEngine === 'device') {
        const started = speakWithDeviceSynthesis(
          textToSpeak,
          languageCode,
          voiceGender,
          () => {
            if (playbackSessionRef.current === sessionId) {
              setSpeakingMessageId(message.id);
            }
          },
          handleFinish,
          handleFinish
        );
        if (!started) {
          setErrorBanner('Device speech is not supported in this browser. Switch to KUTTAPPI Voice.');
          if (options?.resumeAfter) maybeResumeVadListening();
        }
        return;
      }

      const cacheKey = `${message.id}:${activeVoice}:${voiceGender}`;
      let audioUrl = audioCacheRef.current.get(cacheKey);

      if (!audioUrl) {
        setLoadingAudioMessageId(message.id);
        try {
          const headers = await buildApiHeaders();
          const response = await fetchWithTimeout(
            '/api/tts',
            {
              method: 'POST',
              credentials: 'same-origin',
              headers,
              body: JSON.stringify({
                text: textToSpeak,
                languageCode,
                voiceName: activeVoice,
                voiceGender,
              }),
            },
            20000
          );

          if (!response.ok) {
            const errData = (await response.json().catch(() => ({}))) as {
              error?: string;
              code?: string;
              usage?: DailyUsageStatus;
            };
            if (response.status === 429 || errData.code === 'DAILY_LIMIT_REACHED') {
              setLoadingAudioMessageId(null);
              handleLimitReached(errData.error, errData.usage);
              return;
            }
            throw new Error(errData.error || 'Could not generate KUTTAPPI voice.');
          }

          const data = (await response.json()) as TtsApiResponse;
          if (data.usage) {
            applyUsageSnapshot(data.usage);
          }
          if (!data.audioBase64) {
            throw new Error('Empty audio received.');
          }

          audioUrl = base64AudioToObjectUrl(data.audioBase64, data.mimeType || 'audio/wav');
          audioCacheRef.current.set(cacheKey, audioUrl);
        } catch (err) {
          if (playbackSessionRef.current !== sessionId) return;
          setLoadingAudioMessageId(null);
          const fallbackOk = speakWithDeviceSynthesis(
            textToSpeak,
            languageCode,
            voiceGender,
            () => {
              if (playbackSessionRef.current === sessionId) {
                setSpeakingMessageId(message.id);
              }
            },
            handleFinish,
            handleFinish
          );
          if (!fallbackOk) {
            setErrorBanner(
              err instanceof Error ? err.message : 'Unable to play voice right now.'
            );
            if (options?.resumeAfter) maybeResumeVadListening();
          }
          return;
        }
      }

      if (playbackSessionRef.current !== sessionId) return;
      setLoadingAudioMessageId(null);

      const audio = audioElementRef.current;
      if (!audio) return;

      audio.src = audioUrl;
      audio.volume = 1;
      audio.onended = handleFinish;
      audio.onerror = () => {
        if (playbackSessionRef.current === sessionId) {
          setSpeakingMessageId(null);
          setBlockedAudioMessageId(message.id);
          if (options?.resumeAfter) maybeResumeVadListening();
        }
      };

      try {
        await audio.play();
        if (playbackSessionRef.current === sessionId) {
          setSpeakingMessageId(message.id);
          setBlockedAudioMessageId(null);
        }
      } catch {
        if (playbackSessionRef.current === sessionId) {
          setSpeakingMessageId(null);
          setBlockedAudioMessageId(message.id);
          if (options?.resumeAfter) maybeResumeVadListening();
        }
      }
    },
    [
      applyUsageSnapshot,
      buildApiHeaders,
      handleLimitReached,
      maybeResumeVadListening,
      stopPlayback,
      voiceEngine,
      voiceGender,
      voiceName,
    ]
  );

  const sendMessageToKuttappi = useCallback(
    async (
      userText: string,
      source: 'voice' | 'text',
      resumeVadAfter = false,
      overrideLocation?: LiveCoords | null
    ) => {
      const trimmed = userText.trim();
      if (!trimmed) return;

      if (dailyUsage?.isLimitReached) {
        handleLimitReached(dailyUsage.limitMessage, dailyUsage);
        return;
      }

      setErrorBanner(null);
      stopPlayback();

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        text: trimmed,
        source,
        timestamp: formatTime(),
      };

      const historyPayload: ChatHistoryTurn[] = messages
        .filter((m) => !m.isError)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMessage]);
      setBusyStage('thinking');

      const activeCoords = overrideLocation !== undefined ? overrideLocation : userLocationRef.current;

      try {
        const headers = await buildApiHeaders();
        const response = await fetchWithTimeout(
          '/api/chat',
          {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify({
              message: trimmed,
              history: historyPayload,
              ...(activeCoords ? { location: activeCoords } : {}),
            }),
          },
          42000
        );

        const data = (await response.json().catch(() => ({}))) as Partial<ChatApiResponse> & {
          error?: string;
          code?: string;
          usage?: DailyUsageStatus;
        };

        const isDailyLimitError =
          data.code === 'DAILY_LIMIT_REACHED' || Boolean(data.usage?.isLimitReached);

        if (isDailyLimitError) {
          const limitMsg =
            data.error ||
            data.usage?.limitMessage ||
            FREE_DAILY_LIMIT_MALAYALAM_MESSAGE;
          handleLimitReached(limitMsg, data.usage);
          setMessages((prev) => [
            ...prev,
            {
              id: `limit-${Date.now()}`,
              role: 'assistant',
              text: limitMsg,
              timestamp: formatTime(),
              isError: true,
            },
          ]);
          return;
        }

        if (data.usage) {
          applyUsageSnapshot(data.usage);
        }

        if (response.status === 429) {
          throw new Error(
            data.error ||
              'ക്ഷമിക്കണം, ഇപ്പോൾ API പരിധി (ക്വാട്ട) കഴിഞ്ഞിരിക്കുകയാണ് അല്ലെങ്കിൽ തിരക്കാണ്. അല്പം കഴിഞ്ഞ് വീണ്ടും ചോദിക്കൂ.'
          );
        }

        if (response.status === 503) {
          throw new Error(
            data.error ||
              'ക്ഷമിക്കണം, ഇപ്പോൾ സെർവറിൽ തിരക്ക് കൂടുതലാണ്. അല്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.'
          );
        }

        if (response.status === 401 || response.status === 403) {
          throw new Error(
            data.error ||
              'ക്ഷമിക്കണം, സേവനത്തിന്റെ API കീയിൽ തകരാറുണ്ട്. ദയവായി പിന്നീട് വീണ്ടും ശ്രമിക്കൂ.'
          );
        }

        if (!response.ok || !data.reply || !data.reply.trim()) {
          throw new Error(
            data.error ||
              'ക്ഷമിക്കണം, കുട്ടാപ്പിക്ക് ഇപ്പോൾ മറുപടി നൽകാൻ കഴിഞ്ഞില്ല. ദയവായി വീണ്ടും ചോദിക്കൂ.'
          );
        }

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: 'assistant',
          text: data.reply,
          spokenText: data.spokenText || data.reply,
          detectedLanguage: data.detectedLanguage || 'Malayalam',
          languageCode: data.languageCode || 'ml-IN',
          timestamp: formatTime(),
          places: data.places,
          sources: data.sources,
          weather: data.weather ?? null,
          needsLocationPermission: Boolean(data.needsLocationPermission),
          retryPrompt: data.needsLocationPermission ? trimmed : undefined,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setBusyStage(null);

        if (autoSpeak || resumeVadAfter) {
          void playMessageAudio(assistantMessage, { resumeAfter: resumeVadAfter });
        } else if (resumeVadAfter) {
          maybeResumeVadListening();
        }
      } catch (err) {
        const rawErrMsg = err instanceof Error ? err.message : '';
        const isAbortOrTimeout =
          (err instanceof Error && err.name === 'AbortError') ||
          /aborted|timeout|timed out/i.test(rawErrMsg);
        const hasMalayalam = /[\u0D00-\u0D7F]/.test(rawErrMsg);
        const errorText = isAbortOrTimeout
          ? 'ക്ഷമിക്കണം, മറുപടി ലഭിക്കാൻ സമയമെടുത്തു. ദയവായി വീണ്ടും ചോദിക്കൂ.'
          : hasMalayalam
          ? rawErrMsg
          : 'ക്ഷമിക്കണം, ഇപ്പോൾ കുട്ടാപ്പിയിൽ നിന്ന് മറുപടി ലഭിച്ചില്ല. ദയവായി അല്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.';
        setBusyStage(null);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: errorText,
            timestamp: formatTime(),
            isError: true,
          },
        ]);
        if (resumeVadAfter) {
          maybeResumeVadListening();
        }
      }
    },
    [
      applyUsageSnapshot,
      autoSpeak,
      buildApiHeaders,
      dailyUsage,
      handleLimitReached,
      maybeResumeVadListening,
      messages,
      playMessageAudio,
      stopPlayback,
    ]
  );

  const requestUserLocation = useCallback(
    (retryPrompt?: string) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setErrorBanner(
          'ഈ ബ്രൗസറിൽ ലൊക്കേഷൻ ലഭ്യമല്ല. നിങ്ങളുടെ സ്ഥലം അല്ലെങ്കിൽ ജില്ല ടൈപ്പ് ചെയ്ത് ചോദിക്കൂ. · Location is unavailable in this browser; please mention your Kerala town or district.'
        );
        return;
      }
      setIsLocating(true);
      setErrorBanner(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords: LiveCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          userLocationRef.current = coords;
          setUserLocation(coords);
          setIsLocating(false);
          if (retryPrompt && retryPrompt.trim()) {
            void sendMessageToKuttappi(retryPrompt, 'text', false, coords);
          }
        },
        () => {
          setIsLocating(false);
          setErrorBanner(
            'ലൊക്കേഷൻ അനുമതി ലഭിച്ചില്ല. അടുത്തുള്ള സേവനങ്ങൾ അറിയാൻ ലൊക്കേഷൻ അനുവദിക്കൂ അല്ലെങ്കിൽ സ്ഥലത്തിന്റെ പേര് ചോദിക്കൂ. · Location permission was denied. Allow location or mention your town/district.'
          );
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 180000 }
      );
    },
    [sendMessageToKuttappi]
  );

  const handleToggleLocation = useCallback(() => {
    if (userLocationRef.current) {
      userLocationRef.current = null;
      setUserLocation(null);
      return;
    }
    requestUserLocation();
  }, [requestUserLocation]);

  const handleSendAudio = useCallback(
    async (blob: Blob, mimeType: string) => {
      if (dailyUsage?.isLimitReached) {
        handleLimitReached(dailyUsage.limitMessage, dailyUsage);
        return;
      }

      setErrorBanner(null);
      stopPlayback();
      setBusyStage('transcribing');
      const shouldResumeVad = vadHandsFreeActiveRef.current;

      try {
        const audioBase64 = await blobToBase64(blob);
        const headers = await buildApiHeaders();
        const response = await fetchWithTimeout(
          '/api/transcribe',
          {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify({ audioBase64, mimeType }),
          },
          35000
        );

        const data = (await response.json().catch(() => ({}))) as Partial<TranscribeApiResponse> & {
          error?: string;
          code?: string;
          usage?: DailyUsageStatus;
        };

        if (response.status === 429 || data.code === 'DAILY_LIMIT_REACHED') {
          handleLimitReached(data.error, data.usage);
          return;
        }

        if (data.usage) {
          applyUsageSnapshot(data.usage);
        }

        if (!response.ok) {
          throw new Error(data.error || 'Could not understand the voice recording.');
        }

        const transcript = (data.transcript || '').trim();
        if (!transcript) {
          setBusyStage(null);
          if (shouldResumeVad) {
            maybeResumeVadListening();
          } else {
            setErrorBanner('No speech was heard. Speak clearly close to your phone.');
          }
          return;
        }

        await sendMessageToKuttappi(transcript, 'voice', shouldResumeVad);
      } catch (err) {
        setBusyStage(null);
        setErrorBanner(
          err instanceof Error
            ? err.message
            : 'Could not process voice recording. Please try again.'
        );
        if (shouldResumeVad) {
          maybeResumeVadListening();
        }
      }
    },
    [
      applyUsageSnapshot,
      buildApiHeaders,
      dailyUsage,
      handleLimitReached,
      maybeResumeVadListening,
      sendMessageToKuttappi,
      stopPlayback,
    ]
  );

  const handleRecordingError = useCallback((msg: string) => {
    setErrorBanner(msg);
    if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('unable to access')) {
      vadHandsFreeActiveRef.current = false;
      vadMutedRef.current = false;
      setVadHandsFreeActive(false);
      setVadMuted(false);
    }
  }, []);

  // Auto-VAD continuous hands-free recorder (fallback / Auto-Silence mode)
  const recorder = useVoiceRecorder({
    isBusy: Boolean(busyStage),
    autoVad: true,
    onRecorded: (blob, mimeType) => void handleSendAudio(blob, mimeType),
    onError: handleRecordingError,
    onUserInteraction: unlockMobileAudio,
    onBeforeStart: stopPlayback,
  });

  resumeVadRef.current = () => {
    void recorder.startRecording();
  };
  cancelRecorderRef.current = () => {
    recorder.cancelRecording();
  };

  // Live transcript streaming handlers for Gemini Live API
  const handleLiveUserTranscript = useCallback((chunkText: string, finished: boolean) => {
    const cleanChunk = chunkText;
    if (!cleanChunk.trim() && !finished) return;

    setMessages((prev) => {
      if (!liveUserMsgIdRef.current) {
        const newId = `live-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        liveUserMsgIdRef.current = newId;
        return [
          ...prev,
          {
            id: newId,
            role: 'user',
            text: cleanChunk.trimStart(),
            source: 'voice',
            timestamp: formatTime(),
          },
        ];
      }
      const targetId = liveUserMsgIdRef.current;
      return prev.map((msg) =>
        msg.id === targetId ? { ...msg, text: `${msg.text}${cleanChunk}` } : msg
      );
    });

    if (finished) {
      liveUserMsgIdRef.current = null;
    }
  }, []);

  const handleLiveAssistantTranscript = useCallback((chunkText: string, finished: boolean) => {
    const cleanChunk = chunkText;
    if (!cleanChunk.trim() && !finished) return;

    // Starting assistant reply means the previous user speech turn is complete
    liveUserMsgIdRef.current = null;

    setMessages((prev) => {
      if (!liveAssistantMsgIdRef.current) {
        const newId = `live-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        liveAssistantMsgIdRef.current = newId;
        const lang = detectLanguageFromText(cleanChunk);
        return [
          ...prev,
          {
            id: newId,
            role: 'assistant',
            text: cleanChunk.trimStart(),
            spokenText: cleanChunk.trimStart(),
            detectedLanguage: lang.detectedLanguage,
            languageCode: lang.languageCode,
            timestamp: formatTime(),
          },
        ];
      }
      const targetId = liveAssistantMsgIdRef.current;
      return prev.map((msg) => {
        if (msg.id !== targetId) return msg;
        const combined = `${msg.text}${cleanChunk}`;
        const lang = detectLanguageFromText(combined);
        return {
          ...msg,
          text: combined,
          spokenText: combined,
          detectedLanguage: lang.detectedLanguage,
          languageCode: lang.languageCode,
        };
      });
    });

    if (finished) {
      liveAssistantMsgIdRef.current = null;
    }
  }, []);

  const handleLiveMetadata = useCallback((meta: LiveVoiceMetadata) => {
    const mergeMeta = (msg: ChatMessage): ChatMessage => {
      const existingPlaces = msg.places || [];
      const seenPlaces = new Set(existingPlaces.map((p) => p.url));
      const mergedPlaces = [...existingPlaces];
      for (const p of meta.places || []) {
        if (!seenPlaces.has(p.url)) {
          seenPlaces.add(p.url);
          mergedPlaces.push(p);
        }
      }

      const existingSources = msg.sources || [];
      const seenSources = new Set(existingSources.map((s) => s.url));
      const mergedSources = [...existingSources];
      for (const s of meta.sources || []) {
        if (!seenSources.has(s.url)) {
          seenSources.add(s.url);
          mergedSources.push(s);
        }
      }

      return {
        ...msg,
        weather: meta.weather ?? msg.weather ?? null,
        places: mergedPlaces.length > 0 ? mergedPlaces : msg.places,
        sources: mergedSources.length > 0 ? mergedSources : msg.sources,
        needsLocationPermission:
          meta.needsLocationPermission ?? msg.needsLocationPermission,
      };
    };

    setMessages((prev) => {
      if (liveAssistantMsgIdRef.current) {
        const targetId = liveAssistantMsgIdRef.current;
        return prev.map((msg) => (msg.id === targetId ? mergeMeta(msg) : msg));
      }
      // Create a live assistant bubble early if metadata arrives before transcript chunks
      const newId = `live-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      liveAssistantMsgIdRef.current = newId;
      const baseMsg: ChatMessage = {
        id: newId,
        role: 'assistant',
        text: '',
        spokenText: '',
        detectedLanguage: 'Malayalam',
        languageCode: 'ml-IN',
        timestamp: formatTime(),
      };
      return [...prev, mergeMeta(baseMsg)];
    });
  }, []);

  const handleLiveTurnComplete = useCallback(() => {
    liveUserMsgIdRef.current = null;
    liveAssistantMsgIdRef.current = null;
  }, []);

  const startVadHandsFree = useCallback(() => {
    unlockMobileAudio();
    stopPlayback();
    setErrorBanner(null);
    vadHandsFreeActiveRef.current = true;
    vadMutedRef.current = false;
    setVadHandsFreeActive(true);
    setVadMuted(false);
    void recorder.startRecording();
  }, [recorder, stopPlayback, unlockMobileAudio]);

  const handleLiveFallback = useCallback(
    (_reason: string) => {
      // Seamlessly switch to automatic silence-detection hands-free mode so voice never fails
      setHandsFreeEngine('auto-vad');
      startVadHandsFree();
    },
    [startVadHandsFree]
  );

  // Real-Time Gemini Live API hands-free assistant
  const liveAssistant = useLiveVoiceAssistant({
    voiceName,
    location: userLocation,
    getAuthToken,
    onUserTranscriptChunk: handleLiveUserTranscript,
    onAssistantTranscriptChunk: handleLiveAssistantTranscript,
    onMetadata: handleLiveMetadata,
    onTurnComplete: handleLiveTurnComplete,
    onUsageUpdate: applyUsageSnapshot,
    onLimitReached: handleLimitReached,
    onError: (msg) => setErrorBanner(msg),
    onFallbackNeeded: handleLiveFallback,
    onBeforeStart: stopPlayback,
  });

  const startHandsFree = useCallback(() => {
    if (dailyUsage?.isLimitReached) {
      handleLimitReached(dailyUsage.limitMessage, dailyUsage);
      return;
    }
    setErrorBanner(null);
    unlockMobileAudio();
    if (handsFreeEngine === 'live') {
      void liveAssistant.startSession();
    } else {
      startVadHandsFree();
    }
  }, [dailyUsage, handleLimitReached, handsFreeEngine, liveAssistant, startVadHandsFree, unlockMobileAudio]);

  const stopHandsFree = useCallback(() => {
    liveUserMsgIdRef.current = null;
    liveAssistantMsgIdRef.current = null;
    liveAssistant.stopSession();

    vadHandsFreeActiveRef.current = false;
    vadMutedRef.current = false;
    setVadHandsFreeActive(false);
    setVadMuted(false);
    recorder.cancelRecording();
    stopPlayback();
  }, [liveAssistant, recorder, stopPlayback]);

  const toggleHandsFreeMute = useCallback(() => {
    if (liveAssistant.isActive) {
      liveAssistant.toggleMute();
      return;
    }
    if (vadHandsFreeActiveRef.current) {
      const nextMuted = !vadMutedRef.current;
      vadMutedRef.current = nextMuted;
      setVadMuted(nextMuted);
      if (nextMuted) {
        recorder.cancelRecording();
      } else if (!busyStage && !speakingMessageId) {
        void recorder.startRecording();
      }
    }
  }, [busyStage, liveAssistant, recorder, speakingMessageId]);

  // Unified hands-free status indicator: idle | connecting | listening | processing | speaking | muted
  const unifiedStatus: HandsFreeStatus = liveAssistant.isActive
    ? liveAssistant.status
    : vadHandsFreeActive
      ? vadMuted
        ? 'muted'
        : recorder.isRequestingPermission
          ? 'connecting'
          : busyStage || loadingAudioMessageId
            ? 'processing'
            : speakingMessageId
              ? 'speaking'
              : 'listening'
      : 'idle';

  const activeAudioLevel = liveAssistant.isActive ? liveAssistant.audioLevel : recorder.audioLevel;
  const isHandsFreeActive = unifiedStatus !== 'idle';

  const handleChangeHandsFreeEngine = (engine: HandsFreeEngine) => {
    if (engine === handsFreeEngine) return;
    if (isHandsFreeActive) {
      stopHandsFree();
    }
    setHandsFreeEngine(engine);
  };

  const persistVoicePreference = useCallback(
    (gender: VoiceGender, nextVoice: KuttappiVoiceName) => {
      try {
        window.localStorage.setItem(VOICE_GENDER_STORAGE_KEY, gender);
        window.localStorage.setItem(VOICE_NAME_STORAGE_KEY, nextVoice);
      } catch {
        // Ignore storage write errors
      }
    },
    []
  );

  const handleChangeVoiceGender = useCallback(
    (nextGender: VoiceGender) => {
      const nextVoice = DEFAULT_VOICE_BY_GENDER[nextGender];
      setVoiceGender(nextGender);
      setVoiceName(nextVoice);
      persistVoicePreference(nextGender, nextVoice);
      stopPlayback();

      if (liveAssistant.isActive) {
        liveAssistant.stopSession();
        window.setTimeout(() => {
          void liveAssistant.startSession(nextVoice);
        }, 120);
      }
    },
    [liveAssistant, persistVoicePreference, stopPlayback]
  );

  const handleChangeVoiceName = useCallback(
    (nextVoice: KuttappiVoiceName) => {
      const voiceMeta = KUTTAPPI_VOICES.find((v) => v.id === nextVoice);
      const nextGender = voiceMeta?.gender ?? voiceGender;
      setVoiceGender(nextGender);
      setVoiceName(nextVoice);
      persistVoicePreference(nextGender, nextVoice);
      stopPlayback();

      if (liveAssistant.isActive) {
        liveAssistant.stopSession();
        window.setTimeout(() => {
          void liveAssistant.startSession(nextVoice);
        }, 120);
      }
    },
    [liveAssistant, persistVoicePreference, stopPlayback, voiceGender]
  );

  const handleQuickPrompt = (promptMessage: string) => {
    if (busyStage) return;
    unlockMobileAudio();
    if (liveAssistant.isActive) {
      stopHandsFree();
    }
    void sendMessageToKuttappi(promptMessage, 'text', false);
  };

  const handleAskKuttappiFromService = (promptMessage: string) => {
    setActiveView('voice');
    if (busyStage) return;
    unlockMobileAudio();
    if (liveAssistant.isActive) {
      stopHandsFree();
    }
    void sendMessageToKuttappi(promptMessage, 'text', false);
  };

  const handleStartLiveVoiceFromService = () => {
    setActiveView('voice');
    if (!isHandsFreeActive && !isDailyLimitReached && !busyStage) {
      startHandsFree();
    }
  };

  const handleClearChat = () => {
    stopHandsFree();
    audioCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
    audioCacheRef.current.clear();
    setMessages([]);
    setErrorBanner(null);
  };

  const handleToggleAutoSpeak = () => {
    if (autoSpeak) {
      stopPlayback();
    }
    setAutoSpeak((prev) => !prev);
  };

  const busyLabel =
    busyStage === 'transcribing'
      ? 'Understanding your voice...'
      : busyStage === 'thinking'
        ? 'KUTTAPPI is replying...'
        : null;

  const lastDetectedLanguage = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant' && !m.isError && m.detectedLanguage)?.detectedLanguage;

  const isKuttappiSpeaking =
    Boolean(speakingMessageId) || unifiedStatus === 'speaking';

  const isDailyLimitReached = Boolean(dailyUsage?.isLimitReached);
  const dailyUsagePercent = dailyUsage
    ? Math.min(100, Math.round((dailyUsage.usedSeconds / Math.max(1, dailyUsage.limitSeconds)) * 100))
    : 0;

  return (
    <div className="h-full min-h-0 flex flex-col bg-[#FAF8F2] text-[#0A2A22] overflow-hidden">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <OfflineIndicator />

      {/* Subtle Kerala Kasavu-Emerald Accent Hairline */}
      <div className="h-[3px] w-full kasavu-border-top shrink-0" aria-hidden="true" />

      {/* Compact Top App Bar (52px mobile / 60px desktop) */}
      <header className="shrink-0 h-[52px] lg:h-[60px] bg-white/95 backdrop-blur-md border-b border-[#E5E7DD] px-3.5 lg:px-6 pt-safe z-30">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveView('voice')}
            className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] rounded-xl"
          >
            <KuttappiAvatar size="sm" isSpeaking={isKuttappiSpeaking} />
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[17px] lg:text-lg font-extrabold tracking-tight text-[#0A2A22] whitespace-nowrap shrink-0">
                KUTTAPPI AI
              </span>
              <span className="hidden sm:inline text-xs font-bold text-[#0B6E4F] whitespace-nowrap shrink-0">
                കുട്ടാപ്പി
              </span>
            </div>
          </button>

          {/* Desktop Single-Line Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-2.5 lg:gap-3.5 text-xs lg:text-[13px] font-medium text-[#476058]"
          >
            <button
              type="button"
              onClick={() => setActiveView('voice')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'voice'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Talk
            </button>
            <button
              type="button"
              onClick={() => setActiveView('kerala')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'kerala'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Kerala
            </button>
            <button
              type="button"
              onClick={() => setActiveView('medical')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'medical'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Hospitals
            </button>
            <button
              type="button"
              onClick={() => setActiveView('government')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'government'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Gov
            </button>
            <button
              type="button"
              onClick={() => setActiveView('travel')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'travel'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Travel
            </button>
            <button
              type="button"
              onClick={() => setActiveView('utilities')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'utilities'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Power/Water
            </button>
            <button
              type="button"
              onClick={() => setActiveView('agriculture')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'agriculture'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Agriculture
            </button>
            <button
              type="button"
              onClick={() => setActiveView('education')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'education'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Education
            </button>
            <button
              type="button"
              onClick={() => setActiveView('premium')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'premium'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Premium
            </button>
            <button
              type="button"
              onClick={() => setActiveView('referrals')}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'referrals'
                  ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                  : 'hover:text-[#0A2A22]'
              }`}
            >
              Refer &amp; Earn
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveView('admin')}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'admin'
                    ? 'text-[#0B6E4F] font-bold border-b-2 border-[#0B6E4F]'
                    : 'hover:text-[#0A2A22]'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={handleToggleAutoSpeak}
              className={`min-h-[44px] min-w-[44px] lg:px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
                autoSpeak
                  ? 'text-[#0B6E4F] hover:bg-[#ECF7F1]'
                  : 'text-[#526960] hover:bg-[#F1F3EC]'
              }`}
              aria-label={
                autoSpeak ? 'Mute automatic voice replies' : 'Enable automatic voice replies'
              }
            >
              {autoSpeak ? (
                <Volume2 className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">{autoSpeak ? 'Voice On' : 'Voice Off'}</span>
            </button>

            {messages.length > 0 && activeView === 'voice' && (
              <button
                type="button"
                onClick={handleClearChat}
                className="hidden lg:inline-flex min-h-[44px] px-3 rounded-xl bg-[#F2F5EE] hover:bg-[#E6ECE1] text-[#0A2A22] text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F]"
              >
                <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                <span>New Chat</span>
              </button>
            )}

            {firebaseUser ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="hidden sm:inline-flex min-h-[44px] px-3 rounded-xl bg-[#F4F6F0] hover:bg-[#E7ECE2] text-[#0A2A22] text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title={`Signed in as ${firebaseUser.email || 'User'}`}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="hidden sm:inline-flex min-h-[44px] px-3.5 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] disabled:opacity-60 text-white text-xs font-semibold items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{signingIn ? 'Signing in...' : 'Sign In'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsSettingsSheetOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl text-[#1D3F35] hover:bg-[#EEF3EC] inline-flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F]"
              aria-label="Open menu and voice settings"
            >
              <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Active Workspace View */}
      {activeView === 'kerala' ? (
        <KeralaKnowledgePage
          onBackToVoice={() => setActiveView('voice')}
          onAskKuttappi={handleAskKuttappiFromService}
          onOpenModule={(mod) => setActiveView(mod)}
          onStartLiveVoice={handleStartLiveVoiceFromService}
          voiceName={voiceName}
          voiceGender={voiceGender}
        />
      ) : activeView === 'medical' ? (
        <MedicalServicesPage onBackToVoice={() => setActiveView('voice')} />
      ) : activeView === 'government' ? (
        <GovernmentServicesPage
          onBackToVoice={() => setActiveView('voice')}
          onAskKuttappi={handleAskKuttappiFromService}
        />
      ) : activeView === 'travel' ? (
        <TravelServicesPage
          onBackToVoice={() => setActiveView('voice')}
          onAskKuttappi={handleAskKuttappiFromService}
        />
      ) : activeView === 'utilities' ? (
        <UtilitiesServicesPage
          onBackToVoice={() => setActiveView('voice')}
          onAskKuttappi={handleAskKuttappiFromService}
          onStartLiveVoice={handleStartLiveVoiceFromService}
          voiceName={voiceName}
          voiceGender={voiceGender}
        />
      ) : activeView === 'agriculture' ? (
        <AgricultureServicesPage
          onBackToVoice={() => setActiveView('voice')}
          onAskKuttappi={handleAskKuttappiFromService}
          onStartLiveVoice={handleStartLiveVoiceFromService}
          voiceName={voiceName}
          voiceGender={voiceGender}
        />
      ) : activeView === 'education' ? (
        <EducationServicesPage
          onBackToVoice={() => setActiveView('voice')}
          onAskKuttappi={handleAskKuttappiFromService}
          onStartLiveVoice={handleStartLiveVoiceFromService}
          voiceName={voiceName}
          voiceGender={voiceGender}
        />
      ) : activeView === 'premium' ? (
        <PremiumPage
          onBackToVoice={() => setActiveView('voice')}
          onOpenReferrals={() => setActiveView('referrals')}
        />
      ) : activeView === 'referrals' ? (
        <ReferralDashboard
          onBackToVoice={() => setActiveView('voice')}
          onOpenPremium={() => setActiveView('premium')}
        />
      ) : activeView === 'admin' ? (
        <AdminDashboard onBackToVoice={() => setActiveView('voice')} />
      ) : (
        /* Main Responsive Workspace: Full-bleed Android mobile / 2-column desktop */
        <div className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:grid lg:grid-cols-[340px_1fr] lg:gap-6 lg:px-6 lg:py-5 overflow-hidden">
          {/* Desktop Companion Sidebar */}
          <aside className="hidden lg:flex flex-col gap-5 overflow-y-auto pr-1">
            <div className="bg-white border border-[#E5E3D7] rounded-3xl overflow-hidden shadow-xs">
              <div className="h-1.5 w-full kasavu-border-top" aria-hidden="true" />
              <div className="p-6">
                <div className="flex flex-col items-center text-center">
                  <KuttappiAvatar size="lg" isSpeaking={isKuttappiSpeaking} float />
                  <h1 className="mt-3.5 text-xl font-extrabold tracking-tight text-[#0A2A22]">
                    KUTTAPPI AI
                  </h1>
                  <p className="text-sm font-bold text-[#0B6E4F] mt-0.5">
                    കുട്ടാപ്പി AI · മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി!
                  </p>
                  <p className="text-xs font-medium text-[#526960] mt-0.5">
                    The AI Friend of Malayalam
                  </p>
                </div>

                <p className="text-sm text-[#476058] leading-relaxed mt-4 text-center">
                  മലയാളം, English, Hindi, Tamil തുടങ്ങി ഏത് ഭാഷയിലും സൗഹൃദത്തോടെ സംസാരിക്കാം —
                  മൈക്ക് ഒരിക്കൽ ടാപ്പ് ചെയ്യൂ.
                </p>

                <p className="mt-3.5 pt-3 border-t border-[#EFECE1] text-xs text-center text-[#526960]">
                  Created by Biju Joseph Thekkekkara
                </p>

                {dailyUsage && (
                  <div className="mt-3.5 pt-3.5 border-t border-[#EFECE1]">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A2A22]">
                        <Clock className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                        <span>
                          {dailyUsage.plan === 'premium' ? 'Premium Daily Time' : 'Free Daily Time'}
                        </span>
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          dailyUsage.isLimitReached ? 'text-[#9A6A12]' : 'text-[#0B6E4F]'
                        }`}
                      >
                        {dailyUsage.isLimitReached
                          ? '0s left'
                          : `${formatRemainingDuration(dailyUsage.remainingSeconds)} left`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-[#ECEEE6] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          dailyUsage.isLimitReached ? 'bg-[#C8922A]' : 'bg-[#0B6E4F]'
                        }`}
                        style={{ width: `${dailyUsagePercent}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#526960] tabular-nums">
                      {dailyUsage.limitMinutes} min/day · Resets daily
                    </p>
                  </div>
                )}

                {lastDetectedLanguage && (
                  <p className="mt-2 text-xs text-[#526960]">
                    Detected language:{' '}
                    <span className="font-semibold text-[#0A2A22]">{lastDetectedLanguage}</span>
                  </p>
                )}

                <div className="mt-4">
                  <PWAInstallButton variant="card" />
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E5E3D7] rounded-3xl p-6 shadow-xs">
              <VoiceSettingsPanel
                voiceGender={voiceGender}
                onChangeVoiceGender={handleChangeVoiceGender}
                handsFreeEngine={handsFreeEngine}
                onChangeHandsFreeEngine={handleChangeHandsFreeEngine}
                autoSpeak={autoSpeak}
                onToggleAutoSpeak={handleToggleAutoSpeak}
                voiceEngine={voiceEngine}
                onChangeVoiceEngine={setVoiceEngine}
                voiceName={voiceName}
                onChangeVoiceName={handleChangeVoiceName}
                hasMessages={messages.length > 0}
                onClearChat={handleClearChat}
              />
            </div>

            <div className="bg-white border border-[#E5E3D7] rounded-3xl p-5 shadow-xs">
              <h2 className="text-sm font-bold text-[#0A2A22] px-1 mb-3">
                കുട്ടാപ്പിയോട് ചോദിച്ചു നോക്കൂ
              </h2>
              <div className="space-y-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt.id}
                    type="button"
                    disabled={Boolean(busyStage)}
                    onClick={() => handleQuickPrompt(prompt.message)}
                    className="w-full text-left px-3.5 py-2.5 rounded-2xl hover:bg-[#F3F8F4] active:scale-[0.99] transition-all disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F]"
                  >
                    <p className="text-sm font-semibold text-[#0A2A22] leading-snug">
                      {prompt.label}
                    </p>
                    <p className="text-xs text-[#526960] mt-0.5">{prompt.sublabel}</p>
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Conversation Surface */}
          <main className="flex-1 min-h-0 flex flex-col bg-[#FAF8F2] lg:bg-white lg:border lg:border-[#E5E3D7] lg:rounded-3xl lg:shadow-xs overflow-hidden">
            {errorBanner && (
              <div
                role="alert"
                className="shrink-0 mx-3 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-2xl bg-[#FDF3F2] border border-[#F2C9C5] text-[#7D2218] text-xs sm:text-sm flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-snug">{errorBanner}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="p-1 -m-1 text-[#7D2218] hover:text-[#4D140E] shrink-0"
                  aria-label="Dismiss error message"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {isDailyLimitReached && (
              <div
                role="status"
                aria-live="polite"
                className="shrink-0 mx-3 sm:mx-5 mt-3 p-4 rounded-2xl bg-[#FDF8EC] border border-[#E7CE93] text-[#5E3F07]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm sm:text-[15px] font-semibold leading-relaxed text-[#4F3405]">
                      {limitNotice || dailyUsage?.limitMessage || FREE_DAILY_LIMIT_MALAYALAM_MESSAGE}
                    </p>
                    <p className="mt-1 text-xs text-[#7D5B1A] tabular-nums">
                      Premium gives up to {monetizationConfig.premiumDailyVoiceLimit} min/day · From ₹
                      {monetizationConfig.monthlyPriceInr}/month (Test Mode)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('premium')}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Crown className="w-4 h-4 text-[#F3D17C]" aria-hidden="true" />
                    <span>Premium അംഗത്വം കാണുക</span>
                  </button>
                </div>
              </div>
            )}

            {/* Compact Voice Switcher visible during active conversations */}
            {messages.length > 0 && (
              <div className="shrink-0 px-3 sm:px-6 py-2 bg-[#F6F4EC] lg:bg-[#FAF9F4] border-b border-[#E7E4D8]">
                <div className="max-w-md mx-auto">
                  <VoiceGenderSelector
                    value={voiceGender}
                    onChange={handleChangeVoiceGender}
                    variant="compact"
                  />
                </div>
              </div>
            )}

            {/* Scrollable Home / Message Stream */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 py-3.5 sm:py-6">
              {messages.length === 0 ? (
                <div className="max-w-xl mx-auto flex flex-col items-center pb-4">
                  {/* Prominent Kerala Mascot Hero Showcase */}
                  <section
                    aria-label="KUTTAPPI AI Welcome"
                    className="w-full rounded-[28px] bg-gradient-to-b from-white via-[#FFFDF8] to-[#EFF8F2] border border-[#E4E1D2] shadow-sm overflow-hidden"
                  >
                    <div className="h-1.5 w-full kasavu-border-top" aria-hidden="true" />
                    <div className="px-5 pt-5 pb-6 sm:px-7 sm:pt-7 sm:pb-7 flex flex-col items-center text-center">
                      <KuttappiAvatar
                        size="hero"
                        isSpeaking={isKuttappiSpeaking}
                        float
                      />

                      <h1 className="mt-4 text-[26px] sm:text-[32px] font-extrabold tracking-tight text-[#0A2A22] leading-tight">
                        KUTTAPPI AI
                      </h1>
                      <p className="mt-1 text-base sm:text-lg font-bold text-[#0B6E4F]">
                        കുട്ടാപ്പി AI · മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി!
                      </p>
                      <p className="mt-1 text-xs sm:text-sm font-medium text-[#476058]">
                        നമസ്കാരം! എന്ത് സഹായമാണ് വേണ്ടത്? · The AI Friend of Malayalam
                      </p>
                      <p className="mt-1 text-[11px] sm:text-xs text-[#60766D]">
                        Created by Biju Joseph Thekkekkara
                      </p>

                      {/* Primary Hands-Free Voice Microphone Hub */}
                      <div className="mt-5 sm:mt-6 w-full flex flex-col items-center">
                        {isHandsFreeActive ? (
                          <>
                            <button
                              type="button"
                              onClick={toggleHandsFreeMute}
                              disabled={unifiedStatus === 'connecting'}
                              aria-label={
                                unifiedStatus === 'muted'
                                  ? 'Unmute microphone'
                                  : 'Mute microphone temporarily'
                              }
                              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full text-white inline-flex items-center justify-center shadow-lg ring-8 transition-all focus-visible:outline-2 focus-visible:outline-offset-4 ${
                                unifiedStatus === 'speaking'
                                  ? 'bg-[#C8922A] ring-[#C8922A]/20 focus-visible:outline-[#C8922A]'
                                  : unifiedStatus === 'muted'
                                    ? 'bg-[#526960] ring-[#526960]/15 focus-visible:outline-[#526960]'
                                    : unifiedStatus === 'processing' || unifiedStatus === 'connecting'
                                      ? 'bg-[#0B6E4F] ring-[#0B6E4F]/20 focus-visible:outline-[#0B6E4F]'
                                      : 'bg-[#15803D] ring-[#15803D]/20 focus-visible:outline-[#15803D]'
                              }`}
                            >
                              {unifiedStatus === 'connecting' || unifiedStatus === 'processing' ? (
                                <Loader2 className="w-10 h-10 animate-spin" aria-hidden="true" />
                              ) : unifiedStatus === 'speaking' ? (
                                <Volume2 className="w-11 h-11" aria-hidden="true" />
                              ) : unifiedStatus === 'muted' ? (
                                <MicOff className="w-10 h-10" aria-hidden="true" />
                              ) : (
                                <Mic className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true" />
                              )}
                            </button>

                            <div className="mt-4 flex items-center gap-2 text-center" role="status">
                              <span
                                className={`text-base sm:text-lg font-bold ${
                                  unifiedStatus === 'speaking'
                                    ? 'text-[#8B6111]'
                                    : unifiedStatus === 'muted'
                                      ? 'text-[#42544B]'
                                      : 'text-[#0B6E4F]'
                                }`}
                              >
                                {unifiedStatus === 'connecting'
                                  ? 'കണക്റ്റ് ചെയ്യുന്നു'
                                  : unifiedStatus === 'listening'
                                    ? 'കേൾക്കുന്നു'
                                    : unifiedStatus === 'processing'
                                      ? 'ആലോചിക്കുന്നു...'
                                      : unifiedStatus === 'speaking'
                                        ? 'കുട്ടാപ്പി സംസാരിക്കുന്നു'
                                        : 'മ്യൂട്ട്'}
                              </span>
                              <span aria-hidden="true" className="text-[#6B7E74]">
                                ·
                              </span>
                              <span className="text-sm font-medium text-[#476058]">
                                {unifiedStatus === 'connecting'
                                  ? 'Connecting'
                                  : unifiedStatus === 'listening'
                                    ? 'Listening'
                                    : unifiedStatus === 'processing'
                                      ? 'Processing'
                                      : unifiedStatus === 'speaking'
                                        ? 'Speaking'
                                        : 'Muted'}
                              </span>
                            </div>

                            {unifiedStatus === 'listening' && (
                              <div className="mt-2.5 flex items-center gap-1.5 h-6" aria-hidden="true">
                                {[0.55, 0.85, 1, 0.8, 0.55].map((mult, idx) => (
                                  <span
                                    key={idx}
                                    className="w-1.5 h-6 rounded-full bg-[#15803D] transition-transform duration-75"
                                    style={{
                                      transform: `scaleY(${Math.max(
                                        0.22,
                                        Math.min(1, activeAudioLevel * mult)
                                      )})`,
                                    }}
                                  />
                                ))}
                              </div>
                            )}

                            {unifiedStatus === 'speaking' && (
                              <div className="mt-2.5 flex items-center gap-1.5 h-6" aria-hidden="true">
                                <span className="w-1.5 h-6 rounded-full bg-[#C8922A] animate-voice-wave" />
                                <span
                                  className="w-1.5 h-6 rounded-full bg-[#C8922A] animate-voice-wave"
                                  style={{ animationDelay: '0.16s' }}
                                />
                                <span
                                  className="w-1.5 h-6 rounded-full bg-[#C8922A] animate-voice-wave"
                                  style={{ animationDelay: '0.32s' }}
                                />
                              </div>
                            )}

                            <p className="mt-2 text-xs text-[#526960] text-center">
                              {unifiedStatus === 'muted'
                                ? 'Microphone paused for privacy'
                                : 'Hands-free active · സ്വാഭാവികമായി സംസാരിക്കാം'}
                            </p>

                            <div className="mt-3.5 flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={toggleHandsFreeMute}
                                disabled={unifiedStatus === 'connecting'}
                                className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                                  unifiedStatus === 'muted'
                                    ? 'bg-[#0B6E4F] text-white hover:bg-[#09593F]'
                                    : 'bg-white border border-[#DCE4D9] text-[#0A2A22] hover:bg-[#F3F7F2]'
                                }`}
                              >
                                {unifiedStatus === 'muted' ? (
                                  <>
                                    <Mic className="w-4 h-4" aria-hidden="true" />
                                    <span>Unmute</span>
                                  </>
                                ) : (
                                  <>
                                    <MicOff className="w-4 h-4" aria-hidden="true" />
                                    <span>Mute</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={stopHandsFree}
                                className="min-h-[44px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                              >
                                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                <span>Stop Listening</span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={Boolean(busyStage) || isDailyLimitReached}
                              onClick={startHandsFree}
                              aria-label="സംസാരിക്കാൻ ടാപ്പ് ചെയ്യൂ — Tap to Talk to KUTTAPPI"
                              className="w-[88px] h-[88px] sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-[#15803D] to-[#0B6E4F] hover:from-[#166534] hover:to-[#085A40] active:scale-[0.95] disabled:from-[#95BBA6] disabled:to-[#84AF98] text-white inline-flex items-center justify-center shadow-lg shadow-[#0B6E4F]/25 ring-[7px] ring-[#0B6E4F]/12 transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B6E4F]"
                            >
                              {busyStage ? (
                                <Loader2 className="w-9 h-9 animate-spin" aria-hidden="true" />
                              ) : (
                                <Mic className="w-10 h-10 sm:w-11 sm:h-11" aria-hidden="true" />
                              )}
                            </button>

                            <p className="mt-3.5 text-base sm:text-lg font-bold text-[#0A2A22] text-center">
                              {isDailyLimitReached
                                ? dailyUsage?.plan === 'premium'
                                  ? 'ഇന്നത്തെ Premium സമയം കഴിഞ്ഞു'
                                  : 'ഇന്നത്തെ സൗജന്യ സമയം കഴിഞ്ഞു'
                                : busyStage
                                  ? busyLabel
                                  : 'സംസാരിക്കാൻ ടാപ്പ് ചെയ്യൂ'}
                            </p>
                            <p className="mt-0.5 text-xs sm:text-sm font-semibold text-[#0B6E4F] text-center">
                              {isDailyLimitReached
                                ? dailyUsage?.plan === 'premium'
                                  ? 'നാളെ വീണ്ടും കുട്ടാപ്പിയോട് സംസാരിക്കാം'
                                  : 'നാളെ വീണ്ടും 10 മിനിറ്റ് സൗജന്യമായി ഉപയോഗിക്കാം'
                                : 'Tap to Talk to KUTTAPPI · Hands-free voice'}
                            </p>
                            {dailyUsage && !isDailyLimitReached && (
                              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#526960] tabular-nums">
                                <Clock className="w-3.5 h-3.5 text-[#C8922A]" aria-hidden="true" />
                                <span>
                                  {dailyUsage.plan === 'premium' ? 'Premium' : 'Free'}:{' '}
                                  {formatRemainingDuration(dailyUsage.remainingSeconds)} left today ·
                                  Resets daily
                                </span>
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* Main-Screen Voice Selection: Female Voice / Male Voice */}
                  <div className="mt-4 w-full flex flex-col items-center">
                    <VoiceGenderSelector
                      value={voiceGender}
                      onChange={handleChangeVoiceGender}
                      variant="card"
                    />
                  </div>

                  {/* Malayalam-First Quick Starters */}
                  <section aria-label="Quick prompts" className="mt-5 w-full">
                    <div className="flex items-center justify-between px-1 mb-2">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[#526960]">
                        കുട്ടാപ്പിയോട് ചോദിച്ചു നോക്കൂ · Try Asking
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {QUICK_PROMPTS.map((prompt) => (
                        <button
                          key={prompt.id}
                          type="button"
                          disabled={Boolean(busyStage) || isDailyLimitReached}
                          onClick={() => handleQuickPrompt(prompt.message)}
                          className="min-h-[62px] text-left bg-white hover:bg-[#F3FAF5] active:scale-[0.99] border border-[#E5E3D7] hover:border-[#B9D8C7] rounded-2xl px-4 py-3 shadow-2xs transition-all disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F]"
                        >
                          <p className="text-[15px] font-bold text-[#0A2A22] leading-snug">
                            {prompt.label}
                          </p>
                          <p className="text-xs text-[#526960] mt-0.5">{prompt.sublabel}</p>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* KUTTAPPI Kerala Life Services & Plans */}
                  <section aria-label="KUTTAPPI Services" className="mt-5 w-full">
                    <div className="flex items-center justify-between px-1 mb-2">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-[#526960]">
                        കുട്ടാപ്പി സേവനങ്ങൾ · Essential Services
                      </h2>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveView('kerala')}
                        className="col-span-2 min-h-[80px] text-left bg-gradient-to-r from-[#EEF8F2] via-[#FFFDF7] to-[#FEF8E7] hover:from-[#E4F4EA] hover:to-[#FCF1D2] active:scale-[0.99] border border-[#BBD9C6] rounded-2xl px-4 py-3.5 flex items-start gap-3.5 shadow-2xs transition-all"
                      >
                        <span className="w-11 h-11 rounded-xl bg-[#0B6E4F] text-[#F7DF99] flex items-center justify-center shrink-0">
                          <MapPin className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-extrabold text-[#0A2A22] leading-tight">
                            കേരള സമ്പൂർണ്ണ വിജ്ഞാനകോശം · Kerala Complete Knowledge
                          </p>
                          <p className="mt-1 text-xs text-[#3C564C] leading-snug">
                            All 14 districts, villages &amp; panchayats · 18 categories · live weather, tourism, rivers, shrines, Kudumbashree &amp; portals
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('medical')}
                        className="col-span-2 sm:col-span-1 min-h-[76px] text-left bg-white hover:bg-[#FEF6F6] active:scale-[0.99] border border-[#F1D0D0] rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-2xs transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
                          <Hospital className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#991B1B] leading-tight">
                            ആശുപത്രികൾ · Hospitals
                          </p>
                          <p className="mt-1 text-xs text-[#476058] leading-snug">
                            24/7 emergency care, specialists &amp; live directions
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('government')}
                        className="col-span-2 sm:col-span-1 min-h-[76px] text-left bg-white hover:bg-[#F2F7FC] active:scale-[0.99] border border-[#CDE0F0] rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-2xs transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl bg-[#EAF3FB] text-[#0B3A63] flex items-center justify-center shrink-0">
                          <Landmark className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#0B3A63] leading-tight">
                            സർക്കാർ സേവനങ്ങൾ · Gov
                          </p>
                          <p className="mt-1 text-xs text-[#476058] leading-snug">
                            Police, Village, Panchayat, RTO, Courts &amp; portals
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('travel')}
                        className="col-span-2 sm:col-span-1 min-h-[76px] text-left bg-white hover:bg-[#EFF9F3] active:scale-[0.99] border border-[#C3E0CE] rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-2xs transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl bg-[#E7F6EC] text-[#0B6E4F] flex items-center justify-center shrink-0">
                          <Compass className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#0B6E4F] leading-tight">
                            യാത്രാ സഹായി · Travel
                          </p>
                          <p className="mt-1 text-xs text-[#476058] leading-snug">
                            Trains, KSRTC, flights, traffic, tolls &amp; fuel/EV
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('utilities')}
                        className="col-span-2 sm:col-span-1 min-h-[76px] text-left bg-white hover:bg-[#FFFBF0] active:scale-[0.99] border border-[#E9D5A1] rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-2xs transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl bg-[#FFF5DA] text-[#B47B14] flex items-center justify-center shrink-0">
                          <Zap className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#8E5D0A] leading-tight">
                            ജലവും വൈദ്യുതിയും · Water &amp; Power
                          </p>
                          <p className="mt-1 text-xs text-[#476058] leading-snug">
                            KWA water, KSEB bills, outages, solar &amp; 1912/1916
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('agriculture')}
                        className="col-span-2 sm:col-span-1 min-h-[76px] text-left bg-white hover:bg-[#F0FAF2] active:scale-[0.99] border border-[#BEDEC6] rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-2xs transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl bg-[#E6F6EA] text-[#15803D] flex items-center justify-center shrink-0">
                          <Sprout className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#14532D] leading-tight">
                            കൃഷി സഹായി · Agriculture
                          </p>
                          <p className="mt-1 text-xs text-[#476058] leading-snug">
                            Crops, soil, organic/IPM, dairy, schemes &amp; Krishi Bhavan
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('education')}
                        className="col-span-2 sm:col-span-1 min-h-[76px] text-left bg-white hover:bg-[#F1F6FD] active:scale-[0.99] border border-[#C6DAF2] rounded-2xl px-4 py-3.5 flex items-start gap-3 shadow-2xs transition-all"
                      >
                        <span className="w-10 h-10 rounded-xl bg-[#E9F1FC] text-[#1D4ED8] flex items-center justify-center shrink-0">
                          <GraduationCap className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#1E3A8A] leading-tight">
                            വിദ്യാഭ്യാസ സഹായി · Education
                          </p>
                          <p className="mt-1 text-xs text-[#476058] leading-snug">
                            Study tutor, quizzes, AI, exams, scholarships &amp; colleges
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('premium')}
                        className="min-h-[68px] text-left bg-gradient-to-br from-[#0A4F3A] to-[#073628] hover:from-[#0C5E45] hover:to-[#084130] active:scale-[0.99] text-white rounded-2xl px-4 py-3.5 border border-[#C8922A]/40 shadow-xs transition-all"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#F3D17C]">
                          <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Premium · പ്രീമിയം</span>
                        </div>
                        <p className="mt-1 text-xs text-[#D6EDE2] tabular-nums">
                          From ₹{monetizationConfig.monthlyPriceInr}/mo · Test Mode
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveView('referrals')}
                        className="min-h-[68px] text-left bg-white hover:bg-[#FDF9EE] active:scale-[0.99] border border-[#E7D8B4] rounded-2xl px-4 py-3.5 shadow-2xs transition-all"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#9A6A12]">
                          <Gift className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Refer &amp; Earn</span>
                        </div>
                        <p className="mt-1 text-xs text-[#476058]">
                          {userAccount?.referralCode
                            ? `Code: ${userAccount.referralCode}`
                            : 'Invite via WhatsApp'}
                        </p>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setActiveView('admin')}
                          className="col-span-2 min-h-[48px] bg-white hover:bg-[#F3F8F5] border border-[#C9DBD1] rounded-2xl px-4 py-2.5 text-left flex items-center justify-between gap-2 transition-colors"
                        >
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0A2A22]">
                            <Shield className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                            <span>Open Admin Dashboard</span>
                          </span>
                          <span className="text-xs text-[#526960]">Pricing · Referrals · Payouts</span>
                        </button>
                      )}
                    </div>
                  </section>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-5 pb-2">
                  {messages.map((message) => (
                    <MessageBubble
                      key={message.id}
                      message={message}
                      isSpeaking={speakingMessageId === message.id}
                      isLoadingAudio={loadingAudioMessageId === message.id}
                      needsTapToPlay={blockedAudioMessageId === message.id}
                      onPlayAudio={(msg) => {
                        unlockMobileAudio();
                        void playMessageAudio(msg);
                      }}
                      onStopAudio={stopPlayback}
                      onEnableLocation={(retryPrompt) => requestUserLocation(retryPrompt)}
                    />
                  ))}

                  {busyStage && (
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <KuttappiAvatar size="sm" className="mt-0.5" />
                      <div className="rounded-2xl rounded-tl-md bg-white border border-[#E5E3D7] px-4 py-3 text-sm text-[#476058] inline-flex items-center gap-3 shadow-2xs">
                        <span>{busyLabel}</span>
                        <span className="inline-flex items-end gap-1 h-3.5" aria-hidden="true">
                          <span className="w-1 h-3.5 rounded-full bg-[#0B6E4F] animate-voice-wave" />
                          <span
                            className="w-1 h-3.5 rounded-full bg-[#C8922A] animate-voice-wave"
                            style={{ animationDelay: '0.18s' }}
                          />
                          <span
                            className="w-1 h-3.5 rounded-full bg-[#0B6E4F] animate-voice-wave"
                            style={{ animationDelay: '0.36s' }}
                          />
                        </span>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Thumb-Zone Hands-Free Status + Text Composer */}
            <VoiceComposer
              handsFreeStatus={unifiedStatus}
              isBusy={Boolean(busyStage)}
              busyLabel={busyLabel}
              audioLevel={activeAudioLevel}
              isLimitReached={isDailyLimitReached}
              monthlyPriceInr={monetizationConfig.monthlyPriceInr}
              hasLocation={Boolean(userLocation)}
              isLocating={isLocating}
              onStartHandsFree={startHandsFree}
              onToggleMute={toggleHandsFreeMute}
              onStopHandsFree={stopHandsFree}
              onSendText={(txt) => void sendMessageToKuttappi(txt, 'text', false)}
              onUserInteraction={unlockMobileAudio}
              onToggleLocation={handleToggleLocation}
              onOpenPremium={() => setActiveView('premium')}
            />
          </main>
        </div>
      )}

      {/* Android-Grade Mobile Bottom Navigation Bar on Service Views */}
      {activeView !== 'voice' && (
        <nav
          aria-label="Mobile quick navigation"
          className="md:hidden shrink-0 bg-white/95 backdrop-blur-md border-t border-[#E5E3D7] px-2 pt-1 pb-safe z-30"
        >
          <div className="grid grid-cols-5 gap-1">
            <button
              type="button"
              onClick={() => setActiveView('voice')}
              className="min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#476058] hover:bg-[#F3F8F4] transition-colors"
            >
              <Mic className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
              <span>കുട്ടാപ്പി</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('medical')}
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                activeView === 'medical'
                  ? 'bg-[#FEF2F2] text-[#B91C1C]'
                  : 'text-[#476058] hover:bg-[#F3F8F4]'
              }`}
            >
              <Hospital className="w-4 h-4" aria-hidden="true" />
              <span>Hospitals</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('government')}
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                activeView === 'government'
                  ? 'bg-[#EAF3FB] text-[#0B3A63]'
                  : 'text-[#476058] hover:bg-[#F3F8F4]'
              }`}
            >
              <Landmark className="w-4 h-4" aria-hidden="true" />
              <span>Gov</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('travel')}
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                activeView === 'travel'
                  ? 'bg-[#E7F6EC] text-[#0B6E4F]'
                  : 'text-[#476058] hover:bg-[#F3F8F4]'
              }`}
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Travel</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsSheetOpen(true)}
              className="min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#476058] hover:bg-[#F3F8F4] transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Bottom Sheet for Navigation, Account & Voice Settings */}
      {isSettingsSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-xs"
          onClick={() => setIsSettingsSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="KUTTAPPI menu and voice settings"
        >
          <div
            className="w-full max-w-lg bg-[#FFFDF8] rounded-t-[28px] px-5 pt-2 pb-safe shadow-2xl border-t border-[#E5E3D7]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-[#D4D8CD] rounded-full mx-auto my-2" aria-hidden="true" />
            <div className="flex items-center justify-between pb-4 border-b border-[#EAE7DB]">
              <div className="flex items-center gap-2.5">
                <KuttappiAvatar size="sm" isSpeaking={isKuttappiSpeaking} />
                <div>
                  <h2 className="text-base font-extrabold text-[#0A2A22]">KUTTAPPI AI Menu</h2>
                  <p className="text-xs font-semibold text-[#0B6E4F]">
                    മലയാളത്തിന്റെ സ്വന്തം കുട്ടാപ്പി!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsSheetOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl text-[#476058] hover:bg-[#EEF2EB] inline-flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="py-4 max-h-[75dvh] overflow-y-auto space-y-5">
              {/* Mobile Quick Navigation: Talk, Hospitals, Gov, Travel, Premium, Refer & Earn, Admin, Account */}
              <div className="space-y-2 pb-4 border-b border-[#EAE7DB]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('voice');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#E9F6EE] border border-[#BBDDC8] text-[#0B6E4F] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>കുട്ടാപ്പിയോട് സംസാരിക്കൂ · Voice Home</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('kerala');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B6E4F] text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <MapPin className="w-4 h-4 text-[#F3D17C]" aria-hidden="true" />
                  <span>കേരള വിജ്ഞാനകോശം · Kerala 14 Districts (18 Categories)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('medical');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Hospital className="w-4 h-4" aria-hidden="true" />
                  <span>ആശുപത്രികൾ · Hospitals &amp; Medical Services</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('government');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#EAF3FB] border border-[#C6DAEE] text-[#0B3A63] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Landmark className="w-4 h-4" aria-hidden="true" />
                  <span>സർക്കാർ സേവനങ്ങൾ · Government &amp; Legal</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('travel');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#EEF8F1] border border-[#BFDDC9] text-[#0B6E4F] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>യാത്രാ സഹായി · Travel &amp; Transportation</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('utilities');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFFBF0] border border-[#E9D5A1] text-[#8E5D0A] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  <span>ജലവും വൈദ്യുതിയും · Water &amp; Electricity (KWA / KSEB)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('agriculture');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#EEF9F1] border border-[#BBDCC4] text-[#14532D] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Sprout className="w-4 h-4" aria-hidden="true" />
                  <span>കൃഷി സഹായി · Agriculture &amp; Farming (Krishi Bhavan)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('education');
                    setIsSettingsSheetOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#EEF4FB] border border-[#C6DAF2] text-[#1E3A8A] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <GraduationCap className="w-4 h-4" aria-hidden="true" />
                  <span>വിദ്യാഭ്യാസ സഹായി · Education, Study &amp; Careers</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('premium');
                      setIsSettingsSheetOpen(false);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#0A4F3A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Crown className="w-4 h-4 text-[#F3D17C]" aria-hidden="true" />
                    <span>Premium Plans</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('referrals');
                      setIsSettingsSheetOpen(false);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#FDF8EC] border border-[#E7D8B4] text-[#9A6A12] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Gift className="w-4 h-4" aria-hidden="true" />
                    <span>Refer &amp; Earn</span>
                  </button>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('admin');
                      setIsSettingsSheetOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F3F8F5] border border-[#C9DBD1] text-[#0A2A22] text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                    <span>Admin Dashboard</span>
                  </button>
                )}

                {firebaseUser ? (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs text-[#476058]">
                    <span className="truncate">
                      Signed in as <strong>{firebaseUser.email}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="min-h-[36px] px-3 rounded-lg bg-[#F1F4EC] text-[#0A2A22] font-semibold shrink-0"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-white border border-[#DCE4D9] text-[#0A2A22] text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                    <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                )}
              </div>

              <VoiceSettingsPanel
                voiceGender={voiceGender}
                onChangeVoiceGender={handleChangeVoiceGender}
                handsFreeEngine={handsFreeEngine}
                onChangeHandsFreeEngine={handleChangeHandsFreeEngine}
                autoSpeak={autoSpeak}
                onToggleAutoSpeak={handleToggleAutoSpeak}
                voiceEngine={voiceEngine}
                onChangeVoiceEngine={setVoiceEngine}
                voiceName={voiceName}
                onChangeVoiceName={handleChangeVoiceName}
                hasMessages={messages.length > 0}
                onClearChat={handleClearChat}
                onDone={() => setIsSettingsSheetOpen(false)}
              />
              <div className="pt-4 border-t border-[#EAE7DB]">
                <PWAInstallButton variant="card" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

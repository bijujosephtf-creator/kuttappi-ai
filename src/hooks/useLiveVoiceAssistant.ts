import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  HandsFreeStatus,
  KuttappiVoiceName,
  LiveCoords,
  LiveWeatherSnapshot,
  PlaceCitation,
  WebSourceCitation,
} from '../types';
import {
  FREE_DAILY_LIMIT_MALAYALAM_MESSAGE,
  type DailyUsageStatus,
} from '../types/monetization';
import { downsampleTo16kPcmBase64, pcm24kBase64ToFloat32 } from '../utils/audio';

export interface LiveVoiceMetadata {
  weather?: LiveWeatherSnapshot | null;
  places?: PlaceCitation[];
  sources?: WebSourceCitation[];
  needsLocationPermission?: boolean;
}

interface UseLiveVoiceAssistantOptions {
  voiceName: KuttappiVoiceName;
  location?: LiveCoords | null;
  getAuthToken?: () => Promise<string | null>;
  onUserTranscriptChunk: (text: string, finished: boolean) => void;
  onAssistantTranscriptChunk: (text: string, finished: boolean) => void;
  onMetadata?: (meta: LiveVoiceMetadata) => void;
  onTurnComplete: () => void;
  onUsageUpdate?: (usage: DailyUsageStatus) => void;
  onLimitReached?: (message: string, usage?: DailyUsageStatus) => void;
  onError: (message: string) => void;
  onFallbackNeeded: (reason: string) => void;
  onBeforeStart?: () => void;
}

export function useLiveVoiceAssistant({
  voiceName,
  location,
  getAuthToken,
  onUserTranscriptChunk,
  onAssistantTranscriptChunk,
  onMetadata,
  onTurnComplete,
  onUsageUpdate,
  onLimitReached,
  onError,
  onFallbackNeeded,
  onBeforeStart,
}: UseLiveVoiceAssistantOptions) {
  const [status, setStatus] = useState<HandsFreeStatus>('idle');
  const [audioLevel, setAudioLevel] = useState(0.2);

  const statusRef = useRef<HandsFreeStatus>('idle');
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const muteGainRef = useRef<GainNode | null>(null);

  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const turnCompletePendingRef = useRef(false);
  const isMutedRef = useRef(false);
  const wasReadyRef = useRef(false);
  const intentionalCloseRef = useRef(false);

  // Local client-side VAD markers solely to give instant "Processing" feedback during brief pauses
  const userSpokeRecentlyRef = useRef(false);
  const silenceFramesRef = useRef(0);
  const processingTimeoutRef = useRef<number | null>(null);

  // Keep latest callbacks in refs to avoid stale closures inside onaudioprocess / ws.onmessage
  const callbacksRef = useRef({
    location,
    getAuthToken,
    onUserTranscriptChunk,
    onAssistantTranscriptChunk,
    onMetadata,
    onTurnComplete,
    onUsageUpdate,
    onLimitReached,
    onError,
    onFallbackNeeded,
    onBeforeStart,
  });
  callbacksRef.current = {
    location,
    getAuthToken,
    onUserTranscriptChunk,
    onAssistantTranscriptChunk,
    onMetadata,
    onTurnComplete,
    onUsageUpdate,
    onLimitReached,
    onError,
    onFallbackNeeded,
    onBeforeStart,
  };

  const updateStatus = useCallback((next: HandsFreeStatus) => {
    if (processingTimeoutRef.current !== null) {
      window.clearTimeout(processingTimeoutRef.current);
      processingTimeoutRef.current = null;
    }
    statusRef.current = next;
    setStatus(next);
    if (next === 'processing') {
      // Safety net so live voice never gets stuck on Processing if a turn stalls
      processingTimeoutRef.current = window.setTimeout(() => {
        processingTimeoutRef.current = null;
        if (statusRef.current === 'processing') {
          statusRef.current = isMutedRef.current ? 'muted' : 'listening';
          setStatus(statusRef.current);
        }
      }, 14000);
    }
  }, []);

  const stopScheduledPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((node) => {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    turnCompletePendingRef.current = false;
  }, []);

  const teardownAll = useCallback(
    (intentional = true) => {
      intentionalCloseRef.current = intentional;
      stopScheduledPlayback();

      if (processorRef.current) {
        try {
          processorRef.current.onaudioprocess = null;
          processorRef.current.disconnect();
        } catch {
          // Ignore disconnect errors
        }
        processorRef.current = null;
      }

      if (sourceRef.current) {
        try {
          sourceRef.current.disconnect();
        } catch {
          // Ignore
        }
        sourceRef.current = null;
      }

      if (muteGainRef.current) {
        try {
          muteGainRef.current.disconnect();
        } catch {
          // Ignore
        }
        muteGainRef.current = null;
      }

      if (inputCtxRef.current) {
        inputCtxRef.current.close().catch(() => {});
        inputCtxRef.current = null;
      }

      if (outputCtxRef.current) {
        outputCtxRef.current.close().catch(() => {});
        outputCtxRef.current = null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      if (wsRef.current) {
        try {
          wsRef.current.onopen = null;
          wsRef.current.onmessage = null;
          wsRef.current.onerror = null;
          wsRef.current.onclose = null;
          if (
            wsRef.current.readyState === WebSocket.OPEN ||
            wsRef.current.readyState === WebSocket.CONNECTING
          ) {
            wsRef.current.close();
          }
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }

      isMutedRef.current = false;
      wasReadyRef.current = false;
      userSpokeRecentlyRef.current = false;
      silenceFramesRef.current = 0;
      setAudioLevel(0.2);
      updateStatus('idle');
    },
    [stopScheduledPlayback, updateStatus]
  );

  useEffect(() => {
    return () => {
      teardownAll(true);
    };
  }, [teardownAll]);

  const schedulePcmChunk = useCallback(
    (base64Pcm: string) => {
      const outputCtx = outputCtxRef.current;
      if (!outputCtx) return;
      if (outputCtx.state === 'suspended') {
        outputCtx.resume().catch(() => {});
      }

      const float32 = pcm24kBase64ToFloat32(base64Pcm);
      if (float32.length === 0) return;

      const audioBuffer = outputCtx.createBuffer(1, float32.length, 24000);
      audioBuffer.getChannelData(0).set(float32);

      const node = outputCtx.createBufferSource();
      node.buffer = audioBuffer;
      node.connect(outputCtx.destination);

      const now = outputCtx.currentTime;
      const startTime = Math.max(now + 0.025, nextStartTimeRef.current);
      nextStartTimeRef.current = startTime + audioBuffer.duration;

      activeSourcesRef.current.add(node);
      if (statusRef.current !== 'speaking') {
        updateStatus('speaking');
      }

      node.onended = () => {
        activeSourcesRef.current.delete(node);
        if (activeSourcesRef.current.size === 0 && turnCompletePendingRef.current) {
          turnCompletePendingRef.current = false;
          nextStartTimeRef.current = 0;
          userSpokeRecentlyRef.current = false;
          silenceFramesRef.current = 0;
          callbacksRef.current.onTurnComplete();
          // Automatically resume continuous listening after KUTTAPPI finishes speaking
          if (statusRef.current !== 'idle') {
            updateStatus(isMutedRef.current ? 'muted' : 'listening');
          }
        }
      };

      node.start(startTime);
    },
    [updateStatus]
  );

  const startSession = useCallback(async (overrideVoiceName?: KuttappiVoiceName) => {
    if (statusRef.current !== 'idle') return;
    callbacksRef.current.onBeforeStart?.();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      callbacksRef.current.onError(
        'Microphone access is not available in this browser. You can type your message below.'
      );
      return;
    }

    intentionalCloseRef.current = false;
    wasReadyRef.current = false;
    isMutedRef.current = false;
    updateStatus('connecting');

    // Create & unlock 24kHz playback AudioContext synchronously inside user gesture for Android
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) {
      teardownAll(true);
      callbacksRef.current.onFallbackNeeded('AudioContext not available');
      return;
    }

    let outputCtx: AudioContext;
    try {
      outputCtx = new AudioCtx({ sampleRate: 24000 });
    } catch {
      outputCtx = new AudioCtx();
    }
    outputCtxRef.current = outputCtx;
    outputCtx.resume().catch(() => {});

    // Request microphone permission
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      teardownAll(true);
      const errorName = (err as { name?: string })?.name;
      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        callbacksRef.current.onError(
          'Microphone permission was denied. Please allow microphone access to talk hands-free with KUTTAPPI.'
        );
      } else {
        callbacksRef.current.onError(
          'Could not access your microphone right now. Please try again or type below.'
        );
      }
      return;
    }

    streamRef.current = stream;

    let inputCtx: AudioContext;
    try {
      inputCtx = new AudioCtx({ sampleRate: 16000 });
    } catch {
      inputCtx = new AudioCtx();
    }
    inputCtxRef.current = inputCtx;
    inputCtx.resume().catch(() => {});

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const targetVoice = overrideVoiceName ?? voiceName;
    let tokenParam = '';
    try {
      const idToken = await callbacksRef.current.getAuthToken?.();
      if (idToken) {
        tokenParam = `&token=${encodeURIComponent(idToken)}`;
      }
    } catch {
      // Fall back to device-cookie / IP tracking if ID token is unavailable
    }
    const currentLocation = callbacksRef.current.location;
    const locationParam = currentLocation
      ? `&lat=${encodeURIComponent(currentLocation.lat.toFixed(5))}&lng=${encodeURIComponent(
          currentLocation.lng.toFixed(5)
        )}`
      : '';
    const wsUrl = `${protocol}//${window.location.host}/api/live?voice=${encodeURIComponent(
      targetVoice
    )}${locationParam}${tokenParam}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    const connectionTimeout = window.setTimeout(() => {
      if (!wasReadyRef.current && wsRef.current === ws) {
        teardownAll(false);
        callbacksRef.current.onFallbackNeeded('Live voice connection timed out');
      }
    }, 9000);

    ws.onopen = () => {
      if (inputCtx.state === 'suspended') {
        inputCtx.resume().catch(() => {});
      }
      if (outputCtx.state === 'suspended') {
        outputCtx.resume().catch(() => {});
      }
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      // Zero-gain node keeps ScriptProcessor ticking on Android Chrome without echoing mic to speaker
      const zeroGain = inputCtx.createGain();
      zeroGain.gain.value = 0;

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(inputCtx.destination);

      sourceRef.current = source;
      processorRef.current = processor;
      muteGainRef.current = zeroGain;

      processor.onaudioprocess = (event) => {
        if (
          ws.readyState !== WebSocket.OPEN ||
          isMutedRef.current ||
          !wasReadyRef.current
        ) {
          setAudioLevel(0.18);
          return;
        }

        const channelData = event.inputBuffer.getChannelData(0);

        // Compute RMS level for live visual meter & responsive Processing indicator
        let sum = 0;
        for (let i = 0; i < channelData.length; i += 1) {
          sum += channelData[i] * channelData[i];
        }
        const rms = Math.sqrt(sum / channelData.length);
        const visualLevel = Math.min(1, Math.max(0.2, rms * 6.5));
        setAudioLevel(visualLevel);

        if (statusRef.current === 'listening') {
          if (rms > 0.025) {
            userSpokeRecentlyRef.current = true;
            silenceFramesRef.current = 0;
          } else if (userSpokeRecentlyRef.current) {
            silenceFramesRef.current += 1;
            // After ~1.1s of silence following speech, show Processing while Gemini responds
            if (silenceFramesRef.current > 5) {
              userSpokeRecentlyRef.current = false;
              silenceFramesRef.current = 0;
              updateStatus('processing');
            }
          }
        }

        const pcmBase64 = downsampleTo16kPcmBase64(channelData, inputCtx.sampleRate);
        ws.send(JSON.stringify({ type: 'audio', data: pcmBase64 }));
      };
    };

    ws.onmessage = (event) => {
      let msg: {
        type?: string;
        data?: string;
        text?: string;
        finished?: boolean;
        message?: string;
        usage?: DailyUsageStatus;
        weather?: LiveWeatherSnapshot | null;
        places?: PlaceCitation[];
        sources?: WebSourceCitation[];
        needsLocationPermission?: boolean;
      };
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'usage' && msg.usage) {
        callbacksRef.current.onUsageUpdate?.(msg.usage);
        return;
      }

      if (msg.type === 'limit_reached') {
        window.clearTimeout(connectionTimeout);
        teardownAll(true);
        if (msg.usage) {
          callbacksRef.current.onUsageUpdate?.(msg.usage);
        }
        callbacksRef.current.onLimitReached?.(
          msg.message || msg.usage?.limitMessage || FREE_DAILY_LIMIT_MALAYALAM_MESSAGE,
          msg.usage
        );
        return;
      }

      if (msg.type === 'ready') {
        window.clearTimeout(connectionTimeout);
        wasReadyRef.current = true;
        if (msg.usage) {
          callbacksRef.current.onUsageUpdate?.(msg.usage);
        }
        updateStatus(isMutedRef.current ? 'muted' : 'listening');
        return;
      }

      if (msg.type === 'liveMetadata') {
        callbacksRef.current.onMetadata?.({
          weather: msg.weather,
          places: msg.places,
          sources: msg.sources,
          needsLocationPermission: msg.needsLocationPermission,
        });
        return;
      }

      if (msg.type === 'inputTranscript' && msg.text) {
        callbacksRef.current.onUserTranscriptChunk(msg.text, Boolean(msg.finished));
        if (msg.finished && statusRef.current === 'listening') {
          updateStatus('processing');
        }
        return;
      }

      if (msg.type === 'outputTranscript' && msg.text) {
        callbacksRef.current.onAssistantTranscriptChunk(msg.text, Boolean(msg.finished));
        return;
      }

      if (msg.type === 'audio' && msg.data) {
        schedulePcmChunk(msg.data);
        return;
      }

      if (msg.type === 'interrupted') {
        stopScheduledPlayback();
        userSpokeRecentlyRef.current = false;
        silenceFramesRef.current = 0;
        callbacksRef.current.onTurnComplete();
        updateStatus(isMutedRef.current ? 'muted' : 'listening');
        return;
      }

      if (msg.type === 'turnComplete') {
        if (activeSourcesRef.current.size === 0) {
          turnCompletePendingRef.current = false;
          userSpokeRecentlyRef.current = false;
          silenceFramesRef.current = 0;
          callbacksRef.current.onTurnComplete();
          if (statusRef.current !== 'idle') {
            updateStatus(isMutedRef.current ? 'muted' : 'listening');
          }
        } else {
          turnCompletePendingRef.current = true;
        }
        return;
      }

      if (msg.type === 'error') {
        window.clearTimeout(connectionTimeout);
        const message = msg.message || 'Live voice session encountered an issue.';
        if (!wasReadyRef.current) {
          teardownAll(false);
          callbacksRef.current.onFallbackNeeded(message);
        } else {
          teardownAll(true);
          callbacksRef.current.onError(message);
        }
      }
    };

    ws.onerror = () => {
      window.clearTimeout(connectionTimeout);
      if (!intentionalCloseRef.current && !wasReadyRef.current) {
        teardownAll(false);
        callbacksRef.current.onFallbackNeeded('WebSocket connection unavailable');
      }
    };

    ws.onclose = () => {
      window.clearTimeout(connectionTimeout);
      if (!intentionalCloseRef.current) {
        if (!wasReadyRef.current) {
          teardownAll(false);
          callbacksRef.current.onFallbackNeeded('Live voice closed before starting');
        } else {
          teardownAll(true);
        }
      }
    };
  }, [schedulePcmChunk, stopScheduledPlayback, teardownAll, updateStatus, voiceName]);

  const toggleMute = useCallback(() => {
    if (statusRef.current === 'idle' || statusRef.current === 'connecting') return;
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;

    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }

    if (nextMuted) {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'audioStreamEnd' }));
      }
      userSpokeRecentlyRef.current = false;
      silenceFramesRef.current = 0;
      setAudioLevel(0.18);
      if (statusRef.current !== 'speaking') {
        updateStatus('muted');
      }
    } else {
      if (statusRef.current === 'muted') {
        updateStatus('listening');
      }
    }
  }, [updateStatus]);

  const sendLiveText = useCallback((text: string): boolean => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && wasReadyRef.current) {
      updateStatus('processing');
      wsRef.current.send(JSON.stringify({ type: 'text', text }));
      return true;
    }
    return false;
  }, [updateStatus]);

  const stopSession = useCallback(() => {
    teardownAll(true);
  }, [teardownAll]);

  return {
    status,
    isActive: status !== 'idle',
    isMuted: status === 'muted' || isMutedRef.current,
    audioLevel,
    startSession,
    stopSession,
    toggleMute,
    sendLiveText,
  };
}

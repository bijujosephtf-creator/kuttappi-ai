import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupportedAudioMimeType } from '../utils/audio';

interface UseVoiceRecorderOptions {
  isBusy: boolean;
  autoVad?: boolean;
  onRecorded: (blob: Blob, mimeType: string) => void;
  onError: (message: string) => void;
  onUserInteraction: () => void;
  onBeforeStart?: () => void;
}

export function useVoiceRecorder({
  isBusy,
  autoVad = true,
  onRecorded,
  onError,
  onUserInteraction,
  onBeforeStart,
}: UseVoiceRecorderOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [hasDetectedSpeech, setHasDetectedSpeech] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0.22);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const autoVadRef = useRef(autoVad);
  autoVadRef.current = autoVad;

  const callbacksRef = useRef({ onRecorded, onError, onUserInteraction, onBeforeStart });
  callbacksRef.current = { onRecorded, onError, onUserInteraction, onBeforeStart };

  const cleanup = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setIsRequestingPermission(false);
    setHasDetectedSpeech(false);
    setDurationSec(0);
    setAudioLevel(0.22);
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanup();
    };
  }, [cleanup]);

  const startRecording = useCallback(async () => {
    if (isBusy || mediaRecorderRef.current || isRequestingPermission) return;
    callbacksRef.current.onUserInteraction();
    callbacksRef.current.onBeforeStart?.();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      callbacksRef.current.onError(
        'Microphone recording is not available in this browser. You can type your message below.'
      );
      return;
    }

    setIsRequestingPermission(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      setIsRequestingPermission(false);
      streamRef.current = stream;

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelledRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const wasCancelled = cancelledRef.current;
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const recordedBlob = new Blob(chunksRef.current, { type: recordedMime });
        chunksRef.current = [];
        cleanup();

        if (!wasCancelled && recordedBlob.size > 512) {
          callbacksRef.current.onRecorded(recordedBlob, recordedMime);
        } else if (!wasCancelled) {
          callbacksRef.current.onError(
            'No speech was heard. Speak clearly close to your phone.'
          );
        }
      };

      recorder.onerror = () => {
        cleanup();
        callbacksRef.current.onError(
          'Could not record audio. Please try again or type your message.'
        );
      };

      // Automatic Voice Activity Detection (VAD) & silence end-of-speech detection
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const startedAt = performance.now();
          let noiseFloor = 0.015;
          let calibratedSamples = 0;
          let speechStartedAt: number | null = null;
          let lastSpeechAt: number | null = null;

          const SILENCE_HANGOVER_MS = 1400;
          const MIN_SPEECH_MS = 320;

          const updateMeterAndVad = () => {
            analyser.getByteTimeDomainData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              const normalized = (dataArray[i] - 128) / 128;
              sum += normalized * normalized;
            }
            const rms = Math.sqrt(sum / dataArray.length);
            const clamped = Math.min(1, Math.max(0.2, rms * 5.6));
            setAudioLevel(clamped);

            if (autoVadRef.current && recorder.state === 'recording') {
              const now = performance.now();
              const elapsed = now - startedAt;

              // Calibrate ambient noise floor over the first 350ms
              if (elapsed < 350) {
                calibratedSamples += 1;
                noiseFloor = noiseFloor + (rms - noiseFloor) / calibratedSamples;
              } else {
                const speechThreshold = Math.max(0.032, Math.min(0.11, noiseFloor * 2.5));
                if (rms > speechThreshold) {
                  if (speechStartedAt === null) {
                    speechStartedAt = now;
                    setHasDetectedSpeech(true);
                  }
                  lastSpeechAt = now;
                } else if (
                  speechStartedAt !== null &&
                  lastSpeechAt !== null &&
                  lastSpeechAt - speechStartedAt >= MIN_SPEECH_MS &&
                  now - lastSpeechAt >= SILENCE_HANGOVER_MS
                ) {
                  // End-of-speech silence detected automatically — stop & process without pressing STOP
                  cancelledRef.current = false;
                  recorder.stop();
                  return;
                }
              }
            }

            rafRef.current = window.requestAnimationFrame(updateMeterAndVad);
          };
          rafRef.current = window.requestAnimationFrame(updateMeterAndVad);
        }
      } catch {
        // Metering is optional
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setDurationSec(0);

      timerRef.current = window.setInterval(() => {
        setDurationSec((prev) => {
          const next = prev + 1;
          if (next >= 60 && mediaRecorderRef.current?.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      cleanup();
      const errorName = (err as { name?: string })?.name;
      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        callbacksRef.current.onError(
          'Microphone permission was denied. Allow microphone access in your browser settings, or type below.'
        );
      } else {
        callbacksRef.current.onError(
          'Unable to access your microphone right now. You can type your message below.'
        );
      }
    }
  }, [cleanup, isBusy, isRequestingPermission]);

  const stopAndSend = useCallback(() => {
    callbacksRef.current.onUserInteraction();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      cancelledRef.current = false;
      mediaRecorderRef.current.stop();
    } else {
      cleanup();
    }
  }, [cleanup]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanup();
    }
  }, [cleanup]);

  return {
    isRecording,
    isRequestingPermission,
    hasDetectedSpeech,
    durationSec,
    audioLevel,
    startRecording,
    stopAndSend,
    cancelRecording,
  };
}

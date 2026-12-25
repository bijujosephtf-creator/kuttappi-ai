import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ArrowUp,
  Crown,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Square,
  Volume2,
} from 'lucide-react';
import type { HandsFreeStatus } from '../types';

interface VoiceComposerProps {
  handsFreeStatus: HandsFreeStatus;
  isBusy: boolean;
  busyLabel: string | null;
  audioLevel: number;
  isLimitReached?: boolean;
  monthlyPriceInr?: number;
  hasLocation?: boolean;
  isLocating?: boolean;
  onStartHandsFree: () => void;
  onToggleMute: () => void;
  onStopHandsFree: () => void;
  onSendText: (text: string) => void;
  onUserInteraction: () => void;
  onToggleLocation?: () => void;
  onOpenPremium?: () => void;
}

const STATUS_META: Record<
  Exclude<HandsFreeStatus, 'idle'>,
  { label: string; malayalam: string; surface: string; border: string; text: string; bar: string }
> = {
  connecting: {
    label: 'Connecting...',
    malayalam: 'കണക്റ്റ് ചെയ്യുന്നു',
    surface: 'bg-[#F2F7F4]',
    border: 'border-[#DCE7DF]',
    text: 'text-[#12241C]',
    bar: 'bg-[#16A34A]',
  },
  listening: {
    label: 'Listening',
    malayalam: 'കേൾക്കുന്നു',
    surface: 'bg-[#EEF9F1]',
    border: 'border-[#BCE5C9]',
    text: 'text-[#14532D]',
    bar: 'bg-[#16A34A]',
  },
  processing: {
    label: 'Processing',
    malayalam: 'ആലോചിക്കുന്നു...',
    surface: 'bg-[#F0F7F4]',
    border: 'border-[#C7DDD2]',
    text: 'text-[#0B543C]',
    bar: 'bg-[#0B6E4F]',
  },
  speaking: {
    label: 'Speaking',
    malayalam: 'സംസാരിക്കുന്നു',
    surface: 'bg-[#FDF7E8]',
    border: 'border-[#F0D9A3]',
    text: 'text-[#7C530A]',
    bar: 'bg-[#C8922A]',
  },
  muted: {
    label: 'Muted',
    malayalam: 'മ്യൂട്ട്',
    surface: 'bg-[#F3F5F4]',
    border: 'border-[#D9E1DC]',
    text: 'text-[#42544B]',
    bar: 'bg-[#7A8F84]',
  },
};

export function VoiceComposer({
  handsFreeStatus,
  isBusy,
  busyLabel,
  audioLevel,
  isLimitReached = false,
  monthlyPriceInr = 49,
  hasLocation = false,
  isLocating = false,
  onStartHandsFree,
  onToggleMute,
  onStopHandsFree,
  onSendText,
  onUserInteraction,
  onToggleLocation,
  onOpenPremium,
}: VoiceComposerProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 108)}px`;
  }, [text]);

  const handleSubmitText = () => {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    onUserInteraction();
    setText('');
    onSendText(trimmed);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmitText();
    }
  };

  const hasText = text.trim().length > 0;
  const barMultipliers = [0.55, 0.85, 1, 0.78, 0.5];
  const isHandsFreeActive = handsFreeStatus !== 'idle';

  return (
    <div className="shrink-0 bg-white/95 backdrop-blur-md border-t border-[#E5E3D7] px-3 sm:px-5 pt-2.5 pb-safe">
      <div className="max-w-3xl mx-auto">
        {isHandsFreeActive ? (
          (() => {
            const meta = STATUS_META[handsFreeStatus];
            const isMuted = handsFreeStatus === 'muted';
            return (
              <div
                className={`flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 transition-colors ${meta.surface} ${meta.border}`}
                role="status"
                aria-live="polite"
              >
                <div className="w-10 h-10 rounded-xl bg-white/85 flex items-center justify-center shrink-0">
                  {handsFreeStatus === 'connecting' || handsFreeStatus === 'processing' ? (
                    <Loader2 className={`w-5 h-5 animate-spin ${meta.text}`} aria-hidden="true" />
                  ) : handsFreeStatus === 'speaking' ? (
                    <Volume2 className={`w-5 h-5 ${meta.text}`} aria-hidden="true" />
                  ) : isMuted ? (
                    <MicOff className={`w-5 h-5 ${meta.text}`} aria-hidden="true" />
                  ) : (
                    <Mic className={`w-5 h-5 ${meta.text}`} aria-hidden="true" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-sm font-bold whitespace-nowrap ${meta.text}`}>
                      {meta.malayalam}
                    </span>
                    <span aria-hidden="true" className="text-xs opacity-60">
                      ·
                    </span>
                    <span className={`text-xs font-medium truncate ${meta.text} opacity-85`}>
                      {meta.label}
                    </span>
                  </div>

                  {handsFreeStatus === 'listening' && (
                    <div className="mt-1 flex items-center gap-1 h-3" aria-hidden="true">
                      {barMultipliers.map((mult, idx) => (
                        <span
                          key={idx}
                          className={`w-1 h-3 rounded-full ${meta.bar} transition-transform duration-75`}
                          style={{
                            transform: `scaleY(${Math.max(0.25, Math.min(1, audioLevel * mult))})`,
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {handsFreeStatus === 'speaking' && (
                    <div className="mt-1 flex items-center gap-1 h-3" aria-hidden="true">
                      <span className={`w-1 h-3 rounded-full ${meta.bar} animate-voice-wave`} />
                      <span
                        className={`w-1 h-3 rounded-full ${meta.bar} animate-voice-wave`}
                        style={{ animationDelay: '0.16s' }}
                      />
                      <span
                        className={`w-1 h-3 rounded-full ${meta.bar} animate-voice-wave`}
                        style={{ animationDelay: '0.32s' }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onToggleMute}
                  disabled={handsFreeStatus === 'connecting'}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
                    isMuted
                      ? 'bg-[#0B6E4F] text-white hover:bg-[#09593F]'
                      : 'bg-white text-[#0A2A22] border border-[#DCE4D9] hover:bg-[#FAF8F2]'
                  }`}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                >
                  {isMuted ? (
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
                  onClick={onStopHandsFree}
                  className="min-h-[44px] px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.97] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-transform whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
                  aria-label="Stop listening and end hands-free voice mode"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              </div>
            );
          })()
        ) : isLimitReached ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FDF8EC] border border-[#E7CE93] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#6F4C0B] leading-snug">
                ഇന്നത്തെ ഉപയോഗ സമയം കഴിഞ്ഞു
              </p>
              <p className="text-[11px] sm:text-xs text-[#7D5B1A] truncate">
                Daily limit reached · Resets tomorrow at 12:00 AM IST
              </p>
            </div>
            {onOpenPremium && (
              <button
                type="button"
                onClick={onOpenPremium}
                className="min-h-[44px] px-4 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Crown className="w-4 h-4 text-[#F3D17C]" aria-hidden="true" />
                <span>Premium · ₹{monthlyPriceInr}/mo</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-stretch sm:flex-row sm:items-end gap-2 w-full">
            <div className="w-full sm:flex-1 min-w-0 flex items-end bg-[#F7F5EE] border border-[#E2DFD3] focus-within:border-[#0B6E4F] focus-within:bg-white rounded-2xl pl-1.5 pr-1 py-1 transition-colors">
              {onToggleLocation && (
                <button
                  type="button"
                  onClick={onToggleLocation}
                  disabled={isLocating}
                  className={`h-10 w-9 sm:h-11 sm:w-10 rounded-xl inline-flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
                    hasLocation
                      ? 'text-[#0B6E4F] bg-[#E8F5ED] hover:bg-[#D9EFE2]'
                      : 'text-[#657970] hover:text-[#0B6E4F] hover:bg-[#ECEAE0]'
                  }`}
                  aria-label={
                    hasLocation
                      ? 'Live location active — tap to turn off'
                      : 'Share live location for weather and nearby services'
                  }
                  title={
                    hasLocation
                      ? 'Live location active (tap to clear)'
                      : 'Share live location for nearby places & weather'
                  }
                >
                  {isLocating ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isBusy}
                placeholder={busyLabel ?? 'കുട്ടാപ്പിയോട് ചോദിക്കൂ...'}
                aria-label="Type a message for KUTTAPPI AI"
                className={`flex-1 min-w-0 w-full bg-transparent text-base text-[#0A2A22] placeholder:text-[#657970] placeholder:whitespace-nowrap placeholder:truncate py-2 px-2 resize-none focus:outline-none max-h-[108px] leading-snug ${
                  text ? '' : 'whitespace-nowrap overflow-hidden'
                }`}
              />

              <button
                type="button"
                onClick={handleSubmitText}
                disabled={isBusy || !hasText}
                className={`h-10 w-10 sm:h-11 sm:w-11 rounded-xl inline-flex items-center justify-center transition-all shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
                  hasText && !isBusy
                    ? 'bg-[#0B6E4F] hover:bg-[#09593F] active:scale-[0.96] text-white'
                    : 'text-[#8FA398] cursor-not-allowed'
                }`}
                aria-label="Send typed message"
              >
                <ArrowUp className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onStartHandsFree}
              disabled={isBusy}
              className="self-center sm:self-auto w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-gradient-to-r from-[#15803D] to-[#0B6E4F] hover:from-[#166534] hover:to-[#085A40] active:scale-[0.97] disabled:from-[#95BBA6] disabled:to-[#84AF98] text-white inline-flex items-center justify-center shadow-md shadow-[#0B6E4F]/20 transition-all shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F]"
              aria-label="സംസാരിക്കൂ — Tap to Talk to KUTTAPPI hands-free"
              title="സംസാരിക്കൂ"
            >
              {isBusy ? (
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
              ) : (
                <Mic className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

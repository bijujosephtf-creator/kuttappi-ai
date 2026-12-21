import { useState } from 'react';
import { Trash2, Volume2, VolumeX } from 'lucide-react';
import type { HandsFreeEngine, KuttappiVoiceName, VoiceEngine, VoiceGender } from '../types';
import { KUTTAPPI_VOICES } from '../data/prompts';
import { VoiceGenderSelector } from './VoiceGenderSelector';

interface VoiceSettingsPanelProps {
  voiceGender: VoiceGender;
  onChangeVoiceGender: (gender: VoiceGender) => void;
  handsFreeEngine: HandsFreeEngine;
  onChangeHandsFreeEngine: (engine: HandsFreeEngine) => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  voiceEngine: VoiceEngine;
  onChangeVoiceEngine: (engine: VoiceEngine) => void;
  voiceName: KuttappiVoiceName;
  onChangeVoiceName: (voice: KuttappiVoiceName) => void;
  hasMessages: boolean;
  onClearChat: () => void;
  onDone?: () => void;
}

export function VoiceSettingsPanel({
  voiceGender,
  onChangeVoiceGender,
  handsFreeEngine,
  onChangeHandsFreeEngine,
  autoSpeak,
  onToggleAutoSpeak,
  voiceEngine,
  onChangeVoiceEngine,
  voiceName,
  onChangeVoiceName,
  hasMessages,
  onClearChat,
  onDone,
}: VoiceSettingsPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    onClearChat();
    onDone?.();
  };

  const matchingVoices = KUTTAPPI_VOICES.filter((v) => v.gender === voiceGender);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-[#12241C]">Voice selection</p>
        <p className="text-xs text-[#54685D] mt-0.5 mb-2.5">
          Choose Female (സ്ത്രീ) or Male (പുരുഷ) voice
        </p>
        <VoiceGenderSelector
          value={voiceGender}
          onChange={onChangeVoiceGender}
          variant="compact"
        />
      </div>

      <div className="pt-4 border-t border-[#E6EEE8]">
        <p className="text-sm font-semibold text-[#12241C] mb-2.5">Voice tone</p>
        <div className="grid grid-cols-2 gap-2">
          {matchingVoices.map((voice) => {
            const active = voice.id === voiceName;
            return (
              <button
                key={voice.id}
                type="button"
                onClick={() => onChangeVoiceName(voice.id)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A] ${
                  active
                    ? 'bg-[#EEF8F1] border-[#16A34A] text-[#15803D]'
                    : 'bg-white border-[#E1EAE4] text-[#12241C] hover:bg-[#F5F8F6]'
                }`}
              >
                <div className="text-xs font-semibold whitespace-nowrap truncate">
                  {voice.label}
                </div>
                <div className="text-[11px] text-[#54685D] whitespace-nowrap truncate">
                  {voice.tone}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-[#E6EEE8]">
        <p className="text-sm font-semibold text-[#12241C]">Hands-free mode</p>
        <p className="text-xs text-[#54685D] mt-0.5 mb-2.5">
          Real-time Gemini Live voice or Auto-Silence fallback
        </p>
        <div
          className="grid grid-cols-2 gap-1 p-1 bg-[#ECF2EE] rounded-xl"
          role="tablist"
          aria-label="Hands-free conversation engine"
        >
          <button
            type="button"
            role="tab"
            aria-selected={handsFreeEngine === 'live'}
            onClick={() => onChangeHandsFreeEngine('live')}
            className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#16A34A] ${
              handsFreeEngine === 'live'
                ? 'bg-white text-[#12241C] shadow-xs'
                : 'text-[#4F6358] hover:text-[#12241C]'
            }`}
          >
            Live Voice
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={handsFreeEngine === 'auto-vad'}
            onClick={() => onChangeHandsFreeEngine('auto-vad')}
            className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#16A34A] ${
              handsFreeEngine === 'auto-vad'
                ? 'bg-white text-[#12241C] shadow-xs'
                : 'text-[#4F6358] hover:text-[#12241C]'
            }`}
          >
            Auto-Silence
          </button>
        </div>
      </div>

      <div className="pt-4 border-t border-[#E6EEE8] flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#12241C]">Speak text replies</p>
          <p className="text-xs text-[#54685D] mt-0.5">
            Read typed &amp; Auto-Silence replies aloud
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoSpeak}
          onClick={onToggleAutoSpeak}
          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A] ${
            autoSpeak
              ? 'bg-[#16A34A] text-white'
              : 'bg-[#ECF2EE] text-[#3E5448] hover:bg-[#E1EBE4]'
          }`}
        >
          {autoSpeak ? (
            <>
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>On</span>
            </>
          ) : (
            <>
              <VolumeX className="w-4 h-4" aria-hidden="true" />
              <span>Off</span>
            </>
          )}
        </button>
      </div>

      <div className="pt-4 border-t border-[#E6EEE8]">
        <p className="text-sm font-semibold text-[#12241C]">Text-to-Speech engine</p>
        <p className="text-xs text-[#54685D] mt-0.5 mb-2.5">
          Switch to Device Free anytime for typed chats
        </p>
        <div
          className="grid grid-cols-2 gap-1 p-1 bg-[#ECF2EE] rounded-xl"
          role="tablist"
          aria-label="Voice mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={voiceEngine === 'kuttappi'}
            onClick={() => onChangeVoiceEngine('kuttappi')}
            className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#16A34A] ${
              voiceEngine === 'kuttappi'
                ? 'bg-white text-[#12241C] shadow-xs'
                : 'text-[#4F6358] hover:text-[#12241C]'
            }`}
          >
            KUTTAPPI Voice
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={voiceEngine === 'device'}
            onClick={() => onChangeVoiceEngine('device')}
            className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#16A34A] ${
              voiceEngine === 'device'
                ? 'bg-white text-[#12241C] shadow-xs'
                : 'text-[#4F6358] hover:text-[#12241C]'
            }`}
          >
            Device Free
          </button>
        </div>
      </div>

      {hasMessages && (
        <div className="pt-4 border-t border-[#E6EEE8]">
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearClick}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ECF2EE] text-[#12241C] text-xs font-semibold hover:bg-[#E1EBE4] transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClearClick}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E1EAE4] text-xs font-semibold text-[#54685D] hover:text-[#B91C1C] hover:border-[#F0C8C4] hover:bg-[#FDF3F2] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Start fresh conversation</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { Check } from 'lucide-react';
import type { VoiceGender } from '../types';

interface VoiceGenderSelectorProps {
  value: VoiceGender;
  onChange: (gender: VoiceGender) => void;
  variant?: 'card' | 'compact';
  disabled?: boolean;
}

function FemaleVoiceIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10.5" cy="8" r="3.5" />
      <path d="M7 8.5c-.6 1.5-.8 3-.5 4.2" />
      <path d="M14 8.5c.6 1.5.8 3 .5 4.2" />
      <path d="M4.5 19.5c.8-3 3-4.7 6-4.7s5.2 1.7 6 4.7" />
      <path d="M18.2 7.2a4.2 4.2 0 0 1 0 5.6" />
      <path d="M20.5 5.2a7 7 0 0 1 0 9.6" />
    </svg>
  );
}

function MaleVoiceIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="10.5" cy="8" r="3.5" />
      <path d="M4.5 19.5c.7-3.1 2.9-4.7 6-4.7s5.3 1.6 6 4.7" />
      <path d="M18.2 7.2a4.2 4.2 0 0 1 0 5.6" />
      <path d="M20.5 5.2a7 7 0 0 1 0 9.6" />
    </svg>
  );
}

export function VoiceGenderSelector({
  value,
  onChange,
  variant = 'card',
  disabled = false,
}: VoiceGenderSelectorProps) {
  if (variant === 'compact') {
    return (
      <div
        className="grid grid-cols-2 gap-1 p-1 bg-[#EFECE1] rounded-xl"
        role="radiogroup"
        aria-label="Select KUTTAPPI voice"
      >
        <button
          type="button"
          role="radio"
          aria-checked={value === 'female'}
          disabled={disabled}
          onClick={() => onChange('female')}
          className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0B6E4F] ${
            value === 'female'
              ? 'bg-white text-[#0B6E4F] shadow-xs'
              : 'text-[#476058] hover:text-[#0A2A22]'
          }`}
        >
          <FemaleVoiceIcon className="w-4 h-4 shrink-0" />
          <span className="truncate">സ്ത്രീ · Female</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={value === 'male'}
          disabled={disabled}
          onClick={() => onChange('male')}
          className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0B6E4F] ${
            value === 'male'
              ? 'bg-white text-[#0B6E4F] shadow-xs'
              : 'text-[#476058] hover:text-[#0A2A22]'
          }`}
        >
          <MaleVoiceIcon className="w-4 h-4 shrink-0" />
          <span className="truncate">പുരുഷ · Male</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="w-full grid grid-cols-2 gap-2.5"
      role="radiogroup"
      aria-label="Choose KUTTAPPI voice"
    >
      <button
        type="button"
        role="radio"
        aria-checked={value === 'female'}
        disabled={disabled}
        onClick={() => onChange('female')}
        className={`min-h-[64px] px-3.5 py-3 rounded-2xl border text-left flex items-center gap-3 transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
          value === 'female'
            ? 'bg-[#EEF8F2] border-[#0B6E4F] shadow-xs'
            : 'bg-white border-[#E5E3D7] hover:bg-[#F7FAF6]'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            value === 'female'
              ? 'bg-[#0B6E4F] text-white'
              : 'bg-[#F2F4EC] text-[#355042]'
          }`}
        >
          <FemaleVoiceIcon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-sm font-bold truncate ${
                value === 'female' ? 'text-[#0B6E4F]' : 'text-[#0A2A22]'
              }`}
            >
              സ്ത്രീ ശബ്ദം
            </span>
            {value === 'female' && (
              <Check className="w-4 h-4 text-[#0B6E4F] shrink-0" aria-hidden="true" />
            )}
          </div>
          <p className="text-xs font-medium text-[#526960] truncate mt-0.5">
            Female Voice
          </p>
        </div>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={value === 'male'}
        disabled={disabled}
        onClick={() => onChange('male')}
        className={`min-h-[64px] px-3.5 py-3 rounded-2xl border text-left flex items-center gap-3 transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
          value === 'male'
            ? 'bg-[#EEF8F2] border-[#0B6E4F] shadow-xs'
            : 'bg-white border-[#E5E3D7] hover:bg-[#F7FAF6]'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            value === 'male'
              ? 'bg-[#0B6E4F] text-white'
              : 'bg-[#F2F4EC] text-[#355042]'
          }`}
        >
          <MaleVoiceIcon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-sm font-bold truncate ${
                value === 'male' ? 'text-[#0B6E4F]' : 'text-[#0A2A22]'
              }`}
            >
              പുരുഷ ശബ്ദം
            </span>
            {value === 'male' && (
              <Check className="w-4 h-4 text-[#0B6E4F] shrink-0" aria-hidden="true" />
            )}
          </div>
          <p className="text-xs font-medium text-[#526960] truncate mt-0.5">
            Male Voice
          </p>
        </div>
      </button>
    </div>
  );
}

import { useState } from 'react';
import { KUTTAPPI_AVATAR_URL } from '../data/prompts';

interface KuttappiAvatarProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  isSpeaking?: boolean;
  float?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg' | 'hero', string> = {
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-14 h-14 rounded-2xl',
  lg: 'w-20 h-20 sm:w-24 sm:h-24 rounded-[24px]',
  hero: 'w-28 h-28 sm:w-36 sm:h-36 rounded-[30px]',
};

export function KuttappiAvatar({
  size = 'md',
  isSpeaking = false,
  float = false,
  className = '',
}: KuttappiAvatarProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-[#FAF5E8] border-2 shadow-sm flex items-center justify-center transition-transform duration-300 ${
        isSpeaking
          ? 'border-[#C8922A] ring-4 ring-[#C8922A]/25 scale-[1.04]'
          : size === 'hero'
            ? 'border-[#DFC484] ring-4 ring-[#0B6E4F]/10 shadow-lg shadow-[#0B6E4F]/12'
            : 'border-[#E2D6B8]'
      } ${float && !isSpeaking ? 'animate-mascot-float' : ''} ${SIZE_CLASSES[size]} ${className}`}
    >
      {!imageError ? (
        <img
          src={KUTTAPPI_AVATAR_URL}
          alt="കുട്ടാപ്പി AI — KUTTAPPI AI Kerala cartoon AI mascot"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="w-full h-full object-cover scale-[1.04]"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#FAF5E8] via-[#E5F7EC] to-[#D4F0E0]"
          aria-label="KUTTAPPI AI"
        >
          <svg
            viewBox="0 0 64 64"
            className="w-[88%] h-[88%]"
            fill="none"
            aria-hidden="true"
          >
            {/* Luminous AI spark antenna */}
            <line x1="32" y1="10" x2="32" y2="16" stroke="#C8922A" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="32" cy="8.5" r="3" fill="#4ADE80" stroke="#0B6E4F" strokeWidth="1.2" />
            {/* Kerala emerald AI ear pods with kasavu gold accent */}
            <rect x="6" y="24" width="6" height="15" rx="3" fill="#0B6E4F" stroke="#D4AF37" strokeWidth="1" />
            <rect x="52" y="24" width="6" height="15" rx="3" fill="#0B6E4F" stroke="#D4AF37" strokeWidth="1" />
            {/* Smooth warm ivory rounded AI head */}
            <rect
              x="12"
              y="15"
              width="40"
              height="33"
              rx="15"
              fill="#FAF3E3"
              stroke="#DFC484"
              strokeWidth="1.6"
            />
            {/* Glossy deep emerald-teal expressive visor */}
            <rect
              x="17"
              y="21"
              width="30"
              height="21"
              rx="10"
              fill="#1E3A34"
              stroke="#0B6E4F"
              strokeWidth="1.2"
            />
            {/* Big sparkling friendly eyes */}
            <circle cx="25.5" cy="30.5" r="3.6" fill="#FFFFFF" />
            <circle cx="25.8" cy="30.8" r="2.2" fill="#172A25" />
            <circle cx="26.6" cy="29.6" r="0.9" fill="#FFFFFF" />
            <circle cx="38.5" cy="30.5" r="3.6" fill="#FFFFFF" />
            <circle cx="38.8" cy="30.8" r="2.2" fill="#172A25" />
            <circle cx="39.6" cy="29.6" r="0.9" fill="#FFFFFF" />
            {/* Warm welcoming smile */}
            <path
              d="M28 36.8C29.8 39 34.2 39 36 36.8"
              stroke="#D4F0E0"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Kasavu gold sash trim on shoulders */}
            <path
              d="M20 51C24 48.5 40 48.5 44 51L46 58H18L20 51Z"
              fill="#FAF3E3"
              stroke="#D4AF37"
              strokeWidth="1.6"
            />
            <path d="M22 57L38 49" stroke="#C8922A" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
}

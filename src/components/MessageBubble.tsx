import { useState } from 'react';
import {
  Check,
  CloudRain,
  Copy,
  Droplets,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Square,
  Volume2,
  Wind,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { KuttappiAvatar } from './KuttappiAvatar';

interface MessageBubbleProps {
  message: ChatMessage;
  isSpeaking: boolean;
  isLoadingAudio: boolean;
  needsTapToPlay: boolean;
  onPlayAudio: (message: ChatMessage) => void;
  onStopAudio: () => void;
  onEnableLocation?: (retryPrompt?: string) => void;
}

export function MessageBubble({
  message,
  isSpeaking,
  isLoadingAudio,
  needsTapToPlay,
  onPlayAudio,
  onStopAudio,
  onEnableLocation,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);

  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  if (isUser) {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <div className="max-w-[85%] sm:max-w-[76%] rounded-2xl rounded-br-md bg-gradient-to-br from-[#0B6E4F] to-[#085A40] text-white px-4 py-3 text-[15px] leading-relaxed shadow-2xs">
          <p className="whitespace-pre-wrap break-words">{message.text}</p>
        </div>
        <div className="flex items-center gap-1.5 px-1 text-xs text-[#526960] tabular-nums">
          <span>You</span>
          {message.source === 'voice' && (
            <>
              <span aria-hidden="true">·</span>
              <span>Voice</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{message.timestamp}</span>
        </div>
      </div>
    );
  }

  const hasWeather = Boolean(message.weather && message.weather.temperatureC !== null);
  const hasPlaces = Boolean(message.places && message.places.length > 0);
  const hasSources = Boolean(message.sources && message.sources.length > 0);

  return (
    <div className="flex items-start gap-2.5 sm:gap-3">
      <KuttappiAvatar size="sm" isSpeaking={isSpeaking} className="mt-0.5" />
      <div className="flex-1 min-w-0 flex flex-col items-start gap-1.5">
        <div
          className={`max-w-[92%] sm:max-w-[84%] rounded-2xl rounded-tl-md px-4 py-3.5 text-[15px] leading-[1.68] border shadow-2xs ${
            message.isError
              ? 'bg-[#FDF3F2] border-[#F2C9C5] text-[#7D2218]'
              : 'bg-white border-[#E5E3D7] text-[#0A2A22]'
          }`}
        >
          <p className="whitespace-pre-wrap break-words">{message.text}</p>

          {!message.isError && hasWeather && message.weather && (
            <div className="mt-3 rounded-xl border border-[#C6E0CE] bg-gradient-to-r from-[#EFF8F2] to-[#FDFBF3] px-3.5 py-2.5 text-xs text-[#123A2D]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 min-w-0">
                  <CloudRain className="w-4 h-4 text-[#0B6E4F] shrink-0" aria-hidden="true" />
                  <span className="font-bold truncate">{message.weather.locationLabel}</span>
                </div>
                <span className="text-base font-extrabold text-[#0B6E4F] tabular-nums">
                  {Math.round(message.weather.temperatureC!)}°C
                </span>
              </div>
              <p className="mt-1 font-medium text-[#2E5447]">
                {message.weather.conditionMl} · {message.weather.conditionEn}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#45685C] tabular-nums">
                {message.weather.rainProbabilityPercent !== null && (
                  <span>മഴ സാധ്യത: {message.weather.rainProbabilityPercent}%</span>
                )}
                {message.weather.humidityPercent !== null && (
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-[#0B6E4F]" aria-hidden="true" />
                    {message.weather.humidityPercent}%
                  </span>
                )}
                {message.weather.windSpeedKmh !== null && (
                  <span className="inline-flex items-center gap-1">
                    <Wind className="w-3 h-3 text-[#0B6E4F]" aria-hidden="true" />
                    {Math.round(message.weather.windSpeedKmh)} km/h
                  </span>
                )}
                {message.weather.todayMaxC !== null && message.weather.todayMinC !== null && (
                  <span>
                    {Math.round(message.weather.todayMinC)}°–{Math.round(message.weather.todayMaxC)}°C
                  </span>
                )}
              </div>
            </div>
          )}

          {!message.isError && hasPlaces && message.places && (
            <div className="mt-3 pt-2.5 border-t border-[#F0EDE3]">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#526960] mb-1.5 inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                <span>
                  {message.places.some((p) => /maps\.google\.|google\.com\/maps|goo\.gl\/maps/i.test(p.url))
                    ? 'Google Maps · Directions'
                    : 'Nearby Places · OpenStreetMap'}
                </span>
              </p>
              <div className="flex flex-col gap-1.5">
                {message.places.map((place, idx) => (
                  <a
                    key={`${place.url}-${idx}`}
                    href={place.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F4F9F5] hover:bg-[#E7F4EB] border border-[#CFE4D6] text-xs font-semibold text-[#0B543C] flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="truncate">{place.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#0B6E4F]" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {!message.isError && hasSources && message.sources && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {message.sources.map((src, idx) => (
                <a
                  key={`${src.url}-${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="max-w-full px-2.5 py-1 rounded-lg bg-[#F7F5EE] hover:bg-[#ECE8DB] border border-[#E5E1D3] text-[11px] font-medium text-[#3D574E] inline-flex items-center gap-1 transition-colors"
                >
                  <span className="truncate max-w-[180px]">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}

          {!message.isError && message.needsLocationPermission && onEnableLocation && (
            <button
              type="button"
              onClick={() => onEnableLocation(message.retryPrompt)}
              className="mt-3 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0B6E4F] hover:bg-[#09593F] active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-2 transition-all"
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ലൊക്കേഷൻ അനുവദിക്കൂ · Share Location</span>
            </button>
          )}

          {!message.isError && (
            <div className="mt-3 pt-2.5 border-t border-[#F0EDE3] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={isSpeaking ? onStopAudio : () => onPlayAudio(message)}
                disabled={isLoadingAudio}
                className={`min-h-[44px] px-3.5 py-2 -ml-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F] ${
                  isSpeaking
                    ? 'bg-[#0B6E4F] text-white'
                    : needsTapToPlay
                      ? 'bg-[#FDF6E7] text-[#8B6111] hover:bg-[#F9ECCF]'
                      : 'bg-[#EFF7F2] text-[#0B6E4F] hover:bg-[#E1F1E7]'
                }`}
                aria-label={isSpeaking ? 'Stop speaking reply' : 'Listen to reply aloud'}
              >
                {isLoadingAudio ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Preparing voice...</span>
                  </>
                ) : isSpeaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Stop</span>
                    <span className="inline-flex items-end gap-0.5 h-3 ml-0.5" aria-hidden="true">
                      <span className="w-0.5 h-3 bg-white rounded-full animate-voice-wave" />
                      <span
                        className="w-0.5 h-3 bg-white rounded-full animate-voice-wave"
                        style={{ animationDelay: '0.18s' }}
                      />
                      <span
                        className="w-0.5 h-3 bg-white rounded-full animate-voice-wave"
                        style={{ animationDelay: '0.36s' }}
                      />
                    </span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>{needsTapToPlay ? 'Tap to listen' : 'Listen'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl text-xs font-medium text-[#526960] hover:text-[#0A2A22] hover:bg-[#F3F6EE] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6E4F]"
                aria-label="Copy reply text"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#0B6E4F]" aria-hidden="true" />
                    <span className="text-[#0B6E4F]">Copied</span>
                  </>
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-[#526960] tabular-nums">
          <span className="font-semibold text-[#0B6E4F]">കുട്ടാപ്പി · KUTTAPPI AI</span>
          {message.detectedLanguage && !message.isError && (
            <>
              <span aria-hidden="true">·</span>
              <span>{message.detectedLanguage}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{message.timestamp}</span>
        </div>
      </div>
    </div>
  );
}

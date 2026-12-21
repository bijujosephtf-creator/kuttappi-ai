import { useState } from 'react';
import { Check, Copy, Loader2, Square, Volume2 } from 'lucide-react';
import type { ChatMessage } from '../types';
import { KuttappiAvatar } from './KuttappiAvatar';

interface MessageBubbleProps {
  message: ChatMessage;
  isSpeaking: boolean;
  isLoadingAudio: boolean;
  needsTapToPlay: boolean;
  onPlayAudio: (message: ChatMessage) => void;
  onStopAudio: () => void;
}

export function MessageBubble({
  message,
  isSpeaking,
  isLoadingAudio,
  needsTapToPlay,
  onPlayAudio,
  onStopAudio,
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

import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { KuttappiAvatar } from './KuttappiAvatar';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically suppress once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  // In compact header, show directly when browser exposes native install prompt or on iOS
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="min-h-[44px] px-3 rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07203F]"
          aria-label="Install KUTTAPPI AI app on home screen"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#07203F] hover:bg-[#0D2E57] active:scale-[0.99] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#07203F]"
        >
          {isInstallable ? (
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{isInstallable ? 'Install KUTTAPPI AI App' : 'Add to Phone Home Screen'}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install KUTTAPPI AI on your home screen"
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-xl border border-[#E1EAE4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <KuttappiAvatar size="md" className="shadow-md" />
                <div>
                  <h3 className="text-base font-bold text-[#0B1F3A]">Install KUTTAPPI AI</h3>
                  <p className="text-xs text-[#475D78]">Home Screen App Icon</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 rounded-xl text-[#4B5F54] hover:bg-[#ECF2EE] inline-flex items-center justify-center"
                aria-label="Close install guide"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-[#2E453A] list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong>Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> to place KUTTAPPI AI on your home screen.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-[#2E453A] list-decimal list-inside leading-relaxed">
                <li>
                  Open the browser menu (<strong>⋮</strong>) in Chrome on Android.
                </li>
                <li>
                  Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  If an older shortcut is already on your home screen, remove it first and add KUTTAPPI AI again to see the new robot icon.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#07203F] hover:bg-[#0D2E57] text-white text-sm font-semibold transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

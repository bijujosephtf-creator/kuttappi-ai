import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#07203F] px-3.5 py-2 text-xs font-medium text-white shadow-lg border border-white/15 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#E5B95C] shrink-0" aria-hidden="true" />
      <span>Offline — reconnect to talk with KUTTAPPI AI</span>
    </div>
  );
}

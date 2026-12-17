import React from 'react';
import { WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const { isOnline } = usePWAInstall();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-700 border border-amber-400 px-3.5 py-2 text-xs font-mono font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-200" />
      <span>Offline Mode Active · Full App Running from Local Cache</span>
    </div>
  );
};

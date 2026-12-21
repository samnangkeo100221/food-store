'use client';

import React, { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

export default function OfflineIndicator() {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-20 sm:bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs shadow-xl border"
      style={{
        backgroundColor: 'var(--t-amber-bg)',
        color: 'var(--t-amber-text)',
        borderColor: 'var(--t-amber-border)',
        backdropFilter: 'blur(10px)',
      }}
    >
      <WifiOff className="w-4 h-4 animate-pulse shrink-0" />
      <span>របៀប Offline — អាចលក់ និងគិតលុយធម្មតា</span>
    </div>
  );
}

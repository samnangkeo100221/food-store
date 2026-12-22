'use client';

import React, { useState } from 'react';
import { RefreshCw, WifiOff, CloudUpload, X } from 'lucide-react';
import { useOnlineStatus } from '@/hooks/usePWAInstall';

interface OfflineIndicatorProps {
  pendingCount?: number;
  isFlushing?: boolean;
  onRetrySync?: () => void;
}

export default function OfflineIndicator({
  pendingCount = 0,
  isFlushing = false,
  onRetrySync,
}: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();
  const [dismissedAtCount, setDismissedAtCount] = useState<number | null>(null);

  if (isOnline && pendingCount === 0) return null;
  if (isOnline && dismissedAtCount !== null && pendingCount <= dismissedAtCount) return null;

  return (
    <div className="no-print w-full px-3 sm:px-6 pt-2">
      <div
        className="max-w-7xl mx-auto flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-sm"
        style={{
          backgroundColor: !isOnline ? 'var(--t-amber-soft)' : 'var(--t-accent-soft)',
          borderColor: !isOnline ? 'var(--t-amber-border)' : 'var(--t-accent-soft-border)',
          color: !isOnline ? 'var(--t-amber-text)' : 'var(--t-accent)',
        }}
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 min-w-0">
          {!isOnline ? (
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
          ) : isFlushing ? (
            <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
          ) : (
            <CloudUpload className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">
            {!isOnline
              ? pendingCount > 0
                ? `គ្មានអ៊ីនធឺណិត — រង់ចាំ Sync ${pendingCount} ប្រតិបត្តិការ`
                : 'គ្មានអ៊ីនធឺណិត — កំពុងប្រើទិន្នន័យក្នុងឧបករណ៍'
              : isFlushing
              ? `កំពុង Sync ${pendingCount} ប្រតិបត្តិការទៅ Supabase...`
              : `មាន ${pendingCount} ប្រតិបត្តិការរង់ចាំ Sync ទៅ Supabase`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isOnline && pendingCount > 0 && onRetrySync && !isFlushing && (
            <button
              type="button"
              onClick={onRetrySync}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-opacity hover:opacity-80 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-accent-soft-border)',
                color: 'var(--t-text-primary)',
              }}
            >
              Sync ឥឡូវ
            </button>
          )}
          {isOnline && (
            <button
              type="button"
              onClick={() => setDismissedAtCount(pendingCount)}
              className="p-1 rounded-lg transition-opacity hover:opacity-80"
              aria-label="លាក់ដំណឹង Sync"
              title="លាក់ដំណឹងបណ្ដោះអាសន្ន"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

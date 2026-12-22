'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  FileJson,
  GitMerge,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import type { CloudSyncStatus } from '@/lib/pos-api';

export interface TransferCounts {
  tables: number;
  foods: number;
  orders: number;
  receipts: number;
  expenses: number;
}

export interface TransferResult {
  ok: boolean;
  mode: 'merge' | 'mirror';
  source: 'local' | 'backup';
  message: string;
  code?: string;
  counts?: TransferCounts;
  deleted?: TransferCounts;
  at: number;
}

interface SupabaseTransferSectionProps {
  cloudStatus: CloudSyncStatus;
  activeBranchId: string | null;
  activeBranchLabel?: string;
  isSyncing: boolean;
  lastSyncedAt?: number | null;
  pendingSyncCount?: number;
  isFlushingQueue?: boolean;
  syncFeedback?: string | null;
  localCounts: TransferCounts;
  lastTransferResult?: TransferResult | null;
  onSyncPull?: () => void;
  onRetryQueue?: () => void;
  onTransferLocal?: (mode: 'merge' | 'mirror') => void;
  onTransferBackupFile?: (file: File, mode: 'merge' | 'mirror') => void;
  onCopySql?: () => void;
  copiedSql?: boolean;
}

export default function SupabaseTransferSection({
  cloudStatus,
  activeBranchId,
  activeBranchLabel,
  isSyncing,
  lastSyncedAt = null,
  pendingSyncCount = 0,
  isFlushingQueue = false,
  syncFeedback = null,
  localCounts,
  lastTransferResult = null,
  onSyncPull,
  onRetryQueue,
  onTransferLocal,
  onTransferBackupFile,
  onCopySql,
  copiedSql = false,
}: SupabaseTransferSectionProps) {
  const [mode, setMode] = useState<'merge' | 'mirror'>('merge');
  const backupFileInputRef = useRef<HTMLInputElement>(null);

  const totalLocalRecords =
    localCounts.tables +
    localCounts.foods +
    localCounts.orders +
    localCounts.receipts +
    localCounts.expenses;

  const isConfigured = cloudStatus !== 'local';
  const isConnected = cloudStatus === 'connected';
  const showSqlButton =
    Boolean(onCopySql) &&
    (cloudStatus === 'local' ||
      cloudStatus === 'schema_missing' ||
      cloudStatus === 'auth_error');

  const statusBadge =
    cloudStatus === 'connected'
      ? {
          label: 'ភ្ជាប់រួចរាល់',
          style: {
            backgroundColor: 'var(--t-emerald-soft)',
            borderColor: 'var(--t-emerald-border)',
            color: 'var(--t-emerald-text)',
          },
        }
      : cloudStatus === 'schema_missing'
      ? {
          label: 'ខ្វះតារាង SQL',
          style: {
            backgroundColor: 'var(--t-amber-soft)',
            borderColor: 'var(--t-amber-border)',
            color: 'var(--t-amber-text)',
          },
        }
      : cloudStatus === 'auth_error'
      ? {
          label: 'គ្មានសិទ្ធិ (42501)',
          style: {
            backgroundColor: 'var(--t-rose-soft)',
            borderColor: 'var(--t-rose-border)',
            color: 'var(--t-rose-text)',
          },
        }
      : cloudStatus === 'db_error'
      ? {
          label: 'មានបញ្ហាការភ្ជាប់',
          style: {
            backgroundColor: 'var(--t-rose-soft)',
            borderColor: 'var(--t-rose-border)',
            color: 'var(--t-rose-text)',
          },
        }
      : cloudStatus === 'checking'
      ? {
          label: 'កំពុងពិនិត្យ...',
          style: {
            backgroundColor: 'var(--t-surface-elevated)',
            borderColor: 'var(--t-border-strong)',
            color: 'var(--t-text-muted)',
          },
        }
      : {
          label: 'មិនទាន់កំណត់ Env',
          style: {
            backgroundColor: 'var(--t-amber-soft)',
            borderColor: 'var(--t-amber-border)',
            color: 'var(--t-amber-text)',
          },
        };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onTransferBackupFile) {
      onTransferBackupFile(file, mode);
    }
    e.target.value = '';
  };

  return (
    <div
      className="rounded-2xl border p-3.5 space-y-3"
      style={{
        backgroundColor: 'var(--t-surface-nested)',
        borderColor: 'var(--t-border-strong)',
      }}
    >
      {/* Unified Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
            style={
              isConnected
                ? {
                    backgroundColor: 'var(--t-emerald-soft)',
                    borderColor: 'var(--t-emerald-border)',
                    color: 'var(--t-emerald-text)',
                  }
                : {
                    backgroundColor: 'var(--t-accent-soft)',
                    borderColor: 'var(--t-accent-soft-border)',
                    color: 'var(--t-accent)',
                  }
            }
          >
            {isConnected ? (
              <Cloud className="w-4 h-4" />
            ) : (
              <CloudOff className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div
              className="text-sm font-bold flex flex-wrap items-center gap-1.5"
              style={{ color: 'var(--t-text-primary)' }}
            >
              <span>Supabase Cloud Sync & ផ្ទេរទិន្នន័យ</span>
              <span
                className="text-[10px] px-2 py-0.5 rounded-md border font-bold"
                style={statusBadge.style}
              >
                {statusBadge.label}
              </span>
              <span
                className="text-[10px] px-2 py-0.5 rounded-md border font-bold"
                style={{
                  backgroundColor: 'var(--t-accent-soft)',
                  borderColor: 'var(--t-accent-soft-border)',
                  color: 'var(--t-accent)',
                }}
              >
                {activeBranchId
                  ? `${activeBranchLabel || activeBranchId} (${activeBranchId})`
                  : 'ម្ចាស់ (shop2 + shop3)'}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--t-text-muted)' }}>
              {isConnected
                ? `ធ្វើសមកាលកម្ម និងផ្ទេរទិន្នន័យ ២ ផ្លូវរវាងឧបករណ៍ និង Supabase${
                    lastSyncedAt
                      ? ` · Sync ចុងក្រោយ ${new Date(lastSyncedAt).toLocaleTimeString('km-KH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : ''
                  }`
                : activeBranchId
                ? `គ្រប់គ្រងការទាញយក និងបញ្ជូនទិន្នន័យរបស់ «${activeBranchLabel || activeBranchId}» ជាមួយ Supabase`
                : 'សូមចូលទៅហាងទី២ (shop2) ឬហាងទី៣ (shop3) ដើម្បីផ្ទេរទិន្នន័យចូលសាខាដាច់ដោយឡែក'}
            </p>
          </div>
        </div>
      </div>

      {/* Single Actionable Status / Setup Banner */}
      {!isConfigured && (
        <div
          className="rounded-xl border p-2.5 text-[11px] leading-relaxed space-y-1.5"
          style={{
            backgroundColor: 'var(--t-amber-soft)',
            borderColor: 'var(--t-amber-border)',
            color: 'var(--t-amber-text)',
          }}
        >
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>ត្រូវការកំណត់ Supabase នៅលើ Server ជាមុនសិន</span>
          </div>
          <p className="opacity-90">
            សូមកំណត់ <code className="font-mono font-bold">SUPABASE_URL</code> និង{' '}
            <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code> ក្នុង{' '}
            <code className="font-mono font-bold">.env.local</code> (ឬ Environment Variables លើ Hosting)
            រួចចម្លង SQL ទៅ Run ក្នុង Supabase SQL Editor។
          </p>
          {showSqlButton && (
            <button
              type="button"
              onClick={onCopySql}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors mt-1"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-amber-border)',
                color: 'var(--t-text-primary)',
              }}
            >
              {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'បានចម្លង SQL!' : 'ចម្លង SQL Schema'}</span>
            </button>
          )}
        </div>
      )}

      {cloudStatus === 'schema_missing' && (
        <div
          className="rounded-xl border p-2.5 text-[11px] leading-relaxed flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--t-amber-soft)',
            borderColor: 'var(--t-amber-border)',
            color: 'var(--t-amber-text)',
          }}
        >
          <span className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>នៅខ្វះតារាងក្នុង Supabase — សូមចម្លង SQL ទៅ Run ក្នុង SQL Editor។</span>
          </span>
          {showSqlButton && (
            <button
              type="button"
              onClick={onCopySql}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-amber-border)',
                color: 'var(--t-text-primary)',
              }}
            >
              {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'បានចម្លង SQL!' : 'ចម្លង SQL Schema'}</span>
            </button>
          )}
        </div>
      )}

      {cloudStatus === 'auth_error' && (
        <div
          className="rounded-xl border p-2.5 text-[11px] leading-relaxed space-y-1.5"
          style={{
            backgroundColor: 'var(--t-rose-soft)',
            borderColor: 'var(--t-rose-border)',
            color: 'var(--t-rose-text)',
          }}
        >
          <div className="flex items-center gap-1.5 font-bold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Supabase បដិសេធសិទ្ធិ (42501: permission denied)</span>
          </div>
          <p className="opacity-90">
            សូមពិនិត្យថា <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code> ជា{' '}
            <code className="font-mono font-bold">service_role</code> / secret key (មិនមែន anon key)
            ហើយចម្លង SQL Schema ថ្មី (មាន <code className="font-mono font-bold">GRANT</code>) ទៅ Run
            ក្នុង Supabase SQL Editor។
          </p>
          {showSqlButton && (
            <button
              type="button"
              onClick={onCopySql}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold mt-1"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-rose-border)',
                color: 'var(--t-text-primary)',
              }}
            >
              {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedSql ? 'បានចម្លង SQL!' : 'ចម្លង SQL Schema'}</span>
            </button>
          )}
        </div>
      )}

      {cloudStatus === 'db_error' && (
        <div
          className="rounded-xl border p-2.5 text-[11px] font-semibold flex items-center gap-1.5"
          style={{
            backgroundColor: 'var(--t-rose-soft)',
            borderColor: 'var(--t-rose-border)',
            color: 'var(--t-rose-text)',
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>មិនអាចទាក់ទង Supabase បានទេ។ កំពុងប្រើទិន្នន័យក្នុងឧបករណ៍បណ្ដោះអាសន្ន។</span>
        </div>
      )}

      {/* Offline Queue (shown only when items await sync) */}
      {pendingSyncCount > 0 && (
        <div
          className="flex items-center justify-between gap-2 text-[11px] font-semibold px-2.5 py-2 rounded-xl border"
          style={{
            backgroundColor: 'var(--t-amber-soft)',
            borderColor: 'var(--t-amber-border)',
            color: 'var(--t-amber-text)',
          }}
        >
          <span>មានប្រតិបត្តិការរង់ចាំ Sync (Offline Queue)៖ {pendingSyncCount} ធាតុ</span>
          {onRetryQueue && (
            <button
              type="button"
              disabled={isFlushingQueue}
              onClick={onRetryQueue}
              className="px-2.5 py-1 rounded-lg border text-[10px] font-bold shrink-0 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-amber-border)',
                color: 'var(--t-text-primary)',
              }}
            >
              {isFlushingQueue ? 'កំពុង Sync...' : 'Sync ឥឡូវ'}
            </button>
          )}
        </div>
      )}

      {/* Record Summary Counts */}
      {activeBranchId && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {[
            { label: 'តុ', count: localCounts.tables },
            { label: 'មុខម្ហូប', count: localCounts.foods },
            { label: 'កុម្ម៉ង់សកម្ម', count: localCounts.orders },
            { label: 'វិក្កយបត្រ', count: localCounts.receipts },
            { label: 'ចំណាយ', count: localCounts.expenses },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border px-2.5 py-2 text-center"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-border)',
              }}
            >
              <div
                className="text-sm font-extrabold tabular-nums leading-tight"
                style={{ color: 'var(--t-text-primary)' }}
              >
                {stat.count}
              </div>
              <div
                className="text-[10px] font-semibold leading-tight mt-0.5"
                style={{ color: 'var(--t-text-muted)' }}
              >
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mode Selection (Merge vs Mirror) */}
      {activeBranchId && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('merge')}
            className="flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all"
            style={
              mode === 'merge'
                ? {
                    backgroundColor: 'var(--t-accent-soft)',
                    borderColor: 'var(--t-accent)',
                  }
                : {
                    backgroundColor: 'var(--t-surface-card)',
                    borderColor: 'var(--t-border)',
                  }
            }
          >
            <GitMerge
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: mode === 'merge' ? 'var(--t-accent)' : 'var(--t-text-muted)' }}
            />
            <div className="space-y-0.5">
              <div
                className="text-xs font-bold flex items-center gap-1.5"
                style={{ color: 'var(--t-text-primary)' }}
              >
                <span>រួមបញ្ចូល (Merge)</span>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                  style={{
                    backgroundColor: 'var(--t-emerald-soft)',
                    color: 'var(--t-emerald-text)',
                  }}
                >
                  ណែនាំ
                </span>
              </div>
              <p className="text-[10px] leading-snug" style={{ color: 'var(--t-text-muted)' }}>
                បន្ថែម និងអាប់ដេតទិន្នន័យដោយមិនលុបជួរចាស់ៗក្នុង Supabase ឡើយ។
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('mirror')}
            className="flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all"
            style={
              mode === 'mirror'
                ? {
                    backgroundColor: 'var(--t-amber-soft)',
                    borderColor: 'var(--t-amber-border)',
                  }
                : {
                    backgroundColor: 'var(--t-surface-card)',
                    borderColor: 'var(--t-border)',
                  }
            }
          >
            <RefreshCw
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: mode === 'mirror' ? 'var(--t-amber-text)' : 'var(--t-text-muted)' }}
            />
            <div className="space-y-0.5">
              <div className="text-xs font-bold" style={{ color: 'var(--t-text-primary)' }}>
                ជំនួសទាំងស្រុង (Mirror)
              </div>
              <p className="text-[10px] leading-snug" style={{ color: 'var(--t-text-muted)' }}>
                ធ្វើឱ្យ Supabase ដូច Local ទាំងស្រុង (លុបជួរដែលគ្មាននៅ Local)។
              </p>
            </div>
          </button>
        </div>
      )}

      {/* Unified Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {activeBranchId && (
          <button
            type="button"
            disabled={isSyncing || !isConfigured || totalLocalRecords === 0}
            onClick={() => onTransferLocal?.(mode)}
            className="flex-1 min-w-[180px] flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold theme-cta transition-all disabled:opacity-50"
          >
            {isSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UploadCloud className="w-4 h-4" />
            )}
            <span>
              {isSyncing
                ? 'កំពុងផ្ទេរទៅ Supabase...'
                : mode === 'merge'
                ? 'ផ្ទេរ Local → Supabase (Merge)'
                : 'ផ្ទេរ Local → Supabase (Mirror)'}
            </span>
          </button>
        )}

        {activeBranchId && onTransferBackupFile && (
          <>
            <input
              ref={backupFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isSyncing || !isConfigured}
              onClick={() => backupFileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all disabled:opacity-50"
              style={{
                backgroundColor: 'var(--t-surface-elevated)',
                borderColor: 'var(--t-border-strong)',
                color: 'var(--t-text-primary)',
              }}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>ផ្ទេរ .json → Supabase</span>
            </button>
          </>
        )}

        {onSyncPull && (
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncPull}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all disabled:opacity-50"
            style={{
              backgroundColor: 'var(--t-surface-elevated)',
              borderColor: 'var(--t-border-strong)',
              color: 'var(--t-text-primary)',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {activeBranchId ? `ទាញយក (${activeBranchId}) → Local` : 'ទាញយកសរុប (២ ហាង)'}
            </span>
          </button>
        )}

        {isConnected && onCopySql && (
          <button
            type="button"
            onClick={onCopySql}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all"
            style={{
              backgroundColor: 'var(--t-surface-card)',
              borderColor: 'var(--t-border)',
              color: 'var(--t-text-muted)',
            }}
          >
            {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSql ? 'បានចម្លង SQL!' : 'ចម្លង SQL'}</span>
          </button>
        )}
      </div>

      {/* Security note */}
      <div
        className="flex items-center gap-1.5 text-[10px]"
        style={{ color: 'var(--t-text-muted)' }}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 opacity-75" />
        <span>
          ទិន្នន័យត្រូវបានផ្ញើតាម Server API ដោយសុវត្ថិភាព គ្មានទិន្នន័យស្ទួន និងញែកសាខាដាច់ដោយឡែក។
        </span>
      </div>

      {/* Unified Feedback / Transfer Result Banner */}
      {lastTransferResult ? (
        <div
          className="rounded-xl border p-2.5 text-[11px] space-y-1"
          style={
            lastTransferResult.ok
              ? {
                  backgroundColor: 'var(--t-emerald-soft)',
                  borderColor: 'var(--t-emerald-border)',
                  color: 'var(--t-emerald-text)',
                }
              : {
                  backgroundColor: 'var(--t-rose-soft)',
                  borderColor: 'var(--t-rose-border)',
                  color: 'var(--t-rose-text)',
                }
          }
        >
          <div className="flex items-center justify-between gap-2 font-bold">
            <span className="flex items-center gap-1.5">
              {lastTransferResult.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{lastTransferResult.message}</span>
            </span>
            <span className="text-[10px] opacity-80 tabular-nums shrink-0">
              {new Date(lastTransferResult.at).toLocaleTimeString('km-KH', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          {lastTransferResult.ok && lastTransferResult.counts && (
            <div className="text-[10px] font-semibold opacity-90 tabular-nums">
              បានផ្ទេរ៖ តុ {lastTransferResult.counts.tables} · មុខម្ហូប{' '}
              {lastTransferResult.counts.foods} · កុម្ម៉ង់ {lastTransferResult.counts.orders} ·
              វិក្កយបត្រ {lastTransferResult.counts.receipts} · ចំណាយ{' '}
              {lastTransferResult.counts.expenses}
              {lastTransferResult.mode === 'mirror' && lastTransferResult.deleted
                ? ` (បានលុបជួរចាស់ ${
                    lastTransferResult.deleted.tables +
                    lastTransferResult.deleted.foods +
                    lastTransferResult.deleted.orders +
                    lastTransferResult.deleted.receipts +
                    lastTransferResult.deleted.expenses
                  })`
                : ''}
            </div>
          )}
        </div>
      ) : syncFeedback ? (
        <div
          className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
          style={{
            backgroundColor: 'var(--t-accent-soft)',
            borderColor: 'var(--t-accent-soft-border)',
            color: 'var(--t-accent)',
          }}
        >
          {syncFeedback}
        </div>
      ) : null}
    </div>
  );
}

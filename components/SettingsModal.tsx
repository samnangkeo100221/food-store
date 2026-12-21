'use client';

import React, { useState, useRef } from 'react';
import {
  X,
  Database,
  Copy,
  Check,
  CloudDownload,
  CloudUpload,
  Download,
  Upload,
  Palette,
  LogOut,
  Users,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import type { PublicBranchInfo, SessionUser } from '@/lib/auth-types';
import type {
  BranchId,
  BranchPosSnapshot,
  SyncStatusState,
  ThemeMode,
} from '@/lib/types';
import { THEME_MAP, THEME_ORDER } from '@/lib/theme';
import { SUPABASE_SCHEMA_SQL } from '@/lib/supabase-schema';
import AccountManagerSection from './AccountManagerSection';
import PWAInstallButton from './PWAInstallButton';
import ConfirmDialog from './ConfirmDialog';

interface SettingsModalProps {
  isOpen: boolean;
  user: SessionUser;
  activeBranch: BranchId | null;
  activeBranchName: string | null;
  themeMode: ThemeMode;
  syncStatus: SyncStatusState;
  currentSnapshot: BranchPosSnapshot | null;
  onClose: () => void;
  onChangeTheme: (mode: ThemeMode) => void;
  onBranchesUpdated: (branches: PublicBranchInfo[]) => void;
  onUserUpdated: (user: SessionUser) => void;
  onPullCloud: () => Promise<void>;
  onMirrorPushCloud: () => Promise<void>;
  onRestoreBackup: (snapshot: BranchPosSnapshot) => void;
  onOpenHelp?: () => void;
  onLogout: () => void;
}

export default function SettingsModal({
  isOpen,
  user,
  activeBranch,
  activeBranchName,
  themeMode,
  syncStatus,
  currentSnapshot,
  onClose,
  onChangeTheme,
  onBranchesUpdated,
  onUserUpdated,
  onPullCloud,
  onMirrorPushCloud,
  onRestoreBackup,
  onOpenHelp,
  onLogout,
}: SettingsModalProps) {
  const [copiedSql, setCopiedSql] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [busySync, setBusySync] = useState(false);
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setSyncMsg('មិនអាចចម្លង SQL ស្វ័យប្រវត្តិបានទេ');
    }
  };

  const handlePull = async () => {
    setBusySync(true);
    setSyncMsg(null);
    try {
      await onPullCloud();
      setSyncMsg('បានទាញទិន្នន័យពី Cloud រួចរាល់!');
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'ទាញទិន្នន័យបរាជ័យ');
    } finally {
      setBusySync(false);
    }
  };

  const handleConfirmMirrorPush = async () => {
    setConfirmPushOpen(false);
    setBusySync(true);
    setSyncMsg(null);
    try {
      await onMirrorPushCloud();
      setSyncMsg('បានរុញទិន្នន័យ Mirror ទៅ Cloud រួចរាល់!');
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'រុញទិន្នន័យបរាជ័យ');
    } finally {
      setBusySync(false);
    }
  };

  const handleExportJson = () => {
    if (!currentSnapshot || !activeBranch) return;
    const payload = {
      app: 'chak_mey_pos',
      version: 2,
      exportedAt: new Date().toISOString(),
      ...currentSnapshot,
      branchId: activeBranch,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chak-mey-${activeBranch}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeBranch) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BranchPosSnapshot> & { branchId?: string };
      if (parsed.branchId && parsed.branchId !== activeBranch) {
        setSyncMsg(
          `ឯកសារនេះជារបស់សាខា ${parsed.branchId} មិនអាចបញ្ចូលទៅ ${activeBranchName || activeBranch} បានទេ!`
        );
        return;
      }
      if (!Array.isArray(parsed.foods) || !Array.isArray(parsed.tables)) {
        setSyncMsg('ទម្រង់ឯកសារ Backup មិនត្រឹមត្រូវទេ');
        return;
      }
      onRestoreBackup({
        branchId: activeBranch,
        tables: parsed.tables,
        foods: parsed.foods,
        tableOrders: parsed.tableOrders && typeof parsed.tableOrders === 'object' ? parsed.tableOrders : {},
        receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
        exchangeRate: typeof parsed.exchangeRate === 'number' ? parsed.exchangeRate : undefined,
      });
      setSyncMsg('បានស្ដារទិន្នន័យ Backup ដោយជោគជ័យ!');
    } catch {
      setSyncMsg('មិនអាចអានឯកសារ JSON Backup បានទេ');
    }
  };

  const needsSqlAlert =
    syncStatus.schemaMissing || syncStatus.permissionDenied || Boolean(syncStatus.keyIssue);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5">
        <div
          className="theme-card w-full max-w-2xl rounded-3xl overflow-hidden flex flex-col max-h-[92vh]"
          role="dialog"
          aria-modal="true"
          aria-label="ការកំណត់កម្មវិធី"
        >
          {/* Header */}
          <div
            className="px-5 py-4 flex items-center justify-between border-b shrink-0"
            style={{ borderColor: 'var(--t-border-2)' }}
          >
            <h3 className="text-lg font-bold theme-title-gradient">
              ការកំណត់ • គ្រប់គ្រងគណនី & Cloud
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="បិទផ្ទាំងការកំណត់"
              className="p-2 rounded-xl theme-surface-2 cursor-pointer"
              style={{ color: 'var(--t-text-2)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
            {/* Account Manager */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
                <Users className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                <span>គ្រប់គ្រងគណនី</span>
              </div>
              <AccountManagerSection
                currentUser={user}
                onBranchesUpdated={onBranchesUpdated}
                onUserUpdated={onUserUpdated}
              />
            </section>

            {/* PWA Install Card */}
            <PWAInstallButton variant="card" />

            {/* Help Guide Shortcut */}
            {onOpenHelp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenHelp();
                }}
                className="theme-surface-2 w-full flex items-center justify-between gap-3 p-4 rounded-2xl text-left cursor-pointer hover:opacity-90"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--t-accent-soft)', color: 'var(--t-accent)' }}
                  >
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
                      មគ្គុទ្ទេសក៍ប្រើប្រាស់ (Help)
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--t-text-3)' }}>
                      មើលការណែនាំលម្អិតអំពីការលក់ ផ្ទេរ/ផ្គួបតុ អត្រាប្តូរប្រាក់ និង Offline
                    </p>
                  </div>
                </div>
              </button>
            )}

            {/* Supabase Cloud Sync */}
            <section className="theme-surface-2 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
                  <Database className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                  <span>Supabase Cloud Sync</span>
                </div>
                <span
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                  style={{
                    backgroundColor:
                      syncStatus.persistence === 'supabase'
                        ? 'var(--t-emerald-bg)'
                        : 'var(--t-amber-bg)',
                    color:
                      syncStatus.persistence === 'supabase'
                        ? 'var(--t-emerald-text)'
                        : 'var(--t-amber-text)',
                    borderColor:
                      syncStatus.persistence === 'supabase'
                        ? 'var(--t-emerald-border)'
                        : 'var(--t-amber-border)',
                  }}
                >
                  {syncStatus.persistence === 'supabase' ? 'ភ្ជាប់ Supabase' : 'Local Fallback'}
                </span>
              </div>

              {needsSqlAlert && (
                <div
                  className="p-3 rounded-xl text-xs space-y-2 border"
                  style={{
                    backgroundColor: 'var(--t-amber-bg)',
                    color: 'var(--t-amber-text)',
                    borderColor: 'var(--t-amber-border)',
                  }}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {syncStatus.keyIssue === 'anon'
                        ? 'កំពុងប្រើ Anon/Publishable Key។ សូមប្តូរទៅ SUPABASE_SERVICE_ROLE_KEY ក្នុង Server Env។'
                        : syncStatus.schemaMissing
                        ? 'មិនទាន់មានតារាង POS ក្នុង Supabase ទេ។ សូមចម្លង SQL ខាងក្រោមទៅ Run ក្នុង Supabase SQL Editor។'
                        : 'Supabase Permission Denied — សូមពិនិត្យ RLS និង grants ក្នុង SQL Editor។'}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="theme-surface-2 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer"
                  style={{ color: 'var(--t-text-1)', borderColor: 'var(--t-border-1)' }}
                >
                  {copiedSql ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedSql ? 'បានចម្លង SQL!' : 'ចម្លង SQL'}</span>
                </button>

                {activeBranch && (
                  <>
                    <button
                      type="button"
                      onClick={handlePull}
                      disabled={busySync}
                      className="theme-surface-2 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                      style={{ color: 'var(--t-accent)' }}
                    >
                      <CloudDownload className="w-4 h-4" />
                      <span>ទាញពី Cloud</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPushOpen(true)}
                      disabled={busySync}
                      className="theme-cta flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <CloudUpload className="w-4 h-4" />
                      <span>Mirror Push ទៅ Cloud</span>
                    </button>
                  </>
                )}
              </div>

              {syncMsg && (
                <p className="text-xs font-medium" style={{ color: 'var(--t-accent)' }}>
                  {syncMsg}
                </p>
              )}
            </section>

            {/* JSON Backup Export / Restore (only when inside a branch) */}
            {activeBranch && currentSnapshot && (
              <section className="theme-surface-2 rounded-2xl p-4 space-y-3">
                <h4 className="text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
                  បម្រុងទុក JSON ({activeBranchName || activeBranch})
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="theme-surface-2 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{ color: 'var(--t-text-1)' }}
                  >
                    <Download className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                    <span>ទាញយក JSON Backup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="theme-surface-2 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                    style={{ color: 'var(--t-text-1)' }}
                  >
                    <Upload className="w-4 h-4" style={{ color: 'var(--t-emerald-text)' }} />
                    <span>ស្ដារពី JSON Backup</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </div>
              </section>
            )}

            {/* 4-Theme Selector */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
                <Palette className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                <span>រចនាប័ទ្ម (4 Themes)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {THEME_ORDER.map((mode) => {
                  const meta = THEME_MAP[mode];
                  const active = themeMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeTheme(mode)}
                      className="flex items-center gap-3 p-3 rounded-2xl border text-left cursor-pointer transition-all"
                      style={{
                        backgroundColor: active ? 'var(--t-accent-soft)' : 'var(--t-surface-2)',
                        borderColor: active ? 'var(--t-accent)' : 'var(--t-border-2)',
                      }}
                    >
                      <span
                        className="w-9 h-9 rounded-xl shrink-0 border border-white/20"
                        style={{
                          background: `linear-gradient(135deg, ${meta.swatchBg} 30%, ${meta.swatchPrimary} 75%, ${meta.swatchSecondary} 100%)`,
                        }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate" style={{ color: 'var(--t-text-1)' }}>
                          {meta.label}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--t-text-3)' }}>
                          {meta.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Logout */}
            <div className="pt-2 border-t" style={{ borderColor: 'var(--t-border-2)' }}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 border cursor-pointer"
                style={{
                  backgroundColor: 'var(--t-rose-bg)',
                  color: 'var(--t-rose-text)',
                  borderColor: 'var(--t-rose-border)',
                }}
              >
                <LogOut className="w-4 h-4" />
                <span>ចាកចេញពីគណនី</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmPushOpen}
        title="បញ្ជាក់ Mirror Push ទៅ Cloud"
        message={`សកម្មភាពនេះនឹងជំនួសទិន្នន័យសាខា «${activeBranchName || activeBranch}» នៅលើ Cloud ដោយទិន្នន័យនៅលើឧបករណ៍នេះ។ តើអ្នកពិតជាចង់បន្តមែនទេ?`}
        confirmLabel="រុញទិន្នន័យ"
        tone="warning"
        onConfirm={handleConfirmMirrorPush}
        onCancel={() => setConfirmPushOpen(false)}
      />
    </>
  );
}

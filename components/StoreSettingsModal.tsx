'use client';

import React, { useState } from 'react';
import { StoreSettings } from '@/lib/types';
import {
  exportAllDataAsJson,
  getDeviceName,
  importAllDataFromJson,
  POSBackupPayload,
  setDeviceName,
} from '@/lib/db';
import { compressImageFileToWebP } from '@/lib/imageUtils';
import {
  Check,
  Download,
  QrCode,
  Settings,
  Smartphone,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface StoreSettingsModalProps {
  isOpen: boolean;
  storeSettings: StoreSettings;
  onClose: () => void;
  onSaveSettings: (settings: StoreSettings) => Promise<void>;
  onDataRestored: () => Promise<void>;
}

export default function StoreSettingsModal({
  isOpen,
  storeSettings,
  onClose,
  onSaveSettings,
  onDataRestored,
}: StoreSettingsModalProps) {
  const [storeName, setStoreName] = useState(storeSettings.storeName);
  const [storeSubtitle, setStoreSubtitle] = useState(storeSettings.storeSubtitle);
  const [phone, setPhone] = useState(storeSettings.phone);
  const [address, setAddress] = useState(storeSettings.address);
  const [khqrImage, setKhqrImage] = useState(storeSettings.khqrImage || '');
  const [deviceNameInput, setDeviceNameInput] = useState(() => getDeviceName());

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingQR, setIsUploadingQR] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

  const handleUploadKHQR = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingQR(true);
    setNotice(null);
    try {
      // Keep KHQR crisp up to 600px WebP so bank apps scan reliably
      const compressed = await compressImageFileToWebP(file, 600, 0.85);
      setKhqrImage(compressed);
    } catch {
      setNotice({ type: 'error', text: 'មិនអាចអានរូបភាព KHQR បានទេ។ សូមសាកល្បងរូបភាពផ្សេង។' });
    } finally {
      setIsUploadingQR(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setNotice(null);
    try {
      setDeviceName(deviceNameInput);
      await onSaveSettings({
        ...storeSettings,
        storeName: storeName.trim() || storeSettings.storeName,
        storeSubtitle: storeSubtitle.trim() || storeSettings.storeSubtitle,
        phone: phone.trim(),
        address: address.trim(),
        khqrImage: khqrImage || '',
        updatedAt: Date.now(),
      });
      setNotice({ type: 'success', text: 'បានរក្សាទុកព័ត៌មានហាង និង KHQR រួចរាល់!' });
      setTimeout(() => {
        onClose();
      }, 650);
    } catch {
      setNotice({ type: 'error', text: 'មានបញ្ហាក្នុងការរក្សាទុកព័ត៌មាន។' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportBackup = async () => {
    setNotice(null);
    try {
      const payload = await exportAllDataAsJson();
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chak_mey_pos_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setNotice({ type: 'success', text: 'បានទាញយកឯកសារ Backup (.json) ជោគជ័យ!' });
    } catch {
      setNotice({ type: 'error', text: 'មិនអាច Export ទិន្នន័យបានទេ។' });
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as POSBackupPayload;
      if (!parsed || !Array.isArray(parsed.foods)) {
        throw new Error('Invalid backup structure');
      }

      if (
        !confirm(
          `តើលោកអ្នកពិតជាចង់ស្ដារទិន្នន័យពីឯកសារនេះមែនទេ? (${parsed.foods.length} មុខម្ហូប, ${
            parsed.receipts?.length || 0
          } វិក្កយបត្រ) — ទិន្នន័យបច្ចុប្បន្នលើម៉ាស៊ីននេះនឹងត្រូវជំនួស។`
        )
      ) {
        e.target.value = '';
        return;
      }

      await importAllDataFromJson(parsed);
      await onDataRestored();
      setNotice({ type: 'success', text: 'បានស្ដារទិន្នន័យពី Backup ជោគជ័យ!' });
    } catch {
      setNotice({ type: 'error', text: 'ឯកសារ Backup មិនត្រឹមត្រូវ ឬខូចទម្រង់ JSON។' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 max-h-[94vh] overflow-y-auto my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-neutral-100">
                ការកំណត់ហាង, KHQR & Backup
              </h3>
              <p className="text-xs text-stone-500 dark:text-neutral-400">
                ព័ត៌មានហាងលើវិក្កយបត្រ រូប KHQR និងរក្សាទុក/ស្ដារទិន្នន័យ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notice banner */}
        {notice && (
          <div
            className={`p-3 rounded-xl text-xs sm:text-sm font-semibold border ${
              notice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300'
            }`}
          >
            {notice.text}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          {/* Store Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
              <Store className="w-4 h-4" />
              <span>ព័ត៌មានអាហារដ្ឋាន</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-neutral-300 block">
                  ឈ្មោះហាង:
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full h-11 bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-neutral-300 block">
                  លេខទូរស័ព្ទ:
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="012 345 678"
                  className="w-full h-11 bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-stone-700 dark:text-neutral-300 block">
                អាសយដ្ឋាន:
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="មហាវិថីព្រះមុនីវង្ស រាជធានីភ្នំពេញ"
                className="w-full h-11 bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-neutral-300 block">
                  ឈ្មោះភាសាអង់គ្លេស (Subtitle):
                </label>
                <input
                  type="text"
                  value={storeSubtitle}
                  onChange={(e) => setStoreSubtitle(e.target.value)}
                  className="w-full h-11 bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-neutral-300 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 text-stone-500" />
                  <span>ឈ្មោះឧបករណ៍ (Device Name):</span>
                </label>
                <input
                  type="text"
                  value={deviceNameInput}
                  onChange={(e) => setDeviceNameInput(e.target.value)}
                  placeholder="ឧ. ទូរស័ព្ទគិតលុយ ១, បុគ្គលិក A"
                  className="w-full h-11 bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* KHQR Upload Section */}
          <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-neutral-850 border border-stone-200 dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-neutral-200">
                <QrCode className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>រូបភាព KHQR សម្រាប់ស្កេនគិតលុយ</span>
              </div>
              {khqrImage && (
                <button
                  type="button"
                  onClick={() => setKhqrImage('')}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ដករូបចេញ</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-24 h-24 rounded-xl bg-white border border-stone-300 dark:border-neutral-700 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                {khqrImage ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={khqrImage}
                    alt="KHQR Preview"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <QrCode className="w-10 h-10 text-stone-300" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <p className="text-[11px] sm:text-xs text-stone-500 dark:text-neutral-400">
                  Upload រូប KHQR (ABA / ACLEDA / Bakong) ដើម្បីបង្ហាញឱ្យភ្ញៀវស្កេនភ្លាមៗពេលគិតលុយ។
                </p>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-neutral-900 hover:bg-stone-100 dark:hover:bg-neutral-800 border border-stone-300 dark:border-neutral-700 text-xs font-bold text-stone-800 dark:text-neutral-200 cursor-pointer transition-colors shadow-xs">
                  <Upload className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>{isUploadingQR ? 'កំពុងបង្រួមរូប...' : 'Upload រូប KHQR'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadKHQR}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Save Store Settings CTA */}
          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-neutral-950 font-extrabold text-sm transition-colors shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 min-h-[46px]"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកការកំណត់ហាង'}</span>
          </button>
        </form>

        {/* Backup & Restore JSON Section */}
        <div className="pt-3 border-t border-stone-200 dark:border-neutral-800 space-y-2.5">
          <div className="text-xs font-bold text-stone-800 dark:text-neutral-200">
            បម្រុងទុក និងស្ដារទិន្នន័យ (Backup / Restore JSON)
          </div>
          <p className="text-[11px] text-stone-500 dark:text-neutral-400">
            ទាញយកទិន្នន័យទាំងអស់ (មុខម្ហូប, តុ, ការកុម្ម៉ង់, វិក្កយបត្រ, KHQR) ជាឯកសារ .json ទុកការពារបាត់បង់ ឬផ្ទេរទៅម៉ាស៊ីនថ្មី។
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-stone-300 dark:border-neutral-700 text-stone-800 dark:text-neutral-200 text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Export (.json)</span>
            </button>

            <label className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-stone-300 dark:border-neutral-700 text-stone-800 dark:text-neutral-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors min-h-[44px]">
              <Upload className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Import (.json)</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}

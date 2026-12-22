'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Edit2,
  FolderPlus,
  Layers,
  Trash2,
  X,
} from 'lucide-react';
import type { FoodItem } from '@/lib/types';
import ConfirmDialog from './ConfirmDialog';

interface CategoryManagerModalProps {
  isOpen: boolean;
  categories: string[];
  foodItems: FoodItem[];
  onClose: () => void;
  onAddCategory: (name: string) => { ok: boolean; error?: string };
  onRenameCategory: (oldName: string, newName: string) => { ok: boolean; error?: string };
  onDeleteCategory: (name: string, fallbackCategory?: string) => { ok: boolean; error?: string };
}

export default function CategoryManagerModal({
  isOpen,
  categories,
  foodItems,
  onClose,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: CategoryManagerModalProps) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addError, setAddError] = useState('');

  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [editError, setEditError] = useState('');

  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [fallbackTarget, setFallbackTarget] = useState<string>('');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const vv = window.visualViewport;
    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        setViewportHeight(vv ? Math.round(vv.height) : window.innerHeight);
      });
    };
    scheduleUpdate();
    if (vv) {
      vv.addEventListener('resize', scheduleUpdate);
      vv.addEventListener('scroll', scheduleUpdate);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        vv.removeEventListener('resize', scheduleUpdate);
        vv.removeEventListener('scroll', scheduleUpdate);
      };
    }
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const showFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => {
      setStatusFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const result = onAddCategory(newCategoryName);
    if (!result.ok) {
      setAddError(result.error || 'មិនអាចបន្ថែមប្រភេទបានទេ។');
      return;
    }
    showFeedback(`បានបន្ថែមប្រភេទ «${newCategoryName.trim()}» ដោយជោគជ័យ!`);
    setNewCategoryName('');
  };

  const handleStartEdit = (cat: string) => {
    setEditingCategory(cat);
    setEditingValue(cat);
    setEditError('');
  };

  const handleSaveEdit = () => {
    if (!editingCategory) return;
    setEditError('');
    const result = onRenameCategory(editingCategory, editingValue);
    if (!result.ok) {
      setEditError(result.error || 'មិនអាចកែប្រែប្រភេទបានទេ។');
      return;
    }
    if (editingValue.trim() !== editingCategory) {
      showFeedback(`បានប្ដូរឈ្មោះ «${editingCategory}» ទៅ «${editingValue.trim()}»!`);
    }
    setEditingCategory(null);
    setEditingValue('');
  };

  const handleRequestDelete = (cat: string) => {
    const others = categories.filter((c) => c !== cat);
    setFallbackTarget(others[0] || '');
    setPendingDelete(cat);
  };

  const pendingDeleteCount = pendingDelete
    ? foodItems.filter((f) => f.category === pendingDelete).length
    : 0;

  return (
    <>
      <div
        className="fixed inset-x-0 top-0 z-[70] flex flex-col justify-start sm:justify-center items-center bg-black/80 backdrop-blur-sm p-2.5 sm:p-4 overflow-hidden"
        style={{ height: viewportHeight ? `${viewportHeight}px` : '100dvh' }}
        onClick={onClose}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <div
          className="relative w-full max-w-md bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          style={{
            maxHeight: viewportHeight ? `${Math.max(260, viewportHeight - 20)}px` : 'calc(100dvh - 1.5rem)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Pinned Header */}
          <div className="shrink-0 flex items-center justify-between border-b border-neutral-800 px-4 sm:px-5 py-3 bg-neutral-900">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--t-accent-soft)',
                  borderColor: 'var(--t-accent-soft-border)',
                  color: 'var(--t-accent)',
                }}
              >
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-neutral-100 leading-tight">
                  គ្រប់គ្រងប្រភេទម្ហូប
                </h3>
                <p className="text-[11px] text-neutral-400">
                  បន្ថែម កែប្រែឈ្មោះ ឬលុបប្រភេទ ({categories.length} ប្រភេទ)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
              aria-label="បិទ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Internally Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
            {/* Add New Category Form */}
            <form onSubmit={handleAddSubmit} className="space-y-2">
              <label className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
                <span>បន្ថែមប្រភេទម្ហូបថ្មី</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => {
                    setNewCategoryName(e.target.value);
                    if (addError) setAddError('');
                  }}
                  placeholder="ឧ. ម្ហូបអាំង, គ្រឿងសមុទ្រ..."
                  className="flex-1 min-w-0 bg-neutral-850 border border-neutral-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="shrink-0 px-3.5 py-2 rounded-xl theme-cta text-xs font-bold flex items-center gap-1.5 transition-opacity hover:opacity-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>បន្ថែម</span>
                </button>
              </div>
              {addError && <p className="text-[11px] font-medium text-red-400">{addError}</p>}
            </form>

            {statusFeedback && (
              <div
                className="rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-1.5"
                style={{
                  backgroundColor: 'var(--t-emerald-soft)',
                  borderColor: 'var(--t-emerald-border)',
                  color: 'var(--t-emerald-text)',
                }}
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{statusFeedback}</span>
              </div>
            )}

            {/* Existing Categories List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 px-0.5">
                <span>បញ្ជីប្រភេទម្ហូបបច្ចុប្បន្ន</span>
                <span>ចំនួនមុខ</span>
              </div>

              <div className="space-y-1.5">
                {categories.map((cat) => {
                  const count = foodItems.filter((f) => f.category === cat).length;
                  const isEditingRow = editingCategory === cat;

                  return (
                    <div
                      key={cat}
                      className="rounded-xl border border-neutral-800 bg-neutral-850 p-2.5 space-y-2"
                    >
                      {isEditingRow ? (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              value={editingValue}
                              onChange={(e) => {
                                setEditingValue(e.target.value);
                                if (editError) setEditError('');
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEdit();
                                } else if (e.key === 'Escape') {
                                  setEditingCategory(null);
                                  setEditError('');
                                }
                              }}
                              className="flex-1 min-w-0 bg-neutral-900 border border-amber-500 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-neutral-100 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="px-2.5 py-1.5 rounded-lg theme-cta text-xs font-bold flex items-center gap-1 shrink-0"
                              aria-label={`រក្សាទុក ${cat}`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>រក្សាទុក</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategory(null);
                                setEditError('');
                              }}
                              className="p-1.5 rounded-lg border border-neutral-700 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 shrink-0"
                              aria-label="បោះបង់ការកែប្រែ"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {editError && (
                            <p className="text-[11px] font-medium text-red-400">{editError}</p>
                          )}
                          {count > 0 && (
                            <p className="text-[10px] text-neutral-400">
                              មុខម្ហូបចំនួន {count} មុខក្នុងប្រភេទនេះនឹងត្រូវប្ដូរឈ្មោះតាមដោយស្វ័យប្រវត្តិ។
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs sm:text-sm font-semibold text-neutral-100 truncate">
                              {cat}
                            </span>
                            <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md bg-neutral-900 border border-neutral-700 text-neutral-300 shrink-0">
                              {count} មុខ
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(cat)}
                              className="px-2 py-1 rounded-lg border border-neutral-700 text-neutral-300 hover:text-amber-400 hover:border-amber-500/50 hover:bg-neutral-800 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                              aria-label={`កែប្រែប្រភេទ ${cat}`}
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>កែប្រែ</span>
                            </button>
                            <button
                              type="button"
                              disabled={categories.length <= 1}
                              onClick={() => handleRequestDelete(cat)}
                              className="p-1.5 rounded-lg border border-neutral-700 text-neutral-400 hover:text-red-400 hover:border-red-500/50 hover:bg-neutral-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                              aria-label={`លុបប្រភេទ ${cat}`}
                              title={
                                categories.length <= 1
                                  ? 'ត្រូវតែមានប្រភេទម្ហូបយ៉ាងតិច ១'
                                  : `លុបប្រភេទ ${cat}`
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {pendingDelete && pendingDeleteCount > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5">
                <label className="text-[11px] font-semibold text-amber-300 block">
                  ជ្រើសប្រភេទជំនួសសម្រាប់មុខម្ហូប {pendingDeleteCount} មុខពេលលុប «{pendingDelete}»:
                </label>
                <select
                  value={fallbackTarget}
                  onChange={(e) => setFallbackTarget(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-amber-500"
                >
                  {categories
                    .filter((c) => c !== pendingDelete)
                    .map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t border-neutral-800 px-4 sm:px-5 py-3 bg-neutral-900">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl border border-neutral-700 bg-neutral-850 hover:bg-neutral-800 text-neutral-100 text-xs font-bold transition-colors"
            >
              រួចរាល់ / បិទ
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="បញ្ជាក់ការលុបប្រភេទម្ហូប"
        message={
          pendingDelete
            ? `តើលោកអ្នកពិតជាចង់លុបប្រភេទ «${pendingDelete}» នេះមែនទេ?`
            : ''
        }
        warningText={
          pendingDeleteCount > 0
            ? `មុខម្ហូបចំនួន ${pendingDeleteCount} មុខនឹងត្រូវផ្លាស់ប្ដូរទៅប្រភេទ «${fallbackTarget || categories.find((c) => c !== pendingDelete) || ''}» ដោយស្វ័យប្រវត្តិ។`
            : 'ប្រភេទនេះមិនទាន់មានមុខម្ហូបទេ អាចលុបបានដោយសុវត្ថិភាព។'
        }
        confirmLabel="បញ្ជាក់លុប"
        cancelLabel="បោះបង់"
        variant="danger"
        onConfirm={() => {
          if (!pendingDelete) return;
          const res = onDeleteCategory(pendingDelete, fallbackTarget);
          if (res.ok) {
            showFeedback(`បានលុបប្រភេទ «${pendingDelete}» រួចរាល់!`);
          }
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}

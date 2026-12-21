'use client';

import React from 'react';
import { FoodItem } from '@/lib/types';
import { formatKHR } from '@/lib/data';
import { Check, Delete, Minus, Plus, StickyNote, Trash2, X } from 'lucide-react';

export const COMMON_ORDER_NOTES = [
  'មិនហិរ',
  'ថែមបាយ',
  'ផ្អែមតិច',
  'ទឹកកកតិច',
  'ថែមពង',
  'ខ្ចប់',
  'មិនដាក់ខ្ទឹម',
  'មិនដាក់ប៊ីចេង',
  'ហិរតិចៗ',
  'ហិរខ្លាំង',
  'ស៊ុបក្ដៅ',
  'ទឹកកកច្រើន',
];

export function toggleNoteChip(currentNote: string, chip: string): string {
  const parts = currentNote
    .split(/[,，\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const existingIdx = parts.findIndex((p) => p.toLowerCase() === chip.toLowerCase());
  if (existingIdx >= 0) {
    parts.splice(existingIdx, 1);
    return parts.join(', ');
  } else {
    parts.push(chip);
    return parts.join(', ');
  }
}

interface SalesCardProps {
  salesCardRef: React.RefObject<HTMLDivElement | null>;
  currentTableName: string;
  activeFood: FoodItem | null;
  activeQuantity: number;
  activeNote: string;
  editingOrderItemId: string | null;
  isCatalogCollapsed: boolean;
  onCloseCard: () => void;
  onOpenCatalog: () => void;
  onQuantityChange: (qty: number) => void;
  onSetIsNewQuantityInput: (isNew: boolean) => void;
  onKeypadPress: (digit: string) => void;
  onKeypadBackspace: () => void;
  onKeypadClear: () => void;
  onDecreaseQuantity: () => void;
  onIncreaseQuantity: () => void;
  onNoteChange: (note: string) => void;
  onSaveToBill: () => void;
  onRemoveFromBill: () => void;
}

export default function SalesCard({
  salesCardRef,
  currentTableName,
  activeFood,
  activeQuantity,
  activeNote,
  editingOrderItemId,
  isCatalogCollapsed,
  onCloseCard,
  onOpenCatalog,
  onQuantityChange,
  onSetIsNewQuantityInput,
  onKeypadPress,
  onKeypadBackspace,
  onKeypadClear,
  onDecreaseQuantity,
  onIncreaseQuantity,
  onNoteChange,
  onSaveToBill,
  onRemoveFromBill,
}: SalesCardProps) {
  const activeSubtotal = activeFood ? activeFood.sellingPrice * activeQuantity : 0;
  const activeProfit = activeFood
    ? (activeFood.sellingPrice - activeFood.costPrice) * activeQuantity
    : 0;
  const isEditingExistingRow = Boolean(editingOrderItemId);

  return (
    <div
      ref={salesCardRef}
      className={`border rounded-2xl p-4 sm:p-5 shadow-md transition-all ${
        activeFood
          ? 'bg-white dark:bg-neutral-850 border-amber-500/70 dark:border-amber-500/60 ring-1 ring-amber-500/20'
          : 'bg-white/90 dark:bg-neutral-850/60 border-stone-200 dark:border-neutral-800'
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-neutral-800">
        <div className="flex items-center gap-2">
          <span className="text-sm sm:text-base font-bold text-stone-800 dark:text-neutral-200">
            កាតលក់សម្រាប់:{' '}
            <span className="text-amber-600 dark:text-amber-400">{currentTableName}</span>
          </span>
          {isEditingExistingRow && (
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-400 font-bold dark:border-emerald-500/30">
              កំពុងកែប្រែក្នុង {currentTableName}
            </span>
          )}
        </div>
        {activeFood && (
          <button
            type="button"
            onClick={onCloseCard}
            className="text-xs sm:text-sm text-stone-500 hover:text-stone-900 dark:text-neutral-400 dark:hover:text-neutral-200 font-medium"
          >
            បិទកាត
          </button>
        )}
      </div>

      {activeFood ? (
        <div className="mt-3.5 space-y-3.5">
          {/* Horizontal dish header */}
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-stone-100 dark:bg-neutral-900 overflow-hidden shrink-0 border border-stone-200 dark:border-neutral-700 shadow">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeFood.image}
                alt={activeFood.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-base sm:text-lg font-bold text-stone-900 dark:text-neutral-100 truncate">
                {activeFood.name}
              </h4>
              <div className="flex items-center gap-2 text-xs sm:text-sm text-stone-500 dark:text-neutral-400 mt-0.5">
                <span>{activeFood.category}</span>
                <span>·</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400 tabular-nums text-sm sm:text-base">
                  {formatKHR(activeFood.sellingPrice)}
                </span>
              </div>
            </div>
          </div>

          {/* Quantity Controls: Editable Box with -/+ Stepper & Numeric Keypad */}
          <div className="bg-stone-50 dark:bg-neutral-900/80 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-stone-200 dark:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm text-stone-700 dark:text-neutral-200 font-bold">
                ចំនួនកុម្ម៉ង់:
              </span>
              <button
                type="button"
                onClick={onKeypadClear}
                className="text-xs sm:text-sm text-amber-600 hover:text-amber-700 dark:text-amber-400/90 dark:hover:text-amber-300 font-bold transition-colors"
                title="កំណត់ចំនួនទៅ 1 វិញ"
              >
                កំណត់ឡើងវិញ (1)
              </button>
            </div>

            {/* Editable input box with large - and + */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onDecreaseQuantity}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white hover:bg-stone-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 active:scale-95 text-stone-900 dark:text-neutral-100 flex items-center justify-center font-black text-xl sm:text-2xl border border-stone-300 dark:border-neutral-700 transition-all shrink-0 shadow-sm"
                title="បន្ថយចំនួន (-)"
              >
                <Minus className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <input
                type="number"
                min="1"
                value={activeQuantity}
                onFocus={() => onSetIsNewQuantityInput(false)}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  onQuantityChange(isNaN(val) || val < 1 ? 1 : val);
                  onSetIsNewQuantityInput(false);
                }}
                className="flex-1 h-12 sm:h-14 text-center bg-white dark:bg-neutral-950 border border-stone-300 dark:border-neutral-700 focus:border-amber-500 rounded-xl sm:rounded-2xl px-3 text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums focus:outline-none transition-colors shadow-inner"
              />

              <button
                type="button"
                onClick={onIncreaseQuantity}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white hover:bg-stone-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 active:scale-95 text-stone-900 dark:text-neutral-100 flex items-center justify-center font-black text-xl sm:text-2xl border border-stone-300 dark:border-neutral-700 transition-all shrink-0 shadow-sm"
                title="បង្កើនចំនួន (+)"
              >
                <Plus className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>

            {/* Numeric Keypad (1-9, 0, 00, Delete) */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => onKeypadPress(digit)}
                  className="py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white hover:bg-stone-100 dark:bg-neutral-900 dark:hover:bg-neutral-800 active:bg-amber-500 active:text-neutral-950 text-stone-900 dark:text-neutral-100 font-bold text-lg sm:text-xl border border-stone-200 hover:border-stone-300 dark:border-neutral-800 dark:hover:border-neutral-700 transition-colors shadow-sm min-h-[48px] sm:min-h-[54px] flex items-center justify-center"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onKeypadPress('0')}
                className="py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white hover:bg-stone-100 dark:bg-neutral-900 dark:hover:bg-neutral-800 active:bg-amber-500 active:text-neutral-950 text-stone-900 dark:text-neutral-100 font-bold text-lg sm:text-xl border border-stone-200 hover:border-stone-300 dark:border-neutral-800 dark:hover:border-neutral-700 transition-colors shadow-sm min-h-[48px] sm:min-h-[54px] flex items-center justify-center"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => onKeypadPress('00')}
                className="py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white hover:bg-stone-100 dark:bg-neutral-900 dark:hover:bg-neutral-800 active:bg-amber-500 active:text-neutral-950 text-stone-900 dark:text-neutral-100 font-bold text-lg sm:text-xl border border-stone-200 hover:border-stone-300 dark:border-neutral-800 dark:hover:border-neutral-700 transition-colors shadow-sm min-h-[48px] sm:min-h-[54px] flex items-center justify-center"
              >
                00
              </button>
              <button
                type="button"
                onClick={onKeypadBackspace}
                title="លុបថយក្រោយ"
                className="py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-white hover:bg-stone-100 dark:bg-neutral-900 dark:hover:bg-neutral-800 active:bg-red-500/20 active:text-red-500 dark:active:text-red-400 text-stone-500 hover:text-stone-900 dark:text-neutral-400 dark:hover:text-neutral-200 border border-stone-200 hover:border-stone-300 dark:border-neutral-800 dark:hover:border-neutral-700 flex items-center justify-center transition-colors shadow-sm min-h-[48px] sm:min-h-[54px]"
              >
                <Delete className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>
          </div>

          {/* Custom Order Item Note */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-stone-700 dark:text-neutral-300 font-semibold">
              <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <StickyNote className="w-4 h-4" />
                <span>ចំណាំមុខម្ហូប (Custom Note):</span>
              </span>
              {activeNote && (
                <button
                  type="button"
                  onClick={() => onNoteChange('')}
                  className="text-stone-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 text-[11px] flex items-center gap-1 transition-colors px-1.5 py-0.5 rounded hover:bg-stone-100 dark:hover:bg-neutral-800"
                  title="លុបចំណាំទាំងអស់"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>សម្អាតចំណាំ</span>
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                value={activeNote}
                onChange={(e) => onNoteChange(e.target.value)}
                placeholder="ចំណាំបន្ថែម (ឧ. មិនហិរ, ថែមបាយ, ផ្អែមតិច...)"
                className="w-full bg-stone-50 dark:bg-neutral-900 border border-stone-300 dark:border-neutral-700 rounded-xl pl-3.5 pr-8 py-2.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-200 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-amber-500 transition-colors"
              />
              {activeNote && (
                <button
                  type="button"
                  onClick={() => onNoteChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:text-neutral-400 dark:hover:text-neutral-200 p-1"
                  title="សម្អាត"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Preset quick-select chips */}
            <div className="space-y-1">
              <div className="text-[11px] text-stone-500 dark:text-neutral-400">
                ជម្រើសពេញនិយម (ចុចដើម្បីដាក់/ដក):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_ORDER_NOTES.map((chip) => {
                  const isSelected = activeNote
                    .split(/[,，\n]+/)
                    .map((s) => s.trim().toLowerCase())
                    .includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => onNoteChange(toggleNoteChip(activeNote, chip))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 border ${
                        isSelected
                          ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700/80 dark:hover:border-neutral-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-neutral-950" />}
                      <span>{chip}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Subtotal & Profit strip */}
          <div className="flex items-center justify-between p-3 bg-stone-50 dark:bg-neutral-900 rounded-xl border border-stone-200 dark:border-neutral-800 text-xs sm:text-sm">
            <div>
              <span className="text-stone-500 dark:text-neutral-400 text-xs block">សរុប:</span>
              <span className="font-extrabold text-stone-900 dark:text-neutral-100 tabular-nums text-sm sm:text-base">
                {formatKHR(activeSubtotal)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-stone-500 dark:text-neutral-400 text-xs block">ចំណេញ:</span>
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums text-sm sm:text-base">
                +{formatKHR(activeProfit)}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5">
            {isEditingExistingRow && (
              <button
                type="button"
                onClick={onRemoveFromBill}
                className="px-4 py-3 rounded-xl sm:rounded-2xl border border-red-300 dark:border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 min-h-[48px]"
                title="លុបចេញ"
              >
                <Trash2 className="w-4 h-4" />
                <span>លុបចេញ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSaveToBill}
              className="flex-1 flex items-center justify-center gap-2 px-5 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-amber-500 hover:bg-amber-600 text-neutral-950 text-sm sm:text-base font-bold transition-colors shadow-lg shadow-amber-500/20 min-h-[48px]"
            >
              <Check className="w-5 h-5" />
              <span>
                {isEditingExistingRow
                  ? `រក្សាទុកការកែប្រែ (${currentTableName})`
                  : `បន្ថែមចូល ${currentTableName}`}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="py-8 text-center text-xs sm:text-sm text-stone-500 dark:text-neutral-400 space-y-3">
          <p>សូមជ្រើសរើសមុខម្ហូបពីបញ្ជីដើម្បីកុម្ម៉ង់</p>
          {isCatalogCollapsed && (
            <button
              type="button"
              onClick={onOpenCatalog}
              className="px-4 py-2.5 rounded-xl bg-amber-500 text-neutral-950 font-bold text-xs sm:text-sm shadow-md"
            >
              + បើកបញ្ជីម្ហូប (៣ ជួរ)
            </button>
          )}
        </div>
      )}
    </div>
  );
}

'use client';

import React from 'react';
import { OrderItem } from '@/lib/types';
import { formatKHR } from '@/lib/data';
import {
  CheckCheck,
  ChevronRight,
  Clock,
  Edit2,
  Edit3,
  MessageSquarePlus,
  Receipt,
  RotateCcw,
  StickyNote,
  Trash2,
  TrendingUp,
  UserPlus,
} from 'lucide-react';

interface BillTableProps {
  currentTableName: string;
  orders: OrderItem[];
  editingOrderItemId: string | null;
  totalAmount: number;
  totalProfit: number;
  onResetTableNewGuest: () => void;
  onClearBill: () => void;
  onToggleItemServed: (item: OrderItem) => void;
  onMarkAllServed: () => void;
  onOpenNoteModal: (item: OrderItem) => void;
  onEditItem: (item: OrderItem) => void;
  onDeleteItem: (orderItemId: string) => void;
  onOpenCheckout: () => void;
}

export default function BillTable({
  currentTableName,
  orders,
  editingOrderItemId,
  totalAmount,
  totalProfit,
  onResetTableNewGuest,
  onClearBill,
  onToggleItemServed,
  onMarkAllServed,
  onOpenNoteModal,
  onEditItem,
  onDeleteItem,
  onOpenCheckout,
}: BillTableProps) {
  const newItemsCount = orders.filter((it) => (it.status || 'new') === 'new').length;

  return (
    <div className="bg-white dark:bg-neutral-850 border border-stone-200 dark:border-neutral-800 rounded-2xl shadow-sm flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3.5 border-b border-stone-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2 bg-stone-50 dark:bg-neutral-900/50">
        <div className="flex items-center gap-2">
          <Receipt className="w-5 h-5 text-amber-600 dark:text-amber-500 shrink-0" />
          <span className="text-sm sm:text-base font-bold text-stone-900 dark:text-neutral-100">
            បញ្ជីលក់: <span className="text-amber-600 dark:text-amber-400">{currentTableName}</span>
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-200 dark:bg-neutral-800 text-stone-700 dark:text-neutral-300 font-mono font-bold">
            {orders.length} មុខ
          </span>
          {newItemsCount > 0 && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-500/40 font-bold">
              ថ្មី {newItemsCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {newItemsCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllServed}
              className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1 transition-colors shadow-sm min-h-[36px]"
              title="សម្គាល់ថាមុខម្ហូបទាំងអស់បានបញ្ជូន/លើកជូនភ្ញៀវរួច"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>លើកជូនរួចទាំងអស់</span>
            </button>
          )}

          {/* Reset Table button */}
          <button
            type="button"
            onClick={onResetTableNewGuest}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors shadow-sm min-h-[36px]"
            title="បញ្ចប់ការលក់ រួចសម្អាតតុសម្រាប់ភ្ញៀវថ្មី"
          >
            <UserPlus className="w-4 h-4" />
            <span>រៀបតុថ្មី</span>
          </button>

          {orders.length > 0 && (
            <button
              type="button"
              onClick={onClearBill}
              className="p-2 rounded-xl text-stone-500 hover:text-red-600 hover:bg-stone-200/70 dark:text-neutral-400 dark:hover:text-red-400 dark:hover:bg-neutral-800 transition-colors text-xs sm:text-sm flex items-center gap-1"
              title="សំអាតបុងចោល"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">សំអាត</span>
            </button>
          )}
        </div>
      </div>

      {/* Bill Table */}
      <div className="overflow-x-auto max-h-96 overflow-y-auto scrollbar-thin">
        {orders.length === 0 ? (
          <div className="py-12 text-center text-xs sm:text-sm text-stone-500 dark:text-neutral-500 space-y-1">
            <p>មិនទាន់មានមុខម្ហូបក្នុង {currentTableName} នៅឡើយទេ។</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-stone-200 dark:border-neutral-800 text-xs text-stone-500 dark:text-neutral-400 bg-stone-50 dark:bg-neutral-900/40">
                <th className="py-2.5 px-2.5 font-semibold">ល.រ</th>
                <th className="py-2.5 px-2 font-semibold">ឈ្មោះម្ហូប & ស្ថានភាព</th>
                <th className="py-2.5 px-2 font-semibold text-center">ចំនួន</th>
                <th className="py-2.5 px-2 font-semibold text-right">សរុប</th>
                <th className="py-2.5 px-2.5 font-semibold text-center">សកម្មភាព</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-neutral-800/80">
              {orders.map((item, idx) => {
                const rowId = item.id || `${item.itemId}-${idx}`;
                const isServed = item.status === 'served';

                return (
                  <tr
                    key={rowId}
                    className={`hover:bg-stone-50 dark:hover:bg-neutral-800/40 transition-colors ${
                      editingOrderItemId === rowId ? 'bg-amber-50 dark:bg-amber-500/10' : ''
                    }`}
                  >
                    <td className="py-2.5 px-2.5 text-stone-400 dark:text-neutral-500 font-mono text-xs align-top">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-2 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-bold ${
                            isServed
                              ? 'text-stone-600 dark:text-neutral-300'
                              : 'text-stone-900 dark:text-neutral-100'
                          }`}
                        >
                          {item.name}
                        </span>
                        {/* Item Status Badge */}
                        <button
                          type="button"
                          onClick={() => onToggleItemServed(item)}
                          title={
                            isServed
                              ? 'បានបញ្ជូន/លើកជូនភ្ញៀវរួច (ចុចដើម្បីប្តូរទៅ ថ្មី)'
                              : 'ទើបបន្ថែមថ្មី (ចុចដើម្បីសម្គាល់ថា លើកជូនភ្ញៀវរួច)'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border transition-all active:scale-95 ${
                            isServed
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40'
                              : 'bg-sky-100 text-sky-800 border-sky-300 hover:bg-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/40 dark:hover:bg-sky-500/30'
                          }`}
                        >
                          {isServed ? (
                            <>
                              <CheckCheck className="w-3 h-3" />
                              <span>លើកជូនរួច</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3" />
                              <span>ថ្មី</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="text-[11px] text-stone-500 dark:text-neutral-400 tabular-nums mt-0.5">
                        {formatKHR(item.sellingPrice)} / ឯកតា
                      </div>

                      {/* Note badge / add note button */}
                      {item.note ? (
                        <button
                          type="button"
                          onClick={() => onOpenNoteModal(item)}
                          className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border-amber-500/35 dark:text-amber-300 text-xs font-semibold transition-colors group text-left max-w-full"
                          title="ចុចដើម្បីកែប្រែចំណាំ"
                        >
                          <StickyNote className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="truncate">*{item.note}</span>
                          <Edit3 className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100 shrink-0 ml-0.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenNoteModal(item)}
                          className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-dashed border-stone-300 hover:border-amber-500 text-stone-500 hover:text-amber-700 hover:bg-amber-50/70 dark:border-neutral-700 dark:hover:border-amber-500/60 dark:text-neutral-400 dark:hover:text-amber-300 dark:hover:bg-neutral-800/60 text-[11px] transition-colors"
                          title="បន្ថែមចំណាំលើម្ហូបនេះ (ឧ. មិនហិរ, ថែមបាយ)"
                        >
                          <MessageSquarePlus className="w-3 h-3 text-stone-400 dark:text-neutral-500" />
                          <span>+ ចំណាំ</span>
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-center font-black tabular-nums text-sm sm:text-base text-stone-900 dark:text-neutral-100 align-top">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold tabular-nums text-xs sm:text-sm text-stone-900 dark:text-neutral-100 align-top">
                      {formatKHR(item.sellingPrice * item.quantity)}
                    </td>
                    <td className="py-2.5 px-2.5 text-center align-top">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleItemServed(item)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            isServed
                              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15'
                              : 'text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-500/15'
                          }`}
                          title={isServed ? 'បានលើកជូនភ្ញៀវរួច' : 'សម្គាល់ថាបានលើកជូនភ្ញៀវរួច'}
                        >
                          <CheckCheck className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="p-1.5 rounded-lg text-stone-500 dark:text-neutral-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-stone-100 dark:hover:bg-neutral-800 transition-colors"
                          title="កែប្រែមុខម្ហូប"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(rowId)}
                          className="p-1.5 rounded-lg text-stone-500 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-neutral-800 transition-colors"
                          title="លុប"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Bill Summary Footer */}
      {orders.length > 0 && (
        <div className="p-4 bg-stone-50 dark:bg-neutral-900 border-t border-stone-200 dark:border-neutral-800 space-y-3">
          <div className="space-y-1.5 text-xs sm:text-sm">
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
              <span className="flex items-center gap-1.5 font-semibold text-xs sm:text-sm">
                <TrendingUp className="w-4 h-4" />
                សរុបចំណេញ:
              </span>
              <span className="tabular-nums font-bold font-mono">
                +{formatKHR(totalProfit)} ({((totalProfit / (totalAmount || 1)) * 100).toFixed(0)}%)
              </span>
            </div>

            <div className="flex items-baseline justify-between border-t border-stone-200 dark:border-neutral-800 pt-2 text-stone-900 dark:text-neutral-100">
              <div>
                <span className="text-base sm:text-lg font-bold">
                  សរុបបុង {currentTableName}:
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
                {formatKHR(totalAmount)}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onResetTableNewGuest}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 sm:py-4 px-4 rounded-xl sm:rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm sm:text-base transition-colors shadow-lg shadow-emerald-600/20 min-h-[50px] sm:min-h-[54px]"
              title="បញ្ចប់ការលក់ រួចសម្អាតតុសម្រាប់ភ្ញៀវថ្មី"
            >
              <UserPlus className="w-5 h-5" />
              <span>រៀបតុថ្មី (ភ្ញៀវថ្មី)</span>
            </button>

            <button
              type="button"
              onClick={onOpenCheckout}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 sm:py-4 px-4 rounded-xl sm:rounded-2xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-extrabold text-sm sm:text-base transition-colors shadow-lg shadow-amber-500/20 min-h-[50px] sm:min-h-[54px]"
            >
              <Receipt className="w-5 h-5" />
              <span>គិតលុយ & បោះពុម្ព</span>
              <ChevronRight className="w-5 h-5 ml-auto hidden sm:inline" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

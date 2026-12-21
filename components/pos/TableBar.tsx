'use client';

import React, { useMemo, useState } from 'react';
import { OrderItem, RestaurantTable } from '@/lib/types';
import { formatKHR } from '@/lib/data';
import {
  ArrowRightLeft,
  CheckCircle2,
  PlusCircle,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';

interface TableBarProps {
  tables: RestaurantTable[];
  ordersByTableId: Record<string, OrderItem[]>;
  activeTableId: string;
  resetTableSuccessMsg: string | null;
  onDismissSuccessMsg: () => void;
  onSelectTable: (tableId: string) => void;
  onAddTable: (tableName: string) => void;
  onDeleteTable: (tableId: string) => void;
  onTransferTable: (fromTableId: string, toTableId: string) => void;
  onResetTableNewGuest: (tableId: string) => void;
}

export default function TableBar({
  tables,
  ordersByTableId,
  activeTableId,
  resetTableSuccessMsg,
  onDismissSuccessMsg,
  onSelectTable,
  onAddTable,
  onDeleteTable,
  onTransferTable,
  onResetTableNewGuest,
}: TableBarProps) {
  const [tableStatusFilter, setTableStatusFilter] = useState<'all' | 'occupied' | 'vacant'>('all');
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [newTableName, setNewTableName] = useState('');

  // Delete table modal
  const [isDeletingTableModal, setIsDeletingTableModal] = useState(false);
  const [tableToDeleteId, setTableToDeleteId] = useState<string>('');

  // Transfer table modal (ប្តូរតុ / ផ្ទេរតុ)
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState<string>('');

  const activeTable = useMemo(
    () => tables.find((t) => t.id === activeTableId) || tables[0],
    [tables, activeTableId]
  );

  const activeItems = useMemo(
    () => (activeTable ? ordersByTableId[activeTable.id] || [] : []),
    [activeTable, ordersByTableId]
  );

  const overallStats = useMemo(() => {
    let occupied = 0;
    let totalUnpaid = 0;
    tables.forEach((tbl) => {
      const items = ordersByTableId[tbl.id] || [];
      if (items.length > 0) {
        occupied++;
        totalUnpaid += items.reduce((acc, it) => acc + it.sellingPrice * it.quantity, 0);
      }
    });
    return {
      occupied,
      totalUnpaid,
      vacant: Math.max(0, tables.length - occupied),
    };
  }, [tables, ordersByTableId]);

  const filteredTables = useMemo(() => {
    if (tableStatusFilter === 'occupied') {
      return tables.filter((tbl) => (ordersByTableId[tbl.id]?.length || 0) > 0);
    }
    if (tableStatusFilter === 'vacant') {
      return tables.filter((tbl) => (ordersByTableId[tbl.id]?.length || 0) === 0);
    }
    return tables;
  }, [tables, tableStatusFilter, ordersByTableId]);

  const handleSubmitAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableName.trim()) return;
    onAddTable(newTableName.trim());
    setNewTableName('');
    setIsAddingTable(false);
  };

  const handleOpenDeleteModal = () => {
    setTableToDeleteId(activeTable?.id || tables[0]?.id || '');
    setIsDeletingTableModal(true);
  };

  const handleOpenTransferModal = () => {
    if (!activeTable || activeItems.length === 0) return;
    const otherTables = tables.filter((t) => t.id !== activeTable.id);
    const firstVacant = otherTables.find((t) => (ordersByTableId[t.id]?.length || 0) === 0);
    setTransferTargetId(firstVacant?.id || otherTables[0]?.id || '');
    setIsTransferModalOpen(true);
  };

  const handleConfirmTransfer = () => {
    if (!activeTable || !transferTargetId || transferTargetId === activeTable.id) return;
    onTransferTable(activeTable.id, transferTargetId);
    setIsTransferModalOpen(false);
  };

  const targetTableToDelete = tables.find((t) => t.id === tableToDeleteId);
  const transferOtherTables = tables.filter((t) => t.id !== activeTable?.id);
  const transferTargetTable = tables.find((t) => t.id === transferTargetId);
  const transferTargetItemsCount = transferTargetId
    ? (ordersByTableId[transferTargetId] || []).length
    : 0;

  return (
    <div className="bg-white dark:bg-neutral-850 border border-stone-200 dark:border-neutral-800 rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 shadow-sm space-y-2.5">
      {/* Header: Status Summary & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        {/* Status info & filters */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm">
            <span className="font-bold text-stone-900 dark:text-neutral-100">Tab តុ:</span>
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              កំពុងលក់ <span className="font-bold">{overallStats.occupied}</span> តុ • សរុប{' '}
              <span className="font-bold font-mono">{formatKHR(overallStats.totalUnpaid)}</span>
            </span>
          </div>

          {/* Filter pills */}
          <div className="flex items-center gap-1.5 ml-0.5">
            <button
              type="button"
              onClick={() => setTableStatusFilter('all')}
              className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all border min-h-[36px] sm:min-h-[40px] flex items-center justify-center ${
                tableStatusFilter === 'all'
                  ? 'bg-stone-900 text-white border-stone-900 dark:bg-neutral-200 dark:text-neutral-950 dark:border-neutral-300 shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:text-stone-900 border-stone-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200 dark:border-neutral-800'
              }`}
            >
              ទាំងអស់ ({tables.length})
            </button>

            <button
              type="button"
              onClick={() => setTableStatusFilter('occupied')}
              className={`flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all border min-h-[36px] sm:min-h-[40px] ${
                tableStatusFilter === 'occupied'
                  ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-sm'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-300 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-900/40 dark:border-amber-500/40'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 animate-pulse" />
              <span>មានភ្ញៀវ ({overallStats.occupied})</span>
            </button>

            <button
              type="button"
              onClick={() => setTableStatusFilter('vacant')}
              className={`flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all border min-h-[36px] sm:min-h-[40px] ${
                tableStatusFilter === 'vacant'
                  ? 'bg-emerald-600 text-white border-emerald-500 dark:border-emerald-400 shadow-sm'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-300 dark:bg-emerald-950/30 dark:text-emerald-300 dark:hover:bg-emerald-900/40 dark:border-emerald-500/40'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              <span>ទំនេរ ({overallStats.vacant})</span>
            </button>
          </div>
        </div>

        {/* Action buttons: Transfer Table, Reset Table, Delete Table, Add Table */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Transfer Table Button (ប្តូរតុ / ផ្ទេរតុ) */}
          <button
            type="button"
            onClick={handleOpenTransferModal}
            disabled={!activeTable || activeItems.length === 0 || tables.length < 2}
            title="ផ្ទេរការកុម្ម៉ង់ពីតុនេះទៅតុផ្សេង"
            className="text-sky-700 hover:text-sky-800 dark:text-sky-400 dark:hover:text-sky-300 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 border border-sky-300 dark:border-sky-500/40 shadow-sm min-h-[36px] sm:min-h-[40px] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>ផ្ទេរតុ</span>
          </button>

          {/* Reset Table Button (រៀបតុថ្មី) */}
          <button
            type="button"
            onClick={() => activeTable && onResetTableNewGuest(activeTable.id)}
            title={`បញ្ចប់ការលក់ "${activeTable?.name || ''}" ហើយរៀបចំសម្រាប់ភ្ញៀវថ្មី`}
            className="text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-500/40 shadow-sm min-h-[36px] sm:min-h-[40px]"
          >
            <UserCheck className="w-4 h-4" />
            <span>រៀបតុថ្មី</span>
          </button>

          {/* Delete Table Button (លុបតុ) */}
          <button
            type="button"
            onClick={handleOpenDeleteModal}
            title="លុបតុចេញពីប្រព័ន្ធ"
            className="text-rose-700 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-300 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-500/40 shadow-sm min-h-[36px] sm:min-h-[40px]"
          >
            <Trash2 className="w-4 h-4" />
            <span>លុបតុ</span>
          </button>

          {/* Add Table Button */}
          <button
            type="button"
            onClick={() => setIsAddingTable(!isAddingTable)}
            className="text-amber-800 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-300 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-500/40 shadow-sm min-h-[36px] sm:min-h-[40px]"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ បន្ថែមតុ</span>
          </button>
        </div>
      </div>

      {/* Success toast notification */}
      {resetTableSuccessMsg && (
        <div className="p-2.5 sm:p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm flex items-center justify-between gap-2 shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{resetTableSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={onDismissSuccessMsg}
            className="text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-200 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tab Strip with color-coded buttons arranged in TWO HORIZONTAL ROWS */}
      <div className="grid grid-rows-2 grid-flow-col gap-2 sm:gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin auto-cols-max items-center">
        {filteredTables.length === 0 ? (
          <div className="row-span-2 text-xs sm:text-sm text-stone-500 dark:text-neutral-400 py-4 px-3 italic flex items-center">
            មិនមានតុស្ថិតក្នុងស្ថានភាពនេះទេ (ចុច &quot;ទាំងអស់&quot; ដើម្បីមើលតុទាំងអស់)
          </div>
        ) : (
          filteredTables.map((tbl) => {
            const items = ordersByTableId[tbl.id] || [];
            const isOccupied = items.length > 0;
            const isSelected = tbl.id === activeTable?.id;
            const tableTotal = items.reduce(
              (acc, it) => acc + it.sellingPrice * it.quantity,
              0
            );

            return (
              <div key={tbl.id} className="relative group/tbl flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectTable(tbl.id)}
                  className={`group flex items-center gap-2.5 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl sm:rounded-2xl text-sm sm:text-base font-bold whitespace-nowrap transition-all duration-150 border min-h-[46px] sm:min-h-[50px] shadow-sm ${
                    isSelected
                      ? isOccupied
                        ? 'bg-amber-500 text-neutral-950 border-amber-500 dark:border-amber-400 shadow-md shadow-amber-500/25 ring-2 ring-amber-400/60 dark:ring-amber-300'
                        : 'bg-emerald-600 text-white border-emerald-600 dark:border-emerald-400 shadow-md shadow-emerald-600/25 ring-2 ring-emerald-400/60 dark:ring-emerald-300'
                      : isOccupied
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 dark:text-amber-300 dark:border-amber-500/60'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-500/40'
                  }`}
                >
                  {/* Status dot */}
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isSelected
                        ? isOccupied
                          ? 'bg-neutral-950'
                          : 'bg-white'
                        : isOccupied
                        ? 'bg-amber-500 dark:bg-amber-400 ring-2 ring-amber-400/40 animate-pulse'
                        : 'bg-emerald-500 dark:bg-emerald-400 ring-2 ring-emerald-400/40'
                    }`}
                  />

                  <span>{tbl.name}</span>

                  {isOccupied ? (
                    <span
                      className={`text-xs sm:text-sm px-2.5 py-0.5 rounded-lg font-bold tabular-nums flex items-center gap-1 ${
                        isSelected
                          ? 'bg-neutral-950 text-amber-300'
                          : 'bg-amber-500 text-neutral-950'
                      }`}
                    >
                      <span>{items.length} មុខ</span>
                      <span>·</span>
                      <span>{formatKHR(tableTotal)}</span>
                    </span>
                  ) : (
                    <span
                      className={`text-xs sm:text-sm px-2.5 py-0.5 rounded-lg font-bold ${
                        isSelected
                          ? 'bg-emerald-700 text-emerald-100'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                      }`}
                    >
                      (ទំនេរ)
                    </span>
                  )}
                </button>

                {/* Quick delete table icon button */}
                {tables.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTable(tbl.id);
                    }}
                    title={`លុប ${tbl.name}`}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-neutral-900 border border-rose-400 dark:border-rose-500/60 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white flex items-center justify-center text-xs opacity-0 group-hover/tbl:opacity-100 transition-opacity shadow-md z-10"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Table inline form */}
      {isAddingTable && (
        <form
          onSubmit={handleSubmitAddTable}
          className="flex items-center gap-2 p-2.5 bg-stone-50 dark:bg-neutral-900 rounded-xl border border-amber-400/60 dark:border-amber-500/40"
        >
          <input
            type="text"
            required
            autoFocus
            value={newTableName}
            onChange={(e) => setNewTableName(e.target.value)}
            placeholder="វាយបញ្ចូលឈ្មោះតុ (ឧ. តុ ៦, តុ VIP, ខ្ចប់)..."
            className="flex-1 bg-white dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs sm:text-sm rounded-xl transition-colors whitespace-nowrap min-h-[40px]"
          >
            បង្កើតតុ
          </button>
          <button
            type="button"
            onClick={() => setIsAddingTable(false)}
            className="p-1.5 text-stone-500 hover:text-stone-800 dark:text-neutral-400 dark:hover:text-neutral-200"
          >
            <X className="w-5 h-5" />
          </button>
        </form>
      )}

      {/* Transfer Table Modal (ប្តូរតុ / ផ្ទេរតុ) */}
      {isTransferModalOpen && activeTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-3">
          <div className="relative w-full max-w-sm bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800 pb-2.5">
              <div className="flex items-center gap-2 text-sky-600 dark:text-sky-400">
                <ArrowRightLeft className="w-5 h-5" />
                <h3 className="text-base font-bold text-stone-900 dark:text-neutral-100">
                  ប្តូរតុ / ផ្ទេរតុ
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="text-stone-500 hover:text-stone-800 dark:text-neutral-400 dark:hover:text-neutral-200 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-xs sm:text-sm flex items-center justify-between">
                <span className="text-stone-600 dark:text-neutral-400">ផ្ទេរពីតុ:</span>
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  {activeTable.name} ({activeItems.length} មុខ)
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-neutral-300 block">
                  ជ្រើសរើសតុថ្មីដែលភ្ញៀវចង់ប្តូរទៅ:
                </label>
                <select
                  value={transferTargetId}
                  onChange={(e) => setTransferTargetId(e.target.value)}
                  className="w-full bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-sky-500"
                >
                  {transferOtherTables.map((tbl) => {
                    const count = (ordersByTableId[tbl.id] || []).length;
                    return (
                      <option key={tbl.id} value={tbl.id}>
                        {tbl.name} {count > 0 ? `(មានភ្ញៀវ ${count} មុខ - រួមបុង)` : '(ទំនេរ)'}
                      </option>
                    );
                  })}
                </select>
              </div>

              {transferTargetItemsCount > 0 && transferTargetTable && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-500/40 text-xs text-amber-800 dark:text-amber-300">
                  តុ &quot;{transferTargetTable.name}&quot; មានមុខម្ហូបរួចហើយ ({transferTargetItemsCount} មុខ)។ មុខម្ហូបពី {activeTable.name} នឹងត្រូវបញ្ចូលរួមគ្នាទៅក្នុង {transferTargetTable.name} ហើយ {activeTable.name} នឹងត្រឡប់ជាទំនេរ។
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 dark:border-neutral-700 text-stone-700 dark:text-neutral-300 hover:bg-stone-100 dark:hover:bg-neutral-800 text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleConfirmTransfer}
                disabled={!transferTargetId}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-xs sm:text-sm font-bold transition-colors shadow-md min-h-[44px]"
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>បញ្ជាក់ផ្ទេរតុ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Table Modal */}
      {isDeletingTableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-3">
          <div className="relative w-full max-w-sm bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800 pb-2.5">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <Trash2 className="w-5 h-5" />
                <h3 className="text-base font-bold text-stone-900 dark:text-neutral-100">
                  លុបតុចេញពីប្រព័ន្ធ
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDeletingTableModal(false)}
                className="text-xs text-stone-500 hover:text-stone-800 dark:text-neutral-400 dark:hover:text-neutral-200 p-1"
              >
                បិទ
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-neutral-300 block">
                ជ្រើសរើសតុដែលត្រូវលុប:
              </label>
              <select
                value={tableToDeleteId}
                onChange={(e) => setTableToDeleteId(e.target.value)}
                className="w-full bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-rose-500"
              >
                {tables.map((tbl) => {
                  const count = (ordersByTableId[tbl.id] || []).length;
                  return (
                    <option key={tbl.id} value={tbl.id}>
                      {tbl.name} {count > 0 ? `(មានកុម្ម៉ង់ ${count} មុខ)` : '(ទំនេរ)'}
                    </option>
                  );
                })}
              </select>

              {targetTableToDelete && (ordersByTableId[targetTableToDelete.id] || []).length > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-300 space-y-1">
                  <span className="font-bold flex items-center gap-1">⚠️ ការព្រមាន:</span>
                  <p>
                    តុ &quot;{targetTableToDelete.name}&quot; កំពុងមានមុខម្ហូបកុម្ម៉ង់ចំនួន{' '}
                    {(ordersByTableId[targetTableToDelete.id] || []).length} មុខ! ការលុបតុក៏នឹងលុបការកុម្ម៉ង់ទាំងអស់ក្នុងតុនេះដែរ។
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsDeletingTableModal(false)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 dark:border-neutral-700 text-stone-700 dark:text-neutral-300 hover:bg-stone-100 dark:hover:bg-neutral-800 text-xs sm:text-sm font-semibold transition-colors min-h-[42px]"
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={() => {
                  if (tableToDeleteId) {
                    onDeleteTable(tableToDeleteId);
                  }
                  setIsDeletingTableModal(false);
                }}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold transition-colors shadow-md shadow-rose-600/20 min-h-[42px]"
              >
                <Trash2 className="w-4 h-4" />
                <span>លុបតុនេះ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

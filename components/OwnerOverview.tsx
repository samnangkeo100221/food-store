'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp,
  Wallet,
  Receipt,
  Table2,
  Store,
  ArrowRight,
  RefreshCw,
  Clock,
  UtensilsCrossed,
  Loader2,
  Database,
} from 'lucide-react';
import type { BranchId, OwnerOverviewPayload } from '@/lib/types';
import { fetchOwnerOverview } from '@/lib/pos-api';
import { KHR_PER_USD, formatKHR, formatUSD } from '@/lib/data';

interface OwnerOverviewProps {
  exchangeRate?: number;
  onSelectBranch: (branchId: BranchId) => void;
  onOpenSettings: () => void;
}

export default function OwnerOverview({
  exchangeRate = KHR_PER_USD,
  onSelectBranch,
  onOpenSettings,
}: OwnerOverviewProps) {
  const [data, setData] = useState<OwnerOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const payload = await fetchOwnerOverview();
      setData(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ទាញទិន្នន័យសរុបបរាជ័យ');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchOwnerOverview()
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'ទាញទិន្នន័យសរុបបរាជ័យ');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        loadOverview(false);
      }
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'var(--t-accent)' }} />
        <p className="text-sm font-medium" style={{ color: 'var(--t-text-3)' }}>
          កំពុងទាញទិន្នន័យសរុបទាំង ២ ហាង...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-3 sm:p-5 space-y-5 pb-12">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold theme-title-gradient">
            ទិដ្ឋភាពសរុបម្ចាស់ហាង (២ ហាង)
          </h2>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--t-text-3)' }}>
            ធ្វើបច្ចុប្បន្នភាពស្វ័យប្រវត្តិរៀងរាល់ ៨ វិនាទី •{' '}
            {data?.persistence === 'supabase' ? 'Supabase Cloud' : 'Local Server Memory'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadOverview(true)}
            disabled={refreshing}
            className="theme-surface-2 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer hover:opacity-90 disabled:opacity-60"
            style={{ color: 'var(--t-text-1)' }}
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>ទាញថ្មី</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="theme-surface-2 flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer hover:opacity-90"
            style={{ color: 'var(--t-accent)' }}
          >
            <Database className="w-4 h-4" />
            <span>គ្រប់គ្រងគណនី & Cloud</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="p-3.5 rounded-2xl text-xs border"
          style={{
            backgroundColor: 'var(--t-rose-bg)',
            color: 'var(--t-rose-text)',
            borderColor: 'var(--t-rose-border)',
          }}
        >
          {error}
        </div>
      )}

      {data && (
        <>
          {/* 4 Combined KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="theme-card rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--t-text-3)' }}>
                  ចំណូលថ្ងៃនេះ
                </span>
                <div
                  className="p-2 rounded-xl"
                  style={{ backgroundColor: 'var(--t-accent-soft)', color: 'var(--t-accent)' }}
                >
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <p className="text-lg sm:text-2xl font-bold font-mono-num" style={{ color: 'var(--t-text-1)' }}>
                {formatKHR(data.combined.todayRevenue)}
              </p>
              <p className="text-xs font-mono-num" style={{ color: 'var(--t-accent)' }}>
                {formatUSD(data.combined.todayRevenue, exchangeRate)}
              </p>
            </div>

            <div className="theme-card rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--t-text-3)' }}>
                  ចំណេញថ្ងៃនេះ
                </span>
                <div
                  className="p-2 rounded-xl"
                  style={{ backgroundColor: 'var(--t-emerald-bg)', color: 'var(--t-emerald-text)' }}
                >
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p
                className="text-lg sm:text-2xl font-bold font-mono-num"
                style={{ color: 'var(--t-emerald-text)' }}
              >
                {formatKHR(data.combined.todayProfit)}
              </p>
              <p className="text-xs font-mono-num" style={{ color: 'var(--t-text-3)' }}>
                {formatUSD(data.combined.todayProfit, exchangeRate)}
              </p>
            </div>

            <div className="theme-card rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--t-text-3)' }}>
                  វិក្កយបត្រថ្ងៃនេះ
                </span>
                <div
                  className="p-2 rounded-xl"
                  style={{ backgroundColor: 'var(--t-amber-bg)', color: 'var(--t-amber-text)' }}
                >
                  <Receipt className="w-4 h-4" />
                </div>
              </div>
              <p className="text-lg sm:text-2xl font-bold font-mono-num" style={{ color: 'var(--t-text-1)' }}>
                {data.combined.todayOrdersCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--t-text-3)' }}>
                សរុបទាំងអស់ {data.combined.totalOrdersCount} បុង
              </p>
            </div>

            <div className="theme-card rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--t-text-3)' }}>
                  តុកំពុងបម្រើ
                </span>
                <div
                  className="p-2 rounded-xl"
                  style={{ backgroundColor: 'var(--t-accent-soft)', color: 'var(--t-accent)' }}
                >
                  <Table2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-lg sm:text-2xl font-bold font-mono-num" style={{ color: 'var(--t-text-1)' }}>
                {data.combined.occupiedTablesCount} / {data.combined.tablesCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--t-text-3)' }}>
                មុខម្ហូបសរុប {data.combined.foodsCount} មុខ
              </p>
            </div>
          </div>

          {/* Side-by-side Branch Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.branches.map((branch) => (
              <div
                key={branch.branchId}
                className="theme-card rounded-3xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl theme-crest flex items-center justify-center shrink-0">
                        <Store className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold" style={{ color: 'var(--t-text-1)' }}>
                          {branch.displayName}
                        </h3>
                        <p className="text-xs" style={{ color: 'var(--t-text-3)' }}>
                          {branch.tablesCount} តុ • {branch.foodsCount} មុខម្ហូប
                        </p>
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-xl text-xs font-bold border"
                      style={{
                        backgroundColor:
                          branch.occupiedTablesCount > 0
                            ? 'var(--t-amber-bg)'
                            : 'var(--t-emerald-bg)',
                        color:
                          branch.occupiedTablesCount > 0
                            ? 'var(--t-amber-text)'
                            : 'var(--t-emerald-text)',
                        borderColor:
                          branch.occupiedTablesCount > 0
                            ? 'var(--t-amber-border)'
                            : 'var(--t-emerald-border)',
                      }}
                    >
                      {branch.occupiedTablesCount > 0
                        ? `មានភ្ញៀវ ${branch.occupiedTablesCount} តុ`
                        : 'តុទំនេរទាំងអស់'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="theme-surface-2 rounded-2xl p-3">
                      <p className="text-[11px] font-medium" style={{ color: 'var(--t-text-3)' }}>
                        ចំណូលថ្ងៃនេះ
                      </p>
                      <p className="text-base font-bold font-mono-num mt-0.5" style={{ color: 'var(--t-text-1)' }}>
                        {formatKHR(branch.todayRevenue)}
                      </p>
                      <p className="text-[11px] font-mono-num" style={{ color: 'var(--t-accent)' }}>
                        {formatUSD(branch.todayRevenue, exchangeRate)}
                      </p>
                    </div>
                    <div className="theme-surface-2 rounded-2xl p-3">
                      <p className="text-[11px] font-medium" style={{ color: 'var(--t-text-3)' }}>
                        ចំណេញថ្ងៃនេះ
                      </p>
                      <p
                        className="text-base font-bold font-mono-num mt-0.5"
                        style={{ color: 'var(--t-emerald-text)' }}
                      >
                        {formatKHR(branch.todayProfit)}
                      </p>
                      <p className="text-[11px] font-mono-num" style={{ color: 'var(--t-text-3)' }}>
                        {formatUSD(branch.todayProfit, exchangeRate)}
                      </p>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between text-xs pt-1 border-t"
                    style={{ borderColor: 'var(--t-border-2)', color: 'var(--t-text-3)' }}
                  >
                    <span>
                      សរុបរួម៖{' '}
                      <strong className="font-mono-num" style={{ color: 'var(--t-text-2)' }}>
                        {formatKHR(branch.totalRevenue)}
                      </strong>
                    </span>
                    <span className="font-mono-num">{branch.totalOrdersCount} វិក្កយបត្រ</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectBranch(branch.branchId)}
                  className="theme-cta w-full py-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
                >
                  <span>ចូលមើល/គ្រប់គ្រង {branch.displayName}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Combined Recent Receipts */}
          <div className="theme-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5" style={{ color: 'var(--t-accent)' }} />
                <h3 className="text-base font-bold" style={{ color: 'var(--t-text-1)' }}>
                  វិក្កយបត្រថ្មីៗរួម (ទាំង ២ ហាង)
                </h3>
              </div>
              <span className="text-xs font-mono-num" style={{ color: 'var(--t-text-3)' }}>
                {data.recentReceipts.length} ចុងក្រោយ
              </span>
            </div>

            {data.recentReceipts.length === 0 ? (
              <div className="text-center py-10 space-y-2" style={{ color: 'var(--t-text-3)' }}>
                <UtensilsCrossed className="w-8 h-8 mx-auto opacity-50" />
                <p className="text-sm">មិនទាន់មានវិក្កយបត្រថ្មីនៅឡើយទេ</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[620px]">
                  <thead>
                    <tr
                      className="text-left text-xs border-b"
                      style={{ color: 'var(--t-text-3)', borderColor: 'var(--t-border-2)' }}
                    >
                      <th className="py-2.5 pr-3">លេខបុង</th>
                      <th className="py-2.5 pr-3">សាខា</th>
                      <th className="py-2.5 pr-3">តុ</th>
                      <th className="py-2.5 pr-3">វិធីទូទាត់</th>
                      <th className="py-2.5 pr-3 text-right">ចំណូល</th>
                      <th className="py-2.5 text-right">ចំណេញ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentReceipts.map((r) => (
                      <tr
                        key={`${r.branchId}-${r.id}`}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--t-border-2)' }}
                      >
                        <td className="py-3 pr-3 font-mono-num font-semibold" style={{ color: 'var(--t-text-1)' }}>
                          {r.invoiceNo}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className="px-2 py-0.5 rounded-lg text-xs font-semibold"
                            style={{
                              backgroundColor: 'var(--t-accent-soft)',
                              color: 'var(--t-accent)',
                            }}
                          >
                            {r.branchName}
                          </span>
                        </td>
                        <td className="py-3 pr-3" style={{ color: 'var(--t-text-2)' }}>
                          {r.tableNo}
                        </td>
                        <td className="py-3 pr-3 text-xs uppercase font-bold" style={{ color: 'var(--t-text-3)' }}>
                          {r.paymentMethod}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-num font-bold" style={{ color: 'var(--t-text-1)' }}>
                          <div>{formatKHR(r.totalAmount)}</div>
                          <div className="text-[11px]" style={{ color: 'var(--t-text-3)' }}>
                            {formatUSD(r.totalAmount, r.exchangeRate || exchangeRate)}
                          </div>
                        </td>
                        <td
                          className="py-3 text-right font-mono-num font-bold"
                          style={{ color: 'var(--t-emerald-text)' }}
                        >
                          {formatKHR(r.totalProfit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

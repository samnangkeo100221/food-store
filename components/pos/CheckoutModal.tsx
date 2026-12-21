'use client';

import React, { useMemo, useState } from 'react';
import { DiscountType, StoreSettings } from '@/lib/types';
import { formatKHR } from '@/lib/data';
import {
  Banknote,
  CreditCard,
  Percent,
  Printer,
  QrCode,
  Settings,
  Sparkles,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';

export interface CheckoutConfirmPayload {
  paymentMethod: 'cash' | 'khqr' | 'card';
  subtotalAmount: number;
  discountType?: DiscountType;
  discountValue: number;
  discountAmount: number;
  finalTotal: number;
  cashReceived: number;
  changeAmount: number;
  showReceiptModal: boolean;
}

interface CheckoutModalProps {
  isOpen: boolean;
  currentTableName: string;
  subtotalAmount: number;
  storeSettings: StoreSettings;
  onClose: () => void;
  onOpenStoreSettings: () => void;
  onConfirm: (payload: CheckoutConfirmPayload) => void;
}

export default function CheckoutModal({
  isOpen,
  currentTableName,
  subtotalAmount,
  storeSettings,
  onClose,
  onOpenStoreSettings,
  onConfirm,
}: CheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'khqr' | 'card'>('cash');
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [cashReceivedInput, setCashReceivedInput] = useState<number | null>(null);

  const discountAmount = useMemo(() => {
    const val = Math.max(0, Number(discountValue) || 0);
    if (val === 0) return 0;
    if (discountType === 'percent') {
      const clampedPct = Math.min(100, val);
      return Math.round((subtotalAmount * clampedPct) / 100);
    }
    return Math.min(subtotalAmount, Math.round(val));
  }, [subtotalAmount, discountType, discountValue]);

  const finalTotal = Math.max(0, subtotalAmount - discountAmount);
  const cashReceived = cashReceivedInput === null ? finalTotal : cashReceivedInput;

  if (!isOpen) return null;

  const handleConfirmClick = (showReceiptModal: boolean) => {
    const effectiveCash =
      paymentMethod === 'cash' ? Math.max(cashReceived, finalTotal) : finalTotal;
    const changeAmount =
      paymentMethod === 'cash' ? Math.max(0, effectiveCash - finalTotal) : 0;

    onConfirm({
      paymentMethod,
      subtotalAmount,
      discountType: discountAmount > 0 ? discountType : undefined,
      discountValue: discountAmount > 0 ? discountValue : 0,
      discountAmount,
      finalTotal,
      cashReceived: effectiveCash,
      changeAmount,
      showReceiptModal,
    });
  };

  const quickCashOptions = Array.from(
    new Set([finalTotal, 20000, 40000, 50000, 100000].filter((v) => v > 0))
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[94vh] overflow-y-auto my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-neutral-100">
                គិតលុយ & រៀបតុថ្មី:{' '}
                <span className="text-amber-600 dark:text-amber-400">{currentTableName}</span>
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                បញ្ចប់ការលក់ គិតលុយរួចរាល់ និងរៀបចំសម្រាប់ភ្ញៀវថ្មីនៅ {currentTableName} ដដែល
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-500 hover:text-stone-900 dark:text-neutral-400 dark:hover:text-neutral-200 p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Discount Box (% or ៛) */}
        <div className="p-3.5 bg-stone-50 dark:bg-neutral-850 rounded-2xl border border-stone-200 dark:border-neutral-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-neutral-300 flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>បញ្ចុះតម្លៃ (Discount):</span>
            </label>
            {/* % / ៛ Segmented Toggle */}
            <div className="flex items-center p-0.5 rounded-xl bg-stone-200/80 dark:bg-neutral-900 border border-stone-300 dark:border-neutral-700">
              <button
                type="button"
                onClick={() => {
                  setDiscountType('percent');
                  setDiscountValue(0);
                  setCashReceivedInput(null);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
                  discountType === 'percent'
                    ? 'bg-amber-500 text-neutral-950 shadow-sm'
                    : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
                }`}
              >
                <Percent className="w-3 h-3" />
                <span>%</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscountType('amount');
                  setDiscountValue(0);
                  setCashReceivedInput(null);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  discountType === 'amount'
                    ? 'bg-amber-500 text-neutral-950 shadow-sm'
                    : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
                }`}
              >
                ៛ (រៀល)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              max={discountType === 'percent' ? 100 : subtotalAmount}
              step={discountType === 'percent' ? 1 : 500}
              value={discountValue || ''}
              onChange={(e) => {
                setDiscountValue(Math.max(0, parseFloat(e.target.value) || 0));
                setCashReceivedInput(null);
              }}
              placeholder={discountType === 'percent' ? 'ឧ. 10 (%)' : 'ឧ. 2000 (៛)'}
              className="flex-1 h-11 bg-white dark:bg-neutral-900 border border-stone-300 dark:border-neutral-700 rounded-xl px-3.5 text-sm sm:text-base font-bold text-stone-900 dark:text-neutral-100 focus:outline-none focus:border-amber-500 tabular-nums"
            />
            {discountValue > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDiscountValue(0);
                  setCashReceivedInput(null);
                }}
                className="px-3 h-11 rounded-xl border border-stone-300 dark:border-neutral-700 text-stone-600 dark:text-neutral-300 hover:bg-stone-200 dark:hover:bg-neutral-800 text-xs font-bold"
              >
                សម្អាត
              </button>
            )}
          </div>

          {/* Quick discount presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {discountType === 'percent'
              ? [5, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      setDiscountValue(pct);
                      setCashReceivedInput(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      discountValue === pct
                        ? 'bg-amber-500 text-neutral-950 border-amber-500'
                        : 'bg-white dark:bg-neutral-900 text-stone-700 dark:text-neutral-300 border-stone-200 dark:border-neutral-700 hover:bg-stone-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    -{pct}%
                  </button>
                ))
              : [1000, 2000, 5000, 10000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setDiscountValue(amt);
                      setCashReceivedInput(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors tabular-nums ${
                      discountValue === amt
                        ? 'bg-amber-500 text-neutral-950 border-amber-500'
                        : 'bg-white dark:bg-neutral-900 text-stone-700 dark:text-neutral-300 border-stone-200 dark:border-neutral-700 hover:bg-stone-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    -{formatKHR(amt)}
                  </button>
                ))}
          </div>
        </div>

        {/* Total Due Summary */}
        <div className="p-4 bg-stone-50 dark:bg-neutral-850 rounded-2xl border border-stone-200 dark:border-neutral-800 text-center space-y-1">
          {discountAmount > 0 && (
            <div className="flex items-center justify-center gap-3 text-xs text-stone-500 dark:text-neutral-400">
              <span className="line-through tabular-nums">{formatKHR(subtotalAmount)}</span>
              <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold tabular-nums">
                បញ្ចុះ -{formatKHR(discountAmount)}
                {discountType === 'percent' ? ` (${discountValue}%)` : ''}
              </span>
            </div>
          )}
          <div className="text-xs sm:text-sm text-stone-500 dark:text-neutral-400 font-medium">
            ទឹកប្រាក់ត្រូវទូទាត់ ({currentTableName})
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
            {formatKHR(finalTotal)}
          </div>
        </div>

        {/* Payment Method Selector */}
        <div className="space-y-2">
          <label className="text-xs sm:text-sm font-bold text-stone-700 dark:text-neutral-300">
            វិធីទូទាត់:
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentMethod('cash')}
              className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border text-xs sm:text-sm font-bold transition-all min-h-[64px] ${
                paymentMethod === 'cash'
                  ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100 dark:bg-neutral-850 dark:text-neutral-300 dark:border-neutral-800 dark:hover:bg-neutral-800'
              }`}
            >
              <Banknote className="w-5 h-5 mb-1" />
              <span>សាច់ប្រាក់សុទ្ធ</span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('khqr')}
              className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border text-xs sm:text-sm font-bold transition-all min-h-[64px] ${
                paymentMethod === 'khqr'
                  ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100 dark:bg-neutral-850 dark:text-neutral-300 dark:border-neutral-800 dark:hover:bg-neutral-800'
              }`}
            >
              <QrCode className="w-5 h-5 mb-1" />
              <span>ស្កេន KHQR</span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentMethod('card')}
              className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border text-xs sm:text-sm font-bold transition-all min-h-[64px] ${
                paymentMethod === 'card'
                  ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100 dark:bg-neutral-850 dark:text-neutral-300 dark:border-neutral-800 dark:hover:bg-neutral-800'
              }`}
            >
              <CreditCard className="w-5 h-5 mb-1" />
              <span>កាតធនាគារ</span>
            </button>
          </div>
        </div>

        {/* Payment Method Body */}
        {paymentMethod === 'cash' ? (
          <div className="space-y-2.5">
            <div>
              <label className="text-xs sm:text-sm text-stone-700 dark:text-neutral-300 block mb-1 font-semibold">
                ប្រាក់ទទួលពីអតិថិជន (៛):
              </label>
              <input
                type="number"
                step="500"
                value={cashReceived || ''}
                onChange={(e) => setCashReceivedInput(parseFloat(e.target.value) || 0)}
                className="w-full h-12 bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl px-4 text-base sm:text-lg text-stone-900 dark:text-neutral-100 font-black focus:outline-none focus:border-amber-500 tabular-nums shadow-inner"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {quickCashOptions.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCashReceivedInput(val)}
                  className="px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 dark:border-transparent dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs sm:text-sm font-bold text-stone-800 dark:text-neutral-200 transition-colors tabular-nums"
                >
                  {formatKHR(val)}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between p-3 bg-stone-50 dark:bg-neutral-850 rounded-xl border border-stone-200 dark:border-neutral-800 text-xs sm:text-sm">
              <span className="text-stone-500 dark:text-neutral-400 font-semibold">ប្រាក់អាប់ជូន:</span>
              <span
                className={`font-black text-sm sm:text-base tabular-nums ${
                  cashReceived >= finalTotal
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {cashReceived >= finalTotal
                  ? formatKHR(cashReceived - finalTotal)
                  : 'នៅខ្វះ ' + formatKHR(finalTotal - cashReceived)}
              </span>
            </div>
          </div>
        ) : paymentMethod === 'khqr' ? (
          <div className="p-4 bg-stone-50 dark:bg-neutral-850 rounded-2xl border border-stone-200 dark:border-neutral-800 text-center space-y-2.5">
            {storeSettings.khqrImage ? (
              <>
                <div className="max-w-[240px] mx-auto bg-white p-2.5 rounded-2xl shadow-md border border-stone-200 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={storeSettings.khqrImage}
                    alt="KHQR Payment Code"
                    className="w-full h-auto max-h-64 object-contain rounded-xl"
                  />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm font-black text-stone-900 dark:text-neutral-100">
                    {storeSettings.storeName}
                  </p>
                  <p className="text-xs sm:text-sm text-amber-600 dark:text-amber-400 font-bold tabular-nums">
                    ស្កេនទូទាត់ {formatKHR(finalTotal)}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="w-36 h-36 mx-auto bg-white p-2.5 rounded-2xl flex items-center justify-center shadow-md border border-stone-200">
                  <div className="text-center">
                    <QrCode className="w-24 h-24 text-neutral-900 mx-auto" />
                    <div className="text-[9px] font-bold text-red-600">KHQR PAY</div>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-stone-800 dark:text-neutral-200 font-bold">
                  ស្កេនទូទាត់ {formatKHR(finalTotal)}
                </p>
                <button
                  type="button"
                  onClick={onOpenStoreSettings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 text-xs font-bold hover:bg-amber-200 dark:hover:bg-amber-500/30 transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Upload រូប KHQR ហាងរបស់អ្នក</span>
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="p-4 bg-stone-50 dark:bg-neutral-850 rounded-2xl border border-stone-200 dark:border-neutral-800 text-center text-xs sm:text-sm text-stone-700 dark:text-neutral-300 font-medium">
            សូមរៀបចំម៉ាស៊ីន POS ឬប៉ះកាត (Tap to Pay) — ចំនួន {formatKHR(finalTotal)}
          </div>
        )}

        {/* Notice regarding table reset */}
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            ក្រោយពីគិតលុយរួច វិក្កយបត្រនឹងត្រូវរក្សាទុកក្នុងរបាយការណ៍ ហើយតុ{' '}
            <strong>{currentTableName}</strong> នឹងត្រឡប់ជាទំនេរពណ៌បៃតងភ្លាមសម្រាប់ទទួលភ្ញៀវថ្មី។
          </span>
        </div>

        {/* Confirm Checkout Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 sm:py-3.5 rounded-xl border border-stone-300 dark:border-neutral-700 text-stone-700 dark:text-neutral-300 hover:bg-stone-100 dark:hover:bg-neutral-800 text-xs sm:text-sm font-bold transition-colors min-h-[46px] sm:min-h-[50px]"
          >
            ត្រឡប់ក្រោយ
          </button>
          <button
            type="button"
            onClick={() => handleConfirmClick(false)}
            disabled={paymentMethod === 'cash' && cashReceived < finalTotal}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 sm:py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold transition-colors shadow-md shadow-emerald-600/20 min-h-[46px] sm:min-h-[50px]"
          >
            <UserCheck className="w-5 h-5" />
            <span>គិតលុយរួច & រៀបតុថ្មី</span>
          </button>
          <button
            type="button"
            onClick={() => handleConfirmClick(true)}
            disabled={paymentMethod === 'cash' && cashReceived < finalTotal}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 sm:py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-neutral-950 text-xs sm:text-sm font-extrabold transition-colors shadow-md shadow-amber-500/20 min-h-[46px] sm:min-h-[50px]"
          >
            <Printer className="w-5 h-5" />
            <span>គិតលុយ & បោះពុម្ព</span>
          </button>
        </div>
      </div>
    </div>
  );
}

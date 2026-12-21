'use client';

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'បញ្ជាក់',
  cancelLabel = 'បោះបង់',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  const confirmStyle: React.CSSProperties =
    tone === 'danger'
      ? { backgroundColor: '#e11d48', color: '#ffffff' }
      : tone === 'warning'
      ? { backgroundColor: '#d97706', color: '#090b10' }
      : {};

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="theme-card w-full max-w-sm rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: tone === 'danger' ? 'var(--t-rose-bg)' : 'var(--t-amber-bg)',
                color: tone === 'danger' ? 'var(--t-rose-text)' : 'var(--t-amber-text)',
              }}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3
              id="confirm-dialog-title"
              className="text-base font-bold leading-snug"
              style={{ color: 'var(--t-text-1)' }}
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="បិទ"
            className="p-1.5 rounded-lg cursor-pointer"
            style={{ color: 'var(--t-text-3)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'var(--t-text-2)' }}>
          {message}
        </p>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="theme-surface-2 flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer hover:opacity-90"
            style={{ color: 'var(--t-text-2)' }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-opacity hover:opacity-95 ${
              tone === 'primary' ? 'theme-cta' : ''
            }`}
            style={confirmStyle}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

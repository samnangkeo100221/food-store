'use client';

import React, { useState, useEffect } from 'react';
import { Crown, Store, Save, Loader2, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import type { PublicAccountRecord, PublicBranchInfo, SessionUser } from '@/lib/auth-types';
import { fetchAccounts, updateAccount } from '@/lib/pos-api';

interface AccountManagerSectionProps {
  currentUser: SessionUser;
  onBranchesUpdated: (branches: PublicBranchInfo[]) => void;
  onUserUpdated: (user: SessionUser) => void;
}

export default function AccountManagerSection({
  currentUser,
  onBranchesUpdated,
  onUserUpdated,
}: AccountManagerSectionProps) {
  const [accounts, setAccounts] = useState<PublicAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [drafts, setDrafts] = useState<
    Record<
      string,
      { displayName: string; username: string; email: string; newPassword: string }
    >
  >({});

  useEffect(() => {
    let cancelled = false;
    fetchAccounts()
      .then((res) => {
        if (cancelled) return;
        setAccounts(res.accounts);
        const nextDrafts: Record<
          string,
          { displayName: string; username: string; email: string; newPassword: string }
        > = {};
        for (const acc of res.accounts) {
          nextDrafts[acc.id] = {
            displayName: acc.displayName,
            username: acc.username,
            email: acc.ownerEmail || '',
            newPassword: '',
          };
        }
        setDrafts(nextDrafts);
        onBranchesUpdated(res.branches);
      })
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : 'មិនអាចទាញបញ្ជីគណនីបានទេ',
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onBranchesUpdated]);

  const handleSave = async (acc: PublicAccountRecord) => {
    const draft = drafts[acc.id];
    if (!draft) return;
    setSavingId(acc.id);
    setFeedback(null);
    try {
      const res = await updateAccount({
        id: acc.id,
        displayName: draft.displayName.trim(),
        username: acc.id === 'owner' ? undefined : draft.username.trim(),
        email: acc.id === 'owner' ? draft.email.trim() : undefined,
        newPassword: draft.newPassword ? draft.newPassword : undefined,
      });
      setAccounts(res.accounts);
      onBranchesUpdated(res.branches);
      if (res.user) {
        onUserUpdated(res.user);
      }
      setDrafts((prev) => ({
        ...prev,
        [acc.id]: {
          displayName: res.account.displayName,
          username: res.account.username,
          email: res.account.ownerEmail || '',
          newPassword: '',
        },
      }));
      setFeedback({
        type: 'ok',
        text: `បានរក្សាទុកព័ត៌មាន «${res.account.displayName}» ដោយជោគជ័យ`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'រក្សាទុកបរាជ័យ',
      });
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-6 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--t-text-3)' }}>
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>កំពុងទាញព័ត៌មានគណនី...</span>
      </div>
    );
  }

  // Shop accounts are strictly read-only
  if (currentUser.role !== 'owner') {
    const self = accounts[0];
    return (
      <div className="theme-surface-2 rounded-2xl p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
          <h4 className="text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
            ព័ត៌មានគណនី (មើលបានតែប៉ុណ្ណោះ)
          </h4>
        </div>
        <div className="text-xs space-y-1" style={{ color: 'var(--t-text-2)' }}>
          <p>
            ឈ្មោះហាង៖ <strong>{self?.displayName || currentUser.displayName}</strong>
          </p>
          <p>
            សាខា៖ <strong className="font-mono-num">{self?.branchId || currentUser.branchId}</strong>
          </p>
          <p style={{ color: 'var(--t-text-3)' }}>
            មានតែម្ចាស់ហាងប៉ុណ្ណោះដែលអាចកែប្រែឈ្មោះ និងលេខសម្ងាត់ (PIN) បាន។
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {feedback && (
        <div
          className="flex items-center gap-2 p-3 rounded-xl text-xs border"
          style={{
            backgroundColor: feedback.type === 'ok' ? 'var(--t-emerald-bg)' : 'var(--t-rose-bg)',
            color: feedback.type === 'ok' ? 'var(--t-emerald-text)' : 'var(--t-rose-text)',
            borderColor: feedback.type === 'ok' ? 'var(--t-emerald-border)' : 'var(--t-rose-border)',
          }}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {accounts.map((acc) => {
        const draft = drafts[acc.id] || {
          displayName: acc.displayName,
          username: acc.username,
          email: acc.ownerEmail || '',
          newPassword: '',
        };
        const isOwner = acc.id === 'owner';

        return (
          <div key={acc.id} className="theme-surface-2 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isOwner ? (
                  <Crown className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                ) : (
                  <Store className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                )}
                <h4 className="text-sm font-bold" style={{ color: 'var(--t-text-1)' }}>
                  {isOwner ? 'គណនីម្ចាស់ហាង' : `គណនី ${acc.displayName} (${acc.id})`}
                </h4>
              </div>
              <span className="text-[11px] font-mono-num" style={{ color: 'var(--t-text-3)' }}>
                v{acc.sessionVersion}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--t-text-3)' }}>
                  ឈ្មោះបង្ហាញ
                </label>
                <input
                  type="text"
                  value={draft.displayName}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [acc.id]: { ...draft, displayName: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                  style={{
                    backgroundColor: 'var(--t-surface-1)',
                    borderColor: 'var(--t-border-2)',
                    color: 'var(--t-text-1)',
                  }}
                />
              </div>

              {isOwner ? (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold" style={{ color: 'var(--t-text-3)' }}>
                    Gmail ម្ចាស់ហាង
                  </label>
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [acc.id]: { ...draft, email: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-1)',
                      borderColor: 'var(--t-border-2)',
                      color: 'var(--t-text-1)',
                    }}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold" style={{ color: 'var(--t-text-3)' }}>
                    Username (ស្រេចចិត្ត)
                  </label>
                  <input
                    type="text"
                    value={draft.username}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [acc.id]: { ...draft, username: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs border outline-none font-mono-num"
                    style={{
                      backgroundColor: 'var(--t-surface-1)',
                      borderColor: 'var(--t-border-2)',
                      color: 'var(--t-text-1)',
                    }}
                  />
                </div>
              )}

              <div className="space-y-1 sm:col-span-2">
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--t-text-3)' }}>
                  {isOwner ? 'លេខសម្ងាត់ថ្មី (ទុកទទេបើមិនប្តូរ)' : 'លេខកូដ PIN ថ្មី (ទុកទទេបើមិនប្តូរ)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode={isOwner ? 'text' : 'numeric'}
                    value={draft.newPassword}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [acc.id]: { ...draft, newPassword: e.target.value },
                      }))
                    }
                    placeholder={isOwner ? 'យ៉ាងតិច ៦ តួអក្សរ' : 'យ៉ាងតិច ៤ ខ្ទង់'}
                    className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-1)',
                      borderColor: 'var(--t-border-2)',
                      color: 'var(--t-text-1)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSave(acc)}
                    disabled={savingId === acc.id}
                    className="theme-cta shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingId === acc.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>រក្សាទុក</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

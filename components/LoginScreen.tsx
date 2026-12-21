'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  UtensilsCrossed,
  Crown,
  Store,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Database,
  AlertCircle,
  KeyRound,
  HelpCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AuthStatusResponse, LoginResponse, PublicBranchInfo } from '@/lib/auth-types';
import type { AccountId, BranchId, ThemeMode } from '@/lib/types';
import { THEME_MAP, THEME_ORDER } from '@/lib/theme';
import { loginWithCredentials, loginWithGoogleToken } from '@/lib/pos-api';
import { KHR_PER_USD, STORE_NAME } from '@/lib/data';

interface LoginScreenProps {
  authStatus: AuthStatusResponse | null;
  themeMode: ThemeMode;
  exchangeRate?: number;
  onChangeTheme: (mode: ThemeMode) => void;
  onOpenHelp?: () => void;
  onSuccess: (login: LoginResponse) => void;
}

export default function LoginScreen({
  authStatus,
  themeMode,
  exchangeRate = KHR_PER_USD,
  onChangeTheme,
  onOpenHelp,
  onSuccess,
}: LoginScreenProps) {
  const branches: PublicBranchInfo[] =
    authStatus?.branches && authStatus.branches.length === 2
      ? authStatus.branches
      : [
          { id: 'shop2', displayName: 'ហាងទី២' },
          { id: 'shop3', displayName: 'ហាងទី៣' },
        ];

  const [selectedAccount, setSelectedAccount] = useState<AccountId>('owner');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [shopPin, setShopPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [showGoogleTokenBox, setShowGoogleTokenBox] = useState(false);
  const [googleIdToken, setGoogleIdToken] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pinInputRef = useRef<HTMLInputElement>(null);
  const ownerEmailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectedAccount === 'owner') {
      ownerEmailRef.current?.focus();
    } else {
      const timer = window.setTimeout(() => pinInputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
  }, [selectedAccount]);

  const handleSelectAccountTab = (accountId: AccountId) => {
    setSelectedAccount(accountId);
    setErrorMsg(null);
    setShowPassword(false);
    setShowGoogleTokenBox(false);
    if (accountId !== 'owner') {
      setShopPin('');
    }
  };

  const selectedBranchName =
    selectedAccount === 'owner'
      ? 'ម្ចាស់'
      : branches.find((b) => b.id === selectedAccount)?.displayName || selectedAccount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedAccount === 'owner') {
      if (!ownerEmail.trim()) {
        setErrorMsg('សូមបញ្ចូល Gmail ម្ចាស់ហាង');
        return;
      }
      if (!ownerPassword) {
        setErrorMsg('សូមបញ្ចូលលេខសម្ងាត់');
        return;
      }
    } else if (!shopPin.trim()) {
      setErrorMsg('សូមបញ្ចូលលេខសម្ងាត់ (PIN)');
      return;
    }

    setIsSubmitting(true);
    try {
      const res =
        selectedAccount === 'owner'
          ? await loginWithCredentials({
              loginType: 'owner',
              email: ownerEmail.trim(),
              password: ownerPassword,
            })
          : await loginWithCredentials({
              branchId: selectedAccount as BranchId,
              password: shopPin.trim(),
            });
      onSuccess(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ចូលប្រព័ន្ធបរាជ័យ');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSubmit = async () => {
    setErrorMsg(null);
    const hasFirebaseEnv =
      Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY) &&
      Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);

    if (!showGoogleTokenBox && !hasFirebaseEnv) {
      setShowGoogleTokenBox(true);
      setErrorMsg(
        'មិនទាន់បានកំណត់ Firebase Web Config នៅក្នុង .env ទេ។ អ្នកអាចចូលដោយ Gmail + លេខសម្ងាត់ ឬបញ្ចូល Firebase ID Token ខាងក្រោម។'
      );
      return;
    }

    if (showGoogleTokenBox && googleIdToken.trim()) {
      setIsGoogleLoading(true);
      try {
        const res = await loginWithGoogleToken(googleIdToken.trim());
        onSuccess(res);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'ផ្ទៀងផ្ទាត់ Google បរាជ័យ');
      } finally {
        setIsGoogleLoading(false);
      }
      return;
    }

    setShowGoogleTokenBox(true);
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 relative">
      {/* Top-left Help button */}
      {onOpenHelp && (
        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="ការណែនាំរបៀបប្រើប្រាស់"
          className="fixed top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-2 rounded-2xl theme-card text-xs font-bold cursor-pointer hover:opacity-90"
          style={{ color: 'var(--t-accent)' }}
        >
          <HelpCircle className="w-4 h-4" />
          <span>ជំនួយ</span>
        </button>
      )}

      {/* Top-right compact theme switcher */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-1.5 p-1.5 rounded-2xl theme-card">
        {THEME_ORDER.map((mode) => {
          const meta = THEME_MAP[mode];
          const active = themeMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeTheme(mode)}
              title={meta.label}
              aria-label={`ប្តូររចនាប័ទ្ម ${meta.label}`}
              className={`w-7 h-7 rounded-xl transition-transform cursor-pointer flex items-center justify-center ${
                active ? 'scale-110 ring-2' : 'opacity-70 hover:opacity-100'
              }`}
              style={{
                background: `linear-gradient(135deg, ${meta.swatchBg} 30%, ${meta.swatchPrimary} 100%)`,
                borderColor: active ? 'var(--t-accent)' : 'transparent',
              }}
            />
          );
        })}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md space-y-5"
      >
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-2xl theme-crest flex items-center justify-center">
            <UtensilsCrossed className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold theme-title-gradient">
              {STORE_NAME}
            </h1>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--t-text-3)' }}>
              ប្រព័ន្ធលក់ និងគ្រប់គ្រងភោជនីយដ្ឋាន • 1$ = {exchangeRate.toLocaleString('en-US')}៛
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="theme-card rounded-3xl p-5 sm:p-6 space-y-5">
          {/* Single-row 3-column Account Selector */}
          <div className="space-y-2">
            <label
              className="block text-xs font-semibold"
              style={{ color: 'var(--t-text-3)' }}
            >
              ជ្រើសរើសគណនីចូលប្រព័ន្ធ
            </label>
            <div
              className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl theme-surface-2"
              role="tablist"
              aria-label="ជ្រើសរើសគណនី"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedAccount === 'owner'}
                onClick={() => handleSelectAccountTab('owner')}
                className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedAccount === 'owner' ? 'theme-cta shadow-md' : 'hover:opacity-90'
                }`}
                style={
                  selectedAccount === 'owner' ? undefined : { color: 'var(--t-text-2)' }
                }
              >
                <Crown className="w-5 h-5 shrink-0" />
                <span className="truncate max-w-full">ម្ចាស់</span>
              </button>

              {branches.map((branch) => {
                const active = selectedAccount === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectAccountTab(branch.id)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      active ? 'theme-cta shadow-md' : 'hover:opacity-90'
                    }`}
                    style={active ? undefined : { color: 'var(--t-text-2)' }}
                  >
                    <Store className="w-5 h-5 shrink-0" />
                    <span className="truncate max-w-full">{branch.displayName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {selectedAccount === 'owner' ? (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="owner-email"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--t-text-2)' }}
                  >
                    Gmail ម្ចាស់ហាង
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--t-text-3)' }}
                    />
                    <input
                      ref={ownerEmailRef}
                      id="owner-email"
                      type="email"
                      autoComplete="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="owner@gmail.com"
                      className="w-full pl-10 pr-4 py-3 rounded-xl text-sm outline-none border transition-colors"
                      style={{
                        backgroundColor: 'var(--t-surface-2)',
                        borderColor: 'var(--t-border-2)',
                        color: 'var(--t-text-1)',
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="owner-password"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--t-text-2)' }}
                  >
                    លេខសម្ងាត់
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--t-text-3)' }}
                    />
                    <input
                      id="owner-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-11 py-3 rounded-xl text-sm outline-none border transition-colors"
                      style={{
                        backgroundColor: 'var(--t-surface-2)',
                        borderColor: 'var(--t-border-2)',
                        color: 'var(--t-text-1)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'លាក់លេខសម្ងាត់' : 'បង្ហាញលេខសម្ងាត់'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg cursor-pointer"
                      style={{ color: 'var(--t-text-3)' }}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor="shop-pin-input"
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--t-text-2)' }}
                >
                  លេខសម្ងាត់ ({selectedBranchName})
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--t-text-3)' }}
                  />
                  <input
                    ref={pinInputRef}
                    id="shop-pin-input"
                    type={showPassword ? 'text' : 'password'}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={shopPin}
                    onChange={(e) => setShopPin(e.target.value)}
                    placeholder="បញ្ចូលលេខកូដ PIN"
                    className="w-full pl-10 pr-12 py-3.5 rounded-xl text-lg tracking-widest font-mono-num outline-none border transition-colors"
                    style={{
                      backgroundColor: 'var(--t-surface-2)',
                      borderColor: 'var(--t-border-2)',
                      color: 'var(--t-text-1)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'លាក់លេខកូដ PIN' : 'បង្ហាញលេខកូដ PIN'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--t-text-3)' }}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--t-text-3)' }}>
                  ទិន្នន័យ {selectedBranchName} ត្រូវបានបំបែកដាច់ដោយឡែកពីហាងផ្សេងទៀត 100%
                </p>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl text-xs leading-relaxed border"
                style={{
                  backgroundColor: 'var(--t-rose-bg)',
                  color: 'var(--t-rose-text)',
                  borderColor: 'var(--t-rose-border)',
                }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="theme-cta w-full py-3.5 rounded-2xl text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>កំពុងផ្ទៀងផ្ទាត់...</span>
                </>
              ) : (
                <>
                  <span>
                    {selectedAccount === 'owner'
                      ? 'ចូលគណនីម្ចាស់'
                      : `ចូល${selectedBranchName}`}
                  </span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* Optional Google Sign-In for Owner */}
          {selectedAccount === 'owner' && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--t-border-2)' }} />
                <span className="text-[11px]" style={{ color: 'var(--t-text-3)' }}>
                  ឬ
                </span>
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--t-border-2)' }} />
              </div>

              {showGoogleTokenBox && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={googleIdToken}
                    onChange={(e) => setGoogleIdToken(e.target.value)}
                    placeholder="បិទភ្ជាប់ Firebase ID Token..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono-num outline-none border"
                    style={{
                      backgroundColor: 'var(--t-surface-2)',
                      borderColor: 'var(--t-border-2)',
                      color: 'var(--t-text-1)',
                    }}
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSubmit}
                disabled={isGoogleLoading}
                className="theme-surface-2 w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
                style={{ color: 'var(--t-text-1)' }}
              >
                {isGoogleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--t-accent)' }} />
                )}
                <span>ឬ ចូលដោយ Google (Gmail)</span>
              </button>
            </div>
          )}
        </div>

        {/* Persistence indicator footer */}
        <div
          className="flex items-center justify-center gap-2 text-[11px]"
          style={{ color: 'var(--t-text-3)' }}
        >
          <Database className="w-3.5 h-3.5" />
          <span>
            {authStatus?.persistence === 'supabase'
              ? 'ភ្ជាប់ Supabase Cloud រួចរាល់'
              : 'ដំណើរការ Offline / Local Backup (អាចភ្ជាប់ Supabase ក្រោយ)'}
          </span>
        </div>
      </motion.div>
    </div>
  );
}

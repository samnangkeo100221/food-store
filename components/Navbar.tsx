'use client';

import React from 'react';
import { StoreSettings, ViewMode } from '@/lib/types';
import { PlusCircle, Store, Sun, Moon, Settings } from 'lucide-react';
import PWAInstallButton from './PWAInstallButton';
import { useTheme } from './ThemeProvider';

interface NavbarProps {
  currentView: ViewMode;
  activeTable?: string;
  storeSettings?: StoreSettings;
  onOpenNewFoodModal?: () => void;
  onOpenStoreSettings?: () => void;
}

export default function Navbar({
  currentView,
  activeTable,
  storeSettings,
  onOpenNewFoodModal,
  onOpenStoreSettings,
}: NavbarProps) {
  const { theme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-stone-200 dark:border-neutral-800 transition-colors duration-200">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-14 sm:h-16">
        {/* Zone 1: Brand title */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-gradient-to-tr from-amber-600 to-amber-400 flex items-center justify-center text-neutral-950 font-bold shadow-md shadow-amber-500/20 shrink-0">
            <Store className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-sm sm:text-lg font-bold tracking-tight text-stone-900 dark:text-neutral-100 whitespace-nowrap block truncate">
              {storeSettings?.storeName || 'អាហារដ្ឋាន ចឹកមី'}
            </span>
            <span className="text-[9px] sm:text-[10px] text-stone-500 dark:text-neutral-400 -mt-0.5 block truncate">
              {storeSettings?.storeSubtitle || 'CHAK MEY RESTAURANT · POS'}
            </span>
          </div>
        </div>

        {/* Zone 2: Contextual Indicator */}
        <div className="hidden lg:flex items-center gap-2">
          {currentView === 'pos' ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-neutral-850 border border-stone-200 dark:border-neutral-700/80 text-xs text-stone-700 dark:text-neutral-300">
              <span className="text-stone-500 dark:text-neutral-400">Tab តុបច្ចុប្បន្ន:</span>
              <span className="font-bold text-amber-700 dark:text-amber-400 bg-amber-500/15 dark:bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/30">
                {activeTable || 'តុ ១'}
              </span>
            </div>
          ) : currentView === 'calculator' ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-neutral-850 border border-stone-200 dark:border-neutral-700/80 text-xs text-stone-700 dark:text-neutral-300">
              <span className="font-bold text-amber-600 dark:text-amber-400">ម៉ាស៊ីនគិតលេខ (Calculator)</span>
            </div>
          ) : (
            <div className="text-xs text-stone-500 dark:text-neutral-400 font-medium">
              ប្រព័ន្ធលក់ និងគ្រប់គ្រងអាហារដ្ឋាន
            </div>
          )}
        </div>

        {/* Zone 3: Day/Night Switcher, Store Settings, Actions, PWA Install & Currency */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Easy Day / Night Theme Switcher */}
          <div
            role="group"
            aria-label="ផ្លាស់ប្ដូរពណ៌ផ្ទៃ ថ្ងៃ និង យប់"
            className="flex items-center p-0.5 rounded-xl bg-stone-200/80 dark:bg-neutral-800 border border-stone-300/80 dark:border-neutral-700 shadow-inner"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              title="ប្ដូរទៅផ្ទៃពេលថ្ងៃ (ភ្លឺ)"
              className={`flex items-center justify-center gap-1 min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-[10px] text-xs font-bold transition-all active:scale-95 ${
                theme === 'light'
                  ? 'bg-white text-amber-600 shadow-sm ring-1 ring-amber-400/40'
                  : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>ថ្ងៃ</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              title="ប្ដូរទៅផ្ទៃពេលយប់ (ងងឹត)"
              className={`flex items-center justify-center gap-1 min-h-[34px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-[10px] text-xs font-bold transition-all active:scale-95 ${
                theme === 'dark'
                  ? 'bg-neutral-900 text-amber-400 shadow-sm ring-1 ring-amber-500/40'
                  : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
              }`}
            >
              <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>យប់</span>
            </button>
          </div>

          {onOpenStoreSettings && (
            <button
              type="button"
              onClick={onOpenStoreSettings}
              title="ការកំណត់ហាង, KHQR & Backup"
              aria-label="ការកំណត់ហាង, KHQR និង Backup"
              className="flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] sm:px-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-stone-200 dark:border-neutral-700 text-stone-700 dark:text-neutral-200 text-xs font-bold transition-colors active:scale-95"
            >
              <Settings className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="hidden md:inline">កំណត់ហាង</span>
            </button>
          )}

          <PWAInstallButton />

          {currentView === 'food' && onOpenNewFoodModal ? (
            <button
              onClick={onOpenNewFoodModal}
              className="flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs sm:text-sm font-semibold transition-colors shadow-md shadow-amber-500/20 whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">បញ្ចូលមុខម្ហូប</span>
            </button>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-stone-700 dark:text-neutral-300 bg-stone-100 dark:bg-neutral-800/80 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-neutral-700/60 font-medium">
              <span className="text-amber-600 dark:text-amber-400 font-bold">គិតជាលុយរៀល (៛)</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

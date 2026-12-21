'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FoodItem, OrderItem } from '@/lib/types';
import { formatKHR } from '@/lib/data';
import {
  MenuScope,
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  isDrinkItem,
  smartSearchFoods,
} from '@/lib/searchUtils';
import {
  Check,
  Clock,
  CupSoda,
  Flame,
  Mic,
  MicOff,
  Plus,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';

interface QuickSearchModalProps {
  isOpen: boolean;
  currentTableName: string;
  foodItems: FoodItem[];
  currentTableOrders: OrderItem[];
  popularityMap: Record<string, number>;
  initialScope?: MenuScope;
  onClose: () => void;
  onQuickAddOne: (food: FoodItem) => void;
  onSelectForDetails: (food: FoodItem) => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function HighlightedName({ name, query }: { name: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{name}</>;
  const idx = name.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, idx)}
      <mark className="bg-amber-300/80 dark:bg-amber-500/40 text-stone-950 dark:text-amber-100 rounded px-0.5">
        {name.slice(idx, idx + q.length)}
      </mark>
      {name.slice(idx + q.length)}
    </>
  );
}

export default function QuickSearchModal({
  isOpen,
  currentTableName,
  foodItems,
  currentTableOrders,
  popularityMap,
  initialScope = 'all',
  onClose,
  onQuickAddOne,
  onSelectForDetails,
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<MenuScope>(initialScope);
  const [selectedLetter, setSelectedLetter] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => getRecentSearches());
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  // Auto-focus search input when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => {
      clearTimeout(timer);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
    };
  }, [isOpen]);

  // Counts for Food vs Drink tabs
  const counts = useMemo(() => {
    let food = 0;
    let drink = 0;
    for (const item of foodItems) {
      if (item.deleted) continue;
      if (isDrinkItem(item)) drink++;
      else food++;
    }
    return { all: food + drink, food, drink };
  }, [foodItems]);

  // Dynamic Khmer initial letters for the active scope
  const availableLetters = useMemo(() => {
    const scoped = foodItems.filter((item) => {
      if (item.deleted) return false;
      if (scope === 'food') return !isDrinkItem(item);
      if (scope === 'drink') return isDrinkItem(item);
      return true;
    });
    const set = new Set<string>();
    for (const item of scoped) {
      const ch = (item.initialLetter || item.name.charAt(0)).trim();
      if (ch) set.add(ch);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'km'));
  }, [foodItems, scope]);

  // Ultra-fast ranked results
  const results = useMemo(() => {
    return smartSearchFoods(foodItems, {
      query,
      scope,
      initialLetter: selectedLetter,
      popularityMap,
    });
  }, [foodItems, query, scope, selectedLetter, popularityMap]);

  // Safe clamped highlight index
  const activeIdx = results.length > 0 ? Math.min(highlightedIndex, results.length - 1) : 0;

  // Map foodId -> quantity already in current table's bill
  const qtyByFoodId = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of currentTableOrders) {
      map.set(it.itemId, (map.get(it.itemId) || 0) + it.quantity);
    }
    return map;
  }, [currentTableOrders]);

  const currentTableTotal = useMemo(
    () => currentTableOrders.reduce((acc, it) => acc + it.sellingPrice * it.quantity, 0),
    [currentTableOrders]
  );

  const currentTableQty = useMemo(
    () => currentTableOrders.reduce((acc, it) => acc + it.quantity, 0),
    [currentTableOrders]
  );

  if (!isOpen) return null;

  const triggerQuickAdd = (food: FoodItem) => {
    onQuickAddOne(food);
    if (query.trim()) {
      setRecentSearches(addRecentSearch(query.trim()));
    }
    setRecentlyAddedId(food.id);
    setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === food.id ? null : prev));
    }, 650);
  };

  const triggerSelectDetails = (food: FoodItem) => {
    if (query.trim()) {
      setRecentSearches(addRecentSearch(query.trim()));
    }
    onSelectForDetails(food);
    onClose();
  };

  const handleToggleVoice = () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = 'km-KH';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript.trim()) {
          setQuery(transcript.trim());
          setSelectedLetter('');
          setHighlightedIndex(0);
        }
      };
      rec.onerror = () => {
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      const target = results[activeIdx];
      if (target) {
        triggerQuickAdd(target);
        // Select input text so cashier can immediately type the next dish/code
        inputRef.current?.select();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl h-[92dvh] sm:h-[85vh] bg-white dark:bg-neutral-900 border-t sm:border border-stone-200 dark:border-neutral-700 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-neutral-700" />
        </div>

        {/* Sticky Top Search Bar */}
        <div className="px-3.5 sm:px-5 pt-2 sm:pt-4 pb-3 border-b border-stone-200 dark:border-neutral-800 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-amber-600 dark:text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="ស្វែងរករហ័ស៖ ឈ្មោះ កូដកាត់ (បឆ, cafe, 5000)..."
                className="w-full h-12 bg-stone-100 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 focus:border-amber-500 rounded-2xl pl-11 pr-20 text-sm sm:text-base font-medium text-stone-900 dark:text-neutral-100 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:outline-none transition-colors"
              />

              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setHighlightedIndex(0);
                      inputRef.current?.focus();
                    }}
                    title="សម្អាត"
                    aria-label="សម្អាត"
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-200 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                {speechSupported && (
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    title={isListening ? 'បញ្ឈប់ការស្តាប់' : 'និយាយស្វែងរក (ខ្មែរ)'}
                    aria-label="និយាយស្វែងរក"
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                      isListening
                        ? 'bg-rose-500 text-white'
                        : 'text-stone-500 hover:text-amber-600 hover:bg-stone-200 dark:text-neutral-400 dark:hover:text-amber-400 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="h-12 px-3.5 rounded-2xl bg-stone-100 hover:bg-stone-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-stone-700 dark:text-neutral-200 text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap transition-colors"
            >
              បិទ
            </button>
          </div>

          {/* 1-Tap Food / Drink / Popular Scope Switcher */}
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-stone-100 dark:bg-neutral-850 border border-stone-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => {
                setScope('all');
                setSelectedLetter('');
                setHighlightedIndex(0);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                scope === 'all'
                  ? 'bg-white dark:bg-neutral-900 text-amber-600 dark:text-amber-400 shadow-sm'
                  : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
              }`}
            >
              <span>ទាំងអស់</span>
              <span className="text-[11px] opacity-70 tabular-nums">{counts.all}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setScope('food');
                setSelectedLetter('');
                setHighlightedIndex(0);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                scope === 'food'
                  ? 'bg-white dark:bg-neutral-900 text-amber-600 dark:text-amber-400 shadow-sm'
                  : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
              <span>ម្ហូប</span>
              <span className="text-[11px] opacity-70 tabular-nums">{counts.food}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setScope('drink');
                setSelectedLetter('');
                setHighlightedIndex(0);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                scope === 'drink'
                  ? 'bg-white dark:bg-neutral-900 text-sky-600 dark:text-sky-400 shadow-sm'
                  : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
              }`}
            >
              <CupSoda className="w-3.5 h-3.5 shrink-0" />
              <span>ភេសជ្ជៈ</span>
              <span className="text-[11px] opacity-70 tabular-nums">{counts.drink}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setScope('popular');
                setSelectedLetter('');
                setHighlightedIndex(0);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                scope === 'popular'
                  ? 'bg-white dark:bg-neutral-900 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>លក់ដាច់</span>
            </button>
          </div>

          {/* 1-Tap Khmer Consonant Strip (no typing needed!) */}
          {availableLetters.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
              <button
                type="button"
                onClick={() => {
                  setSelectedLetter('');
                  setHighlightedIndex(0);
                }}
                className={`h-9 px-3 rounded-xl text-xs font-bold shrink-0 whitespace-nowrap transition-colors border ${
                  selectedLetter === ''
                    ? 'bg-stone-900 text-white border-stone-900 dark:bg-neutral-200 dark:text-neutral-900 dark:border-neutral-200'
                    : 'bg-stone-100 text-stone-600 border-stone-200 dark:bg-neutral-850 dark:text-neutral-400 dark:border-neutral-800'
                }`}
              >
                គ្រប់អក្សរ
              </button>
              {availableLetters.map((letter) => (
                <button
                  key={letter}
                  type="button"
                  onClick={() => {
                    setSelectedLetter((prev) => (prev === letter ? '' : letter));
                    setHighlightedIndex(0);
                  }}
                  className={`w-9 h-9 rounded-xl text-sm font-black shrink-0 flex items-center justify-center transition-colors border ${
                    selectedLetter === letter
                      ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200 border-stone-200 dark:bg-neutral-850 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:border-neutral-800'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>
          )}

          {/* Recent Searches (only shown when search input is empty) */}
          {!query.trim() && recentSearches.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
              <Clock className="w-3.5 h-3.5 text-stone-400 dark:text-neutral-500 shrink-0" />
              {recentSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    setHighlightedIndex(0);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-stone-700 dark:text-neutral-300 shrink-0 whitespace-nowrap transition-colors"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  clearRecentSearches();
                  setRecentSearches([]);
                }}
                className="text-[11px] text-stone-400 hover:text-rose-500 dark:text-neutral-500 dark:hover:text-rose-400 px-1.5 shrink-0 whitespace-nowrap"
              >
                សម្អាត
              </button>
            </div>
          )}
        </div>

        {/* Fast Result Count Header */}
        <div className="px-4 py-2 bg-stone-50 dark:bg-neutral-950/60 border-b border-stone-200/80 dark:border-neutral-800 flex items-center justify-between text-xs text-stone-500 dark:text-neutral-400 shrink-0">
          <span>
            រកឃើញ <strong className="text-stone-900 dark:text-neutral-100 tabular-nums">{results.length}</strong> មុខ
            {query.trim() ? ` · "${query.trim()}"` : ''}
          </span>
          <span className="hidden sm:inline">ចុច +1 បញ្ចូលភ្លាម · ចុចឈ្មោះដើម្បីដាក់ចំណាំ/ចំនួន</span>
          <span className="sm:hidden">ចុច +1 បញ្ចូលភ្លាម</span>
        </div>

        {/* Scrollable Compact Results List */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-neutral-800/90">
          {results.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-stone-600 dark:text-neutral-300">
                មិនមានម្ហូប ឬភេសជ្ជៈត្រូវនឹង &ldquo;{query || selectedLetter}&rdquo; ទេ
              </p>
              <p className="text-xs text-stone-400 dark:text-neutral-500">
                សាកល្បងវាយកូដកាត់ (ឧ. បឆ, កហ, cafe) ឬប្ដូរទៅផ្ទាំង &ldquo;ទាំងអស់&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setScope('all');
                  setSelectedLetter('');
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs sm:text-sm font-bold transition-colors min-h-[44px]"
              >
                បង្ហាញមុខម្ហូបទាំងអស់
              </button>
            </div>
          ) : (
            results.map((food, idx) => {
              const inBillQty = qtyByFoodId.get(food.id) || 0;
              const isHighlighted = idx === activeIdx && Boolean(query.trim());
              const justAdded = recentlyAddedId === food.id;
              const popCount = popularityMap[food.id] || 0;

              return (
                <div
                  key={food.id}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`flex items-center gap-3 px-3.5 sm:px-5 py-2.5 min-h-[66px] transition-colors ${
                    isHighlighted
                      ? 'bg-amber-50/90 dark:bg-amber-500/10'
                      : 'hover:bg-stone-50 dark:hover:bg-neutral-850/70'
                  }`}
                >
                  {/* Tap thumbnail + name to open SalesCard (quantity keypad & notes) */}
                  <button
                    type="button"
                    onClick={() => triggerSelectDetails(food)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left"
                  >
                    <div className="w-12 h-12 rounded-xl bg-stone-100 dark:bg-neutral-800 overflow-hidden shrink-0 border border-stone-200/80 dark:border-neutral-700/80">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={food.image}
                        alt={food.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-sm sm:text-base font-bold text-stone-900 dark:text-neutral-100 truncate">
                        <HighlightedName name={food.name} query={query} />
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-neutral-400 truncate mt-0.5">
                        <span className="truncate">{food.category}</span>
                        {food.shortCode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                              {food.shortCode}
                            </span>
                          </>
                        )}
                        {popCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">លក់ {popCount}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 pl-1">
                      <div className="text-sm sm:text-base font-black text-amber-600 dark:text-amber-400 tabular-nums whitespace-nowrap">
                        {formatKHR(food.sellingPrice)}
                      </div>
                      {inBillQty > 0 && (
                        <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          ក្នុងបុង x{inBillQty}
                        </div>
                      )}
                    </div>
                  </button>

                  {/* 1-Tap Instant +1 Add Button (stays open for rapid multi-item ordering) */}
                  <button
                    type="button"
                    onClick={() => triggerQuickAdd(food)}
                    aria-label={`បន្ថែម ${food.name} +1`}
                    className={`min-h-[44px] min-w-[56px] px-3 rounded-xl font-black text-sm flex items-center justify-center gap-0.5 transition-all active:scale-95 shrink-0 ${
                      justAdded
                        ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
                    }`}
                  >
                    {justAdded ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>1</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Bottom Table Summary Bar */}
        <div className="px-4 py-3 bg-stone-50 dark:bg-neutral-950 border-t border-stone-200 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0">
            <div className="text-xs text-stone-500 dark:text-neutral-400 truncate">
              {currentTableName} · <span className="tabular-nums font-semibold">{currentTableQty}</span> មុខ
            </div>
            <div className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400 tabular-nums">
              {formatKHR(currentTableTotal)}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 sm:px-6 rounded-2xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-extrabold text-sm transition-colors shadow-md shadow-amber-500/20 whitespace-nowrap active:scale-[0.98]"
          >
            រួចរាល់ (មើលបុង)
          </button>
        </div>
      </div>
    </div>
  );
}

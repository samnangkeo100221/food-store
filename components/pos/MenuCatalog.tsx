'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { FoodItem, OrderItem } from '@/lib/types';
import { formatKHR } from '@/lib/data';
import { filterFoodsFast, searchFoodsInIndexedDB } from '@/lib/db';
import { isDrinkItem, MenuScope } from '@/lib/searchUtils';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CupSoda,
  Flame,
  Plus,
  Search,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';

interface MenuCatalogToolbarProps {
  foodItems: FoodItem[];
  menuScope: MenuScope;
  selectedCategory: string;
  selectedInitialLetter: string;
  searchQuery: string;
  isCatalogCollapsed: boolean;
  onSelectScope: (scope: MenuScope) => void;
  onSelectCategory: (cat: string) => void;
  onSelectInitialLetter: (letter: string) => void;
  onSearchQueryChange: (q: string) => void;
  onOpenQuickSearch: (scope?: MenuScope) => void;
  onToggleCollapse: () => void;
}

export function MenuCatalogToolbar({
  foodItems,
  menuScope,
  selectedCategory,
  selectedInitialLetter,
  searchQuery,
  isCatalogCollapsed,
  onSelectScope,
  onSelectCategory,
  onSelectInitialLetter,
  onSearchQueryChange,
  onOpenQuickSearch,
  onToggleCollapse,
}: MenuCatalogToolbarProps) {
  // Counts for Food vs Drink scope tabs
  const scopeCounts = useMemo(() => {
    let food = 0;
    let drink = 0;
    for (const item of foodItems) {
      if (item.deleted) continue;
      if (isDrinkItem(item)) drink++;
      else food++;
    }
    return { all: food + drink, food, drink };
  }, [foodItems]);

  // Scoped items for dynamically building relevant categories & letters
  const scopedItems = useMemo(() => {
    return foodItems.filter((f) => {
      if (f.deleted) return false;
      if (menuScope === 'food') return !isDrinkItem(f);
      if (menuScope === 'drink') return isDrinkItem(f);
      return true;
    });
  }, [foodItems, menuScope]);

  const categories = useMemo(() => {
    const cats = ['ទាំងអស់'];
    const unique = Array.from(new Set(scopedItems.map((f) => f.category)));
    return [...cats, ...unique];
  }, [scopedItems]);

  const availableInitialLetters = useMemo(() => {
    const relevantItems =
      selectedCategory === 'ទាំងអស់'
        ? scopedItems
        : scopedItems.filter((f) => f.category === selectedCategory);

    const letterSet = new Set<string>();
    relevantItems.forEach((item) => {
      if (item.initialLetter) {
        letterSet.add(item.initialLetter.trim());
      } else if (item.name) {
        letterSet.add(item.name.trim().charAt(0));
      }
    });

    return Array.from(letterSet)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'km'));
  }, [scopedItems, selectedCategory]);

  return (
    <div className="bg-white dark:bg-neutral-850 border border-stone-200 dark:border-neutral-800 rounded-xl sm:rounded-2xl p-2.5 sm:p-3 shadow-sm space-y-2.5">
      {/* Row 1: Fast Scope Switcher (All / Food / Drink / Popular) + Ultra-Fast Quick Search Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200 dark:border-neutral-800/80">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-neutral-900 border border-stone-200 dark:border-neutral-800 flex-1 sm:max-w-lg">
          <button
            type="button"
            onClick={() => {
              onSelectScope('all');
              onSelectCategory('ទាំងអស់');
              onSelectInitialLetter('');
            }}
            className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              menuScope === 'all'
                ? 'bg-white dark:bg-neutral-800 text-amber-600 dark:text-amber-400 shadow-xs'
                : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
            }`}
          >
            <span>ទាំងអស់</span>
            <span className="text-[11px] opacity-70 tabular-nums">{scopeCounts.all}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectScope('food');
              onSelectCategory('ទាំងអស់');
              onSelectInitialLetter('');
              if (isCatalogCollapsed) onToggleCollapse();
            }}
            className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              menuScope === 'food'
                ? 'bg-white dark:bg-neutral-800 text-amber-600 dark:text-amber-400 shadow-xs'
                : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
            <span>ម្ហូប</span>
            <span className="text-[11px] opacity-70 tabular-nums">{scopeCounts.food}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectScope('drink');
              onSelectCategory('ទាំងអស់');
              onSelectInitialLetter('');
              if (isCatalogCollapsed) onToggleCollapse();
            }}
            className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              menuScope === 'drink'
                ? 'bg-white dark:bg-neutral-800 text-sky-600 dark:text-sky-400 shadow-xs'
                : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
            }`}
          >
            <CupSoda className="w-3.5 h-3.5 shrink-0" />
            <span>ភេសជ្ជៈ</span>
            <span className="text-[11px] opacity-70 tabular-nums">{scopeCounts.drink}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectScope('popular');
              onSelectCategory('ទាំងអស់');
              onSelectInitialLetter('');
              if (isCatalogCollapsed) onToggleCollapse();
            }}
            className={`min-h-[38px] px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
              menuScope === 'popular'
                ? 'bg-white dark:bg-neutral-800 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-stone-600 dark:text-neutral-400 hover:text-stone-900 dark:hover:text-neutral-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>លក់ដាច់</span>
          </button>
        </div>

        {/* Dedicated 1-Tap Ultra-Fast Search & Quick-Add Trigger */}
        <button
          type="button"
          onClick={() => onOpenQuickSearch(menuScope)}
          className="flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-extrabold text-xs sm:text-sm transition-colors shadow-sm shadow-amber-500/20 whitespace-nowrap shrink-0 active:scale-[0.98]"
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>ស្វែងរករហ័ស (+1 ភ្លាម)</span>
          <span className="hidden lg:inline text-[11px] font-mono opacity-75 px-1.5 py-0.5 rounded bg-neutral-950/15">
            /
          </span>
        </button>
      </div>

      {/* Row 2: Categories (2 horizontal rows) + Compact Fast Search + Toggle Catalog Arrow */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {/* Categories arranged in TWO HORIZONTAL ROWS */}
        <div className="grid grid-rows-2 grid-flow-col gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 scrollbar-thin auto-cols-max flex-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                onSelectCategory(cat);
                onSelectInitialLetter('');
              }}
              className={`px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm md:text-base font-bold whitespace-nowrap transition-colors border min-h-[40px] sm:min-h-[44px] flex items-center justify-center ${
                selectedCategory === cat
                  ? 'bg-amber-500 text-neutral-950 font-bold border-amber-500 dark:border-amber-400 shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:text-stone-900 border-stone-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200 dark:border-neutral-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Compact Fast Search Input + Clear (X) + Collapse Arrow */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:w-56 md:w-64">
            <Search className="w-4 h-4 text-stone-400 dark:text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchQueryChange(e.target.value);
                if (isCatalogCollapsed && e.target.value.trim()) {
                  onToggleCollapse();
                }
              }}
              placeholder="រកម្ហូប/ភេសជ្ជៈ (បឆ, cafe, 5000)..."
              className="w-full h-11 bg-stone-50 dark:bg-neutral-900 border border-stone-300 dark:border-neutral-700 focus:border-amber-500 rounded-xl sm:rounded-2xl pl-9 pr-9 text-xs sm:text-sm font-medium text-stone-900 dark:text-neutral-100 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                title="សម្អាតការស្វែងរក"
                aria-label="សម្អាតការស្វែងរក"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 hover:bg-stone-200 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Toggle Catalog Downward/Upward Arrow Button */}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isCatalogCollapsed ? 'បង្ហាញបញ្ជីម្ហូប' : 'លាក់បញ្ជីម្ហូប'}
            aria-label={isCatalogCollapsed ? 'បង្ហាញបញ្ជីម្ហូប' : 'លាក់បញ្ជីម្ហូប'}
            className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-semibold border transition-all shrink-0 flex items-center justify-center min-w-[44px] min-h-[44px] ${
              isCatalogCollapsed
                ? 'bg-amber-500 text-neutral-950 border-amber-500 dark:border-amber-400 shadow-sm'
                : 'bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200 hover:text-stone-950 dark:bg-neutral-900 dark:text-neutral-300 dark:border-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
            }`}
          >
            {isCatalogCollapsed ? (
              <ChevronUp className="w-5 h-5" />
            ) : (
              <ChevronDown className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Initial Letter quick filter (2 horizontal rows) */}
      {availableInitialLetters.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-stone-200 dark:border-neutral-800/80 pb-0.5 scrollbar-thin">
          <span className="text-xs sm:text-sm text-stone-500 dark:text-neutral-400 font-bold shrink-0 mr-1">
            អក្សរ:
          </span>
          <div className="grid grid-rows-2 grid-flow-col gap-1.5 auto-cols-max">
            <button
              type="button"
              onClick={() => onSelectInitialLetter('')}
              className={`row-span-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center border min-h-[44px] ${
                selectedInitialLetter === ''
                  ? 'bg-stone-900 text-white border-stone-900 dark:bg-neutral-200 dark:text-neutral-900 dark:border-neutral-300 shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:text-stone-900 border-stone-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200 dark:border-neutral-800'
              }`}
            >
              ទាំងអស់
            </button>
            {availableInitialLetters.map((letter) => (
              <button
                key={letter}
                type="button"
                onClick={() =>
                  onSelectInitialLetter(selectedInitialLetter === letter ? '' : letter)
                }
                className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-sm sm:text-base font-black transition-all border ${
                  selectedInitialLetter === letter
                    ? 'bg-amber-500 text-neutral-950 border-amber-500 dark:border-amber-400 shadow-sm'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200 border-stone-200 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:border-neutral-800'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface MenuCatalogProps {
  foodItems: FoodItem[];
  currentTableOrders: OrderItem[];
  activeFoodId: string | null;
  menuScope: MenuScope;
  selectedCategory: string;
  selectedInitialLetter: string;
  searchQuery: string;
  popularityMap: Record<string, number>;
  onSelectDish: (food: FoodItem) => void;
  onQuickAddOne: (food: FoodItem) => void;
  onResetFilters: () => void;
}

export default function MenuCatalog({
  foodItems,
  currentTableOrders,
  activeFoodId,
  menuScope,
  selectedCategory,
  selectedInitialLetter,
  searchQuery,
  popularityMap,
  onSelectDish,
  onQuickAddOne,
  onResetFilters,
}: MenuCatalogProps) {
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  // Instant synchronous smart filter + IndexedDB query backing
  const instantDishes = useMemo(
    () =>
      filterFoodsFast(
        foodItems,
        searchQuery,
        selectedCategory,
        selectedInitialLetter,
        menuScope,
        popularityMap
      ),
    [foodItems, searchQuery, selectedCategory, selectedInitialLetter, menuScope, popularityMap]
  );

  const queryKey = `${searchQuery.trim()}|${menuScope}|${selectedCategory}|${selectedInitialLetter}|${foodItems.length}`;
  const [indexedDbResult, setIndexedDbResult] = useState<{
    key: string;
    items: FoodItem[];
  } | null>(null);

  useEffect(() => {
    if (!searchQuery.trim()) return;
    let cancelled = false;

    searchFoodsInIndexedDB(
      searchQuery,
      selectedCategory,
      selectedInitialLetter,
      menuScope,
      popularityMap
    )
      .then((res) => {
        if (!cancelled) {
          setIndexedDbResult({ key: queryKey, items: res });
        }
      })
      .catch(() => {
        // Fallback to instantDishes on error
      });

    return () => {
      cancelled = true;
    };
  }, [queryKey, searchQuery, selectedCategory, selectedInitialLetter, menuScope, popularityMap]);

  const filteredDishes =
    searchQuery.trim() && indexedDbResult && indexedDbResult.key === queryKey
      ? indexedDbResult.items
      : instantDishes;

  // Map foodId -> total quantity currently in active table's bill
  const qtyByFoodId = useMemo(() => {
    const map = new Map<string, number>();
    currentTableOrders.forEach((it) => {
      map.set(it.itemId, (map.get(it.itemId) || 0) + it.quantity);
    });
    return map;
  }, [currentTableOrders]);

  const handleCardQuickAdd = (e: React.MouseEvent, food: FoodItem) => {
    e.stopPropagation();
    onQuickAddOne(food);
    setJustAddedId(food.id);
    setTimeout(() => {
      setJustAddedId((prev) => (prev === food.id ? null : prev));
    }, 600);
  };

  return (
    <div className="lg:col-span-7 xl:col-span-7 space-y-3">
      <div className="flex items-center justify-between text-xs sm:text-sm text-stone-500 dark:text-neutral-400 px-1">
        <span className="font-bold text-stone-800 dark:text-neutral-200">
          {menuScope === 'drink'
            ? 'បញ្ជីភេសជ្ជៈ'
            : menuScope === 'food'
            ? 'បញ្ជីម្ហូប'
            : menuScope === 'popular'
            ? 'មុខម្ហូប និងភេសជ្ជៈលក់ដាច់'
            : 'បញ្ជីម្ហូប និងភេសជ្ជៈ'}{' '}
          · <span className="tabular-nums">{filteredDishes.length}</span> មុខ
        </span>
        <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          ចុច +1 បញ្ចូលភ្លាម · ចុចកាតដាក់ចំនួន/ចំណាំ
        </span>
      </div>

      {filteredDishes.length === 0 ? (
        <div className="bg-white dark:bg-neutral-850 border border-stone-200 dark:border-neutral-800 rounded-2xl p-8 text-center text-xs sm:text-sm text-stone-500 dark:text-neutral-400 space-y-2">
          <p>មិនមានមុខម្ហូប ឬភេសជ្ជៈត្រូវនឹងការស្វែងរកនេះទេ។</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200 text-xs sm:text-sm font-semibold rounded-xl transition-colors"
          >
            កំណត់តម្រងឡើងវិញ
          </button>
        </div>
      ) : (
        /* 3 VERTICAL COLUMNS GRID */
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {filteredDishes.map((food) => {
            const isSelected = activeFoodId === food.id;
            const inBillQty = qtyByFoodId.get(food.id) || 0;
            const isJustAdded = justAddedId === food.id;

            return (
              <div
                key={food.id}
                onClick={() => onSelectDish(food)}
                className={`group relative bg-white dark:bg-neutral-850 border rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between shadow-sm ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/30 bg-amber-50/40 dark:bg-neutral-800'
                    : 'border-stone-200 hover:border-stone-300 dark:border-neutral-800 dark:hover:border-neutral-700'
                }`}
              >
                {/* Image Box - Square */}
                <div className="relative aspect-square w-full bg-stone-100 dark:bg-neutral-900 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={food.image}
                    alt={food.name}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  {/* ShortCode corner label */}
                  {food.shortCode && (
                    <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-neutral-950/75 text-amber-300 text-[10px] font-bold font-mono backdrop-blur-xs">
                      {food.shortCode}
                    </div>
                  )}

                  {/* In-Bill count badge */}
                  {inBillQty > 0 && (
                    <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-amber-500 text-neutral-950 text-xs font-black shadow-md tabular-nums">
                      x{inBillQty}
                    </div>
                  )}

                  {/* 1-Tap Instant +1 Button right on the card */}
                  <button
                    type="button"
                    onClick={(e) => handleCardQuickAdd(e, food)}
                    title={`បន្ថែម ${food.name} +1 ភ្លាម`}
                    aria-label={`បន្ថែម ${food.name} +1 ភ្លាម`}
                    className={`absolute bottom-1.5 right-1.5 min-w-[38px] min-h-[38px] sm:min-w-[42px] sm:min-h-[42px] px-2 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-0.5 shadow-md transition-all active:scale-90 ${
                      isJustAdded
                        ? 'bg-emerald-500 text-white'
                        : 'bg-emerald-600/95 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {isJustAdded ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>1</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Content */}
                <div className="p-2 sm:p-2.5 space-y-0.5">
                  <h4 className="text-xs sm:text-sm md:text-base font-bold text-stone-900 dark:text-neutral-100 line-clamp-1 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors leading-snug">
                    {food.name}
                  </h4>
                  <div className="pt-0.5">
                    <span className="text-sm sm:text-base md:text-lg font-black text-amber-600 dark:text-amber-400 tabular-nums">
                      {formatKHR(food.sellingPrice)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

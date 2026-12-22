'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { FoodItem } from '@/lib/types';
import { formatKHR, formatUSD, extractInitialLetter, createFoodPlaceholderSvg } from '@/lib/data';
import CameraModal from './CameraModal';
import ConfirmDialog from './ConfirmDialog';
import CategoryManagerModal from './CategoryManagerModal';
import { DEFAULT_FOOD_CATEGORIES, mergeFoodCategories } from '@/lib/food-categories';
import {
  Plus,
  Edit2,
  Trash2,
  Camera,
  Upload,
  Search,
  Check,
  X,
  TrendingUp,
  Image as ImageIcon,
  Sparkles,
  ArrowUpDown,
  Layers,
} from 'lucide-react';

type FoodSortOption = 'default' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc';

interface FoodManagementViewProps {
  foodItems: FoodItem[];
  categoriesList?: string[];
  onAddCategory?: (name: string) => { ok: boolean; error?: string };
  onRenameCategory?: (oldName: string, newName: string) => { ok: boolean; error?: string };
  onDeleteCategory?: (name: string, fallbackCategory?: string) => { ok: boolean; error?: string };
  onAddFood: (food: FoodItem) => void;
  onUpdateFood: (food: FoodItem) => void;
  onDeleteFood: (id: string) => void;
  isAddModalOpenInitially?: boolean;
}

export default function FoodManagementView({
  foodItems,
  categoriesList,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onAddFood,
  onUpdateFood,
  onDeleteFood,
  isAddModalOpenInitially = false,
}: FoodManagementViewProps) {
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(isAddModalOpenInitially);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Camera modal state
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  // Confirm delete dialog state
  const [pendingDeleteFood, setPendingDeleteFood] = useState<FoodItem | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState('បាយ និង ឆា');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [initialLetter, setInitialLetter] = useState('');
  const [image, setImage] = useState('');
  const [costPrice, setCostPrice] = useState<number>(5000);
  const [sellingPrice, setSellingPrice] = useState<number>(10000);

  // Filter, Search & Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ទាំងអស់');
  const [sortBy, setSortBy] = useState<FoodSortOption>('default');

  // Category manager modal state
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);

  // Track actual visible viewport height so the modal stays fully scrollable above the mobile soft keyboard
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!isModalOpen || typeof window === 'undefined') return;
    const vv = window.visualViewport;
    let rafId: number | null = null;
    const update = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        setViewportHeight(vv ? Math.round(vv.height) : window.innerHeight);
      });
    };
    update();
    if (vv) {
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      };
    }
    window.addEventListener('resize', update);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', update);
    };
  }, [isModalOpen]);

  const handleFieldFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    const el = e.currentTarget;
    window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  };

  // Existing categories (shared with POSView when provided)
  const categories = useMemo(() => {
    if (categoriesList && categoriesList.length > 0) {
      return mergeFoodCategories(categoriesList, foodItems);
    }
    return mergeFoodCategories(DEFAULT_FOOD_CATEGORIES, foodItems);
  }, [categoriesList, foodItems]);

  const handleManagedAddCategory = (newCatName: string) => {
    if (onAddCategory) {
      return onAddCategory(newCatName);
    }
    return { ok: false, error: 'មិនអាចរក្សាទុកប្រភេទថ្មីបានទេ។' };
  };

  const handleManagedRenameCategory = (oldName: string, newName: string) => {
    if (!onRenameCategory) {
      return { ok: false, error: 'មិនអាចកែប្រែប្រភេទបានទេ។' };
    }
    const res = onRenameCategory(oldName, newName);
    if (res.ok) {
      const cleanedNew = newName.trim().replace(/\s+/g, ' ');
      if (selectedCategory === oldName) setSelectedCategory(cleanedNew);
      if (category === oldName) setCategory(cleanedNew);
    }
    return res;
  };

  const handleManagedDeleteCategory = (targetName: string, fallbackCategory?: string) => {
    if (!onDeleteCategory) {
      return { ok: false, error: 'មិនអាចលុបប្រភេទបានទេ។' };
    }
    const res = onDeleteCategory(targetName, fallbackCategory);
    if (res.ok) {
      if (selectedCategory === targetName) setSelectedCategory('ទាំងអស់');
      if (category === targetName) {
        setCategory(fallbackCategory || categories.find((c) => c !== targetName) || DEFAULT_FOOD_CATEGORIES[0]);
      }
    }
    return res;
  };

  // Open modal for new food
  const handleOpenAdd = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    setCategory(categories[0] || 'បាយ និង ឆា');
    setIsCustomCategory(false);
    setCustomCategory('');
    setInitialLetter('');
    setImage(createFoodPlaceholderSvg('មុខម្ហូបថ្មី', 'បាយ និង ឆា', '#b45309'));
    setCostPrice(5000);
    setSellingPrice(10000);
    setIsModalOpen(true);
  };

  // Open modal for editing
  const handleOpenEdit = (item: FoodItem) => {
    setIsEditing(true);
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setIsCustomCategory(false);
    setCustomCategory('');
    setInitialLetter(item.initialLetter || extractInitialLetter(item.name));
    setImage(item.image);
    setCostPrice(item.costPrice);
    setSellingPrice(item.sellingPrice);
    setIsModalOpen(true);
  };

  // Handle Name change with auto-deriving initial letter
  const handleNameChange = (val: string) => {
    setName(val);
    const letter = extractInitialLetter(val);
    setInitialLetter(letter);
  };

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle camera capture callback
  const handleCameraCapture = (capturedDataUrl: string) => {
    setImage(capturedDataUrl);
  };

  // Form submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const effectiveCategory = isCustomCategory && customCategory.trim() ? customCategory.trim() : category;
    if (isCustomCategory && customCategory.trim() && onAddCategory) {
      onAddCategory(effectiveCategory);
    }
    const effectiveInitialLetter = initialLetter.trim() || extractInitialLetter(name);
    const effectiveImage = image || createFoodPlaceholderSvg(name, effectiveCategory, '#b45309');

    if (isEditing && editingId) {
      const updatedItem: FoodItem = {
        id: editingId,
        name: name.trim(),
        category: effectiveCategory,
        initialLetter: effectiveInitialLetter,
        image: effectiveImage,
        costPrice: Math.max(0, Number(costPrice) || 0),
        sellingPrice: Math.max(0, Number(sellingPrice) || 0),
        createdAt: Date.now(),
      };
      onUpdateFood(updatedItem);
    } else {
      const newItem: FoodItem = {
        id: 'food-' + Date.now(),
        name: name.trim(),
        category: effectiveCategory,
        initialLetter: effectiveInitialLetter,
        image: effectiveImage,
        costPrice: Math.max(0, Number(costPrice) || 0),
        sellingPrice: Math.max(0, Number(sellingPrice) || 0),
        createdAt: Date.now(),
      };
      onAddFood(newItem);
    }

    setIsModalOpen(false);
  };

  // Filtered and Sorted foods
  const filteredFoods = useMemo(() => {
    const result = foodItems.filter((item) => {
      const matchesCategory =
        selectedCategory === 'ទាំងអស់' || item.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        item.initialLetter.includes(searchQuery.trim());
      return matchesCategory && matchesSearch;
    });

    if (sortBy === 'price_asc') {
      result.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else if (sortBy === 'name_asc') {
      result.sort((a, b) => a.name.localeCompare(b.name, 'km'));
    } else if (sortBy === 'name_desc') {
      result.sort((a, b) => b.name.localeCompare(a.name, 'km'));
    }

    return result;
  }, [foodItems, selectedCategory, searchQuery, sortBy]);

  const unitProfit = sellingPrice - costPrice;
  const marginPercent = sellingPrice > 0 ? ((unitProfit / sellingPrice) * 100).toFixed(0) : '0';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-neutral-850 border border-neutral-800 rounded-2xl p-5 shadow-sm">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-neutral-100 flex items-center gap-2">
            <span>ទំព័រគ្រប់គ្រងមុខម្ហូប (Food Items & Menu)</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 font-mono">
              {foodItems.length} មុខ
            </span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            សម្រាប់បញ្ចូល, កែប្រែ, និងលុបមុខម្ហូប ឬភេសជ្ជៈ ជាមួយថ្លៃដើម និងថ្លៃលក់
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAddCategory && (
            <button
              type="button"
              onClick={() => setIsCategoryManagerOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-100 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap"
            >
              <Layers className="w-4 h-4 text-amber-400" />
              <span>គ្រប់គ្រងប្រភេទ</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs sm:text-sm transition-colors shadow-md shadow-amber-500/20 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>បញ្ចូលមុខម្ហូបថ្មី</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-neutral-850 border border-neutral-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ស្វែងរកតាមឈ្មោះមុខម្ហូប ឬអក្សរដំបូង..."
            className="w-full bg-neutral-900 border border-neutral-700 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <ArrowUpDown className="w-4 h-4 text-neutral-400 shrink-0" />
          <select
            aria-label="តម្រៀបមុខម្ហូប"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as FoodSortOption)}
            className="w-full sm:w-auto bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-neutral-100 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="default">តម្រៀប: លំនាំដើម</option>
            <option value="price_asc">តម្លៃ: ទាប → ខ្ពស់</option>
            <option value="price_desc">តម្លៃ: ខ្ពស់ → ទាប</option>
            <option value="name_asc">អក្ខរក្រម: ក → អ</option>
            <option value="name_desc">អក្ខរក្រម: អ → ក</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setSelectedCategory('ទាំងអស់')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
              selectedCategory === 'ទាំងអស់'
                ? 'bg-amber-500 text-neutral-950 font-semibold shadow-sm'
                : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200 border border-neutral-800'
            }`}
          >
            ទាំងអស់ ({foodItems.length})
          </button>
          {categories.map((cat) => {
            const count = foodItems.filter((f) => f.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-amber-500 text-neutral-950 font-semibold shadow-sm'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200 border border-neutral-800'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Foods Table / Grid */}
      <div className="bg-neutral-850 border border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-neutral-400 bg-neutral-900/60 text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4 font-semibold">រូបភាព & ឈ្មោះម្ហូប</th>
                <th className="py-3 px-3 font-semibold">ប្រភេទ</th>
                <th className="py-3 px-2 font-semibold text-center">អក្សរដំបូង</th>
                <th className="py-3 px-3 font-semibold text-right">ថ្លៃដើម</th>
                <th className="py-3 px-3 font-semibold text-right">ថ្លៃលក់</th>
                <th className="py-3 px-3 font-semibold text-right">ចំណេញ/ចាន</th>
                <th className="py-3 px-4 font-semibold text-center">សកម្មភាព</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {filteredFoods.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-neutral-500 text-xs">
                    មិនមានមុខម្ហូបណាត្រូវនឹងការស្វែងរកនេះទេ។
                  </td>
                </tr>
              ) : (
                filteredFoods.map((food) => {
                  const profit = food.sellingPrice - food.costPrice;
                  const profitMargin =
                    food.sellingPrice > 0 ? ((profit / food.sellingPrice) * 100).toFixed(0) : '0';

                  return (
                    <tr key={food.id} className="hover:bg-neutral-800/40 transition-colors">
                      {/* Name & Photo */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-neutral-900 overflow-hidden shrink-0 border border-neutral-700">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={food.image}
                              alt={food.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <span className="font-semibold text-neutral-100 block">
                              {food.name}
                            </span>
                            <span className="text-[11px] text-neutral-500">
                              កូដ: #{food.id.slice(-4)}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3 text-neutral-300">
                        <span className="text-xs">{food.category}</span>
                      </td>

                      {/* Initial Letter */}
                      <td className="py-3 px-2 text-center">
                        <span className="inline-flex w-7 h-7 items-center justify-center rounded-lg bg-neutral-900 border border-neutral-700 text-amber-400 font-bold text-xs">
                          {food.initialLetter || food.name.charAt(0)}
                        </span>
                      </td>

                      {/* Cost Price */}
                      <td className="py-3 px-3 text-right tabular-nums text-neutral-400">
                        {formatKHR(food.costPrice)}
                      </td>

                      {/* Selling Price */}
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-neutral-100">
                        {formatKHR(food.sellingPrice)}
                      </td>

                      {/* Profit per item */}
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span className="font-semibold text-emerald-400 block">
                          +{formatKHR(profit)}
                        </span>
                        <span className="text-[10px] text-neutral-500">
                          {profitMargin}% margin
                        </span>
                      </td>

                      {/* Actions: Edit & Delete */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(food)}
                            className="p-1.5 rounded-lg border border-neutral-700 text-neutral-300 hover:text-amber-400 hover:border-amber-500/50 hover:bg-neutral-800 transition-colors"
                            title="កែប្រែមុខម្ហូប (Edit)"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setPendingDeleteFood(food)}
                            className="p-1.5 rounded-lg border border-neutral-700 text-neutral-400 hover:text-red-400 hover:border-red-500/50 hover:bg-neutral-800 transition-colors"
                            title="លុបមុខម្ហូប (Delete)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Food Modal (Mobile-keyboard-safe scrollable layout) */}
      {isModalOpen && (
        <div
          className="fixed inset-x-0 top-0 z-[70] flex flex-col justify-start sm:justify-center items-center bg-black/80 backdrop-blur-sm p-2.5 sm:p-4 overflow-hidden"
          style={{ height: viewportHeight ? `${viewportHeight}px` : '100dvh' }}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            style={{
              maxHeight: viewportHeight ? `${Math.max(260, viewportHeight - 20)}px` : 'calc(100dvh - 1.25rem)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Pinned Modal Header */}
            <div className="shrink-0 flex items-center justify-between border-b border-neutral-800 px-4 sm:px-6 py-3 bg-neutral-900">
              <h3 className="text-base font-bold text-neutral-100">
                {isEditing ? 'កែប្រែមុខម្ហូប' : 'បញ្ចូលមុខម្ហូបថ្មី'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
                aria-label="បិទ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Internally Scrollable Form Body */}
            <form
              onSubmit={handleSubmit}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 pb-10 space-y-4 scrollbar-thin"
            >
              {/* Row 1: Name & Initial Letter */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-xs font-medium text-neutral-300">
                    ឈ្មោះទំនិញ / មុខម្ហូប <span className="text-red-400">*</span>:
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onFocus={handleFieldFocus}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="ឧ. បាយឆាសាច់គោ, អាម៉ុកត្រី..."
                    className="w-full scroll-mt-16 bg-neutral-850 border border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm text-neutral-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="sm:col-span-1 space-y-1">
                  <label className="text-xs font-medium text-neutral-300" title="អក្សរដំបូងសម្រាប់ច្រោះ">
                    អក្សរដំបូង:
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={initialLetter}
                    onChange={(e) => setInitialLetter(e.target.value)}
                    placeholder="ក, ខ, ប..."
                    className="w-full text-center font-bold bg-neutral-850 border border-neutral-700 rounded-xl px-2 py-2 text-xs sm:text-sm text-amber-400 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Row 2: Category */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-neutral-300">ប្រភេទ (Category):</label>
                  <div className="flex items-center gap-2.5">
                    {onAddCategory && (
                      <button
                        type="button"
                        onClick={() => setIsCategoryManagerOpen(true)}
                        className="text-[11px] text-neutral-300 hover:text-amber-400 flex items-center gap-1"
                      >
                        <Layers className="w-3 h-3" />
                        <span>គ្រប់គ្រង</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsCustomCategory(!isCustomCategory)}
                      className="text-[11px] text-amber-400 hover:underline"
                    >
                      {isCustomCategory ? 'ជ្រើសរើសពីបញ្ជី' : '+ បង្កើតប្រភេទថ្មី'}
                    </button>
                  </div>
                </div>
                {isCustomCategory ? (
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="វាយបញ្ចូលឈ្មោះប្រភេទថ្មី..."
                    className="w-full bg-neutral-850 border border-neutral-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-neutral-100 focus:outline-none focus:border-amber-500"
                  />
                ) : (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-neutral-850 border border-neutral-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-neutral-100 focus:outline-none focus:border-amber-500"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Row 3: Image with Camera & Upload buttons */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-neutral-300">
                  រូបភាពមុខម្ហូប (ថតរូបពីកាមេរ៉ា ឬ Upload):
                </label>
                <div className="flex items-center gap-3">
                  {/* Image Preview Box */}
                  <div className="relative w-20 h-20 rounded-xl bg-neutral-850 border border-neutral-700 overflow-hidden shrink-0 flex items-center justify-center">
                    {image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={image} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-neutral-600" />
                    )}
                  </div>

                  {/* Buttons */}
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      {/* Take Photo with Camera */}
                      <button
                        type="button"
                        onClick={() => setIsCameraOpen(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium border border-neutral-700 transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5 text-amber-500" />
                        <span>ថតរូប (Camera)</span>
                      </button>

                      {/* Upload File */}
                      <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-medium border border-neutral-700 cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5 text-amber-500" />
                        <span>Upload រូបភាព</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setImage(createFoodPlaceholderSvg(name || 'មុខម្ហូប', category, '#b45309'))
                      }
                      className="text-[11px] text-neutral-400 hover:text-amber-400 flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      បង្កើតរូបគំនូរស្វ័យប្រវត្តិ (Generate Illustration)
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 4: Cost Price & Selling Price */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-300">ថ្លៃដើម (Cost Price ៛):</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    value={costPrice === 0 ? '' : costPrice}
                    placeholder="0"
                    onFocus={handleFieldFocus}
                    onChange={(e) => setCostPrice(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0))}
                    className="w-full scroll-mt-16 bg-neutral-850 border border-neutral-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-neutral-100 tabular-nums focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-[10px] text-neutral-500">{formatUSD(costPrice)}</span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-300">
                    ថ្លៃលក់ (Selling Price ៛) <span className="text-red-400">*</span>:
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    required
                    value={sellingPrice === 0 ? '' : sellingPrice}
                    placeholder="0"
                    onFocus={handleFieldFocus}
                    onChange={(e) => setSellingPrice(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0))}
                    className="w-full scroll-mt-16 bg-neutral-850 border border-neutral-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-amber-400 font-bold tabular-nums focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-[10px] text-neutral-500">{formatUSD(sellingPrice)}</span>
                </div>
              </div>

              {/* Real-time Profit Preview Box */}
              <div className="p-3 bg-neutral-850 rounded-xl border border-neutral-800 flex items-center justify-between text-xs">
                <span className="text-neutral-400 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  ចំណេញប៉ាន់ស្មាន:
                </span>
                <div className="text-right">
                  <span className="font-bold text-emerald-400 tabular-nums">
                    +{formatKHR(unitProfit)}
                  </span>
                  <span className="text-[11px] text-neutral-400 ml-1.5">
                    ({marginPercent}% margin)
                  </span>
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-xs font-semibold transition-colors"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold transition-colors shadow-lg shadow-amber-500/20"
                >
                  <Check className="w-4 h-4" />
                  <span>{isEditing ? 'រក្សាទុកការកែប្រែ' : 'បញ្ចូលមុខម្ហូប'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Camera Capture Modal */}
      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraCapture}
      />

      {/* Delete Food Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!pendingDeleteFood}
        title="បញ្ជាក់ការលុបមុខម្ហូប"
        message={`តើលោកអ្នកពិតជាចង់លុបមុខម្ហូប "${pendingDeleteFood?.name || ''}" នេះមែនទេ?`}
        warningText="មុខម្ហូបនេះនឹងត្រូវដកចេញពីបញ្ជីមុខម្ហូប និងតុដែលកំពុងកុម្ម៉ង់ផងដែរ។"
        confirmLabel="បញ្ជាក់លុប"
        cancelLabel="បោះបង់"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteFood) {
            onDeleteFood(pendingDeleteFood.id);
          }
          setPendingDeleteFood(null);
        }}
        onCancel={() => setPendingDeleteFood(null)}
      />

      {/* Category Manager Modal */}
      {onAddCategory && (
        <CategoryManagerModal
          isOpen={isCategoryManagerOpen}
          categories={categories}
          foodItems={foodItems}
          onClose={() => setIsCategoryManagerOpen(false)}
          onAddCategory={handleManagedAddCategory}
          onRenameCategory={handleManagedRenameCategory}
          onDeleteCategory={handleManagedDeleteCategory}
        />
      )}
    </div>
  );
}

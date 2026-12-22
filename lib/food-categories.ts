import type { BranchId } from './auth-types';
import type { FoodItem } from './types';

export const DEFAULT_FOOD_CATEGORIES: string[] = [
  'ភេសជ្ជៈ',
  'ម្ហូបចំហុយ',
  'ស៊ុប',
  'បាយ និង ឆា',
  'គុយទាវ និង មី',
  'បង្អែម',
];

export const FALLBACK_FOOD_CATEGORY = 'ផ្សេងៗ';

export function categoryStorageKey(branchId: BranchId): string {
  return `chak_mey_pos_${branchId}_categories_v1`;
}

export function normalizeCategoryName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function loadFoodCategories(branchId: BranchId, foodItems: FoodItem[] = []): string[] {
  if (typeof window === 'undefined') {
    return mergeFoodCategories(DEFAULT_FOOD_CATEGORIES, foodItems);
  }
  try {
    const raw = window.localStorage.getItem(categoryStorageKey(branchId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter((c): c is string => typeof c === 'string')
          .map(normalizeCategoryName)
          .filter(Boolean);
        if (cleaned.length > 0) {
          return mergeFoodCategories(cleaned, foodItems);
        }
      }
    }
  } catch {}
  return mergeFoodCategories(DEFAULT_FOOD_CATEGORIES, foodItems);
}

export function saveFoodCategories(branchId: BranchId, categories: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const deduped = Array.from(
      new Set(categories.map(normalizeCategoryName).filter(Boolean))
    );
    window.localStorage.setItem(categoryStorageKey(branchId), JSON.stringify(deduped));
  } catch {}
}

export function mergeFoodCategories(baseCategories: string[], foodItems: FoodItem[]): string[] {
  const fromItems = foodItems
    .map((f) => normalizeCategoryName(f.category || ''))
    .filter(Boolean);
  const fromBase = baseCategories.map(normalizeCategoryName).filter(Boolean);
  const merged = Array.from(new Set([...fromBase, ...fromItems]));
  return merged.length > 0 ? merged : [...DEFAULT_FOOD_CATEGORIES];
}

export interface CategoryMutationResult<T = string[]> {
  ok: boolean;
  error?: string;
  categories: T;
  updatedFoods?: FoodItem[];
  fallbackCategory?: string;
}

export function addFoodCategory(
  categories: string[],
  rawName: string
): CategoryMutationResult {
  const name = normalizeCategoryName(rawName);
  if (!name) {
    return { ok: false, error: 'សូមបញ្ចូលឈ្មោះប្រភេទម្ហូប។', categories };
  }
  if (name === 'ទាំងអស់') {
    return { ok: false, error: 'មិនអាចប្រើឈ្មោះ «ទាំងអស់» បានទេ។', categories };
  }
  const exists = categories.some((c) => c.toLowerCase() === name.toLowerCase());
  if (exists) {
    return { ok: false, error: `ប្រភេទ «${name}» មានរួចហើយ។`, categories };
  }
  return { ok: true, categories: [...categories, name] };
}

export function renameFoodCategory(
  categories: string[],
  foodItems: FoodItem[],
  oldName: string,
  rawNewName: string
): CategoryMutationResult {
  const cleanOld = normalizeCategoryName(oldName);
  const cleanNew = normalizeCategoryName(rawNewName);

  if (!cleanNew) {
    return { ok: false, error: 'សូមបញ្ចូលឈ្មោះប្រភេទថ្មី។', categories };
  }
  if (cleanNew === 'ទាំងអស់') {
    return { ok: false, error: 'មិនអាចប្រើឈ្មោះ «ទាំងអស់» បានទេ។', categories };
  }
  if (cleanOld === cleanNew) {
    return { ok: true, categories, updatedFoods: [] };
  }
  const duplicate = categories.some(
    (c) => c !== cleanOld && c.toLowerCase() === cleanNew.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, error: `ប្រភេទ «${cleanNew}» មានរួចហើយ។`, categories };
  }

  const nextCategories = categories.map((c) => (c === cleanOld ? cleanNew : c));
  const updatedFoods: FoodItem[] = [];
  for (const item of foodItems) {
    if (normalizeCategoryName(item.category || '') === cleanOld) {
      updatedFoods.push({ ...item, category: cleanNew });
    }
  }

  return { ok: true, categories: nextCategories, updatedFoods };
}

export function removeFoodCategory(
  categories: string[],
  foodItems: FoodItem[],
  targetName: string,
  preferredFallback?: string
): CategoryMutationResult {
  const cleanTarget = normalizeCategoryName(targetName);
  const remaining = categories.filter((c) => c !== cleanTarget);

  if (remaining.length === 0) {
    return {
      ok: false,
      error: 'ត្រូវតែមានប្រភេទម្ហូបយ៉ាងតិច ១ នៅសល់។',
      categories,
    };
  }

  const affectedFoods = foodItems.filter(
    (item) => normalizeCategoryName(item.category || '') === cleanTarget
  );

  const chosenFallback =
    preferredFallback && preferredFallback !== cleanTarget && remaining.includes(preferredFallback)
      ? preferredFallback
      : remaining[0] || FALLBACK_FOOD_CATEGORY;

  const updatedFoods: FoodItem[] = affectedFoods.map((item) => ({
    ...item,
    category: chosenFallback,
  }));

  return {
    ok: true,
    categories: remaining,
    updatedFoods,
    fallbackCategory: chosenFallback,
  };
}

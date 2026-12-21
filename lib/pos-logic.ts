import type { BranchId, FoodItem, OrderItem, SaleReceipt } from './types';

export function isValidBranchId(value: unknown): value is BranchId {
  return value === 'shop2' || value === 'shop3';
}

export function sanitizeOrderItem(raw: Partial<OrderItem>): OrderItem {
  const quantity = Number.isFinite(Number(raw.quantity))
    ? Math.max(1, Math.floor(Number(raw.quantity)))
    : 1;
  const costPrice = Number.isFinite(Number(raw.costPrice))
    ? Math.max(0, Number(raw.costPrice))
    : 0;
  const sellingPrice = Number.isFinite(Number(raw.sellingPrice))
    ? Math.max(0, Number(raw.sellingPrice))
    : 0;
  return {
    itemId: String(raw.itemId || '').trim(),
    name: String(raw.name || '').trim(),
    category: String(raw.category || 'ផ្សេងៗ').trim(),
    initialLetter: String(raw.initialLetter || '').trim(),
    image: typeof raw.image === 'string' ? raw.image : '',
    costPrice,
    sellingPrice,
    quantity,
    note: typeof raw.note === 'string' ? raw.note.trim() : undefined,
  };
}

export function calculateOrderTotals(items: OrderItem[]) {
  let totalAmount = 0;
  let totalCost = 0;
  let totalQty = 0;
  for (const item of items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const sell = Math.max(0, Number(item.sellingPrice) || 0);
    const cost = Math.max(0, Number(item.costPrice) || 0);
    totalAmount += sell * qty;
    totalCost += cost * qty;
    totalQty += qty;
  }
  return {
    totalAmount,
    totalCost,
    totalProfit: totalAmount - totalCost,
    totalQty,
  };
}

/**
 * Merges items from source table into target table.
 * Two items merge when itemId, sellingPrice, and normalized note all match.
 */
export function mergeOrderItems(targetItems: OrderItem[], sourceItems: OrderItem[]): OrderItem[] {
  const result: OrderItem[] = targetItems.map((it) => ({ ...it }));
  for (const src of sourceItems) {
    if (!src.itemId || src.quantity <= 0) continue;
    const srcNote = (src.note || '').trim();
    const existing = result.find(
      (t) =>
        t.itemId === src.itemId &&
        Number(t.sellingPrice) === Number(src.sellingPrice) &&
        (t.note || '').trim() === srcNote
    );
    if (existing) {
      existing.quantity += src.quantity;
    } else {
      result.push({ ...src, note: srcNote || undefined });
    }
  }
  return result;
}

/**
 * Filters food catalog by category, initial letter, and search query,
 * sorting prefix matches before substring matches for faster cashier lookup.
 */
export function filterAndSortFoods(
  foods: FoodItem[],
  opts: {
    category?: string;
    initialLetter?: string;
    searchQuery?: string;
    onlyAvailable?: boolean;
  }
): FoodItem[] {
  const category = opts.category || 'ទាំងអស់';
  const letter = (opts.initialLetter || '').trim();
  const query = (opts.searchQuery || '').trim().toLowerCase();

  const filtered = foods.filter((item) => {
    if (opts.onlyAvailable && item.available === false) return false;
    if (category && category !== 'ទាំងអស់' && item.category !== category) return false;
    if (letter) {
      const itemLetter = (item.initialLetter || item.name.trim().charAt(0) || '').trim();
      const startsWith = item.name.trim().startsWith(letter) || itemLetter === letter;
      if (!startsWith) return false;
    }
    if (query) {
      const matchesName = item.name.toLowerCase().includes(query);
      const matchesCat = item.category.toLowerCase().includes(query);
      if (!matchesName && !matchesCat) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (query) {
      const aPrefix = a.name.toLowerCase().startsWith(query) ? 0 : 1;
      const bPrefix = b.name.toLowerCase().startsWith(query) ? 0 : 1;
      if (aPrefix !== bPrefix) return aPrefix - bPrefix;
    }
    if (letter) {
      const aPrefix = a.name.trim().startsWith(letter) ? 0 : 1;
      const bPrefix = b.name.trim().startsWith(letter) ? 0 : 1;
      if (aPrefix !== bPrefix) return aPrefix - bPrefix;
    }
    return a.name.localeCompare(b.name, 'km');
  });
}

export function extractUniqueInitialLetters(foods: FoodItem[], category?: string): string[] {
  const set = new Set<string>();
  for (const item of foods) {
    if (category && category !== 'ទាំងអស់' && item.category !== category) continue;
    const ch = (item.initialLetter || item.name.trim().charAt(0) || '').trim();
    if (ch) set.add(ch);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'km'));
}

export function dedupeReceipts(receipts: SaleReceipt[]): SaleReceipt[] {
  const byId = new Map<string, SaleReceipt>();
  for (const r of receipts) {
    if (!r || !r.id) continue;
    const prev = byId.get(r.id);
    if (!prev || (r.timestamp || 0) >= (prev.timestamp || 0)) {
      byId.set(r.id, r);
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

export function isSameLocalDay(tsA: number, tsB: number): boolean {
  const a = new Date(tsA);
  const b = new Date(tsB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function computeProfitMargin(costPrice: number, sellingPrice: number): {
  profit: number;
  marginPercent: number;
} {
  const cost = Math.max(0, Number(costPrice) || 0);
  const sell = Math.max(0, Number(sellingPrice) || 0);
  const profit = sell - cost;
  const marginPercent = sell > 0 ? Math.round((profit / sell) * 100) : 0;
  return { profit, marginPercent };
}

export function normalizeExchangeRate(raw: unknown, fallback = 4100): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 100 || num > 100000) return fallback;
  return Math.round(num);
}

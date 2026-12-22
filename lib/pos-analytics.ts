import type { FoodItem, SaleReceipt } from './types';

export interface WeeklyBestSeller {
  food: FoodItem;
  soldQty: number;
  revenue: number;
  rank: number;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Compute top-selling menu items from receipts completed in the last 7 days.
 * Only returns items that still exist in the active foodItems catalog.
 */
export function getWeeklyBestSellers(
  receipts: SaleReceipt[],
  foodItems: FoodItem[],
  limit = 6
): WeeklyBestSeller[] {
  if (!receipts.length || !foodItems.length) return [];

  const cutoff = Date.now() - SEVEN_DAYS_MS;
  const foodById = new Map<string, FoodItem>();
  foodItems.forEach((f) => foodById.set(f.id, f));

  const totals = new Map<string, { qty: number; revenue: number }>();

  for (const receipt of receipts) {
    if (!receipt || typeof receipt.timestamp !== 'number' || receipt.timestamp < cutoff) {
      continue;
    }
    if (!Array.isArray(receipt.items)) continue;
    for (const item of receipt.items) {
      if (!item || !item.itemId || !foodById.has(item.itemId)) continue;
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (qty === 0) continue;
      const price = Math.max(0, Number(item.sellingPrice) || 0);
      const prev = totals.get(item.itemId) || { qty: 0, revenue: 0 };
      totals.set(item.itemId, {
        qty: prev.qty + qty,
        revenue: prev.revenue + qty * price,
      });
    }
  }

  return Array.from(totals.entries())
    .sort((a, b) => {
      if (b[1].qty !== a[1].qty) return b[1].qty - a[1].qty;
      return b[1].revenue - a[1].revenue;
    })
    .slice(0, limit)
    .map(([itemId, stat], idx) => ({
      food: foodById.get(itemId)!,
      soldQty: stat.qty,
      revenue: stat.revenue,
      rank: idx + 1,
    }));
}

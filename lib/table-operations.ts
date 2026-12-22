import type { OrderItem } from './types';

/**
 * Pure helper that merges one or more source order lists into a target order list.
 * Items with the same itemId, note, and sellingPrice are combined by summing quantity.
 * Never mutates input arrays or item objects.
 */
export function mergeOrderItems(
  targetItems: OrderItem[],
  sourceItemLists: OrderItem[][]
): OrderItem[] {
  const merged: OrderItem[] = targetItems.map((item) => ({ ...item }));

  for (const list of sourceItemLists) {
    for (const sItem of list) {
      const sNote = (sItem.note || '').trim();
      const existingIdx = merged.findIndex(
        (tItem) =>
          tItem.itemId === sItem.itemId &&
          (tItem.note || '').trim() === sNote &&
          tItem.sellingPrice === sItem.sellingPrice
      );
      if (existingIdx >= 0) {
        merged[existingIdx] = {
          ...merged[existingIdx],
          quantity: merged[existingIdx].quantity + sItem.quantity,
        };
      } else {
        merged.push({ ...sItem });
      }
    }
  }

  return merged;
}

export interface MergedTablesSummary {
  /** Unique source tables (excluding targetTable) that actually contain items */
  activeSourceTables: string[];
  /** Total distinct order lines after merging into targetTable */
  mergedLineCount: number;
  /** Total dish quantity after merging */
  mergedDishQty: number;
  /** Total price in KHR after merging */
  mergedTotalKhr: number;
  /** Resulting merged order items */
  mergedItems: OrderItem[];
}

/**
 * Computes a preview summary for merging multiple source tables into a single target table.
 */
export function computeMergedTablesSummary(
  ordersByTable: Record<string, OrderItem[]>,
  sourceTables: string[],
  targetTable: string
): MergedTablesSummary {
  const uniqueSources = Array.from(new Set(sourceTables)).filter(
    (tbl) => tbl && tbl !== targetTable && (ordersByTable[tbl]?.length || 0) > 0
  );
  const targetItems = targetTable ? ordersByTable[targetTable] || [] : [];
  const sourceLists = uniqueSources.map((tbl) => ordersByTable[tbl] || []);
  const mergedItems = mergeOrderItems(targetItems, sourceLists);

  const mergedDishQty = mergedItems.reduce((sum, item) => sum + item.quantity, 0);
  const mergedTotalKhr = mergedItems.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  );

  return {
    activeSourceTables: uniqueSources,
    mergedLineCount: mergedItems.length,
    mergedDishQty,
    mergedTotalKhr,
    mergedItems,
  };
}

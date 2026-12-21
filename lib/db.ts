'use client';

import Dexie, { Table } from 'dexie';
import {
  FoodItem,
  OrderItem,
  RestaurantTable,
  SaleReceipt,
  SettingRecord,
  StoreSettings,
  SyncQueueEntry,
  TableOrderSession,
} from './types';
import {
  createFoodPlaceholderSvg,
  createInitialRestaurantTables,
  DEFAULT_STORE_SETTINGS,
  extractInitialLetter,
  generateId,
  INITIAL_FOOD_ITEMS,
  INITIAL_SALES_RECEIPTS,
} from './data';
import { MenuScope, smartSearchFoods } from './searchUtils';

// Legacy localStorage keys (for automatic one-time migration)
const LEGACY_FOOD_KEY_V3 = 'chak_mey_pos_foods_v3';
const LEGACY_FOOD_KEY_V2 = 'chak_mey_pos_foods_v2';
const LEGACY_RECEIPT_KEY = 'chak_mey_pos_receipts_v2';
const LEGACY_TABLE_ORDERS_KEY = 'chak_mey_pos_table_orders_v2';
const LEGACY_TABLES_LIST_KEY = 'chak_mey_pos_tables_list_v2';

export const DEVICE_NAME_STORAGE_KEY = 'chak_mey_pos_device_name_v1';

class ChakMeyPOSDatabase extends Dexie {
  foods!: Table<FoodItem, string>;
  restaurant_tables!: Table<RestaurantTable, string>;
  active_orders!: Table<TableOrderSession, string>;
  order_items!: Table<OrderItem, string>;
  receipts!: Table<SaleReceipt, string>;
  settings!: Table<SettingRecord, string>;
  sync_queue!: Table<SyncQueueEntry, number>;

  constructor() {
    super('ChakMeyPOSDB');
    this.version(1).stores({
      foods: 'id, category, initialLetter, shortCode, updatedAt',
      restaurant_tables: 'id, name, sortOrder, status, activeOrderId, updatedAt',
      active_orders: 'id, tableId, status, updatedAt',
      order_items: 'id, orderId, tableId, itemId, status, updatedAt',
      receipts: 'id, invoiceNo, timestamp, tableNo, updatedAt',
      settings: 'key',
      sync_queue: '++id, entity, recordId, createdAt',
    });
  }
}

export const db = new ChakMeyPOSDatabase();

export function getDeviceName(): string {
  if (typeof window === 'undefined') return 'POS-Device';
  try {
    const existing = localStorage.getItem(DEVICE_NAME_STORAGE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const generated = `ឧបករណ៍-${Math.floor(100 + Math.random() * 900)}`;
    localStorage.setItem(DEVICE_NAME_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'POS-Device';
  }
}

export function setDeviceName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = name.trim() || 'POS-Device';
    localStorage.setItem(DEVICE_NAME_STORAGE_KEY, clean);
  } catch {
    // Ignore storage quota errors
  }
}

export async function getStoreSettings(): Promise<StoreSettings> {
  try {
    const rec = await db.settings.get('store_settings');
    if (rec && rec.value && typeof rec.value === 'object') {
      return {
        ...DEFAULT_STORE_SETTINGS,
        ...(rec.value as Partial<StoreSettings>),
      };
    }
  } catch (err) {
    console.warn('Failed to load store settings from IndexedDB:', err);
  }
  return { ...DEFAULT_STORE_SETTINGS };
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const updated: StoreSettings = {
    ...settings,
    id: 'store_settings',
    updatedAt: Date.now(),
  };
  await db.settings.put({
    key: 'store_settings',
    value: updated,
    updatedAt: updated.updatedAt,
  });
}

let initPromise: Promise<void> | null = null;

/**
 * Initialize IndexedDB and automatically migrate any legacy localStorage data
 * (`chak_mey_pos_*`) on first run so users never lose existing dishes, tables, orders, or receipts.
 */
export function initializeDatabase(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const migratedFlag = await db.settings.get('migration_v1_done');
    if (migratedFlag?.value === true) {
      // Ensure at least one table exists
      const tableCount = await db.restaurant_tables.filter((t) => !t.deleted).count();
      if (tableCount === 0) {
        await db.restaurant_tables.bulkPut(createInitialRestaurantTables());
      }
      return;
    }

    const now = Date.now();

    // 1. Check legacy localStorage data
    let legacyFoods: FoodItem[] | null = null;
    let legacyTables: string[] | null = null;
    let legacyOrders: Record<string, OrderItem[]> | null = null;
    let legacyReceipts: SaleReceipt[] | null = null;

    try {
      const rawFoods =
        localStorage.getItem(LEGACY_FOOD_KEY_V3) || localStorage.getItem(LEGACY_FOOD_KEY_V2);
      if (rawFoods) {
        const parsed = JSON.parse(rawFoods);
        if (Array.isArray(parsed) && parsed.length > 0) legacyFoods = parsed;
      }
    } catch (e) {
      console.warn('Legacy foods parse error:', e);
    }

    try {
      const rawTables = localStorage.getItem(LEGACY_TABLES_LIST_KEY);
      if (rawTables) {
        const parsed = JSON.parse(rawTables);
        if (Array.isArray(parsed) && parsed.length > 0) legacyTables = parsed;
      }
    } catch (e) {
      console.warn('Legacy tables parse error:', e);
    }

    try {
      const rawOrders = localStorage.getItem(LEGACY_TABLE_ORDERS_KEY);
      if (rawOrders) {
        const parsed = JSON.parse(rawOrders);
        if (parsed && typeof parsed === 'object') legacyOrders = parsed;
      }
    } catch (e) {
      console.warn('Legacy orders parse error:', e);
    }

    try {
      const rawReceipts = localStorage.getItem(LEGACY_RECEIPT_KEY);
      if (rawReceipts) {
        const parsed = JSON.parse(rawReceipts);
        if (Array.isArray(parsed)) legacyReceipts = parsed;
      }
    } catch (e) {
      console.warn('Legacy receipts parse error:', e);
    }

    await db.transaction(
      'rw',
      [db.foods, db.restaurant_tables, db.active_orders, db.order_items, db.receipts, db.settings],
      async () => {
        // Seed or migrate foods
        const existingFoodsCount = await db.foods.count();
        if (existingFoodsCount === 0) {
          const foodsToInsert = (legacyFoods || INITIAL_FOOD_ITEMS).map((item) => {
            const cleanImage =
              item.image &&
              typeof item.image === 'string' &&
              (item.image.includes('y%3D%22255%22') || item.image.includes('240%22%20viewBox'))
                ? createFoodPlaceholderSvg(item.name, item.category, '#b45309')
                : item.image || createFoodPlaceholderSvg(item.name, item.category, '#b45309');

            return {
              ...item,
              initialLetter: item.initialLetter || extractInitialLetter(item.name),
              shortCode: item.shortCode || '',
              image: cleanImage,
              createdAt: item.createdAt || now,
              updatedAt: item.updatedAt || item.createdAt || now,
              available: item.available !== false,
            };
          });
          await db.foods.bulkPut(foodsToInsert);
        }

        // Seed or migrate restaurant_tables
        const existingTablesCount = await db.restaurant_tables.count();
        const tableNameToEntity = new Map<string, RestaurantTable>();

        if (existingTablesCount === 0) {
          const tablesToInsert: RestaurantTable[] = legacyTables
            ? legacyTables.map((name, idx) => ({
                id: `table-${idx + 1}`,
                name,
                sortOrder: idx + 1,
                status: 'vacant',
                activeOrderId: null,
                updatedAt: now,
              }))
            : createInitialRestaurantTables();

          // Ensure any table present in legacyOrders also has a table record
          if (legacyOrders) {
            let nextSort = tablesToInsert.length + 1;
            for (const tblName of Object.keys(legacyOrders)) {
              if (
                legacyOrders[tblName]?.length > 0 &&
                !tablesToInsert.some((t) => t.name === tblName)
              ) {
                tablesToInsert.push({
                  id: `table-${nextSort}`,
                  name: tblName,
                  sortOrder: nextSort,
                  status: 'vacant',
                  activeOrderId: null,
                  updatedAt: now,
                });
                nextSort++;
              }
            }
          }

          tablesToInsert.forEach((t) => tableNameToEntity.set(t.name, t));

          // Migrate active table orders into normalized active_orders + order_items
          const sessionsToInsert: TableOrderSession[] = [];
          const orderItemsToInsert: OrderItem[] = [];

          if (legacyOrders) {
            for (const [tblName, items] of Object.entries(legacyOrders)) {
              if (!Array.isArray(items) || items.length === 0) continue;
              const tbl = tableNameToEntity.get(tblName);
              if (!tbl) continue;

              const orderId = generateId('ord');
              tbl.status = 'occupied';
              tbl.activeOrderId = orderId;
              tbl.updatedAt = now;

              sessionsToInsert.push({
                id: orderId,
                tableId: tbl.id,
                tableName: tbl.name,
                status: 'open',
                openedAt: now,
                closedAt: null,
                updatedAt: now,
              });

              items.forEach((it) => {
                orderItemsToInsert.push({
                  ...it,
                  id: it.id || generateId('oi'),
                  orderId,
                  tableId: tbl.id,
                  status: it.status || 'new',
                  createdAt: it.createdAt || now,
                  updatedAt: it.updatedAt || now,
                });
              });
            }
          }

          await db.restaurant_tables.bulkPut(tablesToInsert);
          if (sessionsToInsert.length > 0) {
            await db.active_orders.bulkPut(sessionsToInsert);
          }
          if (orderItemsToInsert.length > 0) {
            await db.order_items.bulkPut(orderItemsToInsert);
          }
        }

        // Seed or migrate receipts
        const existingReceiptsCount = await db.receipts.count();
        if (existingReceiptsCount === 0) {
          const receiptsToInsert = (legacyReceipts || INITIAL_SALES_RECEIPTS).map((rec) => ({
            ...rec,
            subtotalAmount: rec.subtotalAmount ?? rec.totalAmount,
            discountAmount: rec.discountAmount ?? 0,
            updatedAt: rec.updatedAt || rec.timestamp || now,
          }));
          if (receiptsToInsert.length > 0) {
            await db.receipts.bulkPut(receiptsToInsert);
          }
        }

        // Initialize store settings
        const existingSettings = await db.settings.get('store_settings');
        if (!existingSettings) {
          await db.settings.put({
            key: 'store_settings',
            value: { ...DEFAULT_STORE_SETTINGS, updatedAt: now },
            updatedAt: now,
          });
        }

        // Mark migration complete
        await db.settings.put({
          key: 'migration_v1_done',
          value: true,
          updatedAt: now,
        });
      }
    );
  })();

  return initPromise;
}

/**
 * Fast IndexedDB search across name, initialLetter, shortCode, Khmer consonant shorthand,
 * phonetic aliases, price, and Food/Drink/Popular scopes.
 */
export async function searchFoodsInIndexedDB(
  query: string,
  category: string = 'ទាំងអស់',
  initialLetter: string = '',
  scope: MenuScope = 'all',
  popularityMap: Record<string, number> = {}
): Promise<FoodItem[]> {
  const allFoods = await db.foods.filter((f) => !f.deleted).toArray();
  return smartSearchFoods(allFoods, {
    query,
    scope,
    category,
    initialLetter,
    popularityMap,
  });
}

/**
 * Pure fast filter matching name, initialLetter, shortCode, Khmer consonant skeleton,
 * phonetic aliases, and price.
 */
export function filterFoodsFast(
  foods: FoodItem[],
  query: string,
  category: string = 'ទាំងអស់',
  initialLetter: string = '',
  scope: MenuScope = 'all',
  popularityMap: Record<string, number> = {}
): FoodItem[] {
  return smartSearchFoods(foods, {
    query,
    scope,
    category,
    initialLetter,
    popularityMap,
  });
}

/**
 * Export entire IndexedDB state to a portable JSON object for backup
 */
export interface POSBackupPayload {
  version: number;
  exportedAt: number;
  deviceName: string;
  foods: FoodItem[];
  tables: RestaurantTable[];
  active_orders: TableOrderSession[];
  order_items: OrderItem[];
  receipts: SaleReceipt[];
  storeSettings: StoreSettings;
}

export async function exportAllDataAsJson(): Promise<POSBackupPayload> {
  const [foods, tables, active_orders, order_items, receipts, storeSettings] = await Promise.all([
    db.foods.toArray(),
    db.restaurant_tables.toArray(),
    db.active_orders.toArray(),
    db.order_items.toArray(),
    db.receipts.toArray(),
    getStoreSettings(),
  ]);

  return {
    version: 1,
    exportedAt: Date.now(),
    deviceName: getDeviceName(),
    foods,
    tables,
    active_orders,
    order_items,
    receipts,
    storeSettings,
  };
}

/**
 * Restore IndexedDB from an exported JSON backup file
 */
export async function importAllDataFromJson(backup: POSBackupPayload): Promise<void> {
  if (!backup || typeof backup !== 'object' || !Array.isArray(backup.foods)) {
    throw new Error('ទម្រង់ឯកសារ Backup មិនត្រឹមត្រូវទេ');
  }

  const now = Date.now();

  await db.transaction(
    'rw',
    [db.foods, db.restaurant_tables, db.active_orders, db.order_items, db.receipts, db.settings],
    async () => {
      await db.foods.clear();
      await db.restaurant_tables.clear();
      await db.active_orders.clear();
      await db.order_items.clear();
      await db.receipts.clear();

      if (backup.foods.length > 0) {
        await db.foods.bulkPut(backup.foods);
      }
      if (Array.isArray(backup.tables) && backup.tables.length > 0) {
        await db.restaurant_tables.bulkPut(backup.tables);
      } else {
        await db.restaurant_tables.bulkPut(createInitialRestaurantTables());
      }
      if (Array.isArray(backup.active_orders) && backup.active_orders.length > 0) {
        await db.active_orders.bulkPut(backup.active_orders);
      }
      if (Array.isArray(backup.order_items) && backup.order_items.length > 0) {
        await db.order_items.bulkPut(backup.order_items);
      }
      if (Array.isArray(backup.receipts) && backup.receipts.length > 0) {
        await db.receipts.bulkPut(backup.receipts);
      }
      if (backup.storeSettings) {
        await db.settings.put({
          key: 'store_settings',
          value: { ...DEFAULT_STORE_SETTINGS, ...backup.storeSettings, updatedAt: now },
          updatedAt: now,
        });
      }
      await db.settings.put({
        key: 'migration_v1_done',
        value: true,
        updatedAt: now,
      });
    }
  );
}

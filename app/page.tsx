'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FoodItem,
  OrderItem,
  RestaurantTable,
  SaleReceipt,
  StoreSettings,
  TableOrderSession,
  ViewMode,
} from '@/lib/types';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_FOOD_ITEMS,
  generateId,
} from '@/lib/data';
import {
  db,
  getDeviceName,
  getStoreSettings,
  initializeDatabase,
  saveStoreSettings,
} from '@/lib/db';
import {
  enqueueSync,
  startRealtimeSync,
  subscribeToSyncUpdates,
} from '@/lib/syncEngine';
import { buildPopularityMap } from '@/lib/searchUtils';
import Navbar from '@/components/Navbar';
import BottomNav from '@/components/BottomNav';
import POSView from '@/components/POSView';
import FoodManagementView from '@/components/FoodManagementView';
import ReportsView from '@/components/ReportsView';
import CalculatorView from '@/components/CalculatorView';
import ReceiptModal from '@/components/ReceiptModal';
import StoreSettingsModal from '@/components/StoreSettingsModal';

export default function HomePage() {
  const [isReady, setIsReady] = useState(false);
  const [currentView, setCurrentView] = useState<ViewMode>('pos');

  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [ordersByTableId, setOrdersByTableId] = useState<Record<string, OrderItem[]>>({});
  const [activeTableId, setActiveTableId] = useState<string>('table-1');
  const [salesReceipts, setSalesReceipts] = useState<SaleReceipt[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  // Modals
  const [completedReceipt, setCompletedReceipt] = useState<SaleReceipt | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isStoreSettingsOpen, setIsStoreSettingsOpen] = useState(false);

  /**
   * Read full normalized POS state from IndexedDB
   */
  const reloadAllFromIndexedDB = useCallback(async () => {
    try {
      const [allFoods, allTables, openSessions, allOrderItems, allReceipts, loadedSettings] =
        await Promise.all([
          db.foods.filter((f) => !f.deleted).toArray(),
          db.restaurant_tables.filter((t) => !t.deleted).sortBy('sortOrder'),
          db.active_orders.where('status').equals('open').toArray(),
          db.order_items.filter((it) => !it.deleted).toArray(),
          db.receipts.orderBy('timestamp').reverse().toArray(),
          getStoreSettings(),
        ]);

      // Sort foods newest-first while preserving stable order
      allFoods.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      // Map open sessions by id & tableId
      const openSessionById = new Map<string, TableOrderSession>();
      const openSessionByTableId = new Map<string, TableOrderSession>();
      for (const s of openSessions) {
        openSessionById.set(s.id, s);
        const existing = openSessionByTableId.get(s.tableId);
        if (!existing || s.updatedAt >= existing.updatedAt) {
          openSessionByTableId.set(s.tableId, s);
        }
      }

      // Group active order_items by tableId based on each table's active open session
      const grouped: Record<string, OrderItem[]> = {};
      const reconciledTables: RestaurantTable[] = allTables.map((tbl) => {
        const activeSession =
          (tbl.activeOrderId && openSessionById.get(tbl.activeOrderId)) ||
          openSessionByTableId.get(tbl.id) ||
          null;

        const itemsForTable = activeSession
          ? allOrderItems
              .filter((it) => it.orderId === activeSession.id)
              .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
          : [];

        grouped[tbl.id] = itemsForTable;

        return {
          ...tbl,
          activeOrderId: activeSession ? activeSession.id : null,
          status: itemsForTable.length > 0 ? 'occupied' : 'vacant',
        };
      });

      setFoodItems(allFoods);
      setTables(reconciledTables);
      setOrdersByTableId(grouped);
      setSalesReceipts(allReceipts);
      setStoreSettings(loadedSettings);

      setActiveTableId((prev) => {
        if (reconciledTables.some((t) => t.id === prev)) return prev;
        return reconciledTables[0]?.id || 'table-1';
      });
    } catch (err) {
      console.warn('Failed to reload IndexedDB state:', err);
    }
  }, []);

  // Initialize IndexedDB (with automatic localStorage migration) & start Supabase Realtime sync
  useEffect(() => {
    let active = true;
    let stopRealtime: (() => void) | null = null;
    let unsubscribeUpdates: (() => void) | null = null;

    void (async () => {
      await initializeDatabase();
      if (!active) return;
      await reloadAllFromIndexedDB();
      if (!active) return;
      setIsReady(true);

      unsubscribeUpdates = subscribeToSyncUpdates(() => {
        void reloadAllFromIndexedDB();
      });
      stopRealtime = startRealtimeSync();
    })();

    return () => {
      active = false;
      if (unsubscribeUpdates) unsubscribeUpdates();
      if (stopRealtime) stopRealtime();
    };
  }, [reloadAllFromIndexedDB]);

  const activeTableName = useMemo(() => {
    return tables.find((t) => t.id === activeTableId)?.name || tables[0]?.name || 'តុ ១';
  }, [tables, activeTableId]);

  const occupiedTableCount = useMemo(() => {
    return tables.filter((t) => (ordersByTableId[t.id]?.length || 0) > 0).length;
  }, [tables, ordersByTableId]);

  const popularityMap = useMemo(
    () => buildPopularityMap(salesReceipts, ordersByTableId),
    [salesReceipts, ordersByTableId]
  );

  // ============================================================================
  // FOOD MANAGEMENT HANDLERS (IndexedDB + Offline-First Sync)
  // ============================================================================

  const handleAddFood = (newItem: FoodItem) => {
    const now = Date.now();
    const record: FoodItem = {
      ...newItem,
      shortCode: newItem.shortCode?.trim() || '',
      createdAt: newItem.createdAt || now,
      updatedAt: now,
      deleted: false,
    };

    setFoodItems((prev) => [record, ...prev]);

    void (async () => {
      await db.foods.put(record);
      await enqueueSync('foods', record.id, 'upsert', record as unknown as Record<string, unknown>);
    })();
  };

  const handleUpdateFood = (updatedItem: FoodItem) => {
    const record: FoodItem = {
      ...updatedItem,
      shortCode: updatedItem.shortCode?.trim() || '',
      updatedAt: Date.now(),
      deleted: false,
    };

    setFoodItems((prev) => prev.map((f) => (f.id === record.id ? record : f)));

    void (async () => {
      await db.foods.put(record);
      await enqueueSync('foods', record.id, 'upsert', record as unknown as Record<string, unknown>);
    })();
  };

  const handleDeleteFood = (id: string) => {
    const target = foodItems.find((f) => f.id === id);
    const now = Date.now();

    setFoodItems((prev) => prev.filter((f) => f.id !== id));

    void (async () => {
      if (target) {
        const tombstone: FoodItem = { ...target, deleted: true, updatedAt: now };
        await db.foods.put(tombstone);
        await enqueueSync(
          'foods',
          id,
          'upsert',
          tombstone as unknown as Record<string, unknown>
        );
      } else {
        await db.foods.delete(id);
        await enqueueSync('foods', id, 'delete', { id });
      }
    })();
  };

  const handleResetDefaultFoods = () => {
    if (
      !confirm(
        'តើលោកអ្នកពិតជាចង់កំណត់មុខម្ហូបដើមឡើងវិញមែនទេ? (មុខម្ហូបបន្ថែមដោយខ្លួនឯងនឹងត្រូវលុប)'
      )
    ) {
      return;
    }

    const now = Date.now();
    const defaults = INITIAL_FOOD_ITEMS.map((item) => ({
      ...item,
      updatedAt: now,
      deleted: false,
    }));

    setFoodItems(defaults);

    void (async () => {
      const existing = await db.foods.toArray();
      const defaultIds = new Set(defaults.map((d) => d.id));
      for (const old of existing) {
        if (!defaultIds.has(old.id) && !old.deleted) {
          const tombstone: FoodItem = { ...old, deleted: true, updatedAt: now };
          await db.foods.put(tombstone);
          await enqueueSync(
            'foods',
            old.id,
            'upsert',
            tombstone as unknown as Record<string, unknown>
          );
        }
      }
      await db.foods.bulkPut(defaults);
      for (const d of defaults) {
        await enqueueSync('foods', d.id, 'upsert', d as unknown as Record<string, unknown>);
      }
    })();
  };

  // ============================================================================
  // TABLE MANAGEMENT & TRANSFER HANDLERS (Table Sessions & Conflict-Safe)
  // ============================================================================

  const handleAddTable = (tableName: string) => {
    const trimmed = tableName.trim();
    if (!trimmed) return;

    const now = Date.now();
    const maxSort = tables.reduce((acc, t) => Math.max(acc, t.sortOrder || 0), 0);
    const newTable: RestaurantTable = {
      id: generateId('table'),
      name: trimmed,
      sortOrder: maxSort + 1,
      status: 'vacant',
      activeOrderId: null,
      deleted: false,
      updatedAt: now,
    };

    setTables((prev) => [...prev, newTable]);
    setOrdersByTableId((prev) => ({ ...prev, [newTable.id]: [] }));
    setActiveTableId(newTable.id);

    void (async () => {
      await db.restaurant_tables.put(newTable);
      await enqueueSync(
        'restaurant_tables',
        newTable.id,
        'upsert',
        newTable as unknown as Record<string, unknown>
      );
    })();
  };

  const handleDeleteTable = (tableId: string) => {
    if (tables.length <= 1) return;
    const target = tables.find((t) => t.id === tableId);
    if (!target) return;

    const now = Date.now();
    const remaining = tables.filter((t) => t.id !== tableId);
    const nextActiveId =
      activeTableId === tableId ? remaining[0]?.id || 'table-1' : activeTableId;

    setTables(remaining);
    setOrdersByTableId((prev) => {
      const next = { ...prev };
      delete next[tableId];
      return next;
    });
    setActiveTableId(nextActiveId);

    void (async () => {
      // Soft-delete table
      const tombstoneTable: RestaurantTable = {
        ...target,
        status: 'vacant',
        activeOrderId: null,
        deleted: true,
        updatedAt: now,
      };
      await db.restaurant_tables.put(tombstoneTable);
      await enqueueSync(
        'restaurant_tables',
        target.id,
        'upsert',
        tombstoneTable as unknown as Record<string, unknown>
      );

      // Cancel open session & soft-delete its items if any
      if (target.activeOrderId) {
        const openOrder = await db.active_orders.get(target.activeOrderId);
        if (openOrder) {
          const cancelled: TableOrderSession = {
            ...openOrder,
            status: 'cancelled',
            closedAt: now,
            updatedAt: now,
          };
          await db.active_orders.put(cancelled);
          await enqueueSync(
            'orders',
            cancelled.id,
            'upsert',
            cancelled as unknown as Record<string, unknown>
          );
        }

        const items = await db.order_items
          .where('orderId')
          .equals(target.activeOrderId)
          .toArray();
        for (const it of items) {
          if (!it.id) continue;
          const delItem: OrderItem = { ...it, deleted: true, updatedAt: now };
          await db.order_items.put(delItem);
          await enqueueSync(
            'order_items',
            delItem.id!,
            'upsert',
            delItem as unknown as Record<string, unknown>
          );
        }
      }
    })();
  };

  const handleTransferTable = (fromTableId: string, toTableId: string) => {
    if (fromTableId === toTableId) return;
    const fromTable = tables.find((t) => t.id === fromTableId);
    const toTable = tables.find((t) => t.id === toTableId);
    if (!fromTable || !toTable) return;

    const fromItems = ordersByTableId[fromTableId] || [];
    if (fromItems.length === 0) return;

    const toItems = ordersByTableId[toTableId] || [];
    const now = Date.now();

    const sourceOrderId = fromTable.activeOrderId || fromItems[0]?.orderId || generateId('ord');
    const targetHasSession = Boolean(toTable.activeOrderId && toItems.length > 0);
    const finalTargetOrderId = targetHasSession
      ? (toTable.activeOrderId as string)
      : sourceOrderId;

    const movedItems: OrderItem[] = fromItems.map((it) => ({
      ...it,
      orderId: finalTargetOrderId,
      tableId: toTable.id,
      updatedAt: now,
    }));

    const updatedFromTable: RestaurantTable = {
      ...fromTable,
      status: 'vacant',
      activeOrderId: null,
      updatedAt: now,
    };

    const updatedToTable: RestaurantTable = {
      ...toTable,
      status: 'occupied',
      activeOrderId: finalTargetOrderId,
      updatedAt: now,
    };

    // Optimistic UI update (0ms)
    setTables((prev) =>
      prev.map((t) => {
        if (t.id === fromTableId) return updatedFromTable;
        if (t.id === toTableId) return updatedToTable;
        return t;
      })
    );
    setOrdersByTableId((prev) => ({
      ...prev,
      [fromTableId]: [],
      [toTableId]: [...(prev[toTableId] || []), ...movedItems],
    }));
    setActiveTableId(toTableId);

    // Persist to IndexedDB + Sync Queue
    void (async () => {
      if (targetHasSession) {
        // Merging into existing destination order session -> cancel old source session
        const oldSession = await db.active_orders.get(sourceOrderId);
        if (oldSession) {
          const cancelled: TableOrderSession = {
            ...oldSession,
            status: 'cancelled',
            closedAt: now,
            updatedAt: now,
          };
          await db.active_orders.put(cancelled);
          await enqueueSync(
            'orders',
            cancelled.id,
            'upsert',
            cancelled as unknown as Record<string, unknown>
          );
        }
      } else {
        // Reassign source order session directly to destination table
        const existingSession = await db.active_orders.get(sourceOrderId);
        const movedSession: TableOrderSession = existingSession
          ? {
              ...existingSession,
              tableId: toTable.id,
              tableName: toTable.name,
              status: 'open',
              updatedAt: now,
            }
          : {
              id: sourceOrderId,
              tableId: toTable.id,
              tableName: toTable.name,
              status: 'open',
              openedAt: now,
              closedAt: null,
              updatedAt: now,
            };
        await db.active_orders.put(movedSession);
        await enqueueSync(
          'orders',
          movedSession.id,
          'upsert',
          movedSession as unknown as Record<string, unknown>
        );
      }

      await db.order_items.bulkPut(movedItems);
      for (const it of movedItems) {
        if (!it.id) continue;
        await enqueueSync(
          'order_items',
          it.id,
          'upsert',
          it as unknown as Record<string, unknown>
        );
      }

      await db.restaurant_tables.bulkPut([updatedFromTable, updatedToTable]);
      await enqueueSync(
        'restaurant_tables',
        updatedFromTable.id,
        'upsert',
        updatedFromTable as unknown as Record<string, unknown>
      );
      await enqueueSync(
        'restaurant_tables',
        updatedToTable.id,
        'upsert',
        updatedToTable as unknown as Record<string, unknown>
      );
    })();
  };

  // ============================================================================
  // CONFLICT-SAFE ROW-LEVEL ORDER ITEM HANDLERS
  // ============================================================================

  const handleAddOrUpdateOrderItem = (
    tableId: string,
    itemInput: Omit<OrderItem, 'orderId' | 'tableId'> & { id?: string }
  ) => {
    const table = tables.find((t) => t.id === tableId);
    if (!table) return;

    const now = Date.now();
    const existingItems = ordersByTableId[tableId] || [];

    // Case A: Editing an existing order_item row
    if (itemInput.id) {
      const existingRow = existingItems.find((it) => it.id === itemInput.id);
      if (existingRow) {
        const updatedRow: OrderItem = {
          ...existingRow,
          ...itemInput,
          id: existingRow.id,
          orderId: existingRow.orderId || table.activeOrderId || generateId('ord'),
          tableId,
          status: itemInput.status ?? existingRow.status ?? 'new',
          updatedAt: now,
          deleted: false,
        };

        setOrdersByTableId((prev) => ({
          ...prev,
          [tableId]: (prev[tableId] || []).map((it) =>
            it.id === updatedRow.id ? updatedRow : it
          ),
        }));

        void (async () => {
          await db.order_items.put(updatedRow);
          await enqueueSync(
            'order_items',
            updatedRow.id!,
            'upsert',
            updatedRow as unknown as Record<string, unknown>
          );
        })();
        return;
      }
    }

    // Case B: Adding a new row (ensures an active TableOrderSession exists)
    const needsNewSession = !table.activeOrderId;
    const orderId = table.activeOrderId || generateId('ord');
    const newRowId = generateId('oi');

    const newRow: OrderItem = {
      ...itemInput,
      id: newRowId,
      orderId,
      tableId,
      status: 'new',
      deviceName: itemInput.deviceName || getDeviceName(),
      createdAt: now,
      updatedAt: now,
      deleted: false,
    };

    const newSession: TableOrderSession | null = needsNewSession
      ? {
          id: orderId,
          tableId: table.id,
          tableName: table.name,
          status: 'open',
          openedAt: now,
          closedAt: null,
          updatedAt: now,
        }
      : null;

    const updatedTable: RestaurantTable = {
      ...table,
      status: 'occupied',
      activeOrderId: orderId,
      updatedAt: now,
    };

    // Optimistic UI update (0ms)
    setOrdersByTableId((prev) => ({
      ...prev,
      [tableId]: [...(prev[tableId] || []), newRow],
    }));

    if (needsNewSession || table.status !== 'occupied') {
      setTables((prev) => prev.map((t) => (t.id === tableId ? updatedTable : t)));
    }

    // Background IndexedDB write + Sync Queue
    void (async () => {
      if (newSession) {
        await db.active_orders.put(newSession);
        await enqueueSync(
          'orders',
          newSession.id,
          'upsert',
          newSession as unknown as Record<string, unknown>
        );
      }

      if (needsNewSession || table.status !== 'occupied') {
        await db.restaurant_tables.put(updatedTable);
        await enqueueSync(
          'restaurant_tables',
          updatedTable.id,
          'upsert',
          updatedTable as unknown as Record<string, unknown>
        );
      }

      await db.order_items.put(newRow);
      await enqueueSync(
        'order_items',
        newRowId,
        'upsert',
        newRow as unknown as Record<string, unknown>
      );
    })();
  };

  const handleUpdateOrderItemNote = (orderItemId: string, note: string | undefined) => {
    const now = Date.now();
    let mutatedItem: OrderItem | null = null;

    setOrdersByTableId((prev) => {
      const next: Record<string, OrderItem[]> = { ...prev };
      for (const tblId of Object.keys(next)) {
        const list = next[tblId];
        const idx = list.findIndex((it) => it.id === orderItemId);
        if (idx >= 0) {
          const updated: OrderItem = { ...list[idx], note, updatedAt: now };
          mutatedItem = updated;
          next[tblId] = list.map((it, i) => (i === idx ? updated : it));
          break;
        }
      }
      return next;
    });

    void (async () => {
      const row = mutatedItem || (await db.order_items.get(orderItemId));
      if (!row) return;
      const updated: OrderItem = { ...row, note, updatedAt: now };
      await db.order_items.put(updated);
      await enqueueSync(
        'order_items',
        orderItemId,
        'upsert',
        updated as unknown as Record<string, unknown>
      );
    })();
  };

  const handleToggleOrderItemServed = (orderItemId: string) => {
    const now = Date.now();
    let mutatedItem: OrderItem | null = null;

    setOrdersByTableId((prev) => {
      const next: Record<string, OrderItem[]> = { ...prev };
      for (const tblId of Object.keys(next)) {
        const list = next[tblId];
        const idx = list.findIndex((it) => it.id === orderItemId);
        if (idx >= 0) {
          const nextStatus = list[idx].status === 'served' ? 'new' : 'served';
          const updated: OrderItem = { ...list[idx], status: nextStatus, updatedAt: now };
          mutatedItem = updated;
          next[tblId] = list.map((it, i) => (i === idx ? updated : it));
          break;
        }
      }
      return next;
    });

    void (async () => {
      const row = mutatedItem || (await db.order_items.get(orderItemId));
      if (!row) return;
      const updated: OrderItem = mutatedItem || {
        ...row,
        status: row.status === 'served' ? 'new' : 'served',
        updatedAt: now,
      };
      await db.order_items.put(updated);
      await enqueueSync(
        'order_items',
        orderItemId,
        'upsert',
        updated as unknown as Record<string, unknown>
      );
    })();
  };

  const handleMarkAllTableItemsServed = (tableId: string) => {
    const current = ordersByTableId[tableId] || [];
    const unserved = current.filter((it) => it.status !== 'served');
    if (unserved.length === 0) return;

    const now = Date.now();
    const updatedList = current.map((it) =>
      it.status === 'served' ? it : { ...it, status: 'served' as const, updatedAt: now }
    );

    setOrdersByTableId((prev) => ({
      ...prev,
      [tableId]: updatedList,
    }));

    void (async () => {
      const changed = updatedList.filter((it) => unserved.some((u) => u.id === it.id));
      await db.order_items.bulkPut(changed);
      for (const item of changed) {
        if (!item.id) continue;
        await enqueueSync(
          'order_items',
          item.id,
          'upsert',
          item as unknown as Record<string, unknown>
        );
      }
    })();
  };

  const handleDeleteOrderItem = (tableId: string, orderItemId: string) => {
    const now = Date.now();
    const currentList = ordersByTableId[tableId] || [];
    const targetItem = currentList.find((it) => it.id === orderItemId);
    const remaining = currentList.filter((it) => it.id !== orderItemId);
    const table = tables.find((t) => t.id === tableId);

    setOrdersByTableId((prev) => ({
      ...prev,
      [tableId]: remaining,
    }));

    const shouldCloseSession = remaining.length === 0 && Boolean(table);
    if (shouldCloseSession && table) {
      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? { ...t, status: 'vacant', activeOrderId: null, updatedAt: now }
            : t
        )
      );
    }

    void (async () => {
      const row = targetItem || (await db.order_items.get(orderItemId));
      if (row) {
        const tombstone: OrderItem = { ...row, deleted: true, updatedAt: now };
        await db.order_items.put(tombstone);
        await enqueueSync(
          'order_items',
          orderItemId,
          'upsert',
          tombstone as unknown as Record<string, unknown>
        );
      }

      if (shouldCloseSession && table) {
        if (table.activeOrderId) {
          const openOrder = await db.active_orders.get(table.activeOrderId);
          if (openOrder) {
            const cancelled: TableOrderSession = {
              ...openOrder,
              status: 'cancelled',
              closedAt: now,
              updatedAt: now,
            };
            await db.active_orders.put(cancelled);
            await enqueueSync(
              'orders',
              cancelled.id,
              'upsert',
              cancelled as unknown as Record<string, unknown>
            );
          }
        }

        const vacantTable: RestaurantTable = {
          ...table,
          status: 'vacant',
          activeOrderId: null,
          updatedAt: now,
        };
        await db.restaurant_tables.put(vacantTable);
        await enqueueSync(
          'restaurant_tables',
          vacantTable.id,
          'upsert',
          vacantTable as unknown as Record<string, unknown>
        );
      }
    })();
  };

  const handleClearTableOrder = (tableId: string) => {
    const now = Date.now();
    const currentList = ordersByTableId[tableId] || [];
    const table = tables.find((t) => t.id === tableId);
    if (!table) return;

    setOrdersByTableId((prev) => ({
      ...prev,
      [tableId]: [],
    }));
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, status: 'vacant', activeOrderId: null, updatedAt: now }
          : t
      )
    );

    void (async () => {
      for (const it of currentList) {
        if (!it.id) continue;
        const tombstone: OrderItem = { ...it, deleted: true, updatedAt: now };
        await db.order_items.put(tombstone);
        await enqueueSync(
          'order_items',
          it.id,
          'upsert',
          tombstone as unknown as Record<string, unknown>
        );
      }

      if (table.activeOrderId) {
        const openOrder = await db.active_orders.get(table.activeOrderId);
        if (openOrder) {
          const cancelled: TableOrderSession = {
            ...openOrder,
            status: 'cancelled',
            closedAt: now,
            updatedAt: now,
          };
          await db.active_orders.put(cancelled);
          await enqueueSync(
            'orders',
            cancelled.id,
            'upsert',
            cancelled as unknown as Record<string, unknown>
          );
        }
      }

      const vacantTable: RestaurantTable = {
        ...table,
        status: 'vacant',
        activeOrderId: null,
        updatedAt: now,
      };
      await db.restaurant_tables.put(vacantTable);
      await enqueueSync(
        'restaurant_tables',
        vacantTable.id,
        'upsert',
        vacantTable as unknown as Record<string, unknown>
      );
    })();
  };

  // ============================================================================
  // CHECKOUT / COMPLETE SALE (Closes Session & Returns Table to Vacant Green)
  // ============================================================================

  const handleCompleteSale = (
    tableId: string,
    receipt: SaleReceipt,
    showModal: boolean = true
  ) => {
    const now = Date.now();
    const table = tables.find((t) => t.id === tableId);

    // 1. Optimistic UI updates (0ms)
    setSalesReceipts((prev) => [receipt, ...prev]);
    setOrdersByTableId((prev) => ({
      ...prev,
      [tableId]: [],
    }));
    if (table) {
      setTables((prev) =>
        prev.map((t) =>
          t.id === tableId
            ? { ...t, status: 'vacant', activeOrderId: null, updatedAt: now }
            : t
        )
      );
    }

    setCompletedReceipt(receipt);
    if (showModal) {
      setIsReceiptModalOpen(true);
    }

    // 2. Persist to IndexedDB + Background Sync
    void (async () => {
      await db.receipts.put(receipt);
      await enqueueSync(
        'receipts',
        receipt.id,
        'upsert',
        receipt as unknown as Record<string, unknown>
      );

      if (table?.activeOrderId) {
        const openOrder = await db.active_orders.get(table.activeOrderId);
        if (openOrder) {
          const paidSession: TableOrderSession = {
            ...openOrder,
            status: 'paid',
            closedAt: now,
            updatedAt: now,
          };
          await db.active_orders.put(paidSession);
          await enqueueSync(
            'orders',
            paidSession.id,
            'upsert',
            paidSession as unknown as Record<string, unknown>
          );
        }
      }

      if (table) {
        const vacantTable: RestaurantTable = {
          ...table,
          status: 'vacant',
          activeOrderId: null,
          updatedAt: now,
        };
        await db.restaurant_tables.put(vacantTable);
        await enqueueSync(
          'restaurant_tables',
          vacantTable.id,
          'upsert',
          vacantTable as unknown as Record<string, unknown>
        );
      }
    })();
  };

  // ============================================================================
  // STORE SETTINGS & JSON BACKUP RESTORE HANDLERS
  // ============================================================================

  const handleSaveStoreSettings = async (nextSettings: StoreSettings) => {
    await saveStoreSettings(nextSettings);
    setStoreSettings(nextSettings);
  };

  const handleDataRestored = async () => {
    await reloadAllFromIndexedDB();
  };

  if (!isReady) {
    return (
      <div className="min-h-screen bg-stone-100 dark:bg-neutral-900 flex items-center justify-center text-stone-500 dark:text-neutral-400 text-sm font-['Kantumruy_Pro',sans-serif]">
        កំពុងដំណើរការកម្មវិធី អាហារដ្ឋាន ចឹកមី...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-neutral-900 text-stone-900 dark:text-neutral-100 flex flex-col font-['Kantumruy_Pro',sans-serif] transition-colors duration-200">
      {/* Top Header */}
      <Navbar
        currentView={currentView}
        activeTable={activeTableName}
        storeSettings={storeSettings}
        onOpenStoreSettings={() => setIsStoreSettingsOpen(true)}
      />

      {/* Main View Area (with padding-bottom for BottomNav + safe area) */}
      <main className="flex-1 pb-28 sm:pb-24">
        {currentView === 'pos' && (
          <POSView
            foodItems={foodItems}
            tables={tables}
            ordersByTableId={ordersByTableId}
            activeTableId={activeTableId}
            storeSettings={storeSettings}
            popularityMap={popularityMap}
            onSelectTable={setActiveTableId}
            onAddTable={handleAddTable}
            onDeleteTable={handleDeleteTable}
            onTransferTable={handleTransferTable}
            onAddOrUpdateOrderItem={handleAddOrUpdateOrderItem}
            onUpdateOrderItemNote={handleUpdateOrderItemNote}
            onToggleOrderItemServed={handleToggleOrderItemServed}
            onMarkAllTableItemsServed={handleMarkAllTableItemsServed}
            onDeleteOrderItem={handleDeleteOrderItem}
            onClearTableOrder={handleClearTableOrder}
            onCompleteSale={handleCompleteSale}
            onOpenStoreSettings={() => setIsStoreSettingsOpen(true)}
          />
        )}

        {currentView === 'food' && (
          <FoodManagementView
            foodItems={foodItems}
            onAddFood={handleAddFood}
            onUpdateFood={handleUpdateFood}
            onDeleteFood={handleDeleteFood}
            onResetDefaultFoods={handleResetDefaultFoods}
          />
        )}

        {currentView === 'reports' && <ReportsView salesReceipts={salesReceipts} />}
        {currentView === 'calculator' && <CalculatorView />}
      </main>

      {/* Bottom Navigation Bar */}
      <BottomNav
        currentView={currentView}
        onViewChange={(v) => {
          setCurrentView(v);
        }}
        occupiedTableCount={occupiedTableCount}
      />

      {/* Checkout Receipt Modal */}
      <ReceiptModal
        receipt={completedReceipt}
        storeSettings={storeSettings}
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
      />

      {/* Store Settings, KHQR & Backup/Restore Modal */}
      <StoreSettingsModal
        key={isStoreSettingsOpen ? `open-${storeSettings.updatedAt}` : 'closed'}
        isOpen={isStoreSettingsOpen}
        storeSettings={storeSettings}
        onClose={() => setIsStoreSettingsOpen(false)}
        onSaveSettings={handleSaveStoreSettings}
        onDataRestored={handleDataRestored}
      />
    </div>
  );
}

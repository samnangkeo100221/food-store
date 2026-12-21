'use client';

import { RealtimeChannel } from '@supabase/supabase-js';
import { db } from './db';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import {
  FoodItem,
  OrderItem,
  RestaurantTable,
  SaleReceipt,
  SyncEntityType,
  TableOrderSession,
} from './types';

const LAST_SYNC_KEY = 'last_sync_at';

// ============================================================================
// CAMELCASE <-> SNAKE_CASE MAPPERS
// ============================================================================

function foodToRow(item: FoodItem): Record<string, unknown> {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    initial_letter: item.initialLetter || '',
    short_code: item.shortCode || '',
    image: item.image || '',
    cost_price: Number(item.costPrice) || 0,
    selling_price: Number(item.sellingPrice) || 0,
    available: item.available !== false,
    deleted: Boolean(item.deleted),
    created_at: item.createdAt || Date.now(),
    updated_at: item.updatedAt || Date.now(),
  };
}

function rowToFood(row: Record<string, unknown>): FoodItem {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    category: String(row.category || ''),
    initialLetter: String(row.initial_letter || ''),
    shortCode: String(row.short_code || ''),
    image: String(row.image || ''),
    costPrice: Number(row.cost_price) || 0,
    sellingPrice: Number(row.selling_price) || 0,
    available: row.available !== false,
    deleted: Boolean(row.deleted),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function tableToRow(tbl: RestaurantTable): Record<string, unknown> {
  return {
    id: tbl.id,
    name: tbl.name,
    sort_order: tbl.sortOrder ?? 0,
    status: tbl.status || 'vacant',
    active_order_id: tbl.activeOrderId || null,
    deleted: Boolean(tbl.deleted),
    updated_at: tbl.updatedAt || Date.now(),
  };
}

function rowToTable(row: Record<string, unknown>): RestaurantTable {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    sortOrder: Number(row.sort_order) || 0,
    status: row.status === 'occupied' ? 'occupied' : 'vacant',
    activeOrderId: row.active_order_id ? String(row.active_order_id) : null,
    deleted: Boolean(row.deleted),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function orderToRow(ord: TableOrderSession): Record<string, unknown> {
  return {
    id: ord.id,
    table_id: ord.tableId,
    table_name: ord.tableName,
    status: ord.status || 'open',
    opened_at: ord.openedAt || Date.now(),
    closed_at: ord.closedAt ?? null,
    updated_at: ord.updatedAt || Date.now(),
  };
}

function rowToOrder(row: Record<string, unknown>): TableOrderSession {
  return {
    id: String(row.id),
    tableId: String(row.table_id || ''),
    tableName: String(row.table_name || ''),
    status:
      row.status === 'paid' || row.status === 'cancelled' ? row.status : 'open',
    openedAt: Number(row.opened_at) || Date.now(),
    closedAt: row.closed_at != null ? Number(row.closed_at) : null,
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function orderItemToRow(item: OrderItem): Record<string, unknown> {
  return {
    id: item.id,
    order_id: item.orderId,
    table_id: item.tableId,
    item_id: item.itemId,
    name: item.name,
    category: item.category || '',
    initial_letter: item.initialLetter || '',
    image: item.image || '',
    cost_price: Number(item.costPrice) || 0,
    selling_price: Number(item.sellingPrice) || 0,
    quantity: Number(item.quantity) || 1,
    note: item.note ?? null,
    status: item.status === 'served' ? 'served' : 'new',
    device_name: item.deviceName ?? null,
    deleted: Boolean(item.deleted),
    created_at: item.createdAt || Date.now(),
    updated_at: item.updatedAt || Date.now(),
  };
}

function rowToOrderItem(row: Record<string, unknown>): OrderItem {
  return {
    id: String(row.id),
    orderId: row.order_id ? String(row.order_id) : undefined,
    tableId: row.table_id ? String(row.table_id) : undefined,
    itemId: String(row.item_id || ''),
    name: String(row.name || ''),
    category: String(row.category || ''),
    initialLetter: String(row.initial_letter || ''),
    image: String(row.image || ''),
    costPrice: Number(row.cost_price) || 0,
    sellingPrice: Number(row.selling_price) || 0,
    quantity: Number(row.quantity) || 1,
    note: row.note ? String(row.note) : undefined,
    status: row.status === 'served' ? 'served' : 'new',
    deviceName: row.device_name ? String(row.device_name) : undefined,
    deleted: Boolean(row.deleted),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function receiptToRow(rec: SaleReceipt): Record<string, unknown> {
  return {
    id: rec.id,
    invoice_no: rec.invoiceNo,
    timestamp: rec.timestamp,
    table_no: rec.tableNo,
    order_id: rec.orderId ?? null,
    items: rec.items,
    subtotal_amount: Number(rec.subtotalAmount ?? rec.totalAmount) || 0,
    discount_type: rec.discountType ?? null,
    discount_value: Number(rec.discountValue) || 0,
    discount_amount: Number(rec.discountAmount) || 0,
    total_amount: Number(rec.totalAmount) || 0,
    total_cost: Number(rec.totalCost) || 0,
    total_profit: Number(rec.totalProfit) || 0,
    cash_received: Number(rec.cashReceived) || 0,
    change_amount: Number(rec.changeAmount) || 0,
    payment_method: rec.paymentMethod || 'cash',
    notes: rec.notes ?? null,
    device_name: rec.deviceName ?? null,
    updated_at: rec.updatedAt || rec.timestamp || Date.now(),
  };
}

function rowToReceipt(row: Record<string, unknown>): SaleReceipt {
  return {
    id: String(row.id),
    invoiceNo: String(row.invoice_no || ''),
    timestamp: Number(row.timestamp) || Date.now(),
    tableNo: String(row.table_no || ''),
    orderId: row.order_id ? String(row.order_id) : undefined,
    items: Array.isArray(row.items) ? (row.items as OrderItem[]) : [],
    subtotalAmount: Number(row.subtotal_amount ?? row.total_amount) || 0,
    discountType:
      row.discount_type === 'percent' || row.discount_type === 'amount'
        ? row.discount_type
        : undefined,
    discountValue: Number(row.discount_value) || 0,
    discountAmount: Number(row.discount_amount) || 0,
    totalAmount: Number(row.total_amount) || 0,
    totalCost: Number(row.total_cost) || 0,
    totalProfit: Number(row.total_profit) || 0,
    cashReceived: Number(row.cash_received) || 0,
    changeAmount: Number(row.change_amount) || 0,
    paymentMethod:
      row.payment_method === 'khqr' || row.payment_method === 'card'
        ? row.payment_method
        : 'cash',
    notes: row.notes ? String(row.notes) : undefined,
    deviceName: row.device_name ? String(row.device_name) : undefined,
    updatedAt: Number(row.updated_at) || Number(row.timestamp) || Date.now(),
  };
}

// ============================================================================
// SYNC ENGINE (OFFLINE-FIRST OPTIMISTIC QUEUE + INCREMENTAL PULL + REALTIME)
// ============================================================================

let isFlushing = false;
let realtimeChannel: RealtimeChannel | null = null;
let dataChangedListeners = new Set<() => void>();

export function subscribeToSyncUpdates(listener: () => void): () => void {
  dataChangedListeners.add(listener);
  return () => {
    dataChangedListeners.delete(listener);
  };
}

function notifyListeners() {
  dataChangedListeners.forEach((fn) => {
    try {
      fn();
    } catch (err) {
      console.warn('Sync listener error:', err);
    }
  });
}

function mapPayloadToRow(
  entity: SyncEntityType,
  payload: Record<string, unknown>
): Record<string, unknown> {
  switch (entity) {
    case 'foods':
      return foodToRow(payload as unknown as FoodItem);
    case 'restaurant_tables':
      return tableToRow(payload as unknown as RestaurantTable);
    case 'orders':
      return orderToRow(payload as unknown as TableOrderSession);
    case 'order_items':
      return orderItemToRow(payload as unknown as OrderItem);
    case 'receipts':
      return receiptToRow(payload as unknown as SaleReceipt);
  }
}

/**
 * Enqueue a local mutation into IndexedDB sync_queue and trigger background flush
 * if online and Supabase is configured. Never blocks the optimistic UI.
 */
export async function enqueueSync(
  entity: SyncEntityType,
  recordId: string,
  action: 'upsert' | 'delete',
  payload: Record<string, unknown>
): Promise<void> {
  if (!isSupabaseConfigured()) {
    return;
  }

  try {
    await db.sync_queue.add({
      entity,
      recordId,
      action,
      payload,
      createdAt: Date.now(),
      attempts: 0,
    });
  } catch (err) {
    console.warn('Failed to enqueue sync item:', err);
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    void flushSyncQueue();
  }
}

/**
 * Flush all queued offline mutations to Supabase in FIFO order.
 */
export async function flushSyncQueue(): Promise<void> {
  const client = getSupabaseClient();
  if (!client || isFlushing) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  isFlushing = true;
  try {
    const queue = await db.sync_queue.orderBy('id').toArray();
    for (const entry of queue) {
      if (entry.id === undefined) continue;
      try {
        if (entry.action === 'delete') {
          const { error } = await client
            .from(entry.entity)
            .delete()
            .eq('id', entry.recordId);
          if (error) throw error;
        } else {
          const row = mapPayloadToRow(entry.entity, entry.payload);
          const { error } = await client
            .from(entry.entity)
            .upsert(row, { onConflict: 'id' });
          if (error) throw error;
        }
        await db.sync_queue.delete(entry.id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await db.sync_queue.update(entry.id, {
          attempts: (entry.attempts || 0) + 1,
          lastError: msg,
        });
        // Stop current pass on network/server failure so ordering is preserved
        break;
      }
    }
  } finally {
    isFlushing = false;
  }
}

/**
 * Apply a single incoming remote row idempotently into IndexedDB using last-write-wins (`updatedAt`).
 */
async function applyRemoteRecord(
  entity: SyncEntityType,
  eventType: 'INSERT' | 'UPDATE' | 'DELETE',
  row: Record<string, unknown>
): Promise<boolean> {
  if (!row || !row.id) return false;
  const id = String(row.id);

  if (entity === 'foods') {
    if (eventType === 'DELETE') {
      await db.foods.delete(id);
      return true;
    }
    const incoming = rowToFood(row);
    const local = await db.foods.get(id);
    if (!local || (incoming.updatedAt || 0) >= (local.updatedAt || 0)) {
      await db.foods.put(incoming);
      return true;
    }
    return false;
  }

  if (entity === 'restaurant_tables') {
    if (eventType === 'DELETE') {
      await db.restaurant_tables.delete(id);
      return true;
    }
    const incoming = rowToTable(row);
    const local = await db.restaurant_tables.get(id);
    if (!local || incoming.updatedAt >= local.updatedAt) {
      await db.restaurant_tables.put(incoming);
      return true;
    }
    return false;
  }

  if (entity === 'orders') {
    if (eventType === 'DELETE') {
      await db.active_orders.delete(id);
      return true;
    }
    const incoming = rowToOrder(row);
    const local = await db.active_orders.get(id);
    if (!local || incoming.updatedAt >= local.updatedAt) {
      await db.active_orders.put(incoming);
      return true;
    }
    return false;
  }

  if (entity === 'order_items') {
    if (eventType === 'DELETE') {
      await db.order_items.delete(id);
      return true;
    }
    const incoming = rowToOrderItem(row);
    const local = await db.order_items.get(id);
    if (!local || (incoming.updatedAt || 0) >= (local.updatedAt || 0)) {
      await db.order_items.put(incoming);
      return true;
    }
    return false;
  }

  if (entity === 'receipts') {
    if (eventType === 'DELETE') {
      await db.receipts.delete(id);
      return true;
    }
    const incoming = rowToReceipt(row);
    const local = await db.receipts.get(id);
    if (!local || (incoming.updatedAt || 0) >= (local.updatedAt || 0)) {
      await db.receipts.put(incoming);
      return true;
    }
    return false;
  }

  return false;
}

/**
 * Incremental Sync (`updated_at > last_sync_at`) pulling only newly changed rows from Supabase.
 */
export async function pullIncrementalChanges(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  try {
    const lastSyncRec = await db.settings.get(LAST_SYNC_KEY);
    const lastSyncAt = typeof lastSyncRec?.value === 'number' ? lastSyncRec.value : 0;
    let maxSeenUpdatedAt = lastSyncAt;
    let changed = false;

    const entities: SyncEntityType[] = [
      'foods',
      'restaurant_tables',
      'orders',
      'order_items',
      'receipts',
    ];

    for (const entity of entities) {
      const { data, error } = await client
        .from(entity)
        .select('*')
        .gt('updated_at', lastSyncAt)
        .order('updated_at', { ascending: true });

      if (error) {
        console.warn(`Incremental pull skipped for ${entity}:`, error.message);
        continue;
      }

      if (Array.isArray(data) && data.length > 0) {
        for (const row of data as Record<string, unknown>[]) {
          const applied = await applyRemoteRecord(entity, 'UPDATE', row);
          if (applied) changed = true;
          const rowUpdatedAt = Number(row.updated_at) || 0;
          if (rowUpdatedAt > maxSeenUpdatedAt) {
            maxSeenUpdatedAt = rowUpdatedAt;
          }
        }
      }
    }

    if (maxSeenUpdatedAt > lastSyncAt) {
      await db.settings.put({
        key: LAST_SYNC_KEY,
        value: maxSeenUpdatedAt,
        updatedAt: Date.now(),
      });
    }

    if (changed) {
      notifyListeners();
    }
  } catch (err) {
    console.warn('Incremental sync failed (will retry when online):', err);
  }
}

/**
 * Starts Supabase Realtime subscriptions on restaurant_tables, orders, order_items, and foods,
 * plus automatic reconnect flushing/pulling. Returns a cleanup function.
 */
export function startRealtimeSync(): () => void {
  const client = getSupabaseClient();
  if (!client) {
    return () => {};
  }

  // Initial push + incremental pull on startup
  void (async () => {
    await flushSyncQueue();
    await pullIncrementalChanges();
  })();

  // Clean up any existing channel before subscribing
  if (realtimeChannel) {
    void client.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  const realtimeEntities: SyncEntityType[] = [
    'restaurant_tables',
    'orders',
    'order_items',
    'foods',
  ];

  const channel = client.channel('chak-mey-pos-realtime');

  realtimeEntities.forEach((entity) => {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: entity },
      async (payload) => {
        const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
        const record =
          eventType === 'DELETE'
            ? (payload.old as Record<string, unknown>)
            : (payload.new as Record<string, unknown>);

        const applied = await applyRemoteRecord(entity, eventType, record);
        if (applied) {
          const ts = Number(record?.updated_at) || Date.now();
          await db.settings.put({
            key: LAST_SYNC_KEY,
            value: ts,
            updatedAt: Date.now(),
          });
          notifyListeners();
        }
      }
    );
  });

  channel.subscribe();
  realtimeChannel = channel;

  const handleOnline = () => {
    void (async () => {
      await flushSyncQueue();
      await pullIncrementalChanges();
    })();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
    }
    if (realtimeChannel) {
      void client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
  };
}

import type { AccountId, BranchId, FoodItem, OrderItem, SaleReceipt } from './types';
import {
  DEFAULT_TABLES,
  INITIAL_FOOD_ITEMS,
  createInitialBranchReceipts,
  extractInitialLetter,
} from './data';
import { dedupeReceipts, mergeOrderItems } from './pos-logic';

export interface SupabaseDiagnostic {
  configured: boolean;
  schemaMissing: boolean;
  permissionDenied: boolean;
  keyIssue: 'anon' | 'invalid' | null;
  lastError: string | null;
}

export interface DbAccountRow {
  id: AccountId;
  role: 'owner' | 'shop';
  branch_id: BranchId | null;
  display_name: string;
  username: string;
  owner_email: string | null;
  password_hash: string | null;
  session_version: number;
  updated_at: string;
}

interface MemoryBranchState {
  tables: string[];
  foods: FoodItem[];
  tableOrders: Record<string, OrderItem[]>;
  receipts: SaleReceipt[];
  updatedAt: number;
}

const memoryStoreKey = '__chakMeyPosMemoryStoreV2__';

function getMemoryStore(): Record<BranchId, MemoryBranchState> {
  const g = globalThis as unknown as Record<string, Record<BranchId, MemoryBranchState> | undefined>;
  if (!g[memoryStoreKey]) {
    g[memoryStoreKey] = {
      shop2: {
        tables: [...DEFAULT_TABLES],
        foods: INITIAL_FOOD_ITEMS.map((f) => ({ ...f, branchId: 'shop2' })),
        tableOrders: {},
        receipts: createInitialBranchReceipts('shop2'),
        updatedAt: Date.now(),
      },
      shop3: {
        tables: [...DEFAULT_TABLES],
        foods: INITIAL_FOOD_ITEMS.map((f) => ({ ...f, branchId: 'shop3' })),
        tableOrders: {},
        receipts: createInitialBranchReceipts('shop3'),
        updatedAt: Date.now(),
      },
    };
  }
  return g[memoryStoreKey]!;
}

function getSupabaseEnv() {
  const rawUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url: rawUrl, key };
}

function inspectSupabaseKey(key: string): 'anon' | 'invalid' | null {
  if (!key) return null;
  if (key.startsWith('sb_publishable_')) return 'anon';
  if (key.startsWith('sb_secret_')) return null;
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      if (payload && typeof payload.role === 'string') {
        if (payload.role === 'anon') return 'anon';
        if (payload.role === 'service_role') return null;
      }
      return null;
    } catch {
      return 'invalid';
    }
  }
  return null;
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  if (!url || !key) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseKeyIssue(): 'anon' | 'invalid' | null {
  const { key } = getSupabaseEnv();
  if (!key) return null;
  return inspectSupabaseKey(key);
}

interface RestError extends Error {
  status?: number;
  code?: string;
  schemaMissing?: boolean;
  permissionDenied?: boolean;
  keyIssue?: 'anon' | 'invalid' | null;
}

function classifyError(status: number, bodyText: string, keyIssue: 'anon' | 'invalid' | null): RestError {
  const err: RestError = new Error(`Supabase error (${status}): ${bodyText.slice(0, 240)}`);
  err.status = status;
  err.keyIssue = keyIssue;
  let code = '';
  try {
    const parsed = JSON.parse(bodyText);
    code = String(parsed?.code || '');
    if (parsed?.message) {
      err.message = String(parsed.message);
    }
  } catch {
    // non-json error body
  }
  err.code = code;

  const lower = `${code} ${bodyText}`.toLowerCase();
  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    lower.includes('does not exist') ||
    lower.includes('could not find the table')
  ) {
    err.schemaMissing = true;
  } else if (
    status === 401 ||
    status === 403 ||
    code === '42501' ||
    lower.includes('permission denied') ||
    lower.includes('row-level security')
  ) {
    err.permissionDenied = true;
  }
  return err;
}

async function restFetch<T = unknown>(
  pathWithQuery: string,
  init: RequestInit = {}
): Promise<T> {
  const { url, key } = getSupabaseEnv();
  const keyIssue = inspectSupabaseKey(key);
  if (!url || !key) {
    throw new Error('Supabase is not configured');
  }
  const res = await fetch(`${url}/rest/v1/${pathWithQuery}`, {
    ...init,
    cache: 'no-store',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw classifyError(res.status, text, keyIssue);
  }
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function diagnoseSupabase(): Promise<SupabaseDiagnostic> {
  const keyIssue = getSupabaseKeyIssue();
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      schemaMissing: false,
      permissionDenied: false,
      keyIssue,
      lastError: null,
    };
  }
  if (keyIssue === 'anon') {
    return {
      configured: true,
      schemaMissing: false,
      permissionDenied: true,
      keyIssue: 'anon',
      lastError: 'កំពុងប្រើ Anon/Publishable Key ជំនួសឲ្យ Service Role Key',
    };
  }
  try {
    await restFetch('pos_accounts?select=id&limit=1');
    return {
      configured: true,
      schemaMissing: false,
      permissionDenied: false,
      keyIssue,
      lastError: null,
    };
  } catch (error) {
    const e = error as RestError;
    return {
      configured: true,
      schemaMissing: Boolean(e.schemaMissing),
      permissionDenied: Boolean(e.permissionDenied),
      keyIssue: e.keyIssue ?? keyIssue,
      lastError: e.message || 'Supabase connection failed',
    };
  }
}

// --- Accounts CRUD ---
export async function fetchSupabaseAccounts(): Promise<DbAccountRow[] | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const rows = await restFetch<DbAccountRow[]>('pos_accounts?select=*&order=id.asc');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return null;
  }
}

export async function upsertSupabaseAccount(row: Partial<DbAccountRow> & { id: AccountId }): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  await restFetch('pos_accounts?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({
      ...row,
      updated_at: new Date().toISOString(),
    }),
  });
  return true;
}

// --- Branch POS State ---
export interface DbPosState {
  branchId: BranchId;
  tables: string[];
  foods: FoodItem[];
  tableOrders: Record<string, OrderItem[]>;
  receipts: SaleReceipt[];
  persistence: 'supabase' | 'memory';
  updatedAt: number;
}

function rowToFood(row: Record<string, unknown>, branchId: BranchId): FoodItem {
  const name = String(row.name || '');
  return {
    id: String(row.id || ''),
    name,
    category: String(row.category || 'ផ្សេងៗ'),
    initialLetter: String(row.initial_letter || extractInitialLetter(name)),
    image: typeof row.image === 'string' ? row.image : '',
    costPrice: Number(row.cost_price) || 0,
    sellingPrice: Number(row.selling_price) || 0,
    available: row.available !== false,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    branchId,
  };
}

function foodToRow(food: FoodItem, branchId: BranchId) {
  return {
    branch_id: branchId,
    id: food.id,
    name: food.name,
    category: food.category,
    initial_letter: food.initialLetter || extractInitialLetter(food.name),
    image: food.image || '',
    cost_price: Number(food.costPrice) || 0,
    selling_price: Number(food.sellingPrice) || 0,
    available: food.available !== false,
    created_at: Math.floor(Number(food.createdAt) || Date.now()),
    updated_at: Math.floor(Number(food.updatedAt) || Date.now()),
  };
}

function rowToReceipt(row: Record<string, unknown>, branchId: BranchId): SaleReceipt {
  const paymentRaw = String(row.payment_method || 'cash');
  const paymentMethod: 'cash' | 'khqr' | 'card' =
    paymentRaw === 'khqr' || paymentRaw === 'card' ? paymentRaw : 'cash';
  return {
    id: String(row.id || ''),
    invoiceNo: String(row.invoice_no || ''),
    timestamp: Number(row.timestamp) || Date.now(),
    tableNo: String(row.table_no || ''),
    items: Array.isArray(row.items) ? (row.items as OrderItem[]) : [],
    totalAmount: Number(row.total_amount) || 0,
    totalCost: Number(row.total_cost) || 0,
    totalProfit: Number(row.total_profit) || 0,
    cashReceived: Number(row.cash_received) || 0,
    changeAmount: Number(row.change_amount) || 0,
    paymentMethod,
    notes: typeof row.notes === 'string' ? row.notes : undefined,
    branchId,
  };
}

function receiptToRow(r: SaleReceipt, branchId: BranchId) {
  return {
    branch_id: branchId,
    id: r.id,
    invoice_no: r.invoiceNo,
    timestamp: Math.floor(Number(r.timestamp) || Date.now()),
    table_no: r.tableNo,
    items: Array.isArray(r.items) ? r.items : [],
    total_amount: Number(r.totalAmount) || 0,
    total_cost: Number(r.totalCost) || 0,
    total_profit: Number(r.totalProfit) || 0,
    cash_received: Number(r.cashReceived) || 0,
    change_amount: Number(r.changeAmount) || 0,
    payment_method:
      r.paymentMethod === 'khqr' || r.paymentMethod === 'card' ? r.paymentMethod : 'cash',
    notes: r.notes || null,
  };
}

export async function getBranchPosState(branchId: BranchId): Promise<DbPosState> {
  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    return {
      branchId,
      tables: [...store.tables],
      foods: store.foods.map((f) => ({ ...f })),
      tableOrders: structuredClone(store.tableOrders),
      receipts: store.receipts.map((r) => ({ ...r })),
      persistence: 'memory',
      updatedAt: store.updatedAt,
    };
  }

  const encodedBranch = encodeURIComponent(branchId);
  const [tableRows, foodRows, orderRows, receiptRows] = await Promise.all([
    restFetch<{ name: string; sort_order: number }[]>(
      `pos_tables?branch_id=eq.${encodedBranch}&select=name,sort_order&order=sort_order.asc,name.asc`
    ),
    restFetch<Record<string, unknown>[]>(
      `pos_foods?branch_id=eq.${encodedBranch}&select=*&order=created_at.asc`
    ),
    restFetch<{ table_name: string; items: OrderItem[] }[]>(
      `pos_table_orders?branch_id=eq.${encodedBranch}&select=table_name,items`
    ),
    restFetch<Record<string, unknown>[]>(
      `pos_receipts?branch_id=eq.${encodedBranch}&select=*&order=timestamp.desc&limit=500`
    ),
  ]);

  const tableOrders: Record<string, OrderItem[]> = {};
  for (const row of orderRows || []) {
    if (Array.isArray(row.items) && row.items.length > 0) {
      tableOrders[row.table_name] = row.items;
    }
  }

  return {
    branchId,
    tables: (tableRows || []).map((t) => t.name),
    foods: (foodRows || []).map((r) => rowToFood(r, branchId)),
    tableOrders,
    receipts: (receiptRows || []).map((r) => rowToReceipt(r, branchId)),
    persistence: 'supabase',
    updatedAt: Date.now(),
  };
}

export async function saveFoodItem(branchId: BranchId, food: FoodItem): Promise<'supabase' | 'memory'> {
  const normalized: FoodItem = {
    ...food,
    branchId,
    initialLetter: food.initialLetter || extractInitialLetter(food.name),
    updatedAt: Date.now(),
  };
  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    const idx = store.foods.findIndex((f) => f.id === normalized.id);
    if (idx >= 0) store.foods[idx] = normalized;
    else store.foods.push(normalized);
    store.updatedAt = Date.now();
    return 'memory';
  }
  await restFetch('pos_foods?on_conflict=branch_id,id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify(foodToRow(normalized, branchId)),
  });
  return 'supabase';
}

export async function deleteFoodItem(branchId: BranchId, foodId: string): Promise<'supabase' | 'memory'> {
  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    store.foods = store.foods.filter((f) => f.id !== foodId);
    store.updatedAt = Date.now();
    return 'memory';
  }
  await restFetch(
    `pos_foods?branch_id=eq.${encodeURIComponent(branchId)}&id=eq.${encodeURIComponent(foodId)}`,
    { method: 'DELETE' }
  );
  return 'supabase';
}

export async function saveTable(branchId: BranchId, name: string, sortOrder?: number): Promise<'supabase' | 'memory'> {
  const trimmed = name.trim();
  if (!trimmed) return isSupabaseConfigured() ? 'supabase' : 'memory';

  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    if (!store.tables.includes(trimmed)) {
      store.tables.push(trimmed);
      store.updatedAt = Date.now();
    }
    return 'memory';
  }
  await restFetch('pos_tables?on_conflict=branch_id,name', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      branch_id: branchId,
      name: trimmed,
      sort_order: typeof sortOrder === 'number' ? sortOrder : 99,
    }),
  });
  return 'supabase';
}

export async function deleteTable(branchId: BranchId, name: string): Promise<'supabase' | 'memory'> {
  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    store.tables = store.tables.filter((t) => t !== name);
    delete store.tableOrders[name];
    store.updatedAt = Date.now();
    return 'memory';
  }
  const b = encodeURIComponent(branchId);
  const t = encodeURIComponent(name);
  await Promise.all([
    restFetch(`pos_tables?branch_id=eq.${b}&name=eq.${t}`, { method: 'DELETE' }),
    restFetch(`pos_table_orders?branch_id=eq.${b}&table_name=eq.${t}`, { method: 'DELETE' }),
  ]);
  return 'supabase';
}

export async function saveTableOrder(
  branchId: BranchId,
  tableName: string,
  items: OrderItem[]
): Promise<'supabase' | 'memory'> {
  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    if (items.length === 0) {
      delete store.tableOrders[tableName];
    } else {
      store.tableOrders[tableName] = items.map((i) => ({ ...i }));
    }
    store.updatedAt = Date.now();
    return 'memory';
  }

  if (items.length === 0) {
    await restFetch(
      `pos_table_orders?branch_id=eq.${encodeURIComponent(branchId)}&table_name=eq.${encodeURIComponent(tableName)}`,
      { method: 'DELETE' }
    );
    return 'supabase';
  }

  await restFetch('pos_table_orders?on_conflict=branch_id,table_name', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      branch_id: branchId,
      table_name: tableName,
      items,
      updated_at: new Date().toISOString(),
    }),
  });
  return 'supabase';
}

export async function transferTableOrder(
  branchId: BranchId,
  fromTable: string,
  toTable: string,
  createIfMissing = true,
  mode: 'transfer' | 'merge' = 'merge'
): Promise<{
  persistence: 'supabase' | 'memory';
  tableOrders: Record<string, OrderItem[]>;
  tables: string[];
}> {
  const state = await getBranchPosState(branchId);
  const sourceItems = state.tableOrders[fromTable] || [];
  if (sourceItems.length === 0) {
    return {
      persistence: state.persistence,
      tableOrders: state.tableOrders,
      tables: state.tables,
    };
  }
  const targetItems = state.tableOrders[toTable] || [];
  if (mode === 'transfer' && targetItems.length > 0) {
    const conflictErr: RestError = new Error(
      `តុ «${toTable}» មានការកម្មង់រួចហើយ។ សូមប្រើមុខងារ «ផ្គួបតុ» ដើម្បីបញ្ចូលគ្នា។`
    );
    conflictErr.status = 409;
    throw conflictErr;
  }
  const merged = mergeOrderItems(targetItems, sourceItems);

  const tables = [...state.tables];
  if (createIfMissing && !tables.includes(toTable)) {
    tables.push(toTable);
    await saveTable(branchId, toTable, tables.length - 1);
  }
  await Promise.all([
    saveTableOrder(branchId, toTable, merged),
    saveTableOrder(branchId, fromTable, []),
  ]);

  const nextOrders = { ...state.tableOrders };
  delete nextOrders[fromTable];
  nextOrders[toTable] = merged;

  return {
    persistence: state.persistence,
    tableOrders: nextOrders,
    tables,
  };
}

export async function saveReceipt(branchId: BranchId, receipt: SaleReceipt): Promise<'supabase' | 'memory'> {
  const normalized: SaleReceipt = { ...receipt, branchId };
  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    store.receipts = dedupeReceipts([normalized, ...store.receipts]);
    store.updatedAt = Date.now();
    return 'memory';
  }
  await restFetch('pos_receipts?on_conflict=branch_id,id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify(receiptToRow(normalized, branchId)),
  });
  return 'supabase';
}

export async function syncBranchData(
  branchId: BranchId,
  mode: 'mirror' | 'merge',
  payload: {
    tables: string[];
    foods: FoodItem[];
    tableOrders: Record<string, OrderItem[]>;
    receipts: SaleReceipt[];
  }
): Promise<DbPosState> {
  const cleanTables = Array.from(
    new Set(payload.tables.map((t) => String(t || '').trim()).filter(Boolean))
  );
  const cleanFoodsMap = new Map<string, FoodItem>();
  for (const f of payload.foods) {
    if (!f || !f.id || !f.name) continue;
    cleanFoodsMap.set(f.id, {
      ...f,
      branchId,
      initialLetter: f.initialLetter || extractInitialLetter(f.name),
      updatedAt: Number(f.updatedAt) || Date.now(),
    });
  }
  const cleanFoods = Array.from(cleanFoodsMap.values());
  const cleanReceipts = dedupeReceipts(payload.receipts.map((r) => ({ ...r, branchId })));
  const cleanOrders: Record<string, OrderItem[]> = {};
  for (const [k, v] of Object.entries(payload.tableOrders || {})) {
    const name = k.trim();
    if (!name || !Array.isArray(v) || v.length === 0) continue;
    cleanOrders[name] = v;
  }

  if (!isSupabaseConfigured()) {
    const store = getMemoryStore()[branchId];
    if (mode === 'mirror') {
      store.tables = cleanTables;
      store.foods = cleanFoods;
      store.tableOrders = cleanOrders;
      store.receipts = cleanReceipts;
    } else {
      store.tables = Array.from(new Set([...store.tables, ...cleanTables]));
      const foodMap = new Map<string, FoodItem>();
      for (const f of store.foods) foodMap.set(f.id, f);
      for (const f of cleanFoods) {
        const prev = foodMap.get(f.id);
        if (!prev || (f.updatedAt || 0) >= (prev.updatedAt || 0)) {
          foodMap.set(f.id, f);
        }
      }
      store.foods = Array.from(foodMap.values());
      store.tableOrders = { ...store.tableOrders, ...cleanOrders };
      store.receipts = dedupeReceipts([...store.receipts, ...cleanReceipts]);
    }
    store.updatedAt = Date.now();
    return getBranchPosState(branchId);
  }

  const current = await getBranchPosState(branchId);
  const b = encodeURIComponent(branchId);

  if (mode === 'mirror') {
    // Delete stale tables
    const keepTableSet = new Set(cleanTables);
    const staleTables = current.tables.filter((t) => !keepTableSet.has(t));
    for (const st of staleTables) {
      await restFetch(`pos_tables?branch_id=eq.${b}&name=eq.${encodeURIComponent(st)}`, {
        method: 'DELETE',
      });
    }
    // Delete stale foods
    const keepFoodSet = new Set(cleanFoods.map((f) => f.id));
    const staleFoods = current.foods.filter((f) => !keepFoodSet.has(f.id));
    for (const sf of staleFoods) {
      await restFetch(`pos_foods?branch_id=eq.${b}&id=eq.${encodeURIComponent(sf.id)}`, {
        method: 'DELETE',
      });
    }
    // Delete stale orders
    const keepOrderSet = new Set(Object.keys(cleanOrders));
    for (const ot of Object.keys(current.tableOrders)) {
      if (!keepOrderSet.has(ot)) {
        await restFetch(`pos_table_orders?branch_id=eq.${b}&table_name=eq.${encodeURIComponent(ot)}`, {
          method: 'DELETE',
        });
      }
    }
    // Delete stale receipts
    const keepReceiptSet = new Set(cleanReceipts.map((r) => r.id));
    for (const sr of current.receipts) {
      if (!keepReceiptSet.has(sr.id)) {
        await restFetch(`pos_receipts?branch_id=eq.${b}&id=eq.${encodeURIComponent(sr.id)}`, {
          method: 'DELETE',
        });
      }
    }
  }

  const finalTables =
    mode === 'mirror' ? cleanTables : Array.from(new Set([...current.tables, ...cleanTables]));
  if (finalTables.length > 0) {
    await restFetch('pos_tables?on_conflict=branch_id,name', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(
        finalTables.map((name, idx) => ({
          branch_id: branchId,
          name,
          sort_order: idx,
        }))
      ),
    });
  }

  const finalFoods =
    mode === 'mirror'
      ? cleanFoods
      : Array.from(
          (() => {
            const m = new Map<string, FoodItem>();
            for (const f of current.foods) m.set(f.id, f);
            for (const f of cleanFoods) {
              const prev = m.get(f.id);
              if (!prev || (f.updatedAt || 0) >= (prev.updatedAt || 0)) m.set(f.id, f);
            }
            return m.values();
          })()
        );
  if (finalFoods.length > 0) {
    await restFetch('pos_foods?on_conflict=branch_id,id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(finalFoods.map((f) => foodToRow(f, branchId))),
    });
  }

  const finalOrders =
    mode === 'mirror' ? cleanOrders : { ...current.tableOrders, ...cleanOrders };
  const orderEntries = Object.entries(finalOrders).filter(([, items]) => items.length > 0);
  if (orderEntries.length > 0) {
    await restFetch('pos_table_orders?on_conflict=branch_id,table_name', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(
        orderEntries.map(([tableName, items]) => ({
          branch_id: branchId,
          table_name: tableName,
          items,
          updated_at: new Date().toISOString(),
        }))
      ),
    });
  }

  const finalReceipts =
    mode === 'mirror' ? cleanReceipts : dedupeReceipts([...current.receipts, ...cleanReceipts]);
  if (finalReceipts.length > 0) {
    await restFetch('pos_receipts?on_conflict=branch_id,id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(finalReceipts.map((r) => receiptToRow(r, branchId))),
    });
  }

  return getBranchPosState(branchId);
}

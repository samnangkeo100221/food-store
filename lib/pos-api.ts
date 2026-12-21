'use client';

import type {
  AuthStatusResponse,
  LoginRequestPayload,
  LoginResponse,
  PublicAccountRecord,
  PublicBranchInfo,
  SessionUser,
  UpdateAccountPayload,
  UpdateAccountResponse,
} from './auth-types';
import type {
  BranchId,
  BranchPosSnapshot,
  FoodItem,
  OrderItem,
  OwnerOverviewPayload,
  SaleReceipt,
} from './types';

// Bearer session token is kept strictly in JS memory ONLY (never in localStorage/sessionStorage)
let inMemoryBearerToken: string | null = null;

export function setSessionToken(token: string | null) {
  inMemoryBearerToken = token;
}

export function getSessionToken(): string | null {
  return inMemoryBearerToken;
}

export function clearSessionToken() {
  inMemoryBearerToken = null;
}

async function apiRequest<T>(
  url: string,
  init: RequestInit = {},
  options: { requireAuth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  } else if (options.requireAuth) {
    throw new Error('សូមចូលគណនីជាមុនសិន');
  }

  const res = await fetch(url, {
    ...init,
    headers,
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      typeof data?.error === 'string' ? data.error : `សំណើបរាជ័យ (${res.status})`
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

// --- Auth API ---
export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  return apiRequest<AuthStatusResponse>('/api/auth/status');
}

export async function loginWithCredentials(payload: LoginRequestPayload): Promise<LoginResponse> {
  const data = await apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setSessionToken(data.token);
  return data;
}

export async function loginWithGoogleToken(idToken: string): Promise<LoginResponse> {
  const data = await apiRequest<LoginResponse>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  setSessionToken(data.token);
  return data;
}

export async function fetchAccounts(): Promise<{
  accounts: PublicAccountRecord[];
  branches: PublicBranchInfo[];
  user: SessionUser;
  persistence: 'supabase' | 'memory';
}> {
  return apiRequest('/api/auth/accounts', { method: 'GET' }, { requireAuth: true });
}

export async function updateAccount(payload: UpdateAccountPayload): Promise<UpdateAccountResponse> {
  const data = await apiRequest<UpdateAccountResponse>(
    '/api/auth/accounts',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
    { requireAuth: true }
  );
  if (data.token) {
    setSessionToken(data.token);
  }
  return data;
}

// --- POS API ---
export async function fetchBranchState(branchId: BranchId): Promise<
  BranchPosSnapshot & { persistence: 'supabase' | 'memory' }
> {
  return apiRequest(
    `/api/pos/state?branch=${encodeURIComponent(branchId)}`,
    { method: 'GET' },
    { requireAuth: true }
  );
}

export async function fetchOwnerOverview(): Promise<OwnerOverviewPayload> {
  return apiRequest('/api/pos/overview', { method: 'GET' }, { requireAuth: true });
}

export async function upsertFoodApi(
  branchId: BranchId,
  food: FoodItem
): Promise<{ ok: boolean; persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    '/api/pos/foods',
    {
      method: 'POST',
      body: JSON.stringify({ branchId, food }),
    },
    { requireAuth: true }
  );
}

export async function deleteFoodApi(
  branchId: BranchId,
  foodId: string
): Promise<{ ok: boolean; persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    `/api/pos/foods?branch=${encodeURIComponent(branchId)}&id=${encodeURIComponent(foodId)}`,
    { method: 'DELETE' },
    { requireAuth: true }
  );
}

export async function addTableApi(
  branchId: BranchId,
  name: string,
  sortOrder?: number
): Promise<{ ok: boolean; persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    '/api/pos/tables',
    {
      method: 'POST',
      body: JSON.stringify({ branchId, name, sortOrder }),
    },
    { requireAuth: true }
  );
}

export async function deleteTableApi(
  branchId: BranchId,
  name: string
): Promise<{ ok: boolean; persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    `/api/pos/tables?branch=${encodeURIComponent(branchId)}&name=${encodeURIComponent(name)}`,
    { method: 'DELETE' },
    { requireAuth: true }
  );
}

export async function saveTableOrderApi(
  branchId: BranchId,
  tableName: string,
  items: OrderItem[]
): Promise<{ ok: boolean; persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    '/api/pos/orders',
    {
      method: 'PUT',
      body: JSON.stringify({ branchId, tableName, items }),
    },
    { requireAuth: true }
  );
}

export async function transferTableOrderApi(
  branchId: BranchId,
  fromTable: string,
  toTable: string,
  createIfMissing = true,
  mode: 'transfer' | 'merge' = 'merge'
): Promise<{
  ok: boolean;
  persistence: 'supabase' | 'memory';
  tableOrders: Record<string, OrderItem[]>;
  tables: string[];
}> {
  return apiRequest(
    '/api/pos/orders/transfer',
    {
      method: 'POST',
      body: JSON.stringify({ branchId, fromTable, toTable, createIfMissing, mode }),
    },
    { requireAuth: true }
  );
}

export async function createReceiptApi(
  branchId: BranchId,
  receipt: SaleReceipt
): Promise<{ ok: boolean; persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    '/api/pos/receipts',
    {
      method: 'POST',
      body: JSON.stringify({ branchId, receipt }),
    },
    { requireAuth: true }
  );
}

export async function syncBranchApi(
  branchId: BranchId,
  mode: 'mirror' | 'merge',
  snapshot: {
    tables: string[];
    foods: FoodItem[];
    tableOrders: Record<string, OrderItem[]>;
    receipts: SaleReceipt[];
  }
): Promise<BranchPosSnapshot & { persistence: 'supabase' | 'memory' }> {
  return apiRequest(
    '/api/pos/sync',
    {
      method: 'POST',
      body: JSON.stringify({ branchId, mode, ...snapshot }),
    },
    { requireAuth: true }
  );
}

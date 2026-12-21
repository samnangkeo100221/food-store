import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { syncBranchData } from '@/lib/supabase-server';
import type { FoodItem, OrderItem, SaleReceipt } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  let body: {
    branchId?: unknown;
    mode?: unknown;
    tables?: unknown;
    foods?: unknown;
    tableOrders?: unknown;
    receipts?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const branchId = resolveAuthorizedBranch(auth.user, body.branchId);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិធ្វើសមកាលកម្មសាខានេះទេ' }, { status: 403 });
  }

  const mode: 'mirror' | 'merge' = body.mode === 'mirror' ? 'mirror' : 'merge';

  try {
    const updated = await syncBranchData(branchId, mode, {
      tables: Array.isArray(body.tables) ? (body.tables as string[]) : [],
      foods: Array.isArray(body.foods) ? (body.foods as FoodItem[]) : [],
      tableOrders:
        body.tableOrders && typeof body.tableOrders === 'object'
          ? (body.tableOrders as Record<string, OrderItem[]>)
          : {},
      receipts: Array.isArray(body.receipts) ? (body.receipts as SaleReceipt[]) : [],
    });
    return NextResponse.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ធ្វើសមកាលកម្មទិន្នន័យបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

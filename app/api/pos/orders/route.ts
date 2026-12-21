import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { saveTableOrder } from '@/lib/supabase-server';
import { sanitizeOrderItem } from '@/lib/pos-logic';
import type { OrderItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PUT(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  let body: { branchId?: unknown; tableName?: unknown; items?: unknown };
  try {
    body = (await req.json()) as { branchId?: unknown; tableName?: unknown; items?: unknown };
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const branchId = resolveAuthorizedBranch(auth.user, body.branchId);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិកែប្រែបញ្ជីតុសាខានេះទេ' }, { status: 403 });
  }

  const tableName = typeof body.tableName === 'string' ? body.tableName.trim() : '';
  if (!tableName) {
    return NextResponse.json({ error: 'ត្រូវការឈ្មោះតុ' }, { status: 400 });
  }

  const items: OrderItem[] = Array.isArray(body.items)
    ? body.items
        .map((raw) => sanitizeOrderItem(raw as Partial<OrderItem>))
        .filter((item) => item.itemId && item.name)
    : [];

  try {
    const persistence = await saveTableOrder(branchId, tableName, items);
    return NextResponse.json({ ok: true, persistence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'រក្សាទុកការកម្មង់បរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

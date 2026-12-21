import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { saveReceipt } from '@/lib/supabase-server';
import { calculateOrderTotals, sanitizeOrderItem } from '@/lib/pos-logic';
import type { OrderItem, SaleReceipt } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  let body: { branchId?: unknown; receipt?: Partial<SaleReceipt> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const branchId = resolveAuthorizedBranch(auth.user, body.branchId);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិរក្សាទុកវិក្កយបត្រសាខានេះទេ' }, { status: 403 });
  }

  const r = body.receipt;
  if (!r || !r.id || !r.invoiceNo || !Array.isArray(r.items) || r.items.length === 0) {
    return NextResponse.json({ error: 'ទិន្នន័យវិក្កយបត្រមិនពេញលេញ' }, { status: 400 });
  }

  const items = r.items
    .map((it) => sanitizeOrderItem(it as Partial<OrderItem>))
    .filter((it) => it.itemId && it.name);
  if (items.length === 0) {
    return NextResponse.json({ error: 'វិក្កយបត្រត្រូវមានមុខម្ហូបយ៉ាងតិច ១' }, { status: 400 });
  }

  // Recompute totals server-side so client cannot forge inconsistent totals
  const totals = calculateOrderTotals(items);
  const paymentMethod: 'cash' | 'khqr' | 'card' =
    r.paymentMethod === 'khqr' || r.paymentMethod === 'card' ? r.paymentMethod : 'cash';
  const cashReceived =
    paymentMethod === 'cash'
      ? Math.max(0, Number(r.cashReceived) || totals.totalAmount)
      : totals.totalAmount;

  const cleanReceipt: SaleReceipt = {
    id: String(r.id).trim(),
    invoiceNo: String(r.invoiceNo).trim(),
    timestamp: Number(r.timestamp) || Date.now(),
    tableNo: String(r.tableNo || 'តុ ១').trim(),
    items,
    totalAmount: totals.totalAmount,
    totalCost: totals.totalCost,
    totalProfit: totals.totalProfit,
    cashReceived,
    changeAmount: Math.max(0, cashReceived - totals.totalAmount),
    paymentMethod,
    notes: typeof r.notes === 'string' ? r.notes.trim() : undefined,
    branchId,
  };

  try {
    const persistence = await saveReceipt(branchId, cleanReceipt);
    return NextResponse.json({ ok: true, receipt: cleanReceipt, persistence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'រក្សាទុកវិក្កយបត្របរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

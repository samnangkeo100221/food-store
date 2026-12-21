import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { deleteFoodItem, saveFoodItem } from '@/lib/supabase-server';
import { extractInitialLetter } from '@/lib/data';
import type { FoodItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  let body: { branchId?: unknown; food?: Partial<FoodItem> };
  try {
    body = (await req.json()) as { branchId?: unknown; food?: Partial<FoodItem> };
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const branchId = resolveAuthorizedBranch(auth.user, body.branchId);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិកែប្រែទិន្នន័យសាខានេះទេ' }, { status: 403 });
  }

  const f = body.food;
  if (!f || !f.id || !f.name || !String(f.name).trim()) {
    return NextResponse.json({ error: 'ទិន្នន័យមុខម្ហូបមិនពេញលេញ' }, { status: 400 });
  }

  const name = String(f.name).trim();
  const cleanFood: FoodItem = {
    id: String(f.id).trim(),
    name,
    category: String(f.category || 'បាយ និង ឆា').trim(),
    initialLetter: String(f.initialLetter || extractInitialLetter(name)).trim(),
    image: typeof f.image === 'string' ? f.image : '',
    costPrice: Math.max(0, Number(f.costPrice) || 0),
    sellingPrice: Math.max(0, Number(f.sellingPrice) || 0),
    available: f.available !== false,
    createdAt: Number(f.createdAt) || Date.now(),
    updatedAt: Date.now(),
    branchId,
  };

  try {
    const persistence = await saveFoodItem(branchId, cleanFood);
    return NextResponse.json({ ok: true, food: cleanFood, persistence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'រក្សាទុកមុខម្ហូបបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  const requestedBranch = req.nextUrl.searchParams.get('branch');
  const foodId = req.nextUrl.searchParams.get('id') || '';
  const branchId = resolveAuthorizedBranch(auth.user, requestedBranch);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិលុបទិន្នន័យសាខានេះទេ' }, { status: 403 });
  }
  if (!foodId.trim()) {
    return NextResponse.json({ error: 'ត្រូវការលេខសម្គាល់មុខម្ហូប' }, { status: 400 });
  }

  try {
    const persistence = await deleteFoodItem(branchId, foodId.trim());
    return NextResponse.json({ ok: true, persistence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'លុបមុខម្ហូបបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { deleteTable, saveTable } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  let body: { branchId?: unknown; name?: unknown; sortOrder?: unknown };
  try {
    body = (await req.json()) as { branchId?: unknown; name?: unknown; sortOrder?: unknown };
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const branchId = resolveAuthorizedBranch(auth.user, body.branchId);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិកែប្រែតុសាខានេះទេ' }, { status: 403 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'សូមបញ្ចូលឈ្មោះតុ' }, { status: 400 });
  }

  try {
    const persistence = await saveTable(
      branchId,
      name.slice(0, 40),
      typeof body.sortOrder === 'number' ? body.sortOrder : undefined
    );
    return NextResponse.json({ ok: true, persistence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'បន្ថែមតុបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  const requestedBranch = req.nextUrl.searchParams.get('branch');
  const name = req.nextUrl.searchParams.get('name') || '';
  const branchId = resolveAuthorizedBranch(auth.user, requestedBranch);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិលុបតុសាខានេះទេ' }, { status: 403 });
  }
  if (!name.trim()) {
    return NextResponse.json({ error: 'ត្រូវការឈ្មោះតុ' }, { status: 400 });
  }

  try {
    const persistence = await deleteTable(branchId, name.trim());
    return NextResponse.json({ ok: true, persistence });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'លុបតុបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

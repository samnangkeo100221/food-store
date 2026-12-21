import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { transferTableOrder } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  let body: {
    branchId?: unknown;
    fromTable?: unknown;
    toTable?: unknown;
    createIfMissing?: unknown;
    mode?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const branchId = resolveAuthorizedBranch(auth.user, body.branchId);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិផ្ទេរតុសាខានេះទេ' }, { status: 403 });
  }

  const fromTable = typeof body.fromTable === 'string' ? body.fromTable.trim() : '';
  const toTable = typeof body.toTable === 'string' ? body.toTable.trim() : '';
  const mode: 'transfer' | 'merge' = body.mode === 'transfer' ? 'transfer' : 'merge';
  if (!fromTable || !toTable || fromTable === toTable) {
    return NextResponse.json({ error: 'សូមជ្រើសរើសតុគោលដៅផ្សេងពីតុបច្ចុប្បន្ន' }, { status: 400 });
  }

  try {
    const result = await transferTableOrder(
      branchId,
      fromTable,
      toTable.slice(0, 40),
      body.createIfMissing !== false,
      mode
    );
    return NextResponse.json({ ok: true, mode, ...result });
  } catch (err) {
    const e = err as Error & { status?: number };
    const message = e instanceof Error ? e.message : 'ផ្ទេរ ឬផ្គួបតុបរាជ័យ';
    return NextResponse.json({ error: message }, { status: e.status === 409 ? 409 : 500 });
  }
}

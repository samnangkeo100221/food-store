import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, resolveAuthorizedBranch } from '@/lib/auth-server';
import { getBranchPosState } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }

  const requestedBranch = req.nextUrl.searchParams.get('branch');
  const branchId = resolveAuthorizedBranch(auth.user, requestedBranch);
  if (!branchId) {
    return NextResponse.json({ error: 'អ្នកមិនមានសិទ្ធិមើលទិន្នន័យសាខានេះទេ' }, { status: 403 });
  }

  try {
    const state = await getBranchPosState(branchId);
    return NextResponse.json(state);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'មិនអាចទាញទិន្នន័យសាខាបានទេ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

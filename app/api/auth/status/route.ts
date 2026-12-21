import { NextResponse } from 'next/server';
import { loadAllAccounts, toPublicBranchList } from '@/lib/auth-server';
import { diagnoseSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [diag, { accounts }] = await Promise.all([diagnoseSupabase(), loadAllAccounts()]);
  const persistence: 'supabase' | 'memory' =
    diag.configured && !diag.schemaMissing && !diag.permissionDenied && !diag.keyIssue
      ? 'supabase'
      : 'memory';

  return NextResponse.json({
    ownerLinked: Boolean(accounts.owner?.owner_email && accounts.owner?.password_hash),
    persistence,
    branches: toPublicBranchList(accounts),
    schemaMissing: diag.schemaMissing,
    permissionDenied: diag.permissionDenied,
    keyIssue: diag.keyIssue,
  });
}

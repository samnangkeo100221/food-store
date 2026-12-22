import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient, isPermissionDeniedError } from '@/lib/supabase-server';
import { requireRequestAuth, resolveAuthorizedBranch } from '@/lib/auth-server';
import { sanitizeNumber, sanitizeTableName } from '@/lib/pos-validation';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireRequestAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ configured: false, error: 'Supabase not configured.' }, { status: 503 });
  }
  try {
    const body = await req.json();
    const branchId = resolveAuthorizedBranch(auth, body?.branchId);
    if (!branchId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const tableName = sanitizeTableName(body?.name);
    if (!tableName) {
      return NextResponse.json({ error: 'Invalid table name.' }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from('pos_tables')
      .select('sort_order')
      .eq('branch_id', branchId)
      .order('sort_order', { ascending: false })
      .limit(1);

    const fallbackOrder = (existing && existing[0] ? Number(existing[0].sort_order) + 1 : 0) || 0;
    const sortOrder =
      body?.sortOrder !== undefined ? Math.round(sanitizeNumber(body.sortOrder, 0, 10_000)) : fallbackOrder;

    const { error } = await supabase
      .from('pos_tables')
      .upsert(
        { branch_id: branchId, name: tableName, sort_order: sortOrder },
        { onConflict: 'branch_id,name' }
      );

    if (error) {
      if (isPermissionDeniedError(error)) {
        return NextResponse.json(
          {
            code: 'auth_error',
            error: 'Supabase denied permission on pos_tables (check SUPABASE_SERVICE_ROLE_KEY and GRANTs).',
          },
          { status: 403 }
        );
      }
      console.error('Supabase POST /tables error:', error.message);
      return NextResponse.json({ error: 'Failed to save table.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, name: tableName, branchId });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRequestAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ configured: false, error: 'Supabase not configured.' }, { status: 503 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const branchId = resolveAuthorizedBranch(auth, searchParams.get('branch'));
    if (!branchId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const tableName = sanitizeTableName(searchParams.get('name'));
    if (!tableName) {
      return NextResponse.json({ error: 'Missing table name.' }, { status: 400 });
    }

    const [tblDel, ordDel] = await Promise.all([
      supabase.from('pos_tables').delete().eq('branch_id', branchId).eq('name', tableName),
      supabase
        .from('pos_table_orders')
        .delete()
        .eq('branch_id', branchId)
        .eq('table_name', tableName),
    ]);

    if (tblDel.error || ordDel.error) {
      const errObj = tblDel.error || ordDel.error;
      if (isPermissionDeniedError(errObj)) {
        return NextResponse.json(
          {
            code: 'auth_error',
            error: 'Supabase denied permission on pos_tables (check SUPABASE_SERVICE_ROLE_KEY and GRANTs).',
          },
          { status: 403 }
        );
      }
      console.error('Supabase DELETE /tables error:', errObj?.message);
      return NextResponse.json({ error: 'Failed to delete table.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, name: tableName, branchId });
  } catch {
    return NextResponse.json({ error: 'Failed to delete table.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRequestAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ configured: false, error: 'Supabase not configured.' }, { status: 503 });
  }
  try {
    const body = await req.json();
    const branchId = resolveAuthorizedBranch(auth, body?.branchId);
    if (!branchId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const oldName = sanitizeTableName(body?.oldName);
    const newName = sanitizeTableName(body?.newName);
    if (!oldName || !newName) {
      return NextResponse.json({ error: 'Invalid table name.' }, { status: 400 });
    }
    if (oldName === newName) {
      return NextResponse.json({ ok: true, oldName, newName, branchId });
    }

    const { data: duplicateRows, error: dupErr } = await supabase
      .from('pos_tables')
      .select('name')
      .eq('branch_id', branchId)
      .eq('name', newName)
      .limit(1);

    if (dupErr) {
      if (isPermissionDeniedError(dupErr)) {
        return NextResponse.json(
          {
            code: 'auth_error',
            error: 'Supabase denied permission on pos_tables (check SUPABASE_SERVICE_ROLE_KEY and GRANTs).',
          },
          { status: 403 }
        );
      }
      console.error('Supabase PATCH /tables duplicate check error:', dupErr.message);
      return NextResponse.json({ error: 'Failed to check table name.' }, { status: 500 });
    }
    if (duplicateRows && duplicateRows.length > 0) {
      return NextResponse.json({ error: 'Table name already exists.' }, { status: 409 });
    }

    const { data: existingOld } = await supabase
      .from('pos_tables')
      .select('name, sort_order')
      .eq('branch_id', branchId)
      .eq('name', oldName)
      .limit(1);

    if (existingOld && existingOld.length > 0) {
      const { error: updateErr } = await supabase
        .from('pos_tables')
        .update({ name: newName })
        .eq('branch_id', branchId)
        .eq('name', oldName);
      if (updateErr) {
        if (isPermissionDeniedError(updateErr)) {
          return NextResponse.json(
            {
              code: 'auth_error',
              error: 'Supabase denied permission on pos_tables (check SUPABASE_SERVICE_ROLE_KEY and GRANTs).',
            },
            { status: 403 }
          );
        }
        console.error('Supabase PATCH /tables update error:', updateErr.message);
        return NextResponse.json({ error: 'Failed to rename table.' }, { status: 500 });
      }
    } else {
      const { data: lastRow } = await supabase
        .from('pos_tables')
        .select('sort_order')
        .eq('branch_id', branchId)
        .order('sort_order', { ascending: false })
        .limit(1);
      const nextSort = lastRow && lastRow[0] ? Number(lastRow[0].sort_order) + 1 : 0;
      const { error: insertErr } = await supabase
        .from('pos_tables')
        .upsert(
          { branch_id: branchId, name: newName, sort_order: nextSort },
          { onConflict: 'branch_id,name' }
        );
      if (insertErr) {
        if (isPermissionDeniedError(insertErr)) {
          return NextResponse.json(
            {
              code: 'auth_error',
              error: 'Supabase denied permission on pos_tables (check SUPABASE_SERVICE_ROLE_KEY and GRANTs).',
            },
            { status: 403 }
          );
        }
        console.error('Supabase PATCH /tables upsert error:', insertErr.message);
        return NextResponse.json({ error: 'Failed to rename table.' }, { status: 500 });
      }
    }

    // Move any active table order to the new table name without touching historical receipts
    const { data: targetOrderRows } = await supabase
      .from('pos_table_orders')
      .select('table_name')
      .eq('branch_id', branchId)
      .eq('table_name', newName)
      .limit(1);

    if (!targetOrderRows || targetOrderRows.length === 0) {
      const { error: orderUpdateErr } = await supabase
        .from('pos_table_orders')
        .update({ table_name: newName })
        .eq('branch_id', branchId)
        .eq('table_name', oldName);
      if (orderUpdateErr) {
        if (isPermissionDeniedError(orderUpdateErr)) {
          return NextResponse.json(
            {
              code: 'auth_error',
              error: 'Supabase denied permission on pos_table_orders (check SUPABASE_SERVICE_ROLE_KEY and GRANTs).',
            },
            { status: 403 }
          );
        }
        console.error('Supabase PATCH /tables order update error:', orderUpdateErr.message);
        return NextResponse.json({ error: 'Failed to rename table order.' }, { status: 500 });
      }
    }

    return NextResponse.json({ ok: true, oldName, newName, branchId });
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}


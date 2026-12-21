import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/auth-server';
import { diagnoseSupabase, getBranchPosState } from '@/lib/supabase-server';
import { isSameLocalDay } from '@/lib/pos-logic';
import type { BranchId, BranchOverviewSummary, OwnerOverviewPayload } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'សូមចូលគណនីជាមុនសិន' }, { status: 401 });
  }
  if (auth.user.role !== 'owner') {
    return NextResponse.json(
      { error: 'ទំព័រសរុបម្ចាស់ហាងអាចមើលបានតែម្ចាស់ប៉ុណ្ណោះ' },
      { status: 403 }
    );
  }

  try {
    const now = Date.now();
    const [diag, state2, state3] = await Promise.all([
      diagnoseSupabase(),
      getBranchPosState('shop2'),
      getBranchPosState('shop3'),
    ]);

    const buildSummary = (
      branchId: BranchId,
      state: typeof state2
    ): BranchOverviewSummary => {
      const displayName = auth.accounts[branchId]?.display_name || branchId;
      const occupiedTablesCount = Object.values(state.tableOrders).filter(
        (items) => Array.isArray(items) && items.length > 0
      ).length;

      let todayRevenue = 0;
      let todayProfit = 0;
      let todayOrdersCount = 0;
      let totalRevenue = 0;
      let totalProfit = 0;

      for (const r of state.receipts) {
        totalRevenue += Number(r.totalAmount) || 0;
        totalProfit += Number(r.totalProfit) || 0;
        if (isSameLocalDay(r.timestamp, now)) {
          todayRevenue += Number(r.totalAmount) || 0;
          todayProfit += Number(r.totalProfit) || 0;
          todayOrdersCount += 1;
        }
      }

      const recentReceipts = [...state.receipts]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 8)
        .map((r) => ({ ...r, branchId, branchName: displayName }));

      return {
        branchId,
        displayName,
        tablesCount: state.tables.length,
        occupiedTablesCount,
        foodsCount: state.foods.length,
        todayRevenue,
        todayProfit,
        todayOrdersCount,
        totalRevenue,
        totalProfit,
        totalOrdersCount: state.receipts.length,
        recentReceipts,
      };
    };

    const s2 = buildSummary('shop2', state2);
    const s3 = buildSummary('shop3', state3);
    const combinedRecent = [...s2.recentReceipts, ...s3.recentReceipts]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 12);

    const payload: OwnerOverviewPayload = {
      branches: [s2, s3],
      combined: {
        todayRevenue: s2.todayRevenue + s3.todayRevenue,
        todayProfit: s2.todayProfit + s3.todayProfit,
        todayOrdersCount: s2.todayOrdersCount + s3.todayOrdersCount,
        totalRevenue: s2.totalRevenue + s3.totalRevenue,
        totalProfit: s2.totalProfit + s3.totalProfit,
        totalOrdersCount: s2.totalOrdersCount + s3.totalOrdersCount,
        occupiedTablesCount: s2.occupiedTablesCount + s3.occupiedTablesCount,
        tablesCount: s2.tablesCount + s3.tablesCount,
        foodsCount: s2.foodsCount + s3.foodsCount,
      },
      recentReceipts: combinedRecent,
      persistence:
        diag.configured && !diag.schemaMissing && !diag.permissionDenied && !diag.keyIssue
          ? 'supabase'
          : 'memory',
      schemaMissing: diag.schemaMissing,
      permissionDenied: diag.permissionDenied,
      keyIssue: diag.keyIssue,
      syncedAt: now,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ទាញទិន្នន័យសរុបបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

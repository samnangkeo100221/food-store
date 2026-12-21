import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateRequest,
  createSessionToken,
  toPublicAccount,
  toPublicBranchList,
  toSessionUser,
  updateAccountRecord,
} from '@/lib/auth-server';
import type { AccountId } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'មិនមានសិទ្ធិចូលប្រើទេ សូមចូលគណនីជាមុន' }, { status: 401 });
  }

  const list =
    auth.user.role === 'owner'
      ? [
          toPublicAccount(auth.accounts.owner),
          toPublicAccount(auth.accounts.shop2),
          toPublicAccount(auth.accounts.shop3),
        ]
      : [toPublicAccount(auth.accounts[auth.user.id])];

  return NextResponse.json({
    user: auth.user,
    accounts: list,
    branches: toPublicBranchList(auth.accounts),
    persistence: auth.persistence,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth) {
    return NextResponse.json({ error: 'មិនមានសិទ្ធិចូលប្រើទេ សូមចូលគណនីជាមុន' }, { status: 401 });
  }
  if (auth.user.role !== 'owner') {
    return NextResponse.json(
      { error: 'មានតែម្ចាស់ហាងប៉ុណ្ណោះដែលអាចកែប្រែព័ត៌មានគណនីបាន' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const id = body.id;
  if (id !== 'owner' && id !== 'shop2' && id !== 'shop3') {
    return NextResponse.json({ error: 'លេខសម្គាល់គណនីមិនត្រឹមត្រូវទេ' }, { status: 400 });
  }

  try {
    const { updated, accounts } = await updateAccountRecord({
      id: id as AccountId,
      displayName: typeof body.displayName === 'string' ? body.displayName : undefined,
      username: typeof body.username === 'string' ? body.username : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
      newPassword: typeof body.newPassword === 'string' ? body.newPassword : undefined,
    });

    const response: Record<string, unknown> = {
      account: toPublicAccount(updated),
      accounts: [
        toPublicAccount(accounts.owner),
        toPublicAccount(accounts.shop2),
        toPublicAccount(accounts.shop3),
      ],
      branches: toPublicBranchList(accounts),
    };

    // Refresh owner's session token so editing own credentials won't log them out
    if (id === auth.user.id) {
      const refreshedUser = toSessionUser(updated);
      response.user = refreshedUser;
      response.token = createSessionToken(refreshedUser);
    }

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'កែប្រែគណនីបរាជ័យ';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

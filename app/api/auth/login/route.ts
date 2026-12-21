import { NextRequest, NextResponse } from 'next/server';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  createSessionToken,
  getClientIdentifier,
  loadAllAccounts,
  recordFailedLogin,
  toPublicBranchList,
  toSessionUser,
  verifyPassword,
} from '@/lib/auth-server';
import { isValidBranchId } from '@/lib/pos-logic';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const clientKey = getClientIdentifier(req);
  const limit = checkLoginRateLimit(clientKey);
  if (!limit.allowed) {
    const mins = Math.ceil(limit.retryAfterSeconds / 60);
    return NextResponse.json(
      { error: `អ្នកបានវាយខុសច្រើនដងពេក។ សូមរង់ចាំ ${mins} នាទីសិន រួចសាកល្បងម្តងទៀត។` },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    return NextResponse.json({ error: 'សូមបញ្ចូលលេខសម្ងាត់' }, { status: 400 });
  }

  const { accounts, persistence } = await loadAllAccounts();
  let matched = null;

  if (body.loginType === 'owner') {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const expectedEmail = (accounts.owner.owner_email || '').trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'សូមបញ្ចូល Gmail ម្ចាស់ហាង' }, { status: 400 });
    }
    if (email === expectedEmail && verifyPassword(password, accounts.owner.password_hash)) {
      matched = accounts.owner;
    }
  } else if (body.branchId !== undefined) {
    if (!isValidBranchId(body.branchId)) {
      return NextResponse.json({ error: 'សាខាហាងមិនត្រឹមត្រូវទេ' }, { status: 400 });
    }
    const candidate = accounts[body.branchId];
    if (candidate && verifyPassword(password, candidate.password_hash)) {
      matched = candidate;
    }
  } else if (typeof body.username === 'string' && body.username.trim()) {
    const username = body.username.trim().toLowerCase();
    const candidate = Object.values(accounts).find(
      (acc) =>
        acc.username.toLowerCase() === username ||
        (acc.id === 'owner' && (acc.owner_email || '').toLowerCase() === username)
    );
    if (candidate && verifyPassword(password, candidate.password_hash)) {
      matched = candidate;
    }
  } else {
    return NextResponse.json({ error: 'សូមជ្រើសរើសគណនីដែលត្រូវចូល' }, { status: 400 });
  }

  if (!matched) {
    recordFailedLogin(clientKey);
    return NextResponse.json(
      { error: 'ព័ត៌មានចូលគណនី ឬលេខសម្ងាត់មិនត្រឹមត្រូវទេ' },
      { status: 401 }
    );
  }

  clearFailedLogins(clientKey);
  const user = toSessionUser(matched);
  const token = createSessionToken(user);

  return NextResponse.json({
    token,
    user,
    branches: toPublicBranchList(accounts),
    persistence,
  });
}

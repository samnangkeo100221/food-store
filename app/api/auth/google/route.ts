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
} from '@/lib/auth-server';
import { verifyFirebaseIdToken } from '@/lib/firebase-verify';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const clientKey = getClientIdentifier(req);
  const limit = checkLoginRateLimit(clientKey);
  if (!limit.allowed) {
    const mins = Math.ceil(limit.retryAfterSeconds / 60);
    return NextResponse.json(
      { error: `អ្នកបានព្យាយាមច្រើនដងពេក។ សូមរង់ចាំ ${mins} នាទីសិន។` },
      { status: 429 }
    );
  }

  let body: { idToken?: unknown };
  try {
    body = (await req.json()) as { idToken?: unknown };
  } catch {
    return NextResponse.json({ error: 'ទម្រង់ទិន្នន័យមិនត្រឹមត្រូវ' }, { status: 400 });
  }

  const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
  if (!idToken) {
    return NextResponse.json({ error: 'ត្រូវការ Firebase ID Token' }, { status: 400 });
  }

  try {
    const verified = await verifyFirebaseIdToken(idToken);
    const { accounts, persistence } = await loadAllAccounts();
    const ownerEmail = (accounts.owner.owner_email || '').trim().toLowerCase();

    if (!ownerEmail || verified.email !== ownerEmail) {
      recordFailedLogin(clientKey);
      return NextResponse.json(
        { error: 'Gmail នេះមិនត្រូវគ្នានឹង Gmail ម្ចាស់ហាងដែលបានអនុញ្ញាតទេ' },
        { status: 403 }
      );
    }

    clearFailedLogins(clientKey);
    const user = toSessionUser(accounts.owner);
    const token = createSessionToken(user);

    return NextResponse.json({
      token,
      user,
      branches: toPublicBranchList(accounts),
      persistence,
    });
  } catch (err) {
    recordFailedLogin(clientKey);
    const message = err instanceof Error ? err.message : 'ផ្ទៀងផ្ទាត់ Google បរាជ័យ';
    return NextResponse.json({ error: message }, { status: 401 });
  }
}

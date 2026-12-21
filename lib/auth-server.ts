import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import type { AccountId, BranchId } from './types';
import type { PublicAccountRecord, PublicBranchInfo, SessionUser } from './auth-types';
import {
  fetchSupabaseAccounts,
  isSupabaseConfigured,
  upsertSupabaseAccount,
  type DbAccountRow,
} from './supabase-server';
import { isValidBranchId } from './pos-logic';

// Server-side-only password hashing (scrypt + random salt + timingSafeEqual)
const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

// Signing secret in process.env or stable ephemeral random key per server process
const sessionSecretKey = '__chakMeySessionSecret__';
function getSessionSecret(): Buffer {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  const g = globalThis as unknown as Record<string, Buffer | undefined>;
  if (!g[sessionSecretKey]) {
    g[sessionSecretKey] = crypto.randomBytes(32);
  }
  return g[sessionSecretKey]!;
}

// Server-side-only default credentials (hashed immediately, never exposed to client)
const DEFAULT_OWNER_EMAIL = (process.env.OWNER_EMAIL || 'samnangkeo100221@gmail.com')
  .trim()
  .toLowerCase();

const accountsStoreKey = '__chakMeyAccountsStore__';

function createDefaultAccounts(): Record<AccountId, DbAccountRow> {
  const now = new Date().toISOString();
  return {
    owner: {
      id: 'owner',
      role: 'owner',
      branch_id: null,
      display_name: 'ម្ចាស់ហាង',
      username: 'owner',
      owner_email: DEFAULT_OWNER_EMAIL,
      password_hash: hashPassword('5432426kEO*'),
      session_version: 1,
      updated_at: now,
    },
    shop2: {
      id: 'shop2',
      role: 'shop',
      branch_id: 'shop2',
      display_name: 'ហាងទី២',
      username: 'shop2',
      owner_email: null,
      password_hash: hashPassword('2468'),
      session_version: 1,
      updated_at: now,
    },
    shop3: {
      id: 'shop3',
      role: 'shop',
      branch_id: 'shop3',
      display_name: 'ហាងទី៣',
      username: 'shop3',
      owner_email: null,
      password_hash: hashPassword('1357'),
      session_version: 1,
      updated_at: now,
    },
  };
}

function getMemoryAccounts(): Record<AccountId, DbAccountRow> {
  const g = globalThis as unknown as Record<string, Record<AccountId, DbAccountRow> | undefined>;
  if (!g[accountsStoreKey]) {
    g[accountsStoreKey] = createDefaultAccounts();
  }
  return g[accountsStoreKey]!;
}

// Rate limiter: max 8 failed login attempts within 10 minutes
const MAX_FAILED_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;
const rateLimitKey = '__chakMeyLoginRateLimit__';

function getRateLimitMap(): Map<string, number[]> {
  const g = globalThis as unknown as Record<string, Map<string, number[]> | undefined>;
  if (!g[rateLimitKey]) {
    g[rateLimitKey] = new Map<string, number[]>();
  }
  return g[rateLimitKey]!;
}

export function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const realIp = req.headers.get('x-real-ip') || '';
  const ip = forwarded.split(',')[0]?.trim() || realIp.trim() || 'local';
  return ip.slice(0, 80);
}

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const map = getRateLimitMap();
  const now = Date.now();
  const recent = (map.get(key) || []).filter((ts) => now - ts < WINDOW_MS);
  map.set(key, recent);
  if (recent.length >= MAX_FAILED_ATTEMPTS) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string): void {
  const map = getRateLimitMap();
  const now = Date.now();
  const recent = (map.get(key) || []).filter((ts) => now - ts < WINDOW_MS);
  recent.push(now);
  map.set(key, recent);
}

export function clearFailedLogins(key: string): void {
  getRateLimitMap().delete(key);
}

export async function loadAllAccounts(): Promise<{
  accounts: Record<AccountId, DbAccountRow>;
  persistence: 'supabase' | 'memory';
}> {
  const defaults = getMemoryAccounts();
  if (!isSupabaseConfigured()) {
    return { accounts: { ...defaults }, persistence: 'memory' };
  }
  const rows = await fetchSupabaseAccounts();
  if (!rows) {
    return { accounts: { ...defaults }, persistence: 'memory' };
  }

  const merged: Record<AccountId, DbAccountRow> = {
    owner: { ...defaults.owner },
    shop2: { ...defaults.shop2 },
    shop3: { ...defaults.shop3 },
  };

  for (const row of rows) {
    if (row.id === 'owner' || row.id === 'shop2' || row.id === 'shop3') {
      merged[row.id] = {
        ...merged[row.id],
        ...row,
        // Use server default scrypt hash fallback if DB row has no password_hash yet
        password_hash: row.password_hash || merged[row.id].password_hash,
        owner_email:
          row.id === 'owner'
            ? (row.owner_email || merged.owner.owner_email || DEFAULT_OWNER_EMAIL)
                .trim()
                .toLowerCase()
            : null,
      };
    }
  }
  return { accounts: merged, persistence: 'supabase' };
}

export function toPublicBranchList(accounts: Record<AccountId, DbAccountRow>): PublicBranchInfo[] {
  return [
    { id: 'shop2', displayName: accounts.shop2.display_name || 'ហាងទី២' },
    { id: 'shop3', displayName: accounts.shop3.display_name || 'ហាងទី៣' },
  ];
}

export function toPublicAccount(row: DbAccountRow): PublicAccountRecord {
  return {
    id: row.id,
    role: row.role,
    branchId: row.branch_id,
    displayName: row.display_name,
    username: row.username,
    ownerEmail: row.owner_email || null,
    hasPassword: Boolean(row.password_hash),
    sessionVersion: Number(row.session_version) || 1,
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

export function toSessionUser(row: DbAccountRow): SessionUser {
  return {
    id: row.id,
    role: row.role,
    branchId: row.branch_id,
    displayName: row.display_name,
    username: row.username,
    ownerEmail: row.owner_email || null,
    sessionVersion: Number(row.session_version) || 1,
  };
}

export async function updateAccountRecord(params: {
  id: AccountId;
  displayName?: string;
  username?: string;
  email?: string;
  newPassword?: string;
}): Promise<{
  updated: DbAccountRow;
  accounts: Record<AccountId, DbAccountRow>;
  persistence: 'supabase' | 'memory';
}> {
  const { accounts, persistence } = await loadAllAccounts();
  const target = accounts[params.id];
  if (!target) {
    throw new Error('រកមិនឃើញគណនីនេះទេ');
  }

  const nextDisplayName =
    typeof params.displayName === 'string' && params.displayName.trim()
      ? params.displayName.trim().slice(0, 60)
      : target.display_name;

  let nextUsername = target.username;
  if (typeof params.username === 'string' && params.username.trim()) {
    const candidate = params.username.trim().toLowerCase().slice(0, 40);
    const conflict = (Object.values(accounts) as DbAccountRow[]).find(
      (acc) => acc.id !== target.id && acc.username.toLowerCase() === candidate
    );
    if (conflict) {
      throw new Error('Username នេះត្រូវបានប្រើប្រាស់រួចហើយ');
    }
    nextUsername = candidate;
  }

  let nextEmail = target.owner_email;
  if (target.id === 'owner' && typeof params.email === 'string' && params.email.trim()) {
    const emailCandidate = params.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCandidate)) {
      throw new Error('ទម្រង់ Gmail មិនត្រឹមត្រូវទេ');
    }
    nextEmail = emailCandidate;
  }

  let nextPasswordHash = target.password_hash;
  let nextSessionVersion = Number(target.session_version) || 1;
  const securityChanged =
    (typeof params.newPassword === 'string' && params.newPassword.length > 0) ||
    nextEmail !== target.owner_email;

  if (typeof params.newPassword === 'string' && params.newPassword.length > 0) {
    const minLen = target.id === 'owner' ? 6 : 4;
    if (params.newPassword.length < minLen) {
      throw new Error(
        target.id === 'owner'
          ? 'លេខសម្ងាត់ម្ចាស់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ'
          : 'លេខកូដ PIN ហាងត្រូវមានយ៉ាងតិច ៤ ខ្ទង់'
      );
    }
    nextPasswordHash = hashPassword(params.newPassword);
  }

  if (securityChanged || nextUsername !== target.username) {
    nextSessionVersion += 1;
  }

  const updated: DbAccountRow = {
    ...target,
    display_name: nextDisplayName,
    username: nextUsername,
    owner_email: nextEmail,
    password_hash: nextPasswordHash,
    session_version: nextSessionVersion,
    updated_at: new Date().toISOString(),
  };

  // Persist to memory cache immediately
  getMemoryAccounts()[params.id] = updated;
  accounts[params.id] = updated;

  if (persistence === 'supabase') {
    await upsertSupabaseAccount(updated);
  }

  return { updated, accounts, persistence };
}

// --- HMAC-SHA256 Bearer Session Tokens (7 days) ---
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

interface TokenPayload {
  sub: AccountId;
  role: 'owner' | 'shop';
  branchId: BranchId | null;
  ver: number;
  iat: number;
  exp: number;
}

export function createSessionToken(user: SessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    role: user.role,
    branchId: user.branchId,
    ver: user.sessionVersion,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= now) return null;
    if (payload.sub !== 'owner' && payload.sub !== 'shop2' && payload.sub !== 'shop3') return null;
    return payload;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function authenticateRequest(req: NextRequest): Promise<{
  user: SessionUser;
  accounts: Record<AccountId, DbAccountRow>;
  persistence: 'supabase' | 'memory';
} | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const { accounts, persistence } = await loadAllAccounts();
  const account = accounts[payload.sub];
  if (!account) return null;
  if ((Number(account.session_version) || 1) !== payload.ver) {
    return null;
  }
  return {
    user: toSessionUser(account),
    accounts,
    persistence,
  };
}

/**
 * Resolves the authorized branch for a POS request.
 * - Shop accounts can ONLY access their own assigned branch.
 * - Owner account can access any valid branch (`shop2` | `shop3`).
 */
export function resolveAuthorizedBranch(
  user: SessionUser,
  requestedBranch: unknown
): BranchId | null {
  if (user.role === 'shop') {
    if (!user.branchId || !isValidBranchId(user.branchId)) return null;
    if (requestedBranch !== undefined && requestedBranch !== null && requestedBranch !== '') {
      if (requestedBranch !== user.branchId) return null;
    }
    return user.branchId;
  }
  // Owner can access shop2 or shop3
  if (isValidBranchId(requestedBranch)) return requestedBranch;
  return null;
}

import type { AccountId, AccountRole, BranchId } from './types';

export interface PublicBranchInfo {
  id: BranchId;
  displayName: string;
}

export interface SessionUser {
  id: AccountId;
  role: AccountRole;
  branchId: BranchId | null;
  displayName: string;
  username: string;
  ownerEmail?: string | null;
  sessionVersion: number;
}

export interface PublicAccountRecord {
  id: AccountId;
  role: AccountRole;
  branchId: BranchId | null;
  displayName: string;
  username: string;
  ownerEmail: string | null;
  hasPassword: boolean;
  sessionVersion: number;
  updatedAt: string;
}

export interface AuthStatusResponse {
  ownerLinked: boolean;
  persistence: 'supabase' | 'memory';
  branches: PublicBranchInfo[];
  schemaMissing: boolean;
  permissionDenied: boolean;
  keyIssue: 'anon' | 'invalid' | null;
}

export interface LoginResponse {
  token: string;
  user: SessionUser;
  branches: PublicBranchInfo[];
  persistence: 'supabase' | 'memory';
}

export type LoginRequestPayload =
  | { loginType: 'owner'; email: string; password: string }
  | { branchId: BranchId; password: string }
  | { username: string; password: string };

export interface UpdateAccountPayload {
  id: AccountId;
  displayName?: string;
  username?: string;
  email?: string;
  newPassword?: string;
}

export interface UpdateAccountResponse {
  account: PublicAccountRecord;
  accounts: PublicAccountRecord[];
  branches: PublicBranchInfo[];
  token?: string;
  user?: SessionUser;
}

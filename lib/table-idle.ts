import type { OrderItem, SaleReceipt } from './types';

export type VacantIdleLevel = 'fresh' | 'waiting' | 'long';

export const VACANT_WAITING_MINUTES = 15;
export const VACANT_LONG_MINUTES = 45;

export interface VacantLevelMeta {
  level: VacantIdleLevel;
  minutes: number;
  durationLabel: string;
  shortLabel: string;
  descriptionKh: string;
}

/**
 * Classifies how long a vacant table has been idle.
 * - fresh: < 15 minutes (green / ready)
 * - waiting: 15 - 44 minutes (sky blue / check table arrangement)
 * - long: >= 45 minutes (rose red / vacant too long, prioritize seating/reset)
 */
export function getVacantIdleLevel(elapsedMs: number): VacantIdleLevel {
  const mins = Math.max(0, Math.floor(elapsedMs / 60_000));
  if (mins >= VACANT_LONG_MINUTES) return 'long';
  if (mins >= VACANT_WAITING_MINUTES) return 'waiting';
  return 'fresh';
}

/**
 * Formats an idle duration in concise Khmer text for compact table cards.
 */
export function formatIdleDurationKh(elapsedMs: number): string {
  const totalMinutes = Math.max(0, Math.floor(elapsedMs / 60_000));
  if (totalMinutes < 1) return 'ទើបទំនេរ';
  if (totalMinutes < 60) return `${totalMinutes} នាទី`;
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days} ថ្ងៃ ${remHours} ម៉.` : `${days} ថ្ងៃ`;
  }
  return remMinutes > 0 ? `${hours} ម៉. ${remMinutes} ន.` : `${hours} ម៉ោង`;
}

export function getVacantLevelMeta(vacantSinceTs: number | undefined, nowTs: number): VacantLevelMeta {
  const safeSince = typeof vacantSinceTs === 'number' && Number.isFinite(vacantSinceTs) ? vacantSinceTs : nowTs;
  const elapsedMs = Math.max(0, nowTs - safeSince);
  const minutes = Math.floor(elapsedMs / 60_000);
  const level = getVacantIdleLevel(elapsedMs);
  const durationLabel = formatIdleDurationKh(elapsedMs);

  if (level === 'long') {
    return {
      level,
      minutes,
      durationLabel,
      shortLabel: `ទំនេរយូរ · ${durationLabel}`,
      descriptionKh: `ទំនេរយូរពេក (${durationLabel}) — គួរពិនិត្យរៀបចំតុ ឬទទួលភ្ញៀវ`,
    };
  }
  if (level === 'waiting') {
    return {
      level,
      minutes,
      durationLabel,
      shortLabel: `ទំនេរ · ${durationLabel}`,
      descriptionKh: `ទំនេរ ${durationLabel} — រៀបចំរួចរាល់សម្រាប់ភ្ញៀវ`,
    };
  }
  return {
    level,
    minutes,
    durationLabel,
    shortLabel: minutes < 1 ? 'ទំនេរ' : `ទំនេរ · ${durationLabel}`,
    descriptionKh: `ទំនេរ (${durationLabel}) — រួចរាល់ទទួលភ្ញៀវ`,
  };
}

/**
 * Pure reconciler keeping vacant-since timestamps in sync with tablesList and active orders.
 * - Occupied tables are removed from vacantSince.
 * - Deleted tables are removed from vacantSince.
 * - Newly vacant tables get the latest matching receipt timestamp (if recent/present) or nowTs.
 * - Existing vacant tables keep their original timestamp.
 */
export function reconcileVacantSince(
  prev: Record<string, number>,
  tablesList: string[],
  ordersByTable: Record<string, OrderItem[]>,
  nowTs: number,
  salesReceipts: SaleReceipt[] = []
): Record<string, number> {
  const next: Record<string, number> = {};
  const latestReceiptByTable = new Map<string, number>();

  for (const r of salesReceipts) {
    if (!r || !r.tableNo || typeof r.timestamp !== 'number') continue;
    const prevTs = latestReceiptByTable.get(r.tableNo) ?? 0;
    if (r.timestamp > prevTs && r.timestamp <= nowTs) {
      latestReceiptByTable.set(r.tableNo, r.timestamp);
    }
  }

  for (const tbl of tablesList) {
    const isOccupied = (ordersByTable[tbl]?.length || 0) > 0;
    if (isOccupied) continue;

    if (typeof prev[tbl] === 'number' && Number.isFinite(prev[tbl])) {
      next[tbl] = Math.min(prev[tbl], nowTs);
    } else {
      const receiptTs = latestReceiptByTable.get(tbl);
      next[tbl] = receiptTs ?? nowTs;
    }
  }

  return next;
}

export function renameVacantSinceKey(
  prev: Record<string, number>,
  oldName: string,
  newName: string
): Record<string, number> {
  if (!oldName || !newName || oldName === newName || !(oldName in prev)) {
    return prev;
  }
  const next = { ...prev };
  next[newName] = next[oldName];
  delete next[oldName];
  return next;
}

export function hasVacantSinceChanged(
  a: Record<string, number>,
  b: Record<string, number>
): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return true;
  for (const k of aKeys) {
    if (a[k] !== b[k]) return true;
  }
  return false;
}

function getStorageKey(branchKey?: string | null): string {
  return branchKey ? `chak_mey_vacant_since_${branchKey}` : 'chak_mey_vacant_since';
}

export function loadVacantSince(branchKey?: string | null): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getStorageKey(branchKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveVacantSince(
  map: Record<string, number>,
  branchKey?: string | null
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(branchKey), JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

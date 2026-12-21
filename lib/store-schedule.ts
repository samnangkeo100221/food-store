import type { DayHours, DayKey, StaffShift, StoreScheduleConfig } from './types';

export interface DayMeta {
  key: DayKey;
  labelKm: string;
  shortKm: string;
  jsDay: number; // 0 = Sun ... 6 = Sat
}

export const DAYS_OF_WEEK: DayMeta[] = [
  { key: 'mon', labelKm: 'ថ្ងៃចន្ទ', shortKm: 'ច', jsDay: 1 },
  { key: 'tue', labelKm: 'ថ្ងៃអង្គារ', shortKm: 'អ', jsDay: 2 },
  { key: 'wed', labelKm: 'ថ្ងៃពុធ', shortKm: 'ព', jsDay: 3 },
  { key: 'thu', labelKm: 'ថ្ងៃព្រហស្បតិ៍', shortKm: 'ព្រ', jsDay: 4 },
  { key: 'fri', labelKm: 'ថ្ងៃសុក្រ', shortKm: 'សុ', jsDay: 5 },
  { key: 'sat', labelKm: 'ថ្ងៃសៅរ៍', shortKm: 'ស', jsDay: 6 },
  { key: 'sun', labelKm: 'ថ្ងៃអាទិត្យ', shortKm: 'អា', jsDay: 0 },
];

export const ROLE_PRESETS = ['ចុងភៅ', 'អ្នករត់តុ', 'គិតលុយ', 'អ្នកគ្រប់គ្រង', 'អ្នកសម្អាត'];

const TIME_RE = /^\d{2}:\d{2}$/;
const VALID_DAY_KEYS = new Set<DayKey>(DAYS_OF_WEEK.map((d) => d.key));

export function createDefaultHours(): Record<DayKey, DayHours> {
  return {
    mon: { open: '07:00', close: '21:00', isClosed: false },
    tue: { open: '07:00', close: '21:00', isClosed: false },
    wed: { open: '07:00', close: '21:00', isClosed: false },
    thu: { open: '07:00', close: '21:00', isClosed: false },
    fri: { open: '07:00', close: '21:00', isClosed: false },
    sat: { open: '07:00', close: '21:00', isClosed: false },
    sun: { open: '07:00', close: '21:00', isClosed: false },
  };
}

export function createDefaultSchedule(): StoreScheduleConfig {
  return {
    hours: createDefaultHours(),
    staffShifts: [],
    updatedAt: 0,
  };
}

function scheduleStorageKey(branchKey: string): string {
  const safeKey = branchKey.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'owner';
  return `chak_mey_pos_${safeKey}_schedule_v1`;
}

function sanitizeTime(value: unknown, fallback: string): string {
  if (typeof value === 'string' && TIME_RE.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function sanitizeShift(raw: unknown): StaffShift | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<StaffShift>;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const role = typeof obj.role === 'string' ? obj.role.trim().slice(0, 40) : 'បុគ្គលិក';
  const days = Array.isArray(obj.days)
    ? Array.from(new Set(obj.days.filter((d): d is DayKey => VALID_DAY_KEYS.has(d as DayKey))))
    : [];
  const startTime = sanitizeTime(obj.startTime, '07:00');
  const endTime = sanitizeTime(obj.endTime, '15:00');
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `shift-${Date.now()}`;
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 120) : undefined;
  return { id, name, role: role || 'បុគ្គលិក', days, startTime, endTime, note: note || undefined };
}

export function loadStoreSchedule(branchKey: string): StoreScheduleConfig {
  const fallback = createDefaultSchedule();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(scheduleStorageKey(branchKey));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoreScheduleConfig>;
    const defaultHours = createDefaultHours();
    const hours = { ...defaultHours };

    if (parsed.hours && typeof parsed.hours === 'object') {
      DAYS_OF_WEEK.forEach(({ key }) => {
        const dayRaw = (parsed.hours as Record<string, Partial<DayHours> | undefined>)[key];
        if (dayRaw && typeof dayRaw === 'object') {
          hours[key] = {
            open: sanitizeTime(dayRaw.open, defaultHours[key].open),
            close: sanitizeTime(dayRaw.close, defaultHours[key].close),
            isClosed: Boolean(dayRaw.isClosed),
          };
        }
      });
    }

    const staffShifts = Array.isArray(parsed.staffShifts)
      ? parsed.staffShifts.map(sanitizeShift).filter((s): s is StaffShift => s !== null)
      : [];

    return {
      hours,
      staffShifts,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return fallback;
  }
}

export function saveStoreSchedule(branchKey: string, config: StoreScheduleConfig): StoreScheduleConfig {
  const stamped: StoreScheduleConfig = { ...config, updatedAt: Date.now() };
  if (typeof window === 'undefined') return stamped;
  try {
    window.localStorage.setItem(scheduleStorageKey(branchKey), JSON.stringify(stamped));
  } catch {}
  return stamped;
}

export function createShiftId(): string {
  return `shift-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getTodayDayKey(date = new Date()): DayKey {
  const jsDay = date.getDay();
  const found = DAYS_OF_WEEK.find((d) => d.jsDay === jsDay);
  return found ? found.key : 'mon';
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function getStoreOpenStatus(
  hours: Record<DayKey, DayHours>,
  now = new Date()
): { isOpen: boolean; todayHours: DayHours; todayKey: DayKey; labelKm: string } {
  const todayKey = getTodayDayKey(now);
  const todayHours = hours[todayKey];
  if (todayHours.isClosed) {
    return { isOpen: false, todayHours, todayKey, labelKm: 'ឈប់សម្រាកថ្ងៃនេះ' };
  }
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const openMins = toMinutes(todayHours.open);
  const closeMins = toMinutes(todayHours.close);
  const isOpen =
    closeMins >= openMins
      ? currentMins >= openMins && currentMins <= closeMins
      : currentMins >= openMins || currentMins <= closeMins;

  return {
    isOpen,
    todayHours,
    todayKey,
    labelKm: isOpen
      ? `កំពុងបើក (${todayHours.open}–${todayHours.close})`
      : `បិទហើយ (${todayHours.open}–${todayHours.close})`,
  };
}

export function formatDaySummaryKm(days: DayKey[]): string {
  if (days.length === 0) return 'មិនទាន់កំណត់ថ្ងៃ';
  if (days.length === 7) return 'រៀងរាល់ថ្ងៃ';
  const daySet = new Set(days);
  const weekdays: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  const weekend: DayKey[] = ['sat', 'sun'];
  if (days.length === 5 && weekdays.every((d) => daySet.has(d))) {
    return 'ចន្ទ–សុក្រ';
  }
  if (days.length === 2 && weekend.every((d) => daySet.has(d))) {
    return 'សៅរ៍–អាទិត្យ';
  }
  return DAYS_OF_WEEK.filter((d) => daySet.has(d.key))
    .map((d) => d.shortKm)
    .join(', ');
}

'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Clock,
  Copy,
  Edit2,
  Plus,
  Save,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { DayHours, DayKey, StaffShift, StoreScheduleConfig } from '@/lib/types';
import {
  DAYS_OF_WEEK,
  ROLE_PRESETS,
  createShiftId,
  formatDaySummaryKm,
  getStoreOpenStatus,
  loadStoreSchedule,
  saveStoreSchedule,
} from '@/lib/store-schedule';

interface StoreScheduleSectionProps {
  branchKey: string;
  branchLabel?: string;
}

type ScheduleTab = 'hours' | 'staff';

export default function StoreScheduleSection({
  branchKey,
  branchLabel,
}: StoreScheduleSectionProps) {
  const [config, setConfig] = useState<StoreScheduleConfig>(() => loadStoreSchedule(branchKey));
  const [activeTab, setActiveTab] = useState<ScheduleTab>('hours');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Staff shift form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftName, setShiftName] = useState('');
  const [shiftRole, setShiftRole] = useState('អ្នករត់តុ');
  const [shiftDays, setShiftDays] = useState<DayKey[]>(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
  const [shiftStart, setShiftStart] = useState('07:00');
  const [shiftEnd, setShiftEnd] = useState('15:00');
  const [shiftNote, setShiftNote] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openStatus = useMemo(() => getStoreOpenStatus(config.hours), [config.hours]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleUpdateDay = (dayKey: DayKey, patch: Partial<DayHours>) => {
    setConfig((prev) => ({
      ...prev,
      hours: {
        ...prev.hours,
        [dayKey]: {
          ...prev.hours[dayKey],
          ...patch,
        },
      },
    }));
  };

  const handleApplyMondayToAll = () => {
    const mon = config.hours.mon;
    const nextHours = { ...config.hours };
    DAYS_OF_WEEK.forEach(({ key }) => {
      nextHours[key] = { ...mon };
    });
    setConfig((prev) => ({ ...prev, hours: nextHours }));
    showFeedback('បានចម្លងម៉ោងថ្ងៃចន្ទទៅគ្រប់ថ្ងៃទាំង ៧ រួចរាល់ (សូមចុច «រក្សាទុកម៉ោង»)');
  };

  const handleSaveHours = () => {
    const updated = saveStoreSchedule(branchKey, config);
    setConfig(updated);
    showFeedback('បានរក្សាទុកម៉ោងបើក-បិទហាងរួចរាល់!');
  };

  const resetShiftForm = () => {
    setEditingShiftId(null);
    setShiftName('');
    setShiftRole('អ្នករត់តុ');
    setShiftDays(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
    setShiftStart('07:00');
    setShiftEnd('15:00');
    setShiftNote('');
    setFormError('');
  };

  const handleOpenAddShift = () => {
    resetShiftForm();
    setIsFormOpen(true);
  };

  const handleOpenEditShift = (shift: StaffShift) => {
    setEditingShiftId(shift.id);
    setShiftName(shift.name);
    setShiftRole(shift.role);
    setShiftDays(shift.days.length > 0 ? shift.days : ['mon']);
    setShiftStart(shift.startTime);
    setShiftEnd(shift.endTime);
    setShiftNote(shift.note || '');
    setFormError('');
    setIsFormOpen(true);
  };

  const toggleShiftDay = (dayKey: DayKey) => {
    setShiftDays((prev) =>
      prev.includes(dayKey) ? prev.filter((d) => d !== dayKey) : [...prev, dayKey]
    );
    if (formError) setFormError('');
  };

  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = shiftName.trim();
    if (!cleanName) {
      setFormError('សូមបញ្ចូលឈ្មោះបុគ្គលិក!');
      return;
    }
    if (shiftDays.length === 0) {
      setFormError('សូមជ្រើសរើសយ៉ាងហោចណាស់ ១ ថ្ងៃធ្វើការ!');
      return;
    }

    const cleanRole = shiftRole.trim() || 'បុគ្គលិក';
    const cleanNote = shiftNote.trim() || undefined;
    let nextShifts: StaffShift[];

    if (editingShiftId) {
      nextShifts = config.staffShifts.map((s) =>
        s.id === editingShiftId
          ? {
              ...s,
              name: cleanName,
              role: cleanRole,
              days: shiftDays,
              startTime: shiftStart,
              endTime: shiftEnd,
              note: cleanNote,
            }
          : s
      );
    } else {
      const newShift: StaffShift = {
        id: createShiftId(),
        name: cleanName,
        role: cleanRole,
        days: shiftDays,
        startTime: shiftStart,
        endTime: shiftEnd,
        note: cleanNote,
      };
      nextShifts = [...config.staffShifts, newShift];
    }

    const updated = saveStoreSchedule(branchKey, {
      ...config,
      staffShifts: nextShifts,
    });
    setConfig(updated);
    setIsFormOpen(false);
    resetShiftForm();
    showFeedback(
      editingShiftId
        ? `បានកែប្រែកាលវិភាគ "${cleanName}" រួចរាល់!`
        : `បានបន្ថែម "${cleanName}" ចូលកាលវិភាគរួចរាល់!`
    );
  };

  const handleDeleteShift = (id: string) => {
    const target = config.staffShifts.find((s) => s.id === id);
    const updated = saveStoreSchedule(branchKey, {
      ...config,
      staffShifts: config.staffShifts.filter((s) => s.id !== id),
    });
    setConfig(updated);
    setConfirmDeleteId(null);
    if (target) {
      showFeedback(`បានលុប "${target.name}" ចេញពីកាលវិភាគរួចរាល់!`);
    }
  };

  return (
    <div
      className="rounded-2xl border p-3.5 space-y-3"
      style={{
        backgroundColor: 'var(--t-surface-nested)',
        borderColor: 'var(--t-border-strong)',
      }}
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'var(--t-accent-soft)',
              borderColor: 'var(--t-accent-soft-border)',
              color: 'var(--t-accent)',
            }}
          >
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <div
              className="text-sm font-bold flex flex-wrap items-center gap-1.5"
              style={{ color: 'var(--t-text-primary)' }}
            >
              <span>ម៉ោងបើក-បិទហាង & កាលវិភាគបុគ្គលិក</span>
              <span
                className="text-[10px] px-2 py-0.5 rounded-md border font-bold"
                style={
                  openStatus.isOpen
                    ? {
                        backgroundColor: 'var(--t-emerald-soft)',
                        borderColor: 'var(--t-emerald-border)',
                        color: 'var(--t-emerald-text)',
                      }
                    : {
                        backgroundColor: 'var(--t-rose-soft)',
                        borderColor: 'var(--t-rose-border)',
                        color: 'var(--t-rose-text)',
                      }
                }
              >
                {openStatus.labelKm}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--t-text-muted)' }}>
              កំណត់ម៉ោងដំណើរការប្រចាំសប្ដាហ៍ និងវេនការងារបុគ្គលិក
              {branchLabel ? ` (${branchLabel})` : ''}
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div
          className="inline-flex rounded-xl p-0.5 border shrink-0 self-start sm:self-center"
          style={{
            backgroundColor: 'var(--t-surface-card)',
            borderColor: 'var(--t-border-strong)',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('hours')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
              activeTab === 'hours' ? 'theme-cta' : ''
            }`}
            style={activeTab === 'hours' ? undefined : { color: 'var(--t-text-muted)' }}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>ម៉ោងបើក-បិទ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
              activeTab === 'staff' ? 'theme-cta' : ''
            }`}
            style={activeTab === 'staff' ? undefined : { color: 'var(--t-text-muted)' }}
          >
            <Users className="w-3.5 h-3.5" />
            <span>បុគ្គលិក ({config.staffShifts.length})</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className="flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
          style={{
            backgroundColor: 'var(--t-emerald-soft)',
            borderColor: 'var(--t-emerald-border)',
            color: 'var(--t-emerald-text)',
          }}
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 1: Opening & Closing Hours */}
      {activeTab === 'hours' && (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            {DAYS_OF_WEEK.map(({ key, labelKm }) => {
              const day = config.hours[key];
              const isToday = key === openStatus.todayKey;

              return (
                <div
                  key={key}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors"
                  style={{
                    backgroundColor: isToday ? 'var(--t-accent-soft)' : 'var(--t-surface-card)',
                    borderColor: isToday ? 'var(--t-accent-soft-border)' : 'var(--t-border)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-[116px]">
                    <Store
                      className="w-3.5 h-3.5 shrink-0"
                      style={{
                        color: day.isClosed
                          ? 'var(--t-rose-text)'
                          : isToday
                          ? 'var(--t-accent)'
                          : 'var(--t-emerald-text)',
                      }}
                    />
                    <span
                      className="text-xs font-bold"
                      style={{ color: 'var(--t-text-primary)' }}
                    >
                      {labelKm}
                    </span>
                    {isToday && (
                      <span
                        className="text-[10px] font-bold"
                        style={{ color: 'var(--t-accent)' }}
                      >
                        (ថ្ងៃនេះ)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 ml-auto">
                    {!day.isClosed ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          aria-label={`${labelKm} ម៉ោងបើក`}
                          value={day.open}
                          onChange={(e) => handleUpdateDay(key, { open: e.target.value })}
                          className="px-2 py-1 rounded-lg border text-xs font-semibold tabular-nums focus:outline-none"
                          style={{
                            backgroundColor: 'var(--t-surface-elevated)',
                            borderColor: 'var(--t-border-strong)',
                            color: 'var(--t-text-primary)',
                          }}
                        />
                        <span className="text-[11px]" style={{ color: 'var(--t-text-muted)' }}>
                          –
                        </span>
                        <input
                          type="time"
                          aria-label={`${labelKm} ម៉ោងបិទ`}
                          value={day.close}
                          onChange={(e) => handleUpdateDay(key, { close: e.target.value })}
                          className="px-2 py-1 rounded-lg border text-xs font-semibold tabular-nums focus:outline-none"
                          style={{
                            backgroundColor: 'var(--t-surface-elevated)',
                            borderColor: 'var(--t-border-strong)',
                            color: 'var(--t-text-primary)',
                          }}
                        />
                      </div>
                    ) : (
                      <span
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--t-rose-soft)',
                          borderColor: 'var(--t-rose-border)',
                          color: 'var(--t-rose-text)',
                        }}
                      >
                        ឈប់សម្រាក
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleUpdateDay(key, { isClosed: !day.isClosed })}
                      className="px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors shrink-0"
                      style={
                        day.isClosed
                          ? {
                              backgroundColor: 'var(--t-emerald-soft)',
                              borderColor: 'var(--t-emerald-border)',
                              color: 'var(--t-emerald-text)',
                            }
                          : {
                              backgroundColor: 'var(--t-surface-elevated)',
                              borderColor: 'var(--t-border-strong)',
                              color: 'var(--t-text-muted)',
                            }
                      }
                    >
                      {day.isClosed ? 'បើកវិញ' : 'បិទ'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleApplyMondayToAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors"
              style={{
                backgroundColor: 'var(--t-surface-elevated)',
                borderColor: 'var(--t-border-strong)',
                color: 'var(--t-text-primary)',
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>ចម្លងម៉ោងថ្ងៃចន្ទទៅគ្រប់ថ្ងៃ</span>
            </button>

            <button
              type="button"
              onClick={handleSaveHours}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold theme-cta transition-all"
            >
              <Save className="w-3.5 h-3.5" />
              <span>រក្សាទុកម៉ោង</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Staff Work Schedule */}
      {activeTab === 'staff' && (
        <div className="space-y-3">
          {!isFormOpen && (
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px]" style={{ color: 'var(--t-text-muted)' }}>
                កត់ត្រាវេនការងារ និងថ្ងៃធ្វើការរបស់បុគ្គលិកនីមួយៗ
              </p>
              <button
                type="button"
                onClick={handleOpenAddShift}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold theme-cta transition-all shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>បន្ថែមបុគ្គលិក</span>
              </button>
            </div>
          )}

          {/* Inline Add / Edit Staff Shift Form */}
          {isFormOpen && (
            <form
              onSubmit={handleSaveShift}
              className="rounded-xl border p-3 space-y-3"
              style={{
                backgroundColor: 'var(--t-surface-card)',
                borderColor: 'var(--t-accent-soft-border)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold" style={{ color: 'var(--t-text-primary)' }}>
                  {editingShiftId ? 'កែប្រែកាលវិភាគបុគ្គលិក' : 'បន្ថែមវេនការងារបុគ្គលិកថ្មី'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    resetShiftForm();
                  }}
                  className="p-1 rounded-lg hover:opacity-80"
                  style={{ color: 'var(--t-text-muted)' }}
                  aria-label="បិទ"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--t-text-muted)' }}>
                    ឈ្មោះបុគ្គលិក *
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={shiftName}
                    onChange={(e) => {
                      setShiftName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="ឧ. សុខា, ដារ៉ា..."
                    className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-elevated)',
                      borderColor: 'var(--t-border-strong)',
                      color: 'var(--t-text-primary)',
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--t-text-muted)' }}>
                    តួនាទី
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={shiftRole}
                    onChange={(e) => setShiftRole(e.target.value)}
                    placeholder="ឧ. ចុងភៅ, អ្នករត់តុ..."
                    className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-elevated)',
                      borderColor: 'var(--t-border-strong)',
                      color: 'var(--t-text-primary)',
                    }}
                  />
                </div>
              </div>

              {/* Quick role presets */}
              <div className="flex flex-wrap gap-1.5">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setShiftRole(preset)}
                    className="px-2 py-0.5 rounded-md border text-[10px] font-bold transition-colors"
                    style={
                      shiftRole === preset
                        ? {
                            backgroundColor: 'var(--t-accent-soft)',
                            borderColor: 'var(--t-accent)',
                            color: 'var(--t-accent)',
                          }
                        : {
                            backgroundColor: 'var(--t-surface-elevated)',
                            borderColor: 'var(--t-border)',
                            color: 'var(--t-text-muted)',
                          }
                    }
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Working Days */}
              <div className="space-y-1">
                <label className="text-[11px] font-semibold" style={{ color: 'var(--t-text-muted)' }}>
                  ថ្ងៃធ្វើការ *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS_OF_WEEK.map(({ key, shortKm, labelKm }) => {
                    const checked = shiftDays.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        title={labelKm}
                        onClick={() => toggleShiftDay(key)}
                        className="w-9 h-8 rounded-lg border text-xs font-bold transition-all"
                        style={
                          checked
                            ? {
                                backgroundColor: 'var(--t-accent)',
                                borderColor: 'var(--t-accent)',
                                color: 'var(--t-accent-on-solid)',
                              }
                            : {
                                backgroundColor: 'var(--t-surface-elevated)',
                                borderColor: 'var(--t-border-strong)',
                                color: 'var(--t-text-muted)',
                              }
                        }
                      >
                        {shortKm}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shift Start / End & Note */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--t-text-muted)' }}>
                    ម៉ោងចូល
                  </label>
                  <input
                    type="time"
                    value={shiftStart}
                    onChange={(e) => setShiftStart(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border text-xs font-semibold tabular-nums focus:outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-elevated)',
                      borderColor: 'var(--t-border-strong)',
                      color: 'var(--t-text-primary)',
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--t-text-muted)' }}>
                    ម៉ោងចេញ
                  </label>
                  <input
                    type="time"
                    value={shiftEnd}
                    onChange={(e) => setShiftEnd(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border text-xs font-semibold tabular-nums focus:outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-elevated)',
                      borderColor: 'var(--t-border-strong)',
                      color: 'var(--t-text-primary)',
                    }}
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-[11px] font-semibold" style={{ color: 'var(--t-text-muted)' }}>
                    កំណត់ចំណាំ (ស្រេចចិត្ត)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={shiftNote}
                    onChange={(e) => setShiftNote(e.target.value)}
                    placeholder="ឧ. វេនព្រឹក / ជំនួយផ្ទះបាយ..."
                    className="w-full px-3 py-2 rounded-xl border text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--t-surface-elevated)',
                      borderColor: 'var(--t-border-strong)',
                      color: 'var(--t-text-primary)',
                    }}
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs font-semibold" style={{ color: 'var(--t-rose-text)' }}>
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    resetShiftForm();
                  }}
                  className="px-3 py-1.5 rounded-xl border text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--t-surface-elevated)',
                    borderColor: 'var(--t-border-strong)',
                    color: 'var(--t-text-muted)',
                  }}
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold theme-cta"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{editingShiftId ? 'រក្សាទុក' : 'បន្ថែម'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Staff Shifts List */}
          {config.staffShifts.length === 0 ? (
            !isFormOpen && (
              <div
                className="rounded-xl border border-dashed px-4 py-6 text-center space-y-1.5"
                style={{
                  borderColor: 'var(--t-border-strong)',
                  color: 'var(--t-text-muted)',
                }}
              >
                <Users className="w-5 h-5 mx-auto opacity-70" />
                <p className="text-xs font-semibold">មិនទាន់មានកាលវិភាគបុគ្គលិកនៅឡើយទេ</p>
                <p className="text-[11px]">ចុច «បន្ថែមបុគ្គលិក» ដើម្បីរៀបចំវេនការងារ</p>
              </div>
            )
          ) : (
            <div className="space-y-2">
              {config.staffShifts.map((shift) => {
                const isWorkingToday = shift.days.includes(openStatus.todayKey);
                const isConfirming = confirmDeleteId === shift.id;

                return (
                  <div
                    key={shift.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--t-surface-card)',
                      borderColor: isWorkingToday
                        ? 'var(--t-emerald-border)'
                        : 'var(--t-border)',
                    }}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="text-xs font-bold"
                          style={{ color: 'var(--t-text-primary)' }}
                        >
                          {shift.name}
                        </span>
                        <span
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded-md border"
                          style={{
                            backgroundColor: 'var(--t-accent-soft)',
                            borderColor: 'var(--t-accent-soft-border)',
                            color: 'var(--t-accent)',
                          }}
                        >
                          {shift.role}
                        </span>
                        {isWorkingToday && (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                            style={{
                              backgroundColor: 'var(--t-emerald-soft)',
                              color: 'var(--t-emerald-text)',
                            }}
                          >
                            វេនថ្ងៃនេះ
                          </span>
                        )}
                      </div>
                      <div
                        className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]"
                        style={{ color: 'var(--t-text-muted)' }}
                      >
                        <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                          <Clock className="w-3 h-3" />
                          {shift.startTime} – {shift.endTime}
                        </span>
                        <span>{formatDaySummaryKm(shift.days)}</span>
                        {shift.note && <span className="truncate max-w-[200px]">· {shift.note}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto shrink-0">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteShift(shift.id)}
                            className="px-2.5 py-1 rounded-lg border text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--t-rose-soft)',
                              borderColor: 'var(--t-rose-border)',
                              color: 'var(--t-rose-text)',
                            }}
                          >
                            បញ្ជាក់លុប
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg border text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--t-surface-elevated)',
                              borderColor: 'var(--t-border-strong)',
                              color: 'var(--t-text-muted)',
                            }}
                          >
                            ទេ
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenEditShift(shift)}
                            className="p-1.5 rounded-lg border transition-colors"
                            style={{
                              backgroundColor: 'var(--t-surface-elevated)',
                              borderColor: 'var(--t-border-strong)',
                              color: 'var(--t-text-primary)',
                            }}
                            title="កែប្រែកាលវិភាគ"
                            aria-label={`កែប្រែ ${shift.name}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(shift.id)}
                            className="p-1.5 rounded-lg border transition-colors"
                            style={{
                              backgroundColor: 'var(--t-rose-soft)',
                              borderColor: 'var(--t-rose-border)',
                              color: 'var(--t-rose-text)',
                            }}
                            title="លុបបុគ្គលិក"
                            aria-label={`លុប ${shift.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

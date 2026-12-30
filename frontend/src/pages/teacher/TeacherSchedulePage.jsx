import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Users,
  ClipboardCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import {
  fetchTeacherSchedules,
  fetchTeacherAttendance,
  submitTeacherAttendance,
} from '../../services/api';
import { formatDate, formatDateTime } from '../../constants/roles';

function getMonday(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function toIsoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const ATT_OPTIONS = [
  { value: 'PRESENT', label: 'Có mặt', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'LATE', label: 'Đi trễ', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { value: 'EXCUSED', label: 'Có phép', activeClass: 'bg-sky-600 text-white border-sky-600' },
  { value: 'ABSENT', label: 'Vắng', activeClass: 'bg-red-600 text-white border-red-600' },
];

export default function TeacherSchedulePage() {
  const [weekMonday, setWeekMonday] = useState(() => getMonday(new Date()));
  const [schedules, setSchedules] = useState([]);
  const [summary, setSummary] = useState({ total: 0, scheduled: 0, done: 0, totalHours: 0 });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Attendance Sheet Modal
  const [attModal, setAttModal] = useState(null);
  const [attLoading, setAttLoading] = useState(false);
  const [attDraft, setAttDraft] = useState({}); // studentId -> { Status, Note }
  const [attSaving, setAttSaving] = useState(false);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchTeacherSchedules({ weekStart: toIsoDate(weekMonday) });
      setSchedules(res.data.items || []);
      setSummary(res.data.summary || { total: 0, scheduled: 0, done: 0, totalHours: 0 });
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể tải lịch giảng dạy');
    } finally {
      setLoading(false);
    }
  }, [weekMonday]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const shiftWeek = (days) => {
    const next = new Date(weekMonday.getTime());
    next.setDate(next.getDate() + days);
    setWeekMonday(next);
  };

  const openAttendance = async (sch) => {
    setAttLoading(true);
    setAttModal({ schedule: sch, students: [] });
    try {
      const res = await fetchTeacherAttendance(sch.ScheduleID);
      setAttModal(res.data);
      const draft = {};
      for (const st of res.data.students) {
        draft[st.StudentID] = { Status: st.currentStatus, Note: st.currentNote || '' };
      }
      setAttDraft(draft);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể mở danh sách điểm danh');
      setAttModal(null);
    } finally {
      setAttLoading(false);
    }
  };

  const handleSaveAttendance = async () => {
    if (!attModal?.schedule) return;
    setAttSaving(true);
    try {
      const items = Object.entries(attDraft).map(([studentId, val]) => ({
        StudentID: Number(studentId),
        Status: val.Status,
        Note: val.Note?.trim() || null,
      }));
      const res = await submitTeacherAttendance(attModal.schedule.ScheduleID, items);
      setAttModal(res.data);
      showToast('success', 'Đã lưu điểm danh! Buổi học đã chuyển trạng thái DONE.');
      await loadSchedules();
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Lưu điểm danh thất bại');
    } finally {
      setAttSaving(false);
    }
  };

  const weekEnd = new Date(weekMonday.getTime() + 6 * 86400000);

  return (
    <AppLayout
      title="Lịch giảng dạy & Điểm danh"
      subtitle="UC 4.2.14 & UC 4.2.15 — Giao diện tối ưu di động, tự động cập nhật DONE"
    >
      {toast && (
        <div
          className={`mb-4 flex items-center gap-2 px-4 py-3 rounded-xl text-sm border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Week Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 mb-4 flex items-center justify-between gap-2 shadow-sm">
        <button
          onClick={() => shiftWeek(-7)}
          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
          aria-label="Tuần trước"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <p className="text-xs font-bold text-slate-900">
            {formatDate(weekMonday)} — {formatDate(weekEnd)}
          </p>
          <button
            onClick={() => setWeekMonday(getMonday(new Date()))}
            className="text-[11px] font-semibold text-indigo-600 hover:underline mt-0.5"
          >
            Về tuần hiện tại
          </button>
        </div>
        <button
          onClick={() => shiftWeek(7)}
          className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
          aria-label="Tuần sau"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Compact Weekly Stats */}
      <div className="grid grid-cols-3 gap-2.5 mb-5">
        <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
          <p className="text-[11px] text-slate-500">Buổi dạy</p>
          <p className="text-xl font-bold text-slate-900">{summary.total}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
          <p className="text-[11px] text-slate-500">Đã xong</p>
          <p className="text-xl font-bold text-emerald-600">{summary.done}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
          <p className="text-[11px] text-slate-500">Tổng giờ</p>
          <p className="text-xl font-bold text-indigo-600">{summary.totalHours}h</p>
        </div>
      </div>

      {/* Mobile-first Session Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
          <p className="text-sm text-slate-500">Đang tải lịch dạy tuần này...</p>
        </div>
      ) : schedules.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Không có buổi giảng dạy nào trong tuần này.
        </div>
      ) : (
        <div className="space-y-3">
          {schedules.map((s) => (
            <div
              key={s.ScheduleID}
              className={`bg-white rounded-2xl border p-4 shadow-sm space-y-3 ${
                s.Status === 'CANCELLED' ? 'border-slate-200 opacity-60' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      {s.ClassCode}
                    </span>
                    {s.SessionType === 'MAKEUP' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        DẠY BÙ
                      </span>
                    )}
                    {s.hasPendingLeaveRequest && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-800">
                        Đang xin dời/bù
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1.5">{s.CourseName}</h3>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    s.Status === 'DONE'
                      ? 'bg-emerald-100 text-emerald-700'
                      : s.Status === 'CANCELLED'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {s.Status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  {formatDateTime(s.StartAt)} →{' '}
                  {new Date(s.EndAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {s.Room?.RoomName || 'Online'}
                </p>
                <p className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  {s.activeStudentsCount} học viên (đã ĐD: {s.markedCount})
                </p>
              </div>

              {s.Status !== 'CANCELLED' && (
                <button
                  onClick={() => openAttendance(s)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  {s.Status === 'DONE' ? 'Xem / Sửa điểm danh' : 'Điểm danh buổi học'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Mobile-friendly Attendance Sheet Modal */}
      {attModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Điểm danh — {attModal.schedule.ClassCode}
                </h2>
                {attModal.schedule.remainingSessions !== undefined && (
                  <p className="text-xs text-slate-500">
                    Tiến độ khóa: <strong>{attModal.schedule.doneSessionsCount}/{attModal.schedule.totalSessions}</strong> buổi • Còn lại: <strong>{attModal.schedule.remainingSessions}</strong> buổi
                  </p>
                )}
              </div>
              <button onClick={() => setAttModal(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
              {attLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                  Đang tải danh sách học viên...
                </div>
              ) : attModal.students.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-8">Lớp chưa có học viên ACTIVE.</p>
              ) : (
                attModal.students.map((st) => {
                  const draft = attDraft[st.StudentID] || { Status: 'PRESENT', Note: '' };
                  return (
                    <div key={st.StudentID} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{st.FullName}</p>
                          <p className="text-[11px] text-slate-500">
                            Chuyên cần tích lũy:{' '}
                            <strong className={st.stats.attendanceRate >= 80 ? 'text-emerald-700' : 'text-red-600'}>
                              {st.stats.attendanceRate}%
                            </strong>{' '}
                            ({st.stats.present + st.stats.late}/{st.stats.total} buổi)
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {ATT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setAttDraft((prev) => ({
                                ...prev,
                                [st.StudentID]: { ...draft, Status: opt.value },
                              }))
                            }
                            className={`py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                              draft.Status === opt.value
                                ? opt.activeClass
                                : 'bg-white text-slate-600 border-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        placeholder="Ghi chú (tùy chọn)..."
                        value={draft.Note}
                        onChange={(e) =>
                          setAttDraft((prev) => ({
                            ...prev,
                            [st.StudentID]: { ...draft, Note: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  );
                })
              )}
            </div>

            {!attLoading && attModal.students.length > 0 && (
              <div className="p-4 border-t border-slate-200 flex gap-2">
                <button
                  onClick={() => setAttModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
                >
                  Đóng
                </button>
                <button
                  onClick={handleSaveAttendance}
                  disabled={attSaving}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-60"
                >
                  {attSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Lưu & Chốt DONE
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
